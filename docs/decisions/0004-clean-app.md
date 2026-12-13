# ADR 0004: Waystone keeps none of Qutm's features

- Status: accepted
- Date: 2026-12-13
- Decided by: the owner ("remove inventory and session, completely remove
  everything that has to do with original Qutm"), Claude (details)
- Carries out: ADR 0001 D2 (rename). Replaces: ADR 0001 E7 (keep the price
  check).

## Decision

Waystone is Exile UI's PoE2 features on Qutm's technology, and nothing else.

- **Removed features:** price check (trade API, poe.ninja overviews, the
  league setting), inventory, session timer, the setup wizard, Qutm's chat
  quote events in Rust, and the leftover daisyUI styles. The removed
  persisted keys (`showPrice`, `showInventory`, `showSession`, `league`,
  `overviews`, ...) stay in old stores and are ignored.
- **First start:** in place of the wizard, Waystone uses the Client.txt it
  finds in Steam and opens Settings.
- **Identity (D2):** name Waystone, identifier
  `io.github.exceptionptr.waystone`, binary and crate `waystone`, a new
  icon in the style of an alchemy orb (`src-tauri/icons/icon.svg`, drawn
  for Waystone, not game art), version reset to 0.1.0.
- **Data:** on the first start, `store.json` is copied from the old `qutm`
  data dir (`migrate_old_store` in `lib.rs`); the old files stay. The KWin
  rule is now `waystone-keep-above`, and installing it removes the old
  `qutm-keep-above` rule.
- **Repository:** new README; Qutm's website deploy workflow and the audits
  of Qutm's code (architecture, feature inventory, price check, test
  coverage, backlog) are removed. ADRs 0001-0003 stay as written.
- **What still names Qutm:** `LICENSE` (Apache 2.0, with Vyary's copyright),
  `NOTICE` and the README credits, which Apache 2.0 requires for a
  derived work; the data migration and the old KWin rule id.

## Consequences

- KDE asks again for the input permission, because the app id changed.
- The http plugin stays, allowed for poe.ninja only, for stash-ninja.
- Price checking may come back later as Exile UI-style stash-ninja prices.
