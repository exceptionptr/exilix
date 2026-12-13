import { store } from "@/lib/Store";
import { listen } from "@tauri-apps/api/event";
import { error, info } from "@tauri-apps/plugin-log";
import { createStore } from "solid-js";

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
}

export const [tracker, setTracker] = createStore<Tracker>({
  zone: "",
  zoneLevel: 0,
  prevZone: "",
  history: [],
  flags: {},
});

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

  listening ??= listen<AreaEntered>("area-entered", (e) => {
    if (!e.payload.code.toLowerCase().includes("hideout")) {
      setTracker((s) => {
        s.prevZone = s.zone;
        s.zone = e.payload.code;
        s.zoneLevel = e.payload.level;
        s.history.unshift(e.payload.code);
        s.history = trimHistory(s.history);
      });
    }
  }).catch((e) => {
    error(String(e));
    listening = undefined;
    return () => {};
  });
};

export const stopTracker = async () => {
  const p = listening;
  listening = undefined;
  p?.then((unlisten) => unlisten());
  await saveTracker();
};

const saveTracker = async () => {
  await store.set("tracker", tracker);
  await store.save();
  info("tracker saved");
};

export const loadTracker = () =>
  (loading ??= store
    .get<Tracker>("tracker")
    .then((s) => {
      if (s) setTracker(() => ({ ...s, history: trimHistory(s.history ?? []) }));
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
  });

  store.delete("tracker");
};
