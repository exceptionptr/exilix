import { createEffect, For, Show } from "solid-js";
import { createShortcut } from "@/lib/Shortcut";
import { tracker } from "../Zone/utils/Tracker";
import {
  closeMenu,
  menuAt,
  pickSearch,
  searchStrings,
  toggleMenu,
} from "./SearchStringsState";

/**
 * Exile UI's universal search-strings: the hotkey opens a menu at the
 * mouse; clicking an entry fills the game's search box (stash, vendor) with
 * its text. A click anywhere else closes the menu.
 */
export function SearchStrings() {
  createShortcut("searchStrings", "Control+Shift+S", false, toggleMenu);

  createEffect(
    () => tracker.zone,
    () => closeMenu(),
  );

  return (
    <Show when={menuAt()}>
      {(at) => (
        <>
          <div class="fixed inset-0 z-40" onClick={closeMenu} />
          <div
            id="search-strings"
            class="ex-panel ex-window fixed z-50 flex flex-col py-1"
            style={{ left: `${at().x}px`, top: `${at().y}px` }}
          >
            <For each={searchStrings()}>
              {(entry) => (
                <button
                  type="button"
                  class="px-3 py-0.5 text-left hover:text-ex-gold"
                  onClick={() => pickSearch(entry)}
                >
                  {entry.name}
                </button>
              )}
            </For>
          </div>
        </>
      )}
    </Show>
  );
}
