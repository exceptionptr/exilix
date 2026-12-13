# Campaign guide and gem tracking audit

Tags: **[V]** verified in source, **[I]** inferred, **[R]** needs runtime or
external verification. Reference repositories were shallow-cloned on
2026-12-13: Exile-UI `9685d01` (2026-12-13), SinsGuide `b504f5c` (2026-06-16),
PathOfBuilding-PoE2 `868135a` (2026-12-12).

## Qutm today

### Data: `src/assets/guide.json`

- **[V]** Shape: `Record<AreaCode, { guide: Group[]; quotes: Record<string, true> }>`.
  `Group = { prev?: AreaCode; preq?: AreaCode[]; tasks: Task[] }`.
  `Task = { text: html; reward?: html; show?: true; hide?: true; condition?: string }`
  (`src/components/Zone/utils/Guide.ts:9-27`).
- **[V]** 105 area keys: `G1_*` to `G4_*`, `P1_*` to `P3_*`, plus `Abyss_*`,
  `ExpeditionSubArea_Kalguur_Act{1,2,3}` and `Sanctum_1_Foyer_1`. 515 tasks,
  120 with a `reward`. 8 areas have only empty tasks.
- **[V]** Text and rewards are HTML strings with Tailwind classes such as
  `<span class='text-poe-quest'>`. They are rendered with `innerHTML`
  through `safeHtml` (DOMPurify, only `span b i em strong br` and the
  `class` attribute; `Zone.tsx:40-44`).
- **[V]** There is no version field, no game-version field and no schema.
- **[V] Coverage gap compared with Exile UI.** Exile UI's
  `data/english/[leveltracker] areas 2.json` lists 7 groups. Its acts 5 and
  6 (`g5_*` with 18 areas, `g6_*` with 8 areas) have **no entries** in
  Qutm's guide. Exile UI's PoE2 guide begins with
  `<guide_is_ready_for_1.0_>` and has a "semi-optimized route for a5+6".
  Qutm's `P1–P3` keys do not appear in Exile UI's area list. **[R]**:
  confirm against the live game which area codes the current campaign
  uses, and whether the `P*` areas still exist.
- **[V]** Areas `G1_10` and `G4_11_1a` from Exile UI's list are also
  missing.

### Progression logic

- **[V]** Area changes come from `Generating level N area "CODE"` lines
  (`lib.rs:23-36`). Hideouts are ignored (`Tracker.ts:34`).
- **[V]** The group for the current zone is the first one whose `prev`
  equals the previous zone and whose `preq` areas all appear in `history`
  (`Content.ts:11-36`). If no group matches, the **previous** content stays on
  screen (`return prev ?? EMPTY`), so a stale page can be shown for an
  unknown area.
- **[V]** A task is marked done by:
  - an NPC line from the log (`log-quote`) that exactly matches a key in the
    zone's `quotes` (the character name is replaced by `Character`)
    (`Content.ts:51-69`), or
  - a manual click (`setFlag`/`removeFlag`), or
  - `condition` naming areas that are all in `history`.
- **[V]** `parse_quote` (`lib.rs:101-104`) emits **every** log line that
  contains `": "` (chat, system and debug lines alike). That is the event
  with the most traffic, and the frontend does a dictionary lookup for each
  one.
- **[V]** `tracker.history` grows without limit. Every area entered is
  `unshift`ed (`Tracker.ts:39`), including maps, and the whole history is
  stored again on every save and copied into each profile.
- **[V]** Character switch heuristic: entering `G1_1` saves the current
  profile and resets everything (`Profiles.ts:84-89`). A second character
  that does not start in `G1_1` (for example a league-start skip or a
  checkpoint) is not detected.
- **[V]** Character data comes only from level-up lines
  (`Character.ts:24-38`). The class-update condition
  `s.name === s.name && …` is always true, so **any** level-up line in the
  log, including from a party member, overwrites the class.
- **[V]** `stopZoneChecker` unsubscribes `listeningGame` but clears
  `listeningArea` twice (`Profiles.ts:105-112`). The `show-overlay` handler's
  `catch` also clears `listeningArea` (`:100`). These are copy-paste bugs,
  harmless today because the functions run once.
- **[V]** `LevelWarning.tsx` shows the XP penalty with a fixed formula
  (`:7-17`). **[R]** whether that formula is still correct for PoE2 1.0.

### Missing from the spec

| Spec item (7.1)                       | Status                                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------- |
| All current acts                      | **Incomplete** (acts 5–6 missing; see above)                                              |
| Zone-aware guide                      | Present                                                                                   |
| Current and next zone preview         | **Missing.** Only the current group is shown.                                             |
| Mandatory and optional objectives     | Present only as styling (`text-warning italic` "Optional:"). There is no data flag.       |
| Quest rewards                         | Present (`reward`)                                                                        |
| Permanent skill-point rewards         | Present as reward text. Not structured.                                                   |
| Automatic progression from Client.txt | Present (area + NPC quotes)                                                               |
| Manual progression                    | Present (click task, manual zone in editor)                                               |
| Campaign timer                        | Partial: `Sessions` records zone-to-zone times. There is no act or campaign timer.        |
| Character-specific progress           | Partial: `Profiles.ts` snapshots. Detection is fragile.                                   |
| Guide editor                          | Present (`ZoneEditor.tsx`; uses legacy daisyUI 4 classes, see `AGENTS.md`)                |
| Import/export                         | Present (tray menu). **No validation**: any JSON replaces the guide (`Guide.ts:231-257`). |
| League-start mode                     | **Missing**                                                                               |
| Optional objectives toggle            | **Missing**                                                                               |
| Guide updates for existing users      | **Missing.** The stored guide always wins over the bundled one.                           |

