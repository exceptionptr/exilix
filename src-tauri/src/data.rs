//! Exile UI's data without an app release (ADR 0008). A workflow pulls Exile
//! UI every night, checks the data with the app's tests, signs the manifest
//! with the release key and publishes it on the GitHub release `data`. At
//! start the app looks for a newer set in a format it understands, checks the
//! signature and each file's SHA-256 and keeps it in its data folder. The
//! next start hands it to the page before the page's code runs
//! (`window.__EXILIX_DATA__`, src/lib/ExileData.ts); without it, or when
//! anything does not match, the data built into the app is used.

use minisign_verify::{PublicKey, Signature};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri_plugin_log::log::info;

/// The data format this app understands. scripts/exile-data.ts reads this
/// line; raise it when the app needs data it could not read before.
pub const FORMAT: u32 = 1;

const RELEASE: &str = "https://github.com/exceptionptr/exilix/releases/download/data/";

/// The updater's public key (tauri.conf.json, there base64 of the whole key
/// file): the data is signed with the release key.
const KEY: &str = "RWR3BZ9gvNDTmL9qA/lzILrkb1rHKw1uagEVPnAPafT9/PiffeyUpoi6";

/// Whether `sig` (a minisign signature file) signs `bytes` with the key.
fn signed(bytes: &[u8], sig: &str) -> bool {
    signed_by(KEY, bytes, sig)
}

fn signed_by(key: &str, bytes: &[u8], sig: &str) -> bool {
    let (Ok(key), Ok(sig)) = (PublicKey::from_base64(key), Signature::decode(sig)) else {
        return false;
    };
    key.verify(bytes, &sig, true).is_ok()
}

/// The files that can be replaced; anything else in a manifest is ignored.
const FILES: [&str; 7] = [
    "guide-2.json",
    "areas-2.json",
    "hints-2.json",
    "item-bases-2.json",
    "item-drop-tiers-2.json",
    "map-info-2.txt",
    "stash-tabs-2.json",
];

/// The version of the data built into this app.
fn bundled() -> u64 {
    include_str!("../../src/assets/exile-ui/data-version.txt")
        .trim()
        .parse()
        .unwrap_or(0)
}

#[derive(Serialize, Deserialize)]
struct Manifest {
    format: u32,
    version: u64,
    source: String,
    files: BTreeMap<String, FileInfo>,
}

#[derive(Serialize, Deserialize)]
struct FileInfo {
    sha256: String,
    size: u64,
}

type Error = Box<dyn std::error::Error + Send + Sync>;

/// `<data dir>/<identifier>/exile-data`, as Tauri's app data dir on Linux.
/// Needed before the app is built, when Tauri's paths are not there yet.
fn dir(identifier: &str) -> Option<PathBuf> {
    let base = std::env::var_os("XDG_DATA_HOME")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/share")))?;
    Some(base.join(identifier).join("exile-data"))
}

