import { TrayIcon, TrayIconEvent } from "@tauri-apps/api/tray";
import { Menu, PredefinedMenuItem } from "@tauri-apps/api/menu";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { defaultWindowIcon } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { error } from "@tauri-apps/plugin-log";
import { disablePassthrough, togglePassthrough } from "./Passthrough";
import { exit } from "@tauri-apps/plugin-process";
import { setShowSettings } from "@/components/Settings/SettingsState";

const TRAY_ID = "exilix";

export async function trayIcon() {
  try {
    const sep = await PredefinedMenuItem.new({ item: "Separator" });

    const menu = await Menu.new({
      items: [
        {
          id: "settings",
          text: "Settings",
          action: () => {
            setShowSettings(true);
            disablePassthrough();
          },
        },
        {
          // Works whatever has the keyboard, unlike the hotkeys (X11).
          id: "edit-mode",
          text: "Edit mode on/off",
          action: () => togglePassthrough(),
        },
        sep,
        {
          id: "quit",
          text: "Quit",
          action: async () => {
            await getCurrentWindow().close();
            await getCurrentWindow().minimize();
            await new Promise((r) => setTimeout(r, 800));
            await exit(0);
          },
        },
      ],
    });

    const options = {
      id: TRAY_ID,
      menu,
      menuOnLeftClick: true,
      icon: (await defaultWindowIcon()) ?? undefined,
      action: async (e: TrayIconEvent) => {
        if (e.type === "DoubleClick" && e.button === "Left")
          togglePassthrough();
      },
    };

    // After a page reload the icon still exists: give it the new menu
    // instead of adding a second icon (or re-exporting its D-Bus menu).
    const existing = await TrayIcon.getById(TRAY_ID);
    if (existing) await existing.setMenu(menu);
    else await TrayIcon.new(options);
    // Gray icon while paused (the game is not running): src-tauri/src/focus.rs.
    await invoke("tray_ready");
  } catch (e) {
    error(`failed to initiate tray icon: ${e}`);
  }
}
