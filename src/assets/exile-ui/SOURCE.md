From Exile UI (https://github.com/Lailloken/Exile-UI), MIT, see LICENSE.md.

The data files are copied by `bun scripts/exile-data.ts <Exile-UI checkout>`,
which also writes `data-version.txt` (when they were copied). Installed
copies get newer data by themselves from the nightly workflow (ADR 0008);
the images below are copied by hand.

- guide-2.json: data/english/[leveltracker] default guide 2.json
- areas-2.json: data/english/[leveltracker] areas 2.json
- icons/: img/GUI/leveling tracker/_.png, img/GUI/bullet__.png
- hints-2.json: names of img/GUI/leveling tracker/hints 2/*.jpg ("_" as space), the words Exile UI colours as act-decoder hints
- item-bases-2.json: data/global/item bases 2.json
- item-drop-tiers-2.json: data/global/item drop-tiers 2.json
- item-info/: img/GUI/item info/*.png (the icons Iteminfo_ModCheck and the base row use)
- zones-2/: img/GUI/act-decoder/zones 2/*.jpg (act-decoder zone layouts)
- act-decoder/: img/GUI/flip.png, rotate.png, revert.png, revert_all.png
- map-info-2.txt: data/english/map-info 2.txt
- map-info/: img/GUI/map-info/{player 2 (as player_2), monsters, bosses, area}.png
- stash-tabs-2.json: data/global/[stash-ninja] tabs 2.json
- currency/: img/GUI/currency/{exalted 2,chaos 2,divine 2}.png (without the space)
- data-version.txt: written by scripts/exile-data.ts, the version of the data files above
