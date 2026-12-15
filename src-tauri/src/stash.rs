//! Finds out whether a stash tab is open by its slot frames: the game draws
//! each slot with a bright line around a near-black one. Exile UI compares
//! the screen with a picture of the stash instead; the frames also tell
//! which tab it is, and need no game art or calibration.

/// Exile UI's coordinates are for a game window this high.
const BASE: f64 = 1440.0;
/// Exile UI: how much lower the slots are when the tab is in a folder.
const FOLDER: f64 = 47.0;
/// How much brighter the bright line must be than the dark one.
const CONTRAST: f64 = 25.0;
/// The share of the tab's slots that must have their frame.
const NEEDED: f64 = 0.8;
/// The share that keeps the tab found last: an item's tooltip covers slots.
/// Another open tab scored 0.47 at most in the test pictures.
const NEEDED_TO_STAY: f64 = 0.55;
/// A frame darker than this share of the tab's median is under a tooltip.
const COVERED_BELOW: f64 = 0.5;

/// A grayscale picture.
pub struct Gray {
    width: usize,
    height: usize,
    pixels: Vec<u8>,
}

impl Gray {
    pub fn new(width: usize, height: usize, pixels: Vec<u8>) -> Option<Self> {
        (pixels.len() == width * height).then_some(Self {
            width,
            height,
            pixels,
        })
    }

    /// From X11's 32-bit pixels (blue, green, red, unused).
    pub fn from_bgrx(width: usize, height: usize, data: &[u8]) -> Option<Self> {
        if data.len() != width * height * 4 {
            return None;
        }
        let luma = |p: &[u8]| {
            ((u32::from(p[2]) * 54 + u32::from(p[1]) * 183 + u32::from(p[0]) * 19) / 256) as u8
        };
        Self::new(width, height, data.chunks_exact(4).map(luma).collect())
    }

    /// Mean brightness of a horizontal or vertical line; `None` when it
    /// leaves the picture.
    fn line(&self, horizontal: bool, at: i64, from: i64, to: i64) -> Option<f64> {
        let (across, along) = if horizontal {
            (self.height, self.width)
        } else {
            (self.width, self.height)
        };
        if at < 0 || at >= across as i64 || from < 0 || to >= along as i64 || from > to {
            return None;
        }
        let sum: u64 = (from as usize..=to as usize)
            .map(|i| {
                let index = if horizontal {
                    at as usize * self.width + i
                } else {
                    i * self.width + at as usize
                };
                u64::from(self.pixels[index])
            })
            .sum();
        Some(sum as f64 / (to - from + 1) as f64)
    }
}

type Slot = (f64, f64, f64, f64);

/// A stash tab's slots in Exile UI's coordinates, sent by the frontend.
#[derive(serde::Deserialize)]
pub struct TabLayout {
    /// x, y, width, height.
    pub slots: Vec<Slot>,
}

/// The result of `find_tab`, with the scores for the log.
#[derive(Debug)]
pub struct Found {
    /// `None`: the tab is not open.
    pub in_folder: Option<bool>,
    /// Share of slots found, outside and inside a folder. Only the log
    /// (Debug) reads it.
    #[allow(dead_code)]
    pub scores: (f64, f64),
}

/// How much of the window `find_tab` needs to see (width, height).
pub fn region(window_height: u32, tabs: &[TabLayout]) -> (u32, u32) {
    let scale = f64::from(window_height) / BASE;
    let end = |side: fn(&Slot) -> f64, extra: f64| {
        let last = tabs
            .iter()
            .flat_map(|t| t.slots.iter().map(side))
            .fold(0.0, f64::max);
        ((last + extra + 8.0) * scale).ceil() as u32
    };
    (end(|s| s.0 + s.2, 0.0), end(|s| s.1 + s.3, FOLDER))
}

/// Whether the slot at (x, y) has a frame on at least three of four sides;
/// an item's glow or the mouse may hide one.
fn has_frame(image: &Gray, slot: Slot, scale: f64) -> bool {
    sides(image, slot, scale).iter().flatten().count() >= 3
}

