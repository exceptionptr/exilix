import { store } from "@/lib/Store";
import { listen } from "@tauri-apps/api/event";
import { error, info } from "@tauri-apps/plugin-log";
import { createSignal, createStore, flush } from "solid-js";
import { invoke } from "@tauri-apps/api/core";

export interface AreaEntered {
  level: number;
  code: string;
}

export interface Tracker {
  zone: string;
  zoneLevel: number;
  prevZone: string;
  history: string[];
  flags: Record<string, Record<string, boolean>>;
  /** Shown page of Exile UI's guide; missing in older saves (page 0). */
  guideProgress?: number;
}

export const [tracker, setTracker] = createStore<Tracker>({
  zone: "",
  zoneLevel: 0,
  prevZone: "",
  history: [],
  flags: {},
});

/** The area the player is in, also a hideout, which `tracker.zone` skips. */
export const [currentArea, setCurrentArea] = createSignal("");

/** History length above which older duplicate entries are dropped. */
export const HISTORY_LIMIT = 200;

/**
 * Bounds the zone history without changing what it answers. The guide only
 * asks "has the player been in X" (`preq`, `condition`) and reads the two
 * newest entries, so above the limit only older repeats of a zone are
 * removed. Newest first, like `history`.
 */
export const trimHistory = (history: string[], limit = HISTORY_LIMIT) => {
  if (history.length <= limit) return history;
  const seen = new Set<string>();
  return history.filter((zone, i) => {
    if (i < 2) {
      seen.add(zone);
      return true;
    }
    if (seen.has(zone)) return false;
    seen.add(zone);
    return true;
  });
};

let listening: Promise<() => void> | undefined;
let loading: Promise<void> | undefined;

export const initTracker = () => {
  loadTracker();

  listening ??= listen<AreaEntered>("area-entered", (e) =>
    enterArea(e.payload, true),
  ).catch((e) => {
    error(String(e));
    listening = undefined;
    return () => {};
  });
};

const areaListeners: ((code: string) => void)[] = [];

/** Called for each zone the player enters while Waystone runs. */
export const onAreaEntered = (fn: (code: string) => void) => {
  if (!areaListeners.includes(fn)) areaListeners.push(fn);
};

const enterArea = (area: AreaEntered, live = false) => {
  setCurrentArea(area.code);
  if (area.code.toLowerCase().includes("hideout")) return;
  setTracker((s) => {
    s.prevZone = s.zone;
    s.zone = area.code;
    s.zoneLevel = area.level;
    s.history.unshift(area.code);
    s.history = trimHistory(s.history);
  });
  // Save on every zone change, so a crash or a killed process keeps the
  // progress. `flush` applies the write before it is read for saving.
  flush();
  if (live) for (const fn of areaListeners) fn(area.code);
  void saveTracker();
};

/**
 * Sets the current zone from the end of Client.txt, so the guide and the
 * layout show the right zone right after start, before any zone change.
 */
export const restoreCurrentZone = async (
  filePath: string,
): Promise<AreaEntered | null> => {
  try {
    await loadTracker();
    const area = await invoke<AreaEntered | null>("current_area", { filePath });
    if (area) setCurrentArea(area.code);
    if (area && area.code !== tracker.zone) {
      info(`current zone from Client.txt: ${area.code}`);
      enterArea(area);
    }
    return area;
  } catch (e) {
    error("reading current zone: " + e);
    return null;
  }
};

export const stopTracker = async () => {
  const p = listening;
  listening = undefined;
  p?.then((unlisten) => unlisten());
  await saveTracker();
};

export const saveTracker = async () => {
  await store.set("tracker", tracker);
  await store.save();
  info("tracker saved");
};

export const loadTracker = () =>
  (loading ??= store
    .get<Tracker>("tracker")
    .then((s) => {
      if (s)
        setTracker(() => ({ ...s, history: trimHistory(s.history ?? []) }));
    })
    .catch((e) => {
      error(String(e));
      loading = undefined;
    }));

export const setFlag = (quote: string) => {
  setTracker((s) => {
    s.flags[tracker.zone] ??= {};
    s.flags[tracker.zone][quote] = true;
  });
};

export const removeFlag = (quote: string) => {
  setTracker((s) => {
    if (s.flags[tracker.zone]) {
      delete s.flags[tracker.zone][quote];
    }
  });
};

export const changeZone = (zone: string) => {
  setTracker((s) => {
    s.prevZone = s.zone;
    s.zone = zone;
    s.history.unshift(zone);
    s.history = trimHistory(s.history);
  });
};

export const removeLastZone = () => {
  setTracker((s) => {
    s.history.shift();
    s.zone = s.history[0] ?? "";
    s.prevZone = s.history[1] ?? "";
  });
};

export const resetTracker = () => {
  setTracker((s) => {
    s.zone = "";
    s.zoneLevel = 0;
    s.prevZone = "";
    s.history = [];
    s.flags = {};
    s.guideProgress = 0;
  });

  store.delete("tracker");
};
