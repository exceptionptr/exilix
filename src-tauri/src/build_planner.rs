//! PoE2's BuildPlanner loads `.build` files (PoB2 exports them) from
//! `Documents/My Games/Path of Exile 2/BuildPlanner`. Under Proton or Wine
//! that folder is deep inside the game's prefix, so Waystone finds it from
//! the Client.txt path and copies `.build` files there, also out of `.zip`
//! files. Only `.build` files are written, under their own file name.

use flate2::read::DeflateDecoder;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

use crate::game::POE2_APP_ID;

const GAME_DIR: &str = "Path of Exile 2";
/// The largest input file and the largest `.build` Waystone handles.
const MAX_FILE: u64 = 50 * 1024 * 1024;

/// `Documents/My Games/Path of Exile 2/BuildPlanner` for the game whose log
/// is `client_txt`, if the game's documents folder exists:
/// - Steam (Proton): `<library>/steamapps/common/...` →
///   `<library>/steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/...`
/// - Wine (Lutris, Heroic): `<prefix>/drive_c/...` →
///   `<prefix>/drive_c/users/<user>/...`
pub fn planner_dir(client_txt: &Path) -> Option<PathBuf> {
    let documents_game = |documents: PathBuf| documents.join("My Games").join(GAME_DIR);
    let mut candidates = Vec::new();
    for dir in client_txt.ancestors() {
        match dir.file_name().and_then(|n| n.to_str()) {
            Some("steamapps") => candidates.push(documents_game(
                dir.join("compatdata")
                    .join(POE2_APP_ID)
                    .join("pfx/drive_c/users/steamuser/Documents"),
            )),
            Some("drive_c") => {
                if let Ok(users) = fs::read_dir(dir.join("users")) {
                    let mut found: Vec<PathBuf> = users
                        .flatten()
                        .map(|u| documents_game(u.path().join("Documents")))
                        .collect();
                    found.sort();
                    candidates.extend(found);
                }
            }
            _ => {}
        }
    }
    candidates
        .into_iter()
        .find(|d| d.is_dir())
        .map(|d| d.join("BuildPlanner"))
}

/// The file name a `.build` is saved under: the last path part, which must
/// end in `.build` and cannot leave the folder.
pub fn build_name(path: &str) -> Option<String> {
    let name = path.rsplit(['/', '\\']).next()?.trim();
    let is_build = name.len() > ".build".len() && name.to_lowercase().ends_with(".build");
    (is_build && !name.starts_with('.')).then(|| name.to_string())
}

fn u16_at(b: &[u8], i: usize) -> Option<usize> {
    Some(u16::from_le_bytes(b.get(i..i + 2)?.try_into().ok()?) as usize)
}
fn u32_at(b: &[u8], i: usize) -> Option<usize> {
    Some(u32::from_le_bytes(b.get(i..i + 4)?.try_into().ok()?) as usize)
}

/// The `.build` files in a zip, as (file name, contents). Reads stored and
/// deflated entries; encrypted and zip64 archives are refused.
pub fn zip_builds(zip: &[u8]) -> Result<Vec<(String, Vec<u8>)>, String> {
    const EOCD: u32 = 0x0605_4b50;
    const CENTRAL: u32 = 0x0201_4b50;
    const LOCAL: u32 = 0x0403_4b50;
    let bad = || "this zip file is damaged".to_string();

    let search_from = zip.len().saturating_sub(22 + 65_535);
    let eocd = (search_from..zip.len().saturating_sub(21))
        .rev()
        .find(|&i| u32_at(zip, i) == Some(EOCD as usize))
        .ok_or_else(|| "this is not a zip file".to_string())?;
    let count = u16_at(zip, eocd + 10).ok_or_else(bad)?;
    let mut at = u32_at(zip, eocd + 16).ok_or_else(bad)?;
    if at == 0xFFFF_FFFF {
        return Err("zip64 files are not supported".into());
    }

    let mut builds = Vec::new();
    for _ in 0..count {
        if u32_at(zip, at) != Some(CENTRAL as usize) {
            return Err(bad());
        }
        let flags = u16_at(zip, at + 8).ok_or_else(bad)?;
        let method = u16_at(zip, at + 10).ok_or_else(bad)?;
        let packed = u32_at(zip, at + 20).ok_or_else(bad)?;
        let size = u32_at(zip, at + 24).ok_or_else(bad)?;
        let name_len = u16_at(zip, at + 28).ok_or_else(bad)?;
        let extra_len = u16_at(zip, at + 30).ok_or_else(bad)?;
        let comment_len = u16_at(zip, at + 32).ok_or_else(bad)?;
        let local = u32_at(zip, at + 42).ok_or_else(bad)?;
        let name = zip.get(at + 46..at + 46 + name_len).ok_or_else(bad)?;
        let name = String::from_utf8_lossy(name).into_owned();
        at += 46 + name_len + extra_len + comment_len;

        let Some(file) = build_name(&name) else {
            continue;
        };
        if flags & 1 != 0 {
            return Err("encrypted zip files are not supported".into());
        }
        if packed == 0xFFFF_FFFF || size == 0xFFFF_FFFF {
            return Err("zip64 files are not supported".into());
        }
        if size as u64 > MAX_FILE {
            return Err(format!("{file} is too large"));
        }
        if u32_at(zip, local) != Some(LOCAL as usize) {
            return Err(bad());
        }
        let start = local
            + 30
            + u16_at(zip, local + 26).ok_or_else(bad)?
            + u16_at(zip, local + 28).ok_or_else(bad)?;
        let data = zip.get(start..start + packed).ok_or_else(bad)?;
        let bytes = match method {
            0 => data.to_vec(),
            8 => {
                let mut out = Vec::with_capacity(size);
                DeflateDecoder::new(data)
                    .take(MAX_FILE + 1)
                    .read_to_end(&mut out)
                    .map_err(|_| bad())?;
                out
            }
            _ => return Err(format!("{file}: unsupported zip compression")),
        };
        if bytes.len() != size {
            return Err(bad());
        }
        builds.push((file, bytes));
    }
    Ok(builds)
}

