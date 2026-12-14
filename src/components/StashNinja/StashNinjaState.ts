import { invoke } from "@tauri-apps/api/core";
import { fetch } from "@tauri-apps/plugin-http";
import { error, warn } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import {
  parseLeagues,
  parsePrices,
  stashTabs,
  type Currency,
  type Prices,
  type StashView,
} from "./stash";

/** Looks at the game's window on a keypress, so off by default. */
export const [showStashNinja, setShowStashNinja, hydrateStashNinja] =
  createPersistedSignal("showStashNinja", false, false);

/** poe.ninja's league name; empty: the first one it lists (the newest). */
export const [stashLeague, setStashLeague, hydrateStashLeague] =
  createPersistedSignal("stashNinjaLeague", "", "");

export const [stashCurrency, setStashCurrency, hydrateStashCurrency] =
  createPersistedSignal<Currency>("stashNinjaCurrency", "exalted", "exalted");

/** The open price overlay. */
export const [stashPrices, setStashPrices] = createSignal<{
  view: StashView;
  prices: Prices;
}>();
/** Why nothing is shown, for a moment after the keypress. */
export const [stashMessage, setStashMessage] = createSignal("");

const API = "https://poe.ninja/poe2/api";
/** Exile UI fetches prices again after an hour. */
export const MAX_AGE = 60 * 60 * 1000;
const TIMEOUT = 10_000;
const MESSAGE_MS = 3000;

const getJson = async (url: string): Promise<unknown> => {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`poe.ninja answered ${res.status}`);
  return res.json();
};

export const [leagues, setLeagues] = createSignal<string[]>([]);

export const loadLeagues = async (): Promise<string[]> => {
  const known = leagues();
  if (known.length) return known;
  const names = parseLeagues(await getJson(`${API}/data/index-state`));
  setLeagues(names);
  return names;
};

const cache = new Map<string, { at: number; prices: Prices }>();

const fetchPrices = async (type: string): Promise<Prices> => {
  const league = stashLeague() || (await loadLeagues())[0];
  if (!league) throw new Error("poe.ninja lists no leagues");
  const key = `${league} ${type}`;
  const old = cache.get(key);
  if (old && Date.now() - old.at < MAX_AGE) return old.prices;
  try {
    const query = new URLSearchParams({ league, type });
    const prices = parsePrices(
      await getJson(`${API}/economy/exchange/current/overview?${query}`),
    );
    cache.set(key, { at: Date.now(), prices });
    return prices;
  } catch (e) {
    if (!old) throw e;
    warn(`stash-ninja: showing older prices: ${e}`);
    return old.prices;
  }
};

/** The prices of all of a tab's lists in one. */
const tabPrices = async (types: string[]): Promise<Prices> =>
  Object.assign({}, ...(await Promise.all(types.map(fetchPrices))));

let messageTimer: ReturnType<typeof setTimeout> | undefined;
const say = (text: string) => {
  clearTimeout(messageTimer);
  setStashMessage(text);
  messageTimer = setTimeout(() => setStashMessage(""), MESSAGE_MS);
};

// Counts up when the overlay is closed or a new look starts, so an answer
// that arrives late is dropped.
let run = 0;

export const closeStash = () => {
  run++;
  setStashPrices(undefined);
};

/** The hotkey: look at the stash once and show prices, or hide them. */
export const toggleStash = async () => {
  if (stashPrices()) {
    closeStash();
    return;
  }
  const mine = ++run;
  try {
    const view = await invoke<StashView | null>("find_stash_tab", {
      tabs: stashTabs.map((t) => ({
        box_size: t.box,
        slots: t.slots.map((s) => [s.x, s.y]),
      })),
    });
    if (mine !== run) return;
    const tab = view && stashTabs[view.tab];
    if (!tab) {
      say("stash-ninja: open the currency, essence or augment tab");
      return;
    }
    const prices = await tabPrices(tab.types);
    if (mine === run) setStashPrices({ view, prices });
  } catch (e) {
    error(`stash-ninja: ${e}`);
    if (mine === run) say(`stash-ninja: ${e instanceof Error ? e.message : e}`);
  }
};
