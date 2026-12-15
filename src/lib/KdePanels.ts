// KDE draws its panel above a fullscreen game that is not the active window.
// While you type in Exilix it is not, so with this switch on (off by
// default) Exilix sets the panels to auto-hide while you type and puts the
// old setting back afterwards (src-tauri/src/lib.rs, kde_panels).
import { invoke } from "@tauri-apps/api/core";
import { error } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import { gameInFront } from "./GameInFront";
import { createPersistedSignal } from "./PersistedSignal";

type Panel = [id: string, mode: string];

export const [hidePanels, setHidePanelsValue, hydrateHidePanels] =
  createPersistedSignal("hideKdePanelsWhileTyping", false, false);

/** Panels Exilix switched, with their old mode; kept until put back, so a
 * crash while typing is undone at the next start. */
const [saved, setSaved, hydrateSavedPanels] = createPersistedSignal<
  Panel[] | null
>("kdePanelsBeforeTyping", null, null);
export { hydrateSavedPanels };

/** True on KDE Plasma with at least one panel. */
export const [hasKdePanels, setHasKdePanels] = createSignal(false);

const readPanels = () => invoke<Panel[]>("kde_panels");
const setPanels = (panels: Panel[]) => invoke("set_kde_panels", { panels });

// One change at a time, in the order asked.
let queue = Promise.resolve();
const run = (step: () => Promise<void>) => {
  queue = queue.then(step).catch((e) => error(`kde panels: ${String(e)}`));
  return queue;
};

/** Waits until the game is in front again, at most `ms`. */
const gameBack = async (ms: number) => {
  for (let waited = 0; !gameInFront() && waited < ms; waited += 50) {
    await new Promise((done) => setTimeout(done, 50));
  }
};

const putBack = async () => {
  const before = saved();
  if (!before) return;
  // An always-visible panel shows above the game until it is active again.
  await gameBack(1500);
  await setPanels(before);
  await setSaved(null);
};

/** Called when the overlay takes or gives back the keyboard. */
export const panelsWhileTyping = (typing: boolean) =>
  run(async () => {
    if (!typing) return putBack();
    if (!hidePanels() || saved()) return;
    const switched = (await readPanels()).filter(([, m]) => m !== "autohide");
    if (!switched.length) return;
    await setSaved(switched);
    await setPanels(switched.map(([id]) => [id, "autohide"]));
  });

export const setHidePanels = (on: boolean) => {
  void setHidePanelsValue(on);
  if (!on) void run(putBack);
};

/** At start, after the saved settings are loaded. */
export const initKdePanels = () =>
  run(async () => {
    await putBack();
    setHasKdePanels((await readPanels()).length > 0);
  });
