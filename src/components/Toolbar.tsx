import { panelOpacity, setPanelOpacity } from "@/lib/ExileTheme";
import { setShowSettings, showSettings } from "./Settings/SettingsState";

/**
 * The overlay's toolbar, top left while the overlay is interactive: opens
 * Settings and sets the background opacity shared by every widget.
 */
export function Toolbar() {
  return (
    <div
      id="toolbar"
      class="ex-panel fixed top-2 left-2 z-50 flex items-center gap-3 px-2 py-1"
    >
      <button
        type="button"
        title="Settings"
        class={[
          "flex items-center rounded p-0.5 hover:text-[#00ff00]",
          { "text-[#00ff00]": showSettings() },
        ]}
        onClick={() => setShowSettings(!showSettings())}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-[1.1em] w-[1.1em]"
        >
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>

      <label class="flex items-center gap-2" title="Widget background opacity">
        <span>opacity</span>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={panelOpacity()}
          class="range range-xs w-32"
          onInput={(e) => setPanelOpacity(Number(e.currentTarget.value))}
        />
        <span class="tabular-nums w-[2.5em] text-right">{panelOpacity()}%</span>
      </label>
    </div>
  );
}
