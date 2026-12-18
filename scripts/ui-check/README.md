# UI check kit (9 Dec 2026)

A local test copy of Santa's Secret Space for checking screens: a stand-in database (PGlite), fake email, fake AI and
fake image search, seeded with test groups, Secret Santas, games and three signed-in test people (org, a, b, plus c).

    bash scripts/ui-check/setup.sh <app source dir>     # first time: copies, patches, installs, builds, starts, seeds
    bash scripts/ui-check/sync.sh <app source dir>      # after editing the real source: copy, patch, rebuild
    bash scripts/ui-check/restart.sh                    # restart on :3100 and reseed (cookies change: always reseed)
    NODE_PATH=/opt/npm-tools/node_modules node scripts/ui-check/shot-audit.mjs <outdir> "" [page,page]
                                                        # phone (full page) and laptop screenshots into $UI_WORK/shots/<outdir>

Everything lives in $UI_WORK (default /tmp/ui-check). The test copy in $UI_WORK/app is patched and must never be
deployed: always edit and deploy the real source. Test cookies are in $UI_WORK/audit.json (ck.org, ck.a, ck.b, ck.c).
Add localStorage ss-installed=1 in any new Playwright script, or the install pop-up covers the page.
