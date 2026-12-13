import { invoke } from "@tauri-apps/api/core";
import { error, info } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import { parseAdvancedItem, type ItemInfo } from "./parse";

/** Item-info sends a copy keypress, so it is off until the user enables it. */
export const [showItemInfo, setShowItemInfo, hydrateItemInfo] =
  createPersistedSignal("showItemInfo", false, false);

export const [itemInfo, setItemInfo] = createSignal<ItemInfo>();

export const hideItemInfo = () => {
  setItemInfo(undefined);
};

/**
 * One keypress: one advanced copy (Ctrl+Alt+C), then show the item. While a
 * tooltip is open, the key only closes it and sends nothing to the game.
 */
export const scanItemInfo = async () => {
  if (itemInfo()) {
    hideItemInfo();
    return;
  }
  try {
    const copy = await invoke<string>("os_copy", { advanced: true });
    const item = parseAdvancedItem(copy);
    if (!item) {
      info("item-info: clipboard is not an item");
      hideItemInfo();
      return;
    }
    setItemInfo(() => item);
  } catch (e) {
    error(`item-info: ${e}`);
  }
};
