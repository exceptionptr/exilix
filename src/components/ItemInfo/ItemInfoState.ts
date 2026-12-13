import { invoke } from "@tauri-apps/api/core";
import { error, info } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import { parseAdvancedItem, type ItemInfo } from "./parse";

/** Item-info sends a copy keypress, so it is off until the user enables it. */
export const [showItemInfo, setShowItemInfo, hydrateItemInfo] =
  createPersistedSignal("showItemInfo", false, false);

export const [itemInfo, setItemInfo] = createSignal<ItemInfo>();
let shownCopy: string | undefined;

export const hideItemInfo = () => {
  shownCopy = undefined;
  setItemInfo(undefined);
};

/**
 * One keypress: one advanced copy (Ctrl+Alt+C), then show the item. Pressing
 * it again on the same item hides the tooltip (Exile UI's "toggle" mode).
 */
export const scanItemInfo = async () => {
  try {
    const copy = await invoke<string>("os_copy", { advanced: true });
    if (copy === shownCopy) {
      hideItemInfo();
      return;
    }
    const item = parseAdvancedItem(copy);
    if (!item) {
      info("item-info: clipboard is not an item");
      hideItemInfo();
      return;
    }
    shownCopy = copy;
    setItemInfo(() => item);
  } catch (e) {
    error(`item-info: ${e}`);
  }
};
