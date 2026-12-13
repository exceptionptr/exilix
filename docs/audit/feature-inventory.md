# Feature inventory

Status categories, as the assignment asks for:

- **Verified existing**: the code path exists and was traced end to end in
  source. It has **not** been run. No runtime claim is made.
- **Broken**: the source shows a defect that breaks the feature in a
  reachable case.
- **Incomplete**: it works for part of the spec's scope.
- **Missing**: no code.
- **Needs research**: depends on game, API or compositor behavior that
  cannot be settled from the source.

| Feature | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Client.txt tailing | Verified existing, **incomplete** | `lib.rs:106-139` | No handling of truncation or rotation. Polls every 50 ms forever. Re-selecting the file starts a **second** tail loop (`File.ts:16-44` calls `startTailing` with no guard; the old loop never stops). |
| Area detection | Verified existing | `lib.rs:23-36`, `Tracker.ts:33-41` | Hideouts filtered. History unbounded. |
| Level-up / character | Verified existing, **broken in part** | `Character.ts:24-38` | Party members' level-ups overwrite the class (`s.name === s.name`). |
| Game focus → overlay visibility | Verified existing | `lib.rs:65-99`, `ShowOverlay.ts` | No crash or exit detection without the "graceful" line. |
| Overlay window | Verified existing | `tauri.conf.json`, `App.tsx:50` | One maximized transparent window. |
| Above-game stacking on KDE Wayland | Incomplete, needs research | `kwin-rule.sh`, `lib.rs:290-332` | Opt-in KWin rule. App-id match. Plasma 6 only. See `linux-wayland.md`. |
| Click-through (passthrough) | Verified existing, needs research | `Passthrough.ts` | Whole window only. Errors not checked. |
| Global hotkeys | Verified existing, **broken in part** | `Shortcut.ts` | X11-only backend. Infinite retry on registration failure (`Shortcut.ts:38-46`). |
| Return to game (Alt+Tab) | Needs research, probably broken on Wayland | `lib.rs:264-287`, `App.tsx:119` | XTest into Xwayland while a Wayland surface has focus. |
| Clipboard item capture | Verified existing, **broken in part** | `lib.rs:204-258` | Non-text clipboard contents are destroyed. Errors not shown in the UI. |
| Item parser | Verified existing, **broken in part**, needs research | `ParseItem.ts` | Needs advanced-copy headers but sends Ctrl+C. `i++` look-ahead bug. State leaks between scans. English only. |
| Trade query | Verified existing | `CreateQuery.ts` | Instant-buyout only. 10 cheapest. No relaxation when nothing matches. |
| Trade search + fetch | Verified existing, **broken in part** | `PriceChecker.ts:84-160` | HTTP status ignored. Errors look like "no results". Empty fetch issued. |
| Rate limiting | Incomplete, **broken in part** | `RateLimiter.ts` | Hard-coded policy. 10 s bucket never synced. Crash on fewer than 4 rules. |
| poe.ninja estimates | Verified existing, **broken in part** | `Overviews.ts`, `PriceChecker.ts:56-82` | Uniques keyed by id but looked up by name **[R]**. Estimates look like listings. All-or-nothing refresh. |
| Trade stat table | Verified existing, **broken** | `Mods.ts:73-98` | Refetched on every check after a league change. An empty table is persisted on failure. |
| Price UI states | **Incomplete** | `ItemRenderer.tsx:787-832`, `Price.tsx:36` | No loading, empty or error states. |
| Open trade site | Verified existing | `ItemRenderer.tsx:806-815` | URL not encoded. |
| League selection | Verified existing, incomplete | `Settings.tsx:84-88,265-272` | Hard-coded list of 4 leagues. Not fetched from the API. |
| Campaign guide | Verified existing, **incomplete** | `Zone/*`, `assets/guide.json` | Acts 5–6 missing compared with Exile UI. No next-zone preview, league-start mode or optional toggle. See `campaign-and-gems.md`. |
| Guide editor | Verified existing | `ZoneEditor.tsx` | Uses legacy daisyUI 4 classes. |
| Guide import/export | Verified existing, incomplete | `Guide.ts:208-257` | No schema validation or version. |
| Bundled guide updates | **Missing** | `Guide.ts:40-55` | The stored copy always shadows the bundled one. |
| Character profiles | Verified existing, incomplete | `Profiles.ts` | Switch detected only on `G1_1`. Saved only on close and on switch. |
| Sessions / timers | Verified existing, incomplete | `Sessions/*` | Zone-to-zone durations. No act or campaign timer. Unbounded. |
| Level/XP warning | Verified existing, needs research | `LevelWarning.tsx` | Formula currency **[R]**. |
| Layout maps | Verified existing | `Layout/*`, `assets/layouts.json` (94 areas) | Variants, icons, lines, editor, import/export. Same shadowing problem as the guide. |
| Inventory valuation | Verified existing, incomplete | `Inventory/*` | Manual one-item-per-press list, valued only with poe.ninja. No stash, no history. |
| Guided tours | Verified existing | `Help/Tour.ts` | |
| Tray menu | Verified existing | `TrayIcon.ts` | Factory reset may not persist (`store.clear()` without `save()`) **[R]**. |
| Auto-update | Verified existing, **wrong target for a fork** | `Updater.tsx`, `tauri.conf.json` | Points at upstream Qutm. On by default. |
| Settings persistence | Verified existing | `Store.ts`, `CreatePersistedSignal.ts` | One JSON file. No schema version, no migrations, no backup. |
| Widget position, width, transparency | Verified existing | `WidgetBase.tsx:126-150` | Pixel positions. No monitor awareness. No height or scale. |
| Widget scaling | **Missing** | | Only a global text-size slider. |
| Per-widget hotkeys | Incomplete | | 3 hotkeys: overlay toggle, item scan, inventory add. |
| Separate settings window | **Missing** | | Settings live in the overlay. |
| Steam / Proton / Client.txt discovery | **Missing** | `File.ts:27-28` | The dialog defaults to a Windows path. |
| Running-game detection | **Missing** | | Inferred from log lines only. |
| Diagnostics export | **Missing** | | Logs exist, but nothing collects them. |
| Backup / restore | Partial | | Guide and layout export only. |
| PoB2 build import | **Missing** | | See `build-import.md`. |
| Gem tracker | **Missing** | | |
| Gem database | **Missing** | | |
| Item info overlay (separate from price) | Partial | `ItemRenderer.tsx` | Shows the parsed filters and mods for pricing. No tiers or ranges shown as info. No build relevance. |
| SQLite, migrations | **Missing** | | Spec asks for them. Needs a decision. |
| Automated tests | **Missing** | | See `test-coverage.md`. |
| PR CI | **Missing** | `.github/workflows/` | Release workflow only. |
| Arch package | **Missing** | | Listed in the README but not built by any workflow. |
| Localization (non-English client) | **Missing** | | Parser and log matching are English only. |
| Endgame tools (P3) | **Missing** | | Waystone parsing exists only for price queries. |
