# Architecture audit

Audit date: 2026-12-13. Baseline commit: `e67b291` (`master`, clean tree).

## How to read these documents

Every finding carries one of these tags:

| Tag | Meaning |
| --- | --- |
| **[V]** | Verified by reading the source at the cited file and line. |
| **[I]** | Inferred from how a dependency is documented or known to behave. Not observed in this repository. |
| **[R]** | Needs runtime testing or outside research before it can be relied on. |

No production code was changed for this audit. Nothing was run in the app. The
only build step run was `cargo check` on `src-tauri` (it passed with no
warnings). `bun` is not installed on the audit machine, so `tsc`, `oxlint` and
`vite build` were **not** run.

## Repository identity

- **[V]** `origin` is `git@github.com:exceptionptr/waystone.git`. There is no
  `upstream` remote yet. 183 of the 184 commits are by `Vyary`, so this is
  Qutm's history under a new remote.
- **[V]** The product is still branded Qutm everywhere: `package.json`
  (`"name": "qutm"`), `src-tauri/tauri.conf.json` (`productName`, `identifier: "qutm"`),
  `src-tauri/Cargo.toml` (`name = "qutm"`, `authors = ["Vyary"]`), the KWin
  rule id `qutm-keep-above` (`src-tauri/kwin-rule.sh`), the trade
  `User-Agent` (`Qutm/<ver> (contact: https://qutm.app)`) and `README.md`.
- **[V]** The updater points at upstream releases and its public key
  (`tauri.conf.json` → `plugins.updater.endpoints` =
  `https://github.com/Vyary/qutm/releases/latest/download/latest.json`).
  Auto-update is **on by default** (`src/components/Updater.tsx:7-11`,
  default `true`). A build of this fork would update itself to the next
  upstream Qutm release. See `dependencies-and-licenses.md` and the backlog.

## Size

About 9,800 lines of source: 369 lines of Rust (`src-tauri/src/lib.rs`) and
about 9,400 lines of TypeScript/TSX. The data files in `src/assets/` are about
145 KB of JSON plus 49 `.webp` icons.

## Runtime shape

One Tauri 2 process with **one** webview window, `main`
(`src-tauri/tauri.conf.json` → `app.windows[0]`):

- `transparent: true`, `alwaysOnTop: true`, `decorations: false`,
  `skipTaskbar: true`, `shadow: false`, `focusable: true`, created at 0×0.
- **[V]** On load, `App.tsx:50-55` calls `getCurrentWindow().maximize()` and
  then `enablePassthrough()`. The overlay is a full-screen transparent window
  on whichever monitor the window manager picks. Widgets are absolutely
  positioned `div`s inside it (`WidgetBase.tsx:156-160`).
- **[V]** There is no separate settings window. Settings, setup, tours and
  editors are all drawn inside the same overlay window.
- **[V]** "Passthrough" is `setIgnoreCursorEvents(true)` on the whole window
  (`src/lib/Passthrough.ts`).

```
 Client.txt ──tail_file (Rust, 50 ms poll)──► Tauri events ──► Solid signals/stores ──► widgets
                                             show-overlay           ShowOverlay.ts       Zone, Layout
                                             area-entered           Tracker/Layout/      Price, Inventory
                                             character-level-up     Sessions/Profiles    Sessions, Settings
                                             log-quote              Content.ts
 Hotkey (global-shortcut plugin) ─► scanItem() ─► invoke("os_copy") (enigo Ctrl+C + clipboard poll)
                                   ─► parseItem ─► buildQuery ─► trade2 API / poe.ninja ─► Price widget
```

## Backend (Rust)

All backend code is in `src-tauri/src/lib.rs`. `main.rs` only calls
`qutm_lib::run()`.

| Command | Lines | Purpose |
| --- | --- | --- |
| `tail_file(window, file_path)` | `lib.rs:106-139` | Opens `Client.txt`, seeks to the end, and polls `read_line` every 50 ms **forever**. Emits `show-overlay`, `character-level-up`, `area-entered` and `log-quote`. |
| `os_copy(app)` | `lib.rs:204-258` | Writes a sentinel to the clipboard, sends Ctrl+C with `enigo`, polls the clipboard for up to 500 ms, restores the old clipboard, and returns the text. |
| `alt_tab()` | `lib.rs:264-287` | Sends Alt+Tab (Cmd+Tab on macOS) with `enigo`. |
| `should_offer_kwin_rule()` | `lib.rs:316-319` | True on KDE + Wayland when `kwinrulesrc` has no `qutm-keep-above` rule with `layer=overlay`. |
| `install_kwin_rule()` | `lib.rs:321-332` | Runs the embedded `kwin-rule.sh` with `bash -euc`. |

