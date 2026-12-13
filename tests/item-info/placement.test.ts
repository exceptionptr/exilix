import { expect, test } from "bun:test";
import { movedAway } from "@/components/ItemInfo/ItemInfoState";
import { placeTooltip } from "@/components/ItemInfo/placement";

test("no pointer: top center, as before", () => {
  expect(placeTooltip(undefined, 3440, 1440)).toEqual({
    left: "50%",
    top: "8vh",
    transform: "translateX(-50%)",
  });
});

test("item in the right half: left of the mouse, under the game tooltip", () => {
  // inventory on the right of a 3440x1440 screen (the reported case)
  expect(placeTooltip({ x: 3000, y: 700 }, 3440, 1440)).toEqual({
    right: "464px",
    top: "712px",
  });
});

test("item low on the screen: above the mouse", () => {
  expect(placeTooltip({ x: 400, y: 1300 }, 3440, 1440)).toEqual({
    left: "424px",
    bottom: "152px",
  });
});

test("closes after the mouse moves more than 40 px", () => {
  expect(movedAway({ x: 0, y: 0 }, { x: 20, y: 20 })).toBe(false);
  expect(movedAway({ x: 0, y: 0 }, { x: 30, y: 30 })).toBe(true);
});
