import {
  hydrateAutoWidgetWidth,
  hydrateDev,
  hydrateRTL,
} from "@/components/Settings/SettingsState";
import {
  hydrateExileTheme,
  hydrateExpbarOffset,
  hydrateFontOffset,
  hydratePanelOpacity,
} from "./ExileTheme";
import {
  hydratePriceLeague,
  hydratePrices,
  hydratePriceUnit,
} from "./PoeNinja";
import { hydrateCheckUpdates } from "./Updates";
import { hydrateAutoData } from "./ExileData";
import { hydrateOnlyOverGame } from "./GameInFront";
import { hydrateHidePanels, hydrateSavedPanels } from "./KdePanels";
import { hydrateItemInfo } from "@/components/ItemInfo/ItemInfoState";
import { hydrateMapInfoMods } from "@/components/MapInfo/MapInfoState";
import {
  hydrateSearchStringList,
  hydrateSearchStrings,
} from "@/components/SearchStrings/SearchStringsState";
import {
  hydrateStashNinja,
  hydrateStashOn,
} from "@/components/StashNinja/StashNinjaState";
import {
  hydrateActDecoder,
  hydrateAutoOpen,
  hydrateActDecoderPos,
  hydrateActDecoderSize,
  hydrateLayoutKeys,
  hydrateResetKeys,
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
    hydrateMapInfoMods(),
    hydrateSearchStrings(),
    hydrateSearchStringList(),
    hydrateStashNinja(),
    hydrateStashOn(),
    hydratePriceLeague(),
    hydratePriceUnit(),
    hydratePrices(),
    hydrateActDecoder(),
    hydrateAutoOpen(),
    hydrateActDecoderPos(),
    hydrateActDecoderSize(),
    hydrateLayoutKeys(),
    hydrateResetKeys(),
    hydrateGuideFadeSeconds(),
    hydrateRTL(),
    hydrateDev(),
    hydrateAutoWidgetWidth(),
    hydrateZone(),
    hydrateCheckUpdates(),
    hydrateAutoData(),
    hydrateOnlyOverGame(),
    hydrateHidePanels(),
    hydrateSavedPanels(),
  ]);
};
