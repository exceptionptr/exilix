# Exilix

A Linux replacement for Exile UI for Path of Exile 2: the same PoE2 features,
with the same look and feel, using Exile UI's data (`src/assets/exile-ui/`,
MIT). Linux (KDE Plasma Wayland) is the main target. The code started from
Qutm (Apache 2.0, see `NOTICE`); none of Qutm's features remain (ADR 0004).

Product and platform decisions are in `docs/decisions/`. Read
`docs/decisions/0001-product-and-platform-decisions.md` before starting a
feature. Research notes (Exile UI parity, Linux, PoB import) are in
`docs/audit/`.

## Stack (check before writing code)

| Layer   | Use                             | Do not use                                         |
| ------- | ------------------------------- | -------------------------------------------------- |
| UI      | **Solid 2.0** (`@solidjs/web`)  | Solid 1.x or React patterns                        |
| Desktop | **Tauri 2**                     | Tauri 1 APIs, `allowlist`, `@tauri-apps/api/tauri` |
| CSS     | **Tailwind CSS 4** (CSS-first)  | `tailwind.config.js`, `@tailwind` directives       |
| Widgets | **daisyUI 5**                   | daisyUI 4 class names                              |
| Tooling | Bun, Vite 8, TypeScript, oxlint | npm/yarn/pnpm lockfiles                            |

Exact versions are in `package.json` and `src-tauri/Cargo.toml`. Your training
data may be older than these. When unsure, read the docs instead of guessing:

- Solid: `node_modules/solid-js/skills/solid-2.0/SKILL.md` and
  `node_modules/solid-js/CHEATSHEET.md`. These win over the primer below.
- Tauri: https://v2.tauri.app/llms.txt
- daisyUI: https://daisyui.com/llms.txt
- Tailwind: https://tailwindcss.com/docs

## Commands

- `bun install`
- `bun run tauri dev`: run the app
- `bun run lint`: oxlint with the Solid 2 rules (`src` and `tests`)
- `bun run typecheck`: app and tests (`build` does not typecheck)
- `bun test`: frontend tests in `tests/` (Tauri packages are stubbed in
  `tests/setup/tauri-mocks.ts`)
- `bun run build`: frontend build
- `bun run test:rust`: Rust unit tests
- `cargo check --manifest-path src-tauri/Cargo.toml`: after Rust changes

Before finishing, run typecheck, lint, `bun test`, build, and for Rust
changes `bun run test:rust`, and add no new warnings. Say what you could not
verify in the running app.

Tests use real data only: copied item text, `Client.txt` lines and API
responses go in `tests/fixtures/` with their source noted, and personal
names and chat are redacted. A known bug is written as `test.failing` with
the correct expectation; turn it into `test` when the bug is fixed. Modules
that tests import must not import `.tsx` files: keep state and logic in
`.ts` modules (for example `Settings/SettingsState.ts`).

## Layout

- `src/App.tsx`: root; mounts widgets and handles lifecycle
- `src/Document.tsx`: HTML shell. There is no `index.html`
- `src/components/<Feature>/`: UI and feature state
- `src/lib/`: shared helpers (store, shortcuts, passthrough, profiles)
- `src/assets/`: `exile-ui/` (Exile UI data and images, kept byte-identical)
  and fonts. `bun scripts/exile-data.ts <Exile-UI checkout>` refreshes the
  data files; installed copies get newer data by themselves (ADR 0008).
  Features read Exile UI data through `src/lib/ExileData.ts`, so a
  downloaded file can replace the built-in one. A change the code must
  follow raises `FORMAT` in `src-tauri/src/data.rs`.
- `src-tauri/src/lib.rs`: all Rust commands and plugin setup
- `src-tauri/capabilities/`: permissions

Import from `src/` with the `@/` alias.

## App conventions

- "Passthrough" on means clicks go to the game. Interactive controls should be
  hidden while `passthrough()` is true.
- Build movable widgets on `WidgetBase`, and wrap top-level widgets in `Guard`
  (error and loading boundary).
- Persisted settings use `createPersistedSignal`. Add its hydrate function to
  `HydratePersistedSignals`.
- The store has `autoSave: false`: call `store.save()` after `store.set()`.
- Clean up every Tauri `listen` / `onCloseRequested` unlisten function.
- Log with `@tauri-apps/plugin-log`.
- Any `innerHTML` must go through `safeHtml` (DOMPurify).

## Tauri 2

- `invoke` comes from `@tauri-apps/api/core`.
- New command: write it in `lib.rs` and add it to `generate_handler!`.
  JS passes camelCase args (`filePath`) for Rust snake_case (`file_path`).
- New plugin: add both the JS package and the crate (same minor version),
  register it in `lib.rs`, and grant its permission in `capabilities/`.
