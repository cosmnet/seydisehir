#!/bin/sh
# build ve gh-pages dalına yayın
set -e
npx vite build | tail -1; touch dist/.nojekyll
T=$(mktemp -d); git clone -q --depth 1 -b gh-pages "$(git remote get-url origin)" "$T"
(cd "$T" && git rm -rq . && cd - >/dev/null && cp -R dist/. "$T"/)
cd "$T"; git config user.name cosmnet; git config user.email 136305134+cosmnet@users.noreply.github.com
git add -A; git commit -qm "Yayın: ${1:-güncelleme}

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"; git push -q origin gh-pages; echo "yayınlandı"
