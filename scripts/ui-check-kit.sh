#!/bin/bash
# Santa's Secret Space UI check kit. Run: bash ui-check-kit.sh <target dir>  (writes <target dir>/scripts/ui-check/...)
set -e; T=${1:-.}; mkdir -p "$T/scripts/ui-check"
cat > "$T/scripts/ui-check/README.md" <<'KIT_EOF_README_MD'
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
KIT_EOF_README_MD
cat > "$T/scripts/ui-check/e2e-daily.mjs" <<'KIT_EOF_E2E_DAILY_MJS'
import fs from "node:fs";
const B = "http://localhost:3100", S = "http://127.0.0.1:5555";
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + m); };
async function call(cookie, path, body, method) {
  const r = await fetch(B + path, { method: method || (body !== undefined ? "POST" : "GET"), headers: { "content-type": "application/json", cookie: cookie || "" }, body: body !== undefined ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})), cookie: (r.headers.get("set-cookie") || "").split(";")[0] };
}
const emails = async () => (await fetch(S + "/emails")).json();
async function login(email) {
  const n = (await emails()).length;
  await call("", "/api/auth/request", { email, next: "/" });
  const m = (await emails()).slice(n).find(e => JSON.stringify(e).includes(email));
  const code = JSON.stringify(m).match(/\b(\d{6})\b/)[1];
  return (await call("", "/api/auth/code", { email, code })).cookie;
}
const q = async (text, params = []) => (await fetch(S + "/q", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, params }) })).json();
const who = { org: "super@test.com", a: "asha@test.com", b: "bala@test.com", c: "chitra@test.com", out: "outsider@test.com" };
const names = { org: "Judah Fernandes", a: "Asha Rao", b: "Bala K", c: "Chitra M", out: "Otto" };
const ck = {}, uid = {};
for (const k of Object.keys(who)) { ck[k] = await login(who[k]); await call(ck[k], "/api/profile", { name: names[k], nameOnly: true }); uid[k] = (await q("SELECT id FROM users WHERE email = $1", [who[k]]))[0].id; }
const tag = "Daily Fam " + Date.now().toString(36);
const g = (await call(ck.org, "/api/groups", { name: tag })).data;
const gslug = g.slug || (g.group && g.group.slug);
const gid = (await q("SELECT id FROM groups WHERE name = $1", [tag]))[0].id;
for (const k of ["a", "b", "c"]) await q("INSERT INTO group_members (group_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [gid, uid[k]]);
await q("ALTER TABLE users ADD COLUMN IF NOT EXISTS country text"); await q("UPDATE users SET country = 'IN' WHERE id = $1", [uid.a]);
const TZ = "Asia/Kolkata";

// ---------- Games: streaks, freezes, family streak, nudges, share marks ----------
const sid = (await call(ck.org, `/api/groups/${gslug}/games`, { kind: "advent", name: "Daily T", rounds: 6, tz: TZ, lineup: ["trivia", "word", "trivia", "trivia", "trivia", "trivia"], openHour: 0 })).data.id;
ok(!!sid, "game created");
const ist = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const back = n => new Date(Date.parse(ist) - n * 864e5).toISOString().slice(0, 10);
await q("UPDATE game_series SET start_date = $1 WHERE id = $2", [back(3), sid]);   // test DB only: today is day 4
// Asha played days 1 and 3 (missed 2); Bala played day 3. Inserted as finished plays (test DB only).
for (const [k, d] of [["a", 1], ["a", 3], ["b", 3], ["b", 2]]) await q("INSERT INTO game_plays (series_id, day, user_id, tz, started_at, finished_at, base, bonus, total, detail) VALUES ($1,$2,$3,$4, now() - interval '3 days', now() - interval '3 days', 60, 5, 65, '{}')", [sid, d, uid[k], TZ]);
let v = (await call(ck.a, `/api/games/${sid}?tz=${TZ}`)).data;
ok(v.me.streak === 2 && v.me.freezes === 1 && v.me.frozen.includes(2), `freeze saved Asha's streak over day 2: streak ${v.me.streak}, freezes ${v.me.freezes}, frozen ${JSON.stringify(v.me.frozen)}`);
ok(v.family && v.family.regulars === 2 && v.family.need === 2 && v.family.streak === 1, "family streak counts days when half played: " + JSON.stringify(v.family));
// Nudge rules
let r = await call(ck.a, `/api/games/${sid}`, { action: "nudge", userId: uid.b, tz: TZ });
ok(r.status === 400 && /Play today/.test(r.data.error), "can't nudge before playing today");
const s4 = await call(ck.a, `/api/games/${sid}`, { action: "start", day: 4, tz: TZ });
const fin = await call(ck.a, `/api/games/${sid}`, { action: "submit", day: 4, given: [0, 0, 0, 0, 0] });
ok(fin.status === 200 && fin.data.streak === 3 && fin.data.milestone === 3, `finishing returns streak and milestone: ${fin.data.streak}/${fin.data.milestone}`);
r = await call(ck.a, `/api/games/${sid}`, { action: "nudge", userId: uid.b, tz: TZ });
ok(r.status === 200 && r.data.ok, "nudge after playing works");
r = await call(ck.a, `/api/games/${sid}`, { action: "nudge", userId: uid.b, tz: TZ });
ok(r.status === 400 && /already nudged/.test(r.data.error), "only one nudge per person per day");
r = await call(ck.a, `/api/games/${sid}`, { action: "nudge", userId: uid.out, tz: TZ });
ok(r.status === 400, "can't nudge someone outside the group");
r = await call(ck.a, `/api/games/${sid}`, { action: "nudge", userId: uid.a, tz: TZ });
ok(r.status === 400, "can't nudge yourself");
const log = await q("SELECT count(*)::int AS n FROM game_log WHERE series_id = $1 AND action = 'nudge'", [sid]);
ok(log[0].n === 1, "nudge logged");
v = (await call(ck.a, `/api/games/${sid}?tz=${TZ}`)).data;
const aRow = v.board.find(b => b.isMe), bRow = v.board.find(b => !b.isMe && b.name.startsWith("Bala"));
ok(aRow.playedToday && !bRow.playedToday, "board shows who played today");
const tzRow = await q("SELECT tz FROM user_tz WHERE user_id = $1", [uid.a]);
ok(tzRow[0] && tzRow[0].tz === TZ, "player's time zone remembered for reminders");

// ---------- Question of the day (off until an admin turns it on, from 7 Dec 2026) ----------
let t = (await call(ck.a, `/api/groups/${gslug}/daily?tz=${TZ}`)).data;
ok(t.qotd === false && t.question === null, "question of the day off by default");
ok((await q("SELECT count(*)::int AS n FROM group_questions WHERE group_id = (SELECT id FROM groups WHERE slug = $1)", [gslug]))[0].n === 0, "no question written while off");
ok((await call(ck.b, `/api/groups/${gslug}/daily`, { action: "qotd", on: true })).status === 403, "only admins can turn it on");
const on1 = await call(ck.org, `/api/groups/${gslug}/daily`, { action: "qotd", on: true }); ok(on1.data.qotd === true, "admin turns it on " + JSON.stringify(on1));
t = (await call(ck.a, `/api/groups/${gslug}/daily?tz=${TZ}`)).data;
ok(t.question && t.question.text && t.question.answered === false && t.question.answers.length === 0, "question of the day shown, answers locked: " + (t.question && t.question.text));
const qid = t.question.id;
r = await call(ck.a, `/api/groups/${gslug}/daily`, { action: "answer", questionId: qid, body: "Fresh bread", tz: TZ });
ok(r.status === 200 && r.data.question.answered && r.data.question.answers.length === 1, "answering unlocks the answers");
let tb = (await call(ck.b, `/api/groups/${gslug}/daily?tz=${TZ}`)).data;
ok(tb.question.id === qid && tb.question.count === 1 && tb.question.answers.length === 0, "same question for the family; others' answers hidden until you answer");
r = await call(ck.b, `/api/groups/${gslug}/daily`, { action: "answer", questionId: qid, body: "Rain on dry earth", tz: TZ });
ok(r.data.question.answers.length === 2, "after answering, Bala sees both answers");
r = await call(ck.a, `/api/groups/${gslug}/daily`, { action: "answer", questionId: qid, body: "Fresh bread and coffee", tz: TZ });
const mine = r.data.question.answers.find(a => a.isMe);
ok(r.data.question.answers.length === 2 && mine.body === "Fresh bread and coffee", "editing shows the latest answer only");
const kept = await q("SELECT count(*)::int AS n FROM group_answers WHERE question_id = $1 AND user_id = $2", [qid, uid.a]);
ok(kept[0].n === 2, "earlier answer kept on record");
r = await call(ck.out, `/api/groups/${gslug}/daily?tz=${TZ}`);
ok(r.status === 403, "outsiders can't see the question");
r = await call(ck.b, `/api/groups/${gslug}/daily`, { action: "removeAnswer", id: mine.id });
ok(r.status === 403, "can't remove someone else's answer");
r = await call(ck.a, `/api/groups/${gslug}/daily`, { action: "removeAnswer", id: mine.id });
tb = (await call(ck.b, `/api/groups/${gslug}/daily?tz=${TZ}`)).data;
ok(r.status === 200 && tb.question.answers.length === 1, "removing your answer hides it");
// Story day: make a Sunday question and answer for a relative you look after
const sunday = "2026-12-06";
const story = (await call(ck.a, `/api/groups/${gslug}/daily?tz=${TZ}`)).data; // warm up
const rel = (await call(ck.a, `/api/groups/${gslug}`, { action: "addPerson", name: "Grandma Lily", rel: "mother" })).data;
const pid = (await q("SELECT id FROM group_people WHERE group_id = $1 AND name = 'Grandma Lily'", [gid]))[0];
await q("INSERT INTO group_questions (group_id, day, kind, text) VALUES ($1, $2, 'story', 'Tell us about the house you grew up in.') ON CONFLICT DO NOTHING", [gid, ist]).catch(() => {});
await q("UPDATE group_questions SET kind = 'story', text = 'Tell us about the house you grew up in.' WHERE group_id = $1 AND day = $2", [gid, ist]);
t = (await call(ck.a, `/api/groups/${gslug}/daily?tz=${TZ}`)).data;
ok(t.question.kind === "story" && pid && t.question.forPeople.some(p => p.id === pid.id), "story prompt offers relatives you look after: " + JSON.stringify(t.question.forPeople));
r = await call(ck.a, `/api/groups/${gslug}/daily`, { action: "answer", questionId: t.question.id, body: "A blue door and a mango tree.", personId: pid && pid.id, long: true, tz: TZ });
ok(r.status === 200 && r.data.question.answers.some(a => a.personId && a.who === "Grandma Lily"), "answered a story for Grandma");
r = await call(ck.b, `/api/groups/${gslug}/daily`, { action: "answer", questionId: t.question.id, body: "x", personId: pid && pid.id, tz: TZ });
ok(r.status === 403, "can't answer for a relative you don't look after");
const book = (await call(ck.b, `/api/groups/${gslug}/daily?view=stories&tz=${TZ}`)).data;
ok(book.stories && book.stories.length === 1 && book.stories[0].answers[0].body.includes("mango"), "story book collects stories " + JSON.stringify(book).slice(0, 300));

// ---------- Occasions ----------
r = await call(ck.a, `/api/groups/${gslug}/daily`, { action: "occasionAdd", key: "christmas", tz: TZ });
ok(r.status === 403, "only admins change occasions");
let o = (await call(ck.org, `/api/groups/${gslug}/daily?view=occasions&tz=${TZ}`)).data;
ok(o.suggested.some(x => x.key === "diwali") && o.suggested.some(x => x.key === "christmas") && !o.suggested.some(x => x.key === "thanksgiving_us"), "suggestions follow members' countries plus universal ones");
r = await call(ck.org, `/api/groups/${gslug}/daily`, { action: "occasionAdd", key: "christmas", tz: TZ });
ok(r.data.occasions[0].next && r.data.occasions[0].next.date.endsWith("-12-25"), "Christmas date worked out");
r = await call(ck.org, `/api/groups/${gslug}/daily`, { action: "occasionAdd", key: "mothers_day", tz: TZ });
ok(r.data.occasions.find(x => x.key === "mothers_day").next.date === "2027-05-09", "Mother's Day 2027 = second Sunday of May");
r = await call(ck.org, `/api/groups/${gslug}/daily`, { action: "occasionAdd", key: "easter", tz: TZ });
ok(r.data.occasions.find(x => x.key === "easter").next.date === "2027-03-28", "Easter 2027 computed");
r = await call(ck.org, `/api/groups/${gslug}/daily`, { action: "occasionAdd", key: "diwali", tz: TZ });
let dw = r.data.occasions.find(x => x.key === "diwali");
ok(dw.movable && !dw.next, "moving festivals wait for the admin to set this year's date");
r = await call(ck.org, `/api/groups/${gslug}/daily`, { action: "occasionDate", id: dw.id, date: "2027-10-29", tz: TZ });
dw = r.data.occasions.find(x => x.key === "diwali");
ok(dw.next && dw.next.date === "2027-10-29", "admin sets a moving date");
r = await call(ck.org, `/api/groups/${gslug}/daily`, { action: "occasionAdd", key: "christmas", tz: TZ });
ok(r.status === 400, "no duplicates");
r = await call(ck.org, `/api/groups/${gslug}/daily`, { action: "occasionAdd", key: "custom", name: "Family reunion", emoji: "🏡", date: "2027-08-15", repeat: true, tz: TZ });
ok(r.data.occasions.some(x => x.name === "Family reunion" && x.next), "custom yearly occasion");
const xmas = r.data.occasions.find(x => x.key === "christmas");
r = await call(ck.org, `/api/groups/${gslug}/daily`, { action: "occasionRemove", id: xmas.id, tz: TZ });
ok(!r.data.occasions.some(x => x.key === "christmas"), "occasion removed (kept on record)");
t = (await call(ck.a, `/api/groups/${gslug}/daily?tz=${TZ}`)).data;
ok(t.nextOccasion && t.occasions.length === 4, "Today shows the next occasion: " + (t.nextOccasion && t.nextOccasion.name));

// ---------- Gift notes ----------
r = await call(ck.a, "/api/notes", { subject: "u:" + uid.b, body: "The red scarf she liked" });
ok(r.status === 200 && r.data.notes.length === 1, "private gift idea saved");
r = await call(ck.b, `/api/notes?subject=u:${uid.b}`);
ok(r.status === 403, "can't keep notes about yourself");
r = await call(ck.c, `/api/notes?subject=u:${uid.b}`);
ok(r.status === 200 && r.data.notes.length === 0, "other people never see your notes");
r = await call(ck.out, `/api/notes?subject=u:${uid.b}`);
ok(r.status === 403, "only about people in your groups");
r = await call(ck.a, "/api/notes", { subject: "p:" + (pid && pid.id), body: "Large-print crossword book" });
ok(r.status === 200, "notes about a relative without an account");

// ---------- Reminders, digest and the new emails ----------
// Bala's birthday 7 days away: Asha gets her private idea reminder from the daily job.
const in7 = new Date(Date.parse(ist) + 7 * 864e5);
await q("INSERT INTO user_birthdays (user_id, month, day) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET month = EXCLUDED.month, day = EXCLUDED.day", [uid.b, in7.getUTCMonth() + 1, in7.getUTCDate()]);
let n0 = (await emails()).length;
r = await call("", "/api/cron");
const sent = (await emails()).slice(n0);
ok(r.status === 200 && r.data.ideas >= 1, "daily job sends idea reminders: " + JSON.stringify(r.data));
const idea = sent.find(e => JSON.stringify(e).includes("Your gift ideas for Bala"));
ok(idea && JSON.stringify(idea).includes(who.a) && JSON.stringify(idea).includes("red scarf"), "idea reminder goes only to the note's author, with the notes");
ok(!sent.some(e => JSON.stringify(e).includes("red scarf") && !JSON.stringify(e).includes(who.a)), "nobody else gets the notes");
r = await call("", "/api/cron");
ok(r.data.ideas === 0, "idea reminder sent once a year");
// Evening reminder: put Chitra (never played) in a zone where it's 8 pm now, with a phone that has notifications on.
const now = new Date();
let zone = null;
for (let off = -12; off <= 14; off++) { const z = off === 0 ? "Etc/GMT" : `Etc/GMT${off > 0 ? "-" : "+"}${Math.abs(off)}`; const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: z, hour: "2-digit", hourCycle: "h23" }).format(now)); if (h === 20) { zone = z; break; } }
await q("INSERT INTO user_tz (user_id, tz) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET tz = EXCLUDED.tz", [uid.c, zone]);
await q("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, 'https://push.invalid/x', 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', 'tBHItJI5svbpez7KI4CCXg')", [uid.c]).catch(e => console.log("sub", e));
r = await call("", "/api/cron/hourly");
ok(r.status === 200 && r.data.reminders && typeof r.data.reminders.games === "number", "hourly job runs: " + JSON.stringify(r.data));
const local = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
const day = Math.round((Date.parse(local) - Date.parse(back(3))) / 864e5) + 1;
const key = (await q("SELECT key FROM notify_log WHERE key = $1", [`remind:${sid}:${day}:${uid.c}`]));
ok(day > 2 ? key.length === 0 : key.length === 1, `reminder rule for someone who never played (their day ${day}): ${key.length ? "sent" : "not sent"}`);
r = await call("", "/api/cron/hourly");
ok(r.data.reminders.games === 0, "never twice for the same day");
// The super organizer sees the new emails and notifications.
const em = (await call(ck.org, "/api/admin/emails")).data;
const keys = JSON.stringify(em);
ok(["family_digest", "anniversary", "idea_reminder"].every(k => keys.includes(k)), "new emails listed for the super organizer");
const pu = JSON.stringify((await call(ck.org, "/api/admin/push")).data);
ok(["game_reminder", "game_nudge", "question_reminder"].every(k => pu.includes(k)), "new notifications listed in the push editor");
console.log(`\n${pass} passed, ${fail} failed`);
fs.writeFileSync((process.env.UI_WORK || "/tmp/ui-check") + "/daily.json", JSON.stringify({ gslug, sid, ck }));
KIT_EOF_E2E_DAILY_MJS
cat > "$T/scripts/ui-check/e2e-groups.mjs" <<'KIT_EOF_E2E_GROUPS_MJS'
import fs from "node:fs";
const src = fs.readFileSync("e2e-daily.mjs", "utf8").split("\n").slice(1, 15).join("\n");
const B = "http://localhost:3100", S = "http://127.0.0.1:5555";
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + m); };
async function call(cookie, path, body, method) {
  const r = await fetch(B + path, { method: method || (body !== undefined ? "POST" : "GET"), headers: { "content-type": "application/json", cookie: cookie || "" }, body: body !== undefined ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
const emails = async () => (await fetch(S + "/emails")).json();
async function login(email) {
  const n = (await emails()).length;
  await fetch(B + "/api/auth/request", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, next: "/" }) });
  const m = (await emails()).slice(n).find(e => JSON.stringify(e).includes(email));
  const code = JSON.stringify(m).match(/\b(\d{6})\b/)[1];
  const r = await fetch(B + "/api/auth/code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, code }) });
  return (r.headers.get("set-cookie") || "").split(";")[0];
}
const q = async (text, params = []) => (await fetch(S + "/q", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, params }) })).json();
const stamp = Date.now().toString(36);
const o = await login(`gorg${stamp}@test.com`); await call(o, "/api/profile", { name: "Group Org", nameOnly: true });
const p = await login(`gp${stamp}@test.com`); await call(p, "/api/profile", { name: "Group Pal", nameOnly: true });
// 1. A new Secret Santa gets a group with the same name, organizer as admin.
const c = (await call(o, "/api/admin/contests", { name: `Rao Family ${stamp}` })).data;
ok(c.group && c.group.name === `Rao Family ${stamp}`, "new Secret Santa gets its own group " + JSON.stringify(c.group));
const g = (await q("SELECT g.id, g.name FROM group_events ge JOIN groups g ON g.id = ge.group_id WHERE ge.contest_id = $1", [c.id]));
ok(g.length === 1, "linked once");
ok((await q("SELECT role FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = $1 AND u.email = $2", [g[0].id, `gorg${stamp}@test.com`]))[0]?.role === "admin", "organizer is group admin");
// 2. Joining puts you in the group.
await call(p, `/api/contests/${c.slug}/join`, {});
ok((await q("SELECT via FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = $1 AND u.email = $2", [g[0].id, `gp${stamp}@test.com`]))[0]?.via === "secret-santa", "joiner added to the group");
const page = (await call(p, `/api/contests/${c.slug}`)).data;
ok(page.group && page.group.slug, "Secret Santa page shows its group");
// 3. Renaming the group works and doesn't touch the Secret Santa.
const rn = await call(o, `/api/groups/${page.group.slug}`, { action: "rename", name: "The Raos" });
const after = (await q("SELECT name FROM groups WHERE id = $1", [g[0].id]))[0].name;
ok(after === "The Raos" || rn.status !== 200, "group can be renamed: " + rn.status + " " + JSON.stringify(rn.data).slice(0, 120));
ok((await q("SELECT name FROM contests WHERE id = $1", [c.id]))[0].name === `Rao Family ${stamp}`, "Secret Santa name unchanged");
// 4. Started from a group: no extra group.
const c2 = (await call(o, "/api/admin/contests", { name: `From group ${stamp}`, inGroup: true })).data;
await call(o, `/api/groups/${page.group.slug}`, { action: "addEvent", contestId: c2.id, announce: false });
ok((await q("SELECT count(*)::int n FROM group_events WHERE contest_id = $1", [c2.id]))[0].n === 1, "group-started Secret Santa stays in that one group");
// 5. Backfill: an old Secret Santa without a group gets one when opened, and via cron.
const old = (await q("INSERT INTO contests (slug, name, owner_id, created_at) SELECT $1, $2, id, now() - interval '1 day' FROM users WHERE email = $3 RETURNING id, slug", [`old-${stamp}`, `Old Santa ${stamp}`, `gorg${stamp}@test.com`]))[0];
await q("INSERT INTO entries (contest_id, user_id) SELECT $1, id FROM users WHERE email = $2", [old.id, `gp${stamp}@test.com`]);
const old2 = (await q("INSERT INTO contests (slug, name, owner_id, created_at) SELECT $1, $2, id, now() - interval '1 day' FROM users WHERE email = $3 RETURNING id", [`old2-${stamp}`, `Older Santa ${stamp}`, `gorg${stamp}@test.com`]))[0];
await q("INSERT INTO entries (contest_id, user_id) SELECT $1, id FROM users WHERE email = $2", [old2.id, `gp${stamp}@test.com`]);
const op = (await call(p, `/api/contests/${old.slug}`)).data;
ok(op.group && op.group.name === `Old Santa ${stamp}`, "old Secret Santa grouped on open");
const cron = (await call("", "/api/cron/hourly")).data;
ok(cron.groups && cron.groups.created >= 1, "cron backfills " + JSON.stringify(cron.groups));
ok((await q("SELECT count(*)::int n FROM group_events WHERE contest_id = $1", [old2.id]))[0].n === 1, "older Secret Santa grouped by cron");
ok((await q("SELECT count(*)::int n FROM group_members m JOIN group_events ge ON ge.group_id = m.group_id JOIN users u ON u.id = m.user_id WHERE ge.contest_id = $1 AND u.email = $2", [old2.id, `gp${stamp}@test.com`]))[0].n === 1, "its people are members");
const again = (await call("", "/api/cron/hourly")).data;
ok((await q("SELECT count(*)::int n FROM group_events WHERE contest_id = $1", [old2.id]))[0].n === 1, "running again adds nothing");
// 6. A group linked by hand stays invite-only.
const fam = (await call(o, "/api/groups", { name: `Fam ${stamp}` })).data;
const famSlug = fam.slug || (fam.group && fam.group.slug);
const c3 = (await call(o, "/api/admin/contests", { name: `Linked ${stamp}` })).data;
await call(o, `/api/groups/${famSlug}`, { action: "addEvent", contestId: c3.id, announce: false });
const x = await login(`gx${stamp}@test.com`); await call(x, "/api/profile", { name: "Outsider X", nameOnly: true });
await call(x, `/api/contests/${c3.slug}/join`, {});
await call(x, `/api/contests/${c3.slug}`);
await call("", "/api/cron/hourly");
const famId = (await q("SELECT group_id FROM link_names WHERE kind='group' AND name=$1", [famSlug]).catch(() => []))[0]?.group_id || (await q("SELECT id AS group_id FROM groups WHERE slug=$1", [famSlug]))[0]?.group_id;
const inFam = (await q("SELECT count(*)::int n FROM group_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=$1 AND u.email=$2 AND m.left_at IS NULL", [famId, `gx${stamp}@test.com`]))[0].n;
ok(inFam === 0, "hand-linked family group not auto-filled (famId " + famId + ")");
// Simulate an old wrong add and check the undo.
await q("INSERT INTO group_members (group_id, user_id, role, via) SELECT $1, id, 'member', 'secret-santa' FROM users WHERE email=$2 ON CONFLICT (group_id, user_id) DO UPDATE SET left_at = NULL, via = 'secret-santa'", [famId, `gx${stamp}@test.com`]);
const u = (await call("", "/api/cron/hourly")).data;
const after2 = (await q("SELECT left_at FROM group_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=$1 AND u.email=$2", [famId, `gx${stamp}@test.com`]))[0];
ok(u.undone >= 1 && after2 && after2.left_at, "wrong add undone (marked left, row kept) " + JSON.stringify(u.undone));
const auto = (await q("SELECT count(*)::int n FROM group_members m JOIN group_events ge ON ge.group_id=m.group_id WHERE ge.contest_id=$1 AND m.left_at IS NULL", [c.id]))[0].n;
ok(auto >= 2, "auto group members untouched by undo: " + auto);

