//! Keys Exilix needs only for a while: Escape while edit mode is on, the
//! act-decoder's layout and reset keys while its layouts are shown. While
//! the game has the keyboard, Exilix only sees keys it grabs on X11 (the game
//! runs on Xwayland), so each group of keys is grabbed while it is needed,
//! and only then: otherwise the keys stay the game's.
//!
//! This uses its own X11 connection and thread instead of the global-shortcut
//! plugin. The plugin holds its lock while the main thread waits for its
//! hotkey thread, and that thread takes the same lock for each key event; a
//! key event during a register froze the window. Changing these keys often
//! made that likely. Here, grabbing only sends requests and never waits, and
//! the lock below is never held while waiting for the X server.

use serde::Serialize;
use std::collections::HashMap;
use std::sync::{Arc, Mutex, OnceLock};
use tauri::{AppHandle, Emitter};
use tauri_plugin_log::log::{info, warn};
use x11rb::connection::Connection;
use x11rb::protocol::Event;
use x11rb::protocol::xproto::{
    ConnectionExt, GrabMode, KeyButMask, Keycode, Keysym, ModMask, Window,
};
use x11rb::rust_connection::RustConnection;

/// One grabbed key: the name the page asked for, and how X11 sees it.
#[derive(Clone)]
struct Key {
    name: String,
    code: Keycode,
    /// `None`: any modifiers (Escape).
    mods: Option<ModMask>,
    /// Act on release instead of press.
    on_release: bool,
}

struct State {
    conn: Arc<RustConnection>,
    root: Window,
    /// Keycodes by keysym, read once.
    codes: HashMap<Keysym, Keycode>,
    groups: Mutex<HashMap<String, Vec<Key>>>,
}

static STATE: OnceLock<State> = OnceLock::new();

#[derive(Clone, Serialize)]
struct Pressed {
    group: String,
    key: String,
}

type Error = Box<dyn std::error::Error>;

/// Caps Lock and Num Lock change the modifier state; grab with and without.
fn locks() -> [ModMask; 4] {
    [
        ModMask::from(0u16),
        ModMask::LOCK,
        ModMask::M2,
        ModMask::LOCK | ModMask::M2,
    ]
}

/// The modifiers a key can be bound with.
fn mods_of(state: KeyButMask) -> ModMask {
    let used = KeyButMask::CONTROL | KeyButMask::SHIFT | KeyButMask::MOD1 | KeyButMask::MOD4;
    ModMask::from(u16::from(state & used))
}

/// Opens the connection and waits for grabbed keys on its own thread.
pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        if let Err(e) = run(&app) {
            warn!("key grab: not available: {e}");
        }
    });
}

fn run(app: &AppHandle) -> Result<(), Error> {
    let (conn, screen) = x11rb::connect(None)?;
    let conn = Arc::new(conn);
    let root = conn.setup().roots[screen].root;
    let codes = keycodes(&conn)?;
    let _ = STATE.set(State {
        conn: conn.clone(),
        root,
        codes,
        groups: Mutex::new(HashMap::new()),
    });
    info!("key grab: ready");
    loop {
        let (code, state, release) = match conn.wait_for_event()? {
            Event::KeyPress(e) => (e.detail, e.state, false),
            Event::KeyRelease(e) => (e.detail, e.state, true),
            Event::Error(e) => {
                warn!("key grab: {e:?}");
                continue;
            }
            _ => continue,
        };
        let held = mods_of(state);
        let hit = STATE.get().and_then(|s| {
            let groups = s.groups.lock().ok()?;
            groups.iter().find_map(|(group, keys)| {
                keys.iter()
                    .find(|k| {
                        k.code == code
                            && k.on_release == release
                            && k.mods.is_none_or(|m| m == held)
                    })
                    .map(|k| Pressed {
                        group: group.clone(),
                        key: k.name.clone(),
                    })
            })
        });
        if let Some(p) = hit {
            app.emit("grabbed-key", p)?;
        }
    }
}

