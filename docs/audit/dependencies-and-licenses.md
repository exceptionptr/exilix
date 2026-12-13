# Dependencies and licenses audit

Tags: **[V]** verified, **[I]** inferred, **[R]** needs checking. This is an
engineering inventory, not legal advice.

## This repository

- **[V]** License: Apache-2.0 (`LICENSE`, `package.json` `"license"`).
  `Cargo.toml` has no `license` field.
- **[V]** There is no `NOTICE` file and no third-party attribution file.
  Apache-2.0 §4 requires keeping any `NOTICE` from upstream. Qutm has none.
  A fork must keep `LICENSE` and add a notice of modifications to changed
  files or in a `NOTICE`.
- **[V]** All history up to `e67b291` is by Vyary (and one other
  contributor). A rebrand must keep Vyary's copyright and the Apache
  license.

### Bundled data and assets with unknown provenance

| Asset                          | Size                              | Provenance in the repo | Concern                                                                                     |
| ------------------------------ | --------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------- |
| `src/assets/guide.json`        | 54 KB, 105 areas                  | None recorded          | Community-authored guide text. Author and source not stated.                                |
| `src/assets/layouts.json`      | 54 KB, 94 areas                   | None recorded          | Layout positions, probably hand-made by Vyary. **[R]**                                      |
| `src/assets/towns.json`        | 101 area code → name              | None recorded          | Game strings (GGG).                                                                         |
| `src/assets/augments.json`     | 33 KB, rune/soul-core text → name | None recorded          | Game data (GGG), probably derived from the trade API or game files.                         |
| `src/assets/icons/*.webp` (49) |                                   | None recorded          | Probably game art or community-made icons. **[R]** before redistribution under a new brand. |
| `src-tauri/icons/*`            |                                   | Qutm app icon          | Must be replaced (spec 2.3: own branding).                                                  |

- **[V]** `src/components/Price/utils/ItemClasses.ts` and `CreateQuery.ts`
  hard-code trade API category and stat ids. These are API facts, not
  copyrightable expression **[I]**, but record the source anyway.

## Runtime dependencies

### JavaScript (`package.json`)

| Package                                                                                                                  | Version | Purpose           | License **[I]**       |
| ------------------------------------------------------------------------------------------------------------------------ | ------- | ----------------- | --------------------- |
| `solid-js`, `@solidjs/web`                                                                                               | ^2.0.4  | UI                | MIT                   |
| `@tauri-apps/api` + plugins (clipboard-manager, dialog, fs, global-shortcut, http, log, opener, process, store, updater) | 2.x     | Tauri bindings    | MIT / Apache-2.0      |
| `@tanstack/hotkeys`                                                                                                      | ^0.42.0 | Shortcut recorder | MIT                   |
| `dompurify`                                                                                                              | ^3.5.1  | `safeHtml`        | MPL-2.0 or Apache-2.0 |
| `driver.js`                                                                                                              | ^1.14.0 | Guided tours      | MIT                   |

Dev: `@tauri-apps/cli`, `@solidjs/vite-plugin`, `@solidjs/diagnostics`,
`@solidjs/start-devtools`, `@types/node`, `tailwindcss`, `@tailwindcss/vite`,
`daisyui`, `eslint-plugin-solid`, `oxlint`, `typescript` (^7.0.2), `vite` (^8).

- **[V]** `bun.lock` is committed. There are no npm, yarn or pnpm lockfiles.
- **[V]** No test runner is installed (no Vitest).

### Rust (`src-tauri/Cargo.toml`, versions from `Cargo.lock`)

| Crate                                                                                                                | Purpose                      | Notes                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `tauri` 2 (`tray-icon`)                                                                                              | Runtime                      |                                                                                                                                 |
| `tauri-plugin-{opener,log,store,process,dialog,fs,http,clipboard-manager,global-shortcut,single-instance,updater}` 2 | Plugins                      | `global-shortcut` → `global-hotkey` 0.8 (X11 only on Linux). `clipboard-manager` → `arboard` 3.7 (`wl-clipboard-rs` + `x11rb`). |
| `enigo` 0.6.1                                                                                                        | Synthetic Ctrl+C and Alt+Tab | Linux backend: `x11rb` + `xkbcommon` (XTest). `AGENTS.md`: ask before touching.                                                 |
| `tokio` 1 (`fs`, `io-util`, `time`)                                                                                  | `tail_file`                  |                                                                                                                                 |
| `serde`, `serde_json`                                                                                                |                              |                                                                                                                                 |

