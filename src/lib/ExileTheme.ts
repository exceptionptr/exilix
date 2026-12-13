// Exile UI's look: themes, font and font size (docs/audit/exile-ui-parity.md
// §3). Values come from Exile UI's source: `Exile UI.ahk:583-590` for the
// theme colors and `data/Resolutions.ini` for the font sizes.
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

/** Points added to the resolution's font size (Exile UI's font +/-). */
export const [fontOffset, setFontOffset, hydrateFontOffset] =
  createPersistedSignal("exileFontOffset", 0, 0);

/**
 * Gap between the bottom edge and the bottom-anchored guide, in percent of
 * the screen height (Exile UI's exp-bar offset). 1.8 clears PoE2's
 * experience bar.
 */
export const [expbarOffset, setExpbarOffset, hydrateExpbarOffset] =
  createPersistedSignal("exileExpbarOffset", 1.8, 1.8);

/** Writes the theme and font size to the root element's CSS variables. */
export const applyExileTheme = (
  theme: ExileThemeName,
  offset: number,
  expbar = 1.8,
  height = window.innerHeight,
) => {
  const root = document.documentElement;
  const colors = EXILE_THEMES[theme] ?? EXILE_THEMES.gray;
  root.style.setProperty("--ex-button", colors.button);
  root.style.setProperty("--ex-fill", colors.fill);
  root.style.setProperty("--ex-expbar-offset", `${expbar}vh`);
  root.style.setProperty(
    "--ex-font-size",
    `${fontSizeForHeight(height) + offset}pt`,
  );
};
