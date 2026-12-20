mod build_planner;
#[cfg(target_os = "linux")]
mod capture;
mod client_log;
mod data;
mod focus;
mod game;
mod game_window;
mod keygrab;
#[cfg(target_os = "linux")]
mod layer_shell;
mod stash;
mod tail;

use client_log::LogEvent;
use enigo::{Direction, Enigo, Key, Keyboard, Settings};
use std::process::Command;
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tail::{LogTail, TailControl};
use tauri::{AppHandle, Manager, State};
use tauri::{Emitter, Window};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_log::log::{debug, info, warn};

// ---------------------------------------------------------------------------
// tail_file: track Client.txt and emit signals
// ---------------------------------------------------------------------------

fn emit_log_event(window: &Window, line: &str) {
    let Some(event) = client_log::classify(line) else {
        return;
    };
    let name = event.name();
    let _ = match event {
        LogEvent::Overlay(show) => window.emit(name, show),
        LogEvent::LevelUp(level_up) => window.emit(name, level_up),
        LogEvent::Area(area) => window.emit(name, area),
    };
}

/// Starts following `file_path` and returns once it is open. A second call
/// replaces the first tail, so re-selecting the file never doubles events.
#[tauri::command]
fn tail_file(
    window: Window,
    control: State<'_, TailControl>,
    file_path: String,
) -> Result<(), String> {
    let log = LogTail::open_at_end(&file_path).map_err(|e| format!("{file_path}: {e}"))?;
    info!("tailing {}", log.path().display());
    let lines = window.clone();
    tail::spawn(
        &control,
        log,
        move |line| emit_log_event(&lines, line),
        move |e| {
            warn!("reading Client.txt: {e}");
            let _ = window.emit("client-log-error", e.to_string());
        },
    );
    Ok(())
}

/// The last `max` bytes of a file, as text.
fn read_tail(path: &str, max: u64) -> Result<String, String> {
    use std::io::{Read, Seek, SeekFrom};
    let mut file = std::fs::File::open(path).map_err(|e| format!("{path}: {e}"))?;
    let len = file.metadata().map_err(|e| e.to_string())?.len();
    file.seek(SeekFrom::Start(len.saturating_sub(max)))
        .map_err(|e| e.to_string())?;
    let mut bytes = Vec::new();
    file.read_to_end(&mut bytes).map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// The zone the player is in now, from the end of Client.txt. Reads at most
/// the last 2 MiB.
#[tauri::command]
fn current_area(file_path: String) -> Result<Option<client_log::AreaInfo>, String> {
    Ok(client_log::last_area(&read_tail(&file_path, 2 << 20)?))
}

/// The most recent level-up in Client.txt (last 16 MiB), so the guide knows
/// the character's level at startup.
#[tauri::command]
fn current_character(file_path: String) -> Result<Option<client_log::LevelUp>, String> {
    Ok(client_log::last_level_up(&read_tail(&file_path, 16 << 20)?))
}

/// Whether PoE2 is the window in front (focus.rs); `true` when unknown.
#[tauri::command]
fn game_in_front() -> bool {
    focus::in_front()
}

/// Grabs a group of keys while the page needs them, replacing the group's
/// earlier keys (keygrab.rs). Returns the keys that cannot be grabbed.
#[tauri::command(async)]
fn grab_keys(group: String, keys: Vec<String>) -> Vec<String> {
    keygrab::set(&group, &keys)
}

/// Brings PoE2 back to the front (focus.rs). Does nothing without X11 or
/// when the game is not running.
#[tauri::command(async)]
fn activate_game() {
    if let Err(e) = focus::activate_game() {
        debug!("activate game: {e}");
    }
}

/// Edit mode on or off: the overlay stays shown in edit mode even while the
/// game is not running (focus.rs).
#[tauri::command]
fn set_edit_mode(app: AppHandle, on: bool) {
    focus::set_editing(&app, on);
}

/// The page made the tray icon: show pause mode on it (focus.rs).
#[tauri::command]
fn tray_ready(app: AppHandle) {
    focus::update_tray(&app);
}

/// Lets the layer-shell overlay take the keyboard only while it is
/// interactive. No-op without layer-shell.
#[tauri::command]
fn set_overlay_interactive(window: tauri::WebviewWindow, interactive: bool) {
    #[cfg(target_os = "linux")]
    {
        let w = window.clone();
        let _ = window.run_on_main_thread(move || {
            if let Ok(gtk_window) = w.gtk_window() {
                layer_shell::set_interactive(&gtk_window, interactive);
            }
        });
    }
    #[cfg(not(target_os = "linux"))]
    let _ = (window, interactive);
}

/// Path of Exile 2 files found in the user's Steam libraries.
#[tauri::command]
fn discover_game_files(app: AppHandle) -> Result<game::GameFiles, String> {
    let home = app.path().home_dir().map_err(|e| e.to_string())?;
    Ok(game::discover(&home))
}

/// The game's key settings that decide which copy shortcut gives the
/// advanced item text (ADR 0001 D5).
#[tauri::command]
fn game_copy_settings(config_path: String) -> Result<game::CopySettings, String> {
    let text = std::fs::read_to_string(&config_path).map_err(|e| format!("{config_path}: {e}"))?;
    Ok(game::copy_settings(&text))
}

// ---------------------------------------------------------------------------
// os_copy: auto-tuning copy
// ---------------------------------------------------------------------------

#[cfg(target_os = "macos")]
const MODIFIER: Key = Key::Meta;
#[cfg(not(target_os = "macos"))]
const MODIFIER: Key = Key::Control;

#[cfg(target_os = "macos")]
const C_KEY: Key = Key::Other(8); // kVK_ANSI_C
#[cfg(target_os = "windows")]
const C_KEY: Key = Key::Other(0x43); // VK_C
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
const C_KEY: Key = Key::Unicode('c');

const PRE_DELAY: Duration = Duration::from_millis(50);
const MID_DELAY: Duration = Duration::from_millis(50);
const COPY_TIMEOUT: Duration = Duration::from_millis(500);

static COPY_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());

