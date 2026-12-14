// Parses the game's advanced item description (Ctrl+Alt+C) the way Exile UI's
// PoE2 item-info does (modules/item-checker.ahk: Iteminfo, Iteminfo_Mods2,
// Iteminfo_ModRollCheck). Tiers and roll ranges come from the copy itself,
// as in Exile UI's default "roll range" mode.

export type AffixKind = "prefix" | "suffix" | "implicit" | "unique" | "other";

/** "u" unique, "c" crafted, "#" no tier in the copy, else the tier number. */
export type Tier = number | "u" | "c" | "#";

export interface ModLine {
  /** The line as shown, without "(implicit)", "(fractured)" and the like. */
  text: string;
  /** Summed [min, current, max] of the line's rolls, or null if fixed. */
  roll: [number, number, number] | null;
}

export interface ModGroup {
  kind: AffixKind;
  /** Affix name, e.g. "Hale". */
  name?: string;
  tier: Tier;
  fractured: boolean;
  desecrated: boolean;
  /** Tags after the em dash, e.g. ["Elemental", "Lightning"]. */
  tags: string[];
  lines: ModLine[];
}

export interface ItemInfo {
  itemClass: string;
  rarity: string;
  name: string;
  base: string;
  itemLevel?: number;
  quality: number;
  /** Items in the stack, 1 for what does not stack. */
  stack: number;
  corrupted: boolean;
  mirrored: boolean;
  unidentified: boolean;
  /** Implicit groups first, then explicit ones in the copy's order. */
  groups: ModGroup[];
}

const SUFFIXES = [
  "implicit",
  "fractured",
  "crafted",
  "desecrated",
  "mutated",
  "rune",
  "enchant",
  "augmented",
];

const cleanLine = (line: string) => {
  let text = line;
  for (const s of SUFFIXES) text = text.replaceAll(` (${s})`, "");
  return text.replaceAll(" — Unscalable Value", "").trim();
};

/**
 * Port of `Iteminfo_ModRollCheck`: collects every "value(min-max)" or plain
 * number in the line and sums them. Returns null for lines without ranges.
 */
export const rollOf = (line: string): [number, number, number] | null => {
  const text = cleanLine(line);
  if (!text.includes("(")) return null;
  let min = 0;
  let cur = 0;
  let max = 0;
  const re =
    /([+-]?\d+(?:\.\d+)?)(?:\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\))?/g;
  for (const m of text.replace(/non-/g, "").matchAll(re)) {
    const value = Number(m[1]);
    cur += value;
    min += m[2] !== undefined ? Number(m[2]) : value;
    max += m[3] !== undefined ? Number(m[3]) : value;
  }
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return [round(min), round(cur), round(max)];
};

const HEADER =
  /^\{ (?:(Fractured|Desecrated|Crafted|Master Crafted|Corrupted) )?(Implicit|Prefix|Suffix|Unique)? ?Modifier(?: "([^"]+)")?(?: \(Tier: (\d+)\))?(?: — (.+?))? \}$/;

const parseHeader = (line: string, unique: boolean): ModGroup => {
  const m = HEADER.exec(line);
  const special = m?.[1];
  const kindWord = m?.[2]?.toLowerCase();
  const kind: AffixKind =
    kindWord === "prefix" ||
    kindWord === "suffix" ||
    kindWord === "implicit" ||
    kindWord === "unique"
      ? kindWord
      : "other";
  const crafted = special === "Crafted" || special === "Master Crafted";
  const tier: Tier = unique ? "u" : m?.[4] ? Number(m[4]) : crafted ? "c" : "#";
  return {
    kind,
    name: m?.[3],
    tier,
    fractured: special === "Fractured",
    desecrated: special === "Desecrated",
    tags: m?.[5] ? m[5].split(", ").map((t) => t.trim()) : [],
    lines: [],
  };
};

export const parseAdvancedItem = (copy: string): ItemInfo | undefined => {
  const lines = copy.replace(/\r/g, "").split("\n");
  if (!lines[0]?.startsWith("Item Class: ")) return undefined;

  const itemClass = lines[0].slice("Item Class: ".length).trim();
  const rarity = (lines[1] ?? "").replace("Rarity: ", "").trim();
  const firstSeparator = lines.indexOf("--------");
  const head = lines.slice(2, firstSeparator < 0 ? undefined : firstSeparator);
  const name = (head[0] ?? "").trim();
  const base = (head[1] ?? head[0] ?? "").trim();
  const unique = rarity === "Unique";

  const itemLevelLine = lines.find((l) => l.startsWith("Item Level: "));
  const stackLine = lines.find((l) => l.startsWith("Stack Size: "));
  const qualityLine = lines.find((l) => l.startsWith("Quality: "));

  const groups: ModGroup[] = [];
  let current: ModGroup | undefined;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("{")) {
      current = parseHeader(line, unique);
      groups.push(current);
      continue;
    }
    if (!current) continue;
    if (line === "--------" || line === "") {
      current = undefined;
      continue;
    }
    // Reminder text, e.g. "(Life Leech ...)", is not a mod line.
    if (line.startsWith("(")) continue;
    current.lines.push({ text: cleanLine(line), roll: rollOf(line) });
  }

  return {
    itemClass,
    rarity,
    name,
    base,
    itemLevel: itemLevelLine
      ? Number(itemLevelLine.slice("Item Level: ".length))
      : undefined,
    quality: qualityLine ? Number(/\+(\d+)%/.exec(qualityLine)?.[1] ?? 0) : 0,
    stack: stackLine
      ? Number(/[\d.,]+/.exec(stackLine)?.[0].replace(/\D/g, "") ?? 1)
      : 1,
    corrupted: lines.includes("Corrupted"),
    mirrored: lines.includes("Mirrored"),
    unidentified: lines.includes("Unidentified"),
    groups: groups.filter((g) => g.lines.length > 0),
  };
};
