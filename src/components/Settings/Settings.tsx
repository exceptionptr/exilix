import { filePath, selectFile } from "@/lib/File";
import {
  importBuildFiles,
  plannerDir,
  plannerResult,
  showPlannerDir,
} from "@/lib/BuildPlanner";
import {
  checkUpdates,
  installUpdate,
  lookForUpdate,
  openReleasePage,
  setCheckUpdates,
  updateState,
} from "@/lib/Updates";
import {
  autoData,
  dataInUse,
  dataSaved,
  lookForData,
  lookingForData,
  setAutoData,
} from "@/lib/ExileData";
import {
  createMemo,
  createSignal,
  For,
  Match,
  onSettled,
  Show,
  Switch,
} from "solid-js";
import { ShortcutRecorder } from "../ShortcutRecorder";
import {
  character,
  resetCharacter,
  setCharacterName,
} from "../Zone/utils/Character";
import { setShowZone, showZone } from "../Zone/Zone";
import {
  searchStrings,
  setSearchStrings,
  setShowSearchStrings,
  showSearchStrings,
  type SearchString,
} from "../SearchStrings/SearchStringsState";
import {
  mapInfoDb,
  mapInfoMods,
  setModRank,
  setModShown,
} from "../MapInfo/MapInfoState";
import { modSetting, RANK_COLORS } from "../MapInfo/waystone";
import {
  DEFAULT_LAYOUT_KEYS,
  DEFAULT_RESET_KEYS,
} from "../ActDecoder/digitKeys";
import {
  actDecoderSize,
  layoutKeys,
  resetKeys,
  setLayoutKeys,
  setResetKeys,
  setActDecoderSize,
  setShowActDecoder,
  showActDecoder,
  autoOpen,
  setAutoOpen,
  SIZE_MAX,
  SIZE_MIN,
} from "../ActDecoder/ActDecoderState";
import {
  leagues,
  loadLeagues,
  priceLeague,
  priceUnit,
  setPriceLeague,
  setPriceUnit,
} from "@/lib/PoeNinja";
import { PRICE_UNITS } from "@/lib/Prices";
import {
  setShowStashNinja,
  showStashNinja,
} from "../StashNinja/StashNinjaState";
import { enablePassthrough } from "@/lib/Passthrough";
import {
  autoWidgetWidth,
  dev,
  RTL,
  setAutoWidgetWidth,
  setDev,
  setRTL,
  setShowSettings,
  showSettings,
} from "./SettingsState";
import { resetTracker } from "../Zone/utils/Tracker";
import {
  guideLeagueStart,
  guideOptionals,
  guideRecommend,
  resetGuide,
  setGuideLeagueStart,
  setGuideOptionals,
  setGuideRecommend,
} from "../Zone/utils/GuideState";
import { store } from "@/lib/Store";
import { invoke } from "@tauri-apps/api/core";
import { error } from "@tauri-apps/plugin-log";
import { relaunch } from "@tauri-apps/plugin-process";
import {
  activeProfile,
  saveProfile,
  loadProfile,
  profiles,
  removeProfile,
} from "@/lib/Profiles";
import { checkKwinRule, offerKwin } from "@/lib/KWin";
import { KWinRuleCard } from "./KWinRuleCard";
import {
  expbarOffset,
  FONT_OFFSET_RANGE,
  fontOffset,
  setExpbarOffset,
  setFontOffset,
} from "@/lib/ExileTheme";
import {
  guideFade,
  guideFadeSeconds,
  setGuideFade,
  setGuideFadeSeconds,
} from "../Zone/utils/Fade";
import { onlyOverGame, setOnlyOverGame } from "@/lib/GameInFront";
import { hasKdePanels, hidePanels, setHidePanels } from "@/lib/KdePanels";
import { ConfirmButton, Row, Section, Slider, Toggle } from "../ui/Ex";
import { setShowItemInfo, showItemInfo } from "../ItemInfo/ItemInfoState";

/** Left column: general, one page per widget, then profiles. */
const PAGES = [
  { id: "general", label: "general" },
  { id: "act-tracker", label: "act-tracker", widget: true },
  { id: "act-decoder", label: "act-decoder", widget: true },
  { id: "item-info", label: "item-info", widget: true },
  { id: "map-info", label: "map-info", widget: true },
  { id: "search-strings", label: "search-strings", widget: true },
  { id: "stash-ninja", label: "stash-ninja", widget: true },
  { id: "profiles", label: "profiles" },
] as const;

