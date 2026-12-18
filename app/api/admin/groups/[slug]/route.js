import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug } from "@/lib/groups";
import { route, json, fail } from "@/lib/util";

export const dynamic = "force-dynamic";

// Organizer panel → one group (9 Dec 2026). For its members and the super organizer.
// People, the group's Secret Santas and its games. Never chats, wishlists, family tree or matches.
// Emails are only shown to the super organizer.
export const GET = route(async (request, { params, email, isSuper }) => {
  await ensureGroupTables();
  const g = await groupBySlug(params.slug);
  if (!g) return fail("We couldn’t find that group.", 404);
  const me = await ensureUser(email);
  const mine = (await sql`SELECT role FROM group_members WHERE group_id = ${g.id} AND user_id = ${me.id} AND left_at IS NULL`)[0];
  if (!mine && !isSuper) return fail("Only the group’s members can open it.", 403);
  const members = await sql`SELECT u.name, u.email, m.role, m.joined_at, m.until FROM group_members m JOIN users u ON u.id = m.user_id
    WHERE m.group_id = ${g.id} AND m.left_at IS NULL ORDER BY (m.role = 'admin') DESC, m.joined_at`;
  const relatives = (await sql`SELECT count(*)::int AS n FROM group_people WHERE group_id = ${g.id} AND removed_at IS NULL AND same_as IS NULL`.catch(() => sql`SELECT count(*)::int AS n FROM group_people WHERE group_id = ${g.id} AND removed_at IS NULL`))[0].n;
  const events = await sql`SELECT c.id, c.slug, c.name, c.status, c.close_at, c.locked_at, c.ended_at, c.exchange_date, ow.email AS owner_email, ow.name AS owner_name,
      (SELECT count(*)::int FROM entries e WHERE e.contest_id = c.id AND e.opt_out = false) AS people,
      EXISTS (SELECT 1 FROM entries e WHERE e.contest_id = c.id AND e.user_id = ${me.id} AND e.opt_out = false) AS joined,
      (c.owner_id = ${me.id} OR EXISTS (SELECT 1 FROM contest_organizers co WHERE co.contest_id = c.id AND co.user_id = ${me.id})) AS organizes
    FROM group_events ge JOIN contests c ON c.id = ge.contest_id LEFT JOIN users ow ON ow.id = c.owner_id
    WHERE ge.group_id = ${g.id} AND ge.removed_at IS NULL AND c.deleted_at IS NULL ORDER BY c.created_at DESC`;
  let games = [];
  try {
    games = await sql`SELECT id, name, kind, start_date, rounds, cancelled_at FROM game_series WHERE group_id = ${g.id} ORDER BY created_at DESC LIMIT 50`;
  } catch {}
  const hide = e => (isSuper ? e : "");
  return json({
    group: { id: g.id, slug: g.slug, name: g.name, kind: g.kind, created_at: g.created_at, role: mine ? mine.role : null, member: !!mine },
    members: members.map(m => ({ name: m.name || "", email: hide(m.email), role: m.role, joined_at: m.joined_at, until: m.until || null })),
    relatives,
    events: events.map(e => ({ id: e.id, slug: e.slug, name: e.name, status: e.ended_at ? "ended" : e.status, close_at: e.close_at, exchange_date: e.exchange_date,
      people: e.people, joined: e.joined, canManage: !!(e.organizes || isSuper), owner: e.owner_name || (isSuper ? e.owner_email : "") })),
    games: games.map(x => ({ id: x.id, name: x.name, kind: x.kind, start_date: x.start_date, rounds: x.rounds, cancelled: !!x.cancelled_at }))
  });
}, { auth: true });
