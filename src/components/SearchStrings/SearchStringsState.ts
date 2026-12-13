import { invoke } from "@tauri-apps/api/core";
import { error, info } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import { captureClicks } from "@/lib/Passthrough";

/** Sends keys to the game (fills its search box), so off by default (E3). */
export const [showSearchStrings, setShowSearchStrings, hydrateSearchStrings] =
  createPersistedSignal("showSearchStrings", false, false);

export interface SearchString {
  name: string;
  text: string;
}

/** Exile UI's "universal search-strings": a name and the search text. */
export const [searchStrings, setSearchStrings, hydrateSearchStringList] =
  // Not "searchStrings": that key holds the hotkey (Shortcut.ts).
  createPersistedSignal<SearchString[]>("searchStringList", [], []);

export type Point = { x: number; y: number };
export const [menuAt, setMenuAt] = createSignal<Point>();

export const closeMenu = () => {
  setMenuAt(undefined);
  captureClicks(false);
};

/** The hotkey: open the menu at the mouse, or close it. Sends nothing. */
export const toggleMenu = async () => {
  if (menuAt()) {
    closeMenu();
    return;
  }
  if (searchStrings().length === 0) {
    info("search-strings: the list is empty (settings > search-strings)");
    return;
  }
  try {
    const [x, y] = await invoke<[number, number]>("pointer_position");
    setMenuAt({ x, y });
    captureClicks(true);
  } catch (e) {
    error(`search-strings: ${e}`);
  }
};

/** A click on an entry: one search, filled into the game's search box. */
export const pickSearch = async (entry: SearchString) => {
  closeMenu();
  try {
    await invoke("fill_search", { text: entry.text });
  } catch (e) {
    error(`search-strings: ${e}`);
  }
};