type PageId = (typeof PAGES)[number]["id"];

export function Settings() {
  const [page, setPage] = createSignal<PageId>("general");

  const saveAndClose = () => {
    setShowSettings(false);
    enablePassthrough();
  };

  const escape = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    saveAndClose();
  };

  onSettled(() => {
    void checkKwinRule();

    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  });

  return (
    <div
      class={[
        "ex-panel ex-window absolute top-1/2 left-1/2 z-20 flex h-[min(780px,calc(100dvh-2rem))] w-[min(960px,95vw)] -translate-x-1/2 -translate-y-1/2 select-none flex-col overflow-hidden",
        { hidden: !showSettings() },
      ]}
    >
      <header class="ex-row flex shrink-0 items-center justify-between px-4 py-1.5">
        <h2 class="text-ex-gold">exilix settings</h2>
        <span class="ex-hint">esc to close</span>
      </header>

      <div class="flex min-h-0 flex-1">
        <nav class="flex w-44 shrink-0 flex-col gap-0.5 border-r border-ex-button p-2">
          <For each={PAGES}>
            {(item) => (
              <>
                <Show when={item.id === "act-tracker"}>
                  <span class="ex-hint mt-2 px-2">widgets</span>
                </Show>
                <Show when={item.id === "profiles"}>
                  <span class="mt-2" />
                </Show>
                <button
                  type="button"
                  aria-current={page() === item.id ? "page" : undefined}
                  class={["ex-nav-item", { "ml-2": "widget" in item }]}
                  onClick={() => setPage(item.id)}
                >
                  {item.label}
                </button>
              </>
            )}
          </For>
        </nav>

        <div class="settings-scroll min-h-0 flex-1 overflow-y-auto p-4">
          <div class="flex max-w-xl flex-col gap-5">
            <Switch>
              <Match when={page() === "general"}>
                <GeneralPage />
              </Match>
              <Match when={page() === "act-tracker"}>
                <ActTrackerPage />
              </Match>
              <Match when={page() === "act-decoder"}>
                <ActDecoderPage />
              </Match>
              <Match when={page() === "item-info"}>
                <ItemInfoPage />
              </Match>
              <Match when={page() === "map-info"}>
                <MapInfoPage />
              </Match>
              <Match when={page() === "search-strings"}>
                <SearchStringsPage />
              </Match>
              <Match when={page() === "stash-ninja"}>
                <StashNinjaPage />
              </Match>
              <Match when={page() === "profiles"}>
                <ProfilesPage />
              </Match>
            </Switch>
          </div>
        </div>
      </div>

      <footer class="ex-row flex shrink-0 items-center justify-between gap-3 px-4 py-1.5">
        <p class="ex-hint">
          not affiliated with or endorsed by grinding gear games
        </p>
        <div class="flex items-center gap-3">
          <Show when={!filePath()}>
            <span class="ex-hint">select your client.txt to continue</span>
          </Show>
          <button
            type="button"
            class="ex-button"
            disabled={!filePath()}
            onClick={saveAndClose}
          >
            close
          </button>
        </div>
      </footer>
    </div>
  );
}

const isClientTxt = (path: string) => /(^|[\\/])Client\.txt$/.test(path);

