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

// The exile data workflow runs these tests on Exile UI's newest guide, so they
// find their pages by content: Exile UI adds and removes pages at any time.
test("the PoE2 guide has acts of pages with lines", () => {
  const acts = guideJson as Page[][];
  expect(acts.length).toBeGreaterThan(3);
  for (const act of acts) expect(act.length).toBeGreaterThan(0);
  for (const page of pages) {
    const lines = pageLines(page);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((l) => typeof l === "string")).toBe(true);
  }
});

test("first page leads to Clearfell Encampment", () => {
  expect(targetArea(pageLines(pages[0]), off)).toBe("g1_town");
  expect(sameArea("g1_town", "G1_town")).toBe(true);
});

test("league-start pages are skipped unless league start is on", () => {
  const i = pages.findIndex((p) => !pageAllowed(p, off));
  expect(i).toBeGreaterThan(0);
  const next = pages.findIndex((p, j) => j > i && pageAllowed(p, off));
  expect(next).toBeGreaterThan(i);
  expect(pageAllowed(pages[i], on)).toBe(true);
  expect(forwardProgress(pages, i - 1, off)).toBe(next);
  expect(forwardProgress(pages, i - 1, on)).toBe(i);
  expect(backProgress(pages, next, off)).toBe(i - 1);
});

test("forward stops at the last page, back at the first", () => {
  const last = pages.length - 1;
  expect(forwardProgress(pages, last, off)).toBe(last);
  expect(backProgress(pages, 0, off)).toBe(0);
});

test("optional steps and their hints follow the setting", () => {
  // An "optional: …" line, its "(hint)__" line, then a step for everyone:
  // "optional: (img:skill2) arena:devourer …" in act 1.
  const isStep = (l?: string) =>
    !!l && !/optional:|leaguestart:|twinkrun:|quest-check|\(hint\)_/.test(l);
  const at = (lines: string[]) =>
    lines.findIndex(
      (l, i) =>
        l.startsWith("optional:") &&
        lines[i + 1]?.startsWith("(hint)_") &&
        isStep(lines[i + 2]),
    );
  const lines = pages.map(pageLines).find((l) => at(l) >= 0) ?? [];
  const i = at(lines);
  expect(i).toBeGreaterThan(-1);
  expect(lineVisible(lines, i, off)).toBe(false);
  expect(lineVisible(lines, i + 1, off)).toBe(false);
  expect(lineVisible(lines, i, on)).toBe(true);
  expect(lineVisible(lines, i + 1, on)).toBe(true);
  expect(lineVisible(lines, i + 2, off)).toBe(true);
});

import areasJson from "@/assets/exile-ui/areas-2.json";
import hintsJson from "@/assets/exile-ui/hints-2.json";
import {
  actOf,
  buildAreas,
  parseLine,
  recommendationText,
  type RawArea,
} from "@/components/Zone/utils/ExileGuide";

const areas = buildAreas(areasJson as RawArea[][]);
const ctx = (currentAct: number) => ({ areas, currentAct, hints: hintsJson });
const words = (line: string, act = 1) =>
  parseLine(line, ctx(act)).parts.map((p) =>
    p.kind === "img" ? `[${p.name}]` : `${p.text}{${p.color}}`,
  );

test("area ids become names, with the act when it is another act", () => {
  expect(actOf(areas, "G1_town")).toBe(1);
  expect(actOf(areas, "g3_town")).toBe(3);
  expect(words("enter areaidg1_town ;; clearfell encampment")).toEqual([
    "enter {white}",
    "clearfell encamp.{#fec076}",
  ]);
  expect(words("enter areaidg1_town ;; clearfell encampment", 2)).toEqual([
    "enter {white}",
    "a1 | clearfell encamp.{#fec076}",
  ]);
});

test("the word after kill is a boss", () => {
  expect(words("kill the_bloated_miller")).toEqual([
    "kill {white}",
    "the bloated miller{#ff8111}",
  ]);
  expect(words("kill (img:checkpoint) beira")).toEqual([
    "kill{white}",
    "[checkpoint]",
    "beira{#ff8111}",
  ]);
});

test("quests, quest items, colours and icons", () => {
  expect(words("(img:quest_2) una: (quest:hooded_one)")).toEqual([
    "[quest_2]",
    "una{white}",
    ": {white}",
    "hooded one{lime}",
  ]);
  expect(
    words("(hint)__ (color:aqua)spear-lines point to bone passage").slice(0, 2),
  ).toEqual(["   {white}", "spear-lines {aqua}"]);
  expect(words("<guide_is_ready_for_1.0_>")).toEqual([
    "guide is ready for 1.0 {#ffdb1f}",
  ]);
});

test("optional and hint lines are marked", () => {
  const l = parseLine(
    "optional: (img:skill2) arena:devourer in areaidg1_3",
    ctx(1),
  );
  expect(l.optional).toBe(true);
  expect(l.parts[1]).toEqual({
    kind: "text",
    text: "devourer ",
    color: "#ff8111",
  });
  expect(
    parseLine("(hint)__ usually (img:0) end of the zone", ctx(1)).hint,
  ).toBe(true);
});

test("level recommendation puts the level in the middle", () => {
  expect(recommendationText("2 | 4", 3)).toBe("2 | 3 | 4");
});
