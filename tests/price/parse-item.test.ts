// Characterization tests for parseItem on real copied items. Scenario ids
// (P1, P2, ...) refer to docs/audit/price-check.md.
// `test.failing` marks known bugs (docs/audit/price-check.md): the
// expectation is the correct behavior, so the test starts passing as a
// "failure" once the bug is fixed and must then be turned into `test`.
import { beforeAll, describe, expect, test } from "bun:test";
import { parseItem } from "@/components/Price/utils/ParseItem";
import { fixture, loadStatsFixture } from "../helpers";

beforeAll(loadStatsFixture);

const parse = (name: string) => parseItem(fixture(`items/${name}.txt`));
const modTexts = (mods: { mod: string; min?: number }[]) =>
  mods.map((m) => [m.mod, m.min]);

describe("advanced copy: rare ring", () => {
  const item = () => parse("advanced-ring");

  test("header fields", () => {
    const it = item();
    expect(it.TypeFilters.filters.category).toEqual({ value: "Rings", disabled: false });
    expect(it.TypeFilters.filters.rarity).toEqual({ value: "Rare", disabled: false });
    expect(it.TypeFilters.filters.ilvl).toEqual({ value: { min: 75 }, disabled: false });
    expect(it.name).toEqual({ value: "Storm Loop", disabled: true });
    expect(it.type).toEqual({ value: "Sapphire Ring", disabled: false });
  });

  test("explicit mods with their rolled values", () => {
    expect(modTexts(item().explicit)).toEqual([
      ["# to maximum Life", 62],
      ["#% to Lightning Resistance", 30],
      ["# to Strength and Dexterity", 12],
    ]);
  });

  test.failing("implicit mod is kept (P2: look-ahead loop bug)", () => {
    expect(modTexts(item().implicit)).toEqual([["#% to Cold Resistance", 24]]);
  });
});

describe("plain copy: rare helmet", () => {
  const item = () => parse("helmet-new");

  test("header, defences, sockets and rune", () => {
    const it = item();
    expect(it.TypeFilters.filters.category?.value).toBe("Helmets");
    expect(it.TypeFilters.filters.quality).toEqual({ value: { min: 20 }, disabled: true });
    expect(it.TypeFilters.filters.ilvl).toEqual({ value: { min: 79 }, disabled: false });
    expect(it.EquipmentFilters.filters.ar).toEqual({ value: { min: 312 }, disabled: false });
    expect(it.EquipmentFilters.filters.sockets).toEqual({ value: { min: 1 }, disabled: true });
    expect(it.runes.map((r) => [r.mod, r.min])).toEqual([["#% to Cold Resistance", 12]]);
  });

  test.failing("P1: explicit mods are read from plain copies", () => {
    expect(modTexts(item().explicit)).toEqual(
      expect.arrayContaining([
        ["# to maximum Life", 89],
        ["#% to Fire Resistance", 32],
        ["#% to all Elemental Resistances", 11],
        ["# to Strength", 14],
      ]),
    );
  });
});

describe("plain copy: rare two-hand mace", () => {
  const item = () => parse("two-hand-mace");

  test("header and weapon stats", () => {
    const it = item();
    expect(it.TypeFilters.filters.category?.value).toBe("Two Hand Maces");
    expect(it.TypeFilters.filters.ilvl).toEqual({ value: { min: 70 }, disabled: true });
    expect(it.EquipmentFilters.filters.crit).toEqual({ value: { min: 5 }, disabled: false });
    expect(it.EquipmentFilters.filters.aps).toEqual({ value: { min: 1.1 }, disabled: false });
  });

  test("physical damage filter holds the average hit today", () => {
    expect(item().EquipmentFilters.filters.pdps?.value.min).toBe(130);
  });

  test.failing("P11: pdps is damage per second: (100+160)/2 * 1.10 = 143", () => {
    expect(item().EquipmentFilters.filters.pdps?.value.min).toBeCloseTo(143);
  });

  test.failing("P11: fire damage line feeds edps: (20+40)/2 * 1.10 = 33", () => {
    expect(item().EquipmentFilters.filters.edps?.value.min).toBeCloseTo(33);
  });
});

test("parsing is repeatable (no state leaks between scans)", () => {
  const first = JSON.stringify(parse("advanced-ring"));
  parse("helmet-new");
  parse("two-hand-mace");
  expect(JSON.stringify(parse("advanced-ring"))).toBe(first);
});

describe("robustness", () => {
  const ring = () => fixture("items/advanced-ring.txt");

  test.failing("P3: text ending right after a mod line does not throw", () => {
    expect(() => parseItem(ring().trimEnd())).not.toThrow();
  });

  test("P4: CRLF line endings give the same result as LF", () => {
    const lf = parseItem(ring());
    const crlf = parseItem(ring().replace(/\n/g, "\r\n"));
    expect(JSON.stringify(crlf)).toBe(JSON.stringify(lf));
  });

  test.failing("P5: a short garbage clipboard does not throw", () => {
    expect(() => parseItem("Item Class: Rings\nRarity: Rare")).not.toThrow();
  });
});