function GeneralPage() {
  return (
    <>
      <Section title="overlay">
        <ShortcutRecorder name="overlay" description="edit mode on/off" />
        <Toggle
          label="only over the game"
          description="hide while another window, like discord or a browser, is in front. edit mode always shows"
          checked={onlyOverGame()}
          onChange={setOnlyOverGame}
        />
        <Show when={hasKdePanels()}>
          <Toggle
            label="hide kde panels while typing"
            description="kde shows its panel above the game while you type in exilix. this sets your panels to auto-hide until you are done, then puts your setting back"
            checked={hidePanels()}
            onChange={setHidePanels}
          />
        </Show>
      </Section>

      <Show when={offerKwin()}>
        <KWinRuleCard />
      </Show>

      <Section title="game">
        <div class="flex flex-col gap-1">
          <span>client.txt</span>
          <div class="flex gap-2">
            <input
              type="text"
              class="ex-input min-w-0 flex-1 truncate font-mono text-[0.8em]"
              placeholder="Client.txt location"
              value={filePath()}
              readonly
            />
            <button type="button" class="ex-button" onClick={selectFile}>
              browse
            </button>
          </div>
          <Show when={!isClientTxt(filePath())}>
            <span class="ex-hint text-[#ff8000]">
              locate client.txt to enable the overlay
            </span>
          </Show>
        </div>
      </Section>

      <BuildPlannerSection />

      <Section title="look">
        <Slider
          label="text size"
          description="points around the size for your screen height"
          value={fontOffset()}
          min={FONT_OFFSET_RANGE.min}
          max={FONT_OFFSET_RANGE.max}
          format={(v) => (v > 0 ? `+${v}` : `${v}`)}
          onInput={setFontOffset}
        />
        <Toggle
          label="automatic widget width"
          description="widgets size themselves to their content"
          checked={autoWidgetWidth()}
          onChange={setAutoWidgetWidth}
        />
        <span class="ex-hint">
          background opacity: toolbar, top left in edit mode
        </span>
      </Section>

      <UpdateSection />

      <Section title="application">
        <Toggle
          label="developer options"
          description="debugging"
          checked={dev()}
          onChange={setDev}
        />
        <div class="flex items-center gap-3">
          <button
            class="ex-button"
            onClick={() =>
              void invoke("open_log_folder").catch((e) =>
                error(`log folder: ${String(e)}`),
              )
            }
          >
            open log folder
          </button>
          <span class="ex-hint">
            for bug reports: attach Exilix.log from there
          </span>
        </div>
        <div>
          <ConfirmButton
            label="factory reset all data"
            question="erase all data and restart?"
            confirm="erase"
            onConfirm={() => store.clear().then(() => relaunch())}
          />
        </div>
      </Section>
    </>
  );
}

function UpdateSection() {
  const manual = () => {
    const s = updateState();
    return s.step === "available" && s.manual;
  };
  const message = () => {
    const s = updateState();
    switch (s.step) {
      case "checking":
        return "looking for a new version";
      case "latest":
        return "this is the newest version";
      case "source":
        return "this copy was built from source and does not update itself";
      case "available":
        return s.manual
          ? `version ${s.version} is out. update with your aur helper (yay -Syu) or pacman`
          : `version ${s.version} is out. installing restarts exilix`;
      case "installing":
        return `installing version ${s.version}`;
      case "failed":
        return `update failed: ${s.reason}`;
      default:
        return "";
    }
  };
  return (
    <Section title="updates">
      <Toggle
        label="look for updates at start"
        description="asks github for the newest release. nothing is installed without a click"
        checked={checkUpdates()}
        onChange={setCheckUpdates}
      />
      <div class="flex items-center gap-3">
        <Show
          when={updateState().step === "available"}
          fallback={
            <button class="ex-button" onClick={() => void lookForUpdate()}>
              look now
            </button>
          }
        >
          <button
            class="ex-button"
            onClick={() =>
              void (manual() ? openReleasePage() : installUpdate())
            }
          >
            {manual() ? "open the download page" : "install and restart"}
          </button>
        </Show>
        <span class="ex-hint">{message()}</span>
      </div>
      <Toggle
        label="keep exile ui's data current"
        description="the campaign guide, item and map mods and stash layouts come from exile ui. a check every night brings its changes here without a new exilix version. new data is signed, tested and used from the next start"
        checked={autoData()}
        onChange={setAutoData}
      />
      <div class="flex items-center gap-3">
        <Show
          when={dataSaved()}
          fallback={
            <button
              class="ex-button"
              disabled={lookingForData()}
              onClick={() => void lookForData()}
            >
              look now
            </button>
          }
        >
          <button class="ex-button" onClick={() => void relaunch()}>
            restart now
          </button>
        </Show>
        <span class="ex-hint">
          {dataSaved()
            ? `data of ${dataSaved()} saved, used after a restart`
            : lookingForData()
              ? "looking for newer data"
              : `data in use: ${dataInUse()}`}
        </span>
      </div>
    </Section>
  );
}

/**
 * Copies .build files (PoB2's export for the game's BuildPlanner) into the
 * BuildPlanner folder in the game's prefix, found from the Client.txt path.
 */
