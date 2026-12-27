#!/bin/bash
# Renders the whole view and packs it for the page. See README.md.
set -e
cd "$(dirname "$0")"
python grow.py
python clouds.py 1
printf '%s\n' \
	"green sky 72" "green noon 56" "green pm 56" "green am 56" "green air 24" "green tree 16" \
	"bare sky 72" "bare noon 56" "bare pm 56" "bare am 56" "bare air 24" "bare tree 16" \
	"snow sky 72" "snow air 24" "snow tree 16" |
	while read -r season pass samples; do python scene.py "$season" "$pass" 1.7 "$samples"; done
python pack.py green bare snow clouds