### Gem tracking

- **[V]** There is **no gem tracking** in the repository. Gems appear only as
  reward text and as `Skill Gems` in the price parser.

## Reference: Exile UI (MIT)

- **[V]** PoE2 files: `data/english/[leveltracker] default guide 2.json`
  (6 acts → pages → lines), `[leveltracker] areas 2.json` (7 groups of
  `{id, lvl, name, recommendation}`), `[leveltracker] gems 2.json`
  (`skill`, `support` and a third map of `name → [a, b]`), and
  `data/global/[leveltracker] tree 2 0_4.json` / `tree 2 0_5.json`.
- **[V]** The guide uses a compact text DSL:
  `enter areaidg1_2 ;; clearfell`, `(img:skill)`, `(quest:3_runes)`,
  `(color:ff8000)`, `(hint)_`, `optional:`, `leaguestart:`. Progression is
  keyed on area ids, the same as Qutm.
- **[I]** The `leaguestart:` and `optional:` prefixes map directly to the
  spec's league-start mode and optional-objectives toggle.
- **[R]** The meaning of the two numbers in `gems 2.json` (they look like
  act and vendor or tier) must be read from `modules/leveling tracker.ahk`
  before any reuse.
- Exile UI is written in AutoHotkey (`modules/*.ahk`). There is no code to
  reuse directly. The **data** and **behavior** are the useful parts.

## Reference: Sin's Guide (`jay9297/SinsGuide`)

- **[V]** A Python/PySide6 port of Exile UI's act tracker for Linux. Its
  README says that "campaign guide data, zone mappings, gem database, and core
  tracking logic are all adapted from Exile-UI's Act Tracker".
- **[V]** Guide format (`sin_guide/data/guides/poe2_campaign.json`, 4,855
  lines): versioned (`"version": "0.1.0"`, `"game": "poe2"`, `"acts": [1..7]`),
  with structured steps
  `{id, act, zone, step_number, description, type, target, hint, tags[], next_steps[], auto_advance_trigger}`.
  The tags include `mandatory`, `optional` and `recommended`. **This is a good
  model** for the spec's "versioned JSON guide": typed steps, tags for
  filtering, and explicit triggers.
- **[V]** Its zones are keyed by **display name** (`"zone": "The Riverbank"`),
  not area code. Qutm's area-code keys are more robust and should be kept.
- **[V]** Log parsing (`sin_guide/core/log_parser.py`) uses `[SCENE] Set Source`
  for zone entry and `Generating level`, and has regexes for boss kills and
  quest rewards.
- **[V]** Gem tracking: `sin_guide/data/gems/poe2_gems.json`,
  `overlay/gem_widget.py` (available / missing / upcoming / unknown,
  grouped skill / spirit / support), OCR (`core/gem_ocr.py`, Tesseract) and
  fuzzy matching. OCR is optional in the spec, and should stay optional.
- **[V]** PoB import (`sin_guide/utils/pob_parser.py`, 80 lines): only
  `pobb.in` URLs, base64 + zlib, then **regex over `<Gem …>` tags**. It
  ignores skill sets, loadouts and `nameSpec`/`gemId`. It is not a good model
  for build import (see `build-import.md`).
- **[V]** It has a test suite (`tests/test_guide_engine.py`,
  `test_log_parser.py`, `test_pob_parser.py`, `test_steam_paths.py` and
  others), which is useful as a checklist of cases.
- Licensing: see `dependencies-and-licenses.md`. The repository has **no
  LICENSE file**. It declares MIT only in `pyproject.toml` and the README,
  and its data comes from Exile UI.

## Reference: Path of Building 2 data relevant to gems and the campaign

- **[V]** `src/Data/Gems.lua`: the full gem database keyed by game metadata
  path, with `name`, `gameId`, `grantedEffectId`, `tags`, `gemType`,
  `reqStr/Dex/Int`, and more. Its header says
  `-- Gem data (c) Grinding Gear Games`.
- **[V]** `src/Data/QuestRewards.lua`: per-act permanent rewards
  (`Act`, `Area`, `Info` = boss, `Stat`, `questPoints`, `AreaLevel`), for
  example "Crowbell: +2 Weapon Set Passive Skill Points". This is useful
  for the spec's "permanent skill-point rewards" with structured data
  instead of HTML strings.

## Recommendations

1. **Keep area codes as the key.** Move to a versioned schema
   (`schemaVersion`, `gameVersion`, `steps[]` with `tags` such as
   `mandatory`, `optional`, `leaguestart`, typed `rewards[]` and
   `triggers[]`). Write a migrator from today's
   `Record<code, {guide, quotes}>` so existing user guides and exports keep
   working (`AGENTS.md`: no breaking change to import formats without a
   migration).
2. **Separate bundled and user guides.** Store user edits as an overlay or
   diff, or at least store the bundled guide version. Offer "update to the
   new bundled guide" instead of always shadowing it.
3. **Fill in acts 5–6** only from a source with clear provenance (see
   `dependencies-and-licenses.md`). Do not invent steps (spec rule 8).
4. **Move log-line classification to Rust** with typed events, and stop
   emitting every `": "` line. Emit NPC dialogue only (lines of the form
   `<NPC name>: text`), and cap the history.
5. **Gem tracker** (P1) depends on build import. Use PoB2 `Gems.lua` ids for
   identity. Gem availability per act and vendor needs a sourced table
   (Exile UI `gems 2.json` after its fields are understood, or a GGG-data
   derived table).
