// Exile UI's look: themes, font and font size (docs/audit/exile-ui-parity.md
// §3). Values come from Exile UI's source: `Exile UI.ahk:583-590` for the
// theme colors and `data/Resolutions.ini` for the font sizes.
import { store } from "./Store";
import { createPersistedSignal } from "./PersistedSignal";

export const EXILE_THEMES = {
  gray: { button: "#484848", fill: "#282828" },
  blue: { button: "#1919b4", fill: "#151560" },
  choc: { button: "#5a411e", fill: "#252015" },
  custom: { button: "#306000", fill: "#183000" },
} as const;

export type ExileThemeName = keyof typeof EXILE_THEMES;

/** Exile UI's font size in points for a monitor height in pixels. */
const FONT_SIZES: [maxHeight: number, points: number][] = [
  [720, 10],
  [800, 11],
  [900, 12],
  [1080, 14],
  [1200, 15],
  [1600, 16],
  [1800, 18],
];

export const fontSizeForHeight = (height: number) =>
  FONT_SIZES.find(([max]) => height <= max)?.[1] ?? 20;

export const [exileTheme, setExileTheme, hydrateExileTheme] =
  createPersistedSignal<ExileThemeName>("exileTheme", "gray", "gray");

/**
 * Waystone's default text is this many points smaller than Exile UI's size
 * for the screen height, which reads too large in the overlay.
 */
export const BASE_FONT_OFFSET = -3;

/** Text size steps around the default (Exile UI's font +/-). */
export const FONT_OFFSET_RANGE = { min: -4, max: 8 } as const;

/** Points added to the default text size. */
export const [fontOffset, setFontOffset, hydrateTextSize] =
  createPersistedSignal("exileTextSize", 0, 0);

const OLD_FONT_OFFSET_KEY = "exileFontOffset";

/**
 * Loads the text size. The older key counted from Exile UI's size, so its
 * value moves by `-BASE_FONT_OFFSET` to keep the same size on screen.
 */
export const hydrateFontOffset = async () => {
  const old = await store.get<number>(OLD_FONT_OFFSET_KEY);
  if (typeof old === "number") {
    await setFontOffset(old - BASE_FONT_OFFSET);
    await store.delete(OLD_FONT_OFFSET_KEY);
    await store.save();
    return;
  }
  await hydrateTextSize();
};

/**
 * Gap between the bottom edge and the bottom-anchored guide, in percent of
 * the screen height (Exile UI's exp-bar offset). 1.8 clears PoE2's
 * experience bar.
 */
export const [expbarOffset, setExpbarOffset, hydrateExpbarOffset] =
  createPersistedSignal("exileExpbarOffset", 1.8, 1.8);

/**
 * Background opacity of every widget panel, in percent black. One value for
 * all widgets (it replaced the per-widget transparency sliders).
 */
export const [panelOpacity, setPanelOpacity, hydratePanelOpacityKey] =
  createPersistedSignal("exilePanelOpacity", 25, 25);

/** Loads the opacity; before it existed, the zone guide's value is used. */
export const hydratePanelOpacity = async () => {
  if ((await store.get<number>("exilePanelOpacity")) === undefined) {
    const zone = await store.get<number>("zoneTransparency");
    if (typeof zone === "number") return setPanelOpacity(zone);
  }
  await hydratePanelOpacityKey();
};

/** Writes the theme and font size to the root element's CSS variables. */
export const applyExileTheme = (
  theme: ExileThemeName,
  offset: number,
  expbar = 1.8,
  opacity = 25,
  height = window.innerHeight,
) => {
  const root = document.documentElement;
  const colors = EXILE_THEMES[theme] ?? EXILE_THEMES.gray;
  root.style.setProperty("--ex-button", colors.button);
  root.style.setProperty("--ex-fill", colors.fill);
  root.style.setProperty("--ex-expbar-offset", `${expbar}vh`);
  root.style.setProperty("--ex-panel-alpha", `${opacity}%`);
  root.style.setProperty(
    "--ex-font-size",
    `${fontSizeForHeight(height) + BASE_FONT_OFFSET + offset}pt`,
  );
};