- **[V]** The JS plugins are pinned with `~` (same minor), and the crates use
  `"2"`. `AGENTS.md` requires the same minor on both sides. `bun run update`
  plus `cargo update` can push the crate minor ahead of the JS package.
  Nothing checks this.
- **[V]** No `cargo deny` or `cargo audit`, and no license check in CI.

### Network endpoints (`capabilities/default.json` → `http:default`)

- `https://poe.ninja/*` (price overviews)
- `https://www.pathofexile.com/api/*` (trade2 search, fetch, data/stats)
- Updater: `https://github.com/Vyary/qutm/releases/latest/download/latest.json`
  (from `tauri.conf.json`, not the HTTP allow list)

## Fork-identity risks (need an owner decision; `AGENTS.md` says ask before changing the updater, signing or release)

1. **[V]** The updater endpoint and pubkey belong to upstream Qutm, and
   auto-update defaults to on (`Updater.tsx:7-11`). If this fork ships with
   them unchanged, the fork is silently replaced by upstream Qutm on the next
   upstream release. If the fork ships with a new key but the old endpoint,
   updates fail signature checks.
2. **[V]** The identifier is `qutm`. A new identifier changes the app data
   directory, so `store.json` (guides, layouts, profiles) will not be found.
   This needs a migration (`AGENTS.md`: do not break saved user data). It
   also breaks the KWin rule match (`wmclass "qutm qutm"`).
3. **[V]** The trade API `User-Agent` names `qutm.app` as the contact. The fork
   must use its own contact. Do not send personal data in it.
4. **[V]** `trigger-deploys.yml` calls upstream website deploy hooks. Remove it
   or point it at the fork's site.

## Reference projects: what may be reused

| Project                                           | License as found                                                                                         | Code reuse                                                                                                                                   | Data reuse                                                                                                                                                                                                                    |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exile UI (`Lailloken/Exile-UI`)                   | MIT, `LICENSE.md`, © 2022 Lailloken                                                                      | AutoHotkey, not directly reusable. Behavior and UX only.                                                                                     | Guide, areas, gems JSON: MIT covers the repository, but much of it is game data (area names, gem names). Keep the MIT notice. Record the commit. Do not ship game art from `img/` under our brand.                            |
| Sin's Guide (`jay9297/SinsGuide`)                 | **No LICENSE file.** `pyproject.toml` and README say MIT, and `metainfo.xml` says `project_license MIT`. | **[R]** Treat as "intent MIT, not formally granted" until the author adds a LICENSE file. Read it for ideas only. Re-implement, do not copy. | Its guide and gem data are, by its own README, **adapted from Exile UI**. Take the data from Exile UI (the clearer source), not from Sin's Guide.                                                                             |
| Path of Building PoE2                             | MIT (`LICENSE.md`, © 2016 David Gowor; also bundles third-party licenses, for example PUC-Rio Lua)       | Lua, not reused. The format knowledge is documented in `build-import.md`.                                                                    | `src/Data/*.lua` is generated from game files and marked `Gem data (c) Grinding Gear Games`. The MIT grant does not cover GGG's rights. Same position as every community tool. Record the source and do not claim it as ours. |
| Path of Upgrading (`coreydeli/path-of-upgrading`) | MIT, `LICENSE`, © 2026 Corey Deli. Files carry `SPDX-License-Identifier: MIT`.                           | C++/Qt. Not reusable directly. The patterns are useful (layer-shell overlay, KGlobalAccel, Xwayland XTest game input, test fakes).           | `data/slotmods.json`: **[R]** check provenance before use.                                                                                                                                                                    |

## Required process (from spec 2.3, made concrete)

1. Add `THIRD_PARTY_NOTICES.md` at the repository root. One section per
   imported or adapted component: source URL, commit, license text or
   SPDX id, files affected, and whether it was copied, adapted or used only as
   a reference.
2. Add `data/manifests/*.json` for every bundled dataset with
   `{source, commit, license, retrieved, transform}`.
3. Ask before adding any dependency (`AGENTS.md`). Each PR that adds one
   states its license.
4. Add `cargo deny check licenses` and a JS license check to CI (needs
   approval).
5. Replace `src-tauri/icons/*` and review `src/assets/icons/*` before the
   first release under the new name.
