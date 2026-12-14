import { invoke } from "@tauri-apps/api/core";
import { error, info } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import { refreshPrices } from "@/lib/PoeNinja";
import { priceTypes } from "./itemPrice";
import { parseAdvancedItem, type ItemInfo } from "./parse";

/** Item-info sends a copy keypress, so it is off until the user enables it. */
export const [showItemInfo, setShowItemInfo, hydrateItemInfo] =
  createPersistedSignal("showItemInfo", false, false);

/** Whether the shown item's prices are being loaded. */
export const [pricesBusy, setPricesBusy] = createSignal(false);

export type Point = { x: number; y: number };

export const [itemInfo, setItemInfo] = createSignal<ItemInfo>();
/** The advanced copy behind `itemInfo` (map-info parses it again). */
export const [itemCopy, setItemCopy] = createSignal("");
/** Mouse position when the item was copied, in overlay pixels. */
export const [itemAnchor, setItemAnchor] = createSignal<Point>();

/** Moving the mouse this far from the item closes the tooltip. */
export const CLOSE_DISTANCE = 40;
const POLL_MS = 100;
let poll: ReturnType<typeof setInterval> | undefined;

const pointer = async (): Promise<Point | undefined> => {
  try {
    const [x, y] = await invoke<[number, number]>("pointer_position");
    return { x, y };
  } catch {
    return undefined;
  }
};

export const hideItemInfo = () => {
  if (poll) clearInterval(poll);
  poll = undefined;
  setItemInfo(undefined);
  setItemAnchor(undefined);
};

export const movedAway = (from: Point, to: Point) =>
  Math.hypot(to.x - from.x, to.y - from.y) > CLOSE_DISTANCE;

/** Closes the tooltip once the mouse leaves the item, like Exile UI. */
const watchPointer = (from: Point) => {
  if (poll) clearInterval(poll);
  poll = setInterval(async () => {
    const now = await pointer();
    if (now && movedAway(from, now)) hideItemInfo();
  }, POLL_MS);
};

/**
 * One keypress: one advanced copy (Ctrl+Alt+C), then show the item at the
 * mouse. While a tooltip is open, the key only closes it and sends nothing.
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
      return;
    }
    const at = await pointer();
    setItemAnchor(at);
    setItemCopy(copy);
    setItemInfo(() => item);
    if (at) watchPointer(at);
    setPricesBusy(true);
    void refreshPrices(priceTypes(item)).finally(() => setPricesBusy(false));
  } catch (e) {
    error(`item-info: ${e}`);
  }
};
