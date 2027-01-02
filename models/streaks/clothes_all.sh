#!/bin/bash
# Clothes for the page, from their shape to cloth-<what>.bin and cloth-<what>.webp, which are for phones, and solid-<what>.bin and
# solid-<what>.webp, for computers: bash clothes_all.sh <python> <folder> <what> …
# QUICK=1 is for a try: it all gets grainy, but takes two minutes and not twenty.
set -e; here=$(cd "$(dirname "$0")" && pwd); python=$1; folder=$2; shift 2
if [ -n "$QUICK" ]; then large=352 fine=2 even=8 flat=512; else large=1408 fine=32 even=128 flat=1024; fi
say() { grep "HANGS\|BAKED\|LIT\|KEPT\|KEYS\|points\|DONE\|rror" || true; }
for what in "$@"; do
	export OUT="$folder/$what"; mkdir -p "$OUT"; run() { "$python" "$here/$1.py" "${@:2}" 2>&1 | say; }
	if [ "$what" = shirt ]; then FLAT=1 PX=$large SPP=$fine "$python" "$here/shirt.py" > /dev/null; fi
	run clothes_hang "$what"
	PX=$large SPP=$fine run clothes_skin "$what"
	export SPP=$even
	run clothes_light "$what" apart.npz lit_apart.npz; run clothes_light "$what" hang.npz lit_hang.npz; run clothes_light "$what" hang.npz lit_inside.npz inside
	for which in 0 1; do run clothes_fall "$what" $which; run clothes_keys "$what" $which; run clothes_light "$what" keys-$which.npz lit_$which.npz; done
	run clothes_pack "$what" "$folder"
	PX=$flat SPP=$fine run clothes_solid "$what" "$folder"
done
