# Linux and KDE Plasma Wayland audit

Tags: **[V]** verified in source, **[I]** inferred from dependency behavior,
**[R]** needs runtime testing. The audit machine runs KDE Wayland
(`XDG_CURRENT_DESKTOP=KDE`, `XDG_SESSION_TYPE=wayland`), but the app was
**not** launched. Nothing below has been tested at runtime.

## Summary

| Function                 | Mechanism                                                                                                    | Native Wayland?                                                                                                               | Status                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Overlay window           | Tauri/tao + GTK3 + WebKitGTK, transparent, maximized                                                         | **[I]** Yes when GTK picks the Wayland backend (the default when `WAYLAND_DISPLAY` is set). Nothing forces `GDK_BACKEND=x11`. | **[R]**                                      |
| Always on top            | `alwaysOnTop: true` in the config                                                                            | **[I]** Ignored on Wayland, because xdg-shell has no stacking control                                                         | Relies on the KWin rule                      |
| Stacking above the game  | KWin window rule `layer=overlay`, `above=true`, forced (`kwin-rule.sh`)                                      | KWin-specific                                                                                                                 | **[R]** Opt-in. Offered only on KDE Wayland. |
| Click-through            | `setIgnoreCursorEvents` (`Passthrough.ts`)                                                                   | **[I]** GTK sets an empty input region, which Wayland supports                                                                | **[R]**                                      |
| Global hotkeys           | `tauri-plugin-global-shortcut` → `global-hotkey` 0.8 → `x11rb` (`Cargo.lock`)                                | **No.** X11 key grabs on Xwayland.                                                                                            | **[R]**, see below                           |
| Item copy (Ctrl+C)       | `enigo` 0.6.1, built with `x11rb` + `xkbcommon` only (no `libei`/`wayland` features, `Cargo.lock:1003-1020`) | **No.** XTest on Xwayland.                                                                                                    | **[R]**                                      |
| Alt+Tab "return to game" | `enigo` XTest Alt+Tab (`lib.rs:264-287`)                                                                     | **No**                                                                                                                        | **[I]** Probably does nothing on Wayland     |
| Clipboard read/write     | `tauri-plugin-clipboard-manager` → `arboard` 3.7 with `wl-clipboard-rs` and `x11rb` (`Cargo.lock:68-85`)     | **[I]** Yes, through a data-control protocol when `WAYLAND_DISPLAY` is set                                                    | **[R]**                                      |
| Game focus detection     | `Client.txt` lines `[WINDOW] Gained focus` / `Lost focus` (`lib.rs:65-99`)                                   | Independent of the compositor                                                                                                 | **[V]** (logic)                              |
| Multi-monitor            | `maximize()` on one output. Widget positions are raw CSS pixels.                                             | n/a                                                                                                                           | Not handled                                  |
| Game and Steam detection | None. Manual file picker.                                                                                    | n/a                                                                                                                           | Missing                                      |

## The window

- **[V]** `tauri.conf.json`: one transparent, undecorated window with
  `alwaysOnTop` and `skipTaskbar`, created at 0×0 and maximized at startup
  (`App.tsx:50`).
- **[V]** There is no Wayland-specific code in the frontend or in Rust except
  `is_kde_wayland()` (`lib.rs:295-299`), which only reads the
  `XDG_CURRENT_DESKTOP` and `XDG_SESSION_TYPE` environment variables.
- **[I]** On Wayland a client cannot raise itself or set "always on top".
  Without the KWin rule, the overlay is stacked like a normal window and
  will be covered when the game is focused. The comment in `lib.rs:290`
  ("apply kwin rule for Arch so they overlay is on top") shows the author
  ran into this.
- **[V]** `maximize()` covers the work area of one output, not the full
  output, and does not cover panels. Which output it uses is up to KWin.
  Nothing stores or chooses the output.
- **[I]** A maximized window is not a fullscreen surface. If PoE2 runs
  exclusive fullscreen under Proton/Xwayland, KWin may unredirect it, and
  then the overlay is not shown. Borderless windowed is the supported case.
  **[R]**

### The KWin rule (`src-tauri/kwin-rule.sh`)

