import mapInfoText from "@/assets/exile-ui/map-info-2.txt?raw";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import { modSetting, parseMapInfoDb, type ModSetting } from "./waystone";

/** Exile UI's map-info 2.txt (MIT). */
export const mapInfoDb = parseMapInfoDb(mapInfoText);

/** The player's rank (colour) and visibility per map mod ID. */
export const [mapInfoMods, setMapInfoModsRaw, hydrateMapInfoMods] =
  createPersistedSignal<Record<string, ModSetting>>("mapInfoMods", {}, {});

export const setModRank = (id: string, rank: number) =>
  setMapInfoModsRaw({
    ...mapInfoMods(),
    [id]: { ...modSetting(mapInfoMods(), id), rank },
  });

export const setModShown = (id: string, show: boolean) =>
  setMapInfoModsRaw({
    ...mapInfoMods(),
    [id]: { ...modSetting(mapInfoMods(), id), show },
  });
