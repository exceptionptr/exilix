//! Finds Path of Exile 2's files in Steam installs, and reads the few game
//! settings Waystone needs.
//!
//! Only known Steam locations are checked. Nothing else on disk is scanned.

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

/// Steam app id of Path of Exile 2.
pub const POE2_APP_ID: &str = "2694490";
const GAME_DIR: &str = "Path of Exile 2";

/// Steam roots relative to the home directory: native, the `~/.steam`
/// symlink, Flatpak and Snap.
const STEAM_ROOTS: &[&str] = &[
    ".local/share/Steam",
    ".steam/steam",
    ".steam/root",
    ".var/app/com.valvesoftware.Steam/.local/share/Steam",
    "snap/steam/common/.local/share/Steam",
];

#[derive(Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameFiles {
    /// `logs/Client.txt` in the install, the most recently written one first.
    pub client_txt: Vec<PathBuf>,
    /// `poe2_production_Config.ini` in the Proton prefix.
    pub config: Vec<PathBuf>,
}

/// Library folders listed in a Steam `libraryfolders.vdf`.
pub fn parse_library_folders(vdf: &str) -> Vec<PathBuf> {
    vdf.lines()
        .filter_map(|line| {
            let mut parts = line.split('"').skip(1).step_by(2);
            match (parts.next(), parts.next()) {
                (Some("path"), Some(path)) if !path.is_empty() => {
                    Some(PathBuf::from(path.replace("\\\\", "\\")))
                }
                _ => None,
            }
        })
        .collect()
}

fn libraries(home: &Path) -> Vec<PathBuf> {
    let mut libs: Vec<PathBuf> = Vec::new();
    let mut add = |path: PathBuf| {
        let canonical = fs::canonicalize(&path).unwrap_or(path);
        if !libs.contains(&canonical) {
            libs.push(canonical);
        }
    };

    for root in STEAM_ROOTS.iter().map(|r| home.join(r)) {
        if !root.join("steamapps").is_dir() {
            continue;
        }
        add(root.clone());
        for vdf in ["config/libraryfolders.vdf", "steamapps/libraryfolders.vdf"] {
            if let Ok(text) = fs::read_to_string(root.join(vdf)) {
                parse_library_folders(&text).into_iter().for_each(&mut add);
            }
        }
    }
    libs
}

fn newest_first(mut paths: Vec<PathBuf>) -> Vec<PathBuf> {
    paths.sort_by_key(|p| std::cmp::Reverse(fs::metadata(p).and_then(|m| m.modified()).ok()));
    paths
}

/// Looks for the game's files under every Steam library reachable from
/// `home`.
pub fn discover(home: &Path) -> GameFiles {
    let libs = libraries(home);
    let existing = |rel: &[&str]| -> Vec<PathBuf> {
        libs.iter()
            .map(|lib| rel.iter().fold(lib.clone(), |p, part| p.join(part)))
            .filter(|p| p.is_file())
            .collect()
    };

    GameFiles {
        client_txt: newest_first(existing(&[
            "steamapps",
            "common",
            GAME_DIR,
            "logs",
            "Client.txt",
        ])),
        config: newest_first(existing(&[
            "steamapps",
            "compatdata",
            POE2_APP_ID,
            "pfx",
            "drive_c",
            "users",
            "steamuser",
            "Documents",
            "My Games",
            GAME_DIR,
            "poe2_production_Config.ini",
        ])),
    }
}

/// A key binding from the game's config: a Windows virtual-key code and
/// the modifier flags the game stores after it (`85 2`).
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct KeyBinding {
    pub key: u32,
    pub modifiers: u32,
}

/// Reads `name` from the `[ACTION_KEYS]` section. Other sections, such as
/// `[LOGIN]`, are skipped without being looked at.
pub fn action_key(config: &str, name: &str) -> Option<KeyBinding> {
    let mut in_section = false;
    for line in config.lines() {
        let line = line.trim().trim_start_matches('\u{feff}');
        if line.starts_with('[') {
            in_section = line == "[ACTION_KEYS]";
            continue;
        }
        if !in_section {
            continue;
        }
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        if key.trim() != name {
            continue;
        }
        let mut numbers = value.split_whitespace().map(str::parse::<u32>);
        let key = numbers.next()?.ok()?;
        let modifiers = numbers.next().and_then(Result::ok).unwrap_or(0);
        return Some(KeyBinding { key, modifiers });
    }
    None
}

/// Windows virtual-key code of the Alt key (`VK_MENU`).
pub const VK_ALT: u32 = 18;

/// What the copy shortcut needs to know about the game's settings.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CopySettings {
    /// The "show advanced item descriptions" key. Ctrl+Alt+C gives the
    /// advanced text only while this is Alt (the game's default).
    pub advanced_descriptions: Option<KeyBinding>,
    pub advanced_is_alt: bool,
}

