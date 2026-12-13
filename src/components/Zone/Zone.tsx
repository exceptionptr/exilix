import { createEffect, createSignal, For, onSettled, Show } from "solid-js";
import { WidgetBase } from "../WidgetBase";
import {
  initTracker,
  removeFlag,
  setFlag,
  stopTracker,
  tracker,
} from "./utils/Tracker";
import {
  content,
  initQuoteTracker,
  isTaskDone,
  stopQuoteTracker,
} from "./utils/Content";
import { loadTowns, towns } from "./utils/Towns";
import { loadGuide, saveGuide } from "./utils/Guide";
import { initCharacterTracker, stopCharacterTracker } from "./utils/Character";
import { ZoneEditor, ZoneEditorSettings } from "./ZoneEditor";
import { GuideControls } from "./GuideControls";
import { guideFade, guideFadeSeconds, guideHidden } from "./utils/Fade";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { error } from "@tauri-apps/plugin-log";
import { dev, RTL } from "../Settings/SettingsState";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import DOMPurify from "dompurify";
import { passthrough } from "@/lib/Passthrough";

export const [showZone, setShowZone, hydrateZone] = createPersistedSignal(
  "showZone",
  false,
  true,
);

export const safeHtml = (html: string) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["span", "b", "i", "em", "strong", "br"],
    ALLOWED_ATTR: ["class"],
  });

export function Zone() {
  // Exile UI's fade: restart the timer whenever the guide changes.
  const [faded, setFaded] = createSignal(false);
  createEffect(
    () => [tracker.zone, content(), guideFade(), guideFadeSeconds()] as const,
    ([, , fade, seconds]) => {
      setFaded(false);
      if (!fade) return;
      const timer = setTimeout(() => setFaded(true), seconds * 1000);
      return () => clearTimeout(timer);
    },
  );
  const onLoad = () => {
    loadTowns();
    loadGuide();

    initTracker();
    initCharacterTracker();
    initQuoteTracker();
  };

  const cleanUp = async () => {
    await saveGuide();
    await stopTracker();
    await stopCharacterTracker();

    stopQuoteTracker();
  };

  onSettled(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    onLoad();

    getCurrentWindow()
      .onCloseRequested(async () => await cleanUp())
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch((e) => error(String(e)));

    return () => {
      cleanUp();
      disposed = true;
      unlisten?.();
    };
  });

  return (
    <Show when={towns[tracker.zone] || dev()}>
      <WidgetBase
        name="zone"
        anchor="bottom-center"
        hidden={guideHidden({
          fade: guideFade(),
          faded: faded(),
          interactive: !passthrough(),
          areaCode: tracker.zone,
        })}
        defaultPos={{ x: 20, y: 170 }}
        defaultWidth={450}
        defaultTransparency={25}
        transparencySlider
        extraPanel
        extraChildren={<ZoneEditor />}
        id="zone"
      >
        <div class={["ex-row px-3 py-1 text-shadow-lg", { "text-end": RTL() }]}>
          {`${towns[tracker.zone]} - Zone Level: ${tracker.zoneLevel}`}
        </div>

        <Show when={dev()}>
          <ZoneEditorSettings />
        </Show>

        <div
          id="zone-tasks"
          class="ex-row px-3 py-1 space-y-0.5 text-shadow-lg"
        >
          <For each={content().tasks} keyed={(task) => task.text}>
            {(task, i) => {
              const done = () => isTaskDone(task());
              const isLast = () => content().tasks.length - 1 === i();

              return (
                <div
                  class={[
                    "flex items-center justify-between gap-2",
                    { "flex-row-reverse": RTL() },
                    { hidden: done() && passthrough() },
                  ]}
                >
                  <div
                    class={[
                      "flex items-center gap-2",
                      { "flex-row-reverse": RTL() },
                    ]}
                  >
                    <Show
                      when={
                        !passthrough() &&
                        !task().show &&
                        !task().condition &&
                        !isLast()
                      }
                    >
                      <input
                        type="checkbox"
                        checked={done()}
                        class="checkbox checkbox-xs"
                        onChange={() => {
                          if (!done()) {
                            setFlag(task().text);
                          }
                          if (done()) {
                            removeFlag(task().text);
                          }
                        }}
                      />
                    </Show>
                    <div
                      class={[{ "line-through opacity-60": done() }]}
                      // oxlint-disable-next-line solid/no-innerhtml -- sanitized by safeHtml (DOMPurify)
                      innerHTML={safeHtml(task().text)}
                    />
                  </div>
                  <div
                    class={[
                      "select-none ml-5 text-[0.8em] flex flex-col",
                      { "line-through opacity-60": done() },
                      RTL() ? "text-left" : "text-right",
                    ]}
                    // oxlint-disable-next-line solid/no-innerhtml -- sanitized by safeHtml (DOMPurify)
                    innerHTML={safeHtml(task().reward ?? "")}
                  />
                </div>
              );
            }}
          </For>
        </div>

        <GuideControls />
      </WidgetBase>
    </Show>
  );
}
export { RTL };
