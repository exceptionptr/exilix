//! Reads a part of the game's window from X11 (ADR 0005). PoE2 under Proton
//! is an X11 window on Xwayland, so this needs no permission prompt. Called
//! only for a feature the user switched on; pictures stay in memory.

use crate::game::POE2_APP_ID;
use crate::stash::Gray;
use std::thread::sleep;
use std::time::Duration;
use x11rb::connection::Connection;
use x11rb::protocol::xproto::{AtomEnum, ConnectionExt, ImageFormat, Window};
use x11rb::rust_connection::RustConnection;

/// The first read after a pause can return a picture that is minutes old;
/// later reads are current (ADR 0005). So read a few pixels, wait, and
/// then read the picture. Every read from 20 ms on was current.
const REFRESH: Duration = Duration::from_millis(20);

pub struct GameWindow {
    conn: RustConnection,
    id: Window,
    /// Top-left corner in desktop coordinates.
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

fn text(e: impl std::fmt::Display) -> String {
    e.to_string()
}

impl GameWindow {
    /// Finds the game by the window class Steam gives it.
    pub fn find() -> Result<Self, String> {
        let (conn, screen) = x11rb::connect(None).map_err(text)?;
        let root = conn.setup().roots[screen].root;
        let list = conn
            .intern_atom(false, b"_NET_CLIENT_LIST")
            .map_err(text)?
            .reply()
            .map_err(text)?
            .atom;
        let windows: Vec<Window> = conn
            .get_property(false, root, list, AtomEnum::WINDOW, 0, 4096)
            .map_err(text)?
            .reply()
            .map_err(text)?
            .value32()
            .map(Iterator::collect)
            .unwrap_or_default();

        let class = format!("steam_app_{POE2_APP_ID}");
        // A window that closes while we look is skipped, not an error.
        let is_game = |w: &Window| {
            conn.get_property(false, *w, AtomEnum::WM_CLASS, AtomEnum::STRING, 0, 256)
                .ok()
                .and_then(|c| c.reply().ok())
                .is_some_and(|p| p.value.split(|b| *b == 0).any(|s| s == class.as_bytes()))
        };
        let id = windows
            .into_iter()
            .find(is_game)
            .ok_or("the game's window was not found")?;

        let size = conn.get_geometry(id).map_err(text)?.reply().map_err(text)?;
        let at = conn
            .translate_coordinates(id, root, 0, 0)
            .map_err(text)?
            .reply()
            .map_err(text)?;
        Ok(Self {
            id,
            x: at.dst_x.into(),
            y: at.dst_y.into(),
            width: size.width.into(),
            height: size.height.into(),
            conn,
        })
    }

    /// The window's top-left `width` x `height` pixels, in gray.
    pub fn capture(&self, width: u32, height: u32) -> Result<Gray, String> {
        self.pixels(16, 16)?;
        sleep(REFRESH);
        self.read(width, height)
    }

    fn read(&self, width: u32, height: u32) -> Result<Gray, String> {
        let (w, h) = (width.min(self.width), height.min(self.height));
        Gray::from_bgrx(w as usize, h as usize, &self.pixels(w, h)?)
            .ok_or_else(|| "the game's window has an unknown pixel format".into())
    }

    fn pixels(&self, w: u32, h: u32) -> Result<Vec<u8>, String> {
        let side = |v: u32| u16::try_from(v).map_err(text);
        Ok(self
            .conn
            .get_image(ImageFormat::Z_PIXMAP, self.id, 0, 0, side(w)?, side(h)?, !0)
            .map_err(text)?
            .reply()
            .map_err(text)?
            .data)
    }
}

/// Needs PoE2 running: `cargo test live_window -- --ignored --nocapture`.
#[cfg(test)]
mod local_machine {
    use super::*;
    use crate::stash;

    #[test]
    #[ignore = "needs the game running"]
    fn live_window() {
        let tabs: serde_json::Value =
            serde_json::from_str(include_str!("../../src/assets/exile-ui/stash-tabs-2.json"))
                .unwrap();
        let tabs = [
            stash::layout_of(&tabs["currency1"], 72.0, 9.0),
            stash::layout_of(&tabs["essences"], 60.0, 12.0),
        ];
        let game = GameWindow::find().unwrap();
        println!("{}x{} at {},{}", game.width, game.height, game.x, game.y);
        let (w, h) = stash::region(game.height, &tabs);
        let start = std::time::Instant::now();
        let image = game.capture(w, h).unwrap();
        let took = start.elapsed();
        println!(
            "{took:?} {:?}",
            stash::find_tab(&image, game.height, &tabs, None)
        );
    }
}
