# Implementation backlog

> **Goal update (2026-12-13).** Waystone is an independent Linux app. It
> replaces Exile UI for Path of Exile 2: all of its PoE2 features, with the
> same look and feel. Qutm is only the starting code base. This changes the
> spec's "own visual language, inspired by Exile UI" into "match Exile UI's
> look". The next step is an Exile UI feature and UI inventory (see the end
> of this file).

Ordered by what blocks a usable release on KDE Plasma Wayland. Each item
links to the audit finding it addresses. **Decision** means an owner
decision is needed first (`AGENTS.md`: ask before adding dependencies,
widening capabilities, or changing the updater, signing or release).

Priority: **P0** release-blocking or data-safety · **P1** core spec feature ·
**P2** important · **P3** later.

## 0. Decisions

> All decisions below were made on 2026-12-13. See
> `docs/decisions/0001-product-and-platform-decisions.md`. It also replaces
> the PR order in section 2: PR 1 tests and CI, PR 2 Client.txt and
> discovery, PR 3 design foundation, PR 4 rename (D2).

| ID | Decision | Why now | Ref |
| --- | --- | --- | --- |
| D1 | **Decided 2026-12-13: updater removed completely.** Removed `@tauri-apps/plugin-updater`, `tauri-plugin-updater`, the `updater:default` permission, the `plugins.updater` config and `createUpdaterArtifacts`, `Updater.tsx`, the tray item "Check for Updates", the Settings switch, and the signing env in `release.yml`. Waystone has no self-update. | Today a fork build would replace itself with upstream Qutm | `dependencies-and-licenses.md` §Fork-identity |
| D2 | Name, identifier and app-id plan, **with a store migration** from the `qutm` data dir | The identifier controls the data dir and the KWin rule match | same |
| D3 | **Decided 2026-12-13: `bun test`** (built into Bun, no new dependency). | Needed by PR 1 | `test-coverage.md` |
| D4 | Persistence: keep `plugin-store` JSON with a schema version, or move to SQLite as the spec says | Every later feature persists data | `architecture.md` §Persistence |
| D5 | Copy mode: plain Ctrl+C or advanced Ctrl+Alt+C (touches `enigo` code, ask first) | The parser depends on it | `price-check.md` §2 |
| D6 | Overlay strategy on Wayland: KWin rule (today) or a layer-shell spike | Biggest Linux risk | `linux-wayland.md` |
| D7 | **Decided 2026-12-13: no upstream.** Waystone is an independent app built from Qutm's code. There is no `upstream` remote and no PRs go to Qutm. Branch model (`develop` / `feature/*`) still open. | Spec §2.1 | `architecture.md` |

## 1. Backlog

### Game integration and Linux (P0)

| ID | Item | Size | Ref |
| --- | --- | --- | --- |
| G1 | Extract log parsers to `src-tauri/src/log.rs` with `cargo test` | S | `test-coverage.md` §1 |
| G2 | One tailer per app: cancel the previous `tail_file` on re-select, handle truncation and rotation, back off when idle | M | `feature-inventory.md` (Client.txt) |
| G3 | Emit only NPC dialogue as `log-quote`, not every `": "` line | S | `campaign-and-gems.md` |
| G4 | Steam/Proton/Client.txt auto-discovery in Rust (libraryfolders.vdf, AppID 2694490, Flatpak/Snap roots, both log locations) with manual override. Fix the Windows `defaultPath`. | M | `linux-wayland.md` §Game detection |
| G5 | Fix `Shortcut.ts` infinite retry. Show registration errors in the UI. | S | `linux-wayland.md` §Global shortcuts |
| G6 | `os_copy`: keep non-text clipboard contents (or at least do not clear them), and show copy failures in the UI | S, **ask (enigo-adjacent)** | `linux-wayland.md` §Clipboard |
| G7 | Run the manual Wayland matrix W1–W15. Write `docs/compatibility/plasma-6.md`. | M | `linux-wayland.md` |
| G8 | Layer-shell overlay spike for tao/GTK (ADR) | M–L | D6 |
| G9 | Global shortcuts on Wayland: KGlobalAccel (D-Bus) or the GlobalShortcuts portal, with X11 grab fallback | L, **dependency** | `linux-wayland.md` |
| G10 | Monitor-aware widget positions (store the output, clamp on load, react to scale and monitor changes) | M | `linux-wayland.md` §Multi-monitor |
| G11 | Detect a game crash (no graceful close line), for example by checking the process or the log's mtime | S–M | `linux-wayland.md` §Focus |
| G12 | KWin rule: check `General/rules` membership, add an uninstall path, make the app id a constant shared with the bundle id | S | `linux-wayland.md` §KWin rule |