fn ms(d: Duration) -> f64 {
    d.as_secs_f64() * 1000.0
}

/// Sends one copy: Ctrl+C, or Ctrl+Alt+C for the game's advanced item
/// description (ADR 0001 D5). Modifiers the user still holds from the
/// hotkey are released first.
fn send_copy(enigo: &mut Enigo, advanced: bool) -> Result<(), String> {
    let _ = enigo.key(Key::Shift, Direction::Release);
    let _ = enigo.key(Key::Alt, Direction::Release);

    enigo
        .key(MODIFIER, Direction::Press)
        .map_err(|e| e.to_string())?;
    if advanced {
        if let Err(e) = enigo.key(Key::Alt, Direction::Press) {
            let _ = enigo.key(MODIFIER, Direction::Release);
            return Err(e.to_string());
        }
    }
    thread::sleep(PRE_DELAY);

    let pressed_c = (|| {
        enigo.key(C_KEY, Direction::Press)?;
        thread::sleep(MID_DELAY);
        enigo.key(C_KEY, Direction::Release)
    })();

    let released_alt = if advanced {
        enigo.key(Key::Alt, Direction::Release)
    } else {
        Ok(())
    };
    let released = enigo.key(MODIFIER, Direction::Release);

    pressed_c.map_err(|e| e.to_string())?;
    released_alt.map_err(|e| e.to_string())?;
    released.map_err(|e| e.to_string())
}

fn wait_for_copy(app: &AppHandle, sentinel: &str, timeout: Duration) -> Option<(String, Duration)> {
    let start = Instant::now();
    let mut poll = Duration::from_millis(5);

    while start.elapsed() < timeout {
        if let Ok(text) = app.clipboard().read_text() {
            if !text.is_empty() && text != sentinel {
                return Some((text, start.elapsed()));
            }
        }
        thread::sleep(poll);
        poll = (poll * 2).min(Duration::from_millis(40));
    }
    None
}