fn sha256(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

/// The saved manifest, if it is signed.
fn read_manifest(dir: &Path) -> Option<Manifest> {
    let bytes = std::fs::read(dir.join("manifest.json")).ok()?;
    let sig = std::fs::read_to_string(dir.join("manifest.minisig")).ok()?;
    signed(&bytes, &sig)
        .then(|| serde_json::from_slice(&bytes).ok())
        .flatten()
}

/// The saved data if it is signed, complete, unchanged, in this app's format
/// and newer than the built-in data: all files or none.
fn load(dir: &Path) -> Option<(u64, BTreeMap<String, String>)> {
    files(&read_manifest(dir)?, dir)
}

fn files(m: &Manifest, dir: &Path) -> Option<(u64, BTreeMap<String, String>)> {
    if m.format != FORMAT || m.version <= bundled() {
        return None;
    }
    let mut files = BTreeMap::new();
    for (name, f) in m.files.iter().filter(|(n, _)| FILES.contains(&n.as_str())) {
        let bytes = std::fs::read(dir.join(name)).ok()?;
        if sha256(&bytes) != f.sha256 {
            return None;
        }
        files.insert(name.clone(), String::from_utf8(bytes).ok()?);
    }
    Some((m.version, files))
}

/// A script that gives the page the saved data before its code runs, or
/// nothing when the built-in data is used.
pub fn init_script(identifier: &str) -> String {
    let Some((version, files)) = dir(identifier).and_then(|d| load(&d)) else {
        return String::new();
    };
    let data = serde_json::json!({ "version": version, "files": files });
    format!("window.__EXILIX_DATA__ = {data};")
}

/// Looks for newer data and saves it for the next start. Returns the version
/// saved, or None when there is nothing newer.
pub async fn update(identifier: &str) -> Result<Option<u64>, Error> {
    let dir = dir(identifier).ok_or("no data folder")?;
    let client = tauri_plugin_http::reqwest::Client::builder()
        .user_agent("Exilix")
        .timeout(Duration::from_secs(30))
        .build()?;
    let get = |name: String| {
        let client = client.clone();
        async move {
            let r = client
                .get(format!("{RELEASE}{name}"))
                .send()
                .await?
                .error_for_status()?;
            Ok::<_, Error>(r.bytes().await?.to_vec())
        }
    };

    // Before the workflow first publishes, there is no data release.
    let first = client.get(format!("{RELEASE}manifest.json")).send().await?;
    if first.status() == tauri_plugin_http::reqwest::StatusCode::NOT_FOUND {
        info!("exile data: none published yet");
        return Ok(None);
    }
    let manifest_bytes = first.error_for_status()?.bytes().await?.to_vec();
    let sig = String::from_utf8(get("manifest.minisig".into()).await?)?;
    if !signed(&manifest_bytes, &sig) {
        return Err("the manifest is not signed with the release key".into());
    }
    let manifest: Manifest = serde_json::from_slice(&manifest_bytes)?;
    if manifest.format != FORMAT {
        info!(
            "exile data: version {} needs format {}, this app reads {FORMAT}",
            manifest.version, manifest.format
        );
        return Ok(None);
    }
    let have = read_manifest(&dir)
        .filter(|m| m.format == FORMAT)
        .map_or(0, |m| m.version)
        .max(bundled());
    if manifest.version <= have {
        return Ok(None);
    }

    // Download and check everything first; write only a complete set.
    let mut files = Vec::new();
    for (name, f) in &manifest.files {
        if !FILES.contains(&name.as_str()) {
            continue;
        }
        let bytes = get(name.clone()).await?;
        if bytes.len() as u64 != f.size || sha256(&bytes) != f.sha256 {
            return Err(format!("{name} does not match the manifest").into());
        }
        files.push((name.clone(), bytes));
    }
    let new = dir.with_extension("new");
    let _ = std::fs::remove_dir_all(&new);
    std::fs::create_dir_all(&new)?;
    for (name, bytes) in &files {
        std::fs::write(new.join(name), bytes)?;
    }
    std::fs::write(new.join("manifest.json"), &manifest_bytes)?;
    std::fs::write(new.join("manifest.minisig"), &sig)?;
    let old = dir.with_extension("old");
    let _ = std::fs::remove_dir_all(&old);
    if dir.exists() {
        std::fs::rename(&dir, &old)?;
    }
    std::fs::rename(&new, &dir)?;
    let _ = std::fs::remove_dir_all(&old);

    info!(
        "exile data: version {} from {} saved, used from the next start",
        manifest.version, manifest.source
    );
    Ok(Some(manifest.version))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("exilix-data-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    fn save(dir: &Path, format: u32, version: u64, text: &str, sum: &str) -> Manifest {
        std::fs::write(dir.join("guide-2.json"), text).unwrap();
        let mut files = BTreeMap::new();
        files.insert(
            "guide-2.json".to_string(),
            FileInfo {
                sha256: sum.to_string(),
                size: text.len() as u64,
            },
        );
        let m = Manifest {
            format,
            version,
            source: "test".into(),
            files,
        };
        std::fs::write(dir.join("manifest.json"), serde_json::to_vec(&m).unwrap()).unwrap();
        m
    }

    #[test]
    fn loads_only_matching_newer_data() {
        let d = temp("ok");
        let text = "[[]]";
        let m = save(&d, FORMAT, u64::MAX, text, &sha256(text.as_bytes()));
        let (v, got) = files(&m, &d).unwrap();
        assert_eq!(v, u64::MAX);
        assert_eq!(got["guide-2.json"], text);
        // Not signed: not used.
        assert!(load(&d).is_none());

        // A changed file, another format, or data older than the app's own.
        let m = save(&d, FORMAT, u64::MAX, text, &sha256(b"other"));
        assert!(files(&m, &d).is_none());
        let m = save(&d, FORMAT + 1, u64::MAX, text, &sha256(text.as_bytes()));
        assert!(files(&m, &d).is_none());
        let m = save(&d, FORMAT, bundled(), text, &sha256(text.as_bytes()));
        assert!(files(&m, &d).is_none());
        let _ = std::fs::remove_dir_all(&d);
    }

    /// A manifest signed the way the workflow signs it, with a throwaway key
    /// (tests/fixtures/exile-data/README.md).
    #[test]
    fn checks_signatures() {
        let manifest = include_bytes!("../../tests/fixtures/exile-data/manifest.json");
        let sig = include_str!("../../tests/fixtures/exile-data/manifest.minisig");
        let key = include_str!("../../tests/fixtures/exile-data/throwaway-key.txt").trim();
        assert!(signed_by(key, manifest, sig));
        // Changed by one byte, or signed by another key than the release key.
        let mut changed = manifest.to_vec();
        changed[0] = b' ';
        assert!(!signed_by(key, &changed, sig));
        assert!(!signed(manifest, sig));
        assert!(!signed(b"{}", ""));
    }

    /// KEY is the key the updater trusts.
    #[test]
    fn key_is_the_updaters() {
        let conf: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let b64 = conf["plugins"]["updater"]["pubkey"].as_str().unwrap();
        let mut bits = Vec::new();
        let (mut acc, mut n) = (0u32, 0);
        for c in b64.bytes().filter(|c| *c != b'=') {
            let v = match c {
                b'A'..=b'Z' => c - b'A',
                b'a'..=b'z' => c - b'a' + 26,
                b'0'..=b'9' => c - b'0' + 52,
                b'+' => 62,
                _ => 63,
            };
            acc = (acc << 6) | u32::from(v);
            n += 6;
            if n >= 8 {
                n -= 8;
                bits.push((acc >> n) as u8);
            }
        }
        let text = String::from_utf8(bits).unwrap();
        assert_eq!(text.lines().nth(1), Some(KEY));
    }
}