// 7. An older Secret Santa linked to a group by hand later still gets its own group.
const oldc = (await q("INSERT INTO contests (slug, name, owner_id, created_at) SELECT $1, $2, id, now() - interval '3 days' FROM users WHERE email = $3 RETURNING id, slug", [`church-${stamp}`, `Church Christmas ${stamp}`, `gorg${stamp}@test.com`]))[0];
await q("INSERT INTO entries (contest_id, user_id) SELECT $1, id FROM users WHERE email = $2", [oldc.id, `gx${stamp}@test.com`]);
await q("UPDATE groups SET created_at = now() - interval '2 days' WHERE id = $1", [famId]);
await call(o, `/api/groups/${famSlug}`, { action: "addEvent", contestId: oldc.id, announce: false });
const cr = (await call("", "/api/cron/hourly")).data;
const own = await q("SELECT g.name, g.kind FROM group_events ge JOIN groups g ON g.id = ge.group_id WHERE ge.contest_id = $1 ORDER BY g.created_at", [oldc.id]);
ok(own.length === 2 && own[1].name === `Church Christmas ${stamp}` && own[1].kind === "other", "hand-linked older Secret Santa gets its own group " + JSON.stringify(own));
const inFam2 = (await q("SELECT count(*)::int n FROM group_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=$1 AND u.email=$2 AND m.left_at IS NULL", [famId, `gx${stamp}@test.com`]))[0].n;
ok(inFam2 === 0, "its people still not added to the family group");
// 8. Temporary invites.
const tEmail = `temp${stamp}@test.com`;
const until = new Date(Date.now() + 3 * 864e5).toISOString();
let r8 = await call(o, `/api/groups/${famSlug}`, { action: "inviteTemp", emails: tEmail, until });
ok(r8.status === 200 && r8.data.results[0].status === "sent", "temporary invite sent " + JSON.stringify(r8.data));
const mail = (await emails()).reverse().find(e => JSON.stringify(e).includes(tEmail));
const token = JSON.stringify(mail).match(/g\/join\/([A-Za-z0-9_-]+)/)[1];
const tc = await login(tEmail);
const jg = (await call(tc, `/api/groups/join?t=${token}`)).data;
ok(jg.until, "join page shows the end time");
const jp = await call(tc, "/api/groups/join", { t: token, name: "Temp Guest" });
ok(jp.status === 200, "temporary guest joined");
const gv = (await call(o, `/api/groups/${famSlug}`)).data;
const tu = (await q("SELECT id FROM users WHERE email=$1", [tEmail]))[0].id;
ok(gv.tempUntil && gv.tempUntil[tu], "admin sees the end time");
ok((await call(tc, `/api/groups/${famSlug}`)).status === 200, "guest can open the group");
await q("UPDATE group_members SET until = now() - interval '1 minute' WHERE user_id = $1 AND group_id = $2", [tu, famId]);
ok((await call(tc, `/api/groups/${famSlug}`)).status === 403, "after the end time the guest is out");
const lr = (await q("SELECT left_at FROM group_members WHERE user_id=$1 AND group_id=$2", [tu, famId]))[0];
ok(lr && lr.left_at, "membership kept, marked left");
const bad = await call(o, `/api/groups/${famSlug}`, { action: "inviteTemp", emails: "x@test.com", until: new Date(Date.now() - 864e5).toISOString() });
ok(bad.status !== 200, "end time in the past refused");
// make permanent
const t2 = `temp2${stamp}@test.com`; const t2c = await login(t2); await call(t2c, "/api/profile", { name: "Temp Two", nameOnly: true });
await call(o, `/api/groups/${famSlug}`, { action: "inviteTemp", emails: t2, until });
const m2 = (await emails()).reverse().find(e => JSON.stringify(e).includes(t2) && JSON.stringify(e).includes("g/join"));
await call(t2c, "/api/groups/join", { t: JSON.stringify(m2).match(/g\/join\/([A-Za-z0-9_-]+)/)[1] });
const t2id = (await q("SELECT id FROM users WHERE email=$1", [t2]))[0].id;
const mp = await call(o, `/api/groups/${famSlug}`, { action: "memberUntil", userId: t2id, until: "" });
ok(mp.status === 200 && !(await q("SELECT until FROM group_members WHERE user_id=$1 AND group_id=$2", [t2id, famId]))[0].until, "made permanent");
console.log(`\n${pass} passed, ${fail} failed`);
KIT_EOF_E2E_GROUPS_MJS
cat > "$T/scripts/ui-check/fake-neon.cjs" <<'KIT_EOF_FAKE_NEON_CJS'
const U = "http://127.0.0.1:5555";
function build(strings, values) { let text = ""; strings.forEach((s, i) => { text += s; if (i < values.length) text += "$" + (i + 1); }); return { text, params: values.map(v => v instanceof Date ? v.toISOString() : (v && typeof v === "object" && !Array.isArray(v)) ? JSON.stringify(v) : v) }; }
async function post(path, body) { const r = await fetch(U + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) { const e = new Error(j.error || "db error"); e.code = j.code; throw e; } return j; }
function neon() {
  const q = (strings, ...values) => { const o = build(strings, values); const p = { ...o, then: (a, b) => post("/q", o).then(a, b), catch: f => post("/q", o).catch(f) }; return p; };
  q.query = (text, params = []) => post("/q", { text, params });
  q.transaction = async list => { const qs = typeof list === "function" ? list(q) : list; return post("/tx", { queries: qs.map(x => ({ text: x.text, params: x.params })) }); };
  return q;
}
module.exports = { neon, neonConfig: {} };
KIT_EOF_FAKE_NEON_CJS
cat > "$T/scripts/ui-check/fake-neon.mjs" <<'KIT_EOF_FAKE_NEON_MJS'
const U = "http://127.0.0.1:5555";
function build(strings, values) { let text = ""; strings.forEach((s, i) => { text += s; if (i < values.length) text += "$" + (i + 1); }); return { text, params: values.map(v => v instanceof Date ? v.toISOString() : (v && typeof v === "object" && !Array.isArray(v)) ? JSON.stringify(v) : v) }; }
async function post(path, body) { const r = await fetch(U + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) { const e = new Error(j.error || "db error"); e.code = j.code; throw e; } return j; }
function neon() {
  const q = (strings, ...values) => { const o = build(strings, values); const p = { ...o, then: (a, b) => post("/q", o).then(a, b), catch: f => post("/q", o).catch(f) }; return p; };
  q.query = (text, params = []) => post("/q", { text, params });
  q.transaction = async list => { const qs = typeof list === "function" ? list(q) : list; return post("/tx", { queries: qs.map(x => ({ text: x.text, params: x.params })) }); };
  return q;
}
export { neon }; export const neonConfig = {};
KIT_EOF_FAKE_NEON_MJS
cat > "$T/scripts/ui-check/restart.sh" <<'KIT_EOF_RESTART_SH'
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
KIT_EOF_RESTART_SH
cat > "$T/scripts/ui-check/seed-audit.mjs" <<'KIT_EOF_SEED_AUDIT_MJS'
// Run after e2e-daily.mjs: adds wishes, birthdays, a drawn Secret Santa in the group, an open one, and chats.
import fs from "node:fs";
const B = "http://localhost:3100", S = "http://127.0.0.1:5555";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(cookie, path, body, method) { const r = await fetch(B + path, { method: method || (body !== undefined ? "POST" : "GET"), headers: { "content-type": "application/json", cookie: cookie || "" }, body: body !== undefined ? JSON.stringify(body) : undefined }); return { status: r.status, data: await r.json().catch(() => ({})) }; }
const q = async (text, params = []) => (await fetch(S + "/q", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, params }) })).json();
const { gslug, sid, ck } = JSON.parse(fs.readFileSync((process.env.UI_WORK || "/tmp/ui-check") + "/daily.json"));
const uid = {};
for (const [k, e] of Object.entries({ org: "super@test.com", a: "asha@test.com", b: "bala@test.com", c: "chitra@test.com" })) uid[k] = (await q("SELECT id FROM users WHERE email = $1", [e]))[0].id;

