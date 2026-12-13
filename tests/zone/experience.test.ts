// Expected values follow Exile UI's PoE2 formula, worked by hand:
// safezone = floor(3 + level/16); multi = ((L+5)/(L+5+eff^2.5))^1.3.
import { expect, test } from "bun:test";
import { experience } from "@/components/Zone/utils/Experience";

test("no character level, no row", () => {
  expect(experience(0, 15, "G1_2")).toBeUndefined();
});

test("inside the safe range shows min | area | max in gold", () => {
  // level 15: safezone 3, range 15..18
  expect(experience(15, 16, "G1_2")).toEqual({
    percent: 100,
    text: "15 | 16 | 18",
    color: "gold",
  });
});

test("towns count as the player's own level", () => {
  expect(experience(15, 15, "G1_town")?.text).toBe("15 | 15 | 18");
});

test("overleveled by 2: penalty, negative difference, orange", () => {
  // level 20, area 18: overleveled, eff = 2^2.5 = 5.657,
  // multi = (25/30.657)^1.3 = 0.767 -> 77%; diff = 18 - 20 = -2
  expect(experience(20, 18, "G1_7")).toEqual({
    percent: 77,
    text: "77% (-2)",
    color: "orange",
  });
});

test("area above the safe range: positive difference", () => {
  // level 10: safezone 3, max 13; area 16 -> eff = (6-3)^2.5 = 15.588,
  // multi = (15/30.588)^1.3 = 0.396 -> 40%; diff = 16 - 13 = 3
  const e = experience(10, 16, "G1_11");
  expect(e?.text).toBe("40% (+3)");
  expect(e?.color).toBe("orange");
  expect(experience(10, 16, "G1_11", 18)?.color).toBe("fuchsia");
});
