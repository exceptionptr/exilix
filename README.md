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

## Features

| Feature            | What it does                                                                                                                                                                                                                                                                                  | Default hotkey |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| **Act-tracker**    | Exile UI's campaign guide at the bottom of the screen. It turns the page when you enter the next zone, with league-start steps, optional steps and level recommendations.                                                                                                                     |                |
| **Act-decoder**    | Exile UI's zone layout images at the left edge, for the zone you are in. `Ctrl+3`-`9` and `Ctrl+0` pick the layout marked with that key, `Ctrl+-` resets the zone (keys can be changed). In edit mode you can also rule out, flip and rotate layouts.                                         | `Ctrl+Tab`     |
| **Item-info**      | Exile UI's item panel under the game's tooltip: base stats, mod tiers and icons, unique roll quality, and poe.ninja's price for uniques and everything that stacks.                                                                                                                           | `Ctrl+D`       |
| **Map-info**       | On a waystone, the same key shows its mods grouped and coloured by the rank you give them, its stats and a mod bar.                                                                                                                                                                           | `Ctrl+D`       |
| **Search-strings** | A menu of your own searches. A click fills the game's search box (stash, vendor). Off by default.                                                                                                                                                                                             | `Ctrl+Shift+S` |
| **Stash-ninja**    | poe.ninja prices on the slots of the currency, essence, augment (runes, soul cores, idols, ancient) and fragment stash tabs, each in the currency it is mostly traded in, or all in exalted, chaos or divine. The key switches it on and off; the prices follow the open tab. Off by default. | `Ctrl+Shift+D` |

**Builds:** Path of Building 2 exports `.build` files for the game's own
build planner, which shows the tree path, gems and items in game. Under
Linux its folder is deep inside the game's Proton prefix; Settings > general

> build planner finds it from your `Client.txt` and copies `.build` files,
> or `.zip` files of them, into it.

`Ctrl+Shift+F` switches between playing (clicks go to the game) and edit
mode (move widgets, open Settings from the toolbar, set the background
opacity). Every hotkey can be changed in Settings.

Coming next: more stash tabs, enchant finder and statlas.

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

On KDE Plasma (Wayland), KDE asks once whether Waystone may control input
devices. Tick "Always allow" and click Allow, or `Ctrl+D` cannot copy items.

## Install

There are no release builds yet. Build it from source (below), then run
`src-tauri/target/release/waystone`, or install the `.deb`, `.rpm` or
AppImage from `src-tauri/target/release/bundle/`.

On first start Waystone looks for `Client.txt` in your Steam libraries and
opens Settings. If it is not found, pick it there (it is in the game's
`logs` folder).

The overlay covers the largest monitor. To choose another, start Waystone
with `WAYSTONE_MONITOR=<index>`; the indexes are in the log
(`~/.local/share/io.github.exceptionptr.waystone/logs/`).

For the overlay to stay above a fullscreen game on Wayland, install
gtk-layer-shell (`gtk-layer-shell` on Arch and Fedora, `libgtk-layer-shell0`
on Debian and Ubuntu). Without it, Waystone is a normal always-on-top
window, and on KDE Settings offers a KWin rule that keeps it on top.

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
(`src/assets/exile-ui/LICENSE.md`).
