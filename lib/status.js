// Status (21 Dec 2026, Judah): a short video (up to 15 s) or a photo that everyone in the group can watch for 24 hours,
// like a story. Shown as rings on people's pictures (group Home, People, their profile). Kept on record after 24 hours
// (just no longer shown); a removal only marks it.
import { sql } from "./db";
import { ensureMedia, mediaRow } from "./media";

let ready;
export function ensureStatus() {
  if (!ready) ready = (async () => {
    await ensureMedia();
    await sql`CREATE TABLE IF NOT EXISTS status_posts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL,
      user_id uuid NOT NULL,
      media_id uuid NOT NULL,
      caption text,
      at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
      removed_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS status_posts_group ON status_posts (group_id, expires_at)`;
    await sql`CREATE TABLE IF NOT EXISTS status_views (
      status_id uuid NOT NULL,
      user_id uuid NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (status_id, user_id)
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export async function postStatus(g, me, mediaId, caption) {
  await ensureStatus();
  const m = await mediaRow(mediaId);
  if (!m || m.removed_at || String(m.owner_id) !== String(me.id) || String(m.group_id) !== String(g.id)) return { error: "That video isn’t available." };
  const n = (await sql`SELECT count(*)::int AS n FROM status_posts WHERE user_id = ${me.id} AND group_id = ${g.id} AND removed_at IS NULL AND expires_at > now()`)[0].n;
  if (n >= 10) return { error: "You already have 10 in your status today. Remove one first." };
  const r = (await sql`INSERT INTO status_posts (group_id, user_id, media_id, caption) VALUES (${g.id}, ${me.id}, ${m.id}, ${String(caption || "").slice(0, 120) || null}) RETURNING id`)[0];
  return { ok: true, id: String(r.id) };
}

// Everyone's live status in the group, oldest first per person; people with something you haven't seen come first.
export async function statusList(g, me) {
  await ensureStatus();
  const rows = await sql`SELECT s.id, s.user_id, s.caption, s.at, m.id AS media_id, m.mime, m.secs, u.name, u.email,
      EXISTS (SELECT 1 FROM status_views v WHERE v.status_id = s.id AND v.user_id = ${me.id}) AS seen,
      (SELECT count(*)::int FROM status_views v WHERE v.status_id = s.id AND v.user_id <> s.user_id) AS views
    FROM status_posts s JOIN media m ON m.id = s.media_id JOIN users u ON u.id = s.user_id
    JOIN group_members gm ON gm.group_id = s.group_id AND gm.user_id = s.user_id AND gm.left_at IS NULL
    WHERE s.group_id = ${g.id} AND s.removed_at IS NULL AND m.removed_at IS NULL AND s.expires_at > now() ORDER BY s.at`;
  const by = new Map();
  for (const r of rows) {
    const id = String(r.user_id), mine = id === String(me.id);
    if (!by.has(id)) by.set(id, { userId: id, name: (r.name || String(r.email).split("@")[0]).split(" ")[0], mine, items: [] });
    by.get(id).items.push({ id: String(r.id), media: String(r.media_id), kind: String(r.mime).startsWith("video/") ? "video" : "photo", secs: Math.round(Number(r.secs) || 0),
      caption: r.caption || "", at: r.at, seen: mine || !!r.seen, views: mine ? r.views : undefined });
  }
  const people = [...by.values()].map(p => ({ ...p, allSeen: p.items.every(i => i.seen) }));
  people.sort((a, b) => (b.mine - a.mine) || (a.allSeen - b.allSeen) || (new Date(b.items[b.items.length - 1].at) - new Date(a.items[a.items.length - 1].at)));
  return people;
}

const UUID = /^[0-9a-f-]{36}$/i;
export async function markSeen(g, me, id) {
  await ensureStatus();
  if (!UUID.test(id)) return { error: "That’s gone." };
  await sql`INSERT INTO status_views (status_id, user_id) SELECT id, ${me.id} FROM status_posts WHERE id = ${id} AND group_id = ${g.id} ON CONFLICT DO NOTHING`;
  return { ok: true };
}
export async function viewers(g, me, id) {
  await ensureStatus();
  if (!UUID.test(id)) return { error: "That’s gone." };
  const s = (await sql`SELECT user_id FROM status_posts WHERE id = ${id} AND group_id = ${g.id}`)[0];
  if (!s || String(s.user_id) !== String(me.id)) return { error: "Only the person who posted it can see who watched." };
  const rows = await sql`SELECT u.name, u.email, v.at FROM status_views v JOIN users u ON u.id = v.user_id WHERE v.status_id = ${id} AND v.user_id <> ${me.id} ORDER BY v.at DESC`;
  return { viewers: rows.map(r => ({ name: r.name || String(r.email).split("@")[0], at: r.at })) };
}
export async function removeStatus(g, me, id, admin) {
  await ensureStatus();
  if (!UUID.test(id)) return { error: "That’s already gone." };
  const s = (await sql`SELECT user_id FROM status_posts WHERE id = ${id} AND group_id = ${g.id}`)[0];
  if (!s) return { error: "That’s already gone." };
  if (String(s.user_id) !== String(me.id) && !admin) return { error: "You can only remove your own." };
  await sql`UPDATE status_posts SET removed_at = now() WHERE id = ${id} AND removed_at IS NULL`;
  return { ok: true };
}
