import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import areasJson from "@/assets/exile-ui/areas-2.json";
import guideJson from "@/assets/exile-ui/guide-2.json";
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
