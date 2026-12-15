// Whether PoE2 is the window in front (src-tauri/src/focus.rs). Exile UI
// hides while another window is in front; so does Exilix, unless the user
// turns it off. Unknown (no X11) counts as in front.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { error } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "./PersistedSignal";

export const [onlyOverGame, setOnlyOverGame, hydrateOnlyOverGame] =
  createPersistedSignal("onlyOverGame", true, true);

export const [gameInFront, setGameInFront] = createSignal(true);

let listening: Promise<() => void> | undefined;

export const initGameInFront = () => {
  listening ??= listen<boolean>("game-in-front", (e) => {
    setGameInFront(e.payload);
  })
    .then(async (unlisten) => {
      // The first answer may have been sent before this page listened.
      setGameInFront(await invoke<boolean>("game_in_front"));
      return unlisten;
    })
    .catch((e) => {
      error(String(e));
      listening = undefined;
      return () => {};
    });
};

export const stopGameInFront = () => {
  const p = listening;
  listening = undefined;
  p?.then((unlisten) => unlisten());
};
