//! Escape leaves edit mode (Passthrough.ts). While the game has the keyboard,
//! Exilix only sees keys it grabs on X11 (the game runs on Xwayland), so
//! Escape is grabbed while edit mode is on, and only then: in play mode it
//! stays the game's.
//!
//! This uses its own X11 connection and thread instead of the global-shortcut
//! plugin. The plugin holds its lock while the main thread waits for its
//! hotkey thread, and that thread takes the same lock for each key event; a
//! key event during a register froze the window. Registering Escape on every
//! switch into edit mode made that likely. Here, grabbing only sends a request
//! and never waits.

use std::sync::{Arc, OnceLock};
use tauri::{AppHandle, Emitter};
use tauri_plugin_log::log::{info, warn};
use x11rb::connection::Connection;
use x11rb::protocol::Event;
use x11rb::protocol::xproto::{ConnectionExt, GrabMode, Keycode, ModMask, Window};
use x11rb::rust_connection::RustConnection;

/// X11's keysym for Escape.
const XK_ESCAPE: u32 = 0xff1b;

struct Grab {
    conn: Arc<RustConnection>,
    root: Window,
    key: Keycode,
}

static GRAB: OnceLock<Grab> = OnceLock::new();

type Error = Box<dyn std::error::Error>;

/// Opens the connection and waits for Escape on its own thread.
pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        if let Err(e) = run(&app) {
            warn!("escape key: not available: {e}");
        }
    });
}

fn run(app: &AppHandle) -> Result<(), Error> {
    let (conn, screen) = x11rb::connect(None)?;
    let conn = Arc::new(conn);
    let root = conn.setup().roots[screen].root;
    let key = escape_keycode(&conn)?;
    let _ = GRAB.set(Grab {
        conn: conn.clone(),
        root,
        key,
    });
    info!("escape key: ready (keycode {key})");
    loop {
        match conn.wait_for_event()? {
            // On release: the press stays grabbed too, so the game gets
            // neither.
            Event::KeyRelease(e) if e.detail == key => {
                app.emit("edit-escape", ())?;
            }
            Event::Error(e) => warn!("escape key: {e:?}"),
            _ => {}
        }
    }
}

fn escape_keycode(conn: &RustConnection) -> Result<Keycode, Error> {
    let setup = conn.setup();
    let (min, max) = (setup.min_keycode, setup.max_keycode);
    let map = conn.get_keyboard_mapping(min, max - min + 1)?.reply()?;
    let per = usize::from(map.keysyms_per_keycode.max(1));
    map.keysyms
        .chunks(per)
        .position(|syms| syms.contains(&XK_ESCAPE))
        .and_then(|i| u8::try_from(i).ok())
        .map(|i| min + i)
        .ok_or_else(|| "no key for Escape".into())
}

/// Grabs Escape (`on`) or lets it go. Errors arrive as events and are logged
/// by the thread; this never waits for the X server.
pub fn hold(on: bool) {
    let Some(g) = GRAB.get() else {
        return;
    };
    let sent = if on {
        g.conn
            .grab_key(
                false,
                g.root,
                ModMask::ANY,
                g.key,
                GrabMode::ASYNC,
                GrabMode::ASYNC,
            )
            .map(drop)
    } else {
        g.conn.ungrab_key(g.key, g.root, ModMask::ANY).map(drop)
    };
    if let Err(e) = sent.and_then(|_| g.conn.flush()) {
        warn!("escape key: {e}");
    }
}
