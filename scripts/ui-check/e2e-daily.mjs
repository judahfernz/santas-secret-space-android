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
