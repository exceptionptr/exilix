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

// --- Areas ------------------------------------------------------------------

export interface RawArea {
  id: string;
  name: string;
  lvl?: number;
  recommendation?: string;
}

export interface Area extends RawArea {
  /** 1-6 for the acts, 7 for the endgame town (Exile UI: "epilogue"). */
  act: number;
}

export type Areas = Map<string, Area>;

/** `areas 2.json` is a list per act; keys are lower-case area ids. */
export const buildAreas = (acts: RawArea[][]): Areas =>
  new Map(
    acts.flatMap((list, i) =>
      list.map((a) => [a.id.toLowerCase(), { ...a, act: i + 1 }] as const),
    ),
  );

export const findArea = (areas: Areas, id: string) =>
  areas.get(id.toLowerCase());

/** The act of an area; unknown `gN_…` areas count as act N. */
export const actOf = (areas: Areas, id: string) => {
  const known = findArea(areas, id);
  if (known) return known.act;
  const m = /^g(\d)_/i.exec(id);
  return m ? Number(m[1]) : 0;
};

export const actLabel = (act: number) => (act === 7 ? "epilogue" : `a${act}`);

/** PoE2 names drop a trailing " (…)" clarification. */
export const areaName = (a: RawArea) => {
  const i = a.name.indexOf(" (");
  return i < 0 ? a.name : a.name.slice(0, i);
};

/** Exile UI's level recommendation "2 | 4" becomes "2 | level | 4". */
export const recommendationText = (recommendation: string, level: number) =>
  recommendation.replace("|", `| ${level} |`);

// --- Line markup --------------------------------------------------------------

export type Part =
  { kind: "img"; name: string } | { kind: "text"; text: string; color: string };

export interface Line {
  parts: Part[];
  hint: boolean;
  optional: boolean;
}

export interface LineContext {
  areas: Areas;
  /** Act of the zone the player is in; other acts get an "aN | " prefix. */
  currentAct: number;
  /** Act-decoder hint names (`hints-2.json`), shown in aqua. */
  hints: string[];
}

const between = (s: string, open: string) => {
  const start = s.indexOf(open) + open.length;
  return s.slice(start, s.indexOf(")", start));
};

const cssColor = (c: string) => (/^[0-9a-f]{6}$/i.test(c) ? `#${c}` : c);

/**
 * One guide line as icons and coloured words, as Leveltracker_PageDraw draws
 * it: `(img:x)` icons, `(color:x)` colours, `(quest:x)` quest items, `<x>`
 * quests, `areaid…` area names, the word after "kill" (a boss), `arena:`
 * and act-decoder hints.
 */
export const parseLine = (line: string, ctx: LineContext): Line => {
  const hint = line.includes("(hint)_");
  const optional = line.includes("optional:");
  let step = line
    .replaceAll("optional: ", "")
    .replaceAll("leaguestart: ", "")
    .replaceAll("twinkrun: ", "")
    .replaceAll(": ", " : ")
    .replaceAll(". ", " . ")
    .replaceAll(", ", " , ");
  step = stripComment(step);
  for (const key of ctx.hints)
    if (step.includes(key))
      step = step.replaceAll(key, key.replaceAll(" ", "_"));

  const tokens: string[] = [];
  for (const [i, t] of step.split(" ").entries()) {
    if (!t || (i === 0 && t === ",")) continue;
    if (t.length > 1 && !t.startsWith("(") && t.endsWith(")"))
      tokens.push(t.slice(0, -1), ")");
    else tokens.push(t);
  }

  const parts: Part[] = [];
  let kill = false;
  tokens.forEach((part, i) => {
    const next = tokens[i + 1] ?? "";
    const spacing = next !== "" && ",.:)".includes(next[0]);
    if (part.includes("(lvl:")) return;
    if (part.includes("(img:")) {
      parts.push({
        kind: "img",
        name: between(part, "(img:").replaceAll(" ", "_"),
      });
      return;
    }

    let text = part;
    for (const s of ["<", ">", "arena:", "(hint)"])
      text = text.replaceAll(s, "");
    if (text.includes("areaid")) {
      const id = text.replace("areaid", "");
      const area = findArea(ctx.areas, id);
      const prefix =
        area && area.act !== ctx.currentAct && !text.includes("labyrinth")
          ? `${actLabel(area.act)} | `
          : "";
      text = prefix + (area ? areaName(area) : id);
    }
    text = text.replaceAll("_", " ");
    if (part.includes("(quest:")) {
      const start = text.indexOf("(quest:");
      const replace = text.slice(start, text.indexOf(")", start) + 1);
      const item = replace.slice(replace.indexOf(":") + 1).replaceAll(")", "");
      text = text.replace(replace, item);
    }

    const prev = tokens[i - 1] ?? "";
    let color: string;
    if (/img:(arena|in-out2)/i.test(prev) && part !== ",") color = "#cc99ff";
    else if (part.includes("areaid")) color = "#fec076";
    else if (
      (kill && !"everything, it".includes(part)) ||
      part.includes("arena:")
    )
      color = "#ff8111";
    else if (part.includes("<") && part.includes(">")) color = "#ffdb1f";
    else if (part.includes("(quest:")) color = "lime";
    else if (part.includes("_lab")) color = "#569777";
    else color = "white";

    if (part.includes("(color:")) {
      const c = between(part, "(color:");
      text = text.replace(`(color:${c})`, "");
      color = cssColor(c);
    }
    const plain = part.replaceAll("_", " ");
    if (ctx.hints.some((key) => plain.includes(key))) {
      if (/\d$/.test(text)) text = text.slice(0, -1);
      color = "aqua";
    }
    if (part.includes(`<${text.replaceAll(" ", "_")}>`) && /\d$/.test(text))
      text = text.slice(0, -1);

    const last = i === tokens.length - 1;
    if (!(last || spacing || next.includes("(img:"))) text += " ";
    parts.push({ kind: "text", text, color });
    kill = part === "kill";
  });

  return { parts, hint, optional };
};

/** Exile UI draws bullets only when a page has more than one step. */
export const showBullets = (lines: string[], visible: number[]) =>
  visible.filter((i) => !lines[i].includes("(hint)_")).length > 1;
