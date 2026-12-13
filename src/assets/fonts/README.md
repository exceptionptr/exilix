# Fonts

Exile UI uses **Fontin SmallCaps** (© Jos Buivenga, exljbris). Its license
does not clearly allow shipping it inside an app, so Waystone does not
bundle it (ADR 0001 E1). When it is installed on the system, Waystone uses
it (CSS `local()` through fontconfig).

Fallback, bundled here: **Alegreya SC** Regular and Bold, unmodified, from
https://github.com/google/fonts/tree/main/ofl/alegreyasc (downloaded
2026-12-13). Copyright 2011 The Alegreya Project Authors. SIL Open Font
License 1.1, see `OFL.txt`.
