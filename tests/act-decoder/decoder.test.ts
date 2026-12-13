// Uses the real file names of Exile UI's PoE2 layouts (src/assets/exile-ui/zones-2).
import {
  DEFAULT_LAYOUT_KEYS,
  DEFAULT_RESET_KEYS,
  decoderKeys,
} from "@/components/ActDecoder/digitKeys";
import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import {
  EMPTY_SELECTION,
  canRotate,
  excludeLayout,
  flip,
  rotate,
  selectLayout,
  transformOf,
  visibleLayouts,
  zoneLayouts,
} from "@/components/ActDecoder/decoder";

const files = readdirSync(
  join(import.meta.dir, "../../src/assets/exile-ui/zones-2"),
).map((f) => f.replace(/\.jpg$/, ""));

const ogham = zoneLayouts(files, "G1_13_1");

test("an area's layouts, case-insensitive", () => {
  expect(ogham.slice(0, 4)).toEqual(["1", "1_1", "2", "2_1"]);
  expect(zoneLayouts(files, "nowhere")).toEqual([]);
});

test("top level: the layouts, then notes", () => {
  expect(visibleLayouts(ogham, EMPTY_SELECTION)).toEqual(["1", "2", "x"]);
});

test("clicking a layout with sub-layouts opens them", () => {
  const sel = selectLayout(ogham, EMPTY_SELECTION, "2");
  expect(sel.subzone).toBe("2");
  expect(visibleLayouts(ogham, sel)).toEqual(["2_1", "2_2", "2_3"]);
});

test("clicking a layout without sub-layouts keeps only it", () => {
  const at2 = selectLayout(ogham, EMPTY_SELECTION, "2");
  const sel = selectLayout(ogham, at2, "2_1");
  expect(sel.subzone).toBe("2_1");
  const leaf = selectLayout(ogham, sel, "2_1_2");
  expect(visibleLayouts(ogham, leaf)).toEqual(["2_1_2"]);
});

test("right click rules a layout out; ruling all out starts over", () => {
  const at = selectLayout(
    ogham,
    selectLayout(ogham, EMPTY_SELECTION, "2"),
    "2_1",
  );
  const one = excludeLayout(ogham, at, "2_1_1");
  expect(visibleLayouts(ogham, one)).toEqual(["2_1_2", "2_1_3"]);
  const all = excludeLayout(ogham, excludeLayout(ogham, one, "2_1_2"), "2_1_3");
  expect(visibleLayouts(ogham, all)).toEqual(["2_1_1", "2_1_2", "2_1_3"]);
});

test("rotate and flip like Exile UI", () => {
  expect(rotate([], true)).toEqual([90]);
  expect(rotate([270], true)).toEqual([0]);
  expect(rotate(["h"], false)).toEqual(["h", -90]);
  expect(flip(["h"], true)).toEqual([]);
  expect(transformOf([90, "h"])).toBe("scaleX(-1) rotate(90deg)");
  expect(canRotate("G1_2", "1")).toBe(false);
  expect(canRotate("g1_13_1", "1")).toBe(true);
});

test("decoder keys: the hotkey's modifiers, 3-9 and 0 pick, minus resets", () => {
  const keys = decoderKeys(
    "Control+Tab",
    DEFAULT_LAYOUT_KEYS,
    DEFAULT_RESET_KEYS,
  );
  expect(keys.layouts.map((k) => k.label)).toEqual([
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "0",
  ]);
  expect(keys.layouts[0]!.shortcut).toBe("Control+3");
  expect(keys.reset).toEqual(["Control+-"]);
  expect(decoderKeys("Control+Shift+Tab", "3", "0").layouts[0]!.shortcut).toBe(
    "Control+Shift+3",
  );
  // A hotkey without modifiers keeps the bare keys (flasks) for the game.
  expect(decoderKeys("F3", "3", "0").reset).toEqual(["Control+0"]);
});

test("decoder keys: typed lists, no repeats, reset keys win, no '+'", () => {
  const keys = decoderKeys("Control+Tab", "3, 4 4  0 = a+b", "0 -");
  expect(keys.layouts.map((k) => k.label)).toEqual(["3", "4", "="]);
});
