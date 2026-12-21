import { after } from "next/server";
import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureGroupChatTables, unreadCount, markChatRead, notifyGroupChat } from "@/lib/groupchat";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";
import { ensureMedia, mediaRow } from "@/lib/media";

export const dynamic = "force-dynamic";

// Group chat: everyone in the group, one shared conversation. Members only.
async function gate(email, slug) {
  await ensureGroupTables(); await ensureGroupChatTables(); await ensureMedia();
  // 21 Dec 2026: video messages in the group chat point at a file in media (lib/media.js).
  await sql`ALTER TABLE group_messages ADD COLUMN IF NOT EXISTS media_id uuid`;
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  const mine = await memberRow(g.id, me.id);
  if (!mine) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me, mine };
}

export const GET = route(async (request, { email, params }) => {
  const t = await gate(email, params.slug);
  if (t.err) return t.err;
  const q = new URL(request.url).searchParams;
  if (q.get("count")) return json({ unread: await unreadCount(t.g.id, t.me.id) });
  const rows = (await sql`SELECT m.id, m.user_id, m.body, m.created_at, m.deleted_at, m.media_id, md.secs AS msecs, md.removed_at AS mgone, u.name FROM group_messages m LEFT JOIN users u ON u.id = m.user_id
    LEFT JOIN media md ON md.id = m.media_id
    WHERE m.group_id = ${t.g.id} ORDER BY m.id DESC LIMIT 200`).reverse();
  if (rows.length) await markChatRead(t.g.id, t.me.id, rows[rows.length - 1].id);
  else await markChatRead(t.g.id, t.me.id, 0);
  const admin = t.mine.role === "admin";
  return json({
    messages: rows.map(m => ({
      id: String(m.id), userId: m.user_id, name: m.name || "Someone", at: m.created_at, mine: String(m.user_id) === String(t.me.id),
      body: m.deleted_at ? "" : m.body, deleted: !!m.deleted_at, canDelete: admin,
      video: m.media_id && !m.deleted_at && !m.mgone ? { id: String(m.media_id), secs: Math.round(Number(m.msecs) || 0) } : null
    }))
  });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const b = await body(request);
  let text = clip(b.body, 1000);
  const t = await gate(email, params.slug);
  if (t.err) return t.err;
  let mediaId = null;
  if (b.media) {
    const m = await mediaRow(String(b.media));
    if (!m || m.removed_at || String(m.owner_id) !== String(t.me.id) || String(m.group_id) !== String(t.g.id)) return fail("That video isn’t available.");
    mediaId = m.id; if (!text) text = "🎥 Video message";
  }
  if (!text) return fail("Write a message first.");
  const recent = (await sql`SELECT count(*)::int AS n FROM group_messages WHERE group_id = ${t.g.id} AND user_id = ${t.me.id} AND created_at > now() - interval '1 minute'`)[0].n;
  if (recent >= 10) return fail("Slow down a little! Try again in a minute.", 429);
  const row = (await sql`INSERT INTO group_messages (group_id, user_id, body, media_id) VALUES (${t.g.id}, ${t.me.id}, ${text}, ${mediaId}) RETURNING id`)[0];
  await markChatRead(t.g.id, t.me.id, row.id);
  const origin = baseUrl(request);
  after(() => notifyGroupChat({ g: t.g, from: t.me, text, origin }));
  return json({ ok: true, id: String(row.id) });
}, { auth: true });

// Remove a message: your own, or any message if you're an admin. Kept on record, shown as "Message removed".
export const DELETE = route(async (request, { email, params }) => {
  const t = await gate(email, params.slug);
  if (t.err) return t.err;
  const id = String(new URL(request.url).searchParams.get("id") || "");
  if (!/^\d+$/.test(id)) return fail("That message doesn’t exist.", 404);
  const m = (await sql`SELECT user_id FROM group_messages WHERE id = ${id} AND group_id = ${t.g.id}`)[0];
  if (!m) return fail("That message doesn’t exist.", 404);
  if (String(m.user_id) !== String(t.me.id) && t.mine.role !== "admin") return fail("Only the writer or a group admin can remove a message.", 403);
  await sql`UPDATE group_messages SET deleted_at = now(), deleted_by = ${t.me.id} WHERE id = ${id} AND deleted_at IS NULL`;
  await log(t.g.id, t.me.id, "chatRemove", { id });
  return json({ ok: true });
}, { auth: true });
