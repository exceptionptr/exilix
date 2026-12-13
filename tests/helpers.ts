import { readFileSync } from "node:fs";
import { join } from "node:path";
import { flush } from "solid-js";
import { setMods, toModsTable, type ApiResponse } from "@/components/Price/utils/Mods";
import stats from "./fixtures/trade/stats-subset.json";

const FIXTURES = join(import.meta.dir, "fixtures");

export const fixture = (path: string) =>
  readFileSync(join(FIXTURES, path), "utf8");

/** Loads the real (trimmed) trade2 stat table into the mods store. */
export const loadStatsFixture = () => {
  setMods(() => toModsTable(stats as ApiResponse));
  flush();
};