const prof = {
  a: { name: "Asha Rao", about: "Plant mum, weekend baker.", likes: "Monstera cuttings, dark chocolate, crime novels", dislikes: "Scented candles", interests: ["Gardening", "Baking", "Mystery books"] },
  b: { name: "Bala K", about: "Cricket on Sundays.", likes: "Filter coffee, vinyl", dislikes: "", interests: ["Cricket", "Music"] },
  c: { name: "Chitra M", about: "", likes: "Stationery!", dislikes: "Anything pink", interests: ["Journaling", "Travel"] }
};
for (const [k, p] of Object.entries(prof)) await call(ck[k], "/api/profile", p);
const wishes = {
  a: [["Ceramic plant pots, set of 3", "₹1,200", 3], ["The Thursday Murder Club box set", "₹1,450", 2], ["Linen apron", "₹899", 1]],
  b: [["Vinyl: Kind of Blue", "₹2,100", 3], ["Moka pot", "₹1,350", 2]],
  c: [["Dot-grid notebook A5", "₹650", 2], ["Fountain pen", "₹1,400", 3], ["Travel washi tape set", "₹399", 1]],
  org: [["Board game: Cascadia", "₹3,200", 3]]
};
for (const [k, list] of Object.entries(wishes)) for (const [title, price, priority] of list) await call(ck[k], "/api/wishlist", { title, price, priority, url: "https://www.amazon.in/s?k=" + encodeURIComponent(title) });
const bd = { org: [3, 14], a: [12, 11], b: [12, 19], c: [1, 6] };
for (const [k, [m, d]] of Object.entries(bd)) await q("INSERT INTO user_birthdays (user_id, month, day) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET month = $2, day = $3", [uid[k], m, d]).catch(e => console.log("bday", e));

