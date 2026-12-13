import { createEffect, createSignal, For, onSettled, Show } from "solid-js";
import { WidgetBase } from "../WidgetBase";
import { initTracker, stopTracker, tracker } from "./utils/Tracker";
import { initCharacterTracker, stopCharacterTracker } from "./utils/Character";
import { GuideControls } from "./GuideControls";
import { guideFade, guideFadeSeconds, guideHidden } from "./utils/Fade";
import {
  actOf,
  findArea,
  lineVisible,
  parseLine,
  showBullets,
  type Part,
} from "./utils/ExileGuide";
import {
  areas,
  guideLines,
  guideOptions,
  guidePage,
  hints,
  initGuide,
} from "./utils/GuideState";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { error } from "@tauri-apps/plugin-log";
import { dev, RTL } from "../Settings/SettingsState";
import { createPersistedSignal } from "@/lib/PersistedSignal";
import { passthrough } from "@/lib/Passthrough";

export const [showZone, setShowZone, hydrateZone] = createPersistedSignal(
  "showZone",
  false,
  true,
);

/** Exile UI's act-tracker icons (img/GUI/leveling tracker, MIT). */
const ICONS = import.meta.glob<string>("@/assets/exile-ui/icons/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const icon = (name: string) =>
  ICONS[`/src/assets/exile-ui/icons/${name}.png`] ?? "";

const textOf = (p: Part) => (p.kind === "text" ? p : { text: "", color: "" });
const imgOf = (p: Part) => (p.kind === "img" ? p.name : "");

function GuideLine(props: { line: string; bullets: boolean }) {
  const parsed = () =>
    parseLine(props.line, {
      areas,
      currentAct: actOf(areas, tracker.zone),
      hints,
    });
  return (
    <div
      class={[
        "flex items-center whitespace-pre",
        { "text-[0.85em]": parsed().hint, "flex-row-reverse": RTL() },
      ]}
    >
      <Show when={props.bullets}>
        <Show
          when={!parsed().hint}
          fallback={<span class="inline-block w-[0.6em]" />}
        >
          <img
            class="h-[1.1em] w-auto"
            src={icon(parsed().optional ? "bullet_plus" : "bullet_diamond")}
            alt=""
          />
        </Show>
      </Show>
      <For each={parsed().parts} keyed={false}>
        {(part) => (
          <Show
            when={part().kind === "img"}
            fallback={
              <span style={{ color: textOf(part()).color }}>
                {textOf(part()).text}
              </span>
            }
          >
            <img
              class="mx-[0.2em] h-[1.1em] w-auto"
              src={icon(imgOf(part()))}
              alt={imgOf(part())}
            />
          </Show>
        )}
      </For>
    </div>
  );
}

export function Zone() {
  // Exile UI's fade: restart the timer whenever the guide changes.
  const [faded, setFaded] = createSignal(false);
  createEffect(
    () => [tracker.zone, guidePage(), guideFade(), guideFadeSeconds()] as const,
    ([, , fade, seconds]) => {
      setFaded(false);
      if (!fade) return;
      const timer = setTimeout(() => setFaded(true), seconds * 1000);
      return () => clearTimeout(timer);
    },
  );

  const visible = () => {
    const lines = guideLines();
    return lines
      .map((_, i) => i)
      .filter((i) => lineVisible(lines, i, guideOptions()));
  };
  const bullets = () => showBullets(guideLines(), visible());

  const cleanUp = async () => {
    await stopTracker();
    await stopCharacterTracker();
  };

  onSettled(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    initTracker();
    initCharacterTracker();
    initGuide();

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
    <Show when={findArea(areas, tracker.zone) || dev()}>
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
        id="zone"
        below={<GuideControls />}
      >
        <div id="zone-tasks" class="ex-row px-3 py-1 text-shadow-lg">
          <For each={visible()}>
            {(i) => <GuideLine line={guideLines()[i]} bullets={bullets()} />}
          </For>
        </div>
      </WidgetBase>
    </Show>
  );
}
export { RTL };
