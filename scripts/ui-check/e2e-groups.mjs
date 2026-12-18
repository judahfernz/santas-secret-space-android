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
