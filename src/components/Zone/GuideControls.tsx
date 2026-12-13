import { Show } from "solid-js";
import { character } from "./utils/Character";
import { removeFlag, setFlag, tracker } from "./utils/Tracker";
import { experience } from "./utils/Experience";
import { content, isTaskDone } from "./utils/Content";

const COLOR = {
  gold: "text-ex-gold",
  orange: "text-[#ff8000]",
  fuchsia: "text-[#ff00ff]",
} as const;

/** Tasks the user can tick: not conditional, and not the last step. */
const checkable = () => {
  const tasks = content().tasks;
  return tasks.filter(
    (t, i) => !t.show && !t.condition && i < tasks.length - 1,
  );
};

const forward = () => {
  const next = checkable().find((t) => !isTaskDone(t));
  if (next) setFlag(next.text);
};

const back = () => {
  const last = checkable()
    .slice()
    .reverse()
    .find((t) => isTaskDone(t));
  if (last) removeFlag(last.text);
};

/**
 * Exile UI's act-tracker control box under the guide: level | < | > |
 * experience (gold in the safe range, orange with a penalty, fuchsia when
 * behind the next zone). The arrows tick guide steps; like everything in
 * the overlay they are clickable in edit mode.
 */
export function GuideControls() {
  const exp = () =>
    experience(character.level, tracker.zoneLevel, tracker.zone);

  return (
    <div
      id="guide-controls"
      class="ex-panel -mt-px flex items-stretch rounded-t-none text-[0.85em]"
    >
      <span class="min-w-[5em] px-2 text-center">
        <Show when={character.level}>lvl {character.level}</Show>
      </span>
      <button
        type="button"
        class="border-x border-ex-button px-2 hover:text-ex-gold"
        title="previous step"
        onClick={back}
      >
        &lt;
      </button>
      <button
        type="button"
        class="border-r border-ex-button px-2 hover:text-ex-gold"
        title="next step"
        onClick={forward}
      >
        &gt;
      </button>
      <span class="min-w-[5em] px-2 text-center">
        <Show when={exp()}>
          {(e) => <span class={COLOR[e().color]}>{e().text}</span>}
        </Show>
      </span>
    </div>
  );
}
