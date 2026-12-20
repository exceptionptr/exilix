//! Whether PoE2 is the window in front. The game runs under Proton as an X11
//! window on Xwayland, where the window manager keeps `_NET_ACTIVE_WINDOW`
//! on the root window. A thread waits for that property to change (no
//! polling) and sends `game-in-front` when the answer changes. While a
//! Wayland window (Discord, a browser, Exilix itself) is in front, the
//! property names a window without the game's class, so it reads as "not in
//! front". Without X11 the answer stays `true`, so the overlay never hides
//! because of this.
//!
//! Pause mode: the same thread hides the overlay window while the game is
//! not running (no game window in `_NET_CLIENT_LIST`), unless edit mode is
//! on, because a full-screen overlay surface left over other apps could take
//! their focus. The tray icon turns gray while paused. Without X11 the game
//! counts as running.

use crate::game_window;
use std::sync::atomic::{AtomicBool, AtomicU8, Ordering};
use tauri::{AppHandle, Emitter};
use tauri_plugin_log::log::{info, warn};
use x11rb::connection::Connection;
use x11rb::protocol::Event;
use x11rb::protocol::xproto::{
    Atom, AtomEnum, ChangeWindowAttributesAux, ClientMessageEvent, ConnectionExt, EventMask, Window,
};

static IN_FRONT: AtomicBool = AtomicBool::new(true);
static RUNNING: AtomicBool = AtomicBool::new(true);
static EDITING: AtomicBool = AtomicBool::new(false);
/// What `show_or_hide` last did: 0 not yet, 1 shown, 2 paused (hidden).
static SHOWN: AtomicU8 = AtomicU8::new(0);
/// The tray icon's id (TrayIcon.ts).
const TRAY_ID: &str = "exilix";

/// The last answer, for a page that starts after the first event.
pub fn in_front() -> bool {
    IN_FRONT.load(Ordering::Relaxed)
}

/// Edit mode on or off (Passthrough.ts). The overlay stays shown in edit
/// mode, so Settings can be used while the game is not running.
pub fn set_editing(app: &AppHandle, on: bool) {
    EDITING.store(on, Ordering::Relaxed);
    show_or_hide(app);
}

/// Whether the overlay is paused (hidden because the game is not running).
pub fn paused() -> bool {
    SHOWN.load(Ordering::Relaxed) == 2
}

/// Shows pause mode in the tray: a gray icon and a tooltip. Also called by
/// the page once it made the tray icon, which may come after the first
/// pause.
pub fn update_tray(app: &AppHandle) {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return;
    };
    let Some(icon) = app.default_window_icon() else {
        return;
    };
    let paused = paused();
    let icon = if paused {
        gray(icon)
    } else {
        icon.clone().to_owned()
    };
    let tooltip = if paused {
        "Exilix: paused, Path of Exile 2 is not running"
    } else {
        "Exilix"
    };
    if let Err(e) = tray.set_icon(Some(icon)) {
        warn!("tray icon: {e}");
    }
    let _ = tray.set_tooltip(Some(tooltip));
}

/// A gray, half see-through copy of the app icon for pause mode.
fn gray(icon: &tauri::image::Image<'_>) -> tauri::image::Image<'static> {
    let mut rgba = icon.rgba().to_vec();
    for px in rgba.as_chunks_mut::<4>().0 {
        let [r, g, b, a] = [px[0], px[1], px[2], px[3]].map(u32::from);
        let y = ((r * 299 + g * 587 + b * 114) / 1000) as u8;
        px[0] = y;
        px[1] = y;
        px[2] = y;
        px[3] = (a / 2) as u8;
    }
    tauri::image::Image::new_owned(rgba, icon.width(), icon.height())
}

/// Shows the overlay window while the game runs or edit mode is on, and
/// pauses (hides) it otherwise. Hiding unmaps the layer surface;
/// gtk-layer-shell keeps its settings for the next show.
fn show_or_hide(app: &AppHandle) {
    use tauri::Manager;
    let show = RUNNING.load(Ordering::Relaxed) || EDITING.load(Ordering::Relaxed);
    let want = if show { 1 } else { 2 };
    if SHOWN.swap(want, Ordering::Relaxed) == want {
        return;
    }
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let done = if show { window.show() } else { window.hide() };
    match done {
        Ok(()) => info!("overlay {}", if show { "shown" } else { "paused" }),
        Err(e) => warn!("overlay show/hide: {e}"),
    }
    update_tray(app);
}

/// Starts the watcher. Call it after the window was first shown.
pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        if let Err(e) = run(&app) {
            warn!("game in front: not watched: {e}");
            IN_FRONT.store(true, Ordering::Relaxed);
            let _ = app.emit("game-in-front", true);
            RUNNING.store(true, Ordering::Relaxed);
            show_or_hide(&app);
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
    let clients = conn
        .intern_atom(false, b"_NET_CLIENT_LIST")?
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
        let game = game_window::find(&conn, root);
        if let Some((x, y)) = game.and_then(|g| game_window::center(&conn, root, g)) {
            follow_game(app, x, y);
        }
        if RUNNING.swap(game.is_some(), Ordering::Relaxed) != game.is_some() {
            info!("game running: {}", game.is_some());
        }
        show_or_hide(app);
        let now = game_active(&conn, root, active);
        if last != Some(now) {
            last = Some(now);
            IN_FRONT.store(now, Ordering::Relaxed);
            app.emit("game-in-front", now)?;
        }
        // Sleeps until the active window changes or a window opens or closes.
        while !matches!(conn.wait_for_event()?,
            Event::PropertyNotify(e) if e.atom == active || e.atom == clients)
        {}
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

#[cfg(test)]
mod tests {
    use super::gray;

    #[test]
    fn pause_icon_is_gray_and_faded() {
        let icon = tauri::image::Image::new_owned(vec![255, 0, 0, 255, 10, 200, 30, 128], 2, 1);
        let g = gray(&icon);
        assert_eq!((g.width(), g.height()), (2, 1));
        assert_eq!(g.rgba(), &[76, 76, 76, 127, 123, 123, 123, 64]);
    }
}
