// poe.ninja prices: parsing, and which price to show. No state, no network.

export type Currency = "exalted" | "chaos" | "divine";
/** "auto": the currency the item is mostly traded in, see `pickPrice`. */
export type PriceUnit = Currency | "auto";
export const PRICE_UNITS: PriceUnit[] = ["auto", "exalted", "chaos", "divine"];

export type Price = Record<Currency, number> & {
  /** The currency it is mostly traded in (poe.ninja). */
  main?: Currency;
  /** The item's name, to find what was copied from the game. */
  name?: string;
  /** Uniques: how many are listed for sale. */
  listings?: number;
};
export type Prices = Record<string, Price>;

/** poe.ninja's lists by `listKey`, and when they were loaded. */
export type PriceLists = Record<string, { at: number; prices: Prices }>;
export const listKey = (league: string, type: string) => `${league} ${type}`;

/** Exile UI fetches prices again after an hour. */
export const MAX_AGE = 60 * 60 * 1000;

/** The lists that are missing or too old. Old ones are shown meanwhile. */
export const staleTypes = (
  lists: PriceLists,
  league: string,
  types: string[],
  now: number,
) => types.filter((t) => now - (lists[listKey(league, t)]?.at ?? 0) >= MAX_AGE);

/** An item's price from the first of the tab's lists that has it. */
export const priceIn = (
  lists: PriceLists,
  league: string,
  types: string[],
  id: string,
) => {
  for (const type of types) {
    const price = lists[listKey(league, type)]?.prices[id];
    if (price) return price;
  }
  return undefined;
};

/** Uniques come in several bases with their own price. */
export const uniqueId = (name: string, base: string) => `${name}|${base}`;

/** Finds a stackable item by the name the game gives it. */
export const findByName = (
  lists: PriceLists,
  league: string,
  types: string[],
  name: string,
): { id: string; price: Price } | undefined => {
  const wanted = name.toLowerCase();
  for (const type of types) {
    const prices = lists[listKey(league, type)]?.prices ?? {};
    for (const [id, price] of Object.entries(prices))
      if (price.name?.toLowerCase() === wanted) return { id, price };
  }
  return undefined;
};

/** The price of a stack. */
export const timesPrice = (price: Price, count: number): Price => ({
  ...price,
  exalted: price.exalted * count,
  chaos: price.chaos * count,
  divine: price.divine * count,
});

const BY_VALUE: Currency[] = ["divine", "chaos", "exalted"];

/**
 * The amount and currency to show. Auto starts with the currency the item is
 * mostly traded in and goes to a smaller one while the amount is below 1. It
 * never prices a currency in itself.
 */
export const pickPrice = (
  id: string,
  price: Price | undefined,
  unit: PriceUnit,
): { text: string; currency: Currency } | undefined => {
  if (!price) return undefined;
  let currency: Currency;
  if (unit === "auto") {
    const from = BY_VALUE.indexOf(price.main ?? "exalted");
    const smaller = BY_VALUE.slice(from).filter((c) => c !== id);
    const choices = smaller.length
      ? smaller
      : BY_VALUE.filter((c) => c !== id).slice(-1);
    currency =
      choices.find((c) => price[c] >= 1) ?? choices[choices.length - 1]!;
  } else currency = unit;
  const text = formatPrice(price[currency]);
  return text ? { text, currency } : undefined;
};

interface Core {
  primary: string;
  rates: Record<string, number>;
}

const inAll = (core: Core, value: number | null): Record<Currency, number> => {
  const rate = (c: Currency) => (core.primary === c ? 1 : (core.rates[c] ?? 0));
  return {
    exalted: (value ?? 0) * rate("exalted"),
    chaos: (value ?? 0) * rate("chaos"),
    divine: (value ?? 0) * rate("divine"),
  };
};

const checked = <T extends { core?: Core; lines?: unknown[] }>(
  data: unknown,
) => {
  const overview = data as T;
  if (!overview.core?.rates || !overview.lines?.length)
    throw new Error("poe.ninja has no prices for this league");
  return overview as Required<T>;
};

/** poe.ninja's overview: values in one currency, and rates to the others. */
export const parsePrices = (data: unknown): Prices => {
  const { core, lines, items } = checked<{
    core?: Core;
    lines?: {
      id: string;
      primaryValue: number | null;
      maxVolumeCurrency?: string;
    }[];
    items?: { id: string; name: string }[];
  }>(data);
  const names = new Map(items?.map((i) => [i.id, i.name]));
  return Object.fromEntries(
    lines.map(({ id, primaryValue, maxVolumeCurrency }) => [
      id,
      {
        ...inAll(core, primaryValue),
        main: BY_VALUE.find((c) => c === maxVolumeCurrency),
        name: names.get(id),
      },
    ]),
  );
};

/** poe.ninja's unique items, by `uniqueId`. */
export const parseUniques = (data: unknown): Prices => {
  const { core, lines } = checked<{
    core?: Core;
    lines?: {
      name: string;
      baseType: string;
      primaryValue: number | null;
      listingCount?: number;
    }[];
  }>(data);
  return Object.fromEntries(
    lines.map((l) => [
      uniqueId(l.name, l.baseType),
      {
        ...inAll(core, l.primaryValue),
        // Not known for uniques: the largest currency that gives 1 or more.
        main: "divine" as const,
        name: l.name,
        listings: l.listingCount,
      },
    ]),
  );
};

export const parseLeagues = (data: unknown): string[] =>
  (data as { economyLeagues?: { name: string }[] }).economyLeagues?.map(
    (l) => l.name,
  ) ?? [];

/** Exile UI's rounding. Nothing for a price that rounds to 0.00. */
export const formatPrice = (price: number | undefined) => {
  const text = (price ?? 0).toFixed(
    (price ?? 0) > 1000 ? 0 : (price ?? 0) > 10 ? 1 : 2,
  );
  return Number(text) > 0 ? text : undefined;
};
