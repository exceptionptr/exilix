import {
  hydrateAutoWidgetWidth,
  hydrateDev,
  hydrateLeague,
  hydrateRTL,
  hydrateTextSlider,
} from "@/components/Settings/SettingsState";
import { hydrateExileTheme, hydrateFontOffset } from "./ExileTheme";
import { hydrateZone } from "@/components/Zone/Zone";
import { hydrateLayout } from "@/components/Layout/Layout";
import { hydratePrice } from "@/components/Price/Price";
import { hydrateInventory } from "@/components/Inventory/Inventory";
import { hydrateSession } from "@/components/Sessions/Sessions";

export const HydratePersistedSignals = async () => {
  await Promise.all([
    hydrateExileTheme(),
    hydrateFontOffset(),
    hydrateRTL(),
    hydrateTextSlider(),
    hydrateDev(),
    hydrateLeague(),
    hydrateAutoWidgetWidth(),
    hydrateZone(),
    hydrateLayout(),
    hydratePrice(),
    hydrateInventory(),
    hydrateSession(),
  ]);
};
