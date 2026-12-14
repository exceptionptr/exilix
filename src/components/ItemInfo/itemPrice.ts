import { STACKABLE_TYPES, UNIQUE_TYPES } from "@/lib/PoeNinja";
import {
  findByName,
  pickPrice,
  priceIn,
  timesPrice,
  uniqueId,
  type PriceLists,
  type PriceUnit,
} from "@/lib/Prices";
import type { ItemInfo } from "./parse";

/**
 * poe.ninja's lists that may have the item. None for rares and magic items,
 * whose price depends on their mods, and for a unique without its name.
 */
export const priceTypes = (item: ItemInfo): string[] => {
  if (item.rarity === "Unique") return item.unidentified ? [] : UNIQUE_TYPES;
  return ["Currency", "Gem"].includes(item.rarity) ? STACKABLE_TYPES : [];
};

/** The price of one and, for a stack, of all. */
export const itemPrice = (
  item: ItemInfo,
  lists: PriceLists,
  league: string,
  unit: PriceUnit,
) => {
  const types = priceTypes(item);
  const id = uniqueId(item.name, item.base);
  const price =
    item.rarity === "Unique" ? priceIn(lists, league, types, id) : undefined;
  const found = price
    ? { id, price }
    : findByName(lists, league, types, item.name);
  // A unique with this name but another base has another price.
  if (!found || (item.rarity === "Unique" && !price)) return undefined;
  return {
    each: pickPrice(found.id, found.price, unit),
    stack:
      item.stack > 1
        ? pickPrice(found.id, timesPrice(found.price, item.stack), unit)
        : undefined,
    listings: found.price.listings,
  };
};
