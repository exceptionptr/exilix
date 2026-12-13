import { createEffect, For, Show } from "solid-js";
import { createShortcut } from "@/lib/Shortcut";
import { tracker } from "../Zone/utils/Tracker";
import {
  hideItemInfo,
  itemAnchor,
  itemInfo,
  scanItemInfo,
} from "./ItemInfoState";
import { placeTooltip } from "./placement";
import type { ItemInfo as Item, ModGroup } from "./parse";
import {
  dividerColor,
  rollPercent,
  tierColor,
  uniqueRollColor,
} from "./colors";

/**
 * Exile UI's item-info tooltip: each mod line with a bar showing where its
 * roll sits in the tier's range, and a tier cell colored T1 (best) to T6.
 */
export function ItemInfo() {
  createShortcut("itemInfo", "Control+D", false, scanItemInfo);

  // A new zone means the item is no longer on screen.
  createEffect(
    () => tracker.zone,
    () => hideItemInfo(),
  );

  return <Show when={itemInfo()}>{(item) => <Tooltip item={item()} />}</Show>;
}

/** Where the prefix/suffix and implicit dividers go (Exile UI order). */
const dividerBefore = (groups: ModGroup[], i: number) => {
  const g = groups[i]!;
  const prev = groups[i - 1];
  if (!prev) return false;
  if (prev.kind === "implicit" && g.kind !== "implicit") return true;
  return g.kind === "suffix" && prev.kind === "prefix";
};

function Tooltip(props: { item: Item }) {
  const unique = () => props.item.rarity === "Unique";
  return (
    <div
      id="item-info"
      class="ex-panel ex-window fixed z-30 w-[25em] overflow-hidden"
      style={placeTooltip(itemAnchor(), window.innerWidth, window.innerHeight)}
    >
      <div class="flex">
        <div class="item-cell flex-1 truncate px-2">
          {props.item.name}
          <Show when={props.item.base !== props.item.name}>
            <span class="ex-hint"> · {props.item.base}</span>
          </Show>
        </div>
        <Show when={props.item.itemLevel}>
          {(ilvl) => (
            <div
              class="item-cell relative w-[2.5em] text-center"
              title="item level"
            >
              <div
                class="absolute inset-y-0 left-0"
                style={{
                  width: `${Math.max(0, Math.min(1, (ilvl() - 65) / 19)) * 100}%`,
                  "background-color": ilvl() >= 84 ? "#00ff00" : "#404040",
                }}
              />
              <span class={["relative", { "text-black": ilvl() >= 84 }]}>
                {ilvl()}
              </span>
            </div>
          )}
        </Show>
      </div>

      <Show when={props.item.unidentified}>
        <div class="item-cell px-2 text-center">unidentified</div>
      </Show>

      <For each={props.item.groups}>
        {(group, i) => (
          <>
            <Show when={dividerBefore(props.item.groups, i())}>
              <div
                class="h-[0.15em]"
                style={{ "background-color": dividerColor(props.item) }}
              />
            </Show>
            <Group group={group} unique={unique()} />
          </>
        )}
      </For>
    </div>
  );
}

function Group(props: { group: ModGroup; unique: boolean }) {
  const lines = () =>
    props.unique && props.group.kind !== "implicit"
      ? props.group.lines.filter((l) => l.roll)
      : props.group.lines;
  const showTier = () => !props.unique && props.group.kind !== "implicit";

  return (
    <div class="flex">
      <div class="flex flex-1 flex-col">
        <For each={lines()}>
          {(line) => (
            <div class="flex">
              <div class="item-cell relative flex-1 px-1 text-center">
                <div
                  class="absolute inset-y-0 left-0"
                  style={{
                    width: `${rollPercent(line.roll)}%`,
                    "background-color": props.unique
                      ? "#994c00"
                      : line.roll
                        ? "#404040"
                        : "#303060",
                  }}
                />
                <span class="relative">{line.text}</span>
              </div>
              <Show when={props.unique && props.group.kind !== "implicit"}>
                <UniqueRoll percent={rollPercent(line.roll)} />
              </Show>
            </div>
          )}
        </For>
      </div>
      <Show when={showTier()}>
        <div
          class="item-cell flex w-[2.5em] items-center justify-center text-black"
          style={{
            "background-color": tierColor(
              props.group.tier,
              props.group.fractured,
            ),
          }}
          title={props.group.name}
        >
          {props.group.tier}
        </div>
      </Show>
    </div>
  );
}

function UniqueRoll(props: { percent: number }) {
  const color = () => uniqueRollColor(props.percent);
  return (
    <div
      class="item-cell w-[2.5em] text-center"
      style={{
        "background-color": color(),
        color: color() === "#ffffff" ? "#ff0000" : "#000",
      }}
    >
      {Math.round(props.percent)}
    </div>
  );
}
