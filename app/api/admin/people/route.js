// Organizer panel → People (22 Dec 2026, super organizer only): find a person by name or email and see every account
// that matches, their groups and Secret Santas, their wishlist, anything removed from it (with a button to put it
// back), and their recent activity. Built to answer "where did her wishlist go?". Matches are never read here.
import { sql } from "@/lib/db";
import { ensureGroupTables } from "@/lib/groups";
import { ensureJourneys } from "@/lib/journeys";
import { ensureArchive, restoreWish } from "@/lib/wisharchive";
import { route, json, fail, body } from "@/lib/util";

export const dynamic = "force-dynamic";

export const GET = route(async (request) => {
  await ensureGroupTables(); await ensureArchive(); await ensureJourneys();
  const q = String(new URL(request.url).searchParams.get("q") || "").trim().slice(0, 60);
  if (q.length < 2) return fail("Type at least 2 letters of a name or email.");
  const like = `%${q.replace(/[%_\\]/g, m => "\\" + m)}%`;
  const users = await sql`SELECT id, name, email, created_at FROM users WHERE name ILIKE ${like} OR email ILIKE ${like} ORDER BY created_at LIMIT 12`;
  const out = [];
  for (const u of users) {
    const [groups, contests, wishes, removed, steps, seen] = await Promise.all([
      sql`SELECT g.name, m.role, m.joined_at, m.left_at FROM group_members m JOIN groups g ON g.id = m.group_id WHERE m.user_id = ${u.id} ORDER BY m.joined_at`,
      sql`SELECT c.name, c.status, e.created_at FROM entries e JOIN contests c ON c.id = e.contest_id WHERE e.user_id = ${u.id} AND c.deleted_at IS NULL ORDER BY e.created_at`,
      sql`SELECT id, title, price, created_at FROM wishlist WHERE user_id = ${u.id} ORDER BY created_at`,
      sql`SELECT r.id, r.title, r.price, r.created_at, r.removed_at, r.restored_at, (r.removed_by = r.user_id) AS by_self, b.name AS by_name
          FROM wishlist_removed r LEFT JOIN users b ON b.id = r.removed_by WHERE r.user_id = ${u.id} ORDER BY r.removed_at DESC`,
      sql`SELECT name, count(*)::int AS n, min(at) AS first, max(at) AS last FROM app_events WHERE user_id = ${u.id} AND kind = 'step' GROUP BY name ORDER BY max(at) DESC`,
      sql`SELECT min(at) AS first, max(at) AS last, count(DISTINCT session)::int AS visits FROM app_events WHERE user_id = ${u.id} AND kind <> 'step'`,
    ]);
    out.push({ id: String(u.id), name: u.name, email: u.email, created: u.created_at, groups, contests, wishes, removed, steps, seen: seen[0] });
  }
  return json({ people: out });
}, { superOnly: true });

export const POST = route(async (request) => {
  const b = await body(request);
  if (b.action !== "restore") return fail("Unknown action.");
  const r = await restoreWish(b.id);
  return r.error ? fail(r.error) : json(r);
}, { superOnly: true });
