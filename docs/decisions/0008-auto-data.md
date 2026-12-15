# ADR 0008: Exile UI's data stays current without a release

Status: accepted (owner, 2026-12-15)

## Context

Exilix uses Exile UI's data: the campaign guide and its areas, the
act-decoder hint words, item bases and drop tiers, map-info mods, and the
stash-ninja tab layouts. Exile UI updates them after game patches and
league starts. Copying them by hand into a new Exilix version each time
leaves players with old data between releases, and makes releases that
only change data.

## Decision

- **A nightly workflow** (`.github/workflows/exile-data.yml`) checks out
  master (the code players run), pulls Exile UI and copies its data with
  `scripts/exile-data.ts`, the same script that makes the built-in copy. It
  then runs the app's tests on the data. When the tests pass and the data
  changed, it signs `manifest.json` (format, version, Exile UI commit, and
  each file's SHA-256 and size) with the release key and publishes the
  files on the GitHub release `data`. That release is a prerelease and
  never "latest", so the updater's URL is not affected. No pull request:
  the owner chose full automation.
- **The app** (`src-tauri/src/data.rs`) looks at start, once, when "keep
  exile ui's data current" is on (default on, in Settings > general >
  updates). It takes data only when the manifest is signed by the release
  key, its format is the one the app reads (`FORMAT`), and it is newer
  than both the built-in data and the data it already has. It downloads
  every file, checks each checksum and size, and only then swaps the whole
  set into
  `~/.local/share/io.github.exceptionptr.exilix/exile-data`. Nothing is
  used before the next start.
- **At start**, Rust checks the saved set again and hands it to the page
  before the page's code runs. Each feature (`src/lib/ExileData.ts`) uses
  a downloaded file only if it loads. Otherwise it logs why and uses the
  built-in copy, file by file.
- **Format:** a change in Exile UI's data that the app's code must follow
  needs a new Exilix version. Then `FORMAT` is raised, and older copies
  ignore data in the new format and keep their own.
- **Only data:** text and JSON files. Images (the act-decoder's zone
  layouts and icons) are not updated this way. Nothing downloaded runs as
  code.
- Our corrections to Exile UI's stash layouts (`stash-tabs-fixed.json`)
  still apply on top of the downloaded layouts.

## Consequences

- Players get Exile UI's data fixes within a day of Exile UI, without
  updating Exilix.
- If the tests fail on new data, nothing is published: players keep the
  last good set, and the failed nightly run shows the change to follow.
- The release key's secret is used by one more workflow.
- Exile UI's license file is published with the data.
- The workflow reads `data.rs` from master, so it publishes only after
  0.1.0 is on master.
