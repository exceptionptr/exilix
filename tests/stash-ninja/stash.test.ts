import { describe, expect, test } from "bun:test";
import {
  mayHaveStash,
  slotRect,
  stashTabs,
} from "@/components/StashNinja/stash";
import {
  formatPrice,
  MAX_AGE,
  parseLeagues,
  parsePrices,
  pickPrice,
  priceIn,
  staleTypes,
} from "@/lib/Prices";
import { fixture } from "../helpers";

const overview = JSON.parse(fixture("stash/ninja-currency.json"));
const prices = parsePrices(overview);
const currencyTab = stashTabs.find((t) => t.types[0] === "Currency")!;
const essenceTab = stashTabs.find((t) => t.types[0] === "Essences")!;
const runeTab = stashTabs.find((t) => t.types[0] === "Runes")!;
const slot = (id: string) => currencyTab.slots.find((s) => s.id === id)!;

describe("prices", () => {
  test("every slot of the currency tab has a price", () => {
    expect(currencyTab.slots.length).toBe(33);
    expect(currencyTab.slots.filter((s) => !prices[s.id])).toEqual([]);
  });

  test("every slot of the essence tab has a price", () => {
    const essences = parsePrices(
      JSON.parse(fixture("stash/ninja-essences.json")),
    );
    expect(essenceTab.slots.length).toBe(82);
    expect(essenceTab.slots.filter((s) => !essences[s.id])).toEqual([]);
  });

  test("every rune has a price, but the two poe.ninja does not list", () => {
    const runes = parsePrices(JSON.parse(fixture("stash/ninja-runes.json")));
    expect(runeTab.slots.length).toBe(67);
    expect(runeTab.slots.filter((s) => !runes[s.id]).map((s) => s.id)).toEqual([
      "lesser-charging-rune",
      "charging-rune",
    ]);
  });

  test("every Kalguuran rune has a price, but the one not listed", () => {
    const runes = parsePrices(JSON.parse(fixture("stash/ninja-runes.json")));
    const slots = stashTabs.filter((t) => t.types[0] === "Runes")[1]!.slots;
    expect(slots.length).toBe(61);
    expect(slots.filter((s) => !runes[s.id]).map((s) => s.id)).toEqual([
      "warding-rune-of-desperation",
    ]);
  });

  test("every soul core has a price", () => {
    const cores = parsePrices(
      JSON.parse(fixture("stash/ninja-soulcores.json")),
    );
    const { slots } = stashTabs.find((t) => t.types[0] === "SoulCores")!;
    expect(slots.length).toBe(47);
    expect(slots.filter((s) => !cores[s.id])).toEqual([]);
  });

  test("every idol has a price, but the two not listed", () => {
    const idols = parsePrices(JSON.parse(fixture("stash/ninja-idols.json")));
    const { slots } = stashTabs.find((t) => t.types[0] === "Idols")!;
    expect(slots.length).toBe(31);
    expect(slots.filter((s) => !idols[s.id]).map((s) => s.id)).toEqual([
      "fox-idol",
      "idol-of-eramir",
    ]);
  });

  test("every ancient augment has a price in one of the tab's lists", () => {
    const tab = stashTabs.find((t) => t.types.length > 1)!;
    const prices = Object.assign(
      {},
      ...tab.types.map((type) =>
        parsePrices(
          JSON.parse(fixture(`stash/ninja-${type.toLowerCase()}.json`)),
        ),
      ),
    );
    expect(tab.slots.length).toBe(17);
    expect(tab.slots.filter((s) => !prices[s.id])).toEqual([]);
  });

  test("every fragment has a price in one of the tab's lists", () => {
    const tab = stashTabs.find((t) => t.types[0] === "Fragments")!;
    const prices = {
      ...parsePrices(JSON.parse(fixture("stash/ninja-fragments.json"))),
      ...parsePrices(JSON.parse(fixture("stash/ninja-breach.json"))),
    };
    expect(tab.slots.length).toBe(20);
    expect(tab.slots.filter((s) => !prices[s.id])).toEqual([]);
    const king = tab.slots.find((s) => s.id === "head-of-the-king")!;
    expect([king.width, king.height]).toEqual([142, 72]);
  });

  test("converts from the primary currency", () => {
    const { rates } = overview.core;
    expect(overview.core.primary).toBe("divine");
    expect(prices["divine"]).toEqual({
      main: "chaos",
      name: "Divine Orb",
      divine: 1,
      exalted: rates.exalted,
      chaos: rates.chaos,
    });
    expect(prices["exalted"]!.exalted).toBeCloseTo(1, 1);
  });

  test("a league without prices is an error", () => {
    expect(() => parsePrices({ ...overview, lines: [] })).toThrow();
  });

  test("lists the leagues, the newest first", () => {
    const names = parseLeagues(
      JSON.parse(fixture("stash/ninja-index-state.json")),
    );
    expect(names[0]).toBe("Conquerors of Wraeclast");
    expect(names).toContain("Standard");
  });

  test("auto uses the currency an item is mostly traded in", () => {
    const auto = (id: string) => pickPrice(id, prices[id], "auto");
    expect(prices["mirror"]!.main).toBe("divine");
    expect(auto("mirror")?.currency).toBe("divine");
    expect(auto("scrap")).toEqual({ text: "2.05", currency: "exalted" });
    // Mostly traded in divine, but worth less than one.
    expect(prices["annul"]!.main).toBe("divine");
    expect(auto("annul")).toEqual({ text: "3.48", currency: "chaos" });
  });

  test("auto never prices a currency in itself", () => {
    for (const id of ["divine", "chaos", "exalted"])
      expect(pickPrice(id, prices[id], "auto")!.currency as string).not.toBe(
        id,
      );
  });

  test("rounds like Exile UI and leaves out 0.00", () => {
    expect(formatPrice(1234.5)).toBe("1235");
    expect(formatPrice(151.04)).toBe("151.0");
    expect(formatPrice(1.234)).toBe("1.23");
    expect(formatPrice(0.004)).toBeUndefined();
    expect(formatPrice(undefined)).toBeUndefined();
  });
});

