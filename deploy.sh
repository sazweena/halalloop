#!/bin/sh
# Build and publish to GitHub Pages (gh-pages branch of sazweena/halalloop).
set -e
cd "$(dirname "$0")"
npm run build
touch dist/.nojekyll
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git commit -qm "Deploy $(date '+%Y-%m-%d %H:%M')"
git push -qf https://github.com/sazweena/halalloop.git gh-pages
rm -rf .git
gh api -X POST repos/sazweena/halalloop/pages/builds >/dev/null && echo "Pages build triggered"
