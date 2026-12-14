import { invoke } from "@tauri-apps/api/core";
import { fetch } from "@tauri-apps/plugin-http";
import { error, info, warn } from "@tauri-apps/plugin-log";
import { load } from "@tauri-apps/plugin-store";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import { showOverlay } from "@/lib/ShowOverlay";
import { currentArea } from "../Zone/utils/Tracker";
import {
  listKey,
  mayHaveStash,
  parseLeagues,
  parsePrices,
  pickPrice,
  priceIn,
  staleTypes,
  stashTabs,
  type PriceLists,
  type PriceUnit,
  type StashView,
} from "./stash";

/** Looks at the game's window, so off by default. */
export const [showStashNinja, setShowStashNinja, hydrateStashNinja] =
  createPersistedSignal("showStashNinja", false, false);

/** poe.ninja's league name; empty: the first one it lists (the newest). */
export const [stashLeague, setStashLeague, hydrateStashLeague] =
  createPersistedSignal("stashNinjaLeague", "", "");

export const [stashCurrency, setStashCurrency, hydrateStashCurrency] =
  createPersistedSignal<PriceUnit>("stashNinjaCurrency", "auto", "auto");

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
const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

// --- Prices: the last known ones at once, newer ones when they arrive. ---

const API = "https://poe.ninja/poe2/api";
const TIMEOUT = 10_000;
/** After an error, poe.ninja is left alone this long. */
const RETRY_MS = 60_000;
const TYPES = [...new Set(stashTabs.flatMap((t) => t.types))];

const getJson = async (url: string): Promise<unknown> => {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`poe.ninja answered ${res.status}`);
  return res.json();
};

export const [leagues, setLeagues] = createSignal<string[]>([]);
/** The signal's newest value; a signal reads old right after a write. */
let lists: PriceLists = {};
const [priceLists, setPriceLists] = createSignal<PriceLists>({});

const leagueIn = (names: string[]) => stashLeague() || (names[0] ?? "");

export const priceOf = (types: string[], id: string) =>
  pickPrice(
    id,
    priceIn(priceLists(), leagueIn(leagues()), types, id),
    stashCurrency(),
  );

/** Prices of the last session, in a file of their own (ADR 0001 D4). */
const cacheFile = () => load("cache.json", { autoSave: false, defaults: {} });

export const hydrateStashPrices = async () => {
  try {
    const file = await cacheFile();
    const names = await file.get<string[]>("leagues");
    const saved = await file.get<PriceLists>("stashPrices");
    if (names && !leagues().length) setLeagues(names);
    lists = { ...saved, ...lists };
    setPriceLists(lists);
  } catch (e) {
    warn(`stash-ninja: reading saved prices: ${e}`);
  }
};

const savePrices = async (names: string[], league: string) => {
  const file = await cacheFile();
  await file.set("leagues", names);
  const keys = new Set(TYPES.map((type) => listKey(league, type)));
  await file.set(
    "stashPrices",
    Object.fromEntries(Object.entries(lists).filter(([k]) => keys.has(k))),
  );
  await file.save();
};

/** The league list of this session; before that the saved one is shown. */
let leagueNames: string[] | undefined;
export const loadLeagues = async (): Promise<string[]> => {
  if (leagueNames) return leagueNames;
  const names = parseLeagues(await getJson(`${API}/data/index-state`));
  if (!names.length) throw new Error("poe.ninja lists no leagues");
  leagueNames = names;
  setLeagues(names);
  return names;
};

let refreshing = false;
let retryAt = 0;

/** Loads the lists that are missing or an hour old, for all tabs at once. */
const refreshPrices = async () => {
  const now = Date.now();
  if (refreshing || now < retryAt) return;
  const known = leagueNames && leagueIn(leagueNames);
  if (known && !staleTypes(lists, known, TYPES, now).length) return;
  refreshing = true;
  try {
    const names = await loadLeagues();
    const league = leagueIn(names);
    await Promise.all(
      staleTypes(lists, league, TYPES, now).map(async (type) => {
        const query = new URLSearchParams({ league, type });
        const url = `${API}/economy/exchange/current/overview?${query}`;
        const prices = parsePrices(await getJson(url));
        lists = {
          ...lists,
          [listKey(league, type)]: { at: Date.now(), prices },
        };
        setPriceLists(lists);
      }),
    );
    await savePrices(names, league);
  } catch (e) {
    retryAt = Date.now() + RETRY_MS;
    error(`stash-ninja: ${e}`);
    say(`stash-ninja: no new prices (${reason(e)})`);
  } finally {
    refreshing = false;
  }
};

// --- Which tab is open. ---

/** Whether the hotkey has switched stash-ninja on. */
export const [stashOn, setStashOn] = createSignal(false);

/** Pause between two looks while a tab is open or was a moment ago. */
const LOOK_MS = 60;
/** Pause when no tab has been open for a while. */
const IDLE_MS = 300;
/** Changing tabs can hide the slots for a moment: stay quick this long. */
const IDLE_AFTER_MS = 3000;

const layouts = stashTabs.map((t) => ({
  box_size: t.box,
  slots: t.slots.map((s) => [s.x, s.y]),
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
  void refreshPrices();
};

const watch = async (mine: number) => {
  while (mine === run) {
    try {
      await look(mine);
    } catch (e) {
      // The game's window is gone or cannot be read.
      error(`stash-ninja: ${e}`);
      if (mine !== run) return;
      stopStash();
      say(`stash-ninja off: ${reason(e)}`);
      return;
    }
    const idle = Date.now() - lastSeen > IDLE_AFTER_MS;
    await new Promise((r) => setTimeout(r, idle ? IDLE_MS : LOOK_MS));
  }
};

export const stopStash = () => {
  run++;
  setStashOn(false);
  showTab(undefined);
};

/**
 * The hotkey switches stash-ninja on or off. While it is on, it looks at
 * the game's window several times a second, in towns and hideouts only, and
 * shows prices for the stash tab that is open (ADR 0005).
 */
export const toggleStash = () => {
  if (stashOn()) {
    stopStash();
    say("stash-ninja off");
    return;
  }
  retryAt = 0;
  setStashOn(true);
  say("stash-ninja on");
  void refreshPrices();
  void watch(++run);
};
