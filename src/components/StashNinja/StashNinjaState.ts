import { invoke } from "@tauri-apps/api/core";
import { error, info } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import {
  currentLeague,
  priceLists,
  priceUnit,
  refreshPrices,
  retryPrices,
} from "@/lib/PoeNinja";
import { pickPrice, priceIn } from "@/lib/Prices";
import { showOverlay } from "@/lib/ShowOverlay";
import { currentArea } from "../Zone/utils/Tracker";
import { mayHaveStash, stashTabs, type StashView } from "./stash";

/** Looks at the game's window, so off by default. */
export const [showStashNinja, setShowStashNinja, hydrateStashNinja] =
  createPersistedSignal("showStashNinja", false, false);

/** The stash tab that is open in the game. */
export const [openView, setOpenView] = createSignal<StashView>();
/** Where each tab was last seen, so its tags stay laid out while hidden. */
export const [tabViews, setTabViews] = createSignal<Record<number, StashView>>(
  {},
);
/** On, off or an error, shown for a moment. */
export const [stashMessage, setStashMessage] = createSignal("");

const MESSAGE_MS = 3000;
let messageTimer: ReturnType<typeof setTimeout> | undefined;
const say = (text: string) => {
  clearTimeout(messageTimer);
  setStashMessage(text);
  messageTimer = setTimeout(() => setStashMessage(""), MESSAGE_MS);
};
const TYPES = [...new Set(stashTabs.flatMap((t) => t.types))];

export const priceOf = (types: string[], id: string) =>
  pickPrice(id, priceIn(priceLists(), currentLeague(), types, id), priceUnit());

const refresh = async () => {
  const problem = await refreshPrices(TYPES);
  if (problem) say(`stash-ninja: no new prices (${problem})`);
};

/**
 * Whether stash-ninja is switched on. The hotkey switches it; the choice is
 * kept between starts, and a newly enabled stash-ninja starts on (ADR 0005).
 */
export const [stashOn, setStashOn, hydrateStashOn] = createPersistedSignal(
  "stashNinjaOn",
  false,
  true,
);

/** After the game's window could not be read, try again this much later. */
const RETRY_MS = 5000;

/** Pause between two looks while a tab is open or was a moment ago. */
const LOOK_MS = 60;
/** Pause when no tab has been open for a while. */
const IDLE_MS = 300;
/** Changing tabs can hide the slots for a moment: stay quick this long. */
const IDLE_AFTER_MS = 3000;

const layouts = stashTabs.map((t) => ({
  slots: t.slots.map((s) => [s.x, s.y, s.width, s.height]),
}));

// Counts up when stash-ninja is switched on or off, so a look that ends late
// is dropped.
let run = 0;
let open: StashView | undefined;
let lastSeen = 0;

const showTab = (view: StashView | undefined, lookMs = 0) => {
  if (JSON.stringify(view) === JSON.stringify(open)) return;
  open = view;
  setOpenView(view);
  if (!view) return;
  setTabViews((views) => ({ ...views, [view.tab]: view }));
  // The second frame starts after the first one was drawn.
  const start = performance.now();
  requestAnimationFrame(() =>
    requestAnimationFrame(() =>
      info(
        `stash-ninja: tab ${view.tab}, look ${Math.round(lookMs)} ms, drawn after ${Math.round(performance.now() - start)} ms`,
      ),
    ),
  );
};

/** One look at the game: shows the tags of the open tab, or none. */
const look = async (mine: number) => {
  // Another window is in front: the overlay is hidden, nothing to update.
  if (!showOverlay()) return;
  if (!mayHaveStash(currentArea())) {
    showTab(undefined);
    return;
  }
  const start = performance.now();
  const view = await invoke<StashView | null>("find_stash_tab", {
    tabs: layouts,
    current: open?.tab ?? null,
  });
  if (mine !== run) return;
  showTab(view ?? undefined, performance.now() - start);
  if (!view) return;
  lastSeen = Date.now();
  void refresh();
};

let failing = false;

const watch = async (mine: number) => {
  while (mine === run) {
    try {
      await look(mine);
      failing = false;
    } catch (e) {
      // The game's window is gone or cannot be read (loading, closing):
      // stay on and try again later. Logged once per stretch.
      if (!failing) error(`stash-ninja: ${e}`);
      failing = true;
      showTab(undefined);
      await new Promise((r) => setTimeout(r, RETRY_MS));
      continue;
    }
    const idle = Date.now() - lastSeen > IDLE_AFTER_MS;
    await new Promise((r) => setTimeout(r, idle ? IDLE_MS : LOOK_MS));
  }
};

/** Stops looking; the on/off choice stays as it is. */
export const stopStash = () => {
  run++;
  showTab(undefined);
};

/**
 * Starts looking. While on, stash-ninja looks at the game's window several
 * times a second, in towns and hideouts only, and shows prices for the stash
 * tab that is open (ADR 0005).
 */
export const startStash = () => {
  retryPrices();
  failing = false;
  void refresh();
  void watch(++run);
};

/** The hotkey: switches stash-ninja on or off, kept between starts. */
export const toggleStash = () => {
  const on = !stashOn();
  void setStashOn(on);
  say(on ? "stash-ninja on" : "stash-ninja off");
};