Log parsers (pure functions, easy to test, **no tests yet**):
`parse_area` (`:23`), `parse_level_up` (`:45`), `parse_overlay` (`:65`),
`parse_quote` (`:101`).

Plugins registered (`lib.rs:345-359`): single-instance, clipboard-manager,
http, fs, updater, dialog, process, global-shortcut, store, log (Info level),
opener.

**[V]** The Rust side holds no state, has no domain types beyond the event
payloads, and runs no background tasks apart from `tail_file`.

## Frontend (Solid 2 + Tailwind 4 + daisyUI 5)

Entry point: `src/App.tsx`. `src/Document.tsx` is the HTML shell.

### `src/lib/`

| File | Role |
| --- | --- |
| `Store.ts` | One `@tauri-apps/plugin-store` file, `store.json`, with `autoSave: false`, loaded with top-level `await`. |
| `CreatePersistedSignal.ts` | Signal backed by a store key. Hydrated in bulk by `HydratePersistedSignals`. |
| `File.ts` | Picks `Client.txt` (dialog defaults to a **Windows** path, `:28`) and starts `tail_file`. |
| `Shortcut.ts` | Wraps `plugin-global-shortcut` `register`/`unregister`, keeps per-name refcounts, and persists bindings. |
| `Passthrough.ts` | Click-through toggle. |
| `ShowOverlay.ts` | `showOverlay` signal, driven by the `show-overlay` log events. |
| `Profiles.ts` | Per-character snapshots (character + tracker + sessions). A character switch is detected by entering `G1_1`. |
| `Overviews.ts` | poe.ninja exchange and unique price overviews, cached for 12 hours in the store. |
| `KWin.ts` | Frontend wrapper for the KWin rule commands. |
| `TrayIcon.ts` | Tray menu: settings, tours, import/export, reset, update check, quit. |
| `Hotkeys.ts` | Solid wrapper for the `@tanstack/hotkeys` recorder, used by `ShortcutRecorder`. |
| `CloseOverlay.ts` | Signal: "clicking the backdrop returns to the game". |

### `src/components/`

| Feature | Files | Notes |
| --- | --- | --- |
| Widget frame | `WidgetBase.tsx`, `Guard.tsx` | Drag, width resize, transparency. Position, width and transparency are stored per widget name (`<name>Pos`, `<name>Width`, `<name>Transparency`). `Guard` = `<Show>` + `<Errored>` + `<Loading>`. |
| Zone guide | `Zone/Zone.tsx`, `Zone/ZoneEditor.tsx`, `Zone/LevelWarning.tsx`, `Zone/utils/{Guide,Tracker,Content,Character,Towns}.ts` | See `campaign-and-gems.md`. |
| Layout | `Layout/{Layout,LayoutEditor}.tsx`, `Layout/LayoutState.ts` | Per-zone layout variants with icons and lines on normalized 0..1 coordinates (`src/assets/layouts.json`, 94 zones). |
| Price | `Price/Price.tsx`, `Price/ItemRenderer.tsx`, `Price/utils/*` | See `price-check.md`. |
| Inventory | `Inventory/{Inventory.tsx,InventoryState.ts}` | Adds one item per F5 press (Ctrl+C on the hovered item) to a virtual list and values it with poe.ninja. It is **not** a stash or inventory scanner. |
| Sessions | `Sessions/{Sessions.tsx,SessionsState.ts}` | Zone-to-zone time records built from `area-entered` and `show-overlay`. |
| Settings / setup | `Settings/{Settings,SetupFlow,KWinRuleCard,WidgetToggle}.tsx` | Tabbed settings drawn in the overlay. First-run flow: pick Client.txt, set the overlay shortcut, pick widgets and league, offer the KWin rule. |
| Help | `Help/Tour.ts`, `driver-theme.css` | `driver.js` guided tours. |
| Misc | `ShortcutRecorder.tsx`, `Updater.tsx` | |

### Event wiring