#[tauri::command(async)]
fn os_copy(app: AppHandle, advanced: Option<bool>) -> Result<String, String> {
    let _guard = match COPY_LOCK.try_lock() {
        Ok(guard) => guard,
        Err(std::sync::TryLockError::Poisoned(p)) => p.into_inner(),
        Err(std::sync::TryLockError::WouldBlock) => {
            return Err("Copy already in progress".into());
        }
    };

    let total_start = Instant::now();
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    let clipboard = app.clipboard();

    let original = clipboard.read_text().ok();
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let sentinel = format!("__os_copy_sentinel_{nanos}__");

    clipboard
        .write_text(sentinel.clone())
        .map_err(|e| e.to_string())?;

    info!("os_copy: sending copy");
    let result = send_copy(&mut enigo, advanced.unwrap_or(false)).and_then(|_| {
        wait_for_copy(&app, &sentinel, COPY_TIMEOUT).ok_or_else(|| {
            "Copy didn't register (nothing selected, or the app is too slow)".to_string()
        })
    });

    let restored = match original {
        Some(orig) => clipboard.write_text(orig),
        None => clipboard.clear(),
    };
    if let Err(e) = restored {
        warn!("os_copy: clipboard restore failed: {e}");
    }

    match result {
        Ok((text, waited)) => {
            info!(
                "os_copy: ok | clipboard changed after {:.1}ms | total {:.1}ms",
                ms(waited),
                ms(total_start.elapsed())
            );
            Ok(text)
        }
        Err(e) => {
            warn!("os_copy: {e}, total {:.1}ms", ms(total_start.elapsed()));
            Err(e)
        }
    }
}

#[cfg(target_os = "macos")]
const F_KEY: Key = Key::Other(3); // kVK_ANSI_F
#[cfg(target_os = "windows")]
const F_KEY: Key = Key::Other(0x46); // VK_F
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
const F_KEY: Key = Key::Unicode('f');

#[cfg(target_os = "macos")]
const V_KEY: Key = Key::Other(9); // kVK_ANSI_V
#[cfg(target_os = "windows")]
const V_KEY: Key = Key::Other(0x56); // VK_V
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
const V_KEY: Key = Key::Unicode('v');

/// The game needs a moment to open and focus its search box after Ctrl+F.
const SEARCH_OPEN_DELAY: Duration = Duration::from_millis(100);

fn tap(enigo: &mut Enigo, key: Key) -> Result<(), String> {
    enigo
        .key(key, Direction::Press)
        .map_err(|e| e.to_string())?;
    thread::sleep(MID_DELAY);
    enigo
        .key(key, Direction::Release)
        .map_err(|e| e.to_string())
}

fn tap_with_modifier(enigo: &mut Enigo, key: Key) -> Result<(), String> {
    enigo
        .key(MODIFIER, Direction::Press)
        .map_err(|e| e.to_string())?;
    thread::sleep(PRE_DELAY);
    let result = tap(enigo, key);
    let released = enigo
        .key(MODIFIER, Direction::Release)
        .map_err(|e| e.to_string());
    result.and(released)
}

/// Search-strings (ADR 0001 E3, ADR 0003): one click on a menu entry fills
/// the game's search box and nothing else: the text goes on the clipboard,
/// then Ctrl+F, Delete, Ctrl+V, Enter, as Exile UI sends them. The text
/// stays on the clipboard, as in Exile UI.
#[tauri::command(async)]
fn fill_search(app: AppHandle, text: String) -> Result<(), String> {
    let _guard = match COPY_LOCK.try_lock() {
        Ok(guard) => guard,
        Err(std::sync::TryLockError::Poisoned(p)) => p.into_inner(),
        Err(std::sync::TryLockError::WouldBlock) => {
            return Err("Copy already in progress".into());
        }
    };
    app.clipboard()
        .write_text(text)
        .map_err(|e| e.to_string())?;
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    let _ = enigo.key(Key::Shift, Direction::Release);
    let _ = enigo.key(Key::Alt, Direction::Release);

    tap_with_modifier(&mut enigo, F_KEY)?;
    thread::sleep(SEARCH_OPEN_DELAY);
    tap(&mut enigo, Key::Delete)?;
    tap_with_modifier(&mut enigo, V_KEY)?;
    thread::sleep(PRE_DELAY);
    tap(&mut enigo, Key::Return)?;
    info!("fill_search: sent");
    Ok(())
}

