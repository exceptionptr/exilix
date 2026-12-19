//! Whether PoE2 is the window in front. The game runs under Proton as an X11
//! window on Xwayland, where the window manager keeps `_NET_ACTIVE_WINDOW`
//! on the root window. A thread waits for that property to change (no
//! polling) and sends `game-in-front` when the answer changes. While a
//! Wayland window (Discord, a browser, Exilix itself) is in front, the
//! property names a window without the game's class, so it reads as "not in
//! front". Without X11 the answer stays `true`, so the overlay never hides
//! because of this.

use crate::game_window;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter};
use tauri_plugin_log::log::{info, warn};
use x11rb::connection::Connection;
use x11rb::protocol::Event;
use x11rb::protocol::xproto::{
    Atom, AtomEnum, ChangeWindowAttributesAux, ClientMessageEvent, ConnectionExt, EventMask, Window,
};

static IN_FRONT: AtomicBool = AtomicBool::new(true);

/// The last answer, for a page that starts after the first event.
pub fn in_front() -> bool {
    IN_FRONT.load(Ordering::Relaxed)
}

pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        if let Err(e) = run(&app) {
            warn!("game in front: not watched: {e}");
            IN_FRONT.store(true, Ordering::Relaxed);
            let _ = app.emit("game-in-front", true);
        }
    });
}

type Error = Box<dyn std::error::Error>;

fn run(app: &AppHandle) -> Result<(), Error> {
    let (conn, screen) = x11rb::connect(None)?;
    let root = conn.setup().roots[screen].root;
    let active = conn
        .intern_atom(false, b"_NET_ACTIVE_WINDOW")?
        .reply()?
        .atom;
    conn.change_window_attributes(
        root,
        &ChangeWindowAttributesAux::new().event_mask(EventMask::PROPERTY_CHANGE),
    )?;
    conn.flush()?;
    info!("game in front: watching the active window");

    let mut last = None;
    loop {
        if let Some(game) = game_window::find(&conn, root) {
            if let Some((x, y)) = game_window::center(&conn, root, game) {
                follow_game(app, x, y);
            }
        }
        let now = game_active(&conn, root, active);
        if last != Some(now) {
            last = Some(now);
            IN_FRONT.store(now, Ordering::Relaxed);
            app.emit("game-in-front", now)?;
        }
        // Sleeps until the next change of the active window.
        while !matches!(conn.wait_for_event()?, Event::PropertyNotify(e) if e.atom == active) {}
    }
}

/// Moves the overlay to the monitor the game is on (layer_shell.rs). GTK
/// may only be used on the main thread.
#[cfg(target_os = "linux")]
fn follow_game(app: &AppHandle, x: i32, y: i32) {
    use tauri::Manager;
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let _ = app.run_on_main_thread(move || {
        if let Ok(gtk_window) = window.gtk_window() {
            crate::layer_shell::follow(&gtk_window, x, y);
        }
    });
}

#[cfg(not(target_os = "linux"))]
fn follow_game(_app: &AppHandle, _x: i32, _y: i32) {}

/// True when the active window is the game, or when no game window is found
/// at all (then this cannot tell, and the overlay must not hide).
fn game_active(conn: &impl Connection, root: Window, active: Atom) -> bool {
    let window = conn
        .get_property(false, root, active, AtomEnum::WINDOW, 0, 1)
        .ok()
        .and_then(|c| c.reply().ok())
        .and_then(|p| p.value32().and_then(|mut v| v.next()))
        .unwrap_or(0);
    if window != 0 && game_window::is_game(conn, window) {
        return true;
    }
    game_window::find(conn, root).is_none()
}

/// Brings the game back to the front after Exilix had the keyboard, the way
/// a taskbar click does: a `_NET_ACTIVE_WINDOW` request with source 2
/// (pager) to the window manager. Window management only; nothing is sent
/// to the game.
pub fn activate_game() -> Result<(), Error> {
    let (conn, screen) = x11rb::connect(None)?;
    let root = conn.setup().roots[screen].root;
    let game = game_window::find(&conn, root).ok_or("the game's window was not found")?;
    let active = conn
        .intern_atom(false, b"_NET_ACTIVE_WINDOW")?
        .reply()?
        .atom;
    let request = ClientMessageEvent::new(32, game, active, [2u32, 0, 0, 0, 0]);
    conn.send_event(
        false,
        root,
        EventMask::SUBSTRUCTURE_REDIRECT | EventMask::SUBSTRUCTURE_NOTIFY,
        request,
    )?;
    conn.flush()?;
    Ok(())
}
