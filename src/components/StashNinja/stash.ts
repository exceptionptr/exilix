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
export const CURRENCIES: Currency[] = ["exalted", "chaos", "divine"];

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

export type Prices = Record<string, Record<Currency, number>>;

interface Overview {
  core: { primary: string; rates: Record<string, number> };
  lines: { id: string; primaryValue: number | null }[];
}

/** poe.ninja's overview: values in one currency, and rates to the others. */
export const parsePrices = (data: unknown): Prices => {
  const { core, lines } = data as Overview;
  if (!core?.rates || !lines?.length)
    throw new Error("poe.ninja has no prices for this league");
  const rate = (c: Currency) => (core.primary === c ? 1 : (core.rates[c] ?? 0));
  return Object.fromEntries(
    lines.map(({ id, primaryValue }) => [
      id,
      {
        exalted: (primaryValue ?? 0) * rate("exalted"),
        chaos: (primaryValue ?? 0) * rate("chaos"),
        divine: (primaryValue ?? 0) * rate("divine"),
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