### Price check and items (P0)

| ID | Item | Size | Ref |
| --- | --- | --- | --- |
| C1 | Capture item and API fixtures (plain + advanced, 30+) | S | `price-check.md` §Data |
| C2 | `parseItem` regression tests P1–P17. Fix the `i++` look-ahead, `multiLineMod` leak, header bounds, "Quality" swallow, `Requirements:` block | M | `price-check.md` §2 |
| C3 | `Mods.ts`: update the `modsLeague` signal, never persist an empty table, show errors | S | `price-check.md` §7 |
| C4 | Trade client: check `response.ok`, show API `error.message`, skip the fetch for 0 results, add `?query=`, encode the league, handle 429 and `Retry-After` on both endpoints | M | `price-check.md` §4 |
| C5 | Rate limiter: read the policy from the headers, handle any number of rules, fix the 10 s bucket and ordering, cover the fetch policy | M | `price-check.md` §5 |
| C6 | Price UI: loading, no-results, error, rate-limited states. Show **estimates** with a separate label, source and age. Show count and total. | M | `price-check.md` §8 |
| C7 | poe.ninja: per-category failure handling, look up uniques by name, check `core.primary` | S–M | `price-check.md` §6 |
| C8 | Fetch league list from the API instead of a hard-coded list | S, capability ok | `feature-inventory.md` |
| C9 | Relax the query and retry when nothing matches. Make the "10 cheapest" choice and status filter configurable. | M | `price-check.md` §3 |
| C10 | Item info view (tiers, ranges, requirements) separate from price filters | M | spec 7.4 |

### Persistence and data safety (P0/P1)

| ID | Item | Size | Ref |
| --- | --- | --- | --- |
| S1 | Add a schema version to the store and a migration runner. First migration: none (stamp v1). | S | `architecture.md` |
| S2 | Bundled vs user guide and layouts: keep the bundled version and offer updates | M | `campaign-and-gems.md` |
| S3 | Cap `tracker.history` and `session`. Move the price cache out of the settings file. | S | `architecture.md` |
| S4 | Factory reset: `await store.save()` after `clear()` | XS | `architecture.md` |
| S5 | Guide and layout import validation (schema, size) | S | `campaign-and-gems.md` |
| S6 | Backup/restore of the whole store. Diagnostics bundle (logs + versions + store without secrets). | M | spec 6 |

### Campaign (P1)

| ID | Item | Size | Ref |
| --- | --- | --- | --- |
| A1 | Versioned guide schema with tags (`mandatory`, `optional`, `leaguestart`), typed rewards and triggers, plus a migrator from today's format | M | `campaign-and-gems.md` §Recommendations |
| A2 | Acts 5–6 content from a recorded source (Exile UI, MIT), with provenance | M | same |
| A3 | Next-zone preview, optional toggle, league-start mode | M | spec 7.1 |
| A4 | Character detection beyond `G1_1`. Fix the class overwrite bug. | S | `campaign-and-gems.md` |
| A5 | Act and campaign timer built on `Sessions` | S | spec 7.1 |

### Builds and gems (P1)

| ID | Item | Size | Ref |
| --- | --- | --- | --- |
| B1 | PoB2 decode + parse + normalize in Rust with fixtures B1–B12 | L, **dependencies** | `build-import.md` |
| B2 | Gem database from PoB2 `Gems.lua` (generated, with provenance) | M | same |
| B3 | Gem tracker widget (required, missing, upcoming, by act) | L | spec 7.3 |

### Foundation (P1)

| ID | Item | Size | Ref |
| --- | --- | --- | --- |
| F1 | PR CI: tsc, lint, build, cargo fmt, clippy, test | S | `test-coverage.md` §7 |
| F2 | `THIRD_PARTY_NOTICES.md` and data manifests | S | `dependencies-and-licenses.md` |
| F3 | README: Bun commands (not npm), Linux install, KWin rule explanation | S | `architecture.md` |
| F4 | Replace legacy daisyUI 4 classes in `ZoneEditor.tsx` and `LayoutEditor.tsx` (12 uses) | S | `AGENTS.md` |
| F5 | Arch `PKGBUILD` (the README already promises `.pkg.tar.zst`) | M | `architecture.md` §Build |
| F6 | `docs/architecture/*.md` and the first ADRs (D1–D6) | S | spec 11 |