/// The mouse position in overlay coordinates, read from X11 (the game runs on
/// Xwayland). Reading the pointer sends nothing to the game.
#[tauri::command(async)]
fn pointer_position() -> Result<(i32, i32), String> {
    use enigo::Mouse;
    let enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    let (x, y) = enigo.location().map_err(|e| e.to_string())?;
    #[cfg(target_os = "linux")]
    let (ox, oy) = layer_shell::origin();
    #[cfg(not(target_os = "linux"))]
    let (ox, oy) = (0, 0);
    Ok((x - ox, y - oy))
}

// ---------------------------------------------------------------------------
// find_stash_tab: is this stash tab open, and where (ADR 0005)
// ---------------------------------------------------------------------------

/// Where an open stash tab is, in overlay coordinates.
#[derive(serde::Serialize)]
struct StashView {
    /// Index of the open tab in the list that was asked for.
    tab: usize,
    x: i32,
    y: i32,
    /// Height of the game's window; the stash scales with it.
    height: u32,
    /// The tab is inside a folder, which moves its slots down.
    in_folder: bool,
    /// Slots covered by a tooltip, whose tags are hidden.
    covered: Vec<usize>,
}

/// Looks at the game's window once and checks which of these tabs is open.
/// `current` is the tab found last. Called while the user has stash-ninja
/// switched on (ADR 0005); sends nothing and keeps no picture.
#[cfg(target_os = "linux")]
#[tauri::command(async)]
fn find_stash_tab(
    tabs: Vec<stash::TabLayout>,
    current: Option<usize>,
) -> Result<Option<StashView>, String> {
    let game = capture::GameWindow::find()?;
    let (w, h) = stash::region(game.height, &tabs);
    let image = game.capture(w, h)?;
    let (open, found) = stash::find_tab(&image, game.height, &tabs, current);
    debug!("find_stash_tab: {open:?} {found:?}");
    let (ox, oy) = layer_shell::origin();
    Ok(open.map(|(tab, in_folder)| StashView {
        tab,
        x: game.x - ox,
        y: game.y - oy,
        height: game.height,
        in_folder,
        covered: stash::covered(&image, game.height, &tabs[tab], in_folder),
    }))
}

#[cfg(not(target_os = "linux"))]
#[tauri::command(async)]
fn find_stash_tab(
    _tabs: Vec<stash::TabLayout>,
    _current: Option<usize>,
) -> Result<Option<StashView>, String> {
    Err("screen capture works on Linux only".into())
}

// ---------------------------------------------------------------------------
// apply kwin rule for Arch so they overlay is on top
// ---------------------------------------------------------------------------

const SCRIPT: &str = include_str!("../kwin-rule.sh");

fn is_kde_wayland() -> bool {
    let var = |k: &str| std::env::var(k).unwrap_or_default();
    var("XDG_CURRENT_DESKTOP").split(':').any(|d| d == "KDE")
        && var("XDG_SESSION_TYPE") == "wayland"
}

fn rule_installed() -> bool {
    Command::new("kreadconfig6")
        .args([
            "--file",
            "kwinrulesrc",
            "--group",
            "exilix-keep-above",
            "--key",
            "layer",
        ])
        .output()
        .map(|o| o.stdout.starts_with(b"overlay"))
        .unwrap_or(false)
}

