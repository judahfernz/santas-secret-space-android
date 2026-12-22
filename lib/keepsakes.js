// Keepsakes (21 Dec 2026, Judah): two group boxes that open together later.
//  • Time capsule: a letter, a short video or a photo for the family, sealed until next Christmas Eve.
//  • Wishes jar: hopes for the year ahead (for yourself, for someone, or for the family), opened on New Year's Eve.
// Until a box opens, people see only how many things are inside and their own. Nobody can peek: not organizers, not
// admins, not the super organizer; the server holds everyone else's entries back, videos included (app/api/media/[id]).
// The opening day can be moved later by an admin, never earlier.
import { sql } from "./db";
import { ensureGroupTables } from "./groups";
import { ensureMedia, mediaRow } from "./media";

export const KINDS = { capsule: { per: 5, max: 2000 }, wishes: { per: 10, max: 280 } };
// "goal" (22 Dec 2026): a private New Year goal, sealed in the jar like any wish until New Year's Eve.
export const FOR = ["self", "goal", "someone", "family"];

let ready;
export function ensureKeepsakes() {
  if (!ready) ready = (async () => {
    await ensureGroupTables(); await ensureMedia();
    await sql`CREATE TABLE IF NOT EXISTS keepsake_boxes (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL,
      kind text NOT NULL,
      season int NOT NULL,
      close_on date NOT NULL,
      open_on date NOT NULL,
      created_by uuid,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (group_id, kind, season)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS keepsake_entries (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      box_id uuid NOT NULL,
      user_id uuid NOT NULL,
      body text,
      media_id uuid,
      for_kind text,
      about text,
      named boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS keepsake_entries_box ON keepsake_entries (box_id)`;
    await sql`CREATE TABLE IF NOT EXISTS keepsake_log (
      id bigserial PRIMARY KEY, box_id uuid, user_id uuid, action text NOT NULL, detail text, at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// The season a date belongs to. A season's boxes take entries from 1 November until they close in January, then stay
// sealed until they open; so from January to October "this season" is still last year's (sealed) one.
export function seasonOf(now = new Date()) {
  const y = now.getUTCFullYear();
  return now.getUTCMonth() >= 10 ? y : y - 1;
}
export function defaults(kind, season) {
  return kind === "capsule"
    ? { close_on: `${season + 1}-01-06`, open_on: `${season + 1}-12-24` }
    : { close_on: `${season + 1}-01-31`, open_on: `${season + 1}-12-31` };
}
const day = d => d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10);
// Opens as soon as the opening day has begun anywhere in the world (UTC+14).
export const isOpen = openOn => Date.now() >= Date.parse(day(openOn) + "T00:00:00Z") - 14 * 3600e3;
const isClosed = closeOn => Date.now() > Date.parse(day(closeOn) + "T23:59:59Z") + 12 * 3600e3;

async function boxFor(g, kind, season, me) {
  const d = defaults(kind, season);
  await sql`INSERT INTO keepsake_boxes (group_id, kind, season, close_on, open_on, created_by) VALUES (${g.id}, ${kind}, ${season}, ${d.close_on}, ${d.open_on}, ${me ? me.id : null})
    ON CONFLICT (group_id, kind, season) DO NOTHING`;
  return (await sql`SELECT * FROM keepsake_boxes WHERE group_id = ${g.id} AND kind = ${kind} AND season = ${season}`)[0];
}

const first = n => String(n || "").split(" ")[0];
function entryOut(e, meId, open) {
  const mine = String(e.user_id) === String(meId);
  return { id: String(e.id), mine, text: e.body || "", media: e.media_id ? String(e.media_id) : "", kind: e.mime ? (String(e.mime).startsWith("video/") ? "video" : "photo") : "",
    secs: e.secs ? Math.round(Number(e.secs)) : 0, for: e.for_kind || "", about: e.about || "", named: e.named,
    by: mine ? "You" : (e.named || !open ? first(e.name || String(e.email).split("@")[0]) : "Someone"), at: e.created_at };
}

// Everything about one kind of box for this group: the one taking entries now, sealed ones, opened ones.
export async function keepsakeView(g, me, kind) {
  await ensureKeepsakes();
  if (!KINDS[kind]) return { error: "Unknown keepsake." };
  const season = seasonOf();
  await boxFor(g, kind, season, me);
  const boxes = await sql`SELECT * FROM keepsake_boxes WHERE group_id = ${g.id} AND kind = ${kind} ORDER BY season DESC LIMIT 6`;
  const out = [];
  for (const b of boxes) {
    const open = isOpen(b.open_on);
    const rows = await sql`SELECT k.*, u.name, u.email, m.mime, m.secs FROM keepsake_entries k JOIN users u ON u.id = k.user_id
      LEFT JOIN media m ON m.id = k.media_id AND m.removed_at IS NULL
      WHERE k.box_id = ${b.id} AND k.removed_at IS NULL ORDER BY k.created_at`;
    const people = new Set(rows.map(r => String(r.user_id)));
    const visible = open ? rows : rows.filter(r => String(r.user_id) === String(me.id));
    out.push({ id: String(b.id), season: b.season, closeOn: day(b.close_on), openOn: day(b.open_on), open, closed: isClosed(b.close_on),
      count: rows.length, people: people.size, entries: visible.map(e => entryOut(e, me.id, open)) });
  }
  const now = out.find(b => b.season === season);
  return { kind, season, current: now, past: out.filter(b => b !== now), limits: KINDS[kind] };
}

export async function addEntry(g, me, kind, b) {
  await ensureKeepsakes();
  if (!KINDS[kind]) return { error: "Unknown keepsake." };
  const box = await boxFor(g, kind, seasonOf(), me);
  if (isClosed(box.close_on)) return { error: "This one is sealed now. It opens on " + day(box.open_on) + "." };
  const text = String(b.text || "").trim().slice(0, KINDS[kind].max);
  let media = null;
  if (kind === "capsule" && b.media) {
    const m = await mediaRow(String(b.media));
    if (!m || m.removed_at || String(m.owner_id) !== String(me.id) || String(m.group_id) !== String(g.id) || m.purpose !== "capsule") return { error: "That video isn’t available." };
    media = m.id;
  }
  if (!text && !media) return { error: kind === "wishes" ? "Write your wish first." : "Write something or record a video first." };
  const n = (await sql`SELECT count(*)::int AS n FROM keepsake_entries WHERE box_id = ${box.id} AND user_id = ${me.id} AND removed_at IS NULL`)[0].n;
  if (n >= KINDS[kind].per) return { error: `You’ve added ${KINDS[kind].per} already. Remove one to add another.` };
  const forKind = kind === "wishes" ? (FOR.includes(b.for) ? b.for : "self") : null;
  const about = kind === "wishes" && forKind === "someone" ? String(b.about || "").trim().slice(0, 60) || null : null;
  const named = b.named === false ? false : true;
  const r = (await sql`INSERT INTO keepsake_entries (box_id, user_id, body, media_id, for_kind, about, named) VALUES (${box.id}, ${me.id}, ${text || null}, ${media}, ${forKind}, ${about}, ${named}) RETURNING id`)[0];
  await sql`INSERT INTO keepsake_log (box_id, user_id, action) VALUES (${box.id}, ${me.id}, 'add')`;
  return { ok: true, id: String(r.id) };
}

export async function removeEntry(g, me, id) {
  await ensureKeepsakes();
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return { error: "Not found." };
  const e = (await sql`SELECT k.id, k.box_id, b.open_on FROM keepsake_entries k JOIN keepsake_boxes b ON b.id = k.box_id
    WHERE k.id = ${id} AND k.user_id = ${me.id} AND b.group_id = ${g.id} AND k.removed_at IS NULL`)[0];
  if (!e) return { error: "Only the person who added it can take it out." };
  if (isOpen(e.open_on)) return { error: "It’s open now, so it stays with the family." };
  await sql`UPDATE keepsake_entries SET removed_at = now() WHERE id = ${e.id}`;
  await sql`INSERT INTO keepsake_log (box_id, user_id, action, detail) VALUES (${e.box_id}, ${me.id}, 'remove', ${String(e.id)})`;
  return { ok: true };
}

// Admins may move the opening later (never earlier, so nobody can open it early to peek).
export async function moveOpening(g, me, isAdmin, boxId, to) {
  await ensureKeepsakes();
  if (!isAdmin) return { error: "Only a group admin can change the opening day." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(to || ""))) return { error: "Pick a date." };
  const b = (await sql`SELECT * FROM keepsake_boxes WHERE id = ${boxId} AND group_id = ${g.id}`)[0];
  if (!b) return { error: "Not found." };
  if (isOpen(b.open_on)) return { error: "It’s already open." };
  if (to <= day(b.open_on)) return { error: "The opening day can only move later, so nobody can open it early." };
  if (to > `${b.season + 6}-12-31`) return { error: "Pick a day within five years." };
  await sql`UPDATE keepsake_boxes SET open_on = ${to} WHERE id = ${b.id}`;
  await sql`INSERT INTO keepsake_log (box_id, user_id, action, detail) VALUES (${b.id}, ${me.id}, 'move-open', ${day(b.open_on) + " → " + to})`;
  return { ok: true };
}

// Can this person see this capsule video? Its owner always; anyone else in the group only once its box is open.
export async function capsuleMediaAllowed(row, me) {
  if (String(row.owner_id) === String(me.id)) return true;
  await ensureKeepsakes();
  const r = (await sql`SELECT b.open_on FROM keepsake_entries k JOIN keepsake_boxes b ON b.id = k.box_id WHERE k.media_id = ${row.id} AND k.removed_at IS NULL`)[0];
  return !!(r && isOpen(r.open_on));
}

// Dates for the planner and the group Home: closing and opening days of this season's boxes (made or not yet made).
export async function keepsakeDates(g) {
  await ensureKeepsakes();
  const season = seasonOf();
  const rows = await sql`SELECT kind, season, close_on, open_on FROM keepsake_boxes WHERE group_id = ${g.id} AND season >= ${season - 1}`;
  const have = new Set(rows.map(r => r.kind + r.season));
  for (const kind of ["capsule", "wishes"]) if (!have.has(kind + season)) rows.push({ kind, season, ...defaults(kind, season) });
  const out = [];
  for (const r of rows) {
    const c = r.kind === "capsule", page = c ? "capsule" : "wishes";
    if (!isClosed(r.close_on)) out.push({ id: `ks:${r.kind}:${r.season}:close`, kind: "keepsake", day: day(r.close_on), page, title: c ? "Last day to add to the time capsule" : "Last day to drop a wish in the jar" });
    out.push({ id: `ks:${r.kind}:${r.season}:open`, kind: "keepsake", day: day(r.open_on), page, title: c ? "The time capsule opens 🎁" : "The wishes jar opens ✨" });
  }
  return out;
}

// A short summary for the group Home card.
export async function keepsakeSummary(g, me) {
  await ensureKeepsakes();
  const season = seasonOf(), out = {};
  for (const kind of ["capsule", "wishes"]) {
    const b = (await sql`SELECT * FROM keepsake_boxes WHERE group_id = ${g.id} AND kind = ${kind} AND season = ${season}`)[0];
    const d = b ? { close_on: day(b.close_on), open_on: day(b.open_on) } : defaults(kind, season);
    const c = b ? (await sql`SELECT count(*)::int AS n, count(DISTINCT user_id)::int AS p, count(*) FILTER (WHERE user_id = ${me.id})::int AS mine
      FROM keepsake_entries WHERE box_id = ${b.id} AND removed_at IS NULL`)[0] : { n: 0, p: 0, mine: 0 };
    // Last season's box, if it has just opened (show it for 30 days).
    const prev = (await sql`SELECT b.open_on, (SELECT count(*)::int FROM keepsake_entries k WHERE k.box_id = b.id AND k.removed_at IS NULL) AS n
      FROM keepsake_boxes b WHERE b.group_id = ${g.id} AND b.kind = ${kind} AND b.season < ${season} ORDER BY b.season DESC LIMIT 1`)[0];
    const justOpened = prev && isOpen(prev.open_on) && Date.now() - Date.parse(day(prev.open_on)) < 30 * 864e5 && prev.n > 0;
    out[kind] = { closeOn: d.close_on, openOn: d.open_on, closed: isClosed(d.close_on), count: c.n, people: c.p, mine: c.mine, justOpened: !!justOpened };
  }
  return out;
}
