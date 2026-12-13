import { For } from "solid-js";
import {
  EXILE_THEMES,
  exileTheme,
  expbarOffset,
  fontOffset,
  setExileTheme,
  setExpbarOffset,
  setFontOffset,
  type ExileThemeName,
} from "@/lib/ExileTheme";

const THEMES = Object.keys(EXILE_THEMES) as ExileThemeName[];

/** Exile UI's look settings: theme, font size and the guide's exp-bar gap. */
export function ExileLookCard() {
  return (
    <section class="flex flex-col gap-4 rounded-box border border-base-content/10 bg-base-100/40 p-4">
      <header>
        <h3 class="text-xs font-semibold uppercase tracking-wider opacity-60">
          Exile UI look
        </h3>
      </header>

        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium">Theme</span>
          <div class="flex gap-2">
            <For each={THEMES}>
              {(name) => (
                <button
                  type="button"
                  class={[
                    "btn btn-xs border-2",
                    exileTheme() === name
                      ? "border-[#00ff00]"
                      : "border-transparent",
                  ]}
                  style={{
                    "background-color": EXILE_THEMES[name].button,
                    color: "#fff",
                  }}
                  onClick={() => setExileTheme(name)}
                >
                  {name}
                </button>
              )}
            </For>
          </div>
        </div>

        <div class="flex items-center justify-between">
          <div class="flex flex-col">
            <span class="text-sm font-medium">Font size</span>
            <span class="text-xs text-base-content/50">
              Points added to the size for your screen height
            </span>
          </div>
          <div class="join">
            <button
              type="button"
              class="btn btn-xs join-item"
              onClick={() => setFontOffset(fontOffset() - 1)}
            >
              −
            </button>
            <span class="btn btn-xs join-item pointer-events-none tabular-nums">
              {fontOffset() > 0 ? `+${fontOffset()}` : fontOffset()}
            </span>
            <button
              type="button"
              class="btn btn-xs join-item"
              onClick={() => setFontOffset(fontOffset() + 1)}
            >
              +
            </button>
          </div>
        </div>

        <div class="flex flex-col gap-1">
          <div class="flex items-baseline justify-between">
            <span class="text-sm font-medium">Guide above experience bar</span>
            <span class="text-xs tabular-nums opacity-60">
              {expbarOffset().toFixed(1)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="10"
            step="0.1"
            value={expbarOffset()}
            class="range range-xs w-full"
            onInput={(e) => setExpbarOffset(Number(e.currentTarget.value))}
          />
        </div>
    </section>
  );
}
