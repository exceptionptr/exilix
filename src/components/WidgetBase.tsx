import { passthrough } from "@/lib/Passthrough";
import { store } from "@/lib/Store";
import { JSX } from "@solidjs/web/jsx-runtime";
import { info } from "@tauri-apps/plugin-log";
import { createMemo, createSignal, onSettled, Show, untrack } from "solid-js";
import { autoWidgetWidth } from "./Settings/SettingsState";

type Pos = { x: number; y: number };
const MIN_WIDTH = 200;

export function WidgetBase(props: {
  name: string;
  defaultPos: Pos;
  defaultWidth: number;
  children: JSX.Element;
  extraPanel?: boolean;
  extraChildren?: JSX.Element;
  id?: string;
  startFromBottom?: boolean;
  /**
   * Fixed placement instead of a dragged position. "bottom-center" is where
   * Exile UI puts its act-tracker: centered on the monitor, growing upward
   * from the bottom edge (leveling tracker.ahk:3308-3311).
   */
  anchor?: "bottom-center";
  /** Hides the widget without unmounting it (Exile UI's fade). */
  hidden?: boolean;
  /** Shown under the panel, centered (the act-tracker's control box). */
  below?: JSX.Element;
}) {
  const [pos, setPos] = createSignal<Pos>(untrack(() => props.defaultPos));
  const [width, setWidth] = createSignal(untrack(() => props.defaultWidth));
  const [dragging, setDragging] = createSignal(false);
  let resizeState:
    { startX: number; startWidth: number; last: number } | undefined;
  let resizeFrame = 0;
  let offset: { x: number; y: number; last: Pos } | undefined;
  let container: HTMLDivElement | undefined;
  let frame = 0;

  const clamp = (v: number, min: number, max: number) =>
    Math.min(Math.max(v, min), Math.max(min, max));

  const keepInView = (p: Pos): Pos => ({
    x: clamp(p.x, 0, window.innerWidth - (container?.offsetWidth ?? 0)),
    y: clamp(p.y, 0, window.innerHeight - (container?.offsetHeight ?? 0)),
  });

  const onStart = (e: PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    offset = {
      x: e.clientX - shown().x,
      y: e.clientY - shown().y,
      last: shown(),
    };
    setDragging(true);
  };

  const onMove = (e: PointerEvent) => {
    if (!offset) return;
    offset.last = keepInView({
      x: e.clientX - offset.x,
      y: e.clientY - offset.y,
    });

    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (offset) setPos(offset.last);
      });
    }
  };

  const onEnd = () => {
    if (!offset) return;
    const last = offset.last;
    offset = undefined;
    setDragging(false);
    void save("Pos", last);
  };

  const onResizeStart = (e: PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    resizeState = {
      startX: e.clientX,
      startWidth: width(),
      last: width(),
    };
    setDragging(true);
  };

  const onResizeMove = (e: PointerEvent) => {
    if (!resizeState) return;
    const deltaX = e.clientX - resizeState.startX;
    const maxWidth = window.innerWidth - shown().x;

    resizeState.last = clamp(
      resizeState.startWidth + deltaX,
      MIN_WIDTH,
      maxWidth,
    );

    if (!resizeFrame) {
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        if (resizeState) setWidth(resizeState.last);
      });
    }
  };

  const onResizeEnd = () => {
    if (!resizeState) return;
    const last = resizeState.last;
    resizeState = undefined;
    if (resizeFrame) {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = 0;
    }
    setWidth(last);
    setDragging(false);
    void save("Width", last);
  };

  const save = async (suffix: "Pos" | "Width", value: unknown) => {
    await store.set(`${props.name}${suffix}`, value);
    await store.save();
  };

  const load = async () => {
    const [savedP, savedW] = await Promise.all([
      store.get<Pos>(`${props.name}Pos`),
      store.get<number>(`${props.name}Width`),
    ]);

    info(`${props.name} loaded pos: ${JSON.stringify(savedP)}`);

    if (savedP) setPos(savedP);
    if (savedW) {
      info(`saved width for ${props.name}: ${savedW}`);
      setWidth(savedW);
    }
  };

  onSettled(() => void load());

  // The overlay moves to the game's monitor (layer_shell.rs), which may be
  // smaller: draw the widget inside it, but keep the saved position so it
  // comes back on the larger monitor.
  const [viewport, setViewport] = createSignal(0);
  onSettled(() => {
    const onResize = () => setViewport((n) => n + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });
  const shown = createMemo(() => {
    viewport();
    return keepInView(pos());
  });

  return (
    <div
      ref={(el) => (container = el)}
      class={[
        "absolute flex gap-2",
        props.anchor ? "items-end" : "items-start",
        { "select-none": dragging() },
        { invisible: props.hidden },
      ]}
      style={
        props.anchor === "bottom-center"
          ? {
              left: "50%",
              // Above PoE2's experience bar (Exile UI's "exp-bar offset").
              bottom: "var(--ex-expbar-offset)",
              transform: "translateX(-50%)",
            }
          : { left: `${shown().x}px`, top: `${shown().y}px` }
      }
    >
      <div class="flex min-w-0 flex-col items-center">
        <div
          id={props.id}
          class="ex-panel relative min-w-0 h-auto"
          style={{
            width:
              !autoWidgetWidth() && !props.anchor ? `${width()}px` : undefined,
            "max-width": props.anchor ? "50vw" : undefined,
          }}
        >
          <Show when={!passthrough() && !props.anchor}>
            <div
              id="widget-move"
              class="relative cursor-move h-5 -mb-5 z-10 select-none text-base-100 hover:text-base-content/40 flex items-center justify-center"
              onPointerDown={onStart}
              onPointerMove={onMove}
              onPointerUp={onEnd}
              onPointerCancel={onEnd}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="h-5 w-5"
              >
                <circle cx="12" cy="9" r="1" />
                <circle cx="19" cy="9" r="1" />
                <circle cx="5" cy="9" r="1" />
                <circle cx="12" cy="15" r="1" />
                <circle cx="19" cy="15" r="1" />
                <circle cx="5" cy="15" r="1" />
              </svg>
            </div>

            <Show when={!autoWidgetWidth()}>
              <div
                onPointerDown={onResizeStart}
                onPointerMove={onResizeMove}
                onPointerUp={onResizeEnd}
                onPointerCancel={onResizeEnd}
                class="absolute right-0 top-0 h-full cursor-ew-resize z-10 select-none text-base-100 hover:text-base-content/40 flex items-center justify-center"
              >
                <svg
                  id="widget-resize-width"
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="lucide lucide-ellipsis-vertical preview-icon"
                >
                  <circle cx="12" cy="12" r="1" />
                  <circle cx="12" cy="5" r="1" />
                  <circle cx="12" cy="19" r="1" />
                </svg>
              </div>
            </Show>
          </Show>

          <div
            class={[
              "min-h-0 overflow-x-auto flex-1 max-h-230",
              { "select-none": dragging() },
            ]}
          >
            {props.children}
          </div>
        </div>
        {props.below}
      </div>

      <Show when={props.extraPanel}>
        <div class={["h-0", { "self-end": props.startFromBottom }]}>
          <div
            class={[
              "ex-panel relative h-auto",
              { "-translate-y-full": props.startFromBottom },
            ]}
          >
            <div
              class={[
                "min-h-0 overflow-x-auto flex-1 max-h-180",
                { "select-none": dragging() },
              ]}
            >
              {props.extraChildren}
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
}
