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

/// The level (`INFO`, `DEBUG`, ...) and message of a game log line: the
/// message is everything after the `[LEVEL Client N] ` marker.
fn message(line: &str) -> Option<(&str, &str)> {
    let open = line.find(" [")?;
    let rest = &line[open + 2..];
    let close = rest.find("] ")?;
    let level = rest[..close].split_whitespace().next()?;
    Some((level, &rest[close + 2..]))
}

/// Engine output that has the `Name: text` shape but is not dialogue.
const NOT_DIALOGUE: &[&str] = &[
    "Tile hash:",
    "Doodad hash:",
    "OODLE ERROR",
    "Successfully allocated passive skill",
    "Successfully unallocated passive skill",
    "Enumerated device",
    "Enumerated adapter",
    "Failed to create effect graph node",
    "BinkStreamer",
    "Connect time to instance server",
    "Connecting to instance server",
    "Client-Safe Instance ID",
    "Got Instance Details",
    "Freeze actions:",
    "[",
];

/// NPC dialogue and game system messages (`: You have received ...`).
/// Player chat (`#` global, `$` trade, `%` party, `&` guild, `@` whispers),
/// non-INFO lines and engine output are not quotes, so they never reach the
/// frontend.
pub fn parse_quote(line: &str) -> Option<&str> {
    let (level, msg) = message(line.trim_end())?;
    if level != "INFO"
        || msg.starts_with(['#', '$', '%', '&', '@'])
        || NOT_DIALOGUE.iter().any(|p| msg.starts_with(p))
    {
        return None;
    }
    let quote = msg.split_once(": ")?.1;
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
            None,                      // passive allocation
            quote("Saw you in half!"), // NPC dialogue
            area(15, "G1_town"),
            overlay(true, "menuClosed"), // Set Source [Clearfell]
            quote("Trade accepted."),
            quote("None of it's junk... Trust me."),
            quote("You have received 2 Passive Skill Points."),
            quote("You have received 2 Weapon Set Passive Skill Points."),
            None, // whisper
            quote("6 Death Crystals remaining"),
            quote("Hero has been slain."),
            None, // trade chat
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

    const PREFIX: &str = "2026/05/31 15:58:09 25938484 3ef23347 [INFO Client 300] ";

    #[test]
    fn quote_ignores_empty_message() {
        assert_eq!(parse_quote(&format!("{PREFIX}Finn: ")), None);
        assert_eq!(parse_quote(&format!("{PREFIX}no separator here")), None);
        assert_eq!(parse_quote("no marker: here"), None);
    }

    #[test]
    fn quote_drops_every_chat_channel() {
        for channel in ["#", "$", "%", "&", "@From ", "@To "] {
            let line = format!("{PREFIX}{channel}Player1: hello");
            assert_eq!(parse_quote(&line), None, "{line}");
        }
    }

    /// Every quote the bundled guide listens for must still get through,
    /// whether the game prints it as NPC dialogue or as a system message.
    #[test]
    fn every_guide_quote_passes_the_filter() {
        let guide: serde_json::Value =
            serde_json::from_str(include_str!("../../src/assets/guide.json")).unwrap();
        let mut checked = 0;
        for area in guide.as_object().unwrap().values() {
            let Some(quotes) = area.get("quotes").and_then(|q| q.as_object()) else {
                continue;
            };
            for quote in quotes.keys().filter(|q| !q.is_empty()) {
                for speaker in ["Some Npc", ""] {
                    let line = format!("{PREFIX}{speaker}: {quote}");
                    assert_eq!(parse_quote(&line), Some(quote.trim_end()), "{line}");
                }
                checked += 1;
            }
        }
        assert!(checked > 50, "only {checked} quotes checked");
    }

    #[test]
    fn event_names_match_frontend_listeners() {
        assert_eq!(overlay(true, "x").unwrap().name(), "show-overlay");
        assert_eq!(area(1, "x").unwrap().name(), "area-entered");
        assert_eq!(quote("x").unwrap().name(), "log-quote");
    }
}
