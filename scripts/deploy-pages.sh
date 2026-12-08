#!/usr/bin/env bash
# Publish the client preview to https://sidjava1910.github.io/brassica-me/
# Builds with the /brassica-me base, then force-pushes dist/ to the gh-pages branch.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=brassica-me
SITE_URL=https://sidjava1910.github.io BASE_PATH=/$REPO npx astro build
node scripts/pages-base.mjs /$REPO
touch dist/.nojekyll # keep _astro/ (Jekyll would drop folders starting with _)
REMOTE=${PUSH_URL:-$(git remote get-url origin)}
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git commit -q -m "Deploy preview $(date -u +%Y-%m-%dT%H:%MZ)"
git push -q -f "$REMOTE" gh-pages
rm -rf .git
echo "Deployed: https://sidjava1910.github.io/$REPO/"
