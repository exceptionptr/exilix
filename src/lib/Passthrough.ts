import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { createSignal, untrack } from "solid-js";

const appWindow = getCurrentWindow();
const [passthrough, setPassthrough] = createSignal(false);

// With the layer-shell overlay (Linux), the compositor gives the overlay
// keyboard focus only while it is interactive.
const setInteractive = (interactive: boolean) =>
  void invoke("set_overlay_interactive", { interactive }).catch(() => {});

const enablePassthrough = () => {
  setPassthrough(true);
  appWindow.setIgnoreCursorEvents(true);
  setInteractive(false);
};

// The overlay starts without keyboard focus (tauri.conf.json `focus: false`)
// and only takes it when the user makes it interactive, so starting the app
// never pulls focus away from the game or the desktop.
const disablePassthrough = () => {
  setPassthrough(false);
  appWindow.setIgnoreCursorEvents(false);
  setInteractive(true);
  void appWindow.setFocus();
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
