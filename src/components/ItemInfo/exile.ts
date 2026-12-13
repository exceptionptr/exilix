// Exile UI's PoE2 item-info extras, ported from modules/item-checker.ahk
// (Exile UI, MIT): the base row (Iteminfo_GUI with item bases 2.json), the
// mod icons (Iteminfo_ModCheck) and the unique summary (drop tier and the
// average roll).

/** One base in `item bases 2.json`: relative stats in percent, and tags. */
export interface BaseEntry {
  AR?: number;
  EV?: number;
  ES?: number;
  HY?: number;
  BL?: number;
  phys?: number;
  crit?: number;
  speed?: number;
  dps?: number;
  tags: string[];
}

export type Bases = Record<string, Record<string, BaseEntry>>;

/**
 * The base entry for an item: by item class ("Body Armours" is "body
 * armours"), then the longest base name contained in the item's base line,
 * so magic items ("Shortbow of the Fox") are found too.
 */
export const findBase = (bases: Bases, itemClass: string, base: string) => {
  const list = bases[itemClass.toLowerCase()];
  if (!list) return undefined;
  const text = base.toLowerCase();
  if (list[text]) return list[text];
  let best: string | undefined;
  for (const name of Object.keys(list))
    if (text.includes(name) && (!best || name.length > best.length))
      best = name;
  return best ? list[best] : undefined;
};

export type BaseKind = "attack" | "defense" | undefined;

export const baseKind = (entry: BaseEntry | undefined): BaseKind =>
  !entry
    ? undefined
    : entry.phys !== undefined || entry.dps !== undefined
      ? "attack"
      : entry.AR || entry.EV || entry.ES
        ? "defense"
        : undefined;

export interface BaseCell {
  /** Icon in `item-info/` (Exile UI's label). */
  icon: string;
  percent: number;
}

/** The base row: how the base compares with the best in its class. */
export const baseCells = (entry: BaseEntry | undefined): BaseCell[] => {
  const kind = baseKind(entry);
  if (!entry || !kind) return [];
  if (kind === "attack")
    return (["phys", "crit", "speed", "dps"] as const).flatMap((k) =>
      entry[k] === undefined
        ? []
        : [{ icon: k === "dps" ? "damage" : k, percent: entry[k] }],
    );
  const present = (["AR", "EV", "ES", "HY"] as const).filter(
    (k) => entry[k] !== undefined,
  );
  const hybrid =
    entry.AR && entry.EV
      ? "armor_evasion"
      : entry.AR && entry.ES
        ? "armor_energy"
        : "evasion_energy";
  const icon = { AR: "armor", EV: "evasion", ES: "energy", HY: hybrid };
  return present.map((k) => ({ icon: icon[k], percent: entry[k] ?? 0 }));
};

const RESISTS = ["fire", "lightning", "cold", "chaos"];
const STATS = ["strength", "dexterity", "intelligence"];

