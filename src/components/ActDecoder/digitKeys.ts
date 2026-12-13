import { register, unregister } from "@tauri-apps/plugin-global-shortcut";
import { error } from "@tauri-apps/plugin-log";
import { showOverlay } from "@/lib/ShowOverlay";

/**
 * The number keys of the act-decoder: the hotkey's modifiers with the
 * main-row digits (not the numpad); 1-9 pick a layout, 0 resets the zone. With no modifier, Control
 * is used, so the bare digits (flasks) stay with the game.
 */
export const digitShortcuts = (decoderKey: string) => {
  const parts = decoderKey.split("+");
  const mods = parts.slice(0, -1).join("+") || "Control";
  return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${mods}+Digit${n}`);
};

let active: string[] = [];

/**
 * Registers the number keys while the act-decoder is shown, and only then,
 * so they never take keys from the game otherwise. `press(n)` gets the
 * digit (0-9).
 */
export const setDigitKeys = async (
  keys: string[],
  press: (n: number) => void,
) => {
  const old = active;
  active = keys;
  for (const key of old) {
    if (!keys.includes(key)) await unregister(key).catch(() => {});
  }
  for (const [i, key] of keys.entries()) {
    if (old.includes(key)) continue;
    // After a page reload the app may still hold the old page's keys.
    await unregister(key).catch(() => {});
    await register(key, (e) => {
      if (e.state === "Pressed" && showOverlay()) press(i);
    }).catch((e) => error(`act-decoder: ${key}: ${e}`));
  }
};
