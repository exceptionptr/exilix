# ADR 0001: Product and platform decisions

- Status: accepted
- Date: 2026-12-13
- Decided by: Claude, with authority delegated by the owner ("You make all
  the decisions")
- Context: `docs/audit/*.md`, especially `implementation-backlog.md` (D1–D7)
  and `exile-ui-parity.md` (E1–E7)

## Product

**Waystone is an independent Linux app that replaces Exile UI for Path of
Exile 2.** It covers Exile UI's PoE2 features with the same look and feel.
Qutm's code is the starting point only.

## Decisions

### Already carried out

| ID | Decision |
| --- | --- |
| D1 | The updater is removed completely (plugin, crate, permission, config, UI, CI signing env). No self-update. |
| D3 | Tests use `bun test` (built into Bun). No Vitest. |
| D7 | No `upstream` remote. No contributions back to Qutm. |

### New

| ID | Decision | Why | Consequence |
| --- | --- | --- | --- |
| **D2** Identity | Rename to **Waystone**. Tauri identifier `io.github.exceptionptr.waystone`. App id and binary `waystone`. On first start, if the new data dir has no `store.json`, copy it from the old `qutm` data dir (one-time migration, old files left in place). Regenerate the KWin rule for the new app id and remove the old `qutm-keep-above` group. | An independent app needs its own data dir and window id. Users of the old build keep their guides, layouts and profiles. | Do it in a single dedicated PR, because it touches the data dir, the KWin rule, the trade `User-Agent`, icons and the README together. |
| **D4** Persistence | Keep `plugin-store` JSON for settings, with a `schemaVersion` key and a migration runner. Move caches (poe.ninja, trade stats) to a separate store file. Add SQLite (`rusqlite` with the bundled feature) **only** when map-tracker and Vaal Street logs arrive. | Settings are small and JSON works. Run and trade logs need queries and export. | No SQLite now. |
| **D5** Copy mode | **Advanced copy (Ctrl+Alt+C) by default**, like Exile UI. Read the game's `poe2_production_Config.ini` (Proton prefix) to detect rebinds of the copy key and the "advanced item descriptions" key, as Exile UI does. Plain Ctrl+C stays as a setting. | Exile UI's item-info needs the `{ Prefix Modifier … (Tier: N) }` headers (`item-checker.ahk:1428-1437`). Qutm's parser expects them too. | This changes `os_copy` (enigo). That is authorized by this ADR. Capture plain and advanced fixtures first. |
| **D6** Overlay on KDE Wayland (superseded by ADR 0002: layer-shell) | Keep the KWin rule as the supported path now. Run a gtk-layer-shell spike for tao/GTK in the Linux reliability phase, and adopt it if it works without patching Tauri. | The KWin rule exists and is opt-in. Layer-shell is cleaner but unproven with Tauri. | Write ADR 0002 after the spike. |
| **E1** Font | **Ship Alegreya SC** (SIL Open Font License) as the default. **Use Fontin SmallCaps automatically when it is installed on the system** (fontconfig name "Fontin SmallCaps"), and let the user pick a font file in Settings (as Exile UI's `alt_font*` does). Do not bundle Fontin. | The bundled Fontin is "All rights reserved", and the free exljbris license does not clearly allow embedding it in apps. Alegreya SC is a humanist small-caps serif under OFL. | Users who install Fontin themselves get the exact look. Include `OFL.txt` with the font. Compare the two side by side before release. |
| **E2** Game art icons | Do not bundle new game art. Download item and currency icons at runtime from the URLs that GGG's and poe.ninja's APIs return, and cache them in the app cache dir. UI glyphs (arrows, checkmarks, bullets) are redrawn as our own SVGs. The existing `src/assets/icons/*.webp` stay until their source is checked (`dependencies-and-licenses.md`). | Redistributing GGG art under a new brand is avoidable. Runtime fetching is what web tools do. | Icons are missing offline until the first fetch. Text labels are the fallback. |
| **E3** Synthetic input | **Allowed, narrowly.** One user keypress may produce **at most one** in-game action, and only one of: (1) copy item, (2) fill the in-game search box, (3) send **one** chat command, (4) fill a text field the user is editing. Each input feature is **off by default** and says what it sends. **Never**: movement, skills, flasks, item clicks, trade confirmation, timers, loops, repeats, or anything that runs without a keypress. Alt+Tab "return to game" stays as it is. | This matches Exile UI's practice and GGG's one-action-per-keypress guideline, and keeps gameplay automation out. | `AGENTS.md` "Game safety" updated to this rule. Search-strings, chat macros, FilterSpoon apply and repricing become possible. |
| **E4** Screen capture | Capture **only on a user keypress** (omni-key, widget-key). First choice: read the game's X11 window from Xwayland (no prompt; works while PoE2 runs as an X11 client). Fallback: xdg-desktop-portal ScreenCast (one-time prompt) when the game is Wayland-native. Continuous capture (clone-frames) comes last and is opt-in. Captures stay in memory and are never written to disk unless the user saves a calibration snip. | No prompt in the common case, and no background capture. | Capture spike before any screen-check feature. |
| **E5** OCR | **Optional system Tesseract**, called as the `tesseract` CLI. It is an Arch `optdepends`. If it is missing, rune-ninja and statlas show "install tesseract" instead of failing. | No large model in the app and no native linking. Arch packages it. | OCR features are optional. |
| **E6** Default hotkeys | **Omni-key: CapsLock**, restoring the caps-lock state after use (Exile UI does the same). **Widget-key: Tab**, but only if the hotkey spike shows Tab can be passed through to the game (the game uses Tab for its map overlay). Otherwise the default widget-key is **F2**. All keys can be changed. | Same muscle memory as Exile UI wherever Linux allows it. | Verify in the hotkey spike (`linux-wayland.md` W5, W6, W15). |
| **E7** Trade price check | **Keep** Qutm's trade price check as a Waystone extra, opened from item-info. It gets the Exile UI look and the fixes in `price-check.md`. Exile UI-style item-info is the primary item view. | Useful, and Exile UI does not have it. | The Price widget becomes a secondary panel. |

## Revised order of the first PRs

The goal changed from "improve Qutm" to "Exile UI replacement", so the price
widget fixes move later. That widget's display will be replaced by
item-info.

1. **PR 1: tests and CI** (unchanged scope; see `implementation-backlog.md`).
2. **PR 2: Client.txt reliability and game discovery** (was PR 3). Also
   reads `poe2_production_Config.ini` for D5.
3. **PR 3: design foundation.** Exile UI theme tokens (gray, blue, choc,
   custom), the font stack (E1), and panel, grid, button and roll-bar
   components. Resolution-based font size. Widget-key and omni-key routing
   skeleton (no new features yet).
4. **PR 4: rename and data migration** (D2).
5. Then: item-info (with advanced copy, D5), map-info, act-tracker parity,
   PoB import. Then the capture spike (E4).

## Revisit when

- exljbris grants app embedding for Fontin (E1 → bundle Fontin).
- GGG changes its third-party tool policy (E3, E4).
- The layer-shell spike succeeds (D6).
