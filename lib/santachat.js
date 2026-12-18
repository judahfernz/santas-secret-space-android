import { sql, firstName } from "./db";
import { sendEmail } from "./email";
import { tmail } from "./templates";

// "Everyone" chat inside a Secret Santa: one shared conversation for all the people in it, with names shown.
// It sits next to the two private chats (your person, your Santa), which stay anonymous and are never touched.
// Kept in its own new tables.
let ready;
export function ensureSantaChatTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS contest_group_messages (
      id bigserial PRIMARY KEY,
      contest_id uuid NOT NULL,
      user_id uuid,
      body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      deleted_at timestamptz,
      deleted_by uuid
    )`;
    await sql`CREATE INDEX IF NOT EXISTS contest_group_messages_contest ON contest_group_messages (contest_id, id)`;
    await sql`CREATE TABLE IF NOT EXISTS contest_group_reads (
      contest_id uuid NOT NULL,
      user_id uuid NOT NULL,
      last_read_id bigint NOT NULL DEFAULT 0,
      at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (contest_id, user_id)
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// Who's in the conversation: everyone who joined and didn't opt out; after the draw, everyone in the draw.
export async function santaChatMember(c, userId) {
  const e = (await sql`SELECT opt_out, in_draw FROM entries WHERE contest_id = ${c.id} AND user_id = ${userId}`)[0];
  if (!e || e.opt_out) return null;
  if (c.status !== "open" && !e.in_draw) return null;
  return e;
}

export async function santaChatUnread(contestId, userId) {
  await ensureSantaChatTables();
  const r = (await sql`SELECT count(*)::int AS n FROM contest_group_messages m
    WHERE m.contest_id = ${contestId} AND m.deleted_at IS NULL AND (m.user_id IS NULL OR m.user_id <> ${userId})
      AND m.id > COALESCE((SELECT last_read_id FROM contest_group_reads WHERE contest_id = ${contestId} AND user_id = ${userId}), 0)`)[0];
  return r.n;
}

export async function markSantaChatRead(contestId, userId, id) {
  await sql`INSERT INTO contest_group_reads (contest_id, user_id, last_read_id, at) VALUES (${contestId}, ${userId}, ${id}, now())
    ON CONFLICT (contest_id, user_id) DO UPDATE SET last_read_id = GREATEST(contest_group_reads.last_read_id, EXCLUDED.last_read_id), at = now()`;
}

async function allowed(key, minutes) {
  const rows = await sql`INSERT INTO notify_log (key, at) VALUES (${key}, now())
    ON CONFLICT (key) DO UPDATE SET at = now() WHERE notify_log.at < now() - make_interval(mins => ${minutes})
    RETURNING key`;
  return rows.length > 0;
}

// Tell the others, at most every 30 minutes per person per Secret Santa, if they have updates turned on.
// Uses the "Group chat: new messages" email and notification, with the Secret Santa's name in place of a group's.
export async function notifySantaChat({ c, from, text, origin }) {
  const people = await sql`SELECT u.id, u.email FROM entries e JOIN users u ON u.id = e.user_id
    WHERE e.contest_id = ${c.id} AND e.opt_out = false AND (${c.status} = 'open' OR e.in_draw = true)
      AND u.id <> ${from.id} AND u.notify = true`;
  const who = firstName(from.name) || "Someone";
  const preview = text.replace(/\s+/g, " ").slice(0, 90) + (text.length > 90 ? "…" : "");
  for (const p of people) {
    // Skip anyone who has the chat open right now (read in the last 2 minutes).
    const live = (await sql`SELECT 1 FROM contest_group_reads WHERE contest_id = ${c.id} AND user_id = ${p.id} AND at > now() - interval '2 minutes'`).length;
    if (live || !(await allowed(`cchat:${c.id}:${p.id}`, 30))) continue;
    const mail = await tmail("group_chat", { who, group: c.name, preview }, `${origin}/c/${c.slug}#chat-everyone`);
    if (!mail) return; // turned off by the super organizer
    try { await sendEmail({ to: p.email, ...mail }); } catch (e) { console.error("santa chat notify", e); }
  }
}