- **[V]** It writes the group `qutm-keep-above` to `kwinrulesrc` with
  `wmclass "qutm qutm"`, `wmclassmatch 1` (exact), `wmclasscomplete true`,
  `above=true` (forced), `layer=overlay` (forced). It adds the rule to
  `General/rules`, then calls `org.kde.KWin.reconfigure` over D-Bus.
- **[I]** On native Wayland, KWin matches `wmclass` against the
  `xdg_toplevel` app_id. The rule only matches if GTK's app_id for this
  binary is exactly `qutm`. A rename of the binary, the Tauri identifier or
  the package (for example a fork rebrand) will **silently stop the rule from
  matching**.
- **[V]** `rule_installed()` only checks that the `layer` key starts with
  `overlay`. It does not check that the rule's id is listed in
  `General/rules` or that `wmclass` is still correct.
- **[V]** The script needs `kwriteconfig6`, `kreadconfig6`, `awk` and
  `dbus-send` in `PATH`. It is Plasma 6 only. On Plasma 5 the commands do not
  exist and the user sees the script's stderr.
- **[V]** It edits the user's KWin config, which is global. Nothing in the
  app removes the rule (no uninstall path).
- **[V]** `kwin-rule.sh` has no shebang and is run with `bash -euc`, so it
  needs `bash`.

### Layer shell

- **[V]** The repository has no layer-shell support (`gtk-layer-shell`,
  `LayerShellQt` or similar).
- **[I]** For reference, path-of-upgrading (Qt) uses `LayerShellQt` with
  `LayerOverlay`, `KeyboardInteractivityNone` and an exclusive zone of `-1`
  on Wayland (`src/platform/overlay.cpp`). It uses
  `Qt::BypassWindowManagerHint` on X11. That gives correct stacking on KDE
  without editing KWin rules.
- **[R]** Whether tao/wry can use `gtk-layer-shell` for a Tauri 2 window
  needs a spike: tao creates the `GtkWindow` itself, and layer-shell has to be
  set up before the surface is mapped.

## Click-through

- **[V]** `Passthrough.ts` calls `appWindow.setIgnoreCursorEvents(bool)` and
  never awaits it or checks its result. A failure would leave the
  `passthrough()` signal out of sync with the real window state, and nothing
  would show it.
- **[V]** `togglePassthrough` calls `setIgnoreCursorEvents` inside the signal
  setter callback (`Passthrough.ts:17-21`), which is a side effect inside a
  state updater.
- **[I]** On GTK/Wayland, tao sets an empty input region, so pointer events
  reach the surface below. On X11 it uses an XShape input region. Both should
  work. **[R]**
- **[V]** Click-through is all-or-nothing for the whole window. You cannot
  make one widget clickable while the rest passes clicks through.

## Keyboard input generation

- **[V]** `os_copy` (`lib.rs:167-186`) releases Shift and Alt, then sends
  Ctrl down, wait 50 ms, C down, wait 50 ms, C up, Ctrl up. The C key is
  `Key::Unicode('c')` on Linux (`lib.rs:155`).
- **[V]** `enigo` 0.6.1 is compiled with `x11rb` and `xkbcommon` only, so on
  Linux it uses **XTest on whatever `DISPLAY` points to**.
- **[I]** On Plasma Wayland that means Xwayland. XTest events into Xwayland go
  to the **focused X11 client**. PoE2 under Proton is an X11 client unless
  Proton's Wayland driver is enabled, so copying should work while the game
  is focused. If the game runs with `PROTON_ENABLE_WAYLAND=1` (or a future
  default Wayland Wine driver), **item copy will stop working**. **[R]**
- **[V]** If `DISPLAY` is unset, `Enigo::new` fails and `os_copy` returns the
  error string. The UI only logs it (`PriceState.ts:94-96`).
- **[I]** `alt_tab` (`App.tsx:119`) runs after the user clicks the overlay,
  which is a native Wayland surface. At that moment no X11 client has focus,
  and KWin's Alt+Tab is handled in the compositor. A synthetic Alt+Tab
  injected into Xwayland is unlikely to switch windows. Whether newer
  Xwayland forwards XTest through libei depends on how Xwayland was started.
  **[R]**
