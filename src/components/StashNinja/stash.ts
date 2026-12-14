import exileTabs from "@/assets/exile-ui/stash-tabs-2.json";
import fixedTabs from "./stash-tabs-fixed.json";

/**
 * Exile UI's layouts, and in their place the ones the game has changed
 * since. runes1 (2026-12-14): the vision runes are gone, the rest of their
 * row moved up with the stone runes last, and the fifth row has six slots.
 * runes2 (2026-12-14): the upper rows were rearranged, with three new
 * ancient runes.
 * soulcores (2026-12-14): the second row has eight slots. The eighth is
 * left out: poe.ninja has no item with its icon.
 * ancient (2026-12-14): the ancient augments page, not in Exile UI's data.
 * idols (2026-12-14): three new idols end the second row.
 */
const tabsJson = { ...exileTabs, ...fixedTabs };

/** Exile UI's `[stash-ninja] tabs 2.json`: x, y, name, poe.ninja id. */
type TabRow = [number, number, string, string];

export type Currency = "exalted" | "chaos" | "divine";
/** "auto": the currency the item is mostly traded in, see `pickPrice`. */
export type PriceUnit = Currency | "auto";
export const PRICE_UNITS: PriceUnit[] = ["auto", "exalted", "chaos", "divine"];

export interface Slot {
  id: string;
  name: string;
  x: number;
  y: number;
}

export interface StashTab {
  /** poe.ninja's lists that hold the tab's items. */
  types: string[];
  /** Slot size, for a game window 1440 px high like the coordinates. */
  box: number;
  slots: Slot[];
}

/** Exile UI's coordinates are for a game window this high. */
export const BASE_HEIGHT = 1440;
/** Exile UI: how much lower the slots are when the tab is in a folder. */
const FOLDER = 47;

/** A 0 for x continues the row, a 0 for y keeps the line. */
export const layoutSlots = (
  rows: TabRow[],
  box: number,
  gap: number,
): Slot[] => {
  let x = 0;
  let y = 0;
  return rows.map(([left, top, name, id]) => {
    x = left || x + box + gap;
    y = top || y;
    return { id, name, x, y };
  });
};

const stashTab = (
  key: keyof typeof tabsJson,
  types: string[],
  box: number,
  gap: number,
): StashTab => ({
  types,
  box,
  slots: layoutSlots(tabsJson[key] as TabRow[], box, gap),
});

/**
 * The tabs checked against the game so far. Slot sizes and gaps are Exile
 * UI's (`Init_stash`): fractions of the window's height.
 */
export const stashTabs: StashTab[] = [
  stashTab("currency1", ["Currency"], BASE_HEIGHT / 20, BASE_HEIGHT / 160),
  stashTab("essences", ["Essences"], BASE_HEIGHT / 24, BASE_HEIGHT / 120),
  stashTab("runes1", ["Runes"], BASE_HEIGHT / 20, BASE_HEIGHT / 180),
  stashTab("runes2", ["Runes"], BASE_HEIGHT / 20, BASE_HEIGHT / 80),
  stashTab("soulcores", ["SoulCores"], BASE_HEIGHT / 20, BASE_HEIGHT / 80),
  stashTab("idols", ["Idols"], BASE_HEIGHT / 20, BASE_HEIGHT / 80),
  stashTab(
    "ancient",
    ["Abyss", "SoulCores", "Runes", "Idols"],
    BASE_HEIGHT / 20,
    BASE_HEIGHT / 80,
  ),
];

/** Which tab is open and where, from `find_stash_tab`. */
export interface StashView {
  /** Index in `stashTabs`. */
  tab: number;
  x: number;
  y: number;
  height: number;
  in_folder: boolean;
}

/** A slot's square in overlay pixels. */
export const slotRect = (slot: Slot, box: number, view: StashView) => {
  // Multiply first: 49 / 1440 * 1440 is 48.99….
  const px = (v: number) => Math.floor((v * view.height) / BASE_HEIGHT);
  return {
    x: view.x + px(slot.x),
    y: view.y + px(slot.y + (view.in_folder ? FOLDER : 0)),
    size: px(box),
  };
};

