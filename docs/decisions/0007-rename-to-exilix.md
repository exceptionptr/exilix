# ADR 0007: Waystone is renamed to Exilix

Status: accepted (owner, 2026-12-15)

## Context

Before the first public release, another Linux overlay for Path of Exile 2
turned out to use the same name: `kriskruse/waystone` on GitHub (since June
2026), packaged on the AUR as `waystone`. Two PoE2 overlays for Linux with
one name would confuse players, and the AUR name was taken. Version 0.1.0
was built as a draft but never published, so nobody had installed it.

## Decision

- The app is called **Exilix** (Exile UI + Linux). Identifier
  `io.github.exceptionptr.exilix`, binary and crate `exilix`, repository
  `exceptionptr/exilix`, website `https://exceptionptr.github.io/exilix/`,
  Arch package `exilix-bin`, monitor variable `EXILIX_MONITOR`, KWin rule
  `exilix-keep-above`.
- "Waystone" stays wherever it means the game's map item (map-info).
- The icon stays.
- The release is still 0.1.0, the first one. The unpublished Waystone draft
  and its tag are deleted.

## Consequences

- On the first start, Exilix copies `store.json` from the Waystone data dir
  (or, failing that, from Qutm's) so settings and guide progress carry over.
- Installing the KWin rule removes the Waystone and Qutm rules.
- KDE asks again once whether the app may control input devices, because
  that permission belongs to the app id.
- GitHub redirects the old repository address, but not the old website
  address.
