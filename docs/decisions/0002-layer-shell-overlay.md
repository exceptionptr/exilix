# ADR 0002: The overlay is a Wayland layer-shell surface

- Status: accepted
- Date: 2026-12-13
- Decided by: the owner, after the spike below
- Replaces: ADR 0001 D6 ("keep the KWin rule, spike layer-shell later")

## Context

The overlay was a normal maximized, always-on-top window. On Wayland an
app cannot choose its position or monitor, so KWin opened it on whichever
monitor was active at start, often not the game's. Keeping it above the
game needed a KWin rule written into `~/.config/kwinrulesrc`.

## Decision

On Wayland, when `libgtk-layer-shell.so.0` is installed and the compositor
supports wlr-layer-shell (KWin, Hyprland, Sway), the overlay window becomes
a layer-shell surface (`src-tauri/src/layer_shell.rs`):

- layer **overlay**, anchored to all four edges, exclusive zone −1, so it
  covers the whole monitor above fullscreen games and panels;
- on a monitor Exilix picks: `EXILIX_MONITOR=<index>` if set, otherwise
  the monitor the game's window is on (the middle of the window, checked
  whenever the active window changes; 2026-12-19). Until the game's window
  is found, the largest monitor. Widgets that would fall outside a smaller
  monitor are drawn at its edge and keep their saved position;
- keyboard mode **none**, also in edit mode, and **on demand** only after
  a click into a text field, a dropdown or a hotkey recorder (2026-12-15).
  It never takes focus by itself, and the game stays the active window
  while you move widgets: KDE shows its panel above a fullscreen game that
  is not active.

- **pause mode** (2026-12-20): while PoE2 is not running (no game window
  among the X11 client windows), the overlay window is hidden and the tray
  icon turns gray with a "paused" tooltip. Only the game decides: edit
  mode is left on pause and cannot be turned on while paused. A
  full-screen overlay surface left over other apps could take their
  focus. Without X11 the game counts as running.

Otherwise (X11, GNOME, missing library) it stays a normal always-on-top
window, and the KWin rule is still offered on KDE.

## How

- The library is loaded with `dlopen` at runtime, so it is optional. The
  `gtk-layer-shell` crate is not used: it targets gtk-rs 0.18, Tauri uses
  0.19, and two GTK binding versions cannot be linked together. The crate is
  also unmaintained.
- New direct Rust dependencies: `gtk` 0.19 and `libc` 0.2 (Linux only). Both
  were already built as part of Tauri.
- The window starts hidden (`"visible": false`) and is set up in Tauri's
  `setup()` before GTK first shows it, as layer-shell requires.
- Packages: deb and rpm list the library as recommended
  (`libgtk-layer-shell0`, `gtk-layer-shell`). The Arch package should list
  `gtk-layer-shell` as an optional dependency.

## Verified (KDE Plasma 6 Wayland, two monitors, PoE2 through Proton)

- The overlay opens on the 3440×1440 monitor over PoE2, also when another
  window on the second monitor has focus.
- Clicks reach the game while passthrough is on.
- Not yet checked: alt-tab in and out of exclusive fullscreen, Hyprland and
  Sway.

## Consequences

- The KWin rule is no longer needed with layer-shell; the app stops
  offering it. Rules already installed by Qutm do nothing to layer
  surfaces and can be left or removed.
- `setFocus` has no effect on a layer surface; keyboard focus comes from
  the compositor when the user clicks the interactive overlay.
