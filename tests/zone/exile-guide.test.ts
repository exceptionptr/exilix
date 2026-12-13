// Uses Exile UI's own PoE2 default guide (src/assets/exile-ui/guide-2.json).
import { expect, test } from "bun:test";
import guideJson from "@/assets/exile-ui/guide-2.json";
import {
  backProgress,
  flattenGuide,
  forwardProgress,
  lineVisible,
  pageAllowed,
  pageLines,
  sameArea,
  targetArea,
  type Page,
} from "@/components/Zone/utils/ExileGuide";

const pages = flattenGuide(guideJson as Page[][]);
const off = { leagueStart: false, optionals: false };
const on = { leagueStart: true, optionals: true };

test("the PoE2 guide has 128 pages", () => {
  expect(pages.length).toBe(128);
});

test("first page leads to Clearfell Encampment", () => {
  expect(targetArea(pageLines(pages[0]), off)).toBe("g1_town");
  expect(sameArea("g1_town", "G1_town")).toBe(true);
});

test("league-start pages are skipped unless league start is on", () => {
  expect(pageAllowed(pages[13], off)).toBe(false);
  expect(pageAllowed(pages[13], on)).toBe(true);
  expect(forwardProgress(pages, 12, off)).toBe(14);
  expect(forwardProgress(pages, 12, on)).toBe(13);
  expect(backProgress(pages, 14, off)).toBe(12);
});

test("forward stops at the last page, back at the first", () => {
  expect(forwardProgress(pages, 127, off)).toBe(127);
  expect(backProgress(pages, 0, off)).toBe(0);
});

test("optional steps and their hints follow the setting", () => {
  const lines = pageLines(pages[2]);
  // "optional: (img:skill2) arena:devourer …", then its "(hint)__" line
  expect(lineVisible(lines, 1, off)).toBe(false);
  expect(lineVisible(lines, 2, off)).toBe(false);
  expect(lineVisible(lines, 1, on)).toBe(true);
  expect(lineVisible(lines, 3, off)).toBe(true);
});
