f=kwinrulesrc
id=waystone-keep-above
old=qutm-keep-above

set_key() { kwriteconfig6 --file "$f" --group "$id" --key "$1" "$2"; }

set_key Description "Waystone - keep the overlay above the game"
set_key wmclass "waystone waystone"
set_key wmclassmatch 1
set_key wmclasscomplete true
set_key above true
set_key aboverule 2
set_key layer overlay
set_key layerrule 2

rules=$(kreadconfig6 --file "$f" --group General --key rules)
# Drop the rule an earlier build installed under its old name.
for key in Description wmclass wmclassmatch wmclasscomplete above aboverule layer layerrule; do
  kwriteconfig6 --file "$f" --group "$old" --key "$key" --delete
done
rules=$(tr ',' '\n' <<<"$rules" | { grep -vx "$old" || true; } | paste -sd, -)
[[ ",$rules," == *",$id,"* ]] || rules="${rules:+$rules,}$id"
kwriteconfig6 --file "$f" --group General --key rules "$rules"
kwriteconfig6 --file "$f" --group General --key count "$(awk -F, '{print NF}' <<<"$rules")"

dbus-send --session --type=method_call --dest=org.kde.KWin /KWin org.kde.KWin.reconfigure