#[tauri::command]
fn should_offer_kwin_rule() -> bool {
    // The layer-shell overlay stays on top by itself (layer_shell.rs).
    #[cfg(target_os = "linux")]
    if layer_shell::is_active() {
        return false;
    }
    is_kde_wayland() && !rule_installed()
}

#[tauri::command]
fn install_kwin_rule() -> Result<(), String> {
    let out = Command::new("bash")
        .args(["-euc", SCRIPT])
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).into_owned())
    }
}

// ---------------------------------------------------------------------------
// KDE panels: Plasma draws its panel above a fullscreen game that is not the
// active window, for example while you type in Exilix. With the user's click,
// Exilix sets the panels to auto-hide and can put the old setting back.
// ---------------------------------------------------------------------------

/// Plasma 6's panel visibility modes.
const PANEL_MODES: [&str; 4] = ["none", "autohide", "dodgewindows", "windowsbelow"];

fn plasma_script(script: &str) -> Result<String, String> {
    let out = Command::new("gdbus")
        .args([
            "call",
            "--session",
            "--dest",
            "org.kde.plasmashell",
            "--object-path",
            "/PlasmaShell",
            "--method",
            "org.kde.PlasmaShell.evaluateScript",
            script,
        ])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).trim().to_owned());
    }
    // gdbus prints the returned string as a tuple: ('…',)
    let text = String::from_utf8_lossy(&out.stdout);
    Ok(text
        .trim()
        .trim_start_matches("('")
        .trim_end_matches("',)")
        .to_owned())
}

/// Each Plasma panel as (id, visibility mode). Empty outside KDE.
#[tauri::command]
fn kde_panels() -> Result<Vec<(String, String)>, String> {
    let kde = std::env::var("XDG_CURRENT_DESKTOP")
        .unwrap_or_default()
        .split(':')
        .any(|d| d == "KDE");
    if !kde {
        return Ok(Vec::new());
    }
    let list = plasma_script(
        "print(panels().map(function (p) { return p.id + ':' + p.hiding; }).join(','))",
    )?;
    Ok(list
        .split(',')
        .filter_map(|p| p.split_once(':'))
        .map(|(id, mode)| (id.to_owned(), mode.to_owned()))
        .collect())
}

/// Sets panels' visibility, as (id, mode) pairs from kde_panels.
#[tauri::command]
fn set_kde_panels(panels: Vec<(String, String)>) -> Result<(), String> {
    let mut wanted = Vec::new();
    for (id, mode) in &panels {
        if id.is_empty() || !id.bytes().all(|b| b.is_ascii_digit()) {
            return Err(format!("not a panel id: {id}"));
        }
        if !PANEL_MODES.contains(&mode.as_str()) {
            return Err(format!("not a panel mode: {mode}"));
        }
        wanted.push(format!("\"{id}\": \"{mode}\""));
    }
    let script = format!(
        "var want = {{{}}}; panels().forEach(function (p) {{ if (want[p.id]) p.hiding = want[p.id]; }});",
        wanted.join(", ")
    );
    plasma_script(&script).map(|_| info!("kde panels set: {panels:?}"))
}

// ---------------------------------------------------------------------------

/// The game's BuildPlanner folder for the game whose log is `client_txt`
/// (build_planner.rs), or None when the game's documents folder is not
/// found.
#[tauri::command]
fn build_planner_dir(client_txt: String) -> Option<String> {
    build_planner::planner_dir(std::path::Path::new(&client_txt))
        .map(|d| d.to_string_lossy().into_owned())
}

/// Copies `.build` files, also out of `.zip` files, into the BuildPlanner
/// folder. Returns the file names written.
#[tauri::command(async)]
fn install_build_files(client_txt: String, files: Vec<String>) -> Result<Vec<String>, String> {
    let dir = build_planner::planner_dir(std::path::Path::new(&client_txt))
        .ok_or("the game's documents folder was not found")?;
    let files: Vec<std::path::PathBuf> = files.into_iter().map(Into::into).collect();
    let names = build_planner::install(&dir, &files)?;
    info!(
        "build planner: installed {} into {}",
        names.join(", "),
        dir.display()
    );
    Ok(names)
}

