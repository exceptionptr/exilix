import { Show } from "solid-js";
import { character } from "./utils/Character";
import { tracker } from "./utils/Tracker";
import { experience } from "./utils/Experience";

const COLOR = {
  lime: "text-[#00ff00]",
  orange: "text-[#ff8000]",
  fuchsia: "text-[#ff00ff]",
} as const;

/**
 * The row under the guide text, like Exile UI's act-tracker: character level
 * on the left, experience on the right (lime in the safe range, orange with
 * a penalty).
 */
export function GuideControls() {
  const exp = () =>
    experience(character.level, tracker.zoneLevel, tracker.zone);

  return (
    <Show when={exp()}>
      {(e) => (
        <div
          id="guide-controls"
          class="ex-row flex justify-between gap-6 px-3 py-0.5 text-[0.85em] text-shadow-lg">
          <span>lvl {character.level}</span>
          <span class={COLOR[e().color]}>{e().text}</span>
        </div>
      )}
    </Show>
  );
}
