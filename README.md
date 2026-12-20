<div align="center">

<img src="src-tauri/icons/128x128@2x.png" width="96" alt="">

# Exilix

**Exile UI for Path of Exile 2, on Linux**

</div>

Exilix is an overlay for Path of Exile 2 that brings
[Exile UI](https://github.com/Lailloken/Exile-UI)'s features to Linux, with
Exile UI's look and its data. It is built for KDE Plasma on Wayland and also
runs on other Linux desktops.

> Exilix is not affiliated with or endorsed by Grinding Gear Games or by
> Exile UI.

Website: https://exceptionptr.github.io/exilix/

## Features

![Path of Exile 2 with Exilix's campaign guide and zone layouts](site/images/hero.jpg)

### Act-tracker

Exile UI's campaign guide at the bottom of the screen. It turns the page when
you enter the next zone, with league-start steps, optional steps and level
recommendations.

<img src="site/images/act-tracker.jpg" width="560" alt="The campaign guide above the experience bar">

### Act-decoder (`Ctrl+Tab`)

The possible layouts of the zone you are in, at the left edge. It opens by
itself in zones that have layouts. `Ctrl+3`-`9` and `Ctrl+0` pick the layout
marked with that key, `Ctrl+-` resets the zone. In edit mode you can also
rule out, flip and rotate layouts, and drag the panel or resize it with the
mouse wheel; edit mode shows a preview, so this works in town too.

<img src="site/images/act-decoder.jpg" width="560" alt="Four possible layouts of a zone">

### Item-info (`Ctrl+D`, off by default)

Base stats, mod tiers and unique roll quality, under the game's tooltip.
Uniques and everything that stacks also show their poe.ninja price. Rare,
magic and normal items have no price.

<img src="site/images/item-info.jpg" width="440" alt="Mod tiers of a rare bow"> <img src="site/images/item-price.jpg" width="440" alt="Price of a unique sword">

<img src="site/images/zoom-unique.jpg" width="440" alt="Close-up: a unique for 1.59 exalted, 4624 listed"> <img src="site/images/zoom-stack.jpg" width="440" alt="Close-up: 0.08 exalted each, 1.49 for a stack of 19">

### Stash-ninja (`Ctrl+Shift+D`, off by default)

poe.ninja prices on the slots of the currency, essence, augment (runes, soul
cores, idols, ancient) and fragment stash tabs. The key switches it on and
off, and it stays that way after a restart; the prices follow the open tab
and hide under an item's tooltip. Each item is priced in the currency it is
mostly traded in, or all in exalted, chaos or divine.

<img src="site/images/zoom-stash.jpg" width="440" alt="Close-up of the price tags on six currency slots">

<img src="site/images/stash-ninja.jpg" width="290" alt="Prices on the currency tab"> <img src="site/images/stash-ninja-runes.jpg" width="290" alt="Prices on the runes page"> <img src="site/images/stash-ninja-fragments.jpg" width="290" alt="Prices on the fragments page">

### Map-info (`Ctrl+D` on a waystone, part of item-info)

The waystone's mods, grouped and coloured by the rank you give them, its
stats and a mod bar.

<img src="site/images/map-info.jpg" width="560" alt="Settings page where you rank each waystone mod">

### Search-strings (`Ctrl+Shift+S`, off by default)

A menu of your own searches. A click fills the game's search box (stash,
vendor).

<img src="site/images/search-strings.jpg" width="440" alt="The menu of saved searches next to a vendor's search box"> <img src="site/images/zoom-search.jpg" width="440" alt="Close-up: the mouse on a saved search, and the filled search box">

### Builds

Path of Building 2 exports `.build` files for the game's own
build planner, which shows the tree path, gems and items in game. Under
Linux its folder is deep inside the game's Proton prefix; Settings > general,
"build planner", finds it from your `Client.txt` and copies `.build` files,
or `.zip` files of them, into it.

### Overlay and settings

The overlay shows only while Path of Exile 2 is the active window, so it is
gone when you switch to Discord or a browser (Settings > general can turn
this off).

While Path of Exile 2 is not running, Exilix pauses: the overlay is gone
completely, so it cannot take focus from other apps, and the tray icon
turns gray. It comes back when the game starts. Edit mode and Settings
open only while the game runs.

`Ctrl+Shift+F` switches between playing (clicks go to the game) and edit
mode (move widgets on a grid, open Settings from the toolbar, set the
background opacity). `Escape` leaves edit mode. The game keeps the keyboard
in edit mode; Exilix takes it only while you type in a text field. On KDE
Plasma, Settings can hide the panels while you type, so they do not show
over the game. Every hotkey can be changed in Settings.

### Exile UI's data, kept current

The campaign guide, item and map mods and stash layouts are Exile UI's
data. A GitHub workflow checks Exile UI every night. When its data changed,
it runs Exilix's tests on it, signs it with Exilix's release key and
publishes it. Exilix looks for it once at start, checks the signature and
every file, and uses it from the next start. A file that does not load
falls back to the copy built into Exilix, and data in a format this version
cannot read is skipped. So Exile UI's fixes reach you within a day, without
a new Exilix version. Settings > general > updates shows the data in use
and can turn this off.

## Game safety

Exilix reads the game's `Client.txt` log to follow your zone and level. It
never reads game memory and never injects into the game. It sends keys to
the game only when you press a key or click, and each press sends one
action:

- item-info and map-info: one `Ctrl+Alt+C`, to copy the item under the mouse;
- search-strings, if you turn it on: `Ctrl+F`, `Delete`, `Ctrl+V`, `Enter`.

While stash-ninja is switched on with its key, it looks at the game's window
several times a second, only in towns and hideouts, to see which stash tab
is open. The pictures are not saved or sent anywhere, and it sends nothing
to the game.

Exilix takes keys away from the game only while it needs them: `Escape`
while edit mode is on, and the act-decoder's keys while its layouts are
shown.

It never moves, uses skills or flasks, clicks items or accepts trades, and
no input is sent on a timer. There is no account and no telemetry.

## Install

Download the package for your system from the
[latest release](https://github.com/exceptionptr/exilix/releases/latest)
(64-bit PCs, x86_64):

| System         | Install                                                  | Updates                       |
| -------------- | -------------------------------------------------------- | ----------------------------- |
| Arch (AUR)     | `yay -S exilix-bin` (or your AUR helper)                 | with your AUR helper          |
| Any (AppImage) | `chmod +x Exilix_*.AppImage`, then `./Exilix_*.AppImage` | in the app                    |
| Arch, CachyOS  | `sudo pacman -U exilix-bin-*.pkg.tar.zst`                | note with a download link     |
| Debian, Ubuntu | `sudo apt install ./Exilix_*_amd64.deb`                  | in the app, asks for password |
| Fedora         | `sudo dnf install ./Exilix-*.x86_64.rpm`                 | in the app, asks for password |

For the overlay to stay above a fullscreen game on Wayland, it needs
gtk-layer-shell. The packages bring it along; for the AppImage, install it
yourself (`gtk-layer-shell` on Arch and Fedora, `libgtk-layer-shell0` on
Debian and Ubuntu). Without it, Exilix is a normal always-on-top window,
and on KDE Settings offers a KWin rule that keeps it on top.

At start Exilix asks GitHub whether there is a new version and shows a
note. It installs only when you click the button in Settings > general,
where you can also turn the check off. A copy built from source does not
update itself. Exile UI's data updates on its own (see above).

## Setup

1. Start Path of Exile 2, then Exilix. It looks for `Client.txt` in your
   Steam libraries and opens Settings. If it is not found, pick it there (it is in the game's
   `logs` folder).
2. On KDE Plasma (Wayland), KDE asks once whether Exilix may control input
   devices. Tick "Always allow" and click Allow, or `Ctrl+D` cannot copy
   items.
3. `Ctrl+Shift+F` opens edit mode. Open Settings from the toolbar and turn
   on item-info, stash-ninja or search-strings; they start switched off.
4. Prices use poe.ninja's newest league. You can choose another one, and the
   currency, under stash-ninja or item-info.

The overlay covers the monitor the game is on (the largest monitor until
the game is running). To fix it to one monitor, start Exilix
with `EXILIX_MONITOR=<index>`; the indexes are in the log
(`~/.local/share/io.github.exceptionptr.exilix/logs/`, also opened by
Settings > general > open log folder).

Exilix works with the Steam game and with the standalone client under Wine,
Lutris or Bottles; for the standalone client, pick its `Client.txt` in
Settings.

## Problems and ideas

[Open an issue](https://github.com/exceptionptr/exilix/issues/new/choose).
For a bug, attach `Exilix.log` from Settings > general > open log folder.

## Development

Requirements: [Bun](https://bun.sh) and the
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for Linux.

```bash
git clone https://github.com/exceptionptr/exilix.git
cd exilix
bun install
bun run tauri dev      # run the app
bun run tauri build    # release build and packages
```

Checks: `bun run typecheck`, `bun run lint`, `bun test`,
`bun run test:rust`. `AGENTS.md` describes the code and its rules, and
`docs/decisions/` records the product decisions.

## Credits and license

- [Exile UI](https://github.com/Lailloken/Exile-UI) by Lailloken (MIT): the
  campaign guide, zone layouts, item and map data and icons in
  `src/assets/exile-ui/`, and the logic Exilix ports.
- [Qutm](https://github.com/Vyary/qutm) by Vyary (Apache 2.0): the code
  Exilix started from.

Exilix is licensed under the Apache License 2.0, see [LICENSE](LICENSE)
and [NOTICE](NOTICE). The Exile UI files keep their MIT license
(`src/assets/exile-ui/LICENSE.md`). Path of Exile 2 and its artwork in the
screenshots and on the website belong to Grinding Gear Games.
