# ADR 0003: Exilix builds eight Exile UI features

- Status: accepted
- Date: 2026-12-13
- Decided by: the owner (feature list), Claude (order and approach)

## Context

Exile UI has about twenty features
(https://github.com/Lailloken/Exile-UI#main-features). Many are niche or
small QoL. Exilix uses Qutm's technology, but the product is Exile UI.
Qutm-only features (the guided tour, Discord/Patreon links, the privacy
page) are already removed.

## Decision

Exilix builds these Exile UI features for PoE2, with Exile UI's look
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

## How Exilix differs from Exile UI

- Act-tracker: Exile UI's guide, pages and step detection. League-start
  mode is on by default (Exile UI: off), since a fresh league is the
  common case (owner, 2026-12-13).
- Act-decoder: Exile UI shows the layouts while Tab is held. On Wayland a
  global shortcut takes its key from the game, and Tab is the game's map
  key, so Exilix uses its own key (default Ctrl+Tab, Exile UI's
  "alternative hotkey"). It toggles the layouts instead of showing them
  while held (owner, 2026-12-13). The images' black background is made
  transparent, so the panel background with the global opacity shows
  instead. The overlay takes either all clicks
  or none, so narrowing down, rotating and flipping happen in edit mode,
  where the images stay up. Choices last for the session, as in Exile UI.
  Dragging and mouse-wheel resizing work in edit mode, which shows a
  preview in any zone, so the panel can be placed in town; the size slider
  in settings stays (owner, 2026-12-15). It opens by itself in zones with
  layouts (setting, on by default; owner, 2026-12-15). Not ported: the
  alignment toggle and the Alt lock. Number keys: while the
  layouts are shown, the hotkey's modifiers with the layout keys (default
  3-9 and 0, eight keys for the at most eight layouts; 1 and 2 are the
  game's flask keys) pick a layout, and with the reset key (default minus)
  reset the zone (Ctrl+3, Ctrl+-). Each tile
  shows its key top right. Choosing needs no edit mode and the game keeps
  focus (owner, 2026-12-13). They are grabbed only while the layouts are
  shown, by Exilix's own X11 key grab (`keygrab.rs`): the global-shortcut
  plugin could freeze when keys changed often.

- Map-info: the item-info hotkey over a waystone opens the panel, as
  Exile UI's omni-key does. Exile UI ranks mods with number keys while
  hovering the panel; Exilix cannot see the hover while clicks pass
  through, so ranks and visibility are set in Settings > map-info.

- Search-strings: only Exile UI's "universal" list (hotkey, no screen
  reading). The per-window lists that find the stash or vendor by image
  search wait for the screen-capture spike (E4). While the menu is open
  the overlay takes clicks without entering edit mode; a click on an
  entry sends Ctrl+F, Delete, Ctrl+V, Enter (`fill_search`), the one
  in-game action E3 allows for it. Off by default.

- Stash-ninja (first version): the currency and essence tabs and the five augment pages (runes, Kalguuran runes,
  soul cores, idols, ancient), fragments.
  Where the game has changed a tab since Exile UI's data, the corrected
  layout is in `StashNinja/stash-tabs-fixed.json`; each tab is compared with
  the game's and poe.ninja's icons before it is added. The hotkey
  (default Ctrl+Shift+D, feature off by default) switches it on and off;
  while it is on, the prices follow the open tab (ADR 0005). The price tags
  are white on black with a gold top line and the currency's icon, instead
  of Exile UI's black on green (owner, 2026-12-14). One price per slot: in
  exalted, chaos or divine, or by default in the currency the item is mostly
  traded in (poe.ninja), stepping down to a smaller one below 1. Not ported yet: the other
  tabs, price-range profiles, history, bookmarks and bulk-sale.

- Prices outside the special tabs (owner, 2026-12-14): no live tags in
  normal and quad tabs. The item-info hotkey shows poe.ninja's price for
  the stackable or unique item under the mouse, in any tab or the
  inventory. Normal, magic and rare items show no price: no list has one, and
  a trade search is **not built**. Exile UI has none either, and the trade
  site's interface is not officially supported for tools. Exile UI itself
  only prices its special stash tabs; the price in item-info is a Exilix
  extra.

- PoB import, gem-setup, gem-cutting and tree overlays: **not built**
  (owner, 2026-12-13). PoE2's own BuildPlanner loads `.build` files, which
  PoB2 exports (`BuildExportPoE2.lua`): the game highlights the tree path
  on its real tree, lists the build's gems in its gem window and shows
  item hints. That replaces Exile UI's PoB features and does better than a
  tree drawn in a separate window. A first PoB import with a gem panel is
  kept, unmerged, on the local branch `feature/pob-import`. Exilix
  instead helps put `.build` files into the BuildPlanner folder inside the
  Proton prefix (Settings > general).

## Open

Nothing. Qutm's extras (price check, inventory, session) were removed in
ADR 0004; character profiles stay, they hold each character's guide
progress.
