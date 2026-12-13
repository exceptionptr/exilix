import type { Point } from "./ItemInfoState";

export type Placement = Record<string, string>;

/** Gap between the mouse and the tooltip, so it does not cover the item. */
const GAP = 24;

/** How far below the mouse the tooltip starts. */
const BELOW = 12;

/**
 * Beside the mouse, on the side with more room, starting just below it:
 * PoE2 draws its own item tooltip beside the item, ending about level with
 * the mouse, so this sits under the game's tooltip instead of on it. In the
 * bottom 30% of the screen it goes above the mouse, where there is room.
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
  return at.y > height * 0.7
    ? { ...horizontal, bottom: `${height - at.y + BELOW}px` }
    : { ...horizontal, top: `${at.y + BELOW}px` };
};