/** Towns and hideouts have a stash; "" is before the area is known. */
export const mayHaveStash = (areaCode: string) =>
  areaCode === "" || /_town|hideout/i.test(areaCode);

export type Price = Record<Currency, number> & {
  /** The currency it is mostly traded in (poe.ninja). */
  main?: Currency;
};
export type Prices = Record<string, Price>;

/** poe.ninja's lists by `listKey`, and when they were loaded. */
export type PriceLists = Record<string, { at: number; prices: Prices }>;
export const listKey = (league: string, type: string) => `${league} ${type}`;

/** Exile UI fetches prices again after an hour. */
export const MAX_AGE = 60 * 60 * 1000;

/** The lists that are missing or too old. Old ones are shown meanwhile. */
export const staleTypes = (
  lists: PriceLists,
  league: string,
  types: string[],
  now: number,
) => types.filter((t) => now - (lists[listKey(league, t)]?.at ?? 0) >= MAX_AGE);

/** An item's price from the first of the tab's lists that has it. */
export const priceIn = (
  lists: PriceLists,
  league: string,
  types: string[],
  id: string,
) => {
  for (const type of types) {
    const price = lists[listKey(league, type)]?.prices[id];
    if (price) return price;
  }
  return undefined;
};

const BY_VALUE: Currency[] = ["divine", "chaos", "exalted"];

/**
 * The amount and currency to show. Auto starts with the currency the item is
 * mostly traded in and goes to a smaller one while the amount is below 1. It
 * never prices a currency in itself.
 */
export const pickPrice = (
  id: string,
  price: Price | undefined,
  unit: PriceUnit,
): { text: string; currency: Currency } | undefined => {
  if (!price) return undefined;
  let currency: Currency;
  if (unit === "auto") {
    const from = BY_VALUE.indexOf(price.main ?? "exalted");
    const smaller = BY_VALUE.slice(from).filter((c) => c !== id);
    const choices = smaller.length
      ? smaller
      : BY_VALUE.filter((c) => c !== id).slice(-1);
    currency =
      choices.find((c) => price[c] >= 1) ?? choices[choices.length - 1]!;
  } else currency = unit;
  const text = formatPrice(price[currency]);
  return text ? { text, currency } : undefined;
};

interface Overview {
  core: { primary: string; rates: Record<string, number> };
  lines: {
    id: string;
    primaryValue: number | null;
    maxVolumeCurrency?: string;
  }[];
}

/** poe.ninja's overview: values in one currency, and rates to the others. */
export const parsePrices = (data: unknown): Prices => {
  const { core, lines } = data as Overview;
  if (!core?.rates || !lines?.length)
    throw new Error("poe.ninja has no prices for this league");
  const rate = (c: Currency) => (core.primary === c ? 1 : (core.rates[c] ?? 0));
  return Object.fromEntries(
    lines.map(({ id, primaryValue, maxVolumeCurrency }) => [
      id,
      {
        exalted: (primaryValue ?? 0) * rate("exalted"),
        chaos: (primaryValue ?? 0) * rate("chaos"),
        divine: (primaryValue ?? 0) * rate("divine"),
        main: BY_VALUE.find((c) => c === maxVolumeCurrency),
      },
    ]),
  );
};

export const parseLeagues = (data: unknown): string[] =>
  (data as { economyLeagues?: { name: string }[] }).economyLeagues?.map(
    (l) => l.name,
  ) ?? [];

/** Exile UI's rounding. Nothing for a price that rounds to 0.00. */
export const formatPrice = (price: number | undefined) => {
  const text = (price ?? 0).toFixed(
    (price ?? 0) > 1000 ? 0 : (price ?? 0) > 10 ? 1 : 2,
  );
  return Number(text) > 0 ? text : undefined;
};
