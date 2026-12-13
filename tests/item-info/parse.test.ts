import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseAdvancedItem, rollOf } from "@/components/ItemInfo/parse";

const fixture = (name: string) =>
  readFileSync(join(import.meta.dir, "../fixtures/items", name), "utf8");

test("advanced ring: header, item level, groups", () => {
  const item = parseAdvancedItem(fixture("advanced-ring.txt"))!;
  expect(item.itemClass).toBe("Rings");
  expect(item.rarity).toBe("Rare");
  expect(item.name).toBe("Storm Loop");
  expect(item.base).toBe("Sapphire Ring");
  expect(item.itemLevel).toBe(75);
  expect(item.groups.map((g) => [g.kind, g.name, g.tier])).toEqual([
    ["implicit", undefined, "#"],
    ["prefix", "Hale", 4],
    ["suffix", "of the Squall", 3],
    ["suffix", "of the Fox", "#"],
  ]);
  expect(item.groups[2]!.tags).toEqual([
    "Elemental",
    "Lightning",
    "Resistance",
  ]);
});

test("mod lines keep their ranges and lose (implicit)", () => {
  const item = parseAdvancedItem(fixture("advanced-ring.txt"))!;
  expect(item.groups[0]!.lines).toEqual([
    { text: "+24(20-30)% to Cold Resistance", roll: [20, 24, 30] },
  ]);
  expect(item.groups[1]!.lines[0]).toEqual({
    text: "+62(55-69) to maximum Life",
    roll: [55, 62, 69],
  });
});

test("rolls: summed like Exile UI, null without a range", () => {
  expect(rollOf("Adds 5(3-6) to 10(9-12) Physical Damage")).toEqual([
    12, 15, 18,
  ]);
  expect(rollOf("+12 to Strength")).toBeNull();
  expect(rollOf("10(8-12)% increased Attack Speed (fractured)")).toEqual([
    8, 10, 12,
  ]);
});

test("plain copies are not advanced items", () => {
  expect(parseAdvancedItem("Rarity: Rare\nfoo")).toBeUndefined();
});
