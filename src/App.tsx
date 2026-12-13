import { createEffect, createSignal, onSettled, Show } from "solid-js";
import {
  applyExileTheme,
  expbarOffset,
  fontOffset,
  panelOpacity,
} from "./lib/ExileTheme";
import { Toolbar } from "./components/Toolbar";
import "./App.css";
import {
  enablePassthrough,
  passthrough,
  togglePassthrough,
} from "./lib/Passthrough";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { createShortcut } from "./lib/Shortcut";
import { trayIcon } from "./lib/TrayIcon";
import { initFileWatch } from "./lib/File";
import { Guard } from "./components/Guard";
import {
  initShowOverlay,
  showOverlay,
  stopShowOverlay,
} from "./lib/ShowOverlay";
import { Zone, showZone } from "./components/Zone/Zone";
import { ItemInfo } from "./components/ItemInfo/ItemInfo";
import { ActDecoder } from "./components/ActDecoder/ActDecoder";
import { SearchStrings } from "./components/SearchStrings/SearchStrings";
import { showSearchStrings } from "./components/SearchStrings/SearchStringsState";
import { showActDecoder } from "./components/ActDecoder/ActDecoderState";
import { showItemInfo } from "./components/ItemInfo/ItemInfoState";
import { Price, showPrice } from "./components/Price/Price";
import { closeOverlay } from "./lib/CloseOverlay";
import { invoke } from "@tauri-apps/api/core";
import { Inventory, showInventory } from "./components/Inventory/Inventory";
import { SetupFlow, showSetup } from "./components/Settings/SetupFlow";
import { Settings } from "./components/Settings/Settings";
import { showSettings } from "./components/Settings/SettingsState";
import { error, info } from "@tauri-apps/plugin-log";
import { HydratePersistedSignals } from "./lib/CreatePersistedSignal";
import { Session, showSession } from "./components/Sessions/Sessions";
import {
  initZoneChecker,
  loadProfiles,
  saveProfiles,
  stopZoneChecker,
} from "./lib/Profiles";

function App() {
  const [startComplete, setStartComplete] = createSignal(false);
  createShortcut("overlay", "Control+Shift+F", true, togglePassthrough);
  createEffect(
    () => [fontOffset(), expbarOffset(), panelOpacity()] as const,
    // One look, Exile UI's default gray theme.
    ([offset, expbar, opacity]) =>
      applyExileTheme("gray", offset, expbar, opacity),
  );

  const close = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    if (showSetup()) return;
    e.preventDefault();
    enablePassthrough();
  };

  const onLoad = async () => {
    getCurrentWindow()
      .maximize()
      .then(() => enablePassthrough())
      .finally(() => {
        setStartComplete(true);
      });

    trayIcon();
    initFileWatch();
    initShowOverlay();

    HydratePersistedSignals();
    loadProfiles();
    initZoneChecker();

    window.addEventListener("keydown", close);
  };

  const cleanUp = async () => {
    stopShowOverlay();
    window.removeEventListener("keydown", close);
    await saveProfiles();
    stopZoneChecker();
  };

  onSettled(() => {
    info(`app render: ${Date.now().toString()}`);
    const s = performance.now();

    onLoad();

    // The overlay is not a web page: no browser menu (Reload, Inspect
    // Element). Widgets that need a right-click menu draw their own.
    const blockContextMenu = (e: MouseEvent) => e.preventDefault();
    document.addEventListener("contextmenu", blockContextMenu);

    let disposed = false;
    let unlisten: (() => void) | undefined;

    getCurrentWindow()
      .onCloseRequested(async () => await cleanUp())
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch((e) => error(String(e)));

    info(
      `finished loading initial state in ${(performance.now() - s).toFixed(2)}ms`,
    );
    return () => {
      document.removeEventListener("contextmenu", blockContextMenu);
      cleanUp();
      disposed = true;
      unlisten?.();
    };
  });

  return (
    <main
      class={[
        "min-h-dvh min-w-dvw flex items-center justify-center gap-2",
        { "bg-neutral-content/3": !passthrough() },
        {
          "bg-[repeating-linear-gradient(-45deg,rgba(0,0,0,0.25)_0px,rgba(0,0,0,0.25)_2px,transparent_3px,transparent_8px)]":
            !passthrough(),
        },
        { hidden: !startComplete() },
      ]}
    >
      <Show when={closeOverlay() && !passthrough()}>
        <div
          class="min-h-dvh min-w-dvw"
          onClick={() => {
            if (closeOverlay()) {
              invoke("alt_tab");
              enablePassthrough();
            }
          }}
        />
      </Show>

      <Show when={!passthrough() && startComplete()}>
        <Toolbar />
      </Show>

      <Guard name="SetupFlow" show={showSetup()}>
        <SetupFlow />
      </Guard>

      <div
        class={{
          hidden: !showOverlay() && passthrough(),
        }}
      >
        <Guard name="Zone" show={showZone()}>
          <Zone />
        </Guard>

        <Guard name="ActDecoder" show={showActDecoder()}>
          <ActDecoder />
        </Guard>

        <Guard name="SearchStrings" show={showSearchStrings()}>
          <SearchStrings />
        </Guard>

        <Guard name="ItemInfo" show={showItemInfo()}>
          <ItemInfo />
        </Guard>
      </div>

      <div
        class={{
          hidden: passthrough(),
        }}
      >
        <Guard name="Price" show={showInventory()}>
          <Inventory />
        </Guard>

        <Guard name="Price" show={showPrice()}>
          <Price />
        </Guard>

        <Guard name="Session" show={showSession()}>
          <Session />
        </Guard>

        <Guard name="Settings" show={showSettings()}>
          <Settings />
        </Guard>
      </div>
    </main>
  );
}

export default App;
