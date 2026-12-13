import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { error, info } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";
import { store } from "./Store";
import { disablePassthrough } from "./Passthrough";
import { setShowSetup } from "@/components/Settings/SetupFlow";
import { restoreCurrentZone } from "@/components/Zone/utils/Tracker";
import { changeLayout } from "@/components/Layout/LayoutState";
import { restoreCharacter } from "@/components/Zone/utils/Character";

export const [filePath, setFilePath] = createSignal("");

/** PoE2 files found in the user's Steam libraries (Rust `game::discover`). */
export interface GameFiles {
  clientTxt: string[];
  config: string[];
}

export const discoverGameFiles = async (): Promise<GameFiles> => {
  try {
    return await invoke<GameFiles>("discover_game_files");
  } catch (e) {
    error("discovering game files: " + e);
    return { clientTxt: [], config: [] };
  }
};
export const [watching, setWatching] = createSignal(false);

const startTailing = async (path: string) => {
  setWatching(true);
  try {
    await invoke("tail_file", { filePath: path });
    await restoreCharacter(path);
    const area = await restoreCurrentZone(path);
    if (area && !area.code.toLowerCase().includes("hideout")) {
      changeLayout(area.code);
    }
  } catch (e) {
    setWatching(false);
    error("invoking tail_file: " + e);
  }
};

export const selectFile = async () => {
  const selected =
    (await open({
      multiple: false,
      directory: false,
      defaultPath:
        filePath() || (await discoverGameFiles()).clientTxt[0] || undefined,
      filters: [
        {
          name: "Log Files",
          extensions: ["txt"],
        },
      ],
    })) || "";

  if (!selected) {
    info("client file selecting cancelled");
    return;
  }

  if (!selected.endsWith("\\Client.txt") && !selected.endsWith("/Client.txt")) {
    error(`selected file is not Client.txt: ${selected}`);
    return;
  }

  setFilePath(selected);
  saveFilePath(selected);
  startTailing(selected);
};

const saveFilePath = async (filePath: string) => {
  await store.set("filePath", filePath);
  await store.save();
};

export const initFileWatch = async () => {
  const fp = await store.get<string>("filePath");
  if (fp) {
    setFilePath(fp);
    if (!watching()) startTailing(fp);
    return;
  }

  // First run: use the Client.txt found in Steam, so the setup flow starts
  // with the path filled in. The user can still pick another file.
  const found = (await discoverGameFiles()).clientTxt[0];
  if (found) {
    info(`found Client.txt: ${found}`);
    setFilePath(found);
    await saveFilePath(found);
    startTailing(found);
  }

  disablePassthrough();
  setShowSetup(true);
};
