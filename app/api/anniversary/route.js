import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables, parseBirthday } from "@/lib/groups";
import { ensureAnniversaryTables, anniversariesFor, spousesOf, coupleDate, dateOf } from "@/lib/anniversary";
import { route, json, fail, body } from "@/lib/util";

export const dynamic = "force-dynamic";

// My wedding anniversary, and who it's shared with (the person I'm married to in a family tree).
export const GET = route(async (request, { email }) => {
  await ensureGroupTables(); await ensureAnniversaryTables();
  const me = await ensureUser(email);
  const spouses = await spousesOf(me.id);
  const all = await anniversariesFor([me.id, ...spouses.map(s => s.id)]);
  const mine = all[String(me.id)] || null;
  const shared = spouses.map(s => ({ name: s.name, date: all[String(s.id)] || null }));
  const best = coupleDate(mine, ...shared.map(s => s.date).filter(Boolean).slice(0, 1));
  return json({
    mine: mine ? { date: dateOf(mine), month: mine.month, day: mine.day } : null,
    couple: best ? { month: best.month, day: best.day, fromSpouse: best !== mine } : null,
    spouses: shared.map(s => s.name).filter(Boolean)
  });
}, { auth: true });

export const POST = route(async (request, { email }) => {
  await ensureAnniversaryTables();
  const me = await ensureUser(email);
  const b = await body(request);
  if (b.clear) {
    await sql`DELETE FROM user_anniversaries WHERE user_id = ${me.id}`;
    await sql`INSERT INTO anniversary_log (user_id, action) VALUES (${me.id}, 'cleared')`;
    return json({ ok: true });
  }
  const p = parseBirthday(b.date);
  if (!p) return fail("Pick your anniversary from the calendar.");
  await sql`INSERT INTO user_anniversaries (user_id, month, day, year) VALUES (${me.id}, ${p.month}, ${p.day}, ${p.year})
            ON CONFLICT (user_id) DO UPDATE SET month = EXCLUDED.month, day = EXCLUDED.day, year = EXCLUDED.year, updated_at = now()`;
  await sql`INSERT INTO anniversary_log (user_id, action, month, day, year) VALUES (${me.id}, 'saved', ${p.month}, ${p.day}, ${p.year})`;
  return json({ ok: true });
}, { auth: true });
