# ADR 0003: Waystone builds eight Exile UI features

- Status: accepted
- Date: 2026-12-13
- Decided by: the owner (feature list), Claude (order and approach)

## Context

Exile UI has about twenty features
(https://github.com/Lailloken/Exile-UI#main-features). Many are niche or
small QoL. Waystone uses Qutm's technology, but the product is Exile UI.
Qutm-only features (the guided tour, Discord/Patreon links, the privacy
page) are already removed.

## Decision

Waystone builds these Exile UI features for PoE2, with Exile UI's look
(the PoE2 screenshots in Exile UI's README are the reference):

| Feature        | Exile UI does                      | Linux approach                                     | Needs                                                           |
| -------------- | ---------------------------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| Act-tracker    | guide, level/exp, `< ? >` controls | built; match the look                              | –                                                               |
| Item-info      | mod tiers and rolls tooltip        | built (first version); match the look              | Exile UI data `item mods 2.json`, `item bases 2.json` (MIT)     |
| Act-decoder    | campaign zone layout images        | replaces Qutm's layout widget                      | Exile UI `img/GUI/act-decoder/zones 2` (MIT, 332 images, 13 MB) |
| Map-info panel | waystone mod summary               | advanced copy, like item-info                      | Exile UI `map-info 2.txt` (MIT)                                 |
| Search-strings | menu that fills the in-game search | menu; one press fills the search box (ADR 0001 E3) | –                                                               |
| Stash-ninja    | poe.ninja prices on stash tabs     | needs to know which tab is open                    | screen capture on keypress (E4), poe.ninja                      |
| Enchant finder | anoint calculator from materials   | materials import reads the screen                  | screen capture (E4)                                             |
| Statlas        | atlas map info on hover            | reads the hovered map name                         | screen capture and OCR (E4)                                     |

Order: act-tracker look, item-info look, act-decoder, map-info,
search-strings. The last three wait for the screen-capture spike (ADR 0001
E4) on KDE Wayland.

Not built: the other Exile UI features (clone-frames, chat macros,
map-tracker, sanctum, FilterSpoon, recombination, context menu, Vaal Street,
cheat sheets, TLDR tooltips, betrayal, minor QoL).

Exile UI's data and images are MIT-licensed (Copyright (c) 2022 Lailloken).
Copied files keep that notice in `src/assets/exile-ui/LICENSE.md`;
`SOURCE.md` there lists where each file came from.

## How Waystone differs from Exile UI

- Act-tracker: Exile UI's guide, pages and step detection. League-start
  mode is on by default (Exile UI: off), since a fresh league is the
  common case (owner, 2026-12-13).
- Act-decoder: Exile UI shows the layouts while Tab is held. On Wayland a
  global shortcut takes its key from the game, and Tab is the game's map
  key, so Waystone uses its own key (default Ctrl+Tab, Exile UI's
  "alternative hotkey"). It toggles the layouts instead of showing them
  while held (owner, 2026-12-13). The images' black background is made
  transparent, so the panel background with the global opacity shows
  instead. The overlay takes either all clicks
  or none, so narrowing down, rotating and flipping happen in edit mode,
  where the images stay up. Choices last for the session, as in Exile UI.
  Not ported: the alignment toggle, dragging, mouse-wheel resizing (a size
  slider in settings instead), number keys and the Alt lock.

- Map-info: the item-info hotkey over a waystone opens the panel, as
  Exile UI's omni-key does. Exile UI ranks mods with number keys while
  hovering the panel; Waystone cannot see the hover while clicks pass
  through, so ranks and visibility are set in Settings > map-info.

- Search-strings: only Exile UI's "universal" list (hotkey, no screen
  reading). The per-window lists that find the stash or vendor by image
  search wait for the screen-capture spike (E4). While the menu is open
  the overlay takes clicks without entering edit mode; a click on an
  entry sends Ctrl+F, Delete, Ctrl+V, Enter (`fill_search`), the one
  in-game action E3 allows for it. Off by default.

## Open

Qutm's remaining extras (price check, inventory, session, profiles) are not
in the list above. ADR 0001 E7 kept the price check; the owner decides
whether these stay.
