import { sql } from "./db";

// The in-app inbox (8 Dec 2026): the bell in the top bar. Every notification the site sends to someone is also kept
// here (emails that have a phone notification, phone notifications on their own, and reminders that are in-app only),
// so nothing is missed by people who don't read email or haven't turned on phone notifications.
// In-app first: for the chatty emails (chat messages, wishlist and gift updates, group chat), the email is skipped when
// the person has had the app open in the last 24 hours; they get the bell (and the phone notification) instead.
// New tables only; rows are never deleted (marked read, or removed_at if ever hidden).

export const CHATTY = new Set(["wish_changed", "chat_to_giftee", "chat_to_santa", "gift_picked", "gift_bought", "group_chat"]);
export const INBOX_ICONS = { gift: "\u{1F381}", star: "\u{2B50}", chat: "\u{1F4AC}", bell: "\u{1F514}", tree: "\u{1F384}", cake: "\u{1F382}", santa: "\u{1F385}", app: "\u{1F514}", clock: "\u{23F0}", game: "\u{1F3B2}", spin: "\u{1F3B0}", draw: "\u{270F}\u{FE0F}" };

let ready;
export function ensureInboxTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS inbox (
      id bigserial PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind text NOT NULL,
      title text NOT NULL,
      body text NOT NULL DEFAULT '',
      icon text NOT NULL DEFAULT 'bell',
      url text NOT NULL DEFAULT '/',
      ref text,
      email_skipped boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      read_at timestamptz,
      removed_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS inbox_user ON inbox (user_id, id DESC)`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS inbox_ref ON inbox (user_id, ref) WHERE ref IS NOT NULL`;
    await sql`CREATE TABLE IF NOT EXISTS inbox_seen (
      user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS inbox_log (
      id bigserial PRIMARY KEY,
      user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
const ilog = (userId, action, detail = {}) =>
  sql`INSERT INTO inbox_log (user_id, action, detail) VALUES (${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

const clip = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
const path = url => { try { const u = new URL(url, "https://x.invalid"); return u.pathname + u.search + u.hash; } catch { return "/"; } };

// Add one notification. `ref` makes it once-only (the same reminder never shows twice). Never throws.
export async function addInbox(userId, { kind, title, body = "", icon = "bell", url = "/", ref = null, emailSkipped = false }) {
  if (!userId || !title) return null;
  try {
    await ensureInboxTables();
    const r = await sql`INSERT INTO inbox (user_id, kind, title, body, icon, url, ref, email_skipped)
      VALUES (${userId}, ${clip(kind, 40)}, ${clip(title, 120)}, ${clip(body, 300)}, ${clip(icon, 12)}, ${path(url)}, ${ref}, ${emailSkipped})
      ON CONFLICT (user_id, ref) WHERE ref IS NOT NULL DO NOTHING RETURNING id`;
    return r.length ? String(r[0].id) : null;
  } catch (e) { console.error("inbox", e); return null; }
}

// Most titles start with their own emoji ("\u{1F381} Names are drawn!"): that becomes the item's icon.
const LEAD = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\u{FE0F}|\u{200D}|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s+/u;
function split(title) { const m = String(title).match(LEAD); return m ? { icon: m[1], title: title.slice(m[0].length) } : { icon: null, title }; }

export async function inboxFor(userId, limit = 40) {
  await ensureInboxTables();
  const items = await sql`SELECT id, kind, title, body, icon, url, created_at, read_at FROM inbox WHERE user_id = ${userId} AND removed_at IS NULL ORDER BY id DESC LIMIT ${limit}`;
  return { items: items.map(r => { const s = split(r.title); return { id: String(r.id), kind: r.kind, title: s.title, body: r.body, icon: s.icon || INBOX_ICONS[r.icon] || "\u{1F514}", url: r.url, at: r.created_at, unread: !r.read_at }; }), unread: await unreadCount(userId) };
}
export async function unreadCount(userId) {
  await ensureInboxTables();
  return (await sql`SELECT count(*)::int AS n FROM inbox WHERE user_id = ${userId} AND read_at IS NULL AND removed_at IS NULL`)[0].n;
}
export async function markRead(userId, ids) {
  await ensureInboxTables();
  if (ids === "all") await sql`UPDATE inbox SET read_at = now() WHERE user_id = ${userId} AND read_at IS NULL`;
  else if (Array.isArray(ids) && ids.length) await sql`UPDATE inbox SET read_at = now() WHERE user_id = ${userId} AND read_at IS NULL AND id = ANY(${ids.map(Number).filter(Boolean)})`;
  await ilog(userId, "read", { ids: ids === "all" ? "all" : (ids || []).slice(0, 20) });
}

// The bell asks every minute or so while the app is open: that's how we know someone is around.
export async function touchSeen(userId) {
  await ensureInboxTables();
  await sql`INSERT INTO inbox_seen (user_id, at) VALUES (${userId}, now()) ON CONFLICT (user_id) DO UPDATE SET at = now() WHERE inbox_seen.at < now() - interval '2 minutes'`;
}
export async function seenWithin(userId, hours) {
  await ensureInboxTables();
  return (await sql`SELECT 1 FROM inbox_seen WHERE user_id = ${userId} AND at > now() - make_interval(hours => ${hours})`).length > 0;
}
export { ilog };
