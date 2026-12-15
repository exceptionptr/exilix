import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { error } from "@tauri-apps/plugin-log";
import { showOverlay } from "@/lib/ShowOverlay";

/**
 * Default keys (owner, 2026-12-13): 3 to 9 and 0 pick a layout, minus
 * resets the zone. 1 and 2 are the game's default flask keys. That is 8
 * layout keys, the most layouts the PoE2 data shows at once (g1_5).
 */
export const DEFAULT_LAYOUT_KEYS = "3 4 5 6 7 8 9 0";
export const DEFAULT_RESET_KEYS = "-";

/** Keys typed in settings: split on spaces or commas; "+" is not a key. */
export const parseKeys = (text: string) =>
  text
    .split(/[\s,]+/)
    .map((k) => k.trim())
    .filter((k) => k && !k.includes("+"));

export interface DecoderKeys {
  /** Per layout number: the key shown on the tile and its shortcut. */
  layouts: { label: string; shortcut: string }[];
  reset: string[];
}

/**
 * The act-decoder's number keys: the hotkey's modifiers with each key.
 * With no modifier, Control is used, so the bare keys stay with the game.
 * A layout key that is also a reset key is dropped, and so are repeats.
 */
export const decoderKeys = (
  decoderKey: string,
  layoutKeys: string,
  resetKeys: string,
): DecoderKeys => {
  const parts = decoderKey.split("+");
  const mods = parts.slice(0, -1).join("+") || "Control";
  const seen = new Set<string>();
  const unique = (k: string) => {
    const id = k.toUpperCase();
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  };
  const reset = parseKeys(resetKeys).filter(unique);
  const layouts = parseKeys(layoutKeys)
    .filter(unique)
    .map((label) => ({ label, shortcut: `${mods}+${label}` }));
  return { layouts, reset: reset.map((k) => `${mods}+${k}`) };
};

let active = new Map<string, () => void>();
let listening = false;

/**
 * Grabs these keys while the act-decoder is shown, and only then, so they
 * never take keys from the game otherwise (src-tauri/src/keygrab.rs; the
 * global-shortcut plugin could freeze when keys changed often).
 */
export const setDecoderKeys = async (keys: Map<string, () => void>) => {
  active = keys;
  if (!listening) {
    listening = true;
    await listen<{ group: string; key: string }>("grabbed-key", (e) => {
      if (e.payload.group === "act-decoder" && showOverlay()) {
        active.get(e.payload.key)?.();
      }
    });
  }
  const bad = await invoke<string[]>("grab_keys", {
    group: "act-decoder",
    keys: [...keys.keys()],
  }).catch((e) => {
    error(`act-decoder keys: ${String(e)}`);
    return [];
  });
  if (bad.length) error(`act-decoder: cannot use ${bad.join(", ")}`);
};
