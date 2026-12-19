//! Finds PoE2's window on X11 (Xwayland). Steam gives it the class
//! `steam_app_2694490`; the standalone client under Wine or Lutris has
//! another class, but both are titled "Path of Exile 2". A window counts as
//! the game when either matches, so the overlay, stash-ninja and focus work
//! with both clients.

use crate::game::POE2_APP_ID;
use x11rb::connection::Connection;
use x11rb::protocol::xproto::{AtomEnum, ConnectionExt, Window};

const TITLE: &[u8] = b"Path of Exile 2";

fn property(conn: &impl Connection, w: Window, prop: u32, kind: u32) -> Option<Vec<u8>> {
    conn.get_property(false, w, prop, kind, 0, 256)
        .ok()?
        .reply()
        .ok()
        .map(|p| p.value)
}

/// True for the game's window. A window that closes while we look is not
/// the game.
pub fn is_game(conn: &impl Connection, w: Window) -> bool {
    let class = format!("steam_app_{POE2_APP_ID}");
    let by_class = property(conn, w, AtomEnum::WM_CLASS.into(), AtomEnum::STRING.into())
        .is_some_and(|v| v.split(|b| *b == 0).any(|s| s == class.as_bytes()));
    if by_class {
        return true;
    }
    let utf8 = conn
        .intern_atom(false, b"UTF8_STRING")
        .ok()
        .and_then(|c| c.reply().ok())
        .map(|r| r.atom);
    let net_name = conn
        .intern_atom(false, b"_NET_WM_NAME")
        .ok()
        .and_then(|c| c.reply().ok())
        .map(|r| r.atom);
    let title = match (net_name, utf8) {
        (Some(n), Some(u)) => property(conn, w, n, u),
        _ => None,
    }
    .or_else(|| property(conn, w, AtomEnum::WM_NAME.into(), AtomEnum::STRING.into()));
    title.is_some_and(|t| t == TITLE)
}

/// The game's window among the window manager's client windows.
pub fn find(conn: &impl Connection, root: Window) -> Option<Window> {
    let list = conn
        .intern_atom(false, b"_NET_CLIENT_LIST")
        .ok()?
        .reply()
        .ok()?
        .atom;
    conn.get_property(false, root, list, AtomEnum::WINDOW, 0, 4096)
        .ok()?
        .reply()
        .ok()?
        .value32()?
        .find(|w| is_game(conn, *w))
}

/// The middle of the game's window in root (desktop) coordinates, to pick
/// the monitor the game is on.
pub fn center(conn: &impl Connection, root: Window, w: Window) -> Option<(i32, i32)> {
    let size = conn.get_geometry(w).ok()?.reply().ok()?;
    let at = conn
        .translate_coordinates(w, root, 0, 0)
        .ok()?
        .reply()
        .ok()?;
    Some((
        i32::from(at.dst_x) + i32::from(size.width) / 2,
        i32::from(at.dst_y) + i32::from(size.height) / 2,
    ))
}