/// The sides of the slot that show a frame (top, bottom, left, right), with
/// how bright the frame is.
fn sides(image: &Gray, (x, y, width, height): Slot, scale: f64) -> [Option<f64>; 4] {
    let px = |v: f64| (v * scale).floor() as i64;
    let reach = (3.0 * scale).ceil() as i64;
    let inset = width.min(height) / 6.0;
    let sides = [
        (true, px(y), px(x + inset), px(x + width - inset)),
        (true, px(y + height), px(x + inset), px(x + width - inset)),
        (false, px(x), px(y + inset), px(y + height - inset)),
        (false, px(x + width), px(y + inset), px(y + height - inset)),
    ];
    let framed = |&&(horizontal, at, from, to): &&(bool, i64, i64, i64)| {
        let lines: Option<Vec<f64>> = (at - reach..=at + reach)
            .map(|i| image.line(horizontal, i, from, to))
            .collect();
        let lines = lines?;
        let bright = lines.iter().copied().fold(0.0, f64::max);
        let dark = lines.iter().copied().fold(255.0, f64::min);
        (bright - dark >= CONTRAST && dark < bright / 3.0).then_some(bright)
    };
    [0, 1, 2, 3].map(|i| framed(&&sides[i]))
}

/// Which of the open tab's slots are covered, mostly by an item's tooltip:
/// their frame is gone, or the bottom of it, where the price tag sits. The
/// tooltip is see-through, so a frame under it still shows, but far darker:
/// a side counts only at half the brightness of the tab's frames (on clean
/// pictures every side has two thirds of it, under a tooltip a third).
pub fn covered(image: &Gray, window_height: u32, tab: &TabLayout, in_folder: bool) -> Vec<usize> {
    let scale = f64::from(window_height) / BASE;
    let down = if in_folder { FOLDER } else { 0.0 };
    let all: Vec<[Option<f64>; 4]> = tab
        .slots
        .iter()
        .map(|(x, y, w, h)| sides(image, (*x, y + down, *w, *h), scale))
        .collect();
    let mut bright: Vec<f64> = all.iter().flatten().flatten().copied().collect();
    bright.sort_by(f64::total_cmp);
    let least = bright.get(bright.len() / 2).copied().unwrap_or(0.0) * COVERED_BELOW;
    all.iter()
        .enumerate()
        .filter(|(_, s)| {
            let lit = |side: &Option<f64>| side.is_some_and(|b| b >= least);
            !lit(&s[1]) || s.iter().filter(|side| lit(side)).count() < 3
        })
        .map(|(i, _)| i)
        .collect()
}

fn score_tab(image: &Gray, window_height: u32, tab: &TabLayout, needed: f64) -> Found {
    let scale = f64::from(window_height) / BASE;
    let score = |down: f64| {
        let found = tab
            .slots
            .iter()
            .filter(|(x, y, w, h)| has_frame(image, (*x, y + down, *w, *h), scale))
            .count();
        found as f64 / tab.slots.len().max(1) as f64
    };
    let scores = (score(0.0), score(FOLDER));
    let in_folder = if scores.0.max(scores.1) < needed {
        None
    } else {
        Some(scores.1 > scores.0)
    };
    Found { in_folder, scores }
}

/// Scores every tab; the open one is the best that has enough frames.
/// `current` is the tab found last, which needs fewer. Returns its index and whether it is in a folder, and all scores.
pub fn find_tab(
    image: &Gray,
    window_height: u32,
    tabs: &[TabLayout],
    current: Option<usize>,
) -> (Option<(usize, bool)>, Vec<Found>) {
    let found: Vec<Found> = tabs
        .iter()
        .enumerate()
        .map(|(i, t)| {
            let needed = if current == Some(i) {
                NEEDED_TO_STAY
            } else {
                NEEDED
            };
            score_tab(image, window_height, t, needed)
        })
        .collect();
    let best = |f: &Found| f.scores.0.max(f.scores.1);
    let open = found
        .iter()
        .enumerate()
        .filter_map(|(i, f)| Some((i, f.in_folder?, best(f))))
        .max_by(|a, b| a.2.total_cmp(&b.2))
        .map(|(i, in_folder, _)| (i, in_folder));
    (open, found)
}

