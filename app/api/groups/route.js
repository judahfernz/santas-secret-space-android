import { sql, ensureUser, manageableContest } from "@/lib/db";
import { ensureGroupTables, createGroup, myGroups, addMember, log, parseBirthday, birthdayDate } from "@/lib/groups";
import { route, json, fail, body, clip } from "@/lib/util";
import { step } from "@/lib/journeys";

export const dynamic = "force-dynamic";

// My groups, and my birthday (shared by all my groups).
export const GET = route(async (request, { email }) => {
  await ensureGroupTables();
  const me = await ensureUser(email);
  const b = (await sql`SELECT month, day, year FROM user_birthdays WHERE user_id = ${me.id}`)[0] || null;
  return json({ groups: await myGroups(me.id), birthday: b ? { ...b, date: birthdayDate(b) } : null, name: me.name });
}, { auth: true });

export const POST = route(async (request, { email, isSuper }) => {
  await ensureGroupTables();
  const b = await body(request);
  const me = await ensureUser(email);

  if (b.action === "birthday") {
    if (b.clear) { await sql`DELETE FROM user_birthdays WHERE user_id = ${me.id}`; return json({ ok: true }); }
    const p = parseBirthday(b.date);
    if (!p) return fail("Pick your birthday from the calendar.");
    await sql`INSERT INTO user_birthdays (user_id, month, day, year) VALUES (${me.id}, ${p.month}, ${p.day}, ${p.year})
              ON CONFLICT (user_id) DO UPDATE SET month = EXCLUDED.month, day = EXCLUDED.day, year = EXCLUDED.year, updated_at = now()`;
    return json({ ok: true });
  }

  // Create a group. Optionally start it from a Secret Santa I run: its people become members and it becomes the group's first event.
  const name = clip(b.name, 60);
  if (!name) return fail("Give your group a name, like “The D’Souza Family”.");
  if (!me.name && b.myName) await sql`UPDATE users SET name = ${clip(b.myName, 60)} WHERE id = ${me.id} AND name = ''`;
  const owned = (await sql`SELECT count(*)::int AS n FROM groups WHERE created_by = ${me.id} AND deleted_at IS NULL`)[0].n;
  if (owned >= 10) return fail("You’ve made 10 groups already.");
  let from = null;
  if (b.fromContestId) {
    from = await manageableContest(b.fromContestId, email, isSuper);
    if (!from) return fail("You can only start from a Secret Santa you organize.");
  }
  const g = await createGroup(name, me, b.kind); step(me.id, "group_created");
  if (from) {
    await sql`INSERT INTO group_events (group_id, contest_id, added_by) VALUES (${g.id}, ${from.id}, ${me.id}) ON CONFLICT DO NOTHING`;
    const people = await sql`SELECT user_id FROM entries WHERE contest_id = ${from.id} AND opt_out = false`;
    for (const p of people) if (p.user_id !== me.id) await addMember(g.id, p.user_id, { via: "imported", addedBy: me.id });
    await log(g.id, me.id, "imported", { contest: from.id, people: people.length });
  }
  return json({ slug: g.slug });
}, { auth: true });
