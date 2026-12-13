// Exile UI's act-decoder selection logic, ported from Actdecoder_ZoneLayouts
// and Actdecoder_ImageSelect (modules/act-decoder.ahk, Exile UI, MIT).
//
// Layout images are named "<area id> <layout>": "1", "2" are the possible
// layouts of the zone; "1_1", "1_2" the sub-layouts of "1" (and so on);
// "x", "x_x" are notes shown next to the layouts of that depth.

export interface ZoneSelection {
  /** The layout whose sub-layouts are shown. */
  subzone?: string;
  /** Layouts the player ruled out. */
  exclude: string[];
}

export const EMPTY_SELECTION: ZoneSelection = { exclude: [] };

/** The layout names of an area, sorted (Exile UI reads them in file order). */
export const zoneLayouts = (files: string[], areaId: string) => {
  const prefix = `${areaId.toLowerCase()} `;
  return files
    .filter((f) => f.toLowerCase().startsWith(prefix))
    .map((f) => f.slice(prefix.length))
    .sort();
};

const depth = (name: string) => name.split("_").length - 1;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const isNote = (name: string) => name.startsWith("x");

export const hasChildren = (layouts: string[], name: string) =>
  layouts.includes(`${name}_1`);

/** The layouts shown for the current selection, in order. */
export const visibleLayouts = (
  layouts: string[],
  sel: ZoneSelection,
): string[] => {
  const pick = (exclude: string[]) => {
    const pattern = sel.subzone
      ? new RegExp(
          `^(${escape(sel.subzone)}|x(_x){${depth(sel.subzone)}})_[^_]$`,
        )
      : /^(\d|x)$/;
    const shown: string[] = [];
    let layoutsShown = 0;
    for (const name of layouts) {
      if (!pattern.test(name) || exclude.includes(name)) continue;
      // Notes only go with at least one layout.
      if (isNote(name) && layoutsShown === 0) continue;
      if (!isNote(name)) layoutsShown += 1;
      shown.push(name);
    }
    return shown;
  };
  const shown = pick(sel.exclude);
  // Everything ruled out: start over, as Exile UI does.
  return shown.some((n) => !isNote(n)) ? shown : pick([]);
};

/**
 * Left click on a layout: show its sub-layouts if it has any, otherwise
 * keep only this one.
 */
export const selectLayout = (
  layouts: string[],
  sel: ZoneSelection,
  name: string,
): ZoneSelection => {
  if (isNote(name)) return sel;
  if (hasChildren(layouts, name))
    return { subzone: name, exclude: sel.exclude };
  const shown = visibleLayouts(layouts, sel).filter((n) => !isNote(n));
  if (shown.length <= 1) return sel;
  return {
    ...sel,
    exclude: [...sel.exclude, ...shown.filter((n) => n !== name)],
  };
};

/** Right click on a layout without sub-layouts: rule it out. */
export const excludeLayout = (
  layouts: string[],
  sel: ZoneSelection,
  name: string,
): ZoneSelection =>
  isNote(name) || hasChildren(layouts, name)
    ? sel
    : { ...sel, exclude: [...sel.exclude, name] };

// --- Rotate and flip ---------------------------------------------------------

/** Exile UI's list of operations on an image: angles and "h"/"v" flips. */
export type ImageOp = number | "h" | "v";

/** Areas whose layouts are never rotated (Exile UI's rota_block). */
const ROTATION_BLOCKED = new Set([
  "g1_2",
  "g1_4",
  "g1_7",
  "g1_8 1",
  "g1_11",
  "g1_12",
  "g1_14",
  "g1_15",
  "g2_2",
  "g2_4_3 1",
  "g2_4_3 2",
  "g2_4_3 3",
  "g2_4_3 4",
  "g2_6",
  "g3_11",
  "g3_16",
]);

export const canRotate = (areaId: string, name: string) => {
  const area = areaId.toLowerCase();
  return (
    !isNote(name) &&
    !ROTATION_BLOCKED.has(area) &&
    !ROTATION_BLOCKED.has(`${area} ${name}`)
  );
};

/** Left click turns 90° right, right click 90° left; a full turn is 0. */
export const rotate = (ops: ImageOp[], clockwise: boolean): ImageOp[] => {
  const step = clockwise ? 90 : -90;
  const last = ops[ops.length - 1];
  if (typeof last === "number") {
    const angle = last + step;
    return [...ops.slice(0, -1), Math.abs(angle) >= 360 ? 0 : angle];
  }
  return [...ops, step];
};

/** Left click flips horizontally, right click vertically; again undoes. */
export const flip = (ops: ImageOp[], horizontal: boolean): ImageOp[] => {
  const f = horizontal ? "h" : "v";
  return ops[ops.length - 1] === f ? ops.slice(0, -1) : [...ops, f];
};

/** CSS transform for the operations, applied in order (square images). */
export const transformOf = (ops: ImageOp[]) =>
  ops
    .map((op) =>
      typeof op === "number"
        ? `rotate(${op}deg)`
        : op === "h"
          ? "scaleX(-1)"
          : "scaleY(-1)",
    )
    .reverse()
    .join(" ");
