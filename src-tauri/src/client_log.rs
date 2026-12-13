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
/// `show-overlay`, `character-level-up`, `area-entered` and `log-quote`.
#[derive(Clone, Debug, PartialEq)]
pub enum LogEvent {
    Overlay(OverlayFocus),
    LevelUp(LevelUp),
    Area(AreaInfo),
    Quote(String),
}

impl LogEvent {
    pub fn name(&self) -> &'static str {
        match self {
            LogEvent::Overlay(_) => "show-overlay",
            LogEvent::LevelUp(_) => "character-level-up",
            LogEvent::Area(_) => "area-entered",
            LogEvent::Quote(_) => "log-quote",
        }
    }
}

/// Classifies a line. The first parser that matches wins, in this order:
/// overlay focus, level-up, area, quote.
pub fn classify(line: &str) -> Option<LogEvent> {
    if let Some(focus) = parse_overlay(line) {
        Some(LogEvent::Overlay(focus))
    } else if let Some(level_up) = parse_level_up(line) {
        Some(LogEvent::LevelUp(level_up))
    } else if let Some(area) = parse_area(line) {
        Some(LogEvent::Area(area))
    } else {
        parse_quote(line).map(|q| LogEvent::Quote(q.to_string()))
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

pub fn parse_quote(line: &str) -> Option<&str> {
    let quote = line.trim_end().rsplit_once(": ")?.1;
    (!quote.is_empty()).then_some(quote)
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

    fn quote(text: &str) -> Option<LogEvent> {
        Some(LogEvent::Quote(text.into()))
    }

    /// Every line of the real fixture, with the event the tailer emits today.
    #[test]
    fn classifies_every_fixture_line() {
        let expected: Vec<Option<LogEvent>> = vec![
            None,                                       // LOG FILE OPENING
            overlay(true, "start"),                     // [STARTUP] Loading Start
            overlay(false, "menu"),                     // Set Source [(unknown)]
            overlay(false, "lost"),                     // Lost focus
            overlay(true, "gained"),                    // Gained focus
            quote("newLZ_get_offsets_excesses failed"), // OODLE ERROR (see G3)
            overlay(true, "menuClosed"),                // Set Source [(null)]
            None,                                       // Atlas input suspension
            area(1, "G1_1"),
            quote("804175057"),           // Tile hash (see G3)
            quote("global chat message"), // global chat (see G3)
            Some(LogEvent::LevelUp(LevelUp {
                name: "Hero".into(),
                class: "Ranger".into(),
                level: 2,
            })),
            quote("Projectile Damage"), // passive allocation (see G3)
            quote("Saw you in half!"),  // NPC dialogue
            area(15, "G1_town"),
            overlay(true, "menuClosed"), // Set Source [Clearfell]
            quote("Trade accepted."),
            quote("None of it's junk... Trust me."),
            quote("You have received 2 Passive Skill Points."),
            quote("You have received 2 Weapon Set Passive Skill Points."),
            quote("Hi, I would like to buy your item"), // whisper (see G3)
            quote("6 Death Crystals remaining"),
            quote("Hero has been slain."),
            quote("trade chat message"), // trade chat (see G3)
            quote("OtherPlayer has joined the area."),
            overlay(false, "close"),
        ];

        let lines: Vec<&str> = SAMPLE.lines().collect();
        assert_eq!(lines.len(), expected.len(), "fixture and table differ");
        for (line, want) in lines.iter().zip(expected) {
            assert_eq!(classify(line), want, "line: {line}");
        }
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
    fn quote_ignores_empty_message() {
        assert_eq!(parse_quote("] Finn: "), None);
        assert_eq!(parse_quote("no separator here"), None);
    }

    #[test]
    fn event_names_match_frontend_listeners() {
        assert_eq!(overlay(true, "x").unwrap().name(), "show-overlay");
        assert_eq!(area(1, "x").unwrap().name(), "area-entered");
        assert_eq!(quote("x").unwrap().name(), "log-quote");
    }
}
