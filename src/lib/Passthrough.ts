import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { createSignal, untrack } from "solid-js";
import { listen } from "@tauri-apps/api/event";
import { error, info } from "@tauri-apps/plugin-log";
import { setShowSettings } from "@/components/Settings/SettingsState";
import { panelsWhileTyping } from "./KdePanels";

const appWindow = getCurrentWindow();
const [passthrough, setPassthrough] = createSignal(false);

// With the layer-shell overlay (Linux), the compositor gives the overlay
// keyboard focus only while it is interactive.
const setInteractive = (interactive: boolean) =>
  void invoke("set_overlay_interactive", { interactive }).catch(() => {});

/**
 * Controls you type into. Edit mode is otherwise mouse-only, so the overlay
 * takes the keyboard only after a click on one of these. Until then the game
 * stays the active window, and KDE keeps its panel hidden behind the
 * fullscreen game (it shows the panel above an inactive one).
 */
const TYPING =
  "input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select, [data-keyboard]";

let typing = false;
const setTyping = (on: boolean) => {
  if (on === typing) return;
  typing = on;
  setInteractive(on);
  if (on) {
    void appWindow.setFocus();
    void panelsWhileTyping(true);
    return;
  }
  // KDE does not give the keyboard back to the game by itself: ask for the
  // game to come to the front, as a taskbar click would.
  void invoke("activate_game")
    .catch(() => {})
    .then(() => panelsWhileTyping(false));
};

/** In edit mode, a click decides whether the overlay needs the keyboard. */
const onPointerDown = (e: PointerEvent) => {
  if (untrack(passthrough)) return;
  setTyping(e.target instanceof Element && e.target.closest(TYPING) !== null);
};
/** Escape ends typing too (and closes Settings). */
const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === "Escape") setTyping(false);
};
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("keydown", onKeyDown, true);
}

/**
 * Escape leaves edit mode (and closes Settings). Exilix grabs it on X11 while
 * edit mode is on, and only then (src-tauri/src/keygrab.rs): in play mode it
 * stays the game's.
 */
const holdEscape = (on: boolean) =>
  void invoke("grab_keys", {
    group: "escape",
    keys: on ? ["Escape"] : [],
  }).catch((e) => error(`escape key: ${String(e)}`));
if (typeof window !== "undefined") {
  void listen<{ group: string }>("grabbed-key", (e) => {
    if (e.payload.group !== "escape") return;
    info("escape: leaving edit mode");
    setShowSettings(false);
    enablePassthrough();
  });
}

/**
 * Pause mode: the overlay is hidden while PoE2 is not running
 * (src-tauri/src/focus.rs). Edit mode is left on pause and cannot be turned
 * on until the game runs again.
 */
let paused = false;
if (typeof window !== "undefined") {
  void listen<boolean>("overlay-paused", (e) => {
    paused = e.payload;
    if (paused) {
      setShowSettings(false);
      enablePassthrough();
    }
  })
    .then(() => invoke<boolean>("overlay_paused"))
    .then((p) => {
      paused = p;
    })
    .catch((e) => error(`pause mode: ${String(e)}`));
}

const enablePassthrough = () => {
  if (!untrack(passthrough)) info("edit mode off");
  holdEscape(false);
  setPassthrough(true);
  appWindow.setIgnoreCursorEvents(true);
  setTyping(false);
};

// The overlay starts without keyboard focus (tauri.conf.json `focus: false`).
// Edit mode only takes clicks; the keyboard follows a click into a text field
// (onPointerDown), so the game keeps focus while you move widgets.
const disablePassthrough = () => {
  if (paused) {
    info("edit mode: paused, Path of Exile 2 is not running");
    return;
  }
  if (untrack(passthrough)) info("edit mode on");
  holdEscape(true);
  setPassthrough(false);
  appWindow.setIgnoreCursorEvents(false);
  return true;
};

/**
 * A menu (search-strings) takes clicks for a moment without switching to
 * edit mode: the keyboard stays with the game. Ends with `false`.
 */
const captureClicks = (on: boolean) => {
  // Called from effects (zone change): a plain read, not a dependency.
  if (untrack(passthrough)) void appWindow.setIgnoreCursorEvents(!on);
};

const togglePassthrough = () => {
  if (passthrough()) disablePassthrough();
  else enablePassthrough();
};

export {
  passthrough,
  setPassthrough,
  enablePassthrough,
  disablePassthrough,
  togglePassthrough,
  captureClicks,
};
