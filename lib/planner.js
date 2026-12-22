// Christmas planner (21 Dec 2026, Judah): one personal planner across all your groups. A calendar with every day's
// plans, a gift tracker (idea → bought → wrapped → given) with a budget, and dated suggestions. Things from your groups
// (Secret Santa draw and exchange days, birthdays, occasions, keepsake dates) appear on their own, read-only.
// Your own items are private. A plan (not a gift) can be shared with one of your groups; everyone there then sees it
// in their planner. Gifts are never shared, so a gift for your Secret Santa person stays secret.
// Calendar apps can subscribe to a private feed (/api/planner/ics?t=…); see docs/calendar-sync.md.
import crypto from "crypto";
import { sql } from "./db";
import { openMatch } from "./secure";
import { ensureGroupTables, myGroups } from "./groups";
import { ensureDailyTables, occasionsOf } from "./daily";
import { keepsakeDates } from "./keepsakes";

export const KINDS = ["gift", "event", "task", "food", "card", "travel", "note"];
export const STATUSES = ["idea", "bought", "wrapped", "given"];

let ready;
export function ensurePlanner() {
  if (!ready) ready = (async () => {
    await ensureGroupTables();
    await sql`CREATE TABLE IF NOT EXISTS planner_items (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      kind text NOT NULL,
      title text NOT NULL,
      day date,
      at_time text,
      notes text,
      link text,
      person text,
      person_id uuid,
      price numeric,
      status text,
      done boolean NOT NULL DEFAULT false,
      share_group uuid,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS planner_items_user ON planner_items (user_id, day)`;
    await sql`CREATE INDEX IF NOT EXISTS planner_items_group ON planner_items (share_group) WHERE share_group IS NOT NULL`;
    await sql`CREATE TABLE IF NOT EXISTS planner_settings (
      user_id uuid PRIMARY KEY,
      budget numeric,
      currency text,
      ics_token text UNIQUE,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS planner_people (
      user_id uuid NOT NULL,
      name text NOT NULL,
      budget numeric,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, name)
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

const clip = (v, n) => { const s = String(v == null ? "" : v).trim(); return s ? s.slice(0, n) : null; };
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) && !isNaN(Date.parse(v));
const isTime = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ""));
const money = v => { if (v === "" || v == null) return null; const n = Number(v); return Number.isFinite(n) && n >= 0 && n < 1e9 ? Math.round(n * 100) / 100 : null; };
const safeLink = v => { const s = clip(v, 600); return s && /^https?:\/\//i.test(s) ? s : null; };
const dayStr = d => d ? (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10)) : null;
const first = n => String(n || "").split(" ")[0];

function shape(r, meId, groupNames) {
  const mine = String(r.user_id) === String(meId);
  return { id: String(r.id), kind: r.kind, title: r.title, day: dayStr(r.day), time: r.at_time || "", notes: r.notes || "", link: r.link || "",
    person: r.person || "", personId: r.person_id ? String(r.person_id) : "", price: r.price == null ? null : Number(r.price), status: r.status || "",
    done: !!r.done, group: r.share_group ? String(r.share_group) : "", groupName: r.share_group ? groupNames[String(r.share_group)] || "" : "",
    mine, by: mine ? "" : first(r.author_name || String(r.author_email || "").split("@")[0]) };
}

// Everything for one person: their items, items shared into their groups, things from their groups, people, settings.
export async function plannerView(me, { from, to } = {}) {
  await ensurePlanner(); await ensureDailyTables();
  const groups = await myGroups(me.id);
  const gids = groups.map(g => g.id);
  const groupNames = Object.fromEntries(groups.map(g => [String(g.id), g.name]));
  const rows = await sql`SELECT p.*, u.name AS author_name, u.email AS author_email FROM planner_items p JOIN users u ON u.id = p.user_id
    WHERE p.removed_at IS NULL AND (p.user_id = ${me.id} OR (p.share_group = ANY(${gids}) AND p.kind <> 'gift'))
    ORDER BY p.day NULLS LAST, p.at_time NULLS FIRST, p.created_at`;
  const items = rows.map(r => shape(r, me.id, groupNames));
  const [srow, people, listed, auto] = await Promise.all([
    sql`SELECT budget, currency FROM planner_settings WHERE user_id = ${me.id}`, peopleFor(me, groups),
    sql`SELECT name, budget FROM planner_people WHERE user_id = ${me.id} ORDER BY created_at`, autoItems(me, groups, from, to)]);
  const s = srow[0] || {};
  return { items, auto, groups: groups.map(g => ({ id: String(g.id), slug: g.slug, name: g.name })), people,
    giftPeople: listed.map(p => ({ name: p.name, budget: p.budget == null ? null : Number(p.budget) })),
    settings: { budget: s.budget == null ? null : Number(s.budget), currency: s.currency || "" } };
}

// Names from your groups, for the "who is this gift for?" picker; ones with a wishlist say so.
async function peopleFor(me, groups) {
  const gids = groups.map(g => g.id);
  if (!gids.length) return [];
  const slug = Object.fromEntries(groups.map(g => [String(g.id), g.slug]));
  const rows = await sql`SELECT DISTINCT ON (u.id) u.id, u.name, u.email, m.group_id,
      EXISTS (SELECT 1 FROM wishlist w WHERE w.user_id = u.id) AS has_wishes
    FROM group_members m JOIN users u ON u.id = m.user_id
    WHERE m.group_id = ANY(${gids}) AND m.left_at IS NULL AND u.id <> ${me.id} ORDER BY u.id`;
  return rows.map(r => ({ id: String(r.id), name: r.name || String(r.email).split("@")[0], wishes: !!r.has_wishes, href: `/g/${slug[String(r.group_id)]}?p=${r.id}` }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// How far along your Secret Santa gift is: the status sits on your person's entry, so the sealed match is opened here,
// on the server, and only the status goes back.
async function myGiftStatus(contestId, userId) {
  const e = (await sql`SELECT match_cipher FROM entries WHERE contest_id = ${contestId} AND user_id = ${userId} AND in_draw = true`)[0];
  if (!e || !e.match_cipher) return null;
  let rid; try { rid = openMatch(e.match_cipher); } catch { return null; }
  const r = (await sql`SELECT santa_gift_status FROM entries WHERE contest_id = ${contestId} AND user_id = ${rid}`)[0];
  return r ? r.santa_gift_status || null : null;
}

// Read-only things from your groups. A Secret Santa never shows who you drew here: only the dates and a link.
async function autoItems(me, groups, from, to) {
  const out = [];
  const lo = isDay(from) ? from : null, hi = isDay(to) ? to : null;
  const inRange = d => d && (!lo || d >= lo) && (!hi || d <= hi);
  const push = it => { if (inRange(it.day)) out.push({ auto: true, ...it }); };
  const gids = groups.map(g => g.id);
  if (!gids.length) return addFixed(out, push, lo, hi);
  const ev = await sql`SELECT c.id, c.slug, c.name, c.budget, c.close_at, c.exchange_on, c.exchange_place, c.status, ge.group_id,
      EXISTS (SELECT 1 FROM entries en WHERE en.contest_id = c.id AND en.user_id = ${me.id} AND en.opt_out = false) AS joined
    FROM group_events ge JOIN contests c ON c.id = ge.contest_id
    WHERE ge.group_id = ANY(${gids}) AND ge.removed_at IS NULL AND c.deleted_at IS NULL`;
  const gname = Object.fromEntries(groups.map(g => [String(g.id), g.name]));
  const seenC = new Set();
  for (const c of ev) {
    if (seenC.has(String(c.id))) continue; seenC.add(String(c.id));
    const where = gname[String(c.group_id)] || "";
    if (c.close_at && c.status === "open") push({ id: `draw:${c.id}`, kind: "exchange", day: dayStr(new Date(c.close_at)), title: `Names drawn: ${c.name}`, where, href: `/c/${c.slug}`, note: c.joined ? "You’re in." : "You haven’t joined yet." });
    if (isDay(c.exchange_on)) {
      push({ id: `ex:${c.id}`, kind: "exchange", day: c.exchange_on, title: `Gift exchange: ${c.name}`, where, href: `/c/${c.slug}`, note: [c.exchange_place, c.budget && `Budget ${c.budget}`].filter(Boolean).join(" · ") });
      if (c.joined) {
        const d = new Date(c.exchange_on + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - 7);
        // 22 Dec 2026: once names are drawn, the item carries your gift's progress (picked, bought, given), the same one the
        // Secret Santa page keeps, so you can move it on from here. Only the status is read: never who you drew.
        const santa = (c.status === "locked" || c.status === "ended") ? { slug: c.slug, status: await myGiftStatus(c.id, me.id) } : null;
        push({ id: `buy:${c.id}`, kind: "gift", day: d.toISOString().slice(0, 10), title: `Get your Secret Santa gift (${c.name})`, where, href: `/c/${c.slug}`, santa, note: c.budget ? `Budget ${c.budget}. Your person is on your Secret Santa page.` : "Your person is on your Secret Santa page." });
      }
    }
  }
  // Birthdays of people in your groups.
  const bd = await sql`SELECT DISTINCT ON (u.id) u.id, u.name, u.email, b.month, b.day, m.group_id FROM group_members m JOIN users u ON u.id = m.user_id
    JOIN user_birthdays b ON b.user_id = u.id WHERE m.group_id = ANY(${gids}) AND m.left_at IS NULL ORDER BY u.id`;
  const gslug = Object.fromEntries(groups.map(g => [String(g.id), g.slug]));
  const years = yearsIn(lo, hi);
  for (const b of bd) for (const y of years) {
    const day = `${y}-${String(b.month).padStart(2, "0")}-${String(b.day).padStart(2, "0")}`;
    const isMe = String(b.id) === String(me.id);
    push({ id: `bd:${b.id}:${y}`, kind: "birthday", day, title: isMe ? "Your birthday" : `${first(b.name || String(b.email).split("@")[0])}’s birthday`, href: isMe ? "/profile" : `/g/${gslug[String(b.group_id)]}?p=${b.id}` });
  }
  // Each group's occasions.
  const today = new Date().toISOString().slice(0, 10);
  // Every group at once (speed, 22 Dec 2026).
  const per = await Promise.all(groups.map(g => Promise.all([occasionsOf(g, lo || today), keepsakeDates(g)])));
  groups.forEach((g, i) => {
    for (const o of per[i][0]) if (o.next) push({ id: `oc:${o.id}:${o.next.date}`, kind: "occasion", day: o.next.date, title: `${o.emoji || "🎉"} ${o.name}`, where: g.name, href: `/g/${g.slug}` });
    for (const k of per[i][1]) push({ ...k, id: `${k.id}:${g.id}`, where: g.name, href: `/g/${g.slug}/${k.page}` });
  });
  return addFixed(out, push, lo, hi);
}
function yearsIn(lo, hi) {
  const a = lo ? +lo.slice(0, 4) : new Date().getUTCFullYear(), b = hi ? +hi.slice(0, 4) : a + 1;
  const out = []; for (let y = a; y <= Math.min(b, a + 2); y++) out.push(y); return out;
}
function addFixed(out, push, lo, hi) {
  for (const y of yearsIn(lo, hi)) {
    push({ id: `fx:eve:${y}`, kind: "day", day: `${y}-12-24`, title: "Christmas Eve" });
    push({ id: `fx:xmas:${y}`, kind: "day", day: `${y}-12-25`, title: "Christmas Day" });
    push({ id: `fx:nye:${y}`, kind: "day", day: `${y}-12-31`, title: "New Year’s Eve" });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

async function canShareTo(me, groupId) {
  if (!groupId) return true;
  return (await sql`SELECT 1 FROM group_members WHERE group_id = ${groupId} AND user_id = ${me.id} AND left_at IS NULL`).length > 0;
}

function clean(b) {
  const kind = KINDS.includes(b.kind) ? b.kind : "task";
  const title = clip(b.title, 140);
  if (!title) return { error: "Give it a name." };
  if (b.day && !isDay(b.day)) return { error: "That date doesn’t look right." };
  return { kind, title, day: b.day || null, at_time: isTime(b.time) ? b.time : null, notes: clip(b.notes, 1000), link: safeLink(b.link),
    person: kind === "gift" ? clip(b.person, 60) : null, person_id: kind === "gift" && /^[0-9a-f-]{36}$/i.test(String(b.personId || "")) ? b.personId : null,
    price: kind === "gift" || kind === "food" || kind === "travel" ? money(b.price) : null,
    status: kind === "gift" ? (STATUSES.includes(b.status) ? b.status : "idea") : null,
    share_group: kind === "gift" ? null : (/^[0-9a-f-]{36}$/i.test(String(b.group || "")) ? b.group : null) };
}

export async function addItem(me, b) {
  await ensurePlanner();
  const c = clean(b); if (c.error) return c;
  if (!(await canShareTo(me, c.share_group))) return { error: "You can only share with your own groups." };
  const n = (await sql`SELECT count(*)::int AS n FROM planner_items WHERE user_id = ${me.id} AND removed_at IS NULL`)[0].n;
  if (n >= 1000) return { error: "Your planner is full. Remove some old things first." };
  const r = (await sql`INSERT INTO planner_items (user_id, kind, title, day, at_time, notes, link, person, person_id, price, status, share_group)
    VALUES (${me.id}, ${c.kind}, ${c.title}, ${c.day}, ${c.at_time}, ${c.notes}, ${c.link}, ${c.person}, ${c.person_id}, ${c.price}, ${c.status}, ${c.share_group}) RETURNING id`)[0];
  if (c.person) await sql`INSERT INTO planner_people (user_id, name) VALUES (${me.id}, ${c.person}) ON CONFLICT DO NOTHING`;
  return { ok: true, id: String(r.id) };
}

async function ownItem(me, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return null;
  return (await sql`SELECT * FROM planner_items WHERE id = ${id} AND user_id = ${me.id} AND removed_at IS NULL`)[0] || null;
}

export async function updateItem(me, b) {
  await ensurePlanner();
  const old = await ownItem(me, b.id); if (!old) return { error: "Only the person who added this can change it." };
  const c = clean({ kind: old.kind, title: old.title, day: dayStr(old.day), time: old.at_time, notes: old.notes, link: old.link, person: old.person,
    personId: old.person_id, price: old.price, status: old.status, group: old.share_group, ...b });
  if (c.error) return c;
  if (!(await canShareTo(me, c.share_group))) return { error: "You can only share with your own groups." };
  await sql`UPDATE planner_items SET kind = ${c.kind}, title = ${c.title}, day = ${c.day}, at_time = ${c.at_time}, notes = ${c.notes}, link = ${c.link},
    person = ${c.person}, person_id = ${c.person_id}, price = ${c.price}, status = ${c.status}, share_group = ${c.share_group},
    done = ${b.done == null ? old.done : !!b.done}, updated_at = now() WHERE id = ${old.id}`;
  if (c.person) await sql`INSERT INTO planner_people (user_id, name) VALUES (${me.id}, ${c.person}) ON CONFLICT DO NOTHING`;
  return { ok: true };
}
export async function toggleDone(me, id) {
  await ensurePlanner();
  const old = await ownItem(me, id); if (!old) return { error: "Only the person who added this can tick it off." };
  await sql`UPDATE planner_items SET done = NOT done, updated_at = now() WHERE id = ${old.id}`;
  return { ok: true };
}
export async function removeItem(me, id) {
  await ensurePlanner();
  const old = await ownItem(me, id); if (!old) return { error: "Only the person who added this can remove it." };
  await sql`UPDATE planner_items SET removed_at = now() WHERE id = ${old.id}`;
  return { ok: true };
}
export async function saveSettings(me, b) {
  await ensurePlanner();
  const budget = money(b.budget), currency = clip(b.currency, 8);
  await sql`INSERT INTO planner_settings (user_id, budget, currency) VALUES (${me.id}, ${budget}, ${currency})
    ON CONFLICT (user_id) DO UPDATE SET budget = EXCLUDED.budget, currency = EXCLUDED.currency, updated_at = now()`;
  return { ok: true };
}
export async function savePerson(me, b) {
  await ensurePlanner();
  const name = clip(b.name, 60); if (!name) return { error: "Add a name." };
  await sql`INSERT INTO planner_people (user_id, name, budget) VALUES (${me.id}, ${name}, ${money(b.budget)})
    ON CONFLICT (user_id, name) DO UPDATE SET budget = EXCLUDED.budget`;
  return { ok: true };
}

// The private calendar feed. The token is the only key, so a new one replaces (and switches off) the old.
export async function icsToken(me, fresh = false) {
  await ensurePlanner();
  const cur = (await sql`SELECT ics_token FROM planner_settings WHERE user_id = ${me.id}`)[0];
  if (cur && cur.ics_token && !fresh) return cur.ics_token;
  const t = crypto.randomBytes(24).toString("base64url");
  await sql`INSERT INTO planner_settings (user_id, ics_token) VALUES (${me.id}, ${t})
    ON CONFLICT (user_id) DO UPDATE SET ics_token = EXCLUDED.ics_token, updated_at = now()`;
  return t;
}
export async function userByIcsToken(t) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(String(t || ""))) return null;
  await ensurePlanner();
  return (await sql`SELECT u.* FROM planner_settings s JOIN users u ON u.id = s.user_id WHERE s.ics_token = ${t}`)[0] || null;
}

const esc = s => String(s || "").replace(/[\\;,]/g, m => "\\" + m).replace(/\r?\n/g, "\\n");
const fold = line => { const out = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = " " + s.slice(74); } out.push(s); return out.join("\r\n"); };
const ymd = d => d.replace(/-/g, "");
const nextDay = d => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
export async function icsFor(user, origin) {
  const now = new Date(), y = now.getUTCFullYear();
  const from = `${y - 1}-11-01`, to = `${y + 1}-12-31`;
  const v = await plannerView(user, { from, to });
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Santa's Secret Space//Planner//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Christmas planner", "X-PUBLISHED-TTL:PT6H", "REFRESH-INTERVAL;VALUE=DURATION:PT6H"];
  const ev = (uid, day, time, title, desc, url) => {
    lines.push("BEGIN:VEVENT", `UID:${uid}@santassecret.space`, `DTSTAMP:${stamp}`);
    if (time) { const [h, m] = time.split(":"); lines.push(`DTSTART:${ymd(day)}T${h}${m}00`, "DURATION:PT1H"); }
    else lines.push(`DTSTART;VALUE=DATE:${ymd(day)}`, `DTEND;VALUE=DATE:${ymd(nextDay(day))}`);
    lines.push(fold(`SUMMARY:${esc(title)}`));
    if (desc) lines.push(fold(`DESCRIPTION:${esc(desc)}`));
    if (url) lines.push(fold(`URL:${url}`));
    lines.push("END:VEVENT");
  };
  const EMO = { gift: "🎁", event: "📅", task: "✅", food: "🍽", card: "✉️", travel: "🧳", note: "📝" };
  for (const i of v.items) if (i.day && !(i.kind === "gift" && i.status === "given")) {
    ev(`pl-${i.id}`, i.day, i.time, `${EMO[i.kind] || ""} ${i.kind === "gift" && i.person ? `Gift for ${i.person}: ` : ""}${i.title}`.trim(),
      [i.notes, i.groupName && `Shared with ${i.groupName}${i.by ? ` by ${i.by}` : ""}`].filter(Boolean).join("\n"), `${origin}/planner`);
  }
  for (const a of v.auto) if (a.kind !== "day") ev(`au-${a.id}`.replace(/[^A-Za-z0-9:-]/g, ""), a.day, "", a.title, [a.note, a.where].filter(Boolean).join("\n"), a.href ? origin + a.href : `${origin}/planner`);
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
