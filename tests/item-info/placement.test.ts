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

test("item in the right half: tooltip left of the mouse", () => {
  // inventory on the right of a 3440x1440 screen
  expect(placeTooltip({ x: 3000, y: 700 }, 3440, 1440)).toEqual({
    right: "464px",
    top: "700px",
    transform: "translateY(-50%)",
  });
});

test("item in the left half near the bottom: right of it, growing up", () => {
  expect(placeTooltip({ x: 400, y: 1300 }, 3440, 1440)).toEqual({
    left: "424px",
    top: "1300px",
    transform: "translateY(-100%)",
  });
});

test("closes after the mouse moves more than 40 px", () => {
  expect(movedAway({ x: 0, y: 0 }, { x: 20, y: 20 })).toBe(false);
  expect(movedAway({ x: 0, y: 0 }, { x: 30, y: 30 })).toBe(true);
});
