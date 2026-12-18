import { after } from "next/server";
import { sql, contestBySlug, ensureUser, canManageContest } from "@/lib/db";
import { ensureSantaChatTables, santaChatMember, santaChatUnread, markSantaChatRead, notifySantaChat } from "@/lib/santachat";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";

export const dynamic = "force-dynamic";

// "Everyone" chat in a Secret Santa: all its people in one conversation, names shown.
// The private chats with your person and your Santa are separate and stay anonymous.
async function gate(email, slug) {
  await ensureSantaChatTables();
  const c = await contestBySlug(slug);
  if (!c) return { err: fail("We couldn’t find that Secret Santa.", 404) };
  const me = await ensureUser(email);
  if (!(await santaChatMember(c, me.id))) return { err: fail("Only people in this Secret Santa can see its chat.", 403) };
  return { c, me };
}

export const GET = route(async (request, { email, params, isSuper }) => {
  const t = await gate(email, params.slug);
  if (t.err) return t.err;
  const q = new URL(request.url).searchParams;
  if (q.get("count")) return json({ unread: await santaChatUnread(t.c.id, t.me.id) });
  const rows = (await sql`SELECT m.id, m.user_id, m.body, m.created_at, m.deleted_at, u.name FROM contest_group_messages m LEFT JOIN users u ON u.id = m.user_id
    WHERE m.contest_id = ${t.c.id} ORDER BY m.id DESC LIMIT 200`).reverse();
  await markSantaChatRead(t.c.id, t.me.id, rows.length ? rows[rows.length - 1].id : 0);
  const manage = await canManageContest(t.c, email, isSuper).catch(() => false);
  return json({
    messages: rows.map(m => ({
      id: String(m.id), userId: m.user_id, name: m.name || "Someone", at: m.created_at, mine: String(m.user_id) === String(t.me.id),
      body: m.deleted_at ? "" : m.body, deleted: !!m.deleted_at, canDelete: !!manage
    }))
  });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const b = await body(request);
  const text = clip(b.body, 1000);
  if (!text) return fail("Write a message first.");
  const t = await gate(email, params.slug);
  if (t.err) return t.err;
  const recent = (await sql`SELECT count(*)::int AS n FROM contest_group_messages WHERE contest_id = ${t.c.id} AND user_id = ${t.me.id} AND created_at > now() - interval '1 minute'`)[0].n;
  if (recent >= 10) return fail("Slow down a little! Try again in a minute.", 429);
  const row = (await sql`INSERT INTO contest_group_messages (contest_id, user_id, body) VALUES (${t.c.id}, ${t.me.id}, ${text}) RETURNING id`)[0];
  await markSantaChatRead(t.c.id, t.me.id, row.id);
  const origin = baseUrl(request);
  after(() => notifySantaChat({ c: t.c, from: t.me, text, origin }));
  return json({ ok: true, id: String(row.id) });
}, { auth: true });

// Remove a message: your own, or any message if you organize this Secret Santa. Kept on record, shown as "Message removed".
export const DELETE = route(async (request, { email, params, isSuper }) => {
  const t = await gate(email, params.slug);
  if (t.err) return t.err;
  const id = String(new URL(request.url).searchParams.get("id") || "");
  if (!/^\d+$/.test(id)) return fail("That message doesn’t exist.", 404);
  const m = (await sql`SELECT user_id FROM contest_group_messages WHERE id = ${id} AND contest_id = ${t.c.id}`)[0];
  if (!m) return fail("That message doesn’t exist.", 404);
  if (String(m.user_id) !== String(t.me.id) && !(await canManageContest(t.c, email, isSuper).catch(() => false))) return fail("Only the writer or an organizer can remove a message.", 403);
  await sql`UPDATE contest_group_messages SET deleted_at = now(), deleted_by = ${t.me.id} WHERE id = ${id} AND deleted_at IS NULL`;
  return json({ ok: true });
}, { auth: true });