/// Exile UI's slots, as the frontend lays them out: a 0 continues the row or
/// keeps the line.
#[cfg(test)]
pub fn layout_of(tab: &serde_json::Value, size: f64, gap: f64) -> TabLayout {
    let (mut x, mut y) = (0.0, 0.0);
    let slots = tab
        .as_array()
        .unwrap()
        .iter()
        .map(|s| {
            let at = |i: usize| s[i].as_f64().filter(|v| *v != 0.0);
            x = at(0).unwrap_or(x + size + gap);
            y = at(1).unwrap_or(y);
            let side = |i: usize| s[i].as_f64().unwrap_or(size);
            (x, y, side(4), side(5))
        })
        .collect();
    TabLayout { slots }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;

    const CURRENCY: &[u8] = include_bytes!("../../tests/fixtures/stash/currency-1440.pgm.gz");
    const RUNES: &[u8] = include_bytes!("../../tests/fixtures/stash/runes1-folder-1440.pgm.gz");
    const FIXED: &str = include_str!("../../src/components/StashNinja/stash-tabs-fixed.json");
    const RUNES2: &[u8] = include_bytes!("../../tests/fixtures/stash/runes2-folder-1440.pgm.gz");
    const SOULCORES: &[u8] =
        include_bytes!("../../tests/fixtures/stash/soulcores-folder-1440.pgm.gz");
    const IDOLS: &[u8] = include_bytes!("../../tests/fixtures/stash/idols-folder-1440.pgm.gz");
    const ANCIENT: &[u8] = include_bytes!("../../tests/fixtures/stash/ancient-folder-1440.pgm.gz");
    const FRAGMENTS: &[u8] =
        include_bytes!("../../tests/fixtures/stash/fragments-folder-1440.pgm.gz");
    const ESSENCES: &[u8] =
        include_bytes!("../../tests/fixtures/stash/essences-folder-1440.pgm.gz");
    const NO_STASH: &[u8] = include_bytes!("../../tests/fixtures/stash/no-stash-1440.pgm.gz");
    const TABS: &str = include_str!("../../src/assets/exile-ui/stash-tabs-2.json");

    /// A binary PGM: "P5\n<width> <height>\n255\n", then the pixels.
    fn load(gz: &[u8]) -> Gray {
        let mut pgm = Vec::new();
        flate2::read::GzDecoder::new(gz)
            .read_to_end(&mut pgm)
            .unwrap();
        let mut parts = pgm.splitn(4, |b| *b == b'\n');
        assert_eq!(parts.next(), Some(&b"P5"[..]));
        let size = std::str::from_utf8(parts.next().unwrap()).unwrap();
        let (w, h) = size.split_once(' ').unwrap();
        parts.next();
        Gray::new(
            w.parse().unwrap(),
            h.parse().unwrap(),
            parts.next().unwrap().to_vec(),
        )
        .unwrap()
    }

    fn layout(tab: &str, size: f64, gap: f64) -> TabLayout {
        let tabs: serde_json::Value = serde_json::from_str(TABS).unwrap();
        layout_of(&tabs[tab], size, gap)
    }

    /// The tabs the frontend sends, in its order (stash.ts).
    fn supported() -> Vec<TabLayout> {
        let fixed: serde_json::Value = serde_json::from_str(FIXED).unwrap();
        vec![
            layout("currency1", 72.0, 9.0),
            layout("essences", 60.0, 12.0),
            layout_of(&fixed["runes1"], 72.0, 8.0),
            layout_of(&fixed["runes2"], 72.0, 18.0),
            layout_of(&fixed["soulcores"], 72.0, 18.0),
            layout_of(&fixed["idols"], 72.0, 18.0),
            layout_of(&fixed["ancient"], 72.0, 18.0),
            layout_of(&fixed["fragments"], 72.0, 18.0),
        ]
    }

    #[test]
    fn finds_the_open_currency_tab() {
        let (open, found) = find_tab(&load(CURRENCY), 1440, &supported(), None);
        assert_eq!(open, Some((0, false)), "{found:?}");
        assert!(found[0].scores.0 > 0.95, "{found:?}");
        assert!(found[0].scores.1 < 0.5, "{found:?}");
    }

    #[test]
    fn finds_the_essence_tab_in_a_folder() {
        let (open, found) = find_tab(&load(ESSENCES), 1440, &supported(), None);
        assert_eq!(open, Some((1, true)), "{found:?}");
        assert!(found[1].scores.1 > 0.95, "{found:?}");
        assert!(found[1].scores.0 < 0.5, "{found:?}");
    }

    #[test]
    fn finds_each_augment_page_and_the_fragments() {
        for (tab, image) in [
            (2, RUNES),
            (3, RUNES2),
            (4, SOULCORES),
            (5, IDOLS),
            (6, ANCIENT),
            (7, FRAGMENTS),
        ] {
            let (open, found) = find_tab(&load(image), 1440, &supported(), None);
            assert_eq!(open, Some((tab, true)), "{found:?}");
            assert!(found[tab].scores.1 > 0.95, "{found:?}");
        }
    }

    /// A real picture with a flat box over it, where a tooltip would be.
    #[test]
    fn a_tooltip_over_the_slots_keeps_the_tab() {
        let mut image = load(CURRENCY);
        for y in 190..400 {
            image.pixels[y * image.width + 40..y * image.width + 500].fill(8);
        }
        let (open, found) = find_tab(&image, 1440, &supported(), None);
        assert_eq!(open, None, "{found:?}");
        let (open, found) = find_tab(&image, 1440, &supported(), Some(0));
        assert_eq!(open, Some((0, false)), "{found:?}");
    }

    /// On the real pictures no slot is covered.
    #[test]
    fn nothing_covered_without_a_tooltip() {
        let tabs = supported();
        for (image, tab, folder) in [
            (CURRENCY, 0, false),
            (ESSENCES, 1, true),
            (RUNES, 2, true),
            (RUNES2, 3, true),
            (SOULCORES, 4, true),
            (IDOLS, 5, true),
            (ANCIENT, 6, true),
            (FRAGMENTS, 7, true),
        ] {
            let hidden = covered(&load(image), 1440, &tabs[tab], folder);
            assert!(hidden.is_empty(), "tab {tab}: {hidden:?}");
        }
    }

    /// The box of the tooltip test covers exactly the slots under it, and
    /// the ones whose bottom edge it covers: a solid box, and a see-through
    /// one as the game draws it (frames under it at about 30%, measured on a
    /// screenshot of an exalted orb's tooltip on the currency tab).
    #[test]
    fn a_tooltip_covers_the_slots_under_it() {
        for see_through in [0.0, 0.3] {
            tooltip_box(see_through);
        }
    }

    fn tooltip_box(see_through: f64) {
        let mut image = load(CURRENCY);
        let (left, right, top, bottom) = (40.0, 500.0, 190.0, 400.0);
        for y in top as usize..bottom as usize {
            let row = y * image.width;
            for p in &mut image.pixels[row + left as usize..row + right as usize] {
                *p = (f64::from(*p) * see_through) as u8;
            }
        }
        let tab = &supported()[0];
        let hidden = covered(&image, 1440, tab, false);
        assert!(!hidden.is_empty());
        let scale = 1440.0 / BASE;
        for (i, (x, y, w, h)) in tab.slots.iter().enumerate() {
            let (x0, x1) = (x * scale, (x + w) * scale);
            let (y0, y1) = (y * scale, (y + h) * scale);
            let inside = |a: f64, lo: f64, hi: f64| a > lo + 4.0 && a < hi - 4.0;
            let bottom_under = inside(y1, top, bottom) && x0 > left && x1 < right;
            let clear = x1 < left - 4.0 || x0 > right + 4.0 || y1 < top - 4.0 || y0 > bottom + 4.0;
            if bottom_under {
                assert!(hidden.contains(&i), "slot {i} is under the box");
            }
            if clear {
                assert!(!hidden.contains(&i), "slot {i} is clear of the box");
            }
        }
    }

    #[test]
    fn changes_to_another_tab_at_once() {
        let (open, found) = find_tab(&load(RUNES2), 1440, &supported(), Some(2));
        assert_eq!(open, Some((3, true)), "{found:?}");
        let (open, found) = find_tab(&load(NO_STASH), 1440, &supported(), Some(0));
        assert_eq!(open, None, "{found:?}");
    }

    #[test]
    fn finds_nothing_without_the_stash() {
        let (open, found) = find_tab(&load(NO_STASH), 1440, &supported(), None);
        assert_eq!(open, None, "{found:?}");
    }

    #[test]
    fn does_not_take_an_open_tab_for_another() {
        let others = [layout("ritual", 72.0, 9.0), layout("abyss", 72.0, 16.0)];
        for image in [
            CURRENCY, ESSENCES, RUNES, RUNES2, SOULCORES, IDOLS, ANCIENT, FRAGMENTS,
        ] {
            let (open, found) = find_tab(&load(image), 1440, &others, None);
            assert_eq!(open, None, "{found:?}");
        }
    }

    #[test]
    fn region_covers_every_slot() {
        let (w, h) = region(1440, &supported());
        assert!(w >= 769 + 72 && h >= 926 + 47 + 60);
        assert!(w < 1440 && h < 1440);
    }

    #[test]
    fn pixels_must_match_the_size() {
        assert!(Gray::from_bgrx(2, 1, &[0; 8]).is_some());
        assert!(Gray::from_bgrx(2, 1, &[0; 6]).is_none());
    }
}
