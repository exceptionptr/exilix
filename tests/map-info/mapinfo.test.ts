// Data: Exile UI's map-info 2.txt (src/assets/exile-ui). A full waystone
// copy is still missing from tests/fixtures; until then only the data file
// and the line rules are tested.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  lineParse,
  modSetting,
  panelGroups,
  parseMapInfoDb,
  removeRanges,
  revivesColor,
  spectrum,
  type Waystone,
} from "@/components/MapInfo/waystone";

const db = parseMapInfoDb(
  readFileSync(
    join(import.meta.dir, "../../src/assets/exile-ui/map-info-2.txt"),
    "utf8",
  ),
);

test("map-info 2.txt: four groups, every mod complete", () => {
  expect(db.types).toEqual(["player", "monsters", "bosses", "area"]);
  expect(Object.keys(db.mods).length).toBe(68);
  for (const mod of Object.values(db.mods)) {
    expect(db.types).toContain(mod.type);
    expect(mod.text).not.toBe("");
    expect(/^\d{3}$/.test(mod.id)).toBe(true);
  }
  expect(db.mods["increased Pack size"]).toEqual({
    type: "monsters",
    text: "pack size: +%",
    id: "005",
  });
});

test("a mod line becomes its key and value (Mapinfo_Lineparse)", () => {
  expect(lineParse(removeRanges("24(20-30)% increased Pack size"))).toEqual({
    text: "increased Pack size",
    value: "24",
  });
  expect(lineParse("Rare Monsters have 1 additional Modifier").text).toBe(
    "Rare Monsters have additional Modifier",
  );
});

test("panel: highest rank first, hidden last; unknown mods start at rank 3", () => {
  const map: Waystone = {
    mods: 2,
    quantity: "0",
    rarity: "0",
    packSize: "24",
    monsterRarity: "0",
    monsterEffect: "0",
    waystones: "0",
    revives: "0",
    unknown: 0,
    found: [
      {
        key: "increased Pack size",
        def: db.mods["increased Pack size"]!,
        text: "pack size: +24%",
      },
      {
        key: "Rare Monsters have additional Modifier",
        def: db.mods["Rare Monsters have additional Modifier"]!,
        text: "mods on rares: +1",
      },
    ],
  };
  const groups = panelGroups(map, db, { "013": { rank: 2, show: true } });
  expect(groups.map((g) => g.type)).toEqual(["monsters"]);
  expect(groups[0]!.mods.map((m) => m.id)).toEqual(["013", "005"]);
  expect(spectrum(groups).map((s) => s.color)).toEqual(["#ff8000", "#ffffff"]);
  expect(modSetting({}, "000").rank).toBe(3);
  expect(revivesColor("0")).toBe("#ff00ff");
});
