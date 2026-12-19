//! Runs the overlay as a Wayland layer-shell surface (wlr-layer-shell, which
//! KWin, Hyprland and Sway support), so it sits in the compositor's overlay
//! layer above fullscreen games, on a monitor Exilix chooses, without a
//! KWin rule.
//!
//! `libgtk-layer-shell.so.0` is loaded at runtime. When it is missing, or the
//! session is not Wayland, or the compositor lacks the protocol, the window
//! stays a normal always-on-top window (the old behavior). See ADR 0001 D6.
//!
//! The `gtk-layer-shell` crate is not used: it is built for gtk-rs 0.18 and
//! Tauri uses 0.19, and two GTK binding versions cannot be linked together.

use gtk::glib::translate::ToGlibPtr;
use gtk::prelude::*;
use std::ffi::{CStr, c_char, c_int};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use tauri_plugin_log::log::info;

static ACTIVE: AtomicBool = AtomicBool::new(false);
/// Top-left corner of the overlay's monitor in the desktop layout.
static ORIGIN: Mutex<(i32, i32)> = Mutex::new((0, 0));
/// Middle of the game's window when it was last seen, to put the overlay
/// back on the game's monitor after monitors change.
static LAST_GAME_POINT: Mutex<Option<(i32, i32)>> = Mutex::new(None);

thread_local! {
    /// The monitor the overlay is on. GTK objects live on the main thread.
    static CURRENT: std::cell::RefCell<Option<gtk::gdk::Monitor>> =
        const { std::cell::RefCell::new(None) };
}

/// Where the overlay's monitor starts in desktop coordinates, which are also
/// Xwayland's root coordinates when monitors are not scaled.
pub fn origin() -> (i32, i32) {
    *ORIGIN.lock().unwrap_or_else(|p| p.into_inner())
}

/// Whether the overlay runs as a layer-shell surface.
pub fn is_active() -> bool {
    ACTIVE.load(Ordering::Relaxed)
}

type GtkWindowPtr = *mut gtk::ffi::GtkWindow;

// Enum values from gtk-layer-shell.h.
const LAYER_OVERLAY: c_int = 3;
const EDGES: [c_int; 4] = [0, 1, 2, 3]; // left, right, top, bottom
const KEYBOARD_NONE: c_int = 0;
const KEYBOARD_ON_DEMAND: c_int = 2;

struct Api {
    is_supported: unsafe extern "C" fn() -> c_int,
    init_for_window: unsafe extern "C" fn(GtkWindowPtr),
    set_namespace: unsafe extern "C" fn(GtkWindowPtr, *const c_char),
    set_layer: unsafe extern "C" fn(GtkWindowPtr, c_int),
    set_anchor: unsafe extern "C" fn(GtkWindowPtr, c_int, c_int),
    set_exclusive_zone: unsafe extern "C" fn(GtkWindowPtr, c_int),
    set_keyboard_mode: unsafe extern "C" fn(GtkWindowPtr, c_int),
    set_monitor: unsafe extern "C" fn(GtkWindowPtr, *mut gtk::gdk::ffi::GdkMonitor),
}

fn api() -> Option<&'static Api> {
    static API: OnceLock<Option<Api>> = OnceLock::new();
    API.get_or_init(load).as_ref()
}

/// Loads the library and its functions. The function types match
/// gtk-layer-shell.h.
fn load() -> Option<Api> {
    // SAFETY: dlopen and dlsym are called with valid C strings; each symbol
    // is cast to the signature declared in gtk-layer-shell.h.
    unsafe {
        let lib = libc::dlopen(c"libgtk-layer-shell.so.0".as_ptr(), libc::RTLD_NOW);
        if lib.is_null() {
            return None;
        }
        let sym = |name: &CStr| {
            let ptr = libc::dlsym(lib, name.as_ptr());
            (!ptr.is_null()).then_some(ptr)
        };
        Some(Api {
            is_supported: std::mem::transmute(sym(c"gtk_layer_is_supported")?),
            init_for_window: std::mem::transmute(sym(c"gtk_layer_init_for_window")?),
            set_namespace: std::mem::transmute(sym(c"gtk_layer_set_namespace")?),
            set_layer: std::mem::transmute(sym(c"gtk_layer_set_layer")?),
            set_anchor: std::mem::transmute(sym(c"gtk_layer_set_anchor")?),
            set_exclusive_zone: std::mem::transmute(sym(c"gtk_layer_set_exclusive_zone")?),
            set_keyboard_mode: std::mem::transmute(sym(c"gtk_layer_set_keyboard_mode")?),
            set_monitor: std::mem::transmute(sym(c"gtk_layer_set_monitor")?),
        })
    }
}

