import { readFileSync } from "node:fs";
import { join } from "node:path";

const FIXTURES = join(import.meta.dir, "fixtures");

export const fixture = (path: string) =>
  readFileSync(join(FIXTURES, path), "utf8");
