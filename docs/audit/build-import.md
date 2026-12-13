# Build import audit (PoB2)

Tags: **[V]** verified in source, **[I]** inferred, **[R]** needs external
verification. PoB2 reference: `PathOfBuildingCommunity/PathOfBuilding-PoE2`
at `868135a` (2026-12-12).

## State in this repository

- **[V]** There is **no build import of any kind**. No PoB code handling, no
  zlib or base64 dependency, no build model, and no gem requirement model.
- **[V]** The nearest related code is `src/components/Price/utils/Types.ts`
  (item filter types for trade queries). It cannot be reused as a build
  item model.

## PoB2 export format (verified in the PoB2 source)

### Share code

- **[V]** Export: `common.base64.encode(Deflate(self.build:SaveDB("code"))):gsub("+","-"):gsub("/","_")`
  (`src/Classes/ImportTab.lua:136`).
- **[V]** Import: `Inflate(common.base64.decode(buf:gsub("-","+"):gsub("_","/")))`
  (`ImportTab.lua:263`).
- So a code is **URL-safe base64** (`-` and `_`, padding may be missing) of
  **zlib-deflated** (`Deflate`/`Inflate` from PoB's runtime) XML. **[I]**:
  PoB's `Deflate` produces a zlib stream with header, which Sin's Guide's
  `zlib.decompress` (without `wbits`) also assumes. **[R]**: confirm with
  real fixtures, including codes with and without padding.
- **[V]** `ImportTab.lua:590` notes "erroneous, potentially infinitely nested
  full base64 XML stored as an import link". Decoders must guard against
  very large or recursive payloads (size limit, depth limit).
- **[V]** PoB2 also imports from links (`ImportTab.lua` has a `UrlDecode`
  helper around line 1645). Supported hosts must be read from the current
  `ImportTab.lua` before writing a URL resolver. **[R]**: which hosts
  (pobb.in, poe.ninja, others) and their raw-code endpoints. Sin's Guide
  supports only `https://pobb.in/<id>` (`sin_guide/utils/pob_parser.py:25-34`).

### XML

- **[V]** Root element: `<PathOfBuilding2>` (`src/Modules/Build.lua:2703`,
  `:2750`). Anything else is rejected by PoB2. A PoE1 `<PathOfBuilding>`
  export must give a clear "this is a PoE1 build" error.
- **[V]** Skills (`src/Classes/SkillsTab.lua`):
  - `<Skills activeSkillSet="N">` containing `<SkillSet id title>` with
    `<Skill …>` socket groups. A legacy layout puts `<Skill>` directly under
    `<Skills>` (`:448-466`).
  - `<Gem>` children have `nameSpec`, and `gemId` (game metadata path,
    resolved through `gemsByGameId`) or `skillId` (granted effect id)
    (`:328-357`).
  - On save, removed socket groups are written with `removedSkillId`
    (`:495-515`). These must not be treated as requirements.
- **[V]** Passive tree (`src/Classes/TreeTab.lua`): `<Tree activeSpec="N">`
  with multiple `<Spec>` (`:522-537`). The tree version is per spec
  (`TreeData/0_1` … `1_0`).
- **[I]** Items: `<Items activeItemSet>` with `<Item>` text blobs and
  `<ItemSet>` slot maps, in the same pattern. **[R]**: read
  `src/Classes/ItemsTab.lua` `Load`/`Save` before implementing.
- **[V]** PoB2 tests include `spec/System/TestBuildExportPoE2_spec.lua`,
  which is a source of known-good expectations.

### Data needed to resolve the XML

- **[V]** `src/Data/Gems.lua` (gem id → name, tags, type, requirements) and
  `src/Data/QuestRewards.lua`. These are generated from game files. Gems.lua
  says `Gem data (c) Grinding Gear Games` (see
  `dependencies-and-licenses.md`).

## Proposed implementation (not started)

The spec asks for build parsing that does not depend on the UI or on running
PoB.

```
crates/poe2-builds (or src-tauri/src/builds/)
  decode(code: &str) -> Result<String, DecodeError>      // url-safe b64, missing padding OK, zlib, size cap
  parse(xml: &str)   -> Result<RawBuild, ParseError>     // quick-xml, keep raw XML for diagnostics
  normalize(raw, &GemDb) -> BuildProfile                 // active SkillSet / Spec / ItemSet, plus all alternatives
```

- **[I]** Rust crates this needs: `base64`, `flate2` (zlib), and `quick-xml`
  or `roxmltree`. All three are new dependencies and need approval under
  `AGENTS.md`.
- Keep the **raw XML** with the imported build (spec section 8).
- Treat unknown elements and attributes as warnings, not errors.
- Gem identity: use `gemId` (metadata path) first, then `skillId`, then
  `nameSpec`. Report unknown gems.
- The gem database version must match the build's tree version, or the
  mismatch must be reported.

## Test plan

| ID  | Fixture                                                   | Expected                         |
| --- | --------------------------------------------------------- | -------------------------------- |
| B1  | Code with `-`/`_` and no padding                          | Decodes                          |
| B2  | Code with standard `+`/`/`                                | Decodes (be lenient)             |
| B3  | Truncated code                                            | `DecodeError::Zlib`, no panic    |
| B4  | 50 MB decompressed bomb                                   | Refused by the size cap          |
| B5  | `<PathOfBuilding>` (PoE1)                                 | Clear "PoE1 build" error         |
| B6  | Build with 3 SkillSets, `activeSkillSet=2`                | Active set 2. Others kept.       |
| B7  | Legacy `<Skill>` directly under `<Skills>`                | Parsed as set 1                  |
| B8  | Gem with only `skillId`                                   | Resolved through the gem DB      |
| B9  | Gem with unknown `gemId`                                  | Warning, kept as unknown         |
| B10 | Removed socket groups (`removedSkillId`)                  | Not counted as requirements      |
| B11 | Multiple `<Spec>` with different tree versions            | Each spec's version recorded     |
| B12 | Round trip: fixtures exported by the current PoB2 release | Snapshot of the normalized model |

Fixtures must be real exports from PoB2, stored under
`tests/fixtures/pob2/` with the PoB2 version in the file name. Do not write
fixtures by hand.
