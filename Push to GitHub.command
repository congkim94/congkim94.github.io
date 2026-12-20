#!/bin/bash
# Double-click to commit everything and push it to GitHub (this deploys congkim.com).
cd "$(dirname "$0")" || exit 1
echo "Changes:"
git status --short
if [ -z "$(git status --porcelain)" ]; then
  echo "Nothing new to commit. Pushing any earlier commits..."
else
  read -r -p "Describe the change (or press Enter to cancel): " msg
  [ -z "$msg" ] && { echo "Cancelled."; read -r -p "Press Enter to close."; exit 0; }
  git add -A && git commit -q -m "$msg" || { read -r -p "Commit failed. Press Enter to close."; exit 1; }
fi
git push && echo "Pushed. The site will update in a minute or two." || echo "Push failed. See the message above."
read -r -p "Press Enter to close."
