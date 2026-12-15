// Updates from Exilix's GitHub releases (ADR 0006): looks once at start,
// installs only after a click in Settings.
import { getBundleType } from "@tauri-apps/api/app";
import { error, info } from "@tauri-apps/plugin-log";
import { openUrl } from "@tauri-apps/plugin-opener";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { createSignal } from "solid-js";
import { createPersistedSignal } from "./PersistedSignal";

/** Not the old "update" key, which was about Qutm's updates. */
export const [checkUpdates, setCheckUpdates, hydrateCheckUpdates] =
  createPersistedSignal("checkUpdates", true, true);

export type UpdateState =
  | { step: "idle" | "checking" | "latest" | "source" }
  /** `manual`: pacman installs it (AUR helper or a downloaded package). */
  | { step: "available"; version: string; manual: boolean }
  | { step: "installing"; version: string }
  | { step: "failed"; reason: string };

export const [updateState, setUpdateState] = createSignal<UpdateState>({
  step: "idle",
});
/** The note on the overlay, shown for a while after the look at start. */
export const [updateNote, setUpdateNote] = createSignal("");
const NOTE_MS = 15_000;

let found: Update | null = null;
let busy = false;

const failed = (e: unknown) => {
  error(`update: ${e}`);
  setUpdateState({ step: "failed", reason: String(e) });
};

/** How this copy was installed; nothing for a build from source. */
const packageType = async (): Promise<string | null> =>
  import.meta.env.DEV ? null : await getBundleType();

export const lookForUpdate = async () => {
  if (busy) return;
  busy = true;
  setUpdateState({ step: "checking" });
  try {
    const type = await packageType();
    if (!type) {
      setUpdateState({ step: "source" });
      return;
    }
    found = await check({ timeout: 15_000 });
    info(`update: ${found ? found.version : "none"}`);
    setUpdateState(
      found
        ? {
            step: "available",
            version: found.version,
            manual: type === "pacman",
          }
        : { step: "latest" },
    );
  } catch (e) {
    failed(e);
  } finally {
    busy = false;
  }
};

/** At start, after the settings are loaded. */
export const lookForUpdateAtStart = async () => {
  if (!checkUpdates()) return;
  await lookForUpdate();
  if (!found) return;
  setUpdateNote(`exilix ${found.version} is out: settings > general`);
  setTimeout(() => setUpdateNote(""), NOTE_MS);
};

/** For packages the updater cannot install. */
export const openReleasePage = () =>
  openUrl("https://github.com/exceptionptr/exilix/releases/latest").catch(
    failed,
  );

export const installUpdate = async () => {
  if (busy || !found) return;
  busy = true;
  setUpdateState({ step: "installing", version: found.version });
  try {
    await found.downloadAndInstall();
    await relaunch();
  } catch (e) {
    failed(e);
  } finally {
    busy = false;
  }
};
