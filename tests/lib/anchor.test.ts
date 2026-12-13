import { expect, test } from "bun:test";
import { anchorFromRect, anchorStyle } from "@/lib/Anchor";

test("no saved point: bottom center above the experience bar", () => {
  expect(anchorStyle(null)).toEqual({
    left: "50%",
    bottom: "var(--ex-expbar-offset)",
    transform: "translateX(-50%)",
  });
});

test("left/top half anchors the left and top edges", () => {
  expect(anchorStyle({ x: 0.1, y: 0.2 })).toEqual({ left: "10%", top: "20%" });
});

test("right/bottom half anchors the right and bottom edges", () => {
  expect(anchorStyle({ x: 0.75, y: 0.9 })).toEqual({
    right: "25%",
    bottom: "10%",
  });
});

test("a widget in the bottom right stores its bottom-right corner", () => {
  // 3440x1440 screen, 400x200 widget at (3000, 1200)
  const p = anchorFromRect(
    { left: 3000, top: 1200, width: 400, height: 200 },
    3440,
    1440,
  );
  expect(p).toEqual({ x: 3400 / 3440, y: 1400 / 1440 });
  expect(anchorStyle(p).right).toBe("1.163%");
});

test("a widget in the top left stores its top-left corner", () => {
  expect(
    anchorFromRect({ left: 100, top: 50, width: 400, height: 200 }, 1000, 1000),
  ).toEqual({ x: 0.1, y: 0.05 });
});

test("a widget dragged past the edge is kept on screen", () => {
  expect(
    anchorFromRect(
      { left: 900, top: -50, width: 400, height: 200 },
      1000,
      1000,
    ),
  ).toEqual({ x: 1, y: 0 });
});