- HTTP requests use `fetch` from `@tauri-apps/plugin-http`. A new host must be
  added to the `http:default` allow list in `capabilities/default.json`.
- Linux renders with WebKitGTK. Do not assume Chromium-only web features work.

## Tailwind 4 and daisyUI 5

- All config is in `src/App.css` (`@theme`, `@plugin`).
- There is one dark theme, `custom`. Use theme colors (`bg-base-200`,
  `text-base-content`, `text-primary`) and the `poe-*` colors.
- **`base-100` is transparent**, because this is an overlay. Components that
  default to it (modals, inputs, and so on) may need `bg-base-200`.
- Class names must appear as complete strings in source. Do not assemble them
  (`text-${color}`).
- Do not use removed v4 classes: `form-control`, `label-text`,
  `input-bordered`, `select-bordered`, `card-bordered`, `card-compact`,
  `btm-nav`.
- Shared widget styles are the `ex-*` classes in `src/App.css` and the
  components in `src/components/ui/Ex.tsx`. Use them instead of daisyUI
  widgets.

## Boundaries

- **Game safety:** never read game memory or inject into the game.
  Synthetic input is allowed only as ADR 0001 E3 says: one user keypress
  produces at most one in-game action, and only one of these: copy item,
  fill the in-game search box, send one chat command, or fill a text field
  the user is editing. Each such feature is off by default. Never automate
  movement, skills, flasks, item clicks or trade confirmation, and never use
  timers, loops or repeats. Screen capture happens only on a user keypress
  (E4), with one exception: while the user has switched stash-ninja on, it
  looks at the stash area repeatedly, in towns and hideouts only (ADR 0005).
- Ask before adding dependencies, widening capabilities, or changing the
  signing or release workflow. The updater follows ADR 0006: it
  installs only after a click.
- Do not break saved user data (store keys, guide and layout import formats)
  without a migration.
- Branches: work in `feature/...` or `fix/...` off `develop` and merge into
  `develop`. A release merges `develop` into `master` and tags `master`
  (`vX.Y.Z`, equal to `package.json`). `master` is what users get: the
  website deploys from it and the release workflow builds from its tags.
  Publishing the draft release also updates the AUR package `exilix-bin`
  (`.github/workflows/aur.yml`, `packaging/aur/`).
- Version: edit `package.json` only. `scripts/sync-version.js` updates
  `Cargo.toml` at build time.

<!-- BEGIN solid-2.0-primer -->
<!-- Generated by scripts/sync-agent-files.mjs from agents/solid-2.0-primer.md. Edit the primer and re-run; edits inside this block are overwritten. -->

<!-- Source of truth: packages/solid/skills/solid-2.0/SKILL.md in solidjs/solid (branch next). Copied here, minus its frontmatter, so templates carry it without a network; keep the two in step. -->

# Solid 2.0 for agents

Solid is not React, and 2.0 is not 1.x. Pattern-matching from either is the
dominant bug source. Every name below is a `solid-js` export unless noted;
DOM APIs (`render`, `hydrate`, `Portal`, `dynamic`) are in `@solidjs/web`.

## Three rules

1. **Props are read, not destructured; pass values, not accessors.**
   - Wrong: `function C({ name }) {}` and `<C value={count} />`
   - Right: `function C(props) { return <p>{props.name}</p>; }` and `<C value={count()} />`
2. **`createEffect` takes two functions: compute (tracks), then apply (side effects).**
   - Wrong: `createEffect(() => { el.title = count(); });`
   - Right: `createEffect(() => count(), v => { el.title = v; });`
3. **Stores are written through the draft.**
   - Wrong: `setStore("user", "name", "B")` or `setStore(produce(s => ...))`
   - Right: `setStore(s => { s.user.name = "B"; });`

## 1.x → 2.0 corrections

Nothing in the left column exists in 2.0.

