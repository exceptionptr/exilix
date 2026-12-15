import { createEffect, For, onSettled, Show } from "solid-js";
import { createShortcut, shortcuts } from "@/lib/Shortcut";
import { decoderKeys, setDecoderKeys } from "./digitKeys";
import { passthrough } from "@/lib/Passthrough";
import { tracker } from "../Zone/utils/Tracker";
import {
  actDecoderPos,
  actDecoderSize,
  autoOpen,
  decoderOpen,
  setActDecoderPos,
  setActDecoderSize,
  SIZE_MAX,
  SIZE_MIN,
  layoutKeys,
  resetKeys,
  opsOf,
  resetAllZones,
  resetZone,
  selectionOf,
  setDecoderOpen,
  setOps,
  setSelection,
  zoneChanged,
} from "./ActDecoderState";
import {
  canRotate,
  excludeLayout,
  flip,
  isNote,
  rotate,
  selectLayout,
  transformOf,
  visibleLayouts,
  zoneLayouts,
} from "./decoder";

/** Exile UI's PoE2 zone layouts (img/GUI/act-decoder/zones 2, MIT). */
const IMAGES = import.meta.glob<string>("@/assets/exile-ui/zones-2/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});
const DIR = "/src/assets/exile-ui/zones-2/";
const FILES = Object.keys(IMAGES).map((p) =>
  p.slice(DIR.length, -".jpg".length),
);
const imageOf = (areaId: string, name: string) =>
  Object.entries(IMAGES).find(
    ([p]) => p.toLowerCase() === `${DIR}${areaId} ${name}.jpg`.toLowerCase(),
  )?.[1] ?? "";

const CONTROLS = import.meta.glob<string>(
  "@/assets/exile-ui/act-decoder/*.png",
  { eager: true, query: "?url", import: "default" },
);
/** Clearfell, three layouts: the preview where the zone has none. */
const PREVIEW_ZONE = "g1_2";

const control = (name: string) =>
  CONTROLS[`/src/assets/exile-ui/act-decoder/${name}.png`] ?? "";

/**
 * Exile UI's act-decoder: the current zone's possible layouts in a column on
 * the left edge; its key shows and hides them, and while they are shown
 * that key's modifiers with the layout keys pick a layout (Ctrl+Tab, then
 * Ctrl+3: the layout marked 3) and with a reset key reset the zone. Each
 * tile shows its key top right. In edit mode the images stay
 * up and can be narrowed down: click a layout to open its sub-layouts or
 * keep only it, right-click to rule it out, and turn or flip an image to
 * match the minimap. In edit mode it can also be dragged by its bar and
 * resized with the mouse wheel; where the zone has no layouts (towns), it
 * shows Clearfell's as a preview.
 */
export function ActDecoder() {
  createShortcut("actDecoder", "Control+Tab", false, () =>
    setDecoderOpen(!decoderOpen()),
  );

  const editing = () => !passthrough();
  /** In edit mode without layouts here: show Clearfell's to place it. */
  const preview = () =>
    editing() && zoneLayouts(FILES, tracker.zone).length === 0;
  const area = () => (preview() ? PREVIEW_ZONE : tracker.zone);
  const layouts = () => zoneLayouts(FILES, area());
  const shown = () => visibleLayouts(layouts(), selectionOf(area()));
  /** Choices and keys act on real zones only, not on the preview. */
  const choosing = () => editing() && !preview();
  // Layouts are numbered without the notes, so number and key agree.
  const numbered = () => shown().filter((n) => !isNote(n));
  const count = () => numbered().length;
  const pick = (name: string) =>
    setSelection(area(), selectLayout(layouts(), selectionOf(area()), name));
  const size = (name: string) =>
    `min(${Math.round(600 * actDecoderSize() * (isNote(name) ? 0.66 : 1))}px, calc((100vh - 4em) / ${count() + 0.33}))`;

  const shownNow = () => layouts().length > 0 && (decoderOpen() || editing());
  const keysNow = () => shownNow() && !preview();
  const keys = () =>
    decoderKeys(
      shortcuts["actDecoder"] ?? "Control+Tab",
      layoutKeys(),
      resetKeys(),
    );
  /** The key label on a layout's tile, when there is a choice. */
  const keyOf = (name: string) =>
    count() > 1 ? keys().layouts[numbered().indexOf(name)]?.label : undefined;
  createEffect(
    () => (keysNow() ? keys() : undefined),
    (k) => {
      const map = new Map<string, () => void>();
      if (k) {
        for (const r of k.reset) map.set(r, () => resetZone(area()));
        k.layouts.forEach(({ shortcut }, i) =>
          map.set(shortcut, () => {
            const name = count() > 1 ? numbered()[i] : undefined;
            if (name) pick(name);
          }),
        );
      }
      void setDecoderKeys(map);
    },
  );
  onSettled(() => () => void setDecoderKeys(new Map()));

  // Entering a zone with layouts opens them, if the user wants that;
  // Ctrl+Tab still closes them.
  createEffect(
    () => tracker.zone,
    (zone) => {
      if (autoOpen() && zoneLayouts(FILES, zone).length > 0) {
        setDecoderOpen(true);
      }
    },
  );

  let panel: HTMLDivElement | undefined;
  /** Drag by the bar: the panel follows the pointer, saved on release. */
  const drag = (down: PointerEvent) => {
    if (!panel || down.button !== 0) return;
    down.preventDefault();
    const box = panel.getBoundingClientRect();
    const dx = down.clientX - box.left;
    const dy = down.clientY - box.top;
    const bar = down.currentTarget as HTMLElement;
    bar.setPointerCapture(down.pointerId);
    let at = { x: box.left, y: box.top };
    const move = (e: PointerEvent) => {
      at = {
        x: Math.min(Math.max(e.clientX - dx, 0), innerWidth - box.width),
        y: Math.min(Math.max(e.clientY - dy, 0), innerHeight - box.height),
      };
      if (panel) {
        panel.style.left = `${at.x}px`;
        panel.style.top = `${at.y}px`;
        panel.style.translate = "none";
      }
    };
    const up = () => {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", up);
      void setActDecoderPos({ x: at.x / innerWidth, y: at.y / innerHeight });
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
  };
  /** Mouse wheel in edit mode: the same size as the Settings slider. */
  const wheel = (e: WheelEvent) => {
    if (!editing()) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.05 : -0.05;
    const next = Math.round((actDecoderSize() + step) * 100) / 100;
    void setActDecoderSize(Math.min(Math.max(next, SIZE_MIN), SIZE_MAX));
  };
  const place = () => {
    const p = actDecoderPos();
    return p
      ? { left: `${p.x * 100}vw`, top: `${p.y * 100}vh`, translate: "none" }
      : {};
  };

  return (
    <Show when={shownNow()}>
      <div
        id="act-decoder"
        ref={panel}
        class="fixed top-1/2 left-0 z-20 flex -translate-y-1/2 flex-col gap-[0.5vh] p-[0.5vh]"
        style={place()}
        onWheel={wheel}
      >
        {/* The images are drawn on black: this filter turns the black
            transparent, so the panel background below each image (global
            opacity) shows through and lines and icons stay solid. */}
        <svg class="absolute h-0 w-0" aria-hidden="true">
          <filter id="act-decoder-black" color-interpolation-filters="sRGB">
            <feColorMatrix
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  4 4 4 0 -0.25"
            />
          </filter>
        </svg>
        <Show when={editing()}>
          <div
            class="ex-panel flex cursor-move items-center justify-between gap-2 px-2 py-0.5 text-[0.85em] text-ex-gold select-none"
            title="drag to move, mouse wheel to resize"
            onPointerDown={drag}
          >
            <span>act-decoder{preview() ? ": preview" : ""}</span>
            <Show when={actDecoderPos()}>
              <button
                type="button"
                class="ex-button p-0.5"
                title="reset position: back to the left edge"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => void setActDecoderPos(null)}
              >
                <img
                  class="h-[1.2em]"
                  src={control("revert")}
                  alt="reset position"
                />
              </button>
            </Show>
          </div>
        </Show>
        <Show when={choosing()}>
          <div class="flex gap-1">
            <Show when={zoneChanged(area())}>
              <button
                type="button"
                class="ex-button p-0.5"
                title="reset this zone"
                onClick={() => resetZone(area())}
              >
                <img class="h-[1.2em]" src={control("revert")} alt="reset" />
              </button>
            </Show>
            <button
              type="button"
              class="ex-button p-0.5"
              title="reset all zones"
              onClick={resetAllZones}
            >
              <img
                class="h-[1.2em]"
                src={control("revert_all")}
                alt="reset all"
              />
            </button>
          </div>
        </Show>
        <For each={shown()}>
          {(name) => (
            <div class="flex items-start gap-1">
              <div
                class="ex-frame relative overflow-hidden rounded-none"
                style={{ width: size(name), height: size(name) }}
              >
                <Show when={!isNote(name) && keyOf(name)}>
                  {(key) => (
                    <span class="ex-panel pointer-events-none absolute top-1 right-1 z-10 min-w-[1.6em] px-1 text-center font-bold text-ex-gold">
                      {key()}
                    </span>
                  )}
                </Show>
                <img
                  class={["h-full w-full", { "cursor-pointer": choosing() }]}
                  style={{
                    transform: transformOf(opsOf(area(), name)),
                    filter: "url(#act-decoder-black)",
                  }}
                  src={imageOf(area(), name)}
                  alt={`layout ${name}`}
                  onClick={() => choosing() && pick(name)}
                  onContextMenu={() =>
                    choosing() &&
                    setSelection(
                      area(),
                      excludeLayout(layouts(), selectionOf(area()), name),
                    )
                  }
                />
              </div>
              <Show when={choosing() && canRotate(area(), name)}>
                <div class="flex flex-col gap-1">
                  <button
                    type="button"
                    class="ex-button p-0.5"
                    title="flip: left click horizontal, right click vertical"
                    onClick={() =>
                      setOps(area(), name, flip(opsOf(area(), name), true))
                    }
                    onContextMenu={() =>
                      setOps(area(), name, flip(opsOf(area(), name), false))
                    }
                  >
                    <img class="h-[1.2em]" src={control("flip")} alt="flip" />
                  </button>
                  <button
                    type="button"
                    class="ex-button p-0.5"
                    title="rotate: left click right, right click left"
                    onClick={() =>
                      setOps(area(), name, rotate(opsOf(area(), name), true))
                    }
                    onContextMenu={() =>
                      setOps(area(), name, rotate(opsOf(area(), name), false))
                    }
                  >
                    <img
                      class="h-[1.2em]"
                      src={control("rotate")}
                      alt="rotate"
                    />
                  </button>
                </div>
              </Show>
            </div>
          )}
        </For>
      </div>
    </Show>
  );
}
