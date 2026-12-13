//! Parsing of Path of Exile 2 `Client.txt` lines.
//!
//! Pure functions only, so they can be tested without a running app. The
//! tailer in `lib.rs` turns the result of [`classify`] into Tauri events.

use serde::Serialize;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct AreaInfo {
    pub level: u32,
    pub code: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct LevelUp {
    pub name: String,
    pub class: String,
    pub level: u32,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct OverlayFocus {
    pub show: bool,
    pub source: String,
}

/// One classified log line. The variants map 1:1 to the Tauri events
/// `show-overlay`, `character-level-up` and `area-entered`.
#[derive(Clone, Debug, PartialEq)]
pub enum LogEvent {
    Overlay(OverlayFocus),
    LevelUp(LevelUp),
    Area(AreaInfo),
}

impl LogEvent {
    pub fn name(&self) -> &'static str {
        match self {
            LogEvent::Overlay(_) => "show-overlay",
            LogEvent::LevelUp(_) => "character-level-up",
            LogEvent::Area(_) => "area-entered",
        }
    }
}

/// Classifies a line. The first parser that matches wins, in this order:
/// overlay focus, level-up, area.
pub fn classify(line: &str) -> Option<LogEvent> {
    if let Some(focus) = parse_overlay(line) {
        Some(LogEvent::Overlay(focus))
    } else if let Some(level_up) = parse_level_up(line) {
        Some(LogEvent::LevelUp(level_up))
    } else {
        parse_area(line).map(LogEvent::Area)
    }
}

pub fn parse_area(line: &str) -> Option<AreaInfo> {
    let rest = line.split_once("Generating level ")?.1;
    let (level, rest) = rest.split_once(" area \"")?;
    let code = rest.split_once('"')?.0;

    if code.is_empty() {
        return None;
    }

    Some(AreaInfo {
        level: level.parse().ok()?,
        code: code.to_string(),
    })
}

/// The last area entered in `text` (the end of a Client.txt), so the app
/// knows the current zone at startup without waiting for a zone change.
pub fn last_area(text: &str) -> Option<AreaInfo> {
    text.lines().rev().find_map(parse_area)
}

/// The last level-up in `text`.
pub fn last_level_up(text: &str) -> Option<LevelUp> {
    text.lines().rev().find_map(parse_level_up)
}

pub fn parse_level_up(line: &str) -> Option<LevelUp> {
    let (before, after) = line.split_once(" is now level ")?;
    let who = before.rsplit_once(": ")?.1; // "Name (Class)"
    let (name, class) = who.split_once(" (")?;
    let class = class.strip_suffix(')')?;
    let level = after.split_whitespace().next()?.parse().ok()?;

    Some(LevelUp {
        name: name.to_string(),
        class: class.to_string(),
        level,
    })
}

pub fn parse_overlay(line: &str) -> Option<OverlayFocus> {
    let focus = |show: bool, source: &str| {
        Some(OverlayFocus {
            show,
            source: source.to_string(),
        })
    };

    if line.contains("[STARTUP] Loading Start") {
        focus(true, "start")
    } else if line.contains("[WINDOW] Gained focus") {
        focus(true, "gained")
    } else if line.contains("Set Source") && !line.contains("unknown") {
        focus(true, "menuClosed")
    } else if line.contains("[WINDOW] Lost focus") {
        focus(false, "lost")
    } else if line.contains("Closing game gracefully") {
        focus(false, "close")
    } else if line.contains("Set Source [(unknown)]") {
        focus(false, "menu")
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &str = include_str!("../../tests/fixtures/logs/client-sample.txt");

    fn overlay(show: bool, source: &str) -> Option<LogEvent> {
        Some(LogEvent::Overlay(OverlayFocus {
            show,
            source: source.into(),
        }))
    }

    fn area(level: u32, code: &str) -> Option<LogEvent> {
        Some(LogEvent::Area(AreaInfo {
            level,
            code: code.into(),
        }))
    }

    /// Every line of the real fixture, with the event the tailer emits today.
    #[test]
    fn classifies_every_fixture_line() {
        let expected: Vec<Option<LogEvent>> = vec![
            None,                        // LOG FILE OPENING
            overlay(true, "start"),      // [STARTUP] Loading Start
            overlay(false, "menu"),      // Set Source [(unknown)]
            overlay(false, "lost"),      // Lost focus
            overlay(true, "gained"),     // Gained focus
            None,                        // OODLE ERROR (WARN)
            overlay(true, "menuClosed"), // Set Source [(null)]
            None,                        // Atlas input suspension
            area(1, "G1_1"),
            None, // Tile hash
            None, // global chat
            Some(LogEvent::LevelUp(LevelUp {
                name: "Hero".into(),
                class: "Ranger".into(),
                level: 2,
            })),
            None, // passive allocation
            None, // NPC dialogue
            area(15, "G1_town"),
            overlay(true, "menuClosed"), // Set Source [Clearfell]
            None,
            None,
            None,
            None,
            None, // whisper
            None,
            None,
            None, // trade chat
            None,
            overlay(false, "close"),
        ];

        let lines: Vec<&str> = SAMPLE.lines().collect();
        assert_eq!(lines.len(), expected.len(), "fixture and table differ");
        for (line, want) in lines.iter().zip(expected) {
            assert_eq!(classify(line), want, "line: {line}");
        }
    }

    #[test]
    fn last_area_is_the_newest_area_line() {
        assert_eq!(
            last_area(SAMPLE).map(|a| a.code),
            Some("G1_town".to_string())
        );
        assert_eq!(last_area("no areas here\n"), None);
    }

    #[test]
    fn last_level_up_is_the_newest() {
        let up = last_level_up(SAMPLE).unwrap();
        assert_eq!((up.name.as_str(), up.level), ("Hero", 2));
    }

    #[test]
    fn area_rejects_empty_and_malformed() {
        assert_eq!(
            parse_area(r#"Generating level 3 area "" with seed 1"#),
            None
        );
        assert_eq!(
            parse_area(r#"Generating level x area "G1_1" with seed 1"#),
            None
        );
        assert_eq!(parse_area(r#"Generating level 3 area "G1_1"#), None);
    }

    #[test]
    fn area_handles_crlf() {
        let line = "2026/05/31 15:48:42 1 2 [DEBUG Client 300] Generating level 1 area \"G1_1\" with seed 4\r\n";
        assert_eq!(classify(line), area(1, "G1_1"));
    }

    #[test]
    fn level_up_needs_class_and_number() {
        assert_eq!(parse_level_up("] : Hero is now level 2"), None);
        assert_eq!(parse_level_up("] : Hero (Ranger) is now level two"), None);
        let up = parse_level_up("] : Hero Two (Deadeye) is now level 90").unwrap();
        assert_eq!(
            (up.name.as_str(), up.class.as_str(), up.level),
            ("Hero Two", "Deadeye", 90)
        );
    }

    #[test]
    fn event_names_match_frontend_listeners() {
        assert_eq!(overlay(true, "x").unwrap().name(), "show-overlay");
        assert_eq!(area(1, "x").unwrap().name(), "area-entered");
    }
}
