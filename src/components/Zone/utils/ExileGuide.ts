// Exile UI's act-tracker guide logic, ported from Leveltracker(),
// Leveltracker_Progress() and Leveltracker_PageDraw() in
// modules/leveling tracker.ahk (Exile UI, MIT). The guide is a list of acts,
// each a list of pages; a page is a list of lines, or a conditional page
// { condition: ["league-start", "yes"|"no"], lines }. Progress is the index
// of the shown page in the flattened list. Entering the page's target area
// (the last `areaid…` in it) advances one page.

export type Page = string[] | { condition: [string, string]; lines: string[] };

export interface GuideOptions {
  leagueStart: boolean;
  optionals: boolean;
}

export const flattenGuide = (acts: Page[][]): Page[] => acts.flat();

export const pageLines = (page: Page): string[] =>
  Array.isArray(page) ? page : page.lines;

/** Exile UI's Leveltracker("condition"): only league-start is used in PoE2. */
export const pageAllowed = (page: Page | undefined, o: GuideOptions) => {
  if (!page || Array.isArray(page)) return true;
  const [kind, value] = page.condition;
  if (kind === "league-start") return (value === "yes") === o.leagueStart;
  return true;
};

/** The shown page: skips forward over pages whose condition fails. */
export const normalizeProgress = (
  pages: Page[],
  progress: number,
  o: GuideOptions,
) => {
  let p = Math.max(0, Math.min(progress, pages.length - 1));
  while (p < pages.length - 1 && !pageAllowed(pages[p], o)) p += 1;
  return p;
};

/** The `>` button and entering the target area. Stays at the last page. */
export const forwardProgress = (
  pages: Page[],
  progress: number,
  o: GuideOptions,
) => {
  const p = normalizeProgress(pages, progress, o);
  return p >= pages.length - 1 ? p : normalizeProgress(pages, p + 1, o);
};

/** The `<` button: the previous page whose condition holds. */
export const backProgress = (
  pages: Page[],
  progress: number,
  o: GuideOptions,
) => {
  let q = normalizeProgress(pages, progress, o) - 1;
  while (q > 0 && !pageAllowed(pages[q], o)) q -= 1;
  return Math.max(q, 0);
};

const lineHiddenByRun = (line: string, o: GuideOptions) =>
  (o.leagueStart && line.includes("twinkrun:")) ||
  (!o.leagueStart && line.includes("leaguestart:"));

/** Text after " ;" is an editor comment and never shown. */
export const stripComment = (line: string) => {
  const i = line.indexOf(" ;");
  return i < 0 ? line : line.slice(0, i);
};

/** The area whose entry advances the guide: the last `areaid…` token. */
export const targetArea = (lines: string[], o: GuideOptions) => {
  let target = "";
  for (const raw of lines) {
    const line = stripComment(raw);
    if (lineHiddenByRun(line, o) || line.includes("(hint)_")) continue;
    for (const token of line.split(" "))
      if (token.includes("areaid")) target = token.replace("areaid", "");
  }
  return target;
};

/**
 * Whether a line is shown: optional, league-start and twink lines follow the
 * settings, and hint lines follow the step above them.
 */
export const lineVisible = (lines: string[], i: number, o: GuideOptions) => {
  if (lines[i].includes("quest-check")) return false;
  let trace = 0;
  while (i - trace >= 0 && lines[i - trace].includes("(hint)_")) trace += 1;
  const owner = trace && i - trace >= 0 ? lines[i - trace] : "";
  const has = (s: string) => lines[i].includes(s) || owner.includes(s);
  if (!o.optionals && has("optional:")) return false;
  if (!o.leagueStart && has("leaguestart:")) return false;
  if (o.leagueStart && has("twinkrun:")) return false;
  return true;
};

export const sameArea = (a: string, b: string) =>
  a !== "" && a.toLowerCase() === b.toLowerCase();