function BuildPlannerSection() {
  const dir = createMemo(() => plannerDir(filePath()));
  return (
    <Section title="build planner">
      <span class="ex-hint">
        path of building 2 exports .build files for the game's build planner,
        which shows the passive tree path, gems and items in game. add .build
        files or .zip files of them here.
      </span>
      <Show
        when={dir()}
        fallback={
          <span class="ex-hint text-[#ff8000]">
            the game's documents folder was not found next to client.txt. start
            the game once, or copy the files into documents/my games/path of
            exile 2/buildplanner in its prefix.
          </span>
        }
      >
        {(folder) => (
          <>
            <div class="flex gap-2">
              <input
                type="text"
                class="ex-input min-w-0 flex-1 truncate font-mono text-[0.8em]"
                value={folder()}
                readonly
              />
              <button
                type="button"
                class="ex-button"
                onClick={() => showPlannerDir(folder())}
              >
                show
              </button>
            </div>
            <div>
              <button
                type="button"
                class="ex-button"
                onClick={() => importBuildFiles(filePath())}
              >
                add .build or .zip files
              </button>
            </div>
          </>
        )}
      </Show>
      <Show when={plannerResult()}>
        {(r) => (
          <span class={["ex-hint", { "text-[#ff8000]": !r().ok }]}>
            {r().text}
          </span>
        )}
      </Show>
    </Section>
  );
}

function ActTrackerPage() {
  return (
    <>
      <Section title="act-tracker">
        <Toggle
          label="enable"
          description="zone guide at the bottom of the screen"
          checked={showZone()}
          onChange={setShowZone}
        />
      </Section>

      <Show when={showZone()}>
        <Section title="display">
          <Slider
            label="above experience bar"
            description="gap between the guide and the bottom of the screen"
            value={expbarOffset()}
            min={0}
            max={10}
            step={0.1}
            format={(v) => `${v.toFixed(1)}%`}
            onInput={setExpbarOffset}
          />
          <Toggle
            label="fade"
            description="hide the guide a few seconds after it changes (not in towns)"
            checked={guideFade()}
            onChange={setGuideFade}
          />
          <Show when={guideFade()}>
            <Slider
              label="fade after"
              value={guideFadeSeconds()}
              min={1}
              max={30}
              format={(v) => `${v} s`}
              onInput={setGuideFadeSeconds}
            />
          </Show>
          <Toggle
            label="right-to-left"
            description="text direction of the guide"
            checked={RTL()}
            onChange={setRTL}
          />
        </Section>

        <Section title="guide">
          <Toggle
            label="league start"
            description="steps for a new league; off: steps for a twink run"
            checked={guideLeagueStart()}
            onChange={setGuideLeagueStart}
          />
          <Toggle
            label="optional steps"
            description="show steps marked optional"
            checked={guideOptionals()}
            onChange={setGuideOptionals}
          />
          <Toggle
            label="level recommendations"
            description="recommended level range next to the controls"
            checked={guideRecommend()}
            onChange={setGuideRecommend}
          />
          <div>
            <ConfirmButton
              label="restart guide"
              question="go back to the first page of the guide?"
              confirm="restart"
              onConfirm={resetGuide}
            />
          </div>
          <div>
            <ConfirmButton
              label="clear progress"
              question="clear zone progress and level?"
              confirm="clear"
              onConfirm={() => {
                resetTracker();
                resetCharacter();
              }}
            />
          </div>
        </Section>
      </Show>
    </>
  );
}

function ActDecoderPage() {
  return (
    <>
      <Section title="act-decoder">
        <Toggle
          label="enable"
          description="layout images of the current campaign zone"
          checked={showActDecoder()}
          onChange={setShowActDecoder}
        />
        <Show when={showActDecoder()}>
          <Toggle
            label="open when entering a zone"
            description="shows the layouts in every zone that has them. the hotkey still hides and shows them"
            checked={autoOpen()}
            onChange={setAutoOpen}
          />
        </Show>
      </Section>
      <Show when={showActDecoder()}>
        <Section title="display">
          <Slider
            label="image size"
            value={actDecoderSize()}
            min={SIZE_MIN}
            max={SIZE_MAX}
            step={0.05}
            format={(v) => `${Math.round(v * 100)}%`}
            onInput={setActDecoderSize}
          />
          <span class="ex-hint">
            in edit mode the images stay up: click a layout to narrow it down,
            right-click to rule it out, and turn or flip it to match the
            minimap.
          </span>
        </Section>
        <Section title="hotkey">
          <ShortcutRecorder
            name="actDecoder"
            description="show or hide the layouts"
          />
          <Row
            label="layout keys"
            description="with the hotkey's modifiers, in order: the key is shown on each layout"
          >
            <input
              type="text"
              class="ex-input w-40 font-mono"
              value={layoutKeys()}
              onChange={(e) =>
                setLayoutKeys(
                  e.currentTarget.value.trim() || DEFAULT_LAYOUT_KEYS,
                )
              }
            />
          </Row>
          <Row label="reset keys" description="reset the current zone">
            <input
              type="text"
              class="ex-input w-40 font-mono"
              value={resetKeys()}
              onChange={(e) =>
                setResetKeys(e.currentTarget.value.trim() || DEFAULT_RESET_KEYS)
              }
            />
          </Row>
          <span class="ex-hint">
            keys are separated by spaces, e.g. 3 4 5. with ctrl+tab: ctrl+3
            picks the layout marked 3, ctrl+- resets the zone. they work only
            while the layouts are shown.
          </span>
        </Section>
      </Show>
    </>
  );
}

