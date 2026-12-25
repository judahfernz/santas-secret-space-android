import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow } from "@/lib/groups";
import { anniversariesFor, coupleDate, withDays } from "@/lib/anniversary";
import { route, json, fail } from "@/lib/util";
import { openDateSuggestions, openChipIns } from "@/lib/suggest";
import { daysUntil } from "@/lib/groups";

export const dynamic = "force-dynamic";

// Extra things for the group dashboard: couples' anniversaries (from "married to" links in the tree).
// Members only, like the group page itself.
export const GET = route(async (request, { email, params }) => {
  await ensureGroupTables();
  const g = await groupBySlug(params.slug);
  if (!g) return fail("This group doesn’t exist.", 404);
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return fail("This group is invite-only. Ask a member to invite you.", 403);
  const members = new Set((await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL`).map(r => String(r.user_id)));
  const pairs = (await sql`SELECT a, b FROM group_relations WHERE group_id = ${g.id} AND kind = 'spouse'`)
    .map(r => [r.a, r.b]).filter(([a, b]) => a.startsWith("u:") && b.startsWith("u:") && members.has(a.slice(2)) && members.has(b.slice(2)));
  const ann = await anniversariesFor([...new Set(pairs.flat().map(k => k.slice(2)))]);
  // 25 Dec 2026: an anniversary someone suggested shows (marked "suggested") until the couple answers.
  const sug = await openDateSuggestions(g.id).catch(() => ({ anniversaries: {} }));
  const couples = pairs.map(([a, b]) => {
    const d = coupleDate(ann[a.slice(2)], ann[b.slice(2)]);
    const s = !d && sug.anniversaries[[a, b].sort().join("|")];
    return { a, b, anniversary: d ? withDays(d) : s ? { month: s.month, day: s.day, ...daysUntil(s.month, s.day), suggested: s.by, sid: s.id } : null };
  });
  const mine = couples.filter(c => c.a === `u:${me.id}` || c.b === `u:${me.id}`);
  const chipins = await openChipIns(g, me).catch(() => []);
  return json({ chipins, couples, married: mine.length > 0, myAnniversaryMissing: mine.length > 0 && mine.every(c => !c.anniversary || c.anniversary.suggested) });
}, { auth: true });
