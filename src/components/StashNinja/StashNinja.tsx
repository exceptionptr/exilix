import { For, onSettled, Show } from "solid-js";
import { createShortcut } from "@/lib/Shortcut";
import chaos from "@/assets/exile-ui/currency/chaos2.png";
import divine from "@/assets/exile-ui/currency/divine2.png";
import exalted from "@/assets/exile-ui/currency/exalted2.png";
import {
  slotRect,
  stashTabs,
  type Currency,
  type Slot,
  type StashTab,
  type StashView,
} from "./stash";
import {
  openView,
  priceOf,
  stashMessage,
  stashOn,
  stopStash,
  tabViews,
  toggleStash,
} from "./StashNinjaState";

/** Exile UI's currency icons (img/GUI/currency, MIT). */
const ICONS: Record<Currency, string> = { exalted, chaos, divine };

/**
 * Exile UI's stash-ninja: poe.ninja's price at the bottom of each slot, with
 * the icon of its currency. The hotkey switches it on and off; while it is
 * on, the prices follow the stash tab that is open. The tags of all tabs are
 * laid out from the start, so changing tabs only shows and hides them.
 */
export function StashNinja() {
  createShortcut("stashNinja", "Control+Shift+D", false, toggleStash);

  onSettled(() => stopStash);

  return (
    <>
      <Show when={stashOn()}>
        <For each={stashTabs}>{(tab, i) => <Tags tab={tab} index={i()} />}</For>
      </Show>
      <Show when={stashMessage()}>
        <div class="ex-panel ex-window pointer-events-none fixed top-[8vh] left-1/2 z-30 -translate-x-1/2 px-3 py-1">
          {stashMessage()}
        </div>
      </Show>
    </>
  );
}

function Tags(props: { tab: StashTab; index: number }) {
  // Until the tab is seen: a game that fills the overlay's monitor.
  const view = (): StashView =>
    tabViews()[props.index] ?? {
      tab: props.index,
      x: 0,
      y: 0,
      height: window.innerHeight,
      in_folder: false,
    };
  const rect = (slot: Slot) => slotRect(slot, props.tab.box, view());
  const price = (slot: Slot) => priceOf(props.tab.types, slot.id);
  return (
    <div
      class={[
        "pointer-events-none",
        { invisible: openView()?.tab !== props.index },
      ]}
    >
      <For each={props.tab.slots}>
        {(slot) => (
          <Show when={price(slot)}>
            {(p) => (
              <div
                class="stash-price"
                style={{
                  left: `${rect(slot).x}px`,
                  top: `${rect(slot).y + rect(slot).size}px`,
                  width: `${rect(slot).size}px`,
                }}
              >
                <img src={ICONS[p().currency]} alt={p().currency} />
                {p().text}
              </div>
            )}
          </Show>
        )}
      </For>
    </div>
  );
}
