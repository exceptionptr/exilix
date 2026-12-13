import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import {
  initSessionTracker,
  loadSession,
  saveSession,
  session,
  stopSessionTracker,
  type Session,
} from "./SessionsState";
import { WidgetBase } from "../WidgetBase";
import { passthrough } from "@/lib/Passthrough";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { error } from "@tauri-apps/plugin-log";
import { createPersistedSignal } from "@/lib/PersistedSignal";

export const [showSession, setShowSession, hydrateSession] =
  createPersistedSignal("showSession", false, true);

const fmtTime = (ms: number) =>
  ms
    ? new Date(ms).toLocaleTimeString([], {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "—";

export const fmtDuration = (start: number, end: number) => {
  if (!end) return "—";
  const secs = Math.max(0, Math.round((end - start) / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;

  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
};

export const playtime = (s: Session[]) => {
  return s.reduce((sum, s) => sum + (s.end ? s.end - s.start : 0), 0);
};

export function Session() {
  const onLoad = async () => {
    await loadSession().then(() => initSessionTracker());
  };

  const cleanUp = async () => {
    await saveSession();
    stopSessionTracker();
  };

  onSettled(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    void onLoad();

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

  const total = createMemo(() => playtime(session()));

  return (
    <Show when={session().length}>
      <WidgetBase
        id="session"
        name="session"
        defaultPos={{ x: 235, y: 850 }}
        defaultWidth={200}
        extraPanel
        extraChildren={<TimeTable />}
        startFromBottom={true}
      >
        <div class="flex items-baseline justify-between gap-4 px-3 py-1 pr-8">
          <span>play time</span>
          <span class="tabular-nums">{fmtDuration(0, total())}</span>
        </div>

        <TimeTableSettings />
      </WidgetBase>
    </Show>
  );
}

const [showTimesTable, setShowTimesTable] = createSignal(false);

export function TimeTableSettings() {
  return (
    <Show when={!passthrough()}>
      <div
        class={[
          "absolute top-1 right-5 z-11 h-5 w-1 cursor-pointer p-1 text-white/50 transition-colors hover:text-ex-gold",
        ]}
        onMouseDown={() => setShowTimesTable((s) => !s)}
      >
        <Show when={!showTimesTable()}>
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
            class="lucide lucide-square-chevron-right preview-icon"
          >
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="m10 8 4 4-4 4" />
          </svg>
        </Show>
        <Show when={showTimesTable()}>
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
            class="lucide lucide-square-chevron-left preview-icon"
          >
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="m14 16-4-4 4-4" />
          </svg>
        </Show>
      </div>
    </Show>
  );
}

export function TimeTable() {
  return (
    <Show when={showTimesTable()}>
      <div
        class={{
          hidden: passthrough(),
        }}
      >
        <div class="flex flex-col gap-1 px-3 py-2">
          <h2 class="ex-heading">sessions</h2>

          <Show
            when={session().length > 0}
            fallback={<p class="ex-hint">no sessions yet. enter an area.</p>}
          >
            <table class="w-full border-separate border-spacing-x-3 border-spacing-y-1">
              <thead>
                <tr class="ex-hint text-left">
                  <th class="font-normal">start</th>
                  <th class="font-normal">end</th>
                  <th class="text-right font-normal">duration</th>
                </tr>
              </thead>
              <tbody>
                <For each={session().slice().reverse()}>
                  {(s) => (
                    <tr>
                      <td>
                        <div>{s.startZone}</div>
                        <div class="ex-hint">{fmtTime(s.start)}</div>
                      </td>
                      <td>
                        <div>{s.endZone || "—"}</div>
                        <div class="ex-hint">{fmtTime(s.end)}</div>
                      </td>
                      <td class="text-right tabular-nums">
                        {fmtDuration(s.start, s.end)}
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </Show>
        </div>
      </div>
    </Show>
  );
}