### Later (P2/P3)

Visual redesign (spec phase 2) **after** P0 items; separate settings window;
per-widget scale and hotkeys; inventory history; localization; endgame tools.

## 2. Recommended first three PRs

These come before the visual redesign on purpose. They make the existing
features **observable and testable**, then fix the two subsystems that most
affect "useful during gameplay": price results and game-log reliability.

### PR 1: test harness, fixtures and CI (no behavior change)

- **Scope**
  - Move `parse_area`, `parse_level_up`, `parse_overlay` and `parse_quote`
    from `lib.rs` to `src-tauri/src/log.rs`, unchanged. Add table-driven
    `cargo test`s with redacted real `Client.txt` excerpts.
  - Add the JS test runner chosen in D3. Add `parseItem` and `buildQuery`
    snapshot tests over captured item fixtures (C1). Tests that show today's
    known bugs are added as `todo`/`skip` with a link to the backlog id, so
    the PR stays green and the bug is recorded.
  - Add `.github/workflows/ci.yml` running tsc, lint, build, `cargo fmt --check`,
    `cargo test` and the JS tests on PRs.
- **Affected modules**: `src-tauri/src/lib.rs` (moves only),
  `src-tauri/src/log.rs` (new), `tests/fixtures/**`,
  `src/components/Price/utils/*.test.ts`, `package.json` (test script,
  maybe a dev dependency), `.github/workflows/ci.yml`.
- **Risks**: fixture capture needs the game (manual step). Redact character
  names and account names. `bun test` (D3) must handle the `@/` path alias and
  `resolveJsonModule` imports (`augments.json`). Check this first. CI runner time. A plugin-log mock is needed because `ParseItem.ts`
  imports `@tauri-apps/plugin-log` at module scope.
- **Acceptance criteria**
  - `cargo test` runs at least 15 log-line cases and passes.
  - The JS test command runs at least 20 item fixtures (plain and advanced)
    and passes. Known-bug cases are marked and reference backlog ids.
  - CI is green on the PR. `tsc`, `lint` and `build` have no new warnings.
  - The diff of `lib.rs` is moves only. App behavior is unchanged (manual
    smoke: zone tracking still updates).
  - Fixture provenance is recorded (game version, date, copy mode).

### PR 2: price-check correctness and visible results

- **Scope**: C3, C4, C6, plus the parser fixes from C2 that PR 1's
  fixtures show. Specifically:
  - `Mods.ts`: update `modsLeague` after a refresh. Do not persist an empty
    table. Expose an error.
  - `PriceChecker.ts`: check `ok` on search and fetch. Parse the API error.
    Skip the fetch when `result` is empty. Pass `?query=`. Encode the
    league. Honor `Retry-After` and 429 on both endpoints. Return a typed
    result `{kind: "listings" | "estimate" | "empty" | "error" | "rateLimited", …}`.
  - `ItemRenderer.tsx` / `Price.tsx`: loading, empty, error and
    rate-limited states. Estimates labelled "poe.ninja estimate · updated Xh
    ago", visually distinct from listings. Show `total`.
  - `ParseItem.ts`: fix the look-ahead loop (`j++`), bounds checks, and reset
    `multiLineMod` per call.
  - Copy-mode decision D5 is **not** in this PR unless the owner approves
    touching `os_copy`.
- **Affected modules**: `src/components/Price/utils/{Mods,PriceChecker,PriceState,ParseItem,RateLimiter?}.ts`,
  `src/components/Price/{ItemRenderer,Price}.tsx`, tests from PR 1.
- **Risks**: the UI changes the price widget, so it needs a check against
  the visual-redesign plan (keep it minimal and use existing daisyUI
  classes). Trade API behavior (the `?query=` need, error body shape) must be
  confirmed with recorded responses. Rate-limit changes must never make
  the client **more** aggressive than today.
