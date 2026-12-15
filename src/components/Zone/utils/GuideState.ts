// Exile UI's guide in Exilix: the PoE2 default guide, its settings and the
// page shown. Progress lives in the tracker, so each character profile keeps
// its own.
import { flush } from "solid-js";
import guideJson from "@/assets/exile-ui/guide-2.json";
import areasJson from "@/assets/exile-ui/areas-2.json";
import hintsJson from "@/assets/exile-ui/hints-2.json";
import { exileJson } from "@/lib/ExileData";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import {
  backProgress,
  buildAreas,
  findArea,
  flattenGuide,
  forwardProgress,
  normalizeProgress,
  pageLines,
  sameArea,
  targetArea,
  type Page,
  type RawArea,
} from "./ExileGuide";
import { onAreaEntered, saveTracker, setTracker, tracker } from "./Tracker";

export const pages = exileJson("guide-2.json", guideJson, (d) =>
  flattenGuide(d as Page[][]),
);
export const areas = exileJson("areas-2.json", areasJson, (d) =>
  buildAreas(d as RawArea[][]),
);
export const hints = exileJson("hints-2.json", hintsJson, (d) => {
  if (!Array.isArray(d)) throw new Error("not a list");
  return d as string[];
});

/**
 * Exile UI's guide settings. League start is on by default (Exile UI: off),
 * since a fresh league is the common case; the others are off, as there.
 */
export const [guideLeagueStart, setGuideLeagueStart, hydrateGuideLeagueStart] =
  createPersistedSignal("guideLeagueStart", true, true);
export const [guideOptionals, setGuideOptionals, hydrateGuideOptionals] =
  createPersistedSignal("guideOptionals", false, false);
export const [guideRecommend, setGuideRecommend, hydrateGuideRecommend] =
  createPersistedSignal("guideRecommend", false, false);

export const guideOptions = () => ({
  leagueStart: guideLeagueStart(),
  optionals: guideOptionals(),
});

export const guidePage = () =>
  normalizeProgress(pages, tracker.guideProgress ?? 0, guideOptions());

export const guideLines = () => pageLines(pages[guidePage()]);

export const guideTarget = () => targetArea(guideLines(), guideOptions());

export const isLastPage = () => guidePage() >= pages.length - 1;

/** Exile UI ignores entering the target area for 2 s after a click. */
const GRACE_MS = 2000;
let lastManual = 0;

const setGuidePage = (page: number) => {
  setTracker((s) => {
    s.guideProgress = page;
  });
  flush();
  void saveTracker();
};

export const guideForward = () => {
  lastManual = Date.now();
  setGuidePage(forwardProgress(pages, guidePage(), guideOptions()));
};

export const guideBack = () => {
  lastManual = Date.now();
  setGuidePage(backProgress(pages, guidePage(), guideOptions()));
};

export const resetGuide = () => setGuidePage(0);

/** Level of the area the guide leads to (for the experience colour). */
export const targetAreaLevel = () => findArea(areas, guideTarget())?.lvl;

const advanceOnEntry = (code: string) => {
  if (Date.now() - lastManual < GRACE_MS) return;
  if (!sameArea(guideTarget(), code)) return;
  setGuidePage(forwardProgress(pages, guidePage(), guideOptions()));
};

export const initGuide = () => onAreaEntered(advanceOnEntry);