| Wrong (1.x)                                    | Right (2.0)                                                       |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| `import { createStore } from "solid-js/store"` | `import { createStore } from "solid-js"`                          |
| `import { render } from "solid-js/web"`        | `import { render } from "@solidjs/web"`                           |
| `"jsxImportSource": "solid-js"`                | `"jsxImportSource": "@solidjs/web"`                               |
| `createEffect(fn)` (one argument)              | `createEffect(compute, apply)`                                    |
| `onMount(fn)`                                  | `onSettled(() => { setup(); return cleanup; })`                   |
| `createEffect(on(dep, fn))`                    | `createEffect(() => dep(), v => fn(v))`                           |
| `const [d] = createResource(id, fetchX)`       | `const d = createMemo(() => fetchX(id()))` under `<Loading>`      |
| `d.loading` / `d.error`                        | `<Loading>` or `isPending(() => d())` / `<Errored>`               |
| `refetch()`                                    | `refresh(d)` (`affects(d); refresh(d)` to read as pending)        |
| `<Suspense>` / `<SuspenseList>`                | `<Loading>` / `<Reveal>`                                          |
| `<ErrorBoundary>`                              | `<Errored fallback={(err, reset) => ...}>` (heals automatically)  |
| `<Index each={xs}>`                            | `<For each={xs} keyed={false}>`                                   |
| `batch(fn)`                                    | not needed: updates batch per microtask; `flush()` applies now    |
| `startTransition` / `useTransition`            | built-in transitions: `action(...)`, `isPending`, optimistic APIs |
| `createComputed`                               | `createMemo`, split `createEffect`, or `createSignal(fn)`         |
| `mergeProps` / `splitProps` / `unwrap`         | `merge` / `omit` / `snapshot`                                     |
| `produce`, `createMutable`, `modifyMutable`    | draft setters are the default in `createStore`                    |
| `createSelector`                               | `createProjection` (or `createStore(fn)`)                         |
| `<Ctx.Provider value={v}>`                     | `<Ctx value={v}>`                                                 |
| `classList={{ a: x() }}`                       | `class={{ a: x() }}` or `class={["base", { a: x() }]}`            |
| `use:dir={x}` / `attr:` / `on:` / `tabIndex`   | `ref={dir(x)}` / plain attributes / `onClick` / `tabindex`        |
| `onError` / `catchError`                       | `<Errored>` or `createEffect(c, { effect, error })`               |
| `from(source)` / `observable`                  | return an AsyncIterable from a computation                        |

Also:

- Reads lag writes: `setX(1); x()` still returns the old value until the
  microtask or `flush()`. In tests, `flush()` before asserting.
- No writes inside a memo, effect compute, or component body (dev throws).
  Write from event handlers, `onSettled`, or actions.
- No reactive reads at the top of a component body; read in JSX, a memo, or
  `untrack`. Flow callbacks (`<For>`, `<Show>`, `<Match>`) are owners, not
  tracking scopes: read their accessor arguments in JSX, not at the top.
- `<For>`: default gives a raw item and an index accessor; `keyed={false}`
  gives an item accessor and a plain number. `<Repeat>`: `i` is a number.
- `onClick={cond() ? a : b}` binds once; decide inside a stable handler.

## Primitives to reach for

| Primitive                                                          | Use                                                                                     |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `createSignal(0)` / `createSignal(() => fetchUser(id()))`          | plain signal / writable derived value, sync or async; read by calling it                |
| `createMemo(() => fetchX(id()))`                                   | read-only derived value; a Promise result is pending until it lands                     |
| `createProjection(async () => api.list(), [], { key: "id" })`      | read-only derived store with keyed reconciliation                                       |
| `createOptimisticStore(() => api.list(), [])`                      | store whose optimistic writes revert when the transition settles                        |
| `action(function* (x) { write(); yield api.put(x); refresh(d); })` | mutation with transition coordination; optimistic writes go inside                      |
| `until(() => confirmed(), { timeout })`                            | Promise that resolves when a predicate turns truthy; `yield` it in an action            |
| `isPending(() => d())`                                             | true while a change to `d` is in flight (input changed or `affects()` declared)         |
| `latest(d)`                                                        | peek at the in-flight value during a transition                                         |
| `refresh(d)`                                                       | re-ask the source after a server write; quiet unless preceded by `affects(d)`           |
| `<Loading on={id()}>` `<Errored>` `<Reveal>` `<Repeat>` `<For>`    | async boundary (`on` re-arms it), error boundary, sibling order, range list, keyed list |

## Pointers

- Full reference: `node_modules/solid-js/CHEATSHEET.md`; the same text is
  the `solid-2.0-cheatsheet` skill in `node_modules/solid-js/skills/`.
- Diagnostics: dev builds print `[CODE] message` plus an `in <App> › …`
  owner line. The first report of each code ends with a footer naming
  `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`, one section
  per code (`STRICT_READ_UNTRACKED`, `REACTIVE_WRITE_IN_OWNED_SCOPE`,
  `LOADING_ON_OUTSIDE_HOLD`, …). Fix the cause; never suppress a code.
- Evidence loops: `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`
  (`captureArtifact`). With `@solidjs/vite-plugin`'s `diagnostics` option the
  dev server answers `POST /__solid/diagnostics` (`begin`, `active`, `whyDidRun`,
  `costs`, `end`).
- Lint: `eslint-plugin-solid`, config `v2`
  (`import solid from "eslint-plugin-solid/configs/v2"`) or `v2-strict`.
- Docs: https://v2.solidjs.com (Solid 2.0 docs; `/llms.txt` and
  `/llms-full.txt` for agents). Migration guide: `documentation/solid-2.0/MIGRATION.md`
  in the repository.

<!-- END solid-2.0-primer -->
