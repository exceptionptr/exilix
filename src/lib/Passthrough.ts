import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { createSignal, untrack } from "solid-js";
import { register, unregister } from "@tauri-apps/plugin-global-shortcut";
import { error } from "@tauri-apps/plugin-log";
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
 * Escape leaves edit mode (and closes Settings). While the game has the
 * keyboard, Exilix only sees its registered hotkeys, so Escape is registered
 * while edit mode is on, and only then: in play mode it stays the game's.
 */
const ESCAPE = "Escape";
let escapeSteps = Promise.resolve();
const holdEscape = (on: boolean) => {
  escapeSteps = escapeSteps
    .then(() => unregister(ESCAPE).catch(() => {}))
    .then(() =>
      on
        ? register(ESCAPE, (e) => {
            if (e.state !== "Pressed") return;
            setShowSettings(false);
            enablePassthrough();
          })
        : undefined,
    )
    .catch((e) => error(`escape key: ${String(e)}`));
};

const enablePassthrough = () => {
  holdEscape(false);
  setPassthrough(true);
  appWindow.setIgnoreCursorEvents(true);
  setTyping(false);
};

// The overlay starts without keyboard focus (tauri.conf.json `focus: false`).
// Edit mode only takes clicks; the keyboard follows a click into a text field
// (onPointerDown), so the game keeps focus while you move widgets.
const disablePassthrough = () => {
  holdEscape(true);
  setPassthrough(false);
  appWindow.setIgnoreCursorEvents(false);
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
