// Experience for the guide's control row: a port of Exile UI's PoE2
// `Leveltracker_Experience(..., safe := 1, "act-tracker")` and the color
// choice in `Leveltracker_Progress` (modules/leveling tracker.ahk), with
// Waystone's gold where Exile UI uses lime.

export type ExperienceColor = "gold" | "orange" | "fuchsia";

export interface Experience {
  /** Experience multiplier in percent, rounded. */
  percent: number;
  /** What the control row shows: "min | area | max" or "87% (+3)". */
  text: string;
  color: ExperienceColor;
}

const isSafeArea = (code: string) =>
  code.includes("_town") || code.toLowerCase().startsWith("hideout");

/**
 * `targetAreaLevel` is the level of the area the guide points to next; when
 * the player is under-leveled for it, the text turns fuchsia instead of
 * orange (as in Exile UI).
 */
export const experience = (
  level: number,
  areaLevel: number,
  areaCode: string,
  targetAreaLevel?: number,
): Experience | undefined => {
  if (!level) return undefined;

  const safeArea = isSafeArea(areaCode);
  const area = safeArea ? level : areaLevel;
  const overleveled = level > area;
  const safezone = Math.floor(3 + level / 16);
  const min = level;
  const max = level + safezone;
  const diff =
    area >= min && area <= max
      ? 0
      : area - (level + safezone * (area > level ? 1 : overleveled ? 0 : -1));
  const effective =
    Math.max(Math.abs(level - area) - (overleveled ? 0 : safezone), 0) ** 2.5;
  const multi = Math.max(((level + 5) / (level + 5 + effective)) ** 1.3, 0.01);
  const percent = safeArea ? 100 : Math.round(multi * 100);

  if (diff === 0) {
    return {
      percent,
      text: `${Math.max(min, 1)} | ${area} | ${max}`,
      color: percent === 100 ? "gold" : "orange",
    };
  }

  const sign = diff > 0 ? "+" : "";
  const behind =
    diff > 0 && targetAreaLevel !== undefined && targetAreaLevel > areaLevel;
  return {
    percent,
    text: `${percent}% (${sign}${diff})`,
    color: percent === 100 ? "gold" : behind ? "fuchsia" : "orange",
  };
};
