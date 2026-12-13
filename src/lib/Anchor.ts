// Placement of Exile UI-style anchored widgets (leveling tracker.ahk:3308-3311).
// Without a saved point the widget sits at the bottom center, above the
// experience bar. A saved point anchors the nearest edges: in the right half
// of the screen it is the widget's right edge, in the bottom half its bottom
// edge (the widget grows upward). Points are fractions of the screen, so
// they survive a resolution change.

export type AnchorPoint = { x: number; y: number };

export type AnchorStyle = {
  left?: string;
  right?: string;
  top?: string;
  bottom?: string;
  transform?: string;
};

const pct = (v: number) => `${+(v * 100).toFixed(3)}%`;

export const anchorStyle = (point: AnchorPoint | null): AnchorStyle => {
  if (!point) {
    return {
      left: "50%",
      bottom: "var(--ex-expbar-offset)",
      transform: "translateX(-50%)",
    };
  }
  return {
    ...(point.x >= 0.5 ? { right: pct(1 - point.x) } : { left: pct(point.x) }),
    ...(point.y >= 0.5 ? { bottom: pct(1 - point.y) } : { top: pct(point.y) }),
  };
};

export type Rect = { left: number; top: number; width: number; height: number };

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);

/**
 * The anchor point for a widget at `rect` on a `vw` x `vh` screen: the edges
 * on the side of the screen the widget's center is on.
 */
export const anchorFromRect = (
  rect: Rect,
  vw: number,
  vh: number,
): AnchorPoint => {
  const left = Math.min(Math.max(rect.left, 0), Math.max(vw - rect.width, 0));
  const top = Math.min(Math.max(rect.top, 0), Math.max(vh - rect.height, 0));
  const right = left + rect.width;
  const bottom = top + rect.height;
  return {
    x: clamp01((left + rect.width / 2 >= vw / 2 ? right : left) / vw),
    y: clamp01((top + rect.height / 2 >= vh / 2 ? bottom : top) / vh),
  };
};