fn keycodes(conn: &RustConnection) -> Result<HashMap<Keysym, Keycode>, Error> {
    let setup = conn.setup();
    let (min, max) = (setup.min_keycode, setup.max_keycode);
    let map = conn.get_keyboard_mapping(min, max - min + 1)?.reply()?;
    let per = usize::from(map.keysyms_per_keycode.max(1));
    let mut codes = HashMap::new();
    for (i, syms) in map.keysyms.chunks(per).enumerate() {
        let Ok(i) = u8::try_from(i) else { break };
        for s in syms.iter().filter(|s| **s != 0) {
            codes.entry(*s).or_insert(min + i);
        }
    }
    Ok(codes)
}

/// X11's keysym for a key name as the settings write it: one character
/// ("3", "-", "q"), F1 to F24, or Escape.
fn keysym(name: &str) -> Option<Keysym> {
    match name {
        "Escape" => return Some(0xff1b),
        "Minus" => return Some(0x2d),
        _ => {}
    }
    if let Some(n) = name.strip_prefix('F').and_then(|n| n.parse::<u32>().ok()) {
        return (1..=24).contains(&n).then(|| 0xffbd + n);
    }
    let mut chars = name.chars();
    match (chars.next(), chars.next()) {
        (Some(c), None) if c.is_ascii_graphic() => Some(u32::from(c.to_ascii_lowercase())),
        _ => None,
    }
}

/// "Control+Shift+3" as X11 modifiers and keysym.
fn parse(shortcut: &str) -> Option<(ModMask, Keysym)> {
    let mut parts: Vec<&str> = shortcut.split('+').collect();
    let key = parts.pop()?;
    let mut mods = ModMask::from(0u16);
    for m in parts {
        mods |= match m {
            "Control" | "Ctrl" => ModMask::CONTROL,
            "Shift" => ModMask::SHIFT,
            "Alt" => ModMask::M1,
            "Super" | "Meta" | "Command" => ModMask::M4,
            _ => return None,
        };
    }
    Some((mods, keysym(key)?))
}

fn grab(s: &State, k: &Key, on: bool) {
    let masks: Vec<ModMask> = match k.mods {
        None => vec![ModMask::ANY],
        Some(m) => locks().iter().map(|l| m | *l).collect(),
    };
    for m in masks {
        // Dropped cookies report errors as events, logged by the thread.
        let sent = if on {
            s.conn
                .grab_key(false, s.root, m, k.code, GrabMode::ASYNC, GrabMode::ASYNC)
                .map(drop)
        } else {
            s.conn.ungrab_key(k.code, s.root, m).map(drop)
        };
        if let Err(e) = sent {
            warn!("key grab: {e}");
        }
    }
}

/// Replaces the keys of `group` with `keys` (empty: none). Escape acts on
/// release with any modifiers; other keys on press with exactly theirs.
/// Returns the keys that cannot be grabbed.
pub fn set(group: &str, keys: &[String]) -> Vec<String> {
    let Some(s) = STATE.get() else {
        return Vec::new();
    };
    let mut bad = Vec::new();
    let new: Vec<Key> = keys
        .iter()
        .filter_map(|name| {
            let key = if name == "Escape" {
                s.codes.get(&0xff1b).map(|c| Key {
                    name: name.clone(),
                    code: *c,
                    mods: None,
                    on_release: true,
                })
            } else {
                parse(name).and_then(|(mods, sym)| {
                    s.codes.get(&sym).map(|c| Key {
                        name: name.clone(),
                        code: *c,
                        mods: Some(mods),
                        on_release: false,
                    })
                })
            };
            if key.is_none() {
                bad.push(name.clone());
            }
            key
        })
        .collect();
    let Ok(mut groups) = s.groups.lock() else {
        return bad;
    };
    for k in groups.remove(group).unwrap_or_default() {
        grab(s, &k, false);
    }
    for k in &new {
        grab(s, k, true);
    }
    groups.insert(group.to_owned(), new);
    if let Err(e) = s.conn.flush() {
        warn!("key grab: {e}");
    }
    bad
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shortcuts() {
        assert_eq!(parse("Control+3"), Some((ModMask::CONTROL, 0x33)));
        assert_eq!(parse("Control+-"), Some((ModMask::CONTROL, 0x2d)));
        assert_eq!(
            parse("Control+Shift+Q"),
            Some((ModMask::CONTROL | ModMask::SHIFT, 0x71))
        );
        assert_eq!(parse("Alt+F5"), Some((ModMask::M1, 0xffc2)));
        assert_eq!(parse("Control+Nope"), None);
        assert_eq!(parse("Hyper+3"), None);
    }
}
