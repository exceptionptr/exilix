import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import areasJson from "@/assets/exile-ui/areas-2.json";
import guideJson from "@/assets/exile-ui/guide-2.json";
import layouts from "@/assets/layouts.json";
import towns from "@/assets/towns.json";
import { fixture } from "../helpers";
import {
  buildAreas,
  findArea,
  flattenGuide,
  pageLines,
  type Page,
  type RawArea,
} from "@/components/Zone/utils/ExileGuide";

const areas = buildAreas(areasJson as RawArea[][]);

const ICON_DIR = join(import.meta.dir, "../../src/assets/icons");
const icons = new Set(
  readdirSync(ICON_DIR).map((f) => f.replace(/\.webp$/, "")),
);

describe("layouts.json", () => {
  for (const [code, list] of Object.entries(layouts)) {
    test(code, () => {
      for (const layout of list) {
        for (const icon of layout.icons) expect(icons).toContain(icon.id);
        for (const line of layout.lines) {
          expect(line.fromIconId).toBeLessThan(layout.icons.length);
          expect(line.toIconId).toBeLessThan(layout.icons.length);
        }
      }
    });
  }
});

test("every campaign area seen in a real Client.txt is in Exile UI's areas", () => {
  const seen = fixture("logs/area-codes-seen.txt").split("\n").filter(Boolean);
  const campaign = seen.filter((code) => /^G\d+_/.test(code));
  expect(campaign.length).toBeGreaterThan(30);
  expect(campaign.filter((code) => !findArea(areas, code))).toEqual([]);
});

test("every icon and area the Exile UI guide names exists", () => {
  const dir = join(import.meta.dir, "../../src/assets/exile-ui/icons");
  const files = new Set(readdirSync(dir).map((f) => f.replace(/\.png$/, "")));
  const lines = flattenGuide(guideJson as Page[][]).flatMap(pageLines);
  const imgs = lines.flatMap((l) =>
    [...l.matchAll(/\(img:([^)]+)\)/g)].map((m) => m[1].replaceAll(" ", "_")),
  );
  expect(imgs.filter((i) => !files.has(i))).toEqual([]);
  const ids = lines.flatMap((l) =>
    [...l.matchAll(/areaid([^\s:]+)/g)].map((m) => m[1]),
  );
  expect(ids.filter((id) => !findArea(areas, id))).toEqual([]);
});

test("every town name is non-empty", () => {
  for (const name of Object.values(towns)) expect(name.trim()).not.toBe("");
});
