import { expect, test } from "bun:test";
import { itemPrice, priceTypes } from "@/components/ItemInfo/itemPrice";
import { parseAdvancedItem } from "@/components/ItemInfo/parse";
import {
  findByName,
  parsePrices,
  parseUniques,
  timesPrice,
  uniqueId,
} from "@/lib/Prices";
import { fixture } from "../helpers";

const json = (name: string) => JSON.parse(fixture(`stash/${name}.json`));
const uniques = parseUniques(json("ninja-uniqueaccessories"));
const lists = {
  "Standard Currency": { at: 0, prices: parsePrices(json("ninja-currency")) },
  "Standard UniqueAccessories": { at: 0, prices: uniques },
};

test("a rare has no list price", () => {
  const ring = parseAdvancedItem(fixture("items/advanced-ring.txt"))!;
  expect(priceTypes(ring)).toEqual([]);
  expect(itemPrice(ring, lists, "Standard", "auto")).toBeUndefined();
});

test("finds a stackable item by its name in the game", () => {
  const found = findByName(lists, "Standard", ["Currency"], "Orb of Alchemy")!;
  expect(found.id).toBe("alch");
  expect(timesPrice(found.price, 10).exalted).toBeCloseTo(
    found.price.exalted * 10,
  );
  expect(
    findByName(lists, "Standard", ["Currency"], "Sapphire Ring"),
  ).toBeUndefined();
});

test("uniques are told apart by their base", () => {
  const { lines } = json("ninja-uniqueaccessories") as {
    lines: { name: string; baseType: string; listingCount: number }[];
  };
  expect(Object.keys(uniques).length).toBe(lines.length);
  const { name, baseType, listingCount } = lines[0]!;
  expect(uniques[uniqueId(name, baseType)]!.listings).toBe(listingCount);
});