- **[V]** `AGENTS.md` lists `enigo` code as "ask before touching", and the
  spec forbids new input automation. The only synthetic inputs are Ctrl+C
  (one per user hotkey press) and Alt+Tab (one per user click).

## Global shortcuts

- **[V]** All hotkeys go through `@tauri-apps/plugin-global-shortcut`
  (`Shortcut.ts`). On Linux the plugin uses `global-hotkey` 0.8, which uses
  `x11rb` and has no Wayland or portal backend (`Cargo.lock:1546-1561`).
- **[I]** On Plasma Wayland the grabs are X11 `XGrabKey` calls on the Xwayland
  root window. They fire only while an **X11 client has keyboard focus**
  (normally the game), or, for Wayland-focused windows, only as far as
  KWin's "Legacy X11 app support → allow keystrokes" setting allows. So:
  - The overlay toggle `Control+Shift+F` probably does **not** fire while the
    overlay itself (a Wayland window) is focused. `Escape` is handled
    separately with a DOM `keydown` listener (`App.tsx:42-47`), which hides
    this gap.
  - Hotkeys do not work while the browser, Discord or other native Wayland
    apps are focused. That is acceptable for an in-game hotkey, but it is
    undocumented.
    **[R]** for all of the above.
- **[V]** Registration failure is handled badly. In `Shortcut.ts:38-46`, the
  `catch` calls `registerShortcut(name, shortcuts[name], ...)` again. On the
  **first** registration `shortcuts[name]` is still `undefined`, so a failed
  first registration (key already grabbed, X11 unavailable) retries with
  `undefined` and fails again, **forever**, as an unbounded async loop. On a
  later re-registration it retries the old binding, and if that also fails it
  loops the same way. The `errors` store is set but only shown as a flag.
- **[V]** The KDE-native options are not used: KGlobalAccel over D-Bus
  (what path-of-upgrading uses on KDE) and the
  `org.freedesktop.portal.GlobalShortcuts` portal.
- **[V]** The `global` flag: `itemScan` and `scanAndAdd` are created with
  `global=false` and fire only while `showOverlay()` is true, which is
  derived from the log's focus lines (`Shortcut.ts:21-25`). This is
  compositor-independent gating.

## Clipboard

- **[V]** `os_copy` reads the current clipboard as **text only**
  (`lib.rs:218`). If the clipboard holds an image or other non-text data,
  `read_text` fails, `original` is `None`, and after the copy the clipboard is
  **cleared** (`lib.rs:236-239`). The user's clipboard contents are lost.
- **[V]** The sentinel approach (write a unique string, wait for it to change)
  is sound. The 500 ms timeout (`lib.rs:159`) includes the
  X11 → Xwayland → Wayland selection bridge.
- **[I]** `arboard` picks the Wayland data-control backend when
  `WAYLAND_DISPLAY` is set. The game writes the X11 `CLIPBOARD` selection,
  and KWin's Xwayland bridge moves it to the Wayland selection. The bridge
  timing on a busy system is unknown. **[R]**: measure the `waited` value
  that `os_copy` already logs.
- **[V]** `COPY_LOCK` uses `try_lock`. A second press while one copy is in
  flight returns "Copy already in progress", which is only logged.

## Game focus and session state

- **[V]** `parse_overlay` (`lib.rs:65-99`) maps log lines to
  `show-overlay {show, source}`: `[STARTUP] Loading Start` → show,
  `[WINDOW] Gained focus` → show, `Set Source [...]` (not `unknown`) → show,
  `[WINDOW] Lost focus` → hide, `Closing game gracefully` → hide,
  `Set Source [(unknown)]` → hide.
- **[V]** The `Set Source` check at `:76` matches **before** the
  `(unknown)` check at `:91`, but `:76` excludes lines containing `unknown`,
  so the order is correct.
- **[V]** Event ordering: `parse_overlay` is checked first and wins over the
  other parsers on the same line.
- **[I]** If the game crashes there is no `Closing game gracefully` line, so
  `showOverlay` stays true and the overlay stays visible over the desktop
  until the user hides it. There is no process-liveness check.

## Multi-monitor, DPI, refresh rate

- **[V]** Widget positions are CSS pixels relative to the maximized window
  (`WidgetBase.tsx:23,40`). They are clamped to `window.innerWidth/innerHeight`
  only while dragging (`:40`). A position saved on a 2560-wide output is
  restored off-screen on a 1920-wide output.