/// Copies the `.build` files in `files` (single `.build` files or `.zip`
/// files) into `dir`, replacing files of the same name. Returns the names
/// written.
pub fn install(dir: &Path, files: &[PathBuf]) -> Result<Vec<String>, String> {
    let mut builds = Vec::new();
    for file in files {
        let shown = file.file_name().unwrap_or_default().to_string_lossy();
        let len = fs::metadata(file)
            .map_err(|e| format!("{shown}: {e}"))?
            .len();
        if len > MAX_FILE {
            return Err(format!("{shown} is too large"));
        }
        let bytes = fs::read(file).map_err(|e| format!("{shown}: {e}"))?;
        let lower = shown.to_lowercase();
        if lower.ends_with(".zip") {
            builds.extend(zip_builds(&bytes).map_err(|e| format!("{shown}: {e}"))?);
        } else if let Some(name) = build_name(&shown) {
            builds.push((name, bytes));
        } else {
            return Err(format!("{shown} is not a .build or .zip file"));
        }
    }
    if builds.is_empty() {
        return Err("no .build files found".into());
    }
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    builds
        .into_iter()
        .map(|(name, bytes)| {
            fs::write(dir.join(&name), bytes).map_err(|e| format!("{name}: {e}"))?;
            Ok(name)
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A temporary directory, removed on drop.
    struct Tmp(PathBuf);
    impl Tmp {
        fn new(name: &str) -> Self {
            let dir = std::env::temp_dir().join(format!(
                "waystone-build-planner-{name}-{}",
                std::process::id()
            ));
            let _ = fs::remove_dir_all(&dir);
            fs::create_dir_all(&dir).unwrap();
            Tmp(dir)
        }
        fn dir(&self, rel: &str) -> PathBuf {
            let p = self.0.join(rel);
            fs::create_dir_all(&p).unwrap();
            p
        }
    }
    impl Drop for Tmp {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    const DOCS: &str = "Documents/My Games/Path of Exile 2";

    #[test]
    fn finds_the_proton_prefix_from_a_steam_client_txt() {
        let t = Tmp::new("steam");
        let lib = t.dir("SteamLibrary");
        let docs = t.dir(&format!(
            "SteamLibrary/steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/{DOCS}"
        ));
        let client = lib.join("steamapps/common/Path of Exile 2/logs/Client.txt");
        assert_eq!(planner_dir(&client), Some(docs.join("BuildPlanner")));
    }

    #[test]
    fn finds_the_wine_user_from_a_lutris_client_txt() {
        let t = Tmp::new("wine");
        t.dir("prefix/drive_c/users/Public");
        let docs = t.dir(&format!("prefix/drive_c/users/player/{DOCS}"));
        let client = t
            .0
            .join("prefix/drive_c/Program Files (x86)/Grinding Gear Games/Path of Exile 2/logs/Client.txt");
        assert_eq!(planner_dir(&client), Some(docs.join("BuildPlanner")));
    }

    #[test]
    fn needs_the_games_documents_folder() {
        let t = Tmp::new("none");
        let client = t
            .dir("SteamLibrary/steamapps/common/Path of Exile 2/logs")
            .join("Client.txt");
        assert_eq!(planner_dir(&client), None);
    }

    #[test]
    fn build_names_stay_in_the_folder() {
        assert_eq!(
            build_name("Witch Act 1.build"),
            Some("Witch Act 1.build".into())
        );
        assert_eq!(
            build_name("guides/../../evil/Leveling.BUILD"),
            Some("Leveling.BUILD".into())
        );
        assert_eq!(build_name("..\\x.build"), Some("x.build".into()));
        assert_eq!(build_name(".build"), None);
        assert_eq!(build_name("notes.txt"), None);
        assert_eq!(build_name("folder/"), None);
    }

    /// tests/fixtures/build-planner/builds.zip, made with bsdtar (see the
    /// fixture README): a deflated and a stored `.build` in folders, and a
    /// text file that is skipped.
    #[test]
    fn reads_build_files_from_a_zip() {
        let zip = include_bytes!("../../tests/fixtures/build-planner/builds.zip");
        let builds = zip_builds(zip).unwrap();
        let names: Vec<&str> = builds.iter().map(|(n, _)| n.as_str()).collect();
        assert_eq!(names, ["Witch Act 1.build", "Witch Maps.build"]);
        let deflated = include_bytes!("../../tests/fixtures/build-planner/Witch Act 1.build");
        assert_eq!(builds[0].1, deflated);
        assert!(zip_builds(b"not a zip").is_err());
        assert!(zip_builds(&zip[..zip.len() / 2]).is_err());
    }

    #[test]
    fn installs_build_and_zip_files() {
        let t = Tmp::new("install");
        let fixtures =
            Path::new(env!("CARGO_MANIFEST_DIR")).join("../tests/fixtures/build-planner");
        let out = t.0.join("BuildPlanner");
        let names = install(
            &out,
            &[
                fixtures.join("builds.zip"),
                fixtures.join("Witch Act 1.build"),
            ],
        )
        .unwrap();
        assert_eq!(
            names,
            ["Witch Act 1.build", "Witch Maps.build", "Witch Act 1.build"]
        );
        assert!(out.join("Witch Maps.build").is_file());
        assert_eq!(
            install(&out, &[fixtures.join("README.md")]).unwrap_err(),
            "README.md is not a .build or .zip file"
        );
    }
}
