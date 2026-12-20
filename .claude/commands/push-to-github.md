---
description: Commit all changes and push to GitHub (deploys the site)
---
Pushing to `master` deploys congkim.com through GitHub Actions.

1. Run `git status` and show me what changed. Leave out `.DS_Store` files and anything that looks like a secret or build output.
2. Stage the changes (`git add` the relevant files, or `git add .` if everything is intended).
3. Commit with a short message that describes the change. $ARGUMENTS
4. Run `git push`, then tell me the commit and that the deploy workflow has started.
