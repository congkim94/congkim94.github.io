#!/usr/bin/env bash
# Rebuild AE + Design System as StatiCrypt pages (same password as the live gate).
# Usage: STATICRYPT_PASSWORD=<password> npm run encrypt-cases
# The password is never stored in the repo. Its SHA-256 must match HASH below.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

HASH="f91339fbb4fc2daffe673e6e9bd7d7fb5985cb9dcd73b8d66117242725183e43"
PASSWORD="${STATICRYPT_PASSWORD:?Set STATICRYPT_PASSWORD to the case-study password, e.g. STATICRYPT_PASSWORD=... npm run encrypt-cases}"

restore_plain() {
	local file="$1"
	local include="$2"
	cat >"$HASH/$file" <<EOF
---
layout: default
day: true
---
{% include $include %}
EOF
}

echo "Restoring plain Jekyll sources…"
restore_plain "ae.html" "ae.html"
restore_plain "design-system.html" "design-system.html"

echo "Building site…"
bundle exec jekyll build

echo "Encrypting case studies…"
npx staticrypt \
	"_site/$HASH/ae.html" \
	"_site/$HASH/design-system.html" \
	-p "$PASSWORD" \
	--short \
	--remember false \
	-t "scripts/staticrypt-template.html" \
	--template-title "Cong Kim" \
	--template-instructions "This case study is password-protected." \
	--template-button "Unlock" \
	--template-placeholder "Password" \
	--template-error "Wrong password" \
	--template-color-primary "#111111" \
	--template-color-secondary "#f4f4f4" \
	-d "_site/$HASH"

cp "_site/$HASH/ae.html" "$HASH/ae.html"
cp "_site/$HASH/design-system.html" "$HASH/design-system.html"

echo "Wrote encrypted $HASH/ae.html and $HASH/design-system.html"
