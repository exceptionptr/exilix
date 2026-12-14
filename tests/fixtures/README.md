# Test fixtures

Real data only. Note the source of every file here.

| Path                                                                         | Source                                                                                                                                                                                                                                           | License     |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `logs/client-sample.txt`                                                     | PoE2 `Client.txt` (Steam, Proton), redacted. See `logs/README.md`.                                                                                                                                                                               | Game output |
| `logs/area-codes-seen.txt`                                                   | Every `Generating level … area "<code>"` code in the same log, 2026-05 to 2026-12.                                                                                                                                                               | Game output |
| `items/advanced-ring.txt`, `items/helmet-new.txt`, `items/two-hand-mace.txt` | Item text copied from the game, from path-of-upgrading `tests/itemtexts.h` (Corey Deli).                                                                                                                                                         | MIT         |
| `game/action-keys.ini`                                                       | The `[ACTION_KEYS]` section of a real `poe2_production_Config.ini` (Proton), plus a redacted `[LOGIN]` section to prove it is skipped.                                                                                                           | Game output |
| `stash/currency-1440.pgm.gz`, `stash/no-stash-1440.pgm.gz`                   | Top-left 890x780 px of the game at 3440x1440 (Proton, 2026-12-14), in gray: the currency tab open, and no stash. No names or chat.                                                                                                               | Game output |
| `stash/essences-folder-1440.pgm.gz`                                          | Top-left 890x1100 px of the same game, 2026-12-14, in gray: the essence tab open, inside a folder. No names or chat.                                                                                                                             | Game output |
| `stash/runes1-folder-1440.pgm.gz`                                            | Top-left 890x1100 px of the same game, 2026-12-14, in gray: the first rune page open, inside a folder; `stash/runes2-folder-1440.pgm.gz`: the Kalguuran runes page; `stash/soulcores-folder-1440.pgm.gz`: the soul cores page. No names or chat. | Game output |
| `stash/ninja-runes.json`                                                     | poe.ninja PoE2 API, 2026-12-14: rune overview for Conquerors of Wraeclast; `stash/ninja-soulcores.json`: soul cores.                                                                                                                             | API output  |
| `stash/ninja-essences.json`                                                  | poe.ninja PoE2 API, 2026-12-14: essence overview for Conquerors of Wraeclast.                                                                                                                                                                    | API output  |
| `stash/ninja-currency.json`, `stash/ninja-index-state.json`                  | poe.ninja PoE2 API, 2026-12-14: currency overview for Conquerors of Wraeclast; `economyLeagues` of the index state.                                                                                                                              | API output  |

## Still needed (capture in game)

The parser scenarios in `docs/audit/price-check.md` (P6–P17) need more
copied items: a unique, an unidentified unique, a waystone, a skill gem, a
weapon with elemental damage, items with runes and soul cores, a fractured
item, a currency stack, and each in both plain (Ctrl+C) and advanced
(Ctrl+Alt+C) form. Paste each into `items/<name>.txt` and remove the
character name if one appears.
