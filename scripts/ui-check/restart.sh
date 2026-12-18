#!/bin/bash
# Restart the stand-ins and the app (port 3100), then seed fresh test data. Writes $UI_WORK/audit.json with test cookies.
W=${UI_WORK:-/tmp/ui-check}; export UI_WORK=$W; KIT=$(cd "$(dirname "$0")" && pwd)
pkill -f next-server; pkill -f shim.mjs; fuser -k 3100/tcp 5555/tcp 2>/dev/null; sleep 1
cd "$W/harness" && (nohup node shim.mjs > shim.log 2>&1 &)
timeout 30 bash -c 'until curl -s -o /dev/null 127.0.0.1:5555/emails; do sleep .3; done'
cd "$W/app" && [ -d .next ] || npx next build 2>&1 | tail -3
cd "$W/app" && (DATABASE_URL=postgres://x ADMIN_EMAIL=super@test.com APP_SECRET=test-secret-0123456789abcdef0123456789abcdef RESEND_API_KEY=re_test EMAIL_FROM="Santa <santa@test.com>" ANTHROPIC_API_KEY=k APP_URL=http://localhost:3100 nohup npx next start -p 3100 > server.log 2>&1 &)
timeout 90 bash -c 'until curl -s -o /dev/null localhost:3100/; do sleep .5; done'
cd "$KIT" && export NODE_PATH=/opt/npm-tools/node_modules:$NODE_PATH && node e2e-groups.mjs > "$W/seed.log" 2>&1; node e2e-daily.mjs >> "$W/seed.log" 2>&1; node seed-audit.mjs >> "$W/seed.log" 2>&1
echo "ready: $(grep -c PASS "$W/seed.log") seed checks passed, $(grep -c FAIL "$W/seed.log") failed"