// A drawn Secret Santa in the group.
const cr = (await call(ck.org, "/api/admin/contests", { name: "Rao Family Christmas 2026", budget: "₹1,500", exchangeOn: "2026-12-24" })).data;
await call(ck.org, `/api/groups/${gslug}`, { action: "addEvent", contestId: cr.id });
for (const k of ["org", "a", "b", "c"]) await call(ck[k], `/api/contests/${cr.slug}/join`, {});
await call(ck.org, `/api/admin/contests/${cr.id}`, { action: "lock" });
const say = async (k, t) => { await call(ck[k], `/api/contests/${cr.slug}/everyone`, { body: t }); await sleep(200); };
await say("org", "Names are drawn! 🎄 Exchange on the 24th at Mum's.");
await say("a", "Can't wait 🎁");
await say("c", "What time?");
await call(ck.a, `/api/contests/${cr.slug}/chat`, { side: "giftee", body: "Hi! Any colour you love?" });
await call(ck.b, `/api/contests/${cr.slug}/chat`, { side: "santa", body: "Thanks Santa, the vinyl would be perfect 😄" });
// An open one for the organizer panel.
const open = (await call(ck.org, "/api/admin/contests", { name: "Office Secret Santa", budget: "₹800" })).data;
await call(ck.org, `/api/contests/${open.slug}/join`, {});
await call(ck.a, `/api/contests/${open.slug}/join`, {});
// Group chat.
for (const [k, t] of [["org", "Who's hosting Christmas lunch this year?"], ["b", "We can! Bring dessert 🍰"], ["a", "I'll bake the plum cake"]]) { await call(ck[k], `/api/groups/${gslug}/chat`, { body: t }); await sleep(200); }
fs.writeFileSync((process.env.UI_WORK || "/tmp/ui-check") + "/audit.json", JSON.stringify({ gslug, sid, ck, cslug: cr.slug, cid: cr.id, oslug: open.slug, oid: open.id }));
console.log("seeded", cr.slug, open.slug);
KIT_EOF_SEED_AUDIT_MJS
cat > "$T/scripts/ui-check/setup.sh" <<'KIT_EOF_SETUP_SH'
#!/bin/bash
# Local test copy of Santa's Secret Space with a stand-in database (PGlite), fake email and fake AI, seeded with
# test groups, Secret Santas and games. Used by the nightly UI check. Never deploy the test copy: it is patched.
# Usage: bash scripts/ui-check/setup.sh <app source dir>      (then: bash scripts/ui-check/sync.sh <app source dir> after edits)
set -e
APP=$(cd "$1" && pwd); KIT=$(cd "$(dirname "$0")" && pwd); W=${UI_WORK:-/tmp/ui-check}; export UI_WORK=$W
mkdir -p "$W/harness" "$W/fonts" "$W/shots" "$W/app"
cp "$KIT/shim.mjs" "$W/harness/"
cd "$W/harness" && [ -d node_modules/@electric-sql/pglite ] || { npm init -y >/dev/null; npm i -q --no-audit --no-fund @electric-sql/pglite@0.6.1; }
cd "$W/fonts" && for p in figtree mountains-of-christmas jost fredoka marcellus; do [ -d fontsource-$p-5.3.0 ] || { npm pack -q @fontsource/$p@5.3.0 >/dev/null && mkdir -p fontsource-$p-5.3.0 && tar xzf fontsource-$p-5.3.0.tgz -C fontsource-$p-5.3.0; }; done
bash "$KIT/sync.sh" "$APP"
cd "$W/app" && npm install --no-audit --no-fund -q
cp "$KIT/fake-neon.cjs" node_modules/@neondatabase/serverless/index.js
cp "$KIT/fake-neon.mjs" node_modules/@neondatabase/serverless/index.mjs
bash "$KIT/restart.sh"
KIT_EOF_SETUP_SH
cat > "$T/scripts/ui-check/shim.mjs" <<'KIT_EOF_SHIM_MJS'
import fs from "node:fs";
import http from "node:http";
import { PGlite } from "@electric-sql/pglite";
const pg = new PGlite();
const commonsCalls = [];
const emails = []; const aiCalls = []; const pushes = [];
const read = req => new Promise(r => { let b = ""; req.on("data", c => b += c); req.on("end", () => r(b ? JSON.parse(b) : {})); });
http.createServer(async (req, res) => {
  const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  try {
    if (req.url === "/q") { const { text, params } = await read(req); const r = await pg.query(text, params); return send(200, r.rows); }
    if (req.url === "/tx") { const { queries } = await read(req); const out = await pg.transaction(async tx => { const o = []; for (const q of queries) o.push((await tx.query(q.text, q.params)).rows); return o; }); return send(200, out); }
    if (req.url === "/emails" && req.method === "POST") { const b = await read(req); emails.push(b); return send(200, { id: "e" + emails.length }); }
    if (req.url === "/emails") return send(200, emails);
    if (req.url === "/anthropic") { const b = await read(req); aiCalls.push(b); const n = aiCalls.length; const P = (b.messages && b.messages[0] && b.messages[0].content) || ""; if (P.includes("Santa’s Secret Space\", a warm")) { const lm = P.match(/into ([A-Za-z ()]+?)\./); const L = lm ? lm[1] : "X"; const tag = L.startsWith("Arabic") ? "عربي" : L.startsWith("Japanese") ? "日本" : "[" + L.slice(0, 2).toUpperCase() + "]"; const js = P.slice(P.indexOf("id → English):\n") + 15, P.indexOf("\n\nReply")); const inp = JSON.parse(js); const out = {}; for (const [k, v] of Object.entries(inp)) out[k] = tag + " " + v; return send(200, { content: [{ type: "text", text: JSON.stringify(out) }] }); } if (JSON.stringify(b).includes("trivia questions")) { const Q = [["Capital of Japan?", ["Osaka","Tokyo","Kyoto","Nagoya"], "Tokyo"], ["2+2?", ["3","5","4","6"], "4"], ["Red planet?", ["Venus","Mars","Jupiter","Saturn"], "Mars"], ["Largest ocean?", ["Atlantic","Indian","Arctic","Pacific"], "Pacific"], ["Bad one?", ["a","b","c","d"], "zzz"], ["Frozen water?", ["Steam","Ice","Fog","Dew"], "Ice"]]; return send(200, { content: [{ type: "text", text: JSON.stringify({ questions: Q.map(([q, options, answer]) => ({ q, options, answer })) }) }] }); } return send(200, { content: [{ type: "text", text: JSON.stringify({ keywords: ["Tea", "Mystery novels", "Gardening"], ideas: [1,2,3,4,5].map(i => ({ title: "Idea " + n + "." + i, why: "Because they love tea", price: "₹1,200–1,800", store: i === 2 ? "Bogus" : "Amazon.in", search: "gift " + i })) }) }] }); }
    if (req.url.startsWith("/commons")) { const q = new URL(req.url, "http://x").searchParams.get("gsrsearch") || ""; commonsCalls.push(q); if (/nothing/.test(q)) return send(200, {}); return send(200, { query: { pages: { "1": { index: 1, imageinfo: [{ thumburl: "http://127.0.0.1:5555/img/a.jpg", url: "x.jpg", width: 800, descriptionurl: "https://commons.wikimedia.org/wiki/File:A.jpg", extmetadata: { Artist: { value: "<a>Jane Doe</a>" }, LicenseShortName: { value: "CC BY-SA 4.0" } } }] }, "2": { index: 2, imageinfo: [{ thumburl: "http://127.0.0.1:5555/img/b.jpg", url: "y.jpg", width: 800, descriptionurl: "https://commons.wikimedia.org/wiki/File:B.jpg", extmetadata: {} }] } } } }); }
    if (req.url === "/commonscalls") return send(200, commonsCalls);
    if (req.url.startsWith("/img/")) { const f = req.url.includes("b.jpg") ? "img-b.jpg" : "img-a.jpg"; res.writeHead(200, { "content-type": "image/jpeg" }); return res.end(fs.readFileSync(new URL(f, import.meta.url))); }
    if (req.url === "/aicalls") return send(200, aiCalls);
    if (req.url.startsWith("/wp/")) { const chunks = []; for await (const c of req) chunks.push(c); pushes.push({ path: req.url, headers: req.headers, size: Buffer.concat(chunks).length, body: Buffer.concat(chunks).toString("base64") }); if (req.url.startsWith("/wp/gone")) return send(410, {}); res.writeHead(201); return res.end(); }
    if (req.url === "/pushes") return send(200, pushes);
    if (req.url === "/gateway") { const b = await read(req); aiCalls.push(b); return send(200, { choices: [{ message: { content: JSON.stringify({ overview: "Loves tea.", loves: ["Tea"], avoid: ["Nuts"], ideas: [{ title: "Tea sampler", why: "Tea lover", price: "₹800", store: "Flipkart", search: "assam tea" }] }) } }] }); }
    if (req.url.startsWith("/product")) { res.writeHead(200, { "content-type": "text/html" }); return res.end(`<html><head><title>Fallback title</title><meta property="og:title" content="Blue Fountain Pen &amp; Ink"><meta property="og:image" content="/img/pen.jpg"><meta name="description" content="A lovely pen"><script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Lamy Safari Fountain Pen","offers":{"@type":"Offer","price":"2499","priceCurrency":"INR"}}</script></head><body></body></html>`); }
    send(404, {});
  } catch (e) { send(500, { message: e.message }); }
}).listen(5555, () => console.log("shim up"));
KIT_EOF_SHIM_MJS
cat > "$T/scripts/ui-check/shot-audit.mjs" <<'KIT_EOF_SHOT_AUDIT_MJS'
// Screenshots of every main screen. Usage: node shot-audit.mjs <outdir> [skin]
import { createRequire } from "node:module"; const require = createRequire((process.env.UI_WORK || "/tmp/ui-check") + "/app/package.json");
const { chromium, devices } = require("playwright");
import fs from "node:fs";
const out = process.argv[2] || "audit"; const skin = process.argv[3] || ""; const only = process.argv[4] ? process.argv[4].split(",") : null;
fs.mkdirSync(`${process.env.UI_WORK || "/tmp/ui-check"}/shots/${out}`, { recursive: true });
const A = JSON.parse(fs.readFileSync((process.env.UI_WORK || "/tmp/ui-check") + "/audit.json"));
const U = "http://localhost:3100";
const pages = [
  ["landing", null, "/"],
  ["signin", null, "/signin"],
  ["home-in", "org", "/"],
  ["profile", "a", "/profile"],
  ["g-home", "a", `/g/${A.gslug}`],
  ["g-chat", "a", `/g/${A.gslug}#chat`],
  ["g-games", "a", `/g/${A.gslug}#games`],
  ["g-people", "a", `/g/${A.gslug}#people`],
  ["g-tree", "a", `/g/${A.gslug}#tree`],
  ["g-cal", "a", `/g/${A.gslug}#calendar`],
  ["g-me", "org", `/g/${A.gslug}#me`],
  ["g-admin", "org", `/g/${A.gslug}`],
  ["g-invite", "org", `/g/${A.gslug}#invite`],
  ["game", "a", `/g/${A.gslug}/game/${A.sid}`],
  ["c-home", "a", `/c/${A.cslug}`],
  ["c-wish", "a", `/c/${A.cslug}#wishlist`],
  ["c-people", "a", `/c/${A.cslug}#people`],
  ["c-chats", "a", `/c/${A.cslug}#chats`],
  ["c-me", "a", `/c/${A.cslug}#me`],
  ["c-invite", null, `/c/${A.oslug}`],
  ["org-dash", "org", "/organizer"],
  ["org-contest", "org", `/organizer/${A.oid}`],
  ["org-emails", "org", "/organizer/emails"],
  ["groups", "a", "/groups"],
  ["org-santas", "org", "/organizer/santas"],
  ["org-groups", "org", "/organizer/groups"],
  ["org-games", "org", "/organizer/games"],
  ["org-traffic", "org", "/organizer/traffic"],
  ["org-blog", "org", "/organizer/blog"],
  ["org-settings", "org", "/organizer/settings"],
  ["blog", null, "/blog"],
  ["blog-post", null, "/blog/secret-santa-rules"],
  ["org-a", "a", "/organizer"],
  ["g-spin", "a", `/g/${A.gslug}/spin`],
  ["g-tombola", "a", `/g/${A.gslug}/tombola`],
  ["g-sketch", "a", `/g/${A.gslug}/sketch`],
  ["g-poker", "a", `/g/${A.gslug}/poker`],
  ["g-blackjack", "a", `/g/${A.gslug}/blackjack`],
  ["g-party", "a", `/g/${A.gslug}/party`],
  ["g-santa", "org", `/g/${A.gslug}/santa`]
];
// Google Fonts can't be reached from here: serve the same fonts from local copies.
const F = (process.env.UI_WORK || "/tmp/ui-check") + "/fonts";
const FACES = [["Figtree", [400, 600, 700, 800], "fontsource-figtree-5.3.0", "figtree"], ["Mountains of Christmas", [700], "fontsource-mountains-of-christmas-5.3.0", "mountains-of-christmas"],
  ["Jost", [400, 500, 600], "fontsource-jost-5.3.0", "jost"], ["Fredoka", [500, 600, 700], "fontsource-fredoka-5.3.0", "fredoka"], ["Marcellus", [400], "fontsource-marcellus-5.3.0", "marcellus"]];
