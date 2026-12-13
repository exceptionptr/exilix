import { expect, test } from "bun:test";
import {
  rollPercent,
  tierColor,
  uniqueRollColor,
} from "@/components/ItemInfo/colors";

test("tier colors follow Exile UI's defaults", () => {
  expect(tierColor(1, false)).toBe("#00ff00");
  expect(tierColor(4, false)).toBe("#ff8000");
  expect(tierColor(9, false)).toBe("#990000");
  expect(tierColor("#", false)).toBe("#3399ff");
  expect(tierColor(2, true)).toBe("#00ffff");
});

test("roll percent: position in the range, full for fixed lines", () => {
  expect(rollPercent([55, 62, 69])).toBe(50);
  expect(rollPercent(null)).toBe(100);
  expect(rollPercent([5, 5, 5])).toBe(0);
});

test("unique roll color: top 10% is tier 1, a perfect roll is white", () => {
  expect(uniqueRollColor(95)).toBe("#00ff00");
  expect(uniqueRollColor(85)).toBe("#006600");
  expect(uniqueRollColor(30)).toBe("#990000");
  expect(uniqueRollColor(100)).toBe("#ffffff");
});
