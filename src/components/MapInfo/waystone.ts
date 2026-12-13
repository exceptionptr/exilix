// Exile UI's PoE2 map-info panel logic, ported from modules/map-info.ahk
// (Mapinfo_Lineparse, Mapinfo_Parse2, Mapinfo_GUI) and DB_Load("mapinfo")
// in modules/_functions.ahk (Exile UI, MIT). Data: map-info 2.txt.

export interface MapModDef {
  type: string;
  /** Short panel text; "%" or ": +" take the rolled value. */
  text: string;
  id: string;
}

export interface MapInfoDb {
  /** Panel groups in order: player, monsters, bosses, area. */
  types: string[];
  /** Mod text without numbers ("increased Pack size"), hybrids "a|b". */
  mods: Record<string, MapModDef>;
}

/** Reads `map-info 2.txt`: [mod types], then one [mod text] per mod. */
export const parseMapInfoDb = (file: string): MapInfoDb => {
  const db: MapInfoDb = { types: [], mods: {} };
  let section = "";
  for (const raw of file.replaceAll("\t", "").split(/\r?\n/)) {
    if (raw.startsWith("[")) {
      section = raw
        .slice(1, raw.indexOf("]"))
        .replaceAll("# ", "")
        .replaceAll("#", "");
      continue;
    }
    if (!raw || raw.startsWith(";")) continue;
    const line = raw.includes(";##") ? raw.slice(0, raw.indexOf(";##")) : raw;
    const eq = line.indexOf("=");
    const key = eq < 0 ? "" : line.slice(0, eq);
    const val = eq < 0 ? "" : line.slice(eq + 1);
    if (section === "mod types") {
      if (line) db.types.push(line);
    } else if (key === "type" || key === "text" || key === "ID") {
      const mod = (db.mods[section] ??= { type: "", text: "", id: "" });
      if (key === "ID") mod.id = val;
      else mod[key] = val;
    }
  }
  return db;
};

/** Iteminfo_ModRangeRemove: "29(20-30)%" becomes "29%". */
export const removeRanges = (line: string) =>
  line.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, "");

/** Mapinfo_Lineparse: the words of a mod line, and its numbers run together. */
export const lineParse = (line: string) => {
  let text = "";
  let value = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    const alpha = /[a-z ]/i.test(c);
    if (
      alpha ||
      c === "," ||
      c === "'" ||
      (c === "-" && /[a-z ]/i.test(line[i + 1] ?? ""))
    )
      text += c;
    else if (/[\d.]/.test(c)) value += c;
  }
  return { text: text.replaceAll("  ", " ").trim(), value };
};

export interface MapMod {
  key: string;
  def: MapModDef;
  /** Panel text with the value filled in. */
  text: string;
}

export interface Waystone {
  /** Mods on the waystone (enchants do not count), as Exile UI counts. */
  mods: number;
  quantity: string;
  rarity: string;
  packSize: string;
  monsterRarity: string;
  monsterEffect: string;
  waystones: string;
  revives: string;
  found: MapMod[];
  /** Mods not in map-info 2.txt. */
  unknown: number;
}

const header = (line: string, label: string) => {
  if (!line.includes(label)) return undefined;
  let v = line.slice(line.indexOf(label) + label.length).trim();
  if (v.includes(" (")) v = v.slice(0, v.indexOf(" ("));
  return v.replace(/^\+/, "").replace(/%$/, "");
};

const escape = (s: string) => s.replace(/[.*+?^${}()[\]\\]/g, "\\$&");

const fill = (def: MapModDef, value: string) => {
  let t: string;
  if (def.text.endsWith(":")) t = `${def.text} ${value}`;
  else if (def.text.includes(": +") || def.text.includes(": -"))
    t = def.text.replace(": -", `: -${value}`).replace(": +", `: +${value}`);
  else if (def.text.includes("%")) t = def.text.replace("%", `${value}%`);
  else t = def.text;
  return t.replaceAll("(n)", "\n");
};

