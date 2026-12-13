import { applyKwinRule, kwinBusy, kwinError } from "@/lib/KWin";
import { Show } from "solid-js";
import { Section } from "../ui/Ex";

/** Offered on KDE Wayland when the layer-shell overlay is not available. */
export function KWinRuleCard() {
  return (
    <Section title="kde window rule (recommended)">
      <span class="ex-hint">
        without gtk-layer-shell, the game can cover the overlay on kde plasma
        wayland. a window rule keeps waystone above other windows. remove it in
        system settings, window rules.
      </span>
      <Show when={kwinError()}>
        <span class="text-[#ff4040]">{kwinError()}</span>
      </Show>
      <div>
        <button
          type="button"
          class="ex-button"
          disabled={kwinBusy()}
          onClick={() => void applyKwinRule()}
        >
          {kwinBusy() ? "applying…" : "apply rule"}
        </button>
      </div>
    </Section>
  );
}
