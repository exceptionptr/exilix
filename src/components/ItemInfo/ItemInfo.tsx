import { createEffect, For, Show } from "solid-js";
import { createShortcut } from "@/lib/Shortcut";
import { tracker } from "../Zone/utils/Tracker";
import {
  hideItemInfo,
  itemAnchor,
  itemCopy,
  itemInfo,
  scanItemInfo,
} from "./ItemInfoState";
import { priceTypes } from "./itemPrice";
import { PriceRow } from "./PriceRow";
import { placeTooltip } from "./placement";
import { MapInfoPanel } from "../MapInfo/MapInfo";
import type { ItemInfo as Item, ModGroup } from "./parse";
import {
  dividerColor,
  rollPercent,
  TIER_COLORS,
  tierColor,
  uniqueRollColor,
} from "./colors";
import basesJson from "@/assets/exile-ui/item-bases-2.json";
import dropsJson from "@/assets/exile-ui/item-drop-tiers-2.json";
import { exileJson } from "@/lib/ExileData";
import {
  averageRoll,
  baseCells,
  baseKind,
  dropTier,
  dropTierColorIndex,
  findBase,
  modIcon,
  type BaseKind,
  type Bases,
} from "./exile";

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

  return (
    <Show when={itemInfo()}>
      {(item) => (
        <Show
          when={item().itemClass === "Waystones"}
          fallback={<Tooltip item={item()} />}
        >
          <MapInfoPanel copy={itemCopy()} rarity={item().rarity} />
        </Show>
      )}
    </Show>
  );
}

/** Where the prefix/suffix and implicit dividers go (Exile UI order). */
const dividerBefore = (groups: ModGroup[], i: number) => {
  const g = groups[i]!;
  const prev = groups[i - 1];
  if (!prev) return false;
  if (prev.kind === "implicit" && g.kind !== "implicit") return true;
  return g.kind === "suffix" && prev.kind === "prefix";
};

const ICONS = import.meta.glob<string>("@/assets/exile-ui/item-info/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const icon = (name: string) =>
  ICONS[`/src/assets/exile-ui/item-info/${name}.png`] ?? "";

const bases = exileJson("item-bases-2.json", basesJson, (d) => d as Bases);
const drops = exileJson(
  "item-drop-tiers-2.json",
  dropsJson,
  (d) => d as Record<string, string>,
);

/** Exile UI's square icon cell. */
function IconCell(props: { name?: string }) {
  return (
    <div class="item-cell flex w-[1.6em] shrink-0 items-center justify-center">
      <Show when={props.name}>
        {(name) => <img class="h-[1.2em] w-auto" src={icon(name())} alt="" />}
      </Show>
    </div>
  );
}

/** A value cell with a bar behind the number (base stats, item level). */
function BarCell(props: { value: string; fill: number; best: boolean }) {
  return (
    <div class="item-cell relative w-[2.8em] shrink-0 text-center">
      <div
        class="absolute inset-y-0 left-0"
        style={{
          width: `${Math.max(0, Math.min(100, props.fill))}%`,
          "background-color": props.best ? TIER_COLORS[1] : "#404040",
        }}
      />
      <span class={["relative", { "text-black": props.best }]}>
        {props.value}
      </span>
    </div>
  );
}

function Tooltip(props: { item: Item }) {
  const unique = () => props.item.rarity === "Unique";
  const stackable = () => !unique() && priceTypes(props.item).length > 0;
  const entry = () => findBase(bases, props.item.itemClass, props.item.base);
  const kind = () => baseKind(entry());
  return (
    <div
      id="item-info"
      class="ex-panel ex-window fixed z-30 w-[27em] overflow-hidden"
      style={placeTooltip(itemAnchor(), window.innerWidth, window.innerHeight)}
    >
      <Show when={!unique() && !stackable()}>
        <div class="flex">
          <div class="item-cell flex-1 px-2 text-right">base</div>
          <For each={baseCells(entry())}>
            {(cell) => (
              <>
                <IconCell name={cell.icon} />
                <BarCell
                  value={`${cell.percent}%`}
                  fill={cell.percent}
                  best={cell.percent >= 100}
                />
              </>
            )}
          </For>
          <Show when={props.item.itemLevel}>
            {(ilvl) => (
              <>
                <IconCell name="ilvl" />
                <BarCell
                  value={String(ilvl())}
                  fill={((ilvl() - 65) / 19) * 100}
                  best={ilvl() >= 84}
                />
              </>
            )}
          </Show>
        </div>
      </Show>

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
            <Group group={group} unique={unique()} kind={kind()} />
          </>
        )}
      </For>

      <Show when={unique()}>
        <UniqueSummary item={props.item} />
      </Show>
      <Show when={stackable()}>
        <div class="item-cell px-2 text-center">{props.item.name}</div>
      </Show>
      <PriceRow item={props.item} />
    </div>
  );
}

const uniqueRolls = (item: Item) =>
  item.groups
    .filter((g) => g.kind !== "implicit")
    .flatMap((g) => g.lines)
    .flatMap((l): [number, number][] =>
      l.roll
        ? [[Math.abs(l.roll[1] - l.roll[0]), Math.abs(l.roll[2] - l.roll[0])]]
        : [],
    );

/** Exile UI's last unique row: drop tier and the average roll. */
function UniqueSummary(props: { item: Item }) {
  const tier = () => dropTier(drops, props.item.name);
  const tierColor = () => {
    const i = dropTierColorIndex(tier());
    return i < 0 ? "#ffffff" : TIER_COLORS[Math.min(i, 6)];
  };
  const rolls = () => uniqueRolls(props.item);
  const average = () => averageRoll(rolls());
  return (
    <div class="flex">
      <div class="item-cell flex-1" />
      <div
        class="item-cell px-2 text-center"
        style={{
          "background-color": tierColor(),
          color: tierColor() === "#ffffff" ? "#ff0000" : "#000",
        }}
      >
        {tier()} unique
      </div>
      <Show when={rolls().length > 1}>
        <UniqueRoll percent={average()} />
      </Show>
    </div>
  );
}

function Group(props: { group: ModGroup; unique: boolean; kind: BaseKind }) {
  const lines = () =>
    props.unique && props.group.kind !== "implicit"
      ? props.group.lines.filter((l) => l.roll)
      : props.group.lines;
  const showTier = () => !props.unique && props.group.kind !== "implicit";
  const modIconName = () =>
    modIcon(props.group.lines.map((l) => l.text).join("\n"), props.kind);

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
              <Show
                when={props.unique && props.group.kind !== "implicit"}
                fallback={
                  <Show when={!props.unique}>
                    <div class="item-cell w-[0.6em] shrink-0" />
                  </Show>
                }
              >
                <UniqueRoll percent={rollPercent(line.roll)} />
              </Show>
            </div>
          )}
        </For>
      </div>
      <Show when={!props.unique}>
        <Show
          when={showTier()}
          fallback={<div class="item-cell w-[2.5em] shrink-0" />}
        >
          <div
            class="item-cell flex w-[2.5em] shrink-0 items-center justify-center text-black"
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
        <IconCell name={modIconName()} />
      </Show>
    </div>
  );
}

function UniqueRoll(props: { percent: number }) {
  const color = () => uniqueRollColor(props.percent);
  return (
    <div
      class="item-cell w-[2.5em] shrink-0 text-center"
      style={{
        "background-color": color(),
        color: color() === "#ffffff" ? "#ff0000" : "#000",
      }}
    >
      {Math.round(props.percent)}
    </div>
  );
}