fn window_ptr(window: &gtk::ApplicationWindow) -> GtkWindowPtr {
    let window: &gtk::Window = window.upcast_ref();
    window.to_glib_none().0
}

/// Monitors as GTK sees them: index, model and geometry, for logs and the
/// settings UI.
pub fn monitors(window: &gtk::ApplicationWindow) -> Vec<(i32, String, gtk::gdk::Rectangle)> {
    let display = window.display();
    (0..display.n_monitors())
        .filter_map(|i| {
            let m = display.monitor(i)?;
            Some((
                i,
                m.model().map(|s| s.to_string()).unwrap_or_default(),
                m.geometry(),
            ))
        })
        .collect()
}

/// The monitor `EXILIX_MONITOR` (an index) names, if set.
fn chosen_monitor(window: &gtk::ApplicationWindow) -> Option<gtk::gdk::Monitor> {
    let i = std::env::var("EXILIX_MONITOR").ok()?.parse::<i32>().ok()?;
    window.display().monitor(i)
}

/// The monitor the overlay belongs on: `EXILIX_MONITOR` if set, otherwise
/// the monitor the game was last seen on, otherwise the largest monitor.
fn pick_monitor(window: &gtk::ApplicationWindow) -> Option<gtk::gdk::Monitor> {
    if let Some(m) = chosen_monitor(window) {
        return Some(m);
    }
    let display = window.display();
    let game = *LAST_GAME_POINT.lock().unwrap_or_else(|p| p.into_inner());
    if let Some(m) = game.and_then(|(x, y)| monitor_containing(&display, x, y)) {
        return Some(m);
    }
    (0..display.n_monitors())
        .filter_map(|i| display.monitor(i))
        .max_by_key(|m| {
            let g = m.geometry();
            g.width() * g.height()
        })
}

/// The monitor whose area holds (`x`, `y`). Unlike `monitor_at_point`, no
/// nearest monitor when none does: after the game's monitor is gone, the
/// overlay goes to the largest one instead.
fn monitor_containing(display: &gtk::gdk::Display, x: i32, y: i32) -> Option<gtk::gdk::Monitor> {
    (0..display.n_monitors())
        .filter_map(|i| display.monitor(i))
        .find(|m| {
            let g = m.geometry();
            x >= g.x() && x < g.x() + g.width() && y >= g.y() && y < g.y() + g.height()
        })
}

/// When a monitor is unplugged or switched off (a DisplayPort monitor going
/// to sleep, a monitor disabled in the display settings), KWin closes the
/// layer surfaces on it. gtk-layer-shell 0.10 ignores that `closed` event
/// and GTK still counts the window as shown, so nothing is drawn until the
/// overlay gets a new surface. Setting another monitor gives it one. When a
/// monitor comes back, the overlay returns to the game's monitor.
fn watch_monitors(window: &gtk::ApplicationWindow) {
    let display = window.display();
    let w = window.clone();
    display.connect_monitor_removed(move |_, removed| {
        let ours = CURRENT.with_borrow(|c| c.as_ref() == Some(removed));
        if ours {
            info!("the overlay's monitor is gone");
            CURRENT.set(None);
            move_to_best(&w);
        }
    });
    let w = window.clone();
    display.connect_monitor_added(move |_, added| {
        // A new monitor's name and position arrive after it is added.
        let later = w.clone();
        added.connect_geometry_notify(move |_| move_to_best(&later));
        move_to_best(&w);
    });
}

