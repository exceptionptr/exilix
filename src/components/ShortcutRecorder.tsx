import { Show } from "solid-js";
import { formatForDisplay } from "@tanstack/hotkeys";
import { createHotkeyRecorder } from "@/lib/Hotkeys";
import { shortcuts, updateShortcut } from "@/lib/Shortcut";

export function ShortcutRecorder(props: { name: string; description: string }) {
  const shortcut = () => shortcuts[props.name];
  const recorder = createHotkeyRecorder({
    onRecord: (hotkey) => updateShortcut(props.name, formatForDisplay(hotkey)),
  });

  return (
    <div class="flex items-center justify-between gap-4">
      <span>{props.description}</span>
      <div class="flex shrink-0 items-center gap-2">
        <span class="ex-input font-mono text-[0.85em] normal-case">
          {recorder.isRecording() ? "press keys…" : shortcut()}
        </span>
        <button
          type="button"
          class="ex-button"
          data-keyboard
          onClick={recorder.startRecording}
          disabled={recorder.isRecording()}
        >
          change
        </button>
        <Show when={recorder.isRecording()}>
          <button
            type="button"
            class="ex-button"
            onClick={recorder.cancelRecording}
          >
            cancel
          </button>
        </Show>
      </div>
    </div>
  );
}
