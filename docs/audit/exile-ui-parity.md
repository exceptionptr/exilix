# Exile UI parity inventory (PoE2)

Audit date: 2026-12-13. Reference: `Lailloken/Exile-UI` at `9685d01`
(2026-12-13), shallow clone. Waystone baseline: `e67b291` plus the updater
removal.

Tags: **[V]** verified in Exile UI's or Waystone's source, **[I]** inferred,
**[R]** needs runtime testing or outside research. Exile UI was **not** run
(it is AutoHotkey on Windows). Behavior comes from its source, its in-app
help text (`data/english/help tooltips.json`) and its README.

Goal (from the owner): Waystone is an independent Linux app that replaces
Exile UI for Path of Exile 2, with all of its PoE2 features and the same
look and feel.

---

## 1. Which Exile UI features apply to PoE2

**[V]** The settings menu builds its section list per game
(`modules/settings menu.ahk:4362-4363`). The PoE2 list is:

> general, client, hotkeys, screen-checks, notifications, updater, add-ons,
> donations, **act-decoder**, **leveling tracker** (shown as "act-tracker"),
> **macros** ("chat macros"), **cheat-sheets**, **clone-frames**, **anoints**
> ("enchant finder"), **filterspoon**, **item-info**, **map-info**,
> **mapping tracker** ("map-tracker"), **minor qol tools**, **runeshaping**
> ("rune-ninja"), **search-strings**, **sanctum** ("sekhema planner" in
> PoE2), **stash-ninja**, **statlas**, **exchange** ("vaal street").

PoE1-only, so **out of scope**: betrayal-info, TLDR-tooltips, seed-explorer
(timeless jewels), recombination is listed in the README for PoE1 only **[R]**,
and the lab tracker (its PoE2 relevance is **[R]**).

Infrastructure sections that are **not** features to copy: `updater` (removed
from Waystone on purpose), `donations`, `add-ons` (AHK plug-in system).

## 2. How Exile UI works (the interaction model)

This matters more than any single feature. Exile UI's "feel" is a few
hotkeys whose meaning depends on context.

| Concept                  | Default                                | What it does                                                                                                                                                                                                                                                                                                                                    | Source                                                 |
| ------------------------ | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| **Omni-key**             | `CapsLock` (`F1` in one fallback case) | One key for almost everything. It sends Ctrl+C. If an item was copied, it routes by item type (item-info, map-info, anoints, relics, gem links, filter editor, context menu). If nothing was copied, it checks the **screen** for open game panels (exchange, async trade, atlas, sanctum map, runeshaping, stash) and opens the matching tool. | `modules/hotkeys.ahk:15`, `modules/omni-key.ahk:1-250` |
| **Omni-key hold vs tap** |                                        | Many features open while the key is held and close on release. Others toggle.                                                                                                                                                                                                                                                                   | help text `iteminfo hold/toggle`                       |
| **Widget-key**           | `Tab` ("tab replacement")              | Hold to show hidden widgets: act-decoder layouts, map-info compact panel, timer, notepad widgets, map-tracker screen checks.                                                                                                                                                                                                                    | `hotkeys.ahk:30`                                       |
| **Move-key**             | `LButton`                              | Drag overlays while held.                                                                                                                                                                                                                                                                                                                       | `hotkeys.ahk:14`                                       |
| **Emergency key**        | `Ctrl+Alt+Space`                       | Restarts the tool.                                                                                                                                                                                                                                                                                                                              | `hotkeys.ahk:20-26`                                    |
| **Menu-widget**          |                                        | A small bar of feature buttons over the game (left-click toggles a feature, right-click opens its options).                                                                                                                                                                                                                                     | help text `leveltracker enable`, `notepad enable`      |
| **Screen-checks**        |                                        | The user calibrates small screenshots ("snips") or pixel values of game panels. At omni-key time the tool image-searches the game window for them.                                                                                                                                                                                              | `modules/screen-checks.ahk` (56 screen calls)          |
| **Client log**           |                                        | `Client.txt` for area, level, NPC dialogue, deaths and more.                                                                                                                                                                                                                                                                                    | `modules/client log.ahk`                               |

**[V]** The four kinds of synthetic input Exile UI sends:

1. **Copy item**: `Ctrl+C` (`omni-key.ahk:40`, plus map tracker, sanctum,
   qol tools).