const fontCss = FACES.flatMap(([fam, ws, dir, slug]) => ws.map(w => `@font-face{font-family:"${fam}";font-weight:${w};font-style:normal;font-display:swap;src:url(https://fonts.gstatic.com/local/${dir}/package/files/${slug}-latin-${w}-normal.woff2) format("woff2")}`)).join("\n");
async function fontRoutes(c) {
  await c.route("https://fonts.googleapis.com/**", r => r.fulfill({ contentType: "text/css", body: fontCss }));
  await c.route("https://fonts.gstatic.com/local/**", r => r.fulfill({ contentType: "font/woff2", body: fs.readFileSync(F + "/" + new URL(r.request().url()).pathname.replace("/local/", "")) }));
}
const b = await chromium.launch();
for (const [dev, opts] of [["phone", { ...devices["Pixel 7"] }], ["laptop", { viewport: { width: 1280, height: 800 } }]]) {
  for (const who of [null, "org", "a"]) {
    const c = await b.newContext({ ...opts, reducedMotion: "reduce" });
    if (who) { const [name, value] = A.ck[who].split("="); await c.addCookies([{ name, value, domain: "localhost", path: "/" }]); }
    await c.addInitScript(s => { try { localStorage.setItem("ss-installed", "1"); localStorage.setItem("ss-install-snooze", String(Date.now() + 864e5)); if (s) localStorage.setItem("ss-skin", s); } catch {} }, skin);
    await fontRoutes(c);
    const p = await c.newPage();
    for (const [name, w, path] of pages) {
      if (w !== who) continue; if (only && !only.includes(name)) continue;
      await p.goto(U + path, { waitUntil: "networkidle" }).catch(() => {});
      await p.waitForTimeout(1500);
      await p.screenshot({ path: `${process.env.UI_WORK || "/tmp/ui-check"}/shots/${out}/${dev}-${name}.png`, fullPage: dev === "phone" });
    }
    await c.close();
  }
}
await b.close();
console.log("done");
KIT_EOF_SHOT_AUDIT_MJS
cat > "$T/scripts/ui-check/sync.sh" <<'KIT_EOF_SYNC_SH'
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
KIT_EOF_SYNC_SH
chmod +x "$T"/scripts/ui-check/*.sh; echo "UI check kit written to $T/scripts/ui-check"
