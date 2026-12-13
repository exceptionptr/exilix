# BuildPlanner fixtures

`builds.zip` was made with 7-Zip 7z (`7z a -tzip -mm=Deflate` for
`Leveling/Witch Act 1.build`, then `7z a -tzip -mx0` for the stored
`Maps/Witch Maps.build` and `readme.txt`), so it is a real zip as tools
write it.

The `.build` contents are placeholders: Waystone copies `.build` files
byte for byte into the game's BuildPlanner folder and never reads them.
Replace them with a real PoB2 export when one is available.
