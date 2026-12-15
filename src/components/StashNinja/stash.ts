import exileTabs from "@/assets/exile-ui/stash-tabs-2.json";
import { exileJson } from "@/lib/ExileData";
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
 * fragments (2026-12-14): raven's reflection replaced the raven-touched
 * shard, two triskelion slots are new, and the large slots have their size.
 * idols (2026-12-14): three new idols end the second row.
 */
const tabsJson = exileJson("stash-tabs-2.json", exileTabs, (d) => {
  if (typeof d !== "object" || d === null) throw new Error("not tabs");
  return { ...(d as typeof exileTabs), ...fixedTabs };
});

/** Exile UI's `[stash-ninja] tabs 2.json`: x, y, name, poe.ninja id. A slot of
 * another size than the tab's others has its width and height at the end. */
type TabRow = [number, number, string, string, number?, number?];

export interface Slot {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StashTab {
  /** poe.ninja's lists that hold the tab's items. */
  types: string[];
  slots: Slot[];
}

/** Exile UI's coordinates and slot sizes are for a game window this high. */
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
  return rows.map(([left, top, name, id, width = box, height = box]) => {
    x = left || x + box + gap;
    y = top || y;
    return { id, name, x, y, width, height };
  });
};

const stashTab = (
  key: keyof typeof tabsJson,
  types: string[],
  box: number,
  gap: number,
): StashTab => ({
  types,
  slots: layoutSlots(tabsJson[key] as unknown as TabRow[], box, gap),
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
  stashTab(
    "fragments",
    ["Fragments", "Breach"],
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
  /** Slots covered by a tooltip: their tags are hidden. */
  covered: number[];
}

/** A slot's rectangle in overlay pixels. */
export const slotRect = (slot: Slot, view: StashView) => {
  // Multiply first: 49 / 1440 * 1440 is 48.99….
  const px = (v: number) => Math.floor((v * view.height) / BASE_HEIGHT);
  return {
    x: view.x + px(slot.x),
    y: view.y + px(slot.y + (view.in_folder ? FOLDER : 0)),
    width: px(slot.width),
    height: px(slot.height),
  };
};

/** Towns and hideouts have a stash; "" is before the area is known. */
export const mayHaveStash = (areaCode: string) =>
  areaCode === "" || /_town|hideout/i.test(areaCode);