2. **In-game search**: `Ctrl+F`, `Del`, `Ctrl+V`, `Enter` to fill the
   stash or vendor search box (`search-strings.ahk:106-108`,
   `leveling tracker.ahk:227-229`, `sanctum.ahk:481-483`).
3. **Chat command**: `Enter`, `Ctrl+V`, `Enter`, for example `/hideout`,
   `/kills` and `/itemfilter` (`macros.ahk:78`, `map tracker.ahk:626`,
   `lootfilter.ahk:589-610`).
4. **Field fill**: `Ctrl+A`, `Ctrl+V` in exchange and stash price fields
   (`exchange.ahk:170,782`, `stash-ninja.ahk:946-948`).

Each is triggered by **one** user keypress. Exile UI's README says the
author follows GGG's tool guidelines.

## 3. Look and feel: what "exactly the same" means

Measured from the source and from Exile UI's own PoE2 screenshots
(`img/readme/*_1xx.*`).

| Element            | Exile UI                                                                                                                                                                                                           | Source                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Font               | **Fontin SmallCaps** (`data/Fontin-SmallCaps.ttf`). The user can drop in an `alt_font*` file to replace it.                                                                                                        | `Exile UI.ahk:665-667`                    |
| Text case          | Strings are written lower-case and rendered in small caps.                                                                                                                                                         | `data/english/UI.txt` header notes        |
| Font size          | Chosen by monitor height: 720p 10, 800p 11, 900p 12, 1080p 14, 1200p 15, 1440p 16, … User +/- adjustable.                                                                                                          | `data/Resolutions.ini`, `GUI.ahk:1028`    |
| Text color         | White (`cWhite`)                                                                                                                                                                                                   | `GUI.ahk` (all `Font` calls)              |
| Panel background   | Black. "Fill panels" (default on) fills with the secondary theme color.                                                                                                                                            | `Exile UI.ahk:589`, `GUI.ahk:511`         |
| Themes             | `gray` (default): buttons `#484848`, secondary `#282828`. `blue`: `#1919B4`/`#151560`. `choc`: `#5A411E`/`#252015`. `custom`: default `#306000`/`#183000`.                                                         | `Exile UI.ahk:584-588`                    |
| Enabled / disabled | Enabled = `Lime`. Disabled = the midpoint of the button color.                                                                                                                                                     | `Exile UI.ahk:588`                        |
| Corners            | Rounded corners on by default (`slop`), "new" (rounded) vs "old" (square) theme.                                                                                                                                   | `Exile UI.ahk:583`, help `themes new/old` |
| Borders            | High-contrast borders on by default. Thin gray borders around panels and cells.                                                                                                                                    | `Exile UI.ahk:590`, screenshots           |
| Item-info          | Grid rows: mod text with the roll range in brackets, a gray **roll bar** behind the text, colored **tier cells** (green/yellow/orange/red), small mod-type icons, header row with base percentages and item level. | `img/readme/iteminfo_101.png`             |
| Act-tracker        | Compact black panel at the bottom of the screen with bullets, colored keywords (area names, NPCs, quest items), small inline icons, and `< ? >` buttons.                                                           | `img/readme/leveltracker_101.png`         |
| Icons              | Small game-art icons (gems, currency, quest items, waypoints) from `img/GUI/*`.                                                                                                                                    | `img/GUI/` (50 entries)                   |

