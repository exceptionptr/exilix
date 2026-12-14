<div align="center">

<img src="src-tauri/icons/128x128@2x.png" width="96" alt="">

# Waystone

**Exile UI for Path of Exile 2, on Linux**

</div>

Waystone is an overlay for Path of Exile 2 that brings
[Exile UI](https://github.com/Lailloken/Exile-UI)'s features to Linux, with
Exile UI's look and its data. It is built for KDE Plasma on Wayland and also
runs on other Linux desktops.

> Waystone is not affiliated with or endorsed by Grinding Gear Games or by
> Exile UI.

Website: https://exceptionptr.github.io/waystone/

## Features

![Path of Exile 2 with Waystone's campaign guide and zone layouts](site/images/hero.jpg)

### Act-tracker

Exile UI's campaign guide at the bottom of the screen. It turns the page when
you enter the next zone, with league-start steps, optional steps and level
recommendations.

<img src="site/images/act-tracker.jpg" width="560" alt="The campaign guide above the experience bar">

### Act-decoder (`Ctrl+Tab`)

The possible layouts of the zone you are in, at the left edge. `Ctrl+3`-`9`
and `Ctrl+0` pick the layout marked with that key, `Ctrl+-` resets the zone.
In edit mode you can also rule out, flip and rotate layouts.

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
off; the prices follow the open tab. Each item is priced in the currency it
is mostly traded in, or all in exalted, chaos or divine.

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

### Settings

`Ctrl+Shift+F` switches between playing (clicks go to the game) and edit
mode (move widgets, open Settings from the toolbar, set the background
opacity). Every hotkey can be changed in Settings.

## Game safety

Waystone reads the game's `Client.txt` log to follow your zone and level. It
never reads game memory and never injects into the game. It sends keys to
the game only when you press a key or click, and each press sends one
action:

- item-info and map-info: one `Ctrl+Alt+C`, to copy the item under the mouse;
- search-strings, if you turn it on: `Ctrl+F`, `Delete`, `Ctrl+V`, `Enter`.

While stash-ninja is switched on with its key, it looks at the game's window several times a second, only in towns and hideouts, to see which stash tab is open.
The pictures are not saved or sent anywhere, and it sends nothing to the game.

It never moves, uses skills or flasks, clicks items or accepts trades, and
no input is sent on a timer. There is no account and no telemetry.

## Install

Download the package for your system from the
[latest release](https://github.com/exceptionptr/waystone/releases/latest)
(64-bit PCs, x86_64):

| System         | Install                                                      | Updates                       |
| -------------- | ------------------------------------------------------------ | ----------------------------- |
| Any (AppImage) | `chmod +x Waystone_*.AppImage`, then `./Waystone_*.AppImage` | in the app                    |
| Arch, CachyOS  | `sudo pacman -U waystone-bin-*.pkg.tar.zst`                  | note with a download link     |
| Debian, Ubuntu | `sudo apt install ./Waystone_*_amd64.deb`                    | in the app, asks for password |
| Fedora         | `sudo dnf install ./Waystone-*.x86_64.rpm`                   | in the app, asks for password |

For the overlay to stay above a fullscreen game on Wayland, it needs
gtk-layer-shell. The packages bring it along; for the AppImage, install it
yourself (`gtk-layer-shell` on Arch and Fedora, `libgtk-layer-shell0` on
Debian and Ubuntu). Without it, Waystone is a normal always-on-top window,
and on KDE Settings offers a KWin rule that keeps it on top.

At start Waystone asks GitHub whether there is a new version and shows a
note. It installs only when you click the button in Settings > general,
where you can also turn the check off. A copy built from source does not
update itself.

## Setup

1. Start Waystone. It looks for `Client.txt` in your Steam libraries and
   opens Settings. If it is not found, pick it there (it is in the game's
   `logs` folder).
2. On KDE Plasma (Wayland), KDE asks once whether Waystone may control input
   devices. Tick "Always allow" and click Allow, or `Ctrl+D` cannot copy
   items.
3. `Ctrl+Shift+F` opens edit mode. Open Settings from the toolbar and turn
   on item-info, stash-ninja or search-strings; they start switched off.
4. Prices use poe.ninja's newest league. You can choose another one, and the
   currency, under stash-ninja or item-info.

The overlay covers the largest monitor. To choose another, start Waystone
with `WAYSTONE_MONITOR=<index>`; the indexes are in the log
(`~/.local/share/io.github.exceptionptr.waystone/logs/`).

## Development

Requirements: [Bun](https://bun.sh) and the
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for Linux.

```bash
git clone https://github.com/exceptionptr/waystone.git
cd waystone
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
  `src/assets/exile-ui/`, and the logic Waystone ports.
- [Qutm](https://github.com/Vyary/qutm) by Vyary (Apache 2.0): the code
  Waystone started from.

Waystone is licensed under the Apache License 2.0, see [LICENSE](LICENSE)
and [NOTICE](NOTICE). The Exile UI files keep their MIT license
(`src/assets/exile-ui/LICENSE.md`). Path of Exile 2 and its artwork in the
screenshots and on the website belong to Grinding Gear Games.