/// Moves the overlay to `pick_monitor` if it is not there, and keeps
/// `origin` in step with its monitor's position.
fn move_to_best(window: &gtk::ApplicationWindow) {
    let Some(api) = api().filter(|_| is_active()) else {
        return;
    };
    let Some(monitor) = pick_monitor(window) else {
        return;
    };
    if CURRENT.with_borrow(|c| c.as_ref() == Some(&monitor)) {
        let g = monitor.geometry();
        let mut origin = ORIGIN.lock().unwrap_or_else(|p| p.into_inner());
        if *origin != (g.x(), g.y()) {
            *origin = (g.x(), g.y());
            info!("overlay monitor is at {},{}", g.x(), g.y());
        }
        return;
    }
    let model = monitor.model().map(|s| s.to_string()).unwrap_or_default();
    let g = monitor.geometry();
    info!("overlay moves to {model} at {},{}", g.x(), g.y());
    unsafe { set_monitor(api, window_ptr(window), &monitor) };
}

/// Turns the (not yet shown) window into a full-screen overlay layer
/// surface. Returns false and changes nothing when layer-shell is not
/// available.
pub fn apply(window: &gtk::ApplicationWindow) -> bool {
    if !window.display().backend().is_wayland() {
        return false;
    }
    let Some(api) = api() else {
        return false;
    };
    let w = window_ptr(window);
    unsafe {
        if (api.is_supported)() == 0 {
            return false;
        }
        (api.init_for_window)(w);
        (api.set_namespace)(w, c"exilix".as_ptr());
        (api.set_layer)(w, LAYER_OVERLAY);
        for edge in EDGES {
            (api.set_anchor)(w, edge, 1);
        }
        // Cover panels too, like a fullscreen game does.
        (api.set_exclusive_zone)(w, -1);
        (api.set_keyboard_mode)(w, KEYBOARD_NONE);
        if let Some(monitor) = pick_monitor(window) {
            set_monitor(api, w, &monitor);
        }
    }
    ACTIVE.store(true, Ordering::Relaxed);
    watch_monitors(window);
    true
}

/// Puts the overlay on `monitor` and remembers where that monitor starts.
/// gtk-layer-shell remaps a shown window so the change takes effect.
unsafe fn set_monitor(api: &Api, w: GtkWindowPtr, monitor: &gtk::gdk::Monitor) {
    unsafe { (api.set_monitor)(w, monitor.to_glib_none().0) };
    CURRENT.set(Some(monitor.clone()));
    let g = monitor.geometry();
    *ORIGIN.lock().unwrap_or_else(|p| p.into_inner()) = (g.x(), g.y());
}

/// Moves the overlay to the monitor at desktop point (`x`, `y`), the middle
/// of the game's window, unless it is there already or `EXILIX_MONITOR`
/// fixes the monitor. Xwayland's root coordinates match GDK's monitor
/// geometry when monitors are not scaled (see `origin`).
pub fn follow(window: &gtk::ApplicationWindow, x: i32, y: i32) {
    let Some(api) = api().filter(|_| is_active()) else {
        return;
    };
    *LAST_GAME_POINT.lock().unwrap_or_else(|p| p.into_inner()) = Some((x, y));
    if chosen_monitor(window).is_some() {
        return;
    }
    let Some(monitor) = window.display().monitor_at_point(x, y) else {
        return;
    };
    let g = monitor.geometry();
    if origin() == (g.x(), g.y()) {
        return;
    }
    let model = monitor.model().map(|s| s.to_string()).unwrap_or_default();
    info!("overlay follows the game to {model} at {},{}", g.x(), g.y());
    unsafe { set_monitor(api, window_ptr(window), &monitor) };
}

/// The overlay may take the keyboard when clicked (ON_DEMAND) only while you
/// type in it (Passthrough.ts); otherwise it never takes it, and the game
/// stays the active window.
pub fn set_interactive(window: &gtk::ApplicationWindow, interactive: bool) {
    let Some(api) = api().filter(|_| is_active()) else {
        return;
    };
    let mode = if interactive {
        KEYBOARD_ON_DEMAND
    } else {
        KEYBOARD_NONE
    };
    unsafe { (api.set_keyboard_mode)(window_ptr(window), mode) };
}
