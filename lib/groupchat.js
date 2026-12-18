import { sql, firstName } from "./db";
import { sendEmail } from "./email";
import { tmail } from "./templates";

// Group chat: one shared conversation for everyone in a group. Kept in its own new tables;
// Secret Santa chats are separate and never touched.
let ready;
export function ensureGroupChatTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS group_messages (
      id bigserial PRIMARY KEY,
      group_id uuid NOT NULL,
      user_id uuid,
      body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      deleted_at timestamptz,
      deleted_by uuid
    )`;
    await sql`CREATE INDEX IF NOT EXISTS group_messages_group ON group_messages (group_id, id)`;
    await sql`CREATE TABLE IF NOT EXISTS group_chat_reads (
      group_id uuid NOT NULL,
      user_id uuid NOT NULL,
      last_read_id bigint NOT NULL DEFAULT 0,
      at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (group_id, user_id)
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export async function unreadCount(groupId, userId) {
  const r = (await sql`SELECT count(*)::int AS n FROM group_messages m
    WHERE m.group_id = ${groupId} AND m.deleted_at IS NULL AND (m.user_id IS NULL OR m.user_id <> ${userId})
      AND m.id > COALESCE((SELECT last_read_id FROM group_chat_reads WHERE group_id = ${groupId} AND user_id = ${userId}), 0)
      AND m.created_at > COALESCE((SELECT joined_at FROM group_members WHERE group_id = ${groupId} AND user_id = ${userId}), now() - interval '30 days') - interval '7 days'`)[0];
  return r.n;
}

export async function markChatRead(groupId, userId, id) {
  await sql`INSERT INTO group_chat_reads (group_id, user_id, last_read_id, at) VALUES (${groupId}, ${userId}, ${id}, now())
    ON CONFLICT (group_id, user_id) DO UPDATE SET last_read_id = GREATEST(group_chat_reads.last_read_id, EXCLUDED.last_read_id), at = now()`;
}

// Tell the other members, at most every 30 minutes per person per group, if they have updates turned on.
async function allowed(key, minutes) {
  const rows = await sql`INSERT INTO notify_log (key, at) VALUES (${key}, now())
    ON CONFLICT (key) DO UPDATE SET at = now() WHERE notify_log.at < now() - make_interval(mins => ${minutes})
    RETURNING key`;
  return rows.length > 0;
}
export async function notifyGroupChat({ g, from, text, origin }) {
  const people = await sql`SELECT u.id, u.email FROM group_members m JOIN users u ON u.id = m.user_id
    WHERE m.group_id = ${g.id} AND m.left_at IS NULL AND u.id <> ${from.id} AND u.notify = true`;
  const who = firstName(from.name) || "Someone";
  const preview = text.replace(/\s+/g, " ").slice(0, 90) + (text.length > 90 ? "…" : "");
  for (const p of people) {
    // Skip anyone who has the chat open right now (read in the last 2 minutes).
    const live = (await sql`SELECT 1 FROM group_chat_reads WHERE group_id = ${g.id} AND user_id = ${p.id} AND at > now() - interval '2 minutes'`).length;
    if (live || !(await allowed(`gchat:${g.id}:${p.id}`, 30))) continue;
    const mail = await tmail("group_chat", { who, group: g.name, preview }, `${origin}/g/${g.slug}#chat`);
    if (!mail) return; // turned off by the super organizer
    try { await sendEmail({ to: p.email, ...mail }); } catch (e) { console.error("group chat notify", e); }
  }
}
