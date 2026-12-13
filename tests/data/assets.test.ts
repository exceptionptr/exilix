import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import guide from "@/assets/guide.json";
import layouts from "@/assets/layouts.json";
import towns from "@/assets/towns.json";
import { fixture } from "../helpers";

const ICON_DIR = join(import.meta.dir, "../../src/assets/icons");
const icons = new Set(readdirSync(ICON_DIR).map((f) => f.replace(/\.webp$/, "")));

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
      expect(guide).toHaveProperty(code);
    });
  }
});

test("every campaign area seen in a real Client.txt has a guide entry", () => {
  const seen = fixture("logs/area-codes-seen.txt").split("\n").filter(Boolean);
  const campaign = seen.filter((code) => /^G\d+_/.test(code));
  expect(campaign.length).toBeGreaterThan(30);
  expect(campaign.filter((code) => !(code in guide))).toEqual([]);
});

test("every town name is non-empty", () => {
  for (const name of Object.values(towns)) expect(name.trim()).not.toBe("");
});
