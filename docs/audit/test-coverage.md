# Test coverage audit

## Current state

- **[V]** There are no automated tests. No `#[test]` or `#[cfg(test)]` in
  `src-tauri/src`. No `*.test.ts` or `*.spec.ts`. No test runner in
  `package.json`. `AGENTS.md` says "There are no tests."
- **[V]** There are no test fixtures (no item texts, no log excerpts, no API
  responses).
- **[V]** CI does not check anything on pull requests. Only
  `.github/workflows/release.yml` builds, and only on tags.
- **[V]** The static checks that exist are `bun run lint` (oxlint with
  `eslint-plugin-solid` v2 rules) and `bunx tsc --noEmit`. **Not run in this
  audit** because `bun` is not installed here. `cargo check` was run on the
  baseline: it passed with 0 warnings.

## What is easy to test today without refactoring

| Code | Why it is easy | Runner |
| --- | --- | --- |
| `parse_area`, `parse_level_up`, `parse_overlay`, `parse_quote` (`lib.rs:23-104`) | Pure `&str → Option<T>` functions | `cargo test`, no new dependency |
| `parseItem` (`ParseItem.ts`) | Pure apart from `@tauri-apps/plugin-log` calls and the `mods` store | Vitest with a mock of `@tauri-apps/plugin-log` and a seeded `mods` |
| `buildQuery`, `buildStats`, `modIdExceptions` (`CreateQuery.ts`) | Pure given `mods` | Vitest |
| `RateLimiter`, `updateTimes` (`RateLimiter.ts`) | Pure apart from `Date.now` and logs | Vitest with fake timers |
| `content` memo and `isTaskDone` (`Content.ts`) | Depend on `guide` and `tracker` stores only | Vitest + Solid `flush()` |
| `simpleParseItem` (`InventoryState.ts:91`) | Pure (not exported yet) | Vitest |

Vitest is a **new dev dependency** and needs approval under `AGENTS.md`. An
alternative with no new dependency is `bun test`, which is built into Bun and
already used as the package manager. **[R]**: whether `bun test` resolves the
`@/` alias and the Solid JSX transform for the code under test. The pure `.ts`
modules above do not need JSX.

## Proposed strategy

### 1. Log parsing (Rust, `cargo test`)

- Move the parsers into `src-tauri/src/log.rs` (no behavior change) and add
  table-driven tests from **real** `Client.txt` excerpts in
  `tests/fixtures/logs/`. Redact the character names.
- Cases: area with `hideout`; level-up for self and for a party member;
  focus gained or lost; `Set Source [(unknown)]`; NPC dialogue; chat lines
  (`#`, `$`, `@` prefixes) that must **not** count as quotes; CRLF; non-UTF-8
  bytes.
- Tailer tests (after the refactor in backlog item G2): append, partial line,
  truncation (`len < pos`), rotation (file replaced), file deleted and
  recreated. Use `tempfile` (dev-dependency, needs approval) or `std::env::temp_dir`.

### 2. Item parsing (TS)

- 30+ fixtures captured from the game (plain **and** advanced copy) in
  `tests/fixtures/items/*.txt`, plus `expected/*.json` snapshots of
  `parseItem` and of `buildQuery` output.
- A regression rule: every parser bug fix adds its fixture.
- Cases P1–P17 in `price-check.md`.

### 3. Build import (Rust)

- Real PoB2 exports in `tests/fixtures/pob2/`. Cases B1–B12 in
  `build-import.md`. Snapshot the normalized model (with `insta`, if approved,
  or plain JSON compare).

### 4. Price queries

- Pure: `buildQuery` snapshots (Q1).
- Network: wrap `fetch` behind a small `TradeClient` interface so tests can
  inject recorded responses (headers included) for Q2–Q16. Do not call the
  real trade API in CI (GGG rate limits, terms of use).

### 5. Overlay lifecycle

- What can be automated: Solid component tests for widget states (loading,
  empty, error) once they exist. They need a DOM environment
  (`happy-dom`/`jsdom`, new dependency).
- What cannot be automated meaningfully in CI: stacking, click-through,
  focus and Xwayland input. Use the **manual matrix** in `linux-wayland.md`
  (W1–W15). Record the results per release in
  `docs/compatibility/<plasma-version>.md`.

### 6. Linux integration

- Steam discovery: a pure function over a fake filesystem root
  (`libraryfolders.vdf` old and new format; Flatpak and Snap roots; Proton
  prefix vs `steamapps/common/.../logs`). Sin's Guide's
  `tests/test_steam_paths.py` is a good checklist of cases.
- KWin rule: test the generated script or config values as strings. Do not
  run `kwriteconfig6` in CI.

### 7. CI (new workflow, needs approval for any new action)

On every PR: `bun install --frozen-lockfile`, `bunx tsc --noEmit`,
`bun run lint`, `bun run build`, `cargo fmt --check`,
`cargo clippy -- -D warnings` (after the baseline is fixed),
`cargo test`, plus the JS test command. Use an Ubuntu runner with the same
apt packages as `release.yml`. Add an Arch container job later for packaging.