/** Iteminfo_ModCheck: the icon for a mod's text, if any. */
export const modIcon = (
  modText: string,
  kind: BaseKind,
): string | undefined => {
  const s = modText.toLowerCase();
  const has = (x: string) => s.includes(x);

  if (kind === "attack") {
    for (const r of RESISTS)
      if (has("adds ") && has(r) && has("damage") && !has("spells"))
        return `${r}_attack`;
    if (
      (has("adds ") && has("physical") && has("damage") && !has("spells")) ||
      has("increased physical damage")
    )
      return "phys";
  }

  if (has("minion")) return "minion";
  if (has("totem")) return "totems";
  if (has("accuracy rating")) return "accuracy";
  if (has("increased") && has("damage")) {
    for (const r of RESISTS) if (has(r)) return `${r}_damage`;
    if (has("spell")) return "spell_damage";
    if (has("global physical")) return "phys";
  } else if (has("adds") && has("damage") && has("to spells")) {
    for (const r of RESISTS) if (has(r)) return `${r}_spell`;
    if (has("physical")) return "phys_spell";
  } else if (has("adds") && has("damage to attacks")) {
    for (const r of RESISTS) if (has(r)) return `${r}_attack`;
    if (has("physical")) return "phys";
  } else if (has("critical")) return "crit";
  else if (has("attack speed")) return "speed";
  else if (has("all elemental resistances") && !has("penetrate"))
    return "allres";
  else if (has("all attributes") || has("increased attributes"))
    return "allstats";
  else if (has("to maximum life") || has("increased maximum life"))
    return "life";

  for (const x of [...RESISTS, ...STATS]) {
    if (!has(x)) continue;
    const resist = RESISTS.includes(x);
    if (
      !has(" and ") &&
      ((resist && has("resistance") && !has(" enem") && !has("penetrate")) ||
        STATS.includes(x))
    )
      return x;
    if (STATS.includes(x) && has(" and ")) return "allstats";
  }

  if (has("armour and evasion")) return "armor_evasion";
  if (has("armour and energy")) return "armor_energy";
  if (has("evasion and energy")) return "evasion_energy";
  if (has("+") && has("to armour") && has("to evasion rating"))
    return "armor_evasion";
  if (has("+") && has("to armour") && has("to maximum energy shield"))
    return "armor_energy";
  if (has("+") && has("to evasion rating") && has("to maximum energy shield"))
    return "evasion_energy";
  if (
    (has("increased ") && has("armour")) ||
    (has("+") && has(" to ") && has("armour"))
  )
    return "armor";
  if (
    (has("increased ") && has("evasion")) ||
    (has("+") && has(" to ") && has("evasion"))
  )
    return "evasion";
  if (
    (has("+") && has("to maximum energy shield")) ||
    (has("increased energy shield") && !has("recharge")) ||
    has("increased maximum energy shield")
  )
    return "energy";
  if ((has("+") && has("to ward")) || has("increased ward")) return "ward";
  if (has(" block") && !has("block recovery")) return "block";
  if (has("to maximum mana") || has("increased maximum mana")) return "mana";
  if (
    (has("regenerate") && has("mana per second")) ||
    has("increased mana regeneration rate")
  )
    return "mana_regen";
  if (has("flask")) return "flasks";
  if (
    (has("regenerate") && has("life per second")) ||
    has("increased life regeneration rate")
  )
    return "life_regen";
  if (has("to level of ") && has(" gem")) return "gem_level";
  return undefined;
};

/** Exile UI's words for drop tiers that are not "T1"-"T5". */
const DROP_WORDS: Record<string, string> = {
  league: "league",
  boss: "boss",
  limited: "limited",
  uber: "uber",
  recipe: "recipe",
  pinnacle: "pinnacle",
  vaal: "vaal",
  retired: "retired",
  global: "global",
};

/** "t3 unique", "boss unique" or "unknown unique" (Exile UI's label). */
export const dropTier = (drops: Record<string, string>, name: string) => {
  const key = name.replace(/^foulborn /i, "");
  const found =
    drops[key] ??
    Object.entries(drops).find(
      ([k]) => k.toLowerCase() === key.toLowerCase(),
    )?.[1];
  if (!found) return "unknown";
  return found.length > 2 ? (DROP_WORDS[found.toLowerCase()] ?? found) : found;
};

/** Tier colour index for the drop tier cell; -1 means white (T0). */
export const dropTierColorIndex = (tier: string) =>
  tier.includes("0") ? -1 : tier.length === 2 ? Number(tier[1]) : 0;

/** Average roll over all rolled unique mod lines: sum of rolled / range. */
export const averageRoll = (rolls: [number, number][]) => {
  let val = 0;
  let max = 0;
  for (const [v, m] of rolls) {
    val += v;
    max += m;
  }
  return max ? Math.round((val / max) * 100) : 0;
};
