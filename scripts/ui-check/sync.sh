#!/bin/bash
# Copy the app source into the test copy and point email, AI and image search at the local stand-ins. Then rebuild.
set -e
APP=$(cd "$1" && pwd); W=${UI_WORK:-/tmp/ui-check}
mkdir -p "$W/app"
(cd "$APP" && tar cf - --exclude=./node_modules --exclude=./.next --exclude=./.git --exclude=./docs .) | (cd "$W/app" && tar xf -)
for f in lib/elf.js lib/wishideas.js lib/games/db.js lib/blog.js lib/daily.js lib/i18n/auto.js lib/santachat.js lib/ai.js; do [ -f "$W/app/$f" ] && sed -i 's#https://api.anthropic.com/v1/messages#http://127.0.0.1:5555/anthropic#' "$W/app/$f"; done
sed -i 's#https://api.resend.com/emails#http://127.0.0.1:5555/emails#' "$W/app/lib/email.js"
sed -i 's#https://commons.wikimedia.org/w/api.php#http://127.0.0.1:5555/commons#' "$W/app/lib/ideaimages.js"
if [ -d "$W/app/node_modules/@neondatabase" ]; then cd "$W/app" && npx next build 2>&1 | grep -E "Compiled|rror" | grep -v "database isn" | head -20; fi
