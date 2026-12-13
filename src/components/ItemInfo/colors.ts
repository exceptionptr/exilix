// Exile UI's default item-info colors (item-checker.ahk:37-38, 466-470).
import type { ItemInfo, Tier } from "./parse";

/** Index 0: untiered or crafted; 1-6: tier (6 and worse); 7: fractured. */
export const TIER_COLORS = [
  "#3399ff",
  "#00ff00",
  "#006600",
  "#ffff00",
  "#ff8000",
  "#ff3333",
  "#990000",
  "#00ffff",
] as const;

export const tierColor = (tier: Tier, fractured: boolean) => {
  if (fractured) return TIER_COLORS[7];
  if (typeof tier === "number") return TIER_COLORS[Math.min(tier, 6)];
  return TIER_COLORS[0];
};

/** Roll quality of unique mods: best 10% is tier 1, and so on. */
export const uniqueRollColor = (percent: number) => {
  let color = "#ffffff";
  for (const [step, c] of [
    [0, TIER_COLORS[1]],
    [10, TIER_COLORS[2]],
    [20, TIER_COLORS[3]],
    [30, TIER_COLORS[4]],
    [40, TIER_COLORS[5]],
    [50, TIER_COLORS[6]],
  ] as const)
    if (100 - percent > step) color = c;
  return color;
};

export const dividerColor = (item: ItemInfo) =>
  item.quality >= 25
    ? "#ffd700"
    : item.corrupted
      ? "#dc0000"
      : item.mirrored
        ? "#00cccc"
        : "#e0e0e0";

/** Bar fill in percent for a roll [min, current, max]. */
export const rollPercent = (roll: [number, number, number] | null) => {
  const [min, cur, max] = roll ?? [0, 1, 1];
  const span = Math.abs(max - min);
  return span === 0 ? 0 : Math.min((Math.abs(cur - min) / span) * 100, 100);
};