Waystone today (Qutm's look) is daisyUI cards with Tailwind colors and
widget frames. **[V]** It shares nothing with the list above. Matching
Exile UI means a new token set (the theme colors above), Fontin SmallCaps,
black panels and Exile UI's layouts, not a restyle of the daisyUI widgets.

The earlier spec (`dark charcoal, gold highlights`) does **not** describe
Exile UI's default. Its default is the gray theme, white text, lime for
"on".

### Font and asset licensing (blocks "exactly the same")

- **[V]** The bundled `Fontin-SmallCaps.ttf` says
  `Copyright (c) Jos Buivenga, 2004. All rights reserved.` It is **not**
  covered by Exile UI's MIT license.
- **[I]** The free exljbris license allows personal and commercial **use** and
  web embedding with credit. It does not clearly allow **redistributing the
  font inside an application**. For hardware and software embedding it says
  to contact exljbris. Sources:
  [Font Squirrel Fontin license](https://www.fontsquirrel.com/license/Fontin),
  [Fontin on Font Squirrel](https://www.fontsquirrel.com/fonts/fontin),
  [Gentoo copy of the exljbris-free license](https://ftp.riken.jp/Linux/gentoo-portage/licenses/exljbris-free).
- Options: (a) ask exljbris for permission, or buy an app license;
  (b) do not bundle it, and let the user point Waystone at a Fontin file
  they have (Exile UI already supports a user font through `alt_font*`);
  (c) ship a free fallback font with a similar look. **Decision needed.**
- **[I]** The icons in `img/GUI/` are mostly game art (GGG). Waystone's
  current `src/assets/icons/*.webp` are in the same position. Same handling
  as in `dependencies-and-licenses.md`: record their source, and decide
  whether to ship or download them.

## 4. Parity table

Columns:

- **Needs**: L = Client.txt, C = copy item (Ctrl+C), S = screen capture or
  image search, O = OCR, I = other synthetic input (search fill, chat
  command, field fill), N = network.
- **Waystone**: what the Qutm code base already has.
- **Linux**: how it can work on KDE Wayland with PoE2 under Proton/Xwayland.
- **Policy**: conflicts with `AGENTS.md` ("never add new input
  automation", "ask before touching enigo") that need an owner decision.

### Core campaign

| Exile UI feature                                | What it does in PoE2                                                                                                                                                                                                     | Needs | Waystone today                                                                                                    | Linux                | Policy                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ----------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------ |
| **Act-tracker: guide**                          | Automated step guide by area, page switching from the log, level recommendations, league-start and optional-step toggles, guide profiles, editor and import. Guide data: `[leveltracker] default guide 2.json` (6 acts). | L     | Partial: area-keyed guide, quotes, editor. Acts 5–6, league-start and optionals missing (`campaign-and-gems.md`). | Log based, fine.     | –                                                                                    |
| Act-tracker: timer                              | Act times, saved to CSV, flashes when paused.                                                                                                                                                                            | L     | Partial (`Sessions`).                                                                                             | Fine.                | –                                                                                    |
| Act-tracker: fade / exp-bar offset / hover show | Auto-hide after a delay, avoid covering the exp bar.                                                                                                                                                                     | –     | Missing.                                                                                                          | Fine.                | –                                                                                    |
| Act-tracker: PoB gem setups                     | Hold the omni-key over a gem to see the build's gem links. Scroll to switch skill sets.                                                                                                                                  | C     | Missing (no PoB import).                                                                                          | Fine.                | –                                                                                    |
| Act-tracker: gem pickups and gemcutting overlay | Shows which gems to pick or cut per act from the PoB build.                                                                                                                                                              | C, L  | Missing.                                                                                                          | Fine.                | –                                                                                    |
| Act-tracker: gear tracker                       | List of levelling gear and gems, with notices when they become equippable.                                                                                                                                               | C, L  | Missing.                                                                                                          | Fine.                | –                                                                                    |
| Act-tracker: skill-tree schematics              | **PoE1 only** in the omni-key code (`!vars.poe_version && … skilltree`, `omni-key.ahk:155`). The README shows PoE2 tree overlays **[R]**.                                                                                | S     | Missing.                                                                                                          | Needs screen-checks. | –                                                                                    |
| Act-tracker: in-game search strings for gems    | Fills the vendor search with a gem name.                                                                                                                                                                                 | I     | Missing.                                                                                                          | XTest into Xwayland. | **New input**: ask.                                                                  |
| **Act-decoder**                                 | Zone layout overlay: indicators and full layouts while holding the widget-key, zoom, lock and opacity. Layout images are downloaded from Exile UI's `layouts_2` GitHub branch (`act-decoder.ahk:122`).                   | L, N  | Partial: Qutm's Layout widget (icons and lines per zone, own data, editor).                                       | Fine.                | Data provenance: their layout images are community captures of game content **[R]**. |
| Level / XP warning                              | Effective EXP from level vs area.                                                                                                                                                                                        | L     | Present (`LevelWarning.tsx`, formula **[R]**).                                                                    | Fine.                | –                                                                                    |

### Items and economy

| Exile UI feature                      | What it does in PoE2                                                                                                                                                                                                                                                                                           | Needs                         | Waystone today                                                                                               | Linux                                                                                                                                  | Policy                                 |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **Item-info**                         | Compact tooltip: mods with roll ranges, roll bars (tier / global / ilvl range), tier highlighting, profiles of user highlighting, base percentages, quality and rune scaling, gear comparison with equipped slots, refresh on shift-click crafting. Data: `data/global/item mods 2.json`, `item bases 2.json`. | C (S for shift-click refresh) | Partial: the Price widget parses mods for trade filters only. No tiers, bars or profiles (`price-check.md`). | Copy works through Xwayland XTest **[R]**. Shift-click refresh needs the inventory screen-check.                                       | –                                      |
| **Context menu**                      | One key opens a menu of 3rd-party sites for the item (trade, poe2db, …).                                                                                                                                                                                                                                       | C                             | Partial: a "Trade" button.                                                                                   | Fine (open URL).                                                                                                                       | –                                      |
| **Map-info**                          | Waystone and map mod panel: per-mod difficulty highlighting (4 tiers), roll highlighting, mod search, compact panel on the widget-key, shift-click refresh.                                                                                                                                                    | C                             | Missing (waystone stats are parsed only for trade queries).                                                  | Fine.                                                                                                                                  | –                                      |
| **Stash-ninja**                       | poe.ninja price tags drawn over items in fixed stash tabs (currency, fragments, …), up to 5 profiles per tab, conversions, weekly price-history bars, bulk-sale panel, minimum trade value.                                                                                                                    | S, N, I                       | Missing. Qutm has poe.ninja overviews (`Overviews.ts`).                                                      | Needs the stash screen-check and grid alignment to the game window. Price-field fill = input.                                          | Field fill: ask.                       |
| **Rune-ninja**                        | Reads the rewards offered on runic remnants with **OCR** and shows poe.ninja prices. Optional "hold Ctrl".                                                                                                                                                                                                     | S, O, N                       | Missing.                                                                                                     | Needs window capture + OCR (Tesseract or similar; Exile UI uses Windows' built-in OCR, `_ocr thread.ahk:70`). "Hold Ctrl" sends input. | OCR is new; "hold Ctrl" is input: ask. |
| **Vaal Street (exchange)**            | Ratio calculator for the currency exchange, UX tweaks, trade, balance and sales logging, graphs. Async trade: quick repricing, price and age tracking, log viewer.                                                                                                                                             | S, C, I, N                    | Missing.                                                                                                     | Needs exchange and async screen-checks. Repricing fills fields.                                                                        | Field fill: ask.                       |
| **Enchant finder (anoints)**          | Calculator of which recipes your materials allow, keyword and regex filters. Material import with the omni-key. Database can be re-downloaded.                                                                                                                                                                 | C, N                          | Missing.                                                                                                     | Fine.                                                                                                                                  | –                                      |
| Essence tooltip                       | Holding the omni-key over an essence shows the next tier.                                                                                                                                                                                                                                                      | C                             | Missing.                                                                                                     | Fine.                                                                                                                                  | –                                      |
| Price check (not an Exile UI feature) | Exile UI has **no** trade-search price checker for items.                                                                                                                                                                                                                                                      |                               | Present (Qutm). Keep as Waystone's addition.                                                                 |                                                                                                                                        | –                                      |

### Endgame

| Exile UI feature              | What it does in PoE2                                                                                                                                                                                                        | Needs      | Waystone today                              | Linux                                                                      | Policy             |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------- | -------------------------------------------------------------------------- | ------------------ |
| **Map-tracker**               | Logs map runs: time, deaths, portals, loot, kills, side areas, mechanics (from dialogue lines, or screen checks on the widget-key), character and build, league, notes. Log viewer with search and export. Portal reminder. | L, C, S, I | Missing (Sessions records zone times only). | Log part fine. Screen mechanics need captures. `/kills` is a chat command. | Chat command: ask. |
| **Statlas**                   | Hold the omni-key over atlas maps for an overlay: layouts, bosses, map-tracker stats. Uses **OCR** of the atlas.                                                                                                            | S, O       | Missing.                                    | Capture + OCR.                                                             | OCR: ask.          |
| **Sekhema planner (sanctum)** | Scans the trial floor map (screen), marks paths and rooms to avoid, room cheat sheet, relic manager (omni-key over relics).                                                                                                 | S, C, I    | Missing.                                    | Capture + image analysis. Relic search fill is input.                      | Ask.               |
| Map-event notifications       | Pop-ups for events from the log.                                                                                                                                                                                            | L          | Missing.                                    | Fine (KDE notifications).                                                  | –                  |

### Tools and QoL

| Exile UI feature                                 | What it does in PoE2                                                                                                                                      | Needs          | Waystone today          | Linux                                                                                                                                                             | Policy                                                          |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Search-strings**                               | Per-UI menus of saved in-game search strings (vendor, stash, …). Picks the use-case with a screen-check and pastes the string into the game's search box. | S, I           | Missing.                | Capture for context. Search fill via XTest.                                                                                                                       | **New input**: ask.                                             |
| **Chat macros**                                  | Chat wheels and hotkeys for commands (`/hideout`, Kingsmarch, custom).                                                                                    | I              | Missing.                | XTest into Xwayland.                                                                                                                                              | **New input**: ask. GGG's one-action-per-keypress rule **[R]**. |
| **FilterSpoon**                                  | In-client loot filter editor: rule matching on hover, edit NeverSink/FilterBlade filters, apply with `/itemfilter`, test with drops and sounds.           | C, I, N        | Missing.                | File edits fine. Apply = chat command.                                                                                                                            | Chat command: ask.                                              |
| **Cheat-sheets**                                 | User-made overlays: images, app launcher, advanced sheets. Shown with modifier + omni-key when the matching screen is detected.                           | S              | Missing.                | Capture for detection. Image overlays fine.                                                                                                                       | –                                                               |
| **Clone-frames**                                 | Copies parts of the game screen (rage, cooldowns, charges) and shows them elsewhere at a set FPS, auto-hidden when panels open.                           | S (continuous) | Missing.                | Continuous capture of the game window from an X11 client on Xwayland **[I]**, or PipeWire screencast through the portal (permission prompt). Performance **[R]**. | Ask (continuous capture).                                       |
| Notepad / sticky notes                           | Tabs and floating notes, gem notes.                                                                                                                       | C              | Missing.                | Fine.                                                                                                                                                             | –                                                               |
| Alarm / stopwatch                                | Countdown and stopwatch widget on the widget-key.                                                                                                         | –              | Missing.                | Fine.                                                                                                                                                             | –                                                               |
| Client filler, forced resolution, window docking | Covers space around the game window, forces a custom resolution, docks the window.                                                                        | –              | Missing.                | Windows-only window control. KWin rules could replace parts **[I]**.                                                                                              | Probably skip.                                                  |
| Character `/whois` refresh                       | Sends `/whois` to refresh character info.                                                                                                                 | I              | Missing.                | XTest.                                                                                                                                                            | Ask.                                                            |
| Localization                                     | Item and UI text in other client languages (`data/<language>/client.txt`).                                                                                | –              | Missing (English only). | Fine.                                                                                                                                                             | –                                                               |
| Updater, add-ons, donations                      |                                                                                                                                                           |                | Updater removed.        |                                                                                                                                                                   | Out of scope.                                                   |

### Screen-checks (the shared dependency)

| Check                                                 | Used by                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------- |
| inventory (pixel)                                     | Item-info and map-info shift-click refresh, relics            |
| stash (image)                                         | Stash-ninja, search-strings                                   |
| exchange, async1/async2 (image)                       | Vaal Street                                                   |
| atlas (image)                                         | Statlas                                                       |
| sanctum (image)                                       | Sekhema planner                                               |
| runeshaping (image, keyboard and controller variants) | Rune-ninja                                                    |
| skilltree (image)                                     | PoB tree overlay (PoE1 path)                                  |
| tradesearch (image)                                   | Search-strings                                                |
| custom (user snips)                                   | Cheat-sheets, search-strings use-cases, map-tracker mechanics |
| close button / info panel                             | Clone-frames auto-hide                                        |

**Every one of these needs a picture of the game window.** About half of
Exile UI's PoE2 features depend on that.

## 5. Linux building blocks Waystone needs

| Block                       | Needed by                                       | Approach                                                                                                                                                                                                                           | Status                                                                     |
| --------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Copy item                   | Most features                                   | Existing `os_copy` (enigo XTest on Xwayland)                                                                                                                                                                                       | Exists. Needs the clipboard fixes (G6) and an advanced-copy decision (D5). |
| Omni-key context router     | Everything                                      | Rust: copy → classify item → route. Fallback: screen-check.                                                                                                                                                                        | Missing                                                                    |
| Game window capture         | Screen-checks, OCR, clone-frames, stash grid    | **Option A**: X11 `GetImage` on the game's Xwayland window from an X11 connection (no prompt, X11 games only) **[I]/[R]**. **Option B**: xdg-desktop-portal ScreenCast + PipeWire (works for any window, needs a one-time prompt). | Missing. Spike needed.                                                     |
| Image search / pixel checks | Screen-checks                                   | Template match on small snips (pure Rust)                                                                                                                                                                                          | Missing                                                                    |
| OCR                         | Rune-ninja, statlas                             | Tesseract (system package) or an embedded model                                                                                                                                                                                    | Missing. New dependency.                                                   |
| Input beyond Ctrl+C         | Search-strings, macros, filter apply, repricing | enigo XTest (same as today)                                                                                                                                                                                                        | Policy decision                                                            |
| Hotkeys that are held       | Omni-key hold, widget-key                       | The global-shortcut plugin gives press and release events. CapsLock and Tab as global keys need X11 grabs or KGlobalAccel **[R]**                                                                                                  | Partial                                                                    |
| Overlay stacking            | Everything                                      | KWin rule or layer-shell (`linux-wayland.md`)                                                                                                                                                                                      | Partial                                                                    |
| Data downloads              | Act-decoder layouts, anoints DB, poe.ninja      | Tauri HTTP plugin, allow list per host                                                                                                                                                                                             | Partial                                                                    |

## 6. Summary by status

- **Exists in some form (5)**: act-tracker guide (partial), timer (partial),
  act-decoder (as Qutm's layout widget), XP warning, trade link.
- **Missing, log or copy only, no new risk (12)**: act-tracker extras (fade,
  gear tracker, gem setups, gem pickups), item-info, map-info, context menu,
  enchant finder, essence tooltip, notepad, alarm, notifications,
  map-tracker (log part), localization.
- **Missing, needs game window capture (8)**: stash-ninja, Vaal Street,
  sekhema planner, statlas, rune-ninja, cheat-sheets detection, clone-frames,
  search-strings context.
- **Missing, needs new synthetic input (6)**: search-strings fill, chat
  macros, FilterSpoon apply, stash and async repricing fill, `/kills`,
  `/whois`.
- **Out of scope**: PoE1-only modules, updater, add-ons, Windows window
  control.

## 7. Suggested order

1. **Look and feel foundation**: Exile UI theme tokens, the font decision,
   the panel and grid components, menu-widget, omni-key and widget-key model.
   Rebuild the existing guide and layout widgets in that style, so there is
   one visual system from the start.
2. **No-risk parity**: act-tracker extras, item-info (replaces the current
   Price widget's display, keeps the price check as an addition), map-info,
   context menu, enchant finder, notepad and alarm, map-tracker (log part).
3. **PoB import → gem setups, gem pickups and gemcutting** (`build-import.md`).
4. **Capture spike** (Option A vs B), then screen-checks, then stash-ninja,
   Vaal Street, sekhema planner and cheat-sheets.
5. **OCR**: rune-ninja, statlas.
6. **Input features**, only after the policy decision: search-strings,
   chat macros, FilterSpoon apply, repricing.

## 8. Decisions

All seven were decided on 2026-12-13 in
`docs/decisions/0001-product-and-platform-decisions.md`: E1 Alegreya SC by
default, Fontin when installed; E2 runtime icon download; E3 narrow input
rule; E4 keypress-only capture, X11 first; E5 optional Tesseract; E6
CapsLock and Tab (F2 fallback); E7 keep the trade price check. The original
questions:

| ID  | Question                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| E1  | Font: get permission or a license for Fontin SmallCaps, use the user's own font file, or ship a lookalike?                                       |
| E2  | Game art icons: bundle, download on first run, or redraw?                                                                                        |
| E3  | Synthetic input beyond Ctrl+C (search fill, chat commands, field fill). `AGENTS.md` forbids new input automation today. Allow some, all or none? |
| E4  | Screen capture: is a portal prompt acceptable, or X11-only capture?                                                                              |
| E5  | OCR engine: system Tesseract (an extra package for users) or an embedded engine?                                                                 |
| E6  | Default hotkeys: keep Exile UI's CapsLock omni-key and Tab widget-key on Linux?                                                                  |
| E7  | Keep Qutm's trade price check as a Waystone-only extra next to Exile UI's item-info?                                                             |
