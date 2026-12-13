import { expect, test } from "bun:test";
import { EXILE_THEMES, fontSizeForHeight } from "@/lib/ExileTheme";

test("font size follows Exile UI's Resolutions.ini", () => {
  const table: [number, number][] = [
    [720, 10],
    [800, 11],
    [900, 12],
    [1080, 14],
    [1200, 15],
    [1440, 16],
    [1600, 16],
    [1800, 18],
    [2160, 20],
  ];
  for (const [height, points] of table) {
    expect(fontSizeForHeight(height)).toBe(points);
  }
});

test("the default theme is Exile UI's gray", () => {
  expect(EXILE_THEMES.gray).toEqual({ button: "#484848", fill: "#282828" });
});