test("looks for a stash in towns and hideouts only", () => {
  for (const code of ["G1_town", "HideoutFelled", ""])
    expect(mayHaveStash(code)).toBe(true);
  for (const code of ["G1_2", "Abyss_Hub"])
    expect(mayHaveStash(code)).toBe(false);
});

describe("saved prices", () => {
  const now = 10 * MAX_AGE;
  const lists = {
    "Standard Runes": { at: now - MAX_AGE, prices },
    "Standard Idols": { at: now - 1, prices: {} },
  };

  test("only missing and hour-old lists are loaded again", () => {
    const types = ["Runes", "Idols", "Abyss"];
    expect(staleTypes(lists, "Standard", types, now)).toEqual([
      "Runes",
      "Abyss",
    ]);
    expect(staleTypes(lists, "Hardcore", types, now)).toEqual(types);
  });

  test("an old price is shown, but never another league's", () => {
    const types = ["Idols", "Runes"];
    expect(priceIn(lists, "Standard", types, "divine")?.divine).toBe(1);
    expect(priceIn(lists, "Hardcore", types, "divine")).toBeUndefined();
  });
});

describe("slots", () => {
  const view = {
    tab: 0,
    x: 0,
    y: 0,
    height: 1440,
    in_folder: false,
    covered: [],
  };

  // Positions measured in tests/fixtures/stash/currency-1440.pgm.gz.
  test("are where the game draws them", () => {
    expect(slotRect(slot("transmute"), view)).toEqual({
      x: 49,
      y: 204,
      width: 72,
      height: 72,
    });
    expect(slotRect(slot("wisdom"), view)).toEqual({
      x: 769,
      y: 618,
      width: 72,
      height: 72,
    });
    expect(slotRect(slot("perfect-chaos-orb"), view).x).toBe(211);
  });

  // Compared with poe.ninja's icons, tests/fixtures/stash/runes1-….pgm.gz.
  test("the rune page without the vision runes", () => {
    const at = (x: number, y: number) =>
      runeTab.slots.find((s) => s.x === x && s.y === y)?.id;
    expect(runeTab.slots.some((s) => s.id.includes("vision"))).toBe(false);
    expect(at(607, 448)).toBe("lesser-stone-rune");
    expect(at(49, 448)).toBe("lesser-rebirth-rune");
    expect(at(49, 538)).toBe("lesser-robust-rune");
    expect(at(188, 628)).toBe("lesser-ward-rune");
    expect(at(629, 628)).toBe("greater-charging-rune");
  });

  test("move with the window, its height and a folder", () => {
    const moved = {
      tab: 0,
      x: 100,
      y: 50,
      height: 1080,
      in_folder: true,
      covered: [],
    };
    expect(slotRect(slot("transmute"), moved)).toEqual({
      x: 100 + 36,
      y: 50 + 188,
      width: 54,
      height: 54,
    });
  });
});