/** Mapinfo_Parse2: a waystone's advanced copy (Ctrl+Alt+C). */
export const parseWaystone = (copy: string, db: MapInfoDb): Waystone => {
  const map: Waystone = {
    mods: 0,
    quantity: "0",
    rarity: "0",
    packSize: "0",
    monsterRarity: "0",
    monsterEffect: "0",
    waystones: "0",
    revives: "0",
    found: [],
    unknown: 0,
  };
  const lines = copy.replaceAll("\r", "").split("\n");
  const ilvl = lines.findIndex((l) => l.startsWith("Item Level:"));
  for (const line of lines.slice(0, ilvl < 0 ? lines.length : ilvl)) {
    map.revives = header(line, "Revives Available:") ?? map.revives;
    map.monsterEffect =
      header(line, "Monster Effectiveness:") ?? map.monsterEffect;
    map.monsterRarity = header(line, "Monster Rarity:") ?? map.monsterRarity;
    map.waystones = header(line, "Waystone Drop Chance:") ?? map.waystones;
    map.quantity = header(line, "Item Quantity:") ?? map.quantity;
    map.rarity = header(line, "Item Rarity:") ?? map.rarity;
    map.packSize = header(line, "Pack Size:") ?? map.packSize;
  }
  if (ilvl < 0) return map;

  // Blocks after the item level: enchants (no header), then { … } mods.
  const sections = lines
    .slice(ilvl + 1)
    .join("\n")
    .split(/\n--------\n?/)
    .filter((s) => s.trim());
  const blocks: { enchant: boolean; lines: string[] }[] = [];
  for (const section of sections) {
    const rows = section.split("\n").filter((l) => l.trim());
    if (rows.some((r) => r.startsWith("{"))) {
      for (const r of rows) {
        if (r.startsWith("{")) blocks.push({ enchant: false, lines: [] });
        else blocks[blocks.length - 1]?.lines.push(r);
      }
      break;
    }
    if (rows.every((r) => r.includes("(enchant)")))
      for (const r of rows)
        blocks.push({ enchant: true, lines: [r.replace(" (enchant)", "")] });
  }

  const values: Record<string, string[]> = {};
  for (const block of blocks) {
    const modLines: string[] = [];
    for (const l of block.lines) {
      if (l.startsWith("(")) break; // reminder text
      modLines.push(l.trim());
    }
    const texts: string[] = [];
    for (const l of modLines) {
      const { text, value } = lineParse(removeRanges(l));
      (values[text] ??= []).push(value);
      texts.push(text);
    }
    const group = texts.join("\n");
    let match = false;
    for (const [key, def] of Object.entries(db.mods)) {
      if (key === "unknown mod") continue;
      const pattern = new RegExp(
        `(^|\\n)${key.split("|").map(escape).join(".*")}`,
        "i",
      );
      if (!pattern.test(group)) continue;
      if (!block.enchant && !match) map.mods += 1;
      match = true;
      const sum = (t: string) =>
        String((values[t] ?? []).reduce((a, v) => a + (Number(v) || 0), 0));
      let value = key.includes("|")
        ? key.split("|").map(sum).join("/")
        : sum(key);
      // freeze/ignite/shock hybrid is always X/X/X %: show X%
      if (Number(def.id) === 44 && value.includes("/"))
        value = value.slice(0, value.indexOf("/"));
      map.found = map.found.filter((m) => m.key !== key);
      map.found.push({ key, def, text: fill(def, value) });
    }
    if (!match) {
      map.unknown += 1;
      map.mods += 1;
    }
  }
  if (map.unknown) {
    const def = db.mods["unknown mod"];
    if (def)
      map.found.push({
        key: "unknown mod",
        def,
        text: fill(def, String(map.unknown)),
      });
  }
  return map;
};

// --- Ranking and the panel ----------------------------------------------------

/** Rank 0 white, then green, orange, red, fuchsia (Exile UI's defaults). */
export const RANK_COLORS = [
  "#ffffff",
  "#00ff00",
  "#ff8000",
  "#ff0000",
  "#ff00ff",
] as const;

export interface ModSetting {
  rank: number;
  show: boolean;
}

/** Exile UI: every mod starts at rank 0 and shown; "unknown mods" at 3. */
export const modSetting = (
  settings: Record<string, ModSetting>,
  id: string,
): ModSetting => settings[id] ?? { rank: id === "000" ? 3 : 0, show: true };

export interface PanelGroup {
  type: string;
  mods: { text: string; id: string; rank: number; hidden: boolean }[];
}

/**
 * Mods by type in the db's order; within a type, highest rank first, then
 * the hidden ones (struck through), as Mapinfo_GUI draws them.
 */
export const panelGroups = (
  map: Waystone,
  db: MapInfoDb,
  settings: Record<string, ModSetting>,
): PanelGroup[] =>
  db.types
    .map((type) => {
      const mods = map.found
        .filter((m) => m.def.type === type)
        .map((m) => {
          const s = modSetting(settings, m.def.id);
          return { text: m.text, id: m.def.id, rank: s.rank, hidden: !s.show };
        });
      const order = (hidden: boolean) =>
        mods.filter((m) => m.hidden === hidden).sort((a, b) => b.rank - a.rank);
      return { type, mods: [...order(false), ...order(true)] };
    })
    .filter((g) => g.mods.length > 0);

/** The bar under the panel: one segment per mod, coloured by rank. */
export const spectrum = (groups: PanelGroup[]) =>
  groups
    .flatMap((g) => g.mods)
    .sort((a, b) => Number(a.hidden) - Number(b.hidden) || b.rank - a.rank)
    .map((m) => ({
      color: RANK_COLORS[m.rank] ?? "#ffffff",
      hidden: m.hidden,
    }));

/** Revives: 0 fuchsia, 1 red, 2 orange, 3+ green. */
export const revivesColor = (revives: string) => {
  const n = Number(revives) || 0;
  return RANK_COLORS[n < 4 ? 4 - n : 1];
};
