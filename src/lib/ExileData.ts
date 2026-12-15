// Exile UI's data, kept current without an app release (ADR 0008). The
// built-in copy is in src/assets/exile-ui; newer data that a nightly workflow
// published and the app downloaded and checked is handed over by Rust before
// this code runs (src-tauri/src/data.rs). Each file falls back to the
// built-in copy on its own when the newer one does not load.
import { invoke } from "@tauri-apps/api/core";
import { error, info } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import builtInVersion from "@/assets/exile-ui/data-version.txt?raw";
import { createPersistedSignal } from "./PersistedSignal";

export type Saved = { version: number; files: Record<string, string> };
declare global {
  interface Window {
    __EXILIX_DATA__?: Saved;
  }
}

let saved: Saved | undefined =
  typeof window === "undefined" ? undefined : window.__EXILIX_DATA__;

/** For tests: the data Rust would hand over. */
export const useSavedData = (data: Saved | undefined) => {
  saved = data;
  usedSaved = false;
};
const builtIn = Number(builtInVersion.trim());
let usedSaved = false;

const pick = <T>(
  name: string,
  fromText: (text: string) => T,
  bundled: () => T,
): T => {
  const text = saved?.files[name];
  if (text !== undefined) {
    try {
      const value = fromText(text);
      usedSaved = true;
      return value;
    } catch (e) {
      error(
        `exile data: ${name} of version ${saved?.version} does not load, using the built-in one: ${String(e)}`,
      );
    }
  }
  return bundled();
};

/** A JSON file of Exile UI's: `build` turns it into what the app uses. */
export const exileJson = <T>(
  name: string,
  bundled: unknown,
  build: (data: unknown) => T,
): T =>
  pick(
    name,
    (text) => build(JSON.parse(text)),
    () => build(bundled),
  );

/** A text file of Exile UI's. */
export const exileText = <T>(
  name: string,
  bundled: string,
  build: (text: string) => T,
): T => pick(name, build, () => build(bundled));

/** "2026-12-15" from 202612151830. */
const day = (version: number) =>
  String(version).replace(/^(\d{4})(\d{2})(\d{2}).*/, "$1-$2-$3");

/** The data in use: its date and where it came from. */
export const dataInUse = () =>
  usedSaved && saved
    ? `${day(saved.version)} (downloaded)`
    : `${day(builtIn)} (built in)`;

export const [autoData, setAutoData, hydrateAutoData] = createPersistedSignal(
  "exileDataAuto",
  true,
  true,
);

/** A newer set was saved and is used from the next start. */
export const [dataSaved, setDataSaved] = createSignal<string | null>(null);
const [looking, setLooking] = createSignal(false);
export { looking as lookingForData };

export const lookForData = async () => {
  if (looking()) return;
  setLooking(true);
  try {
    const version = await invoke<number | null>("update_exile_data");
    info(
      `exile data: ${version ? `version ${version} saved` : "nothing newer"}`,
    );
    if (version) setDataSaved(day(version));
  } catch (e) {
    error(`exile data: ${String(e)}`);
  } finally {
    setLooking(false);
  }
};

/** At start, after the settings are loaded. */
export const lookForDataAtStart = () =>
  autoData() ? lookForData() : undefined;

if (saved) {
  info(`exile data: version ${saved.version} downloaded, built in ${builtIn}`);
}
