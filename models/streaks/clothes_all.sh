#!/bin/bash
# All pictures of one of the clothes. bash clothes_all.sh <python> <what> <folder> <name:yaw,lean,roll> ...
# It hangs first, which gives its front. Then it falls in each of these ways, and there are pictures of what it does on the floor (moments() in clothes.py).
# The page turns it the other way around than roll. ONLY=hang, falls or lies does just that, and JOBS is how many of them it draws at once.
set -e; here=$(cd "$(dirname "$0")" && pwd); python=$1; what=$2; export OUT=$3; shift 3; only=${ONLY:-hang falls lies}; export here python what; mkdir -p "$OUT/all"
declare -A LASTS=([bomber]=.7 [pants]=.4 [blazer]=.22 [shirt]=.07) # seconds that it hangs
if [[ $only == *hang* ]]; then
	HANGS=1 "$python" "$here/clothes_drop.py" "$what" hang 0,0,0 "${LASTS[$what]}" | grep "NET\|KEPT"
	[ "$what" = shirt ] || FRONT=1 PX=760 SPP=${FINE:-40} "$python" "$here/clothes_lies.py" "$what" "$OUT/hang.npz" -1 "$what" | grep DONE # that one has its front from shirt.py
fi
falls() { "$python" "$here/clothes_drop.py" "$what" "${1%%:*}" "${1#*:}" 1.7 | grep KEPT; }
# one picture: of which fall, which of its moments, the name of it, how large and how fine
draw() { own=$(mktemp -d "$OUT/XXXX"); cp "$OUT"/shirt_*.png "$own" 2>/dev/null || true; OUT=$own LIE=0 PX=$4 SPP=$5 QUICK=$6 "$python" "$here/clothes_lies.py" "$what" "$OUT/$1.npz" "$2" x > "$own/log" && mv "$own/x_0.png" "$OUT/all/$3.png" && { [ -n "$6" ] || mv "$own/x_0_shade.png" "$OUT/all/$3_shade.png"; } && echo "DONE $3" || tail -n 3 "$own/log"; rm -r "$own"; }
export -f falls draw
[[ $only == *falls* ]] && printf '%s\n' "$@" | xargs -P "${JOBS:-2}" -I{} bash -c 'falls {}'
if [[ $only == *lies* ]]; then
	for one in "$@"; do
		name=${one%%:*}; angle=$((-${one##*,})); "$python" "$here/clothes_moves.py" "$OUT/$name.npz" "$OUT/all/${what}_$angle.npz"
		echo "$name -1 ${what}_$angle 600 ${FINE:-24}"
		(cd "$here"; "$python" -c "from clothes import moments, SLOWER; [print(k, round(k/60*SLOWER*1000)) for k in moments('$what')[0]]") | while read -r k ms; do echo "$name $k ${what}_$angle@$ms 300 8 quick"; done
	done | { grep -v FEET || true; } | while read -r name k file rest; do [ -f "$OUT/all/$file.png" ] || echo "$name $k $file $rest"; done | xargs -P "${JOBS:-2}" -I{} bash -c 'draw {}'
fi
