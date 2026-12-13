# Price check audit

Tags: **[V]** verified in source, **[I]** inferred, **[R]** needs runtime or
external verification. Paths are relative to `src/components/Price/` unless
written in full.

## End-to-end pipeline

```
Alt+D (global shortcut "itemScan", fires on key release, only while showOverlay())
  └─ PriceState.scanItem()                         utils/PriceState.ts:81
      ├─ invoke("os_copy")  → Ctrl+C via enigo, poll clipboard ≤500 ms   src-tauri/src/lib.rs:204
      ├─ parseItem(text)                            utils/ParseItem.ts:256
      ├─ setItem(applyDps(item)); disablePassthrough(); setCloseOverlay(true)
      └─ getPrice()                                 utils/PriceState.ts:51
          ├─ OverviewsPrice(item)                   utils/PriceChecker.ts:56
          │    ├─ checkOverviews()  (poe.ninja, 12 h cache)   src/lib/Overviews.ts:235
          │    ├─ checkMods()       (trade2/data/stats)       utils/Mods.ts:93
          │    └─ overviews[item.name.value] hit?  → show the ninja price and STOP
          └─ else: buildQuery(item) → PriceCheck(json)        utils/CreateQuery.ts:238, PriceChecker.ts:84
               ├─ local RateLimiter()                         utils/RateLimiter.ts:12
               ├─ POST /api/trade2/search/poe2/{league}
               ├─ Retry-After? → countdown, auto re-run getPrice
               ├─ updateTimes(x-rate-limit-ip-state)
               └─ GET /api/trade2/fetch/{first 10 ids}   → [{amount, currency, listed}]
Price.tsx renders only when item.TypeFilters.filters.category.value is truthy (Price.tsx:36)
ItemRenderer.tsx: filter toggles, "Recheck", "Trade" (opens the browser), list of prices
```

## Stage by stage

### 1. Clipboard capture

- **[V]** One `Ctrl+C` (`lib.rs:167-186`). Shift and Alt are released first on
  purpose.
- **[V]** It fails with "Copy didn't register" after 500 ms if the clipboard
  did not change. The error is only logged (`PriceState.ts:94-96`). **The user
  sees nothing.**
- **[V]** See `linux-wayland.md` for XTest/Xwayland limits and for the loss of
  non-text clipboard contents.

### 2. Item parsing (`utils/ParseItem.ts`)

The parser is line-oriented English string matching. Findings:

