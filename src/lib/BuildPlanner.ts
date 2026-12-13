import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { error, info } from "@tauri-apps/plugin-log";
import { createSignal } from "solid-js";

/**
 * PoE2's BuildPlanner folder inside the game's Proton or Wine prefix,
 * found from the Client.txt path (Rust build_planner.rs).
 */
export const plannerDir = (clientTxt: string) =>
  clientTxt
    ? invoke<string | null>("build_planner_dir", { clientTxt }).catch((e) => {
        error(`build planner: ${e}`);
        return null;
      })
    : Promise.resolve(null);

export const [plannerResult, setPlannerResult] = createSignal<{
  ok: boolean;
  text: string;
}>();

/** Asks for .build or .zip files and copies the builds into the folder. */
export const importBuildFiles = async (clientTxt: string) => {
  setPlannerResult(undefined);
  const picked = await open({
    multiple: true,
    directory: false,
    filters: [{ name: "PoE2 builds", extensions: ["build", "zip"] }],
  });
  const files = picked ? [picked].flat() : [];
  if (files.length === 0) return;
  try {
    const names = await invoke<string[]>("install_build_files", {
      clientTxt,
      files,
    });
    const unique = [...new Set(names)];
    info(`build planner: added ${unique.join(", ")}`);
    setPlannerResult({
      ok: true,
      text: `added ${unique.join(", ")}. in game: passive tree, build planner.`,
    });
  } catch (e) {
    setPlannerResult({ ok: false, text: String(e) });
    error(`build planner: ${e}`);
  }
};

export const showPlannerDir = (dir: string) =>
  revealItemInDir(dir).catch((e) => error(`build planner: ${e}`));
