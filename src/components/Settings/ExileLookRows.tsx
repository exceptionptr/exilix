import {
  expbarOffset,
  fontOffset,
  setExpbarOffset,
  setFontOffset,
} from "@/lib/ExileTheme";

/** Text size (Exile UI's font offset) and the guide's gap above the exp bar. */
export function ExileLookRows() {
  return (
    <>
      <div class="flex items-center justify-between">
        <div class="flex flex-col">
          <span class="text-sm font-medium">Text size</span>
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
    </>
  );
}
