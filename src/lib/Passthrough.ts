import { getCurrentWindow } from "@tauri-apps/api/window";
import { createSignal } from "solid-js";

const appWindow = getCurrentWindow();
const [passthrough, setPassthrough] = createSignal(false);

const enablePassthrough = () => {
  setPassthrough(true);
  appWindow.setIgnoreCursorEvents(true);
};

// The overlay starts without keyboard focus (tauri.conf.json `focus: false`)
// and only takes it when the user makes it interactive, so starting the app
// never pulls focus away from the game or the desktop.
const disablePassthrough = () => {
  setPassthrough(false);
  appWindow.setIgnoreCursorEvents(false);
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
