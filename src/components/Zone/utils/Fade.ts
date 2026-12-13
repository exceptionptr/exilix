// Exile UI's act-tracker fade ("enable fading", "fade-time"): the guide hides
// a few seconds after it last changed and shows again on the next change.
// Exile UI also shows it on hover and while Tab is held; Waystone cannot see
// the mouse while clicks pass through on Wayland, and grabbing Tab would take
// it from the game, so it shows while the overlay is interactive instead.
import { createPersistedSignal } from "@/lib/PersistedSignal";

export const [guideFade, setGuideFade, hydrateGuideFade] =
  createPersistedSignal("guideFade", false, false);

/** Seconds after the last change before the guide hides (Exile UI: 5). */
export const [guideFadeSeconds, setGuideFadeSeconds, hydrateGuideFadeSeconds] =
  createPersistedSignal("guideFadeSeconds", 5, 5);

export const isTown = (areaCode: string) =>
  areaCode.includes("_town") || areaCode.toLowerCase().startsWith("hideout");

/** Whether the faded guide is hidden right now. */
export const guideHidden = (s: {
  fade: boolean;
  faded: boolean;
  interactive: boolean;
  areaCode: string;
}) => s.fade && s.faded && !s.interactive && !isTown(s.areaCode);