- **[V]** There is no handling of `onScaleChanged`, `onMoved`,
  `availableMonitors` or `currentMonitor`. No output preference is stored.
- **[I]** With mixed DPI, a maximized window that KWin moves to another
  output changes `devicePixelRatio`. CSS-pixel positions keep their logical
  values, which is probably fine, but not tested. **[R]**
- **[R]** Display hot-plug and output changes have no handling, so the
  window's maximized geometry after a change depends on KWin.

## Game and Steam detection

- **[V]** None. The first-run flow asks for `Client.txt` with a file dialog
  whose `defaultPath` is
  `C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2\logs\Client.txt`
  (`File.ts:27-28`), which is wrong on Linux.
- **[V]** The selected path must end in `/Client.txt` or `\Client.txt`
  (`File.ts:42`). Otherwise it is rejected with only a log line.
- Reference: Sin's Guide `sin_guide/utils/steam_discovery.py` covers native,
  Flatpak and Snap Steam roots, the `STEAMROOT`/`STEAM_DIR` environment
  variables, `libraryfolders.vdf` (old and new formats), AppID `2694490`,
  and both `steamapps/common/Path of Exile 2/logs/Client.txt` and the Proton
  prefix `Documents/My Games/Path of Exile 2/Client.txt`. That is a good
  **spec** to re-implement in Rust. See `dependencies-and-licenses.md` for
  the licensing caveat.

## Limitations under KDE Plasma Wayland (consolidated)

1. Stacking above the game depends on a KWin rule that the user has to opt
   into and that matches on the app id. **[V]/[I]**
2. Global hotkeys are X11 grabs. They probably work while the game is focused
   and probably not while the overlay or other Wayland apps are focused.
   **[I]/[R]**
3. Item copy and Alt+Tab use XTest. Copy works only with an X11 game window.
   Alt+Tab is probably ineffective. **[I]/[R]**
4. The clipboard is overwritten, and non-text clipboard contents are lost.
   **[V]**
5. There is no output selection, no DPI handling and no hot-plug recovery.
   **[V]**
6. There is no Steam/Proton discovery, and the default dialog path is a
   Windows path. **[V]**
7. Hotkey registration failure can loop forever. **[V]**

## Manual test matrix (to run before claiming any of the above)

For each row, record the Plasma version, the Xwayland version, PoE2's
display mode, `GDK_BACKEND`, `PROTON_ENABLE_WAYLAND`, and whether the KWin
rule is installed.

| #   | Scenario                                                     | Expected                                                          |
| --- | ------------------------------------------------------------ | ----------------------------------------------------------------- |
| W1  | Launch, game not running                                     | Overlay invisible. Tray present. No CPU use beyond the tail poll. |
| W2  | Game borderless, KWin rule **off**                           | Document whether the widgets are covered.                         |
| W3  | Game borderless, KWin rule **on**                            | Widgets above the game. The game keeps focus.                     |
| W4  | Game exclusive fullscreen                                    | Document the behavior.                                            |
| W5  | Toggle passthrough with the hotkey while the game is focused | Clicks reach the overlay. Toggle again: clicks reach the game.    |
| W6  | Toggle hotkey while the overlay is focused                   | Document (expected: does not fire).                               |
| W7  | Alt+D over an item                                           | Price widget opens. `os_copy` log shows `waited` < 500 ms.        |
| W8  | Alt+D with an image on the clipboard                         | Document the data loss.                                           |
| W9  | Click the backdrop after a price check                       | Game regains focus? (expected: no)                                |
| W10 | Second monitor, game on monitor 2                            | Which output the overlay maximizes on.                            |
| W11 | Mixed scale 100% / 150%                                      | Widget positions and text sharpness.                              |
| W12 | Unplug or replug a monitor while running                     | Recovery.                                                         |
| W13 | `PROTON_ENABLE_WAYLAND=1`                                    | Copy and hotkeys.                                                 |
| W14 | Rename the binary or app id                                  | The KWin rule still matches? (expected: no)                       |
| W15 | Bind a hotkey that is already taken                          | No endless retry. The error is visible in the UI.                 |
