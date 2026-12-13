import { createSignal } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";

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
export const [autoWidgetWidth, setAutoWidgetWidth, hydrateAutoWidgetWidth] =
  createPersistedSignal("autoWidgetWidth", false, true);

export const [showSettings, setShowSettings] = createSignal(false);
