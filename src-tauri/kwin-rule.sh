f=kwinrulesrc
id=exilix-keep-above
# Rules earlier builds installed under the app's old names.
old=(qutm-keep-above waystone-keep-above)

set_key() { kwriteconfig6 --file "$f" --group "$id" --key "$1" "$2"; }

set_key Description "Exilix - keep the overlay above the game"
set_key wmclass "exilix exilix"
set_key wmclassmatch 1
set_key wmclasscomplete true
set_key above true
set_key aboverule 2
set_key layer overlay
set_key layerrule 2

rules=$(kreadconfig6 --file "$f" --group General --key rules)
for o in "${old[@]}"; do
  for key in Description wmclass wmclassmatch wmclasscomplete above aboverule layer layerrule; do
    kwriteconfig6 --file "$f" --group "$o" --key "$key" --delete
  done
  rules=$(tr ',' '\n' <<<"$rules" | { grep -vx "$o" || true; } | paste -sd, -)
done
[[ ",$rules," == *",$id,"* ]] || rules="${rules:+$rules,}$id"
kwriteconfig6 --file "$f" --group General --key rules "$rules"
kwriteconfig6 --file "$f" --group General --key count "$(awk -F, '{print NF}' <<<"$rules")"

dbus-send --session --type=method_call --dest=org.kde.KWin /KWin org.kde.KWin.reconfigure