- **Acceptance criteria**
  - Q2, Q3, Q5, Q8–Q10, Q12–Q14 from `price-check.md` pass as automated
    tests with recorded responses.
  - P3, P5 and P6 pass.
  - Manual: an invalid league shows an error message in the widget, not an
    empty list. A currency item shows a labelled estimate. A rare with
    no matches shows "No listings".
  - After a league change, the stats endpoint is called exactly once per
    session (verified in the logs).
  - No new lint or type warnings. `bun run build` passes.

### PR 3: Client.txt reliability and Linux game discovery

- **Scope**: G2, G3, G4, G5, S3 (history cap only).
  - Rust: one managed tail task (store a handle in Tauri state and cancel
    or replace it on re-select). Detect truncation or rotation (size < pos,
    or inode change) and reopen. Poll less often when idle.
  - Rust: emit `log-quote` only for NPC dialogue lines. Keep the event
    names and payloads unchanged so the frontend does not need to change.
  - Rust: `discover_client_txt()` command for native, Flatpak and Snap
    Steam, `libraryfolders.vdf`, both log locations. Fill in the setup
    flow's path field and let the user override it. Fix the Windows default
    path.
  - TS: fix the `Shortcut.ts` retry loop. Cap `tracker.history` (for
    example 200 entries) with a store migration that trims existing data.
- **Affected modules**: `src-tauri/src/{lib.rs,log.rs,game/discovery.rs}`,
  `src/lib/{File,Shortcut}.ts`, `src/components/Settings/SetupFlow.tsx`,
  `src/components/Zone/utils/Tracker.ts`, tests.
- **Risks**: the `log-quote` filter might drop lines the guide's `quotes`
  rely on. Run every quote key in `guide.json` through the new filter in a
  test. Capping the history could change `preq` and `condition` matching for
  long-lived characters, so the cap must be larger than the deepest
  campaign `preq` chain. Discovery must never scan outside known Steam roots
  (privacy and performance). Pure Rust VDF parsing avoids a new dependency.
- **Acceptance criteria**
  - Tests: append, partial line, truncation, rotation and delete/recreate
    cases pass for the tailer.
  - Every quote key in `guide.json` still passes the new quote filter (test).
  - Discovery tests pass over fake roots (native, Flatpak, Snap, extra
    library, both log locations, none found).
  - Manual on the target machine: first run finds `Client.txt` without a
    dialog. Re-selecting the file does not duplicate zone history entries.
    Binding an already-taken hotkey shows an error and does not loop.
  - `cargo check` and `cargo test` pass, and `tsc`, lint and build add no
    warnings.

## 3. Explicitly not recommended yet

- **The visual redesign** before PRs 1–3. It would hide the missing UI states
  instead of fixing them, and it changes the same files.
- **Switching to SQLite** before D4 and S1. Adding a schema version to the
  current store is enough for now.
- **Splitting into `crates/`** before there is domain logic in Rust to split.
  Start with modules in `src-tauri/src/` and split once PoB import (B1) lands.

## 4. Exile UI parity inventory (added 2026-12-13; written: see `exile-ui-parity.md`, decisions E1–E7)

Before the backlog above is re-ranked, write `docs/audit/exile-ui-parity.md`:

- One row per Exile UI module (`modules/*.ahk`): what it does in PoE2, its
  data files, its settings, and whether it applies to PoE2 at all.
- For each: Waystone status (exists in Qutm / partial / missing), and how it
  would work on Linux.
- Flag every module that relies on **screen capture, pixel checks or OCR**
  (`screen-checks.ahk`, `_ocr thread.ahk`, `clone-frames.ahk`) or on
  **sending input** (`macros.ahk`, `omni-key.ahk`, search-string pasting).
  On Wayland these need portals. `AGENTS.md` forbids new input automation
  without asking.
- Visual reference: screenshots of each Exile UI panel at 1080p and 1440p,
  its font (`data/Fontin-SmallCaps.ttf`; check its license before bundling),
  colors and spacing.

## 5. Build notes (2026-12-13)

- Owner ran `bun install`, `bunx tsc --noEmit`, `bun run lint`, `bun run build`
  after the updater removal: all clean. The only warning is Vite's
  "chunk larger than 500 kB" (main JS chunk 615 kB, 246 kB gzipped). This
  warning is not caused by the updater removal. Code-splitting the editors
  and tours is a later P2 item.
