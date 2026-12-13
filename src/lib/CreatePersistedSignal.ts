import {
  hydrateAutoWidgetWidth,
  hydrateDev,
  hydrateLeague,
  hydrateRTL,
  hydrateTextSlider,
} from "@/components/Settings/SettingsState";
import {
  hydrateExileTheme,
  hydrateExpbarOffset,
  hydrateFontOffset,
  hydratePanelOpacity,
} from "./ExileTheme";
import { hydrateItemInfo } from "@/components/ItemInfo/ItemInfoState";
import {
  hydrateActDecoder,
  hydrateActDecoderSize,
} from "@/components/ActDecoder/ActDecoderState";
import {
  hydrateGuideLeagueStart,
  hydrateGuideOptionals,
  hydrateGuideRecommend,
} from "@/components/Zone/utils/GuideState";
import {
  hydrateGuideFade,
  hydrateGuideFadeSeconds,
} from "@/components/Zone/utils/Fade";
import { hydrateZone } from "@/components/Zone/Zone";
import { hydratePrice } from "@/components/Price/Price";
import { hydrateInventory } from "@/components/Inventory/Inventory";
import { hydrateSession } from "@/components/Sessions/Sessions";

export const HydratePersistedSignals = async () => {
  await Promise.all([
    hydrateExileTheme(),
    hydrateFontOffset(),
    hydrateExpbarOffset(),
    hydratePanelOpacity(),
    hydrateGuideFade(),
    hydrateGuideLeagueStart(),
    hydrateGuideOptionals(),
    hydrateGuideRecommend(),
    hydrateItemInfo(),
    hydrateActDecoder(),
    hydrateActDecoderSize(),
    hydrateGuideFadeSeconds(),
    hydrateRTL(),
    hydrateTextSlider(),
    hydrateDev(),
    hydrateLeague(),
    hydrateAutoWidgetWidth(),
    hydrateZone(),
    hydratePrice(),
    hydrateInventory(),
    hydrateSession(),
  ]);
};
