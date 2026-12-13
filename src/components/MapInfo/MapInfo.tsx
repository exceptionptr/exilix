import { For, Show } from "solid-js";
import { itemAnchor } from "../ItemInfo/ItemInfoState";
import { mapInfoDb, mapInfoMods } from "./MapInfoState";
import {
  panelGroups,
  parseWaystone,
  RANK_COLORS,
  revivesColor,
  spectrum,
} from "./waystone";

const ICONS = import.meta.glob<string>("@/assets/exile-ui/map-info/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
const icon = (type: string) =>
  ICONS[
    `/src/assets/exile-ui/map-info/${type === "player" ? "player_2" : type}.png`
  ] ?? "";

/**
 * Exile UI's PoE2 map-info panel for a waystone: its mods grouped by type
 * and coloured by the rank you gave them, the waystone's stats, and a bar
 * with one segment per mod. Opens below the mouse.
 */
export function MapInfoPanel(props: { copy: string; rarity: string }) {
  const map = () => parseWaystone(props.copy, mapInfoDb);
  const groups = () => panelGroups(map(), mapInfoDb, mapInfoMods());
  const supported = () =>
    props.rarity !== "Normal" && props.rarity !== "Unique";
  const at = () => itemAnchor();

  return (
    <div
      id="map-info"
      class="ex-panel ex-window fixed z-30 overflow-hidden"
      style={
        at()
          ? {
              left: `${at()!.x}px`,
              top: `calc(${at()!.y}px + 4vh)`,
              transform: "translateX(-50%)",
            }
          : { left: "50%", top: "8vh", transform: "translateX(-50%)" }
      }
    >
      <Show
        when={supported()}
        fallback={
          <div class="item-cell px-2 text-[#ff0000]">
            map-info: not for normal and unique waystones
          </div>
        }
      >
        <For each={groups()}>
          {(group) => (
            <div class="flex">
              <img
                class="item-cell w-[2.4em] shrink-0 object-cover"
                src={icon(group.type)}
                alt={group.type}
              />
              <div class="flex flex-1 flex-col">
                <For each={group.mods}>
                  {(mod) => (
                    <div
                      class={[
                        "item-cell px-2 whitespace-pre",
                        { "line-through": mod.hidden },
                      ]}
                      style={{
                        color: RANK_COLORS[mod.rank],
                      }}
                    >
                      {mod.text}
                    </div>
                  )}
                </For>
              </div>
            </div>
          )}
        </For>
        <Show when={map().mods > 0}>
          <div class="flex flex-col items-center gap-px px-2 pt-1 pb-1.5">
            <div class="flex">
              <For
                each={[
                  `${map().mods}x`,
                  `${map().rarity}r`,
                  `${map().packSize}p`,
                  `${map().monsterRarity}r`,
                  `${map().monsterEffect}e`,
                ]}
              >
                {(cell) => (
                  <div class="item-cell min-w-[3.2em] px-1 text-center">
                    {cell}
                  </div>
                )}
              </For>
            </div>
            <div class="flex">
              <div class="item-cell min-w-[3.2em] px-1 text-center">
                {map().waystones}w
              </div>
              <div
                class="item-cell min-w-[3.2em] px-1 text-center"
                style={{ color: revivesColor(map().revives) }}
              >
                {map().revives} rips
              </div>
            </div>
            <div class="mt-1 flex">
              <For each={spectrum(groups())}>
                {(seg) => (
                  <div
                    class={[
                      "h-[0.35em] w-[1.6em]",
                      { "border border-black": seg.hidden },
                    ]}
                    style={{ "background-color": seg.color }}
                  />
                )}
              </For>
            </div>
          </div>
        </Show>
      </Show>
    </div>
  );
}
