import type { Point } from "./ItemInfoState";

export type Placement = Record<string, string>;

/** Gap between the mouse and the tooltip, so it does not cover the item. */
const GAP = 24;

/**
 * Beside the mouse, on the side with more room; vertically centered on it,
 * but kept on screen near the top and bottom edges.
 */
export const placeTooltip = (
  at: Point | undefined,
  width: number,
  height: number,
): Placement => {
  if (!at) {
    return { left: "50%", top: "8vh", transform: "translateX(-50%)" };
  }
  const horizontal: Placement =
    at.x >= width / 2
      ? { right: `${width - at.x + GAP}px` }
      : { left: `${at.x + GAP}px` };
  const shift =
    at.y < height * 0.25 ? "0" : at.y > height * 0.75 ? "-100%" : "-50%";
  return { ...horizontal, top: `${at.y}px`, transform: `translateY(${shift})` };
};
