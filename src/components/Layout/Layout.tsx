import { createSignal, For, onSettled, Show } from "solid-js";
import { error } from "@tauri-apps/plugin-log";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { WidgetBase } from "../WidgetBase";
import {
  initLayoutTracker,
  layouts,
  layoutZone,
  stopLayoutTracker,
} from "./LayoutState";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import { dev } from "../Settings/SettingsState";
import { LayoutEditor, LayoutEditorSettings } from "./LayoutEditor";

export const [showLayout, setShowLayout, hydrateLayout] = createPersistedSignal(
  "showLayout",
  false,
  true,
);

export const pct = (n: number) => `${n * 100}%`;

export function Layout() {
  const [layoutIndex, setLayoutIndex] = createSignal(0);
  const zoneLayouts = () => layouts[layoutZone()];
  const layout = () => zoneLayouts()?.[layoutIndex()];
  const count = () => zoneLayouts()?.length ?? 0;

  onSettled(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    initLayoutTracker();

    getCurrentWindow()
      .onCloseRequested(async () => {
        await stopLayoutTracker();
      })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch((e) => error(String(e)));

    return () => {
      disposed = true;
      unlisten?.();
      void stopLayoutTracker();
    };
  });

  const step = (delta: number) => {
    const n = count();
    setLayoutIndex((s) => {
      if (s + delta < 0 || s + delta >= n) return s;
      return s + delta;
    });
  };

  return (
    <Show when={count() > 0 || dev()}>
      <WidgetBase
        id="layout"
        name="layout"
        defaultPos={{ x: 1375, y: 5 }}
        defaultWidth={260}
        extraPanel
        extraChildren={
          <LayoutEditor
            layout={layout}
            zoneLayouts={zoneLayouts}
            layoutIndex={layoutIndex}
            setLayoutIndex={setLayoutIndex}
            count={count}
            step={step}
          />
        }
      >
        <div id="layout-points" class="flex flex-col">
          <div class="relative mx-auto my-2 h-60 w-60 overflow-hidden">
            <svg
              class="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <For each={layout()?.lines} keyed={false}>
                {(line) => {
                  const ends = () => {
                    const icons = layout()?.icons;
                    const from = icons?.[line().fromIconId];
                    const to = icons?.[line().toIconId];
                    return from && to ? { from, to } : undefined;
                  };
                  return (
                    <Show when={ends()}>
                      {(e) => (
                        <line
                          x1={pct(e().from.x)}
                          y1={pct(e().from.y)}
                          x2={pct(e().to.x)}
                          y2={pct(e().to.y)}
                          stroke="rgba(255,255,255,0.45)"
                          stroke-width="1"
                          stroke-linecap="round"
                        />
                      )}
                    </Show>
                  );
                }}
              </For>
            </svg>

            <For each={layout()?.icons} keyed={false}>
              {(icon) => (
                <div
                  class="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: pct(icon().x), top: pct(icon().y) }}
                >
                  <div class="relative">
                    <img
                      src={
                        new URL(
                          `../../assets/icons/${icon().id}.webp`,
                          import.meta.url,
                        ).href
                      }
                      alt={icon().label ?? ""}
                      title={icon().label}
                      draggable="false"
                      class="pointer-events-auto h-5 w-5 drop-shadow-md select-none"
                    />
                    <Show when={icon().label}>
                      <span class="absolute left-1/2 top-full -mt-0.5 -translate-x-1/2 whitespace-nowrap text-[0.6em] text-white/85 select-none [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">
                        {icon().label}
                      </span>
                    </Show>
                  </div>
                </div>
              )}
            </For>
          </div>

          <Show when={dev()}>
            <LayoutEditorSettings />
          </Show>

          <Show when={count() > 1}>
            <div
              id="layout-changer"
              class="flex items-center justify-center gap-2 border-t border-ex-button px-2 py-1"
            >
              <button
                type="button"
                aria-label="Previous layout"
                class="ex-button flex items-center"
                onClick={() => step(-1)}
              >
                <Chevron dir="left" />
              </button>
              <span class="min-w-[3em] text-center tabular-nums select-none">
                {layoutIndex() + 1} / {count()}
              </span>
              <button
                type="button"
                aria-label="Next layout"
                class="ex-button flex items-center"
                onClick={() => step(1)}
              >
                <Chevron dir="right" />
              </button>
            </div>
          </Show>
        </div>
      </WidgetBase>
    </Show>
  );
}

export function Chevron(props: { dir: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 16 16"
      class="h-[0.9em] w-[0.9em]"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path
        d={
          props.dir === "left"
            ? "M10 3.5 5.5 8l4.5 4.5"
            : "M6 3.5 10.5 8 6 12.5"
        }
      />
    </svg>
  );
}
