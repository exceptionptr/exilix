# Changelog

Each release's notes on GitHub are its section here.

## 0.1.0 (initial release)

The first release of Exilix: Exile UI's Path of Exile 2 features as a
native Linux overlay, built on Exile UI's data and with its look. Made for
KDE Plasma on Wayland; other Linux desktops should work too.

### Act-tracker

- Exile UI's campaign guide at the bottom of the screen, above or below the
  experience bar.
- Turns the page by itself when you enter the next zone, using the game's
  `Client.txt` log.
- League-start steps (on by default), optional steps and level
  recommendations, each can be turned off.
- Shows your experience against the zone's level, as Exile UI does.
- Can fade out after a few seconds, and read right-to-left.

### Act-decoder (`Ctrl+Tab`)

- The possible layouts of the campaign zone you are in, at the left edge
  (Exile UI's 332 zone images).
- `Ctrl+3` to `Ctrl+9` and `Ctrl+0` pick the layout marked with that key,
  `Ctrl+-` resets the zone. The game keeps focus.
- In edit mode you can rule out, flip and rotate layouts.

### Item-info (`Ctrl+D`, off by default)

- Base stats, mod tiers and unique roll quality, under the game's tooltip.
- poe.ninja prices for uniques and everything that stacks: the price of one
  and of the whole stack, and for uniques how many are listed.
- Works in any stash tab and in your inventory. Rare, magic and normal items
  have no price.

### Map-info (`Ctrl+D` on a waystone)

- The waystone's mods, grouped and coloured by the rank you give them in
  Settings, with its stats and a mod bar.

### Stash-ninja (`Ctrl+Shift+D`, off by default)

- poe.ninja price tags on the slots of the special stash tabs: currency,
  essences, fragments, and the augment pages (runes, Kalguuran runes, soul
  cores, idols, ancient augments).
- Follows the tab you open, also in stash folders. Only in towns and
  hideouts.
- Each price is in exalted, chaos or divine, or by default in the currency
  the item is mostly traded in.

### Search-strings (`Ctrl+Shift+S`, off by default)

- A menu of your own saved searches. One click fills the game's search box
  in the stash or at a vendor.

### Builds

- Copies Path of Building 2 `.build` files, also inside `.zip` files, into
  the game's BuildPlanner folder in the Proton prefix, which it finds from
  your `Client.txt`.

### Overlay and settings

- A layer-shell overlay that stays above the fullscreen game on Wayland, on
  the largest monitor or one you choose (`EXILIX_MONITOR`). Without
  gtk-layer-shell, KDE users get a KWin rule that keeps it on top.
- `Ctrl+Shift+F` switches between playing (clicks go to the game) and edit
  mode, where you move widgets and open Settings.
- Exile UI-style Settings with a page per feature. Every hotkey can be
  changed. One background opacity and text size for all widgets.
- Prices from poe.ninja's newest league, or one you choose.
- Tray icon.

### Game safety

- Reads only the game's log, the item text you copy and, while stash-ninja
  is on, the picture of the stash area. Never reads game memory or injects
  into the game.
- One keypress sends at most one action to the game: copy the item, or fill
  the search box. Nothing is sent on a timer.
- No account and no telemetry.

### Downloads and updates

- AppImage, `.deb` (Debian, Ubuntu), `.rpm` (Fedora) and `.pkg.tar.zst`
  (Arch, CachyOS), for 64-bit PCs.
- Looks for a new version once at start and shows a note. AppImage, `.deb`
  and `.rpm` update with one click in Settings > general; signed with
  Exilix's own key. The check can be turned off.

Thanks to Lailloken for Exile UI, whose data, images and design this is
built on (MIT), and to Qutm, the code base Exilix started from (Apache 2.0).
