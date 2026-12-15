// The downloaded Exile UI data (ADR 0008) is used when it loads, and each
// file falls back to the built-in copy on its own when it does not. Uses the
// real guide from src/assets/exile-ui.
import { afterEach, expect, test } from "bun:test";
import guideJson from "@/assets/exile-ui/guide-2.json";
import { dataInUse, exileJson, exileText, useSavedData } from "@/lib/ExileData";
import { flattenGuide, type Page } from "@/components/Zone/utils/ExileGuide";

const build = (d: unknown) => flattenGuide(d as Page[][]);
const builtIn = build(guideJson);

afterEach(() => useSavedData(undefined));

test("without downloaded data, the built-in data is used", () => {
  expect(exileJson("guide-2.json", guideJson, build)).toEqual(builtIn);
  expect(dataInUse()).toContain("(built in)");
});

test("downloaded data is used when it loads", () => {
  // The real guide without its last act's pages, as a changed guide.
  const changed = (guideJson as unknown as Page[][]).slice(0, -1);
  useSavedData({
    version: 209912312359,
    files: { "guide-2.json": JSON.stringify(changed) },
  });
  const pages = exileJson("guide-2.json", guideJson, build);
  expect(pages.length).toBeLessThan(builtIn.length);
  expect(pages).toEqual(build(changed));
  expect(dataInUse()).toBe("2099-12-31 (downloaded)");
});

test("a file that does not load falls back to the built-in one", () => {
  useSavedData({
    version: 209912312359,
    files: { "guide-2.json": "{ not json", "map-info-2.txt": "x" },
  });
  expect(exileJson("guide-2.json", guideJson, build)).toEqual(builtIn);
  expect(dataInUse()).toContain("(built in)");
  const fails = (t: string) => {
    if (t === "x") throw new Error("unknown format");
    return t;
  };
  expect(exileText("map-info-2.txt", "built in", fails)).toBe("built in");
});
