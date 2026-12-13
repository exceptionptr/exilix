import { Show } from "solid-js";
import { character } from "./utils/Character";
import { tracker } from "./utils/Tracker";
import { experience } from "./utils/Experience";
import { findArea, recommendationText } from "./utils/ExileGuide";
import {
  areas,
  guideBack,
  guideForward,
  guideRecommend,
  targetAreaLevel,
} from "./utils/GuideState";

const COLOR = {
  gold: "text-ex-gold",
  orange: "text-[#ff8000]",
  fuchsia: "text-[#ff00ff]",
} as const;

/**
 * Exile UI's act-tracker control box under the guide: level recommendation |
 * < | > | experience (gold in the safe range, orange with a penalty,
 * fuchsia when behind the area the guide leads to). The arrows turn guide
 * pages; like every overlay button they are clickable in edit mode.
 */
export function GuideControls() {
  const exp = () =>
    experience(
      character.level,
      tracker.zoneLevel,
      tracker.zone,
      targetAreaLevel(),
    );
  const recommendation = () => {
    const r = findArea(areas, tracker.zone)?.recommendation;
    return guideRecommend() && r && character.level
      ? recommendationText(r, character.level)
      : "";
  };

  return (
    <div
      id="guide-controls"
      class="ex-panel -mt-px flex items-stretch rounded-t-none text-[0.85em]"
    >
      <span class="min-w-[5em] px-2 text-center">{recommendation()}</span>
      <button
        type="button"
        class="border-x border-ex-button px-2 hover:text-ex-gold"
        title="previous page"
        onClick={guideBack}
      >
        &lt;
      </button>
      <button
        type="button"
        class="border-r border-ex-button px-2 hover:text-ex-gold"
        title="next page"
        onClick={guideForward}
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
