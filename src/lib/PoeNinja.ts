// poe.ninja's prices for stash-ninja and item-info: the last known ones are
// shown at once, newer ones when they arrive.
import { fetch } from "@tauri-apps/plugin-http";
import { error, warn } from "@tauri-apps/plugin-log";
import { load } from "@tauri-apps/plugin-store";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "./PersistedSignal";
import {
  listKey,
  parseLeagues,
  parsePrices,
  parseUniques,
  staleTypes,
  type PriceLists,
  type PriceUnit,
} from "./Prices";

// The store keys keep the names from when only stash-ninja had prices.
/** poe.ninja's league name; empty: the first one it lists (the newest). */
export const [priceLeague, setPriceLeague, hydratePriceLeague] =
  createPersistedSignal("stashNinjaLeague", "", "");
export const [priceUnit, setPriceUnit, hydratePriceUnit] =
  createPersistedSignal<PriceUnit>("stashNinjaCurrency", "auto", "auto");

/** Everything that stacks: traded on the in-game currency exchange. */
export const STACKABLE_TYPES = [
  "Currency",
  "Essences",
  "Runes",
  "SoulCores",
  "Idols",
  "Abyss",
  "Breach",
  "Delirium",
  "Ritual",
  "Fragments",
  "Expedition",
  "Verisium",
  "UncutGems",
  "LineageSupportGems",
];
export const UNIQUE_TYPES = [
  "UniqueWeapons",
  "UniqueArmours",
  "UniqueAccessories",
  "UniqueJewels",
  "UniqueFlasks",
  "UniqueCharms",
  "UniqueTablets",
];

const API = "https://poe.ninja/poe2/api";
const TIMEOUT = 10_000;
/** After an error, poe.ninja is left alone this long. */
const RETRY_MS = 60_000;

const getJson = async (url: string): Promise<unknown> => {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`poe.ninja answered ${res.status}`);
  return res.json();
};

const fetchList = async (league: string, type: string) => {
  const unique = UNIQUE_TYPES.includes(type);
  const path = unique ? "stash/current/item" : "exchange/current";
  const query = new URLSearchParams({ league, type });
  const data = await getJson(`${API}/economy/${path}/overview?${query}`);
  return unique ? parseUniques(data) : parsePrices(data);
};

export const [leagues, setLeagues] = createSignal<string[]>([]);
/** The signal's newest value; a signal reads old right after a write. */
let lists: PriceLists = {};
export const [priceLists, setPriceLists] = createSignal<PriceLists>({});

const leagueIn = (names: string[]) => priceLeague() || (names[0] ?? "");
export const currentLeague = () => leagueIn(leagues());

/** Prices of the last session, in a file of their own (ADR 0001 D4). */
const cacheFile = () => load("cache.json", { autoSave: false, defaults: {} });

export const hydratePrices = async () => {
  try {
    const file = await cacheFile();
    const names = await file.get<string[]>("leagues");
    const saved = await file.get<PriceLists>("prices");
    if (names && !leagues().length) setLeagues(names);
    lists = { ...saved, ...lists };
    setPriceLists(lists);
  } catch (e) {
    warn(`prices: reading saved prices: ${e}`);
  }
};

const savePrices = async (names: string[], league: string) => {
  const file = await cacheFile();
  const prefix = listKey(league, "");
  await file.set("leagues", names);
  await file.set(
    "prices",
    Object.fromEntries(
      Object.entries(lists).filter(([key]) => key.startsWith(prefix)),
    ),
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

const loading = new Set<string>();
let retryAt = 0;

/** Lets the next refresh ask again right after an error. */
export const retryPrices = () => {
  retryAt = 0;
};

/**
 * Loads those of the lists that are missing or an hour old. Cheap to call
 * often. Returns what went wrong, if this call asked poe.ninja.
 */
export const refreshPrices = async (
  types: string[],
): Promise<string | undefined> => {
  const now = Date.now();
  if (now < retryAt) return undefined;
  const wanted = types.filter((type) => !loading.has(type));
  const known = leagueNames && leagueIn(leagueNames);
  const stale = known ? staleTypes(lists, known, wanted, now) : wanted;
  if (!stale.length) return undefined;
  for (const type of stale) loading.add(type);
  try {
    const names = await loadLeagues();
    const league = leagueIn(names);
    await Promise.all(
      staleTypes(lists, league, stale, now).map(async (type) => {
        const prices = await fetchList(league, type);
        lists = {
          ...lists,
          [listKey(league, type)]: { at: Date.now(), prices },
        };
        setPriceLists(lists);
      }),
    );
    await savePrices(names, league);
    return undefined;
  } catch (e) {
    retryAt = Date.now() + RETRY_MS;
    error(`prices: ${e}`);
    return e instanceof Error ? e.message : String(e);
  } finally {
    for (const type of stale) loading.delete(type);
  }
};