pub fn copy_settings(config: &str) -> CopySettings {
    let advanced = action_key(config, "show_advanced_item_descriptions");
    CopySettings {
        advanced_descriptions: advanced,
        // Missing key: the game falls back to its default, Alt.
        advanced_is_alt: advanced.is_none_or(|b| b.key == VK_ALT && b.modifiers == 0),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const CONFIG: &str = include_str!("../../tests/fixtures/game/action-keys.ini");

    #[test]
    fn reads_action_keys_only_from_their_section() {
        assert_eq!(
            action_key(CONFIG, "show_advanced_item_descriptions"),
            Some(KeyBinding {
                key: 18,
                modifiers: 0
            })
        );
        assert_eq!(
            action_key(CONFIG, "open_atlas_passives_screen"),
            Some(KeyBinding {
                key: 85,
                modifiers: 2
            })
        );
        assert_eq!(action_key(CONFIG, "account_name"), None);
        assert_eq!(action_key(CONFIG, "no_such_key"), None);
    }

    #[test]
    fn default_config_uses_alt_for_advanced_descriptions() {
        let s = copy_settings(CONFIG);
        assert!(s.advanced_is_alt);
        assert!(copy_settings("[UI]\n").advanced_is_alt);
        assert!(
            !copy_settings("[ACTION_KEYS]\nshow_advanced_item_descriptions=17\n").advanced_is_alt
        );
    }

    #[test]
    fn parses_library_folders_vdf() {
        let vdf = r#"
"libraryfolders"
{
	"0"
	{
		"path"		"/home/user/.local/share/Steam"
		"label"		""
		"apps"
		{
			"2694490"		"123"
		}
	}
	"1"
	{
		"path"		"/mnt/games/SteamLibrary"
	}
}"#;
        assert_eq!(
            parse_library_folders(vdf),
            [
                PathBuf::from("/home/user/.local/share/Steam"),
                PathBuf::from("/mnt/games/SteamLibrary")
            ]
        );
    }

    struct FakeHome(PathBuf);

    impl FakeHome {
        fn new(name: &str) -> Self {
            let dir =
                std::env::temp_dir().join(format!("waystone-game-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&dir);
            fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }

        fn file(&self, rel: &str, text: &str) -> PathBuf {
            let path = self.0.join(rel);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(&path, text).unwrap();
            path
        }
    }

    impl Drop for FakeHome {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    const LOG: &str = "steamapps/common/Path of Exile 2/logs/Client.txt";
    const INI: &str = "steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/Documents/My Games/Path of Exile 2/poe2_production_Config.ini";

    #[test]
    fn finds_nothing_without_steam() {
        let home = FakeHome::new("none");
        assert_eq!(discover(&home.0), GameFiles::default());
    }

    #[test]
    fn finds_native_install() {
        let home = FakeHome::new("native");
        let log = home.file(&format!(".local/share/Steam/{LOG}"), "");
        let ini = home.file(&format!(".local/share/Steam/{INI}"), "");
        let found = discover(&home.0);
        assert_eq!(found.client_txt, [fs::canonicalize(log).unwrap()]);
        assert_eq!(found.config, [fs::canonicalize(ini).unwrap()]);
    }

    #[test]
    fn finds_flatpak_and_snap_installs() {
        for root in [
            ".var/app/com.valvesoftware.Steam/.local/share/Steam",
            "snap/steam/common/.local/share/Steam",
        ] {
            let home = FakeHome::new(&root.replace('/', "_"));
            let log = home.file(&format!("{root}/{LOG}"), "");
            assert_eq!(
                discover(&home.0).client_txt,
                [fs::canonicalize(log).unwrap()]
            );
        }
    }

    #[test]
    fn finds_extra_library_from_vdf() {
        let home = FakeHome::new("library");
        let library = home.0.join("games/SteamLibrary");
        home.file(
            ".local/share/Steam/config/libraryfolders.vdf",
            &format!("\"path\"\t\t\"{}\"\n", library.display()),
        );
        fs::create_dir_all(home.0.join(".local/share/Steam/steamapps")).unwrap();
        let log = home.file(&format!("games/SteamLibrary/{LOG}"), "");
        assert_eq!(
            discover(&home.0).client_txt,
            [fs::canonicalize(log).unwrap()]
        );
    }
}

#[cfg(test)]
mod local_machine {
    /// Run with `cargo test real_discovery -- --ignored --nocapture` on a
    /// machine with PoE2 installed through Steam.
    #[test]
    #[ignore]
    fn real_discovery() {
        let home = std::path::PathBuf::from(std::env::var("HOME").unwrap());
        let found = super::discover(&home);
        println!("{found:#?}");
        if let Some(ini) = found.config.first() {
            let text = std::fs::read_to_string(ini).unwrap();
            println!("{:?}", super::copy_settings(&text));
        }
        assert!(!found.client_txt.is_empty());
    }
}
