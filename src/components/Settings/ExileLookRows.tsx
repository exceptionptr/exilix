import {
  expbarOffset,
  FONT_OFFSET_RANGE,
  fontOffset,
  setExpbarOffset,
  setFontOffset,
} from "@/lib/ExileTheme";
import {
  guideFade,
  guideFadeSeconds,
  setGuideFade,
  setGuideFadeSeconds,
} from "@/components/Zone/utils/Fade";
import { Show } from "solid-js";

/** Text size (Exile UI's font offset) and the guide's gap above the exp bar. */
export function ExileLookRows() {
  return (
    <>
      <div class="flex flex-col gap-1">
        <div class="flex items-baseline justify-between">
          <span class="text-sm font-medium">Text size</span>
          <span class="text-xs tabular-nums opacity-60">
            {fontOffset() > 0 ? `+${fontOffset()}` : fontOffset()}
          </span>
        </div>
        <input
          type="range"
          min={FONT_OFFSET_RANGE.min}
          max={FONT_OFFSET_RANGE.max}
          step="1"
          value={fontOffset()}
          class="range range-xs w-full"
          onInput={(e) => setFontOffset(Number(e.currentTarget.value))}
        />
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

      <div class="flex items-center justify-between">
        <div class="flex flex-col">
          <span class="text-sm font-medium">Fade guide</span>
          <span class="text-xs text-base-content/50">
            Hide the guide a few seconds after it changes (not in towns)
          </span>
        </div>
        <input
          type="checkbox"
          class="toggle toggle-sm"
          checked={guideFade()}
          onChange={(e) => setGuideFade(e.currentTarget.checked)}
        />
      </div>
      <Show when={guideFade()}>
        <div class="flex flex-col gap-1">
          <div class="flex items-baseline justify-between">
            <span class="text-sm font-medium">Fade after</span>
            <span class="text-xs tabular-nums opacity-60">
              {guideFadeSeconds()} s
            </span>
          </div>
          <input
            type="range"
            min="1"
            max="30"
            step="1"
            value={guideFadeSeconds()}
            class="range range-xs w-full"
            onInput={(e) => setGuideFadeSeconds(Number(e.currentTarget.value))}
          />
        </div>
      </Show>
    </>
  );
}