/// Data dirs of the app's earlier names, newest first: Waystone (renamed to
/// Exilix, ADR 0007) and Qutm, which this app started from (ADR 0001 D2).
const OLD_DATA_DIRS: [&str; 2] = ["io.github.exceptionptr.waystone", "qutm"];

/// On the first start under a new name, copy the newest old `store.json`
/// over so guide progress, profiles and settings carry over. The old files
/// stay where they are.
fn migrate_old_store(app: &AppHandle) {
    let Ok(dir) = app.path().app_data_dir() else {
        return;
    };
    let new = dir.join("store.json");
    if new.exists() {
        return;
    }
    let Some(parent) = dir.parent() else {
        return;
    };
    let Some(old) = OLD_DATA_DIRS
        .iter()
        .map(|d| parent.join(d).join("store.json"))
        .find(|p| p.exists())
    else {
        return;
    };
    let copied = std::fs::create_dir_all(&dir).and_then(|_| std::fs::copy(&old, &new));
    match copied {
        Ok(_) => info!("migrated settings from {}", old.display()),
        Err(e) => warn!("could not migrate settings from {}: {e}", old.display()),
    }
}

/// Opens the folder with Exilix's log in the file manager, for bug reports.
#[tauri::command]
fn open_log_folder(app: AppHandle) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let dir = app.path().app_log_dir().map_err(|e| e.to_string())?;
    app.opener()
        .open_path(dir.to_string_lossy(), None::<&str>)
        .map_err(|e| e.to_string())
}

/// Looks for newer Exile UI data and saves it for the next start (data.rs).
/// Returns the version saved, or nothing when there is nothing newer.
#[tauri::command]
async fn update_exile_data(app: AppHandle) -> Result<Option<u64>, String> {
    let identifier = app.config().identifier.clone();
    data::update(&identifier).await.map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let context = tauri::generate_context!();
    // Downloaded Exile UI data reaches the page before its code runs.
    let exile_data = tauri::plugin::Builder::<tauri::Wry>::new("exile-data")
        .js_init_script(data::init_script(&context.config().identifier))
        .build();
    tauri::Builder::default()
        .plugin(exile_data)
        .manage(TailControl::default())
        .setup(|app| {
            migrate_old_store(app.handle());
            keygrab::watch(app.handle().clone());
            if let Ok(duration) = SystemTime::now().duration_since(UNIX_EPOCH) {
                info!("tauri start: {}", duration.as_millis());
            }
            // The window starts hidden (tauri.conf.json) so it can become a
            // layer-shell surface before GTK first shows it.
            if let Some(window) = app.get_webview_window("main") {
                #[cfg(target_os = "linux")]
                if let Ok(gtk_window) = window.gtk_window() {
                    for (i, model, g) in layer_shell::monitors(&gtk_window) {
                        info!(
                            "monitor {i}: {model} {}x{} at {},{}",
                            g.width(),
                            g.height(),
                            g.x(),
                            g.y()
                        );
                    }
                    let layered = layer_shell::apply(&gtk_window);
                    info!("layer-shell overlay: {layered}");
                }
                window.show()?;
            }
            // After the first show: the watcher hides the overlay while the
            // game is not running.
            focus::watch(app.handle().clone());
            Ok(())
        })
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {}))
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(tauri_plugin_log::log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            tail_file,
            discover_game_files,
            current_area,
            current_character,
            pointer_position,
            fill_search,
            find_stash_tab,
            build_planner_dir,
            install_build_files,
            set_overlay_interactive,
            set_edit_mode,
            tray_ready,
            game_in_front,
            activate_game,
            grab_keys,
            game_copy_settings,
            os_copy,
            should_offer_kwin_rule,
            install_kwin_rule,
            kde_panels,
            set_kde_panels,
            update_exile_data,
            open_log_folder
        ])
        .run(context)
        .expect("error while running tauri application");
}
