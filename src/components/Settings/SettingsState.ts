import { createSignal } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";

export const TEXT_SIZES = [
  "text-xs",
  "text-sm",
  "text-base",
  "text-lg",
  "text-xl",
] as const;

export const [textSlider, setTextSlider, hydrateTextSlider] =
  createPersistedSignal("textSize", 1, 1);
export const [RTL, setRTL, hydrateRTL] = createPersistedSignal(
  "RTL",
  false,
  false,
);
export const [dev, setDev, hydrateDev] = createPersistedSignal(
  "dev",
  false,
  false,
);
export const [league, setLeague, hydrateLeague] = createPersistedSignal(
  "league",
  "Conquerors of Wraeclast",
  "Conquerors of Wraeclast",
);
export const [autoWidgetWidth, setAutoWidgetWidth, hydrateAutoWidgetWidth] =
  createPersistedSignal("autoWidgetWidth", false, true);

export const textSize = () => TEXT_SIZES[textSlider()];
export const textSizeSmall = () => TEXT_SIZES[Math.max(textSlider() - 1, 0)];

export const [showSettings, setShowSettings] = createSignal(false);
