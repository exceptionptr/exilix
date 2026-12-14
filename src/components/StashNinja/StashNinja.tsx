import { createEffect, For, onSettled, Show } from "solid-js";
import { createShortcut } from "@/lib/Shortcut";
import { tracker } from "../Zone/utils/Tracker";
import { formatPrice, slotRect, stashTabs, type Slot } from "./stash";
import {
  closeStash,
  stashCurrency,
  stashMessage,
  stashPrices,
  toggleStash,
} from "./StashNinjaState";

/**
 * Exile UI's stash-ninja for the currency, essence and augment tabs: the hotkey looks
 * which one is open and puts poe.ninja's price at the bottom of each slot. The
 * key again, or a new zone, hides the prices.
 */
export function StashNinja() {
  createShortcut("stashNinja", "Control+Shift+D", false, toggleStash);

  createEffect(
    () => tracker.zone,
    () => closeStash(),
  );
  onSettled(() => closeStash);

  return (
    <>
      <Show when={stashPrices()}>
        {(open) => {
          const tab = () => stashTabs[open().view.tab]!;
          const price = (slot: Slot) =>
            formatPrice(open().prices[slot.id]?.[stashCurrency()]);
          const rect = (slot: Slot) => slotRect(slot, tab().box, open().view);
          return (
            <div id="stash-ninja" class="pointer-events-none">
              <For each={tab().slots}>
                {(slot) => (
                  <Show when={price(slot)}>
                    <div
                      class="stash-price"
                      style={{
                        left: `${rect(slot).x}px`,
                        top: `${rect(slot).y + rect(slot).size}px`,
                        width: `${rect(slot).size}px`,
                      }}
                    >
                      {price(slot)}
                    </div>
                  </Show>
                )}
              </For>
            </div>
          );
        }}
      </Show>
      <Show when={stashMessage()}>
        <div class="ex-panel ex-window pointer-events-none fixed top-[8vh] left-1/2 z-30 -translate-x-1/2 px-3 py-1">
          {stashMessage()}
        </div>
      </Show>
    </>
  );
}