function SearchStringsPage() {
  const update = (i: number, change: Partial<SearchString>) =>
    setSearchStrings(
      searchStrings().map((e, j) => (j === i ? { ...e, ...change } : e)),
    );
  return (
    <>
      <Section title="search-strings">
        <Toggle
          label="enable"
          description="a menu of searches for the stash and vendor search box"
          checked={showSearchStrings()}
          onChange={setShowSearchStrings}
        />
        <span class="ex-hint">
          the hotkey opens the menu at the mouse and sends nothing. clicking an
          entry sends one search to the game: ctrl+f, delete, ctrl+v, enter. the
          search text stays on the clipboard.
        </span>
      </Section>
      <Show when={showSearchStrings()}>
        <Section title="hotkey">
          <ShortcutRecorder
            name="searchStrings"
            description="open or close the search menu"
          />
        </Section>
        <Section title="searches">
          <For each={searchStrings()}>
            {(entry, i) => (
              <div class="flex items-center gap-1">
                <input
                  class="ex-input w-[9em]"
                  placeholder="name"
                  value={entry.name}
                  onChange={(e) => update(i(), { name: e.currentTarget.value })}
                />
                <input
                  class="ex-input flex-1"
                  placeholder="search text"
                  value={entry.text}
                  onChange={(e) => update(i(), { text: e.currentTarget.value })}
                />
                <button
                  type="button"
                  class="ex-button ex-danger"
                  onClick={() =>
                    setSearchStrings(
                      searchStrings().filter((_, j) => j !== i()),
                    )
                  }
                >
                  remove
                </button>
              </div>
            )}
          </For>
          <div>
            <button
              type="button"
              class="ex-button"
              onClick={() =>
                setSearchStrings([...searchStrings(), { name: "", text: "" }])
              }
            >
              add
            </button>
          </div>
        </Section>
      </Show>
    </>
  );
}

/** League and currency, shared by stash-ninja and item-info. */
function PriceSettings() {
  onSettled(() => {
    loadLeagues().catch((e) => error(`prices: ${e}`));
  });
  // Keep a saved league in the list when poe.ninja no longer has it.
  const names = () =>
    !priceLeague() || leagues().includes(priceLeague())
      ? leagues()
      : [priceLeague(), ...leagues()];
  return (
    <Section title="prices">
      <Row label="league">
        <select
          class="ex-input w-56"
          onChange={(e) => setPriceLeague(e.currentTarget.value)}
        >
          <option value="" selected={!priceLeague()}>
            current league{leagues()[0] ? ` (${leagues()[0]})` : ""}
          </option>
          <For each={names()}>
            {(name) => (
              <option value={name} selected={priceLeague() === name}>
                {name}
              </option>
            )}
          </For>
        </select>
      </Row>
      <Row
        label="currency"
        description="auto: the one each item is mostly traded in. items worth less than 0.01 get no price"
      >
        <For each={PRICE_UNITS}>
          {(c) => (
            <button
              type="button"
              class={["ex-button", { "text-ex-gold": priceUnit() === c }]}
              aria-pressed={priceUnit() === c ? "true" : "false"}
              onClick={() => setPriceUnit(c)}
            >
              {c}
            </button>
          )}
        </For>
      </Row>
    </Section>
  );
}

function StashNinjaPage() {
  return (
    <>
      <Section title="stash-ninja">
        <Toggle
          label="enable"
          description="poe.ninja prices on the currency, essence, fragment and augment stash tabs"
          checked={showStashNinja()}
          onChange={setShowStashNinja}
        />
        <span class="ex-hint">
          it starts on. the hotkey switches it off and on, and exilix remembers
          that for the next start. while it is on, it looks at the game's window
          several times a second, only in towns and hideouts, and shows prices
          on the stash tab that is open. it sends nothing to the game and keeps
          no picture. prices older than an hour are loaded again; until then the
          last ones are shown.
        </span>
      </Section>
      <Show when={showStashNinja()}>
        <Section title="hotkey">
          <ShortcutRecorder
            name="stashNinja"
            description="switch the prices on or off"
          />
        </Section>
        <PriceSettings />
      </Show>
    </>
  );
}

