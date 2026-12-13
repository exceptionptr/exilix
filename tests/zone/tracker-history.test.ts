import { describe, expect, test } from "bun:test";
import { trimHistory } from "@/components/Zone/utils/Tracker";

describe("trimHistory", () => {
  test("leaves short histories alone", () => {
    const h = ["G1_2", "G1_town", "G1_2", "G1_1"];
    expect(trimHistory(h, 10)).toBe(h);
  });

  test("drops only older repeats and keeps every zone", () => {
    const h = ["G1_town", "G1_2", "G1_town", "G1_2", "G1_town", "G1_1"];
    const trimmed = trimHistory(h, 4);
    expect(trimmed).toEqual(["G1_town", "G1_2", "G1_1"]);
    expect(new Set(trimmed)).toEqual(new Set(h));
  });

  test("keeps the two newest entries for zone and previous zone", () => {
    const h = ["G1_town", "G1_town", "G1_2", "G1_town"];
    expect(trimHistory(h, 2).slice(0, 2)).toEqual(["G1_town", "G1_town"]);
  });

  test("a long session stays bounded by the number of distinct zones", () => {
    const zones = ["G1_town", "G1_2", "G1_4", "G1_5"];
    let h: string[] = [];
    for (let i = 0; i < 5000; i++) h = trimHistory([zones[i % 4], ...h]);
    expect(h.length).toBeLessThanOrEqual(200);
    expect(new Set(h)).toEqual(new Set(zones));
  });
});
