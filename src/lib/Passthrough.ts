import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { createSignal } from "solid-js";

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
};
