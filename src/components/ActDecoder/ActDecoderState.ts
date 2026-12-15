import { createSignal, createStore } from "solid-js";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import { EMPTY_SELECTION, type ImageOp, type ZoneSelection } from "./decoder";
import { DEFAULT_LAYOUT_KEYS, DEFAULT_RESET_KEYS } from "./digitKeys";

export const [showActDecoder, setShowActDecoder, hydrateActDecoder] =
  createPersistedSignal("showActDecoder", true, true);

/** Image scale; Exile UI's PoE2 default is 0.7 of the 600 px images. */
export const [actDecoderSize, setActDecoderSize, hydrateActDecoderSize] =
  createPersistedSignal("actDecoderSize", 0.7, 0.7);

/** Open the layouts by itself when entering a zone that has them. */
export const [autoOpen, setAutoOpen, hydrateAutoOpen] = createPersistedSignal(
  "actDecoderAutoOpen",
  true,
  true,
);

/** The smallest and largest image scale (Settings slider, mouse wheel). */
export const SIZE_MIN = 0.3;
export const SIZE_MAX = 1.2;

/**
 * Top-left corner as a fraction of the screen, set by dragging in edit
 * mode; null keeps Exile UI's place, the middle of the left edge.
 */
export const [actDecoderPos, setActDecoderPos, hydrateActDecoderPos] =
  createPersistedSignal<{ x: number; y: number } | null>(
    "actDecoderPos",
    null,
    null,
  );

/** Keys that pick a layout by number, and the keys that reset the zone. */
export const [layoutKeys, setLayoutKeys, hydrateLayoutKeys] =
  createPersistedSignal(
    "actDecoderLayoutKeys",
    DEFAULT_LAYOUT_KEYS,
    DEFAULT_LAYOUT_KEYS,
  );
export const [resetKeys, setResetKeys, hydrateResetKeys] =
  createPersistedSignal(
    "actDecoderResetKeys",
    DEFAULT_RESET_KEYS,
    DEFAULT_RESET_KEYS,
  );

/** Whether the hotkey has opened the act-decoder (it toggles). */
export const [decoderOpen, setDecoderOpen] = createSignal(false);

/**
 * The player's choices per area, for this session (Exile UI keeps them in
 * memory too): which layouts are ruled out, and how images are turned.
 */
const [selections, setSelections] = createStore<Record<string, ZoneSelection>>(
  {},
);
const [imageOps, setImageOps] = createStore<Record<string, ImageOp[]>>({});

const key = (areaId: string) => areaId.toLowerCase();

export const selectionOf = (areaId: string) =>
  selections[key(areaId)] ?? EMPTY_SELECTION;

export const setSelection = (areaId: string, sel: ZoneSelection) =>
  setSelections((s) => {
    const zone = s[key(areaId)];
    // Change the fields of a zone already in the store (only what moved
    // re-renders); add the zone the first time.
    if (!zone) {
      s[key(areaId)] = { subzone: sel.subzone, exclude: [...sel.exclude] };
      return;
    }
    zone.subzone = sel.subzone;
    zone.exclude = [...sel.exclude];
  });

export const opsOf = (areaId: string, name: string) =>
  imageOps[`${key(areaId)} ${name}`] ?? [];

export const setOps = (areaId: string, name: string, ops: ImageOp[]) =>
  setImageOps((s) => {
    s[`${key(areaId)} ${name}`] = [...ops];
  });

export const zoneChanged = (areaId: string) =>
  Object.keys(selections).includes(key(areaId)) ||
  Object.keys(imageOps).some((k) => k.startsWith(`${key(areaId)} `));

export const resetZone = (areaId: string) => {
  setSelections((s) => {
    delete s[key(areaId)];
  });
  setImageOps((s) => {
    for (const k of Object.keys(s))
      if (k.startsWith(`${key(areaId)} `)) delete s[k];
  });
};

export const resetAllZones = () => {
  setSelections((s) => {
    for (const k of Object.keys(s)) delete s[k];
  });
  setImageOps((s) => {
    for (const k of Object.keys(s)) delete s[k];
  });
};
