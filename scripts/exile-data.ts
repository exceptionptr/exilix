// Copies Exile UI's data into src/assets/exile-ui (ADR 0008) and, with an
// output folder, also writes the files and a manifest for the data release
// that running apps download (src-tauri/src/data.rs).
//
//   bun scripts/exile-data.ts <Exile-UI checkout> [out folder]
//
// The tests then check the copied data with the app's own parsers; the
// workflow publishes only data that passes them.
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const [src, out] = process.argv.slice(2);
if (!src) {
  console.error("usage: bun scripts/exile-data.ts <Exile-UI checkout> [out]");
  process.exit(1);
}
const assets = join(import.meta.dir, "../src/assets/exile-ui");

/** Our file name, and where it is in Exile UI (see SOURCE.md there). */
const FILES: [string, string][] = [
  ["guide-2.json", "data/english/[leveltracker] default guide 2.json"],
  ["areas-2.json", "data/english/[leveltracker] areas 2.json"],
  ["item-bases-2.json", "data/global/item bases 2.json"],
  ["item-drop-tiers-2.json", "data/global/item drop-tiers 2.json"],
  ["map-info-2.txt", "data/english/map-info 2.txt"],
  ["stash-tabs-2.json", "data/global/[stash-ninja] tabs 2.json"],
];

for (const [name, from] of FILES)
  copyFileSync(join(src, from), join(assets, name));

// The words Exile UI colours as act-decoder hints are the names of its hint
// images, "_" written as a space.
const hints = readdirSync(join(src, "img/GUI/leveling tracker/hints 2"))
  .filter((f) => f.endsWith(".jpg"))
  .map((f) => f.slice(0, -".jpg".length).replaceAll("_", " "))
  .sort();
writeFileSync(
  join(assets, "hints-2.json"),
  `[\n${hints.map((h) => JSON.stringify(h)).join(",\n")}\n]`,
);
copyFileSync(join(src, "LICENSE.md"), join(assets, "LICENSE.md"));

// The data format the app understands, from data.rs, so one number decides.
const rust = readFileSync(
  join(import.meta.dir, "../src-tauri/src/data.rs"),
  "utf8",
);
const format = Number(/pub const FORMAT: u32 = (\d+);/.exec(rust)?.[1]);
if (!format) throw new Error("FORMAT not found in data.rs");

// Newer data has a larger version: the time it was pulled, as YYYYMMDDhhmm.
const version = Number(
  new Date().toISOString().slice(0, 16).replace(/[-T:]/g, ""),
);
writeFileSync(join(assets, "data-version.txt"), `${version}\n`);

const names = [...FILES.map(([n]) => n), "hints-2.json"];
if (out) {
  mkdirSync(out, { recursive: true });
  const files: Record<string, { sha256: string; size: number }> = {};
  for (const name of names) {
    const bytes = readFileSync(join(assets, name));
    writeFileSync(join(out, name), bytes);
    files[name] = {
      sha256: createHash("sha256").update(bytes).digest("hex"),
      size: bytes.length,
    };
  }
  const source = process.env.EXILE_UI_COMMIT ?? "unknown";
  writeFileSync(
    join(out, "manifest.json"),
    `${JSON.stringify({ format, version, source, files }, null, 2)}\n`,
  );
}
console.log(`exile data ${version} (format ${format}): ${names.join(", ")}`);