- **[V] The parser expects advanced-copy text.** Explicit mods are collected
  only after a line containing `Prefix`, `Suffix` or `Unique` (`:825-829`).
  Implicits only after a line containing `Implicit` (capital I, `:772`).
  Enchants only after `Enhancement` (`:745`). Tier and fractured information
  come from the same header line (`:831-834`). These are the
  `{ Prefix Modifier "…" (Tier: N) — … }` headers that the game writes for
  **Ctrl+Alt+C** ("advanced") copies. Path of Upgrading's parser says the same
  (`src/core/parser.cpp:257`, "Advanced copies (Ctrl+Alt+C) put a header
  above each mod"), and its plain fixture (`tests/itemtexts.h`, `helmetNew`)
  has no such headers.
- **[V]** But `os_copy` sends plain **Ctrl+C** and synthetically releases Alt
  first (`lib.rs:168-169`).
- **[R] This is the single most important thing to verify.** If the game
  writes plain text, rare and magic items reach the trade query with **no
  explicit or implicit mods at all**. The search then matches any item of
  that base and category, and the "price" is the cheapest such base. A
  possible accidental mechanism: the default hotkey is `Alt+D`, the handler
  fires on key *release*, and the physical Alt may still be held, so the game
  may see Ctrl+Alt+C despite the synthetic release. With a hotkey that has no
  Alt (for example `F6`) the result would differ. Capture real clipboard text
  with both hotkeys to settle this.
- **[V]** The requirements line is parsed as `Requires … Level N, X Str`
  (`:550-579`). Path of Upgrading's recent fixtures use a multi-line
  `Requirements:` / `Level: 65` / `Str: 101` block. If that is the current
  format, requirements are not parsed, and for `Skill Gems` the `Level: `
  line may be read as the gem level (`:659-676`). **[R]**
- **[V]** Fixed header positions: the name is `lines[2]` and the base is
  `lines[3]` (`:884-895`). With fewer than 4 lines,
  `lines[3].includes` throws `TypeError`. The error is caught in `scanItem`
  and only logged.
- **[V] Look-ahead loops increment the wrong variable.**
  `for (let j = 1; j <= 3; i++)` at `:748`, `:775` and `:836`: `j` never
  changes and `i` moves forward. The loop has no upper bound and depends on
  hitting `---`, a blank line or a header. If the text ends right after a mod
  line (no trailing newline), `lines[i + j]` is `undefined`, `.includes`
  throws, and the whole scan fails silently. **[R]** whether the game's
  clipboard text ends with a newline.
- **[V]** Module-level `multiLineMod` (`:7`) is not reset between items. A mod
  that failed to match in one scan can be glued onto the first unmatched line
  of the next scan.
- **[V]** `line.includes("Quality")` (`:309`) catches any line containing
  "Quality", including mod lines, and then `continue`s.
- **[V]** The `Critical Hit Chance` and `Attacks per Second` regexes use an
  unescaped `.` (`:364`, `:396`). This is harmless for normal values.
- **[V]** Mod matching is a lookup of the `#`-templated text in the trade
  stats table (`findModId`, `CreateQuery.ts:22`), with ad-hoc rewrites
  (`+`, less→more, Unlucky→Lucky, reduced→increased, Lose→Recover) and a
  table of local/global id swaps (`modIdExceptions`, `CreateQuery.ts:31-138`).
  It cannot tell local from global mods in general, only for the listed ids.
- **[V]** It is English only. A non-English client produces no category
  (`Item Class:`), and the Price widget never appears (`Price.tsx:36`).
- **[V]** Item level is enabled as a filter only when ≥ 75 (`:294`). Quality
  only when > 20 (`:315`). Explicit mods with `Tier > 2` are pre-disabled
  (`:851`). These defaults are not documented in the UI.

### 3. Query generation (`utils/CreateQuery.ts`)

- **[V]** `status: { option: "securable" }` (`:252`). Only instant-buyout
  listings are searched. This is not configurable and is not shown in the
  UI.
- **[V]** `sort: { price: "asc" }`. The first 10 ids are fetched, so the
  result is the 10 **cheapest** listings, which outliers and price-fixers
  dominate.
- **[V]** Rares are searched without a name or term (`:261-267`). Uniques use
  `name` + `type`. Others use `term`.
- **[V]** `createQuery` wraps `buildQuery` in `createMemo` (`:325`) and is
  called outside any reactive owner (`PriceState.ts:65`,
  `ItemRenderer.tsx:811`). A new memo is created per call with no owner. It
  is functionally just `buildQuery`.
- **[V]** There is no "loosen and retry" when a search returns 0 results.

### 4. API requests (`utils/PriceChecker.ts`)

- **[V]** `POST https://www.pathofexile.com/api/trade2/search/poe2/${league()}`
  (`:93`). The league is not URL-encoded. **[I]** The fetch implementation
  probably encodes spaces, but there is no guarantee for other characters.
- **[V] HTTP status is never checked** for either request. A 400 (invalid
  query), 403, 404 (bad league), 429 or 5xx gives a body without `result`.
  `if (!sqData.result)` (`:125`) then returns `{prices: [], timeout: 0}`,
  which looks exactly like "no listings". The API's `error.message` is
  dropped.
- **[V]** `await searchReq.json()` on a non-JSON body (an HTML error page or
  Cloudflare) throws. It is caught in `getPrice` and only logged
  (`PriceState.ts:75-78`).
- **[V]** If the search returns `result: []`, the fetch is still issued as
  `GET …/fetch/` with no ids (`:130-132`), which wastes a request against the
  fetch rate limit.
- **[V]** The fetch request does not pass `?query={searchId}`. The official
  site and most third-party clients include it. **[R]** whether the endpoint
  needs it.
- **[V]** The fetch response's status, `Retry-After` and rate-limit headers
  are ignored.
- **[V]** The `User-Agent` is `Qutm/<version> (contact: https://qutm.app)` in
  three places (`PriceChecker.ts`, `Mods.ts:38`). A fork must change this to
  its own contact. GGG's API policy asks for an identifying User-Agent.
- **[V]** The `Recheck` button is disabled during the countdown, but
  `getPrice` has no in-flight guard other than `requestId` (`PriceState.ts:61`).
  Repeated clicks fire repeated searches until the local limiter trips.

### 5. Rate limiting (`utils/RateLimiter.ts`)

- **[V]** Hard-coded buckets: 5/10 s, 15/60 s, 30/300 s, 600/6 h (`:3-8`).
  They are not read from `X-Rate-Limit-Ip` or `X-Rate-Limit-Policy`. If GGG
  changes the policy, the client is wrong in either direction.
- **[V]** Only the IP rule is read (`x-rate-limit-ip-state`, `:114`).
  `X-Rate-Limit-Account` and the separate fetch policy are ignored.
- **[V]** `updateTimes` assumes exactly 4 comma-separated rules
  (`rates[0..3]`, `:35-39`). Fewer rules throw a `TypeError` inside an async
  function that nobody awaits (`PriceChecker.ts:120`), which becomes an
  unhandled promise rejection.
- **[V]** The synthetic timestamps that `updateTimes` adds are
  `now - LIMITS[i-1].ms - 1000` (`:48`). For `i = 0` that is `now - 11 s`,
  which lies **outside** the 10 s bucket. So the server's 10 s state is never
  reflected locally.
- **[V]** The timestamps are inserted out of order. `RateLimiter` then uses
  `bucket[0]` as "oldest" (`:23`), which gives the wrong wait time.
- **[V]** The limiter state is in memory only. A restart forgets it.
- **[V]** `Retry-After` is honored only on the search response (`:108-112`)
  and only if the header exists. A 429 without the header is treated as "no
  results".

### 6. Price sources

| Source | Used for | Cache | Notes |
| --- | --- | --- | --- |
| poe.ninja `poe2/api/economy/exchange/current/overview` | 14 exchange categories | 12 h, in the store, per league (`Overviews.ts:88-93`) | Looked up by exact `item.name.value`. |
| poe.ninja `poe2/api/economy/stash/current/item/overview` | 7 unique categories | same | **Keyed by `itemId`**, not by name (`Overviews.ts:167`). |
| Official trade2 search + fetch | Everything not found above | none | Live listings. |
| `trade2/data/stats` | Mod text → stat id table | in the store, refetched only on league change | |

- **[V] Unique overview prices are probably never used for uniques.**
  `OverviewsPrice` looks up `overviews[item.name.value]` (`PriceChecker.ts:62`),
  but unique entries are stored under `item.itemId`. Unless poe.ninja's
  `itemId` equals the display name, uniques always fall through to the trade
  search. The unique entries are used for the "same base" picker of
  unidentified items (`PriceState.ts:118-121`). **[R]**: check a real
  poe.ninja response.
- **[V]** `prices.divine = primaryValue` (`Overviews.ts:154`) assumes
  poe.ninja's primary currency is divine. `core.primary` is fetched but not
  checked.
- **[V]** All 21 overview categories are fetched at once with
  `Promise.all`. **One failed category fails the whole refresh**, which is
  then only logged (`Overviews.ts:210`). The old cache stays, but
  `timestamp` is not updated, so every following price check retries all
  21 requests.
- **[V]** The poe.ninja URLs build `league` and `type` into the query string
  without encoding.

### 7. Mods table (`utils/Mods.ts`)

- **[V] The league-change refresh repeats forever in a session.**
  `refreshMods` (`:73-78`) saves `modsLeague` to the store but never calls
  `setModsLeague`. After a league change, `checkMods` (`:95`) sees
  `modsLeague() != league()` on **every** price check and downloads the full
  stats table every time until restart. This came in with the latest
  `refactor: bind mods to league` commit (`d9222f0`).
- **[V]** If `fetchMods` fails it returns `undefined`, and `refreshMods`
  stores `{}`. On the next start `loadMods` only refetches when the stored
  value is falsy (`:88`), and `{}` is truthy, so **an empty table stays until
  the league changes**. Every mod then fails to match.
- **[I]** The stats endpoint does not take a league. Binding the table to the
  league is a refresh trigger, not a correctness requirement.

### 8. Result display (`ItemRenderer.tsx`, `Price.tsx`)

- **[V]** There is **no loading state**. `setPrices([])` clears the list and
  nothing is shown while the requests run.
- **[V]** There is **no empty state** ("no listings found") and **no error
  state**. All failures look like an empty list.
- **[V]** The widget only renders when a category was parsed (`Price.tsx:36`).
  If parsing fails, nothing appears.
- **[V] Estimates look like listings.** A poe.ninja hit is rendered by the
  same `<For>` row (`ItemRenderer.tsx:823-832`) as live listings, with
  `listed` set to the **age of the cache** (`PriceChecker.ts:76`, for example
  "3h ago"). The only difference is that `Recheck` and `Trade` are hidden
  (`:787`). This breaks the spec rule "never present a stale or estimated
  price as a live listing".
- **[V]** The listing currency is shown raw (`exalted`, `divine`), with no
  conversion and no summary (min, median, count). `total` from the search
  response is discarded.
- **[V]** Trade URL: `https://www.pathofexile.com/trade2/search/poe2/${league()}?q=` +
  raw `JSON.stringify(query)` (`ItemRenderer.tsx:809-812`), with no
  `encodeURIComponent`. It usually works in browsers, but `#`, `&` or `%` in
  a `term` or `name` would break it. Opening the site calls
  `enablePassthrough()`.

## Why a user ends up with only the trade page

1. The search returned an error (bad league, invalid stat id, 429 without
   `Retry-After`, Cloudflare). It is shown as an empty list, so the user
   presses **Trade**.
2. No explicit mods were parsed (plain copy, see 2). The 10 cheapest results
   for the base look absurd, so the user checks the site.
3. The parser threw (short text, look-ahead off the end). No widget appears.
4. The mods table is empty or stale (section 7). No stats match, and the
   query is base-only.
5. The local limiter blocked the request. A countdown is shown, but there is
   no explanation.
6. The item is not English.
7. The cheapest 10 instant-buyout listings are outliers. There is no
   aggregate or confidence shown.

## Concrete failure scenarios → test cases

Item parsing (unit tests on `parseItem`, with fixtures captured from the game):

| ID | Input | Expected |
| --- | --- | --- |
| P1 | Rare ring, **plain** Ctrl+C | Explicit mods parsed (today: none, **[R]**) |
| P2 | Same ring, **advanced** Ctrl+Alt+C | Explicits with tiers. Implicit parsed. |
| P3 | Text without a trailing newline, ending in a mod line | No throw |
| P4 | Text with `\r\n` line endings | Same result as `\n` |
| P5 | Fewer than 4 lines (garbage clipboard) | Typed parse error, no throw |
| P6 | Two scans in a row where the first has an unknown mod | Second result not polluted by `multiLineMod` |
| P7 | Unique with a variant name | `name` + `type` set |
| P8 | Unidentified unique | `identified=false`, same-base picker populated |
| P9 | Waystone T15 with all map stats | All `map_*` filters |
| P10 | Skill gem level 20 with quality | `gem_level`, not confused with requirement `Level:` |
| P11 | Weapon with physical + 2 elemental ranges | pdps/edps/dps computed |
| P12 | Item with runes and soul cores | Runes recognized, counts correct |
| P13 | Local vs global `+# to Armour` on body armour vs belt | Correct stat id from `modIdExceptions` |
| P14 | Fractured mod | `fractured` toggle, fractured stat id |
| P15 | Mod line containing "Quality" | Not swallowed by the quality branch |
| P16 | `Requirements:` multi-line block | Requirements parsed |
| P17 | Currency stack `Stack Size: 1,234/5,000` | `quantity` 1234 |

Query and API (unit tests on `buildQuery`, plus a mocked `fetch`):

| ID | Scenario | Expected |
| --- | --- | --- |
| Q1 | Snapshot of the query JSON for each fixture P1–P17 | Stable |
| Q2 | Search 400 with `{"error":{"message":"…"}}` | Error message shown, not "no results" |
| Q3 | Search 429 with `Retry-After: 30` | 30 s countdown with an explanation |
| Q4 | Search 429 **without** `Retry-After` | Back off by the rate-limit state, with an explanation |
| Q5 | Search 200 `result: []` | "No listings" shown, **no** fetch request |
| Q6 | `x-rate-limit-ip-state` with 3 rules | No crash. Limiter uses the 3 rules. |
| Q7 | Limiter state after server reports `4:10:0` | Next request is blocked locally |
| Q8 | Fetch 429 | Handled like search 429 |
| Q9 | League with spaces and `HC` prefix | URL encoded correctly |
| Q10 | HTML body (Cloudflare) | Error shown |
| Q11 | 21 overview requests, one 503 | Others cached. Failed category retried later, not on every check. |
| Q12 | League change | Stats table fetched **once** |
| Q13 | Stats fetch fails on first run | Not persisted as `{}`. Retried. Error visible. |
| Q14 | Currency item found in poe.ninja | Rendered as an **estimate** with its source and age |
| Q15 | Unique found in poe.ninja by name | Uses the overview (today: misses, **[R]**) |
| Q16 | Trade button with a `term` containing `&` | URL opens the right search |

End-to-end (manual, KDE Wayland, see `linux-wayland.md`): W7, W8, plus
"press Alt+D twice within 100 ms" and "press Alt+D with no item hovered".

## Data that must be captured before fixing anything

- 30 or more real clipboard captures (plain **and** advanced) across item
  classes. Store them under `tests/fixtures/items/`, one file per item, with
  the game version in the file name.
- One saved real response each from `trade2/search`, `trade2/fetch`,
  `trade2/data/stats`, and both poe.ninja endpoints, with headers.
