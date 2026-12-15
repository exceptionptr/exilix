# ADR 0005: Screen capture reads the game's X11 window

- Status: accepted
- Date: 2026-12-14
- Decided by: Claude; the owner approved the `x11rb` dependency
- Carries out: the capture spike of ADR 0001 E4

## Spike result

A small program outside the repository found the game's window in
`_NET_CLIENT_LIST` and read it with X11 `GetImage`. Tested on Plasma
Wayland, Xwayland 24.1.15, an AMD GPU (RADV), and PoE2 with Vulkan in
borderless fullscreen at 3440x1440, game HDR off, desktop HDR on:

- The window's `WM_CLASS` is `steam_app_2694490`.
- A full frame took 6-21 ms, a 600x100 region about 1.2 ms.
- The colors are correct. There was no prompt.
- **The first read after a pause can be an old frame.** One was about four
  minutes old. In a repeat test (three pauses of 75 s, then six reads
  each), the first read was old once; every read from 20 ms on was current.
  The cause is not known.

Not tested: whether Exilix's overlay stays out of the picture (expected,
it is a Wayland surface), game HDR on, exclusive fullscreen, DirectX 12,
other GPUs, and Proton's Wayland driver (no X11 window, so this cannot work).

## Decision

- Capture uses X11 `GetImage` on the window with class
  `steam_app_2694490`, only the region needed. On a user keypress, except for
  stash-ninja (below).
- Every capture first reads a few pixels and throws them away; the picture
  is read 20 ms later.
- The image stays in memory (ADR 0001 E4).
- `x11rb` 0.13 becomes a direct dependency. `enigo` already builds it.
- The ScreenCast portal fallback is not built until someone needs it. When
  the window is not found, the feature says so.

- A stash tab is recognized by its slot frames, not by a picture of the
  stash as in Exile UI: each slot has a bright line around a near-black one,
  at the positions in Exile UI's tab data. At least 80% of the slots must
  match. This also tells which tab is open and needs no game art.

- **Stash-ninja looks repeatedly while it is on** (owner, 2026-12-14: prices
  must follow the open tab). This is an exception to ADR 0001 E4. Limits:
  stash-ninja is off by default; once the user enables it in Settings it is
  on, and the hotkey switches it off and on. That choice is kept between
  starts (owner, 2026-12-15: like the act-decoder, no need to switch it on
  each time). It looks only while the game is in front and the player is in
  a town or hideout; up to about ten times a second while a tab is open,
  about three times without one; it never causes input. A tab needs 80% of its slots to appear
  and 55% to stay, so that an item's tooltip does not hide the prices.

## Consequences

Stash-ninja, enchant finder and statlas are unblocked, in that order.
Statlas also needs Tesseract with English data (`tesseract-data-eng`).