function MapInfoPage() {
  const groups = () =>
    mapInfoDb.types.map((type) => ({
      type,
      // Mods that share an ID (two wordings of one mod) are listed once.
      mods: Object.values(mapInfoDb.mods).filter(
        (m, i, all) =>
          m.type === type && all.findIndex((o) => o.id === m.id) === i,
      ),
    }));
  return (
    <>
      <Section title="map-info">
        <span class="ex-hint">
          the item-info hotkey over a waystone shows its mods, grouped and
          coloured by the rank you give them below. hidden mods are struck
          through.
        </span>
      </Section>
      <For each={groups()}>
        {(group) => (
          <Section title={group.type}>
            <For each={group.mods}>
              {(mod) => {
                const setting = () => modSetting(mapInfoMods(), mod.id);
                return (
                  <div class="flex items-center gap-1">
                    <span
                      class={[
                        "flex-1 truncate",
                        { "line-through opacity-60": !setting().show },
                      ]}
                      style={{ color: RANK_COLORS[setting().rank] }}
                    >
                      {mod.text.replaceAll("(n)", " ")}
                    </span>
                    <For each={[0, 1, 2, 3, 4]}>
                      {(rank) => (
                        <button
                          type="button"
                          class={[
                            "h-[1em] w-[1em] border",
                            setting().rank === rank
                              ? "border-ex-gold"
                              : "border-ex-button",
                          ]}
                          style={{ "background-color": RANK_COLORS[rank] }}
                          title={`rank ${rank}`}
                          onClick={() => setModRank(mod.id, rank)}
                        />
                      )}
                    </For>
                    <input
                      type="checkbox"
                      class="ex-check"
                      title="show"
                      checked={setting().show}
                      onChange={(e) =>
                        setModShown(mod.id, e.currentTarget.checked)
                      }
                    />
                  </div>
                );
              }}
            </For>
          </Section>
        )}
      </For>
    </>
  );
}

function ItemInfoPage() {
  return (
    <>
      <Section title="item-info">
        <Toggle
          label="enable"
          description="mod tiers and rolls of the item under the mouse"
          checked={showItemInfo()}
          onChange={setShowItemInfo}
        />
        <span class="ex-hint">
          each hotkey press sends one advanced copy (ctrl+alt+c) to the game,
          nothing else. stackable items and uniques also show poe.ninja's price.
        </span>
      </Section>
      <Show when={showItemInfo()}>
        <Section title="hotkey">
          <ShortcutRecorder
            name="itemInfo"
            description="show item-info (press again to hide)"
          />
        </Section>
        <PriceSettings />
      </Show>
    </>
  );
}

function ProfilesPage() {
  const names = () => Object.keys(profiles);

  return (
    <>
      <Section title="current character">
        <Row label="name" description="detected from client.txt">
          <input
            type="text"
            class="ex-input w-56"
            placeholder="character name"
            value={character.name}
            onInput={(e) => setCharacterName(e.currentTarget.value.trim())}
          />
        </Row>
        <Row label="class and level">
          <span>
            {character.class || "—"} · {character.level || "—"}
          </span>
        </Row>
        <div>
          <button
            type="button"
            class="ex-button"
            disabled={!character.name}
            onClick={saveProfile}
          >
            save profile
          </button>
        </div>
      </Section>

      <Section title="profiles">
        <Show
          when={names().length}
          fallback={<span class="ex-hint">no saved profiles yet</span>}
        >
          <For each={names()}>
            {(name) => {
              const p = () => profiles[name];
              return (
                <Row
                  label={activeProfile() === name ? `${name} (current)` : name}
                  description={`${p().character.class || "—"} · ${p().character.level} · ${p().tracker.zone || "no progress"}`}
                >
                  <button
                    type="button"
                    class="ex-button"
                    onClick={() => loadProfile(name)}
                  >
                    load
                  </button>
                  <ConfirmButton
                    label="delete"
                    question="delete?"
                    confirm="delete"
                    onConfirm={() => removeProfile(name)}
                  />
                </Row>
              );
            }}
          </For>
        </Show>
      </Section>
    </>
  );
}