**[V]** Several modules each subscribe to the same Tauri events with
module-level `listen` promises:

- `area-entered`: `Tracker.ts:33`, `LayoutState.ts:44`, `SessionsState.ts:26`, `Profiles.ts:84`
- `show-overlay`: `ShowOverlay.ts:15`, `SessionsState.ts:62`, `Profiles.ts:94`
- `character-level-up`: `Character.ts:24`
- `log-quote`: `Content.ts:52`

There is no central game-session model. Each feature reads the raw events on
its own.

## Persistence

**[V]** Everything is in one JSON file through `plugin-store` (`store.json` in
the app data dir). There is no schema version and no migrations. Keys
(collected from `store.set/get/delete` and `createPersistedSignal`):

`filePath`, `showSetup`, `league`, `textSize`, `RTL`, `dev`,
`autoWidgetWidth`, `update`, `showZone`, `showLayout`, `showPrice`,
`showInventory`, `showSession`, `overlay` / `itemScan` / `scanAndAdd` (hotkeys,
keyed by shortcut name), `<widget>Pos|Width|Transparency`, `guide`, `towns`,
`tracker`, `character`, `layouts`, `layoutZone`, `inventory`, `session`,
`profiles`, `overviews`, `timestamp`, `overviewLeague`, `mods`, `modsLeague`.

Consequences:

- **[V]** `guide`, `towns` and `layouts` are copied from the bundled JSON into
  the store on first run and read from the store after that
  (`Guide.ts:40-55`, `Towns.ts`, `LayoutState.ts:237`). Guide or layout
  fixes shipped in a later release never reach existing users unless they
  reset their data.
- **[V]** The price cache (`overviews`, about 15 poe.ninja categories) and the
  full trade stat table (`mods`) live in the same file as user settings, and
  every `store.save()` rewrites all of it.
- **[V]** "Factory Reset All Data" calls `store.clear()` then `relaunch()`
  without `store.save()` (`TrayIcon.ts:125-130`). With `autoSave: false`,
  whether the clear reaches disk before the relaunch is **[R]**.

## Logging

**[V]** `tauri-plugin-log` at Info level. The frontend logs with
`@tauri-apps/plugin-log`. Every price check logs the full clipboard text and
the parsed item at Info level (`PriceState.ts:84-87`).

## Build and release

- **[V]** `bun run tauri build` → `beforeBuildCommand` runs
  `scripts/sync-version.js`, which copies `package.json` `version` into
  `Cargo.toml`. This is why `Cargo.toml` says `0.8.9` while `package.json`
  says `0.9.6`.
- **[V]** `.github/workflows/release.yml`: on `v*` tags, builds with
  `tauri-action@v1` on macOS (x2), `ubuntu-22.04`, `ubuntu-22.04-arm` and
  Windows, signs updater artifacts with `TAURI_SIGNING_PRIVATE_KEY`, and
  creates a **draft** release. `bundle.targets: "all"` gives AppImage, deb
  and rpm on Linux.
- **[V]** `.github/workflows/trigger-deploys.yml` calls Cloudflare and Vercel
  deploy hooks for the upstream website.
- **[V]** There is **no CI on pull requests**: no lint, typecheck, test or
  build check.
- **[V]** The README lists an Arch `.pkg.tar.zst`, but no workflow builds one.
  It is not produced by `tauri-action` from Ubuntu runners. **[I]**
- **[V]** The README's Development section uses `npm`, but `AGENTS.md` and
  `bun.lock` use Bun.

## How this compares with the target architecture in the spec

| Spec layer | Today |
| --- | --- |
| A. Desktop runtime | One overlay window. No separate settings window. Window management is spread across `App.tsx`, `Passthrough.ts` and `KWin.ts`. |
| B. Game integration | `tail_file` plus log parsers in `lib.rs`. The frontend has a Client.txt picker. No Steam or Proton discovery, no detection of a running game. |
| C. Domain services | Mixed into `src/components/*/utils` and shaped by the UI (for example `Item` mirrors trade filter groups). Nothing is in Rust. |
| D. Frontend | Present. |
| E. Persistence | One JSON store with no versions and no migrations. |

The spec asks for SQLite, `tracing`, Vitest and a custom design system. None of
these is in the repository. `AGENTS.md` requires approval before new
dependencies are added. Each of these needs an ADR and an explicit decision
(see `implementation-backlog.md`).
