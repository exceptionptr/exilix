import { describe, expect, test } from "bun:test";
import {
  formatPrice,
  parseLeagues,
  parsePrices,
  slotRect,
  stashTabs,
} from "@/components/StashNinja/stash";
import { fixture } from "../helpers";

const overview = JSON.parse(fixture("stash/ninja-currency.json"));
const prices = parsePrices(overview);
const currencyTab = stashTabs.find((t) => t.type === "Currency")!;
const essenceTab = stashTabs.find((t) => t.type === "Essences")!;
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

  test("converts from the primary currency", () => {
    const { rates } = overview.core;
    expect(overview.core.primary).toBe("divine");
    expect(prices["divine"]).toEqual({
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

  test("rounds like Exile UI and leaves out 0.00", () => {
    expect(formatPrice(1234.5)).toBe("1235");
    expect(formatPrice(151.04)).toBe("151.0");
    expect(formatPrice(1.234)).toBe("1.23");
    expect(formatPrice(0.004)).toBeUndefined();
    expect(formatPrice(undefined)).toBeUndefined();
  });
});

describe("slots", () => {
  const view = { tab: 0, x: 0, y: 0, height: 1440, in_folder: false };

  // Positions measured in tests/fixtures/stash/currency-1440.pgm.gz.
  test("are where the game draws them", () => {
    expect(slotRect(slot("transmute"), 72, view)).toEqual({
      x: 49,
      y: 204,
      size: 72,
    });
    expect(slotRect(slot("wisdom"), 72, view)).toEqual({
      x: 769,
      y: 618,
      size: 72,
    });
    expect(slotRect(slot("perfect-chaos-orb"), 72, view).x).toBe(211);
  });

  test("move with the window, its height and a folder", () => {
    const moved = { tab: 0, x: 100, y: 50, height: 1080, in_folder: true };
    expect(slotRect(slot("transmute"), 72, moved)).toEqual({
      x: 100 + 36,
      y: 50 + 188,
      size: 54,
    });
  });
});
