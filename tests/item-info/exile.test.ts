// Data: Exile UI's item bases 2.json and item drop-tiers 2.json
// (src/assets/exile-ui). Items: real copies in tests/fixtures/items.
import { expect, test } from "bun:test";
import basesJson from "@/assets/exile-ui/item-bases-2.json";
import dropsJson from "@/assets/exile-ui/item-drop-tiers-2.json";
import {
  averageRoll,
  baseCells,
  baseKind,
  dropTier,
  dropTierColorIndex,
  findBase,
  modIcon,
  type Bases,
} from "@/components/ItemInfo/exile";
import { parseAdvancedItem } from "@/components/ItemInfo/parse";
import { fixture } from "../helpers";

const bases = basesJson as unknown as Bases;

test("defence base row: 'Expert Visored Helm' is the visored helm base", () => {
  const item = parseAdvancedItem(fixture("items/helmet-new.txt"))!;
  const entry = findBase(bases, item.itemClass, item.base);
  expect(baseKind(entry)).toBe("defense");
  expect(baseCells(entry)).toEqual([
    { icon: "armor", percent: 14 },
    { icon: "evasion", percent: 13 },
    { icon: "armor_evasion", percent: 25 },
  ]);
});

test("attack base row: two-hand mace", () => {
  const item = parseAdvancedItem(fixture("items/two-hand-mace.txt"))!;
  const entry = findBase(bases, item.itemClass, item.base);
  expect(baseKind(entry)).toBe("attack");
  expect(baseCells(entry).map((c) => c.icon)).toEqual([
    "phys",
    "crit",
    "speed",
    "damage",
  ]);
});

test("rings have no base row; magic names find their base", () => {
  const item = parseAdvancedItem(fixture("items/advanced-ring.txt"))!;
  expect(baseCells(findBase(bases, item.itemClass, item.base))).toEqual([]);
  expect(findBase(bases, "Rings", "Sapphire Ring of the Fox")).toBe(
    findBase(bases, "Rings", "Sapphire Ring"),
  );
});

test("mod icons follow Iteminfo_ModCheck", () => {
  expect(modIcon("+62(55-69) to maximum Life", undefined)).toBe("life");
  expect(modIcon("+30(26-30)% to Lightning Resistance", undefined)).toBe(
    "lightning",
  );
  expect(modIcon("+12(9-15) to Strength and Dexterity", undefined)).toBe(
    "allstats",
  );
  expect(modIcon("Adds 20 to 40 Fire Damage", "attack")).toBe("fire_attack");
  expect(modIcon("120% increased Physical Damage", "attack")).toBe("phys");
  expect(modIcon("+11% to all Elemental Resistances", undefined)).toBe(
    "allres",
  );
  expect(modIcon("37% increased Evasion and Energy Shield", "defense")).toBe(
    "evasion_energy",
  );
  expect(modIcon("5% increased Light Radius", undefined)).toBeUndefined();
});

test("unique drop tier and its colour", () => {
  const drops = dropsJson as Record<string, string>;
  expect(dropTier(drops, "Alkem Eira")).toBe("T3");
  expect(dropTier(drops, "Ab Aeterno")).toBe("boss");
  expect(dropTier(drops, "Not A Unique")).toBe("unknown");
  expect(dropTierColorIndex("T3")).toBe(3);
  expect(dropTierColorIndex("boss")).toBe(0);
});

test("average roll is summed over the lines", () => {
  expect(
    averageRoll([
      [5, 80],
      [16, 20],
    ]),
  ).toBe(21);
  expect(averageRoll([])).toBe(0);
});
