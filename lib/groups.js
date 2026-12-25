import { sql, publicProfile, firstName } from "./db";
import { claimsFor } from "./wishclaims";
import { newToken, hashToken, randomInt, openMatch } from "./secure";
import { sendEmail } from "./email";
import { tmail } from "./templates";

// Family groups: invite-only circles that run Secret Santas year after year and remember birthdays.
// Everything here lives in new tables. Existing people, Secret Santas, matches and wishlists are never changed.
let ready;
export function ensureGroupTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS groups (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      slug text UNIQUE NOT NULL,
      name text NOT NULL,
      join_code text UNIQUE NOT NULL,
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      deleted_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS group_members (
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role text NOT NULL DEFAULT 'member',
      via text NOT NULL DEFAULT 'link',
      added_by uuid REFERENCES users(id) ON DELETE SET NULL,
      joined_at timestamptz NOT NULL DEFAULT now(),
      left_at timestamptz,
      PRIMARY KEY (group_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS group_invites (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      email text NOT NULL,
      token_hash text UNIQUE NOT NULL,
      invited_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      accepted_at timestamptz,
      revoked_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS group_events (
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      contest_id uuid NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
      added_by uuid REFERENCES users(id) ON DELETE SET NULL,
      added_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (group_id, contest_id)
    )`;
    // 6 Dec 2026: a Secret Santa can be taken out of a group. The link is only marked as removed (and logged).
    await sql`ALTER TABLE group_events ADD COLUMN IF NOT EXISTS removed_at timestamptz, ADD COLUMN IF NOT EXISTS removed_by uuid`;
    await sql`CREATE TABLE IF NOT EXISTS group_exclusions (
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      a uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      b uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (group_id, a, b)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS user_birthdays (
      user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      month int NOT NULL,
      day int NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    // v2: what kind of group it is, and a family tree. Tree nodes are members ("u:<id>") or relatives not on the app ("p:<id>").
    await sql`ALTER TABLE groups ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'family'`;
    await sql`CREATE TABLE IF NOT EXISTS group_people (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      name text NOT NULL,
      month int,
      day int,
      added_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS group_relations (
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      a text NOT NULL,
      b text NOT NULL,
      kind text NOT NULL,
      label text NOT NULL DEFAULT '',
      set_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (group_id, a, b, kind)
    )`;
    // v3: birthdays come from a date picker, so keep the year too (only the day and month are ever shown).
    await sql`ALTER TABLE user_birthdays ADD COLUMN IF NOT EXISTS year int`;
    await sql`ALTER TABLE group_people ADD COLUMN IF NOT EXISTS year int`;
    await sql`CREATE TABLE IF NOT EXISTS group_log (
      id bigserial PRIMARY KEY,
      group_id uuid REFERENCES groups(id) ON DELETE CASCADE,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
    // 21 Dec 2026 (Judah): each group has one owner. Kept as a history (a new row for each handover); the latest row is
    // the owner. Nobody can remove or demote the owner; only the owner hands it over.
    await sql`CREATE TABLE IF NOT EXISTS group_owners (
      id bigserial PRIMARY KEY,
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      from_user uuid,
      how text NOT NULL DEFAULT 'initial',
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS group_owners_group ON group_owners (group_id, at DESC)`;
    // v4: family members without an account (a child, a grandparent) get a few words about them and their own wishlist,
    // kept by the relatives who look after them. Removing a wish only marks it removed.
    await sql`ALTER TABLE group_people ADD COLUMN IF NOT EXISTS about text NOT NULL DEFAULT ''`;
    await sql`CREATE TABLE IF NOT EXISTS person_wishes (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      person_id uuid NOT NULL REFERENCES group_people(id) ON DELETE CASCADE,
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      url text NOT NULL DEFAULT '',
      title text NOT NULL,
      description text NOT NULL DEFAULT '',
      image text NOT NULL DEFAULT '',
      price text NOT NULL DEFAULT '',
      priority int NOT NULL DEFAULT 3,
      surprise boolean NOT NULL DEFAULT false,
      added_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS person_wishes_person ON person_wishes (person_id) WHERE removed_at IS NULL`;
    // v5: the same child or grandparent in several family groups. A copy points at the first record (same_as), and
    // the wishlist and its reservations live on that first record, so they're the same in every group.
    await sql`ALTER TABLE group_people ADD COLUMN IF NOT EXISTS same_as uuid`;
    await sql`CREATE TABLE IF NOT EXISTS person_wish_log (
      id bigserial PRIMARY KEY,
      wish_id uuid,
      person_id uuid,
      group_id uuid,
      user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
    // Readable link names. Groups made before these existed keep their old link (it still works) and get a clean one added here.
    await sql`CREATE TABLE IF NOT EXISTS link_names (
      kind text NOT NULL,
      name text NOT NULL,
      target_id uuid NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (kind, name)
    )`;
    await sql`CREATE INDEX IF NOT EXISTS link_names_target ON link_names (target_id)`;
    const missing = await sql`SELECT g.id, g.name FROM groups g WHERE g.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id) ORDER BY g.created_at`;
    for (const g of missing) {
      const name = await freeGroupName(g.name);
      await sql`INSERT INTO link_names (kind, name, target_id) VALUES ('group', ${name}, ${g.id}) ON CONFLICT DO NOTHING`;
    }
  })().catch(e => { ready = null; throw e; });
  return ready;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const code = n => Array.from({ length: n }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");
export const log = (groupId, userId, action, detail = {}) =>
  sql`INSERT INTO group_log (group_id, user_id, action, detail) VALUES (${groupId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

export const KINDS = { family: "Family", company: "Company", friends: "Friends", other: "Other" };

// A short, readable link from a name: "The Fernandes Family!" -> "the-fernandes-family". Cut at a word, never mid-word.
export function cleanName(name, max = 40, fallback = "family") {
  let s = String(name || "").normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (s.length > max) { const cut = s.slice(0, max); s = cut.includes("-") ? cut.slice(0, cut.lastIndexOf("-")) : cut; }
  return s || fallback;
}
const RESERVED = new Set(["join", "new", "api", "admin"]);
// The first of name, name-2, name-3 ... that no group uses yet (old links and readable names both count).
async function freeGroupName(name) {
  const base = cleanName(name);
  for (let i = 1; i < 200; i++) {
    const n = i === 1 ? base : `${base}-${i}`;
    if (RESERVED.has(n)) continue;
    const taken = (await sql`SELECT 1 FROM groups WHERE slug = ${n} UNION ALL SELECT 1 FROM link_names WHERE kind = 'group' AND name = ${n} LIMIT 1`).length;
    if (!taken) return n;
  }
  return `${base}-${code(5)}`;
}
// The link people see for a group: its readable name when it has one, otherwise its original link.
export async function prettySlug(g) {
  const r = (await sql`SELECT name FROM link_names WHERE kind = 'group' AND target_id = ${g.id} ORDER BY created_at LIMIT 1`)[0];
  return r ? r.name : g.slug;
}

export async function createGroup(name, me, kind = "family") {
  let g = null;
  for (let tries = 0; !g && tries < 3; tries++) {
    const slug = await freeGroupName(name);
    g = (await sql`INSERT INTO groups (slug, name, join_code, created_by, kind) VALUES (${slug}, ${name}, ${code(12)}, ${me.id}, ${KINDS[kind] ? kind : "family"})
      ON CONFLICT (slug) DO NOTHING RETURNING *`)[0];
  }
  if (!g) g = (await sql`INSERT INTO groups (slug, name, join_code, created_by, kind) VALUES (${cleanName(name) + "-" + code(5)}, ${name}, ${code(12)}, ${me.id}, ${KINDS[kind] ? kind : "family"}) RETURNING *`)[0];
  await sql`INSERT INTO link_names (kind, name, target_id) VALUES ('group', ${g.slug}, ${g.id}) ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO group_members (group_id, user_id, role, via, added_by) VALUES (${g.id}, ${me.id}, 'admin', 'created', ${me.id})`;
  await sql`INSERT INTO group_owners (group_id, user_id, how) VALUES (${g.id}, ${me.id}, 'created')`.catch(() => {});
  await log(g.id, me.id, "created", { name });
  return g;
}

// Finds a group by its readable link or its original link. The returned slug is always the readable one.
export async function groupBySlug(slug) {
  const s = String(slug || "").toLowerCase().slice(0, 80);
  const g = (await sql`SELECT g.*, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS pretty
    FROM groups g WHERE g.deleted_at IS NULL AND (g.slug = ${s} OR g.id = (SELECT target_id FROM link_names WHERE kind = 'group' AND name = ${s})) LIMIT 1`)[0];
  if (!g) return null;
  g.oldSlug = g.slug; g.slug = g.pretty; delete g.pretty;
  return g;
}

// The group's owner. Groups made before owners existed get one the first time anyone looks: whoever made the group if
// they're still in it, otherwise the admin who's been in it longest.
export async function ownerOf(g) {
  const r = (await sql`SELECT user_id FROM group_owners WHERE group_id = ${g.id} ORDER BY at DESC, id DESC LIMIT 1`)[0];
  if (r) return String(r.user_id);
  let pick = g.created_by && (await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND user_id = ${g.created_by} AND left_at IS NULL`)[0];
  if (!pick) pick = (await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL ORDER BY (role = 'admin') DESC, joined_at LIMIT 1`)[0];
  if (!pick) return null;
  await sql`INSERT INTO group_owners (group_id, user_id, how) SELECT ${g.id}, ${pick.user_id}, 'initial' WHERE NOT EXISTS (SELECT 1 FROM group_owners WHERE group_id = ${g.id})`;
  return String((await sql`SELECT user_id FROM group_owners WHERE group_id = ${g.id} ORDER BY at DESC, id DESC LIMIT 1`)[0].user_id);
}
export async function transferOwner(g, fromId, toId, how = "handover") {
  await sql`INSERT INTO group_owners (group_id, user_id, from_user, how) VALUES (${g.id}, ${toId}, ${fromId}, ${how})`;
  await sql`UPDATE group_members SET role = 'admin' WHERE group_id = ${g.id} AND user_id = ${toId} AND left_at IS NULL`;
}

export async function memberRow(groupId, userId) {
  return (await sql`SELECT * FROM group_members WHERE group_id = ${groupId} AND user_id = ${userId} AND left_at IS NULL`)[0] || null;
}

export async function addMember(groupId, userId, { via, addedBy, role = "member" }) {
  await sql`INSERT INTO group_members (group_id, user_id, role, via, added_by) VALUES (${groupId}, ${userId}, ${role}, ${via}, ${addedBy})
            ON CONFLICT (group_id, user_id) DO UPDATE SET left_at = NULL,
              role = CASE WHEN group_members.left_at IS NULL THEN group_members.role ELSE EXCLUDED.role END,
              joined_at = CASE WHEN group_members.left_at IS NULL THEN group_members.joined_at ELSE now() END`;
  await log(groupId, userId, "joined", { via });
}

export async function myGroups(userId) {
  return await sql`SELECT g.id, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS slug, g.name, g.kind, m.role,
      (SELECT count(*)::int FROM group_members x WHERE x.group_id = g.id AND x.left_at IS NULL) AS members,
      (SELECT count(*)::int FROM group_events e JOIN contests c ON c.id = e.contest_id WHERE e.group_id = g.id AND e.removed_at IS NULL AND c.deleted_at IS NULL) AS events,
      (SELECT count(*)::int FROM group_events e JOIN contests c ON c.id = e.contest_id WHERE e.group_id = g.id AND e.removed_at IS NULL AND c.deleted_at IS NULL AND c.status = 'open'
         AND NOT EXISTS (SELECT 1 FROM entries en WHERE en.contest_id = c.id AND en.user_id = ${userId} AND en.opt_out = false)) AS waiting
    FROM group_members m JOIN groups g ON g.id = m.group_id
    WHERE m.user_id = ${userId} AND m.left_at IS NULL AND g.deleted_at IS NULL ORDER BY g.created_at`;
}

// Days from today (India time) until the next birthday on this month and day.
export function daysUntil(month, day, now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 3600e3);
  const y = ist.getUTCFullYear();
  const today = Date.UTC(y, ist.getUTCMonth(), ist.getUTCDate());
  let next = Date.UTC(y, month - 1, day);
  if (next < today) next = Date.UTC(y + 1, month - 1, day);
  return { days: Math.round((next - today) / 864e5), year: new Date(next).getUTCFullYear() };
}

// "YYYY-MM-DD" from a date picker → { month, day, year }, or null if it isn't a real past date.
export function parseBirthday(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ""));
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d || y < 1900 || dt > new Date()) return null;
  return { month: mo, day: d, year: y };
}
export const birthdayDate = r => r && r.year && r.month ? `${r.year}-${String(r.month).padStart(2, "0")}-${String(r.day).padStart(2, "0")}` : "";

// Birthdays for a list of people, as "9 Dec", for profile views.
export async function birthdaysFor(ids) {
  if (!ids.length) return {};
  await ensureGroupTables();
  const rows = await sql`SELECT user_id, month, day FROM user_birthdays WHERE user_id = ANY(${ids})`;
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return Object.fromEntries(rows.map(r => [r.user_id, `${r.day} ${M[r.month - 1]}`]));
}

const initials = n => (n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?";

// Who looks after each relative without an account: whoever added them, plus members linked to them in the
// family tree (their parents, children or partner). Only current members count.
export function carersOf(people, relations, memberIds) {
  const members = new Set(memberIds.map(String));
  const out = {};
  for (const p of people) {
    const key = "p:" + p.id, set = new Set();
    if (p.added_by && members.has(String(p.added_by))) set.add(String(p.added_by));
    for (const r of relations) {
      const other = r.a === key ? r.b : r.b === key ? r.a : null;
      if (other && other.startsWith("u:") && members.has(other.slice(2))) set.add(other.slice(2));
    }
    out[p.id] = [...set];
  }
  return out;
}
export async function canCare(g, me, isAdmin, personId) {
  const p = (await sql`SELECT id, added_by, COALESCE(same_as, id) AS root FROM group_people WHERE group_id = ${g.id} AND id::text = ${String(personId)} AND removed_at IS NULL`)[0];
  if (!p) return null;
  if (isAdmin) return p;
  const rel = await sql`SELECT a, b, kind FROM group_relations WHERE group_id = ${g.id} AND (a = ${"p:" + p.id} OR b = ${"p:" + p.id})`;
  const ids = (await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL`).map(r => String(r.user_id));
  return carersOf([p], rel, ids)[p.id].includes(String(me.id)) ? p : null;
}
export async function personWishes(personId) {
  return await sql`SELECT id, url, title, description, image, price, priority, surprise FROM person_wishes
                   WHERE person_id = ${personId} AND removed_at IS NULL ORDER BY surprise ASC, priority DESC, created_at ASC`;
}

// Children and older relatives I look after in my other groups who aren't in this one yet, so they can be added here in one tap.
export async function linkablePeople(g, me) {
  const meNode = "u:" + me.id;
  const rows = await sql`SELECT p.id, COALESCE(p.same_as, p.id) AS root, p.name, p.month, p.day, gr.name AS gname,
      (SELECT r.label FROM group_relations r WHERE r.group_id = p.group_id AND r.kind = 'parent' AND r.a = ${meNode} AND r.b = 'p:' || p.id::text LIMIT 1) AS kid_label,
      (SELECT r.label FROM group_relations r WHERE r.group_id = p.group_id AND r.kind = 'parent' AND r.b = ${meNode} AND r.a = 'p:' || p.id::text LIMIT 1) AS parent_label
    FROM group_people p JOIN groups gr ON gr.id = p.group_id AND gr.deleted_at IS NULL
    JOIN group_members m ON m.group_id = gr.id AND m.user_id = ${me.id} AND m.left_at IS NULL
    WHERE p.removed_at IS NULL AND p.group_id <> ${g.id}
      AND (p.added_by = ${me.id} OR EXISTS (SELECT 1 FROM group_relations r WHERE r.group_id = p.group_id
             AND ((r.a = 'p:' || p.id::text AND r.b = ${meNode}) OR (r.b = 'p:' || p.id::text AND r.a = ${meNode}))))
      AND COALESCE(p.same_as, p.id) NOT IN (SELECT COALESCE(x.same_as, x.id) FROM group_people x WHERE x.group_id = ${g.id} AND x.removed_at IS NULL)
    ORDER BY p.created_at`;
  const seen = new Set(), out = [];
  for (const r of rows) {
    if (seen.has(String(r.root))) continue;
    seen.add(String(r.root));
    out.push({ id: r.id, name: r.name, from: r.gname, rel: r.kid_label || r.parent_label || "",
      birthday: r.month ? { month: r.month, day: r.day } : null });
  }
  return out;
}

// Everything a member sees on the group page. Admins also get invites, the join link, guests and exclusions.
export async function groupView(g, me, mine) {
  const admin = mine.role === "admin";
  // 22 Dec 2026 (speed): queries that don't depend on each other run at the same time (each is a trip to the database).
  const [owner, rows, events, relations, prow, linkable] = await Promise.all([
    ownerOf(g).catch(() => null),
    sql`SELECT u.*, m.role, m.joined_at, b.month, b.day FROM group_members m JOIN users u ON u.id = m.user_id
                         LEFT JOIN user_birthdays b ON b.user_id = u.id
                         WHERE m.group_id = ${g.id} AND m.left_at IS NULL ORDER BY m.joined_at`,
    sql`SELECT c.id, c.slug, c.name, c.status, c.budget, c.exchange_date, c.close_at, c.created_at,
      (SELECT count(*)::int FROM entries e WHERE e.contest_id = c.id AND e.opt_out = false) AS people,
      EXISTS (SELECT 1 FROM entries e WHERE e.contest_id = c.id AND e.user_id = ${me.id} AND e.opt_out = false) AS joined,
      (c.owner_id = ${me.id} OR EXISTS (SELECT 1 FROM contest_organizers co WHERE co.contest_id = c.id AND co.user_id = ${me.id})) AS manage
    FROM group_events ge JOIN contests c ON c.id = ge.contest_id WHERE ge.group_id = ${g.id} AND ge.removed_at IS NULL AND c.deleted_at IS NULL ORDER BY c.created_at DESC`,
    sql`SELECT a, b, kind, label FROM group_relations WHERE group_id = ${g.id}`,
    sql`SELECT id, name, month, day, year, about, added_by, COALESCE(same_as, id) AS root FROM group_people WHERE group_id = ${g.id} AND removed_at IS NULL ORDER BY created_at`,
    (g.kind || "family") === "family" ? linkablePeople(g, me).catch(() => []) : Promise.resolve([])
  ]);
  const ids = rows.map(u => u.id);
  // Wishlists and reservations belong to the person, not the group: they're kept on the first record (root).
  const pids = [...new Set(prow.map(p => p.root))];
  // Who reserved or bought what, from any group or Secret Santa (never shown to the person whose wish it is).
  const [wish, claims, pwish, pclaims] = await Promise.all([
    ids.length ? sql`SELECT id, user_id, url, title, description, image, price, priority, surprise FROM wishlist WHERE user_id = ANY(${ids})
                                      ORDER BY priority DESC, created_at ASC` : [],
    claimsFor(ids, me.id, { groupId: g.id }).catch(() => ({})),
    pids.length ? sql`SELECT id, person_id, url, title, description, image, price, priority, surprise FROM person_wishes
                                        WHERE person_id = ANY(${pids}) AND removed_at IS NULL ORDER BY surprise ASC, priority DESC, created_at ASC` : [],
    pids.length ? claimsFor(pids, me.id, { groupId: g.id }).catch(() => ({})) : {}
  ]);
  const members = rows.map(u => ({
    id: u.id, ...publicProfile(u), initials: initials(u.name), role: u.role, isMe: u.id === me.id, owner: String(u.id) === owner,
    birthday: u.month ? { month: u.month, day: u.day, ...daysUntil(u.month, u.day) } : null,
    wishlist: wish.filter(w => w.user_id === u.id).map(({ user_id, ...w }) => (claims[w.id] ? { ...w, claim: claims[w.id] } : w))
  }));
  // 25 Dec 2026: birthdays suggested by someone else show (marked "suggested") until the person confirms or turns them down.
  const { openDateSuggestions, dayText } = await import("./suggest");
  const sug = await openDateSuggestions(g.id).catch(() => ({ birthdays: {}, anniversaries: {} }));
  for (const m of members) {
    const s = !m.birthday && sug.birthdays["u:" + m.id];
    if (s) m.birthday = { month: s.month, day: s.day, ...daysUntil(s.month, s.day), suggested: s.by, sid: s.id };
  }
  const myKey = "u:" + me.id;
  const asks = [];
  if (sug.birthdays[myKey] && !members.find(m => m.isMe && m.birthday && !m.birthday.suggested)) asks.push({ id: sug.birthdays[myKey].id, kind: "birthday", by: sug.birthdays[myKey].by, text: dayText(sug.birthdays[myKey].month, sug.birthdays[myKey].day) });
  for (const [k, s] of Object.entries(sug.anniversaries)) if (k.split("|").includes(myKey)) asks.push({ id: s.id, kind: "anniversary", by: s.by, text: dayText(s.month, s.day) });
  const care = carersOf(prow, relations, ids);
  const nameOf = Object.fromEntries(rows.map(u => [u.id, u.name]));
  const people = prow.map(p => ({
    id: p.id, name: p.name, initials: initials(p.name), date: birthdayDate(p), about: p.about || "",
    birthday: p.month ? { month: p.month, day: p.day, ...daysUntil(p.month, p.day) }
      : sug.birthdays["p:" + p.id] ? (s => ({ month: s.month, day: s.day, ...daysUntil(s.month, s.day), suggested: s.by, sid: s.id }))(sug.birthdays["p:" + p.id]) : null,
    carers: [...care[p.id]].sort((x, y) => (y === me.id) - (x === me.id)).map(id => id === me.id ? "you" : firstName(nameOf[id] || "") || "Someone"), mine: care[p.id].includes(me.id), canEdit: admin || care[p.id].includes(me.id),
    wishlist: pwish.filter(w => w.person_id === p.root).map(({ person_id, ...w }) => (pclaims[w.id] ? { ...w, claim: pclaims[w.id] } : w))
  }));
  const out = { dateAsks: asks, linkable, group: { slug: g.slug, name: g.name, kind: g.kind || "family", createdAt: g.created_at }, people, relations, me: { id: me.id, role: mine.role, name: me.name, owner: String(me.id) === owner }, owner, members, events };
  // 18 Dec 2026 (Judah): every member can invite, so every member gets the group link.
  out.joinCode = g.join_code;
  if (admin) {
    // People in the group's Secret Santas who aren't members yet. Emails stay private; the server invites them by id.
    const [inv, exc, guests, lastRow] = await Promise.all([
      sql`SELECT id, email, created_at FROM group_invites WHERE group_id = ${g.id} AND accepted_at IS NULL AND revoked_at IS NULL ORDER BY created_at DESC`,
      sql`SELECT a, b FROM group_exclusions WHERE group_id = ${g.id}`,
      sql`SELECT DISTINCT u.id, u.name FROM group_events ge JOIN entries e ON e.contest_id = ge.contest_id JOIN users u ON u.id = e.user_id
                           JOIN contests c ON c.id = ge.contest_id
                           WHERE ge.group_id = ${g.id} AND ge.removed_at IS NULL AND c.deleted_at IS NULL AND u.name <> ''
                             AND NOT EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = ${g.id} AND m.user_id = u.id AND m.left_at IS NULL)
                             AND NOT EXISTS (SELECT 1 FROM group_invites i WHERE i.group_id = ${g.id} AND i.email = u.email AND i.accepted_at IS NULL AND i.revoked_at IS NULL)`,
      events[0] ? sql`SELECT budget, rules, exchange_place FROM contests WHERE id = ${events[0].id}` : []
    ]);
    out.invites = inv; out.exclusions = exc.map(r => [r.a, r.b]); out.guests = guests;
    const last = lastRow[0] || null;
    out.lastSettings = last ? { budget: last.budget, rules: last.rules, place: last.exchange_place } : null;
  }
  return out;
}

export async function sendInvite(g, inviter, email, origin) {
  const open = await sql`SELECT id FROM group_invites WHERE group_id = ${g.id} AND email = ${email} AND accepted_at IS NULL AND revoked_at IS NULL`;
  for (const o of open) await sql`UPDATE group_invites SET revoked_at = now() WHERE id = ${o.id}`; // a fresh link replaces the old one
  const token = newToken();
  await sql`INSERT INTO group_invites (group_id, email, token_hash, invited_by) VALUES (${g.id}, ${email}, ${hashToken(token)}, ${inviter.id})`;
  const who = inviter.name || "Someone in your family";
  const res = await sendEmail({ to: email, ...(await tmail("group_invite", { inviter: who, group: g.name }, `${origin}/g/join/${token}`)) });
  await log(g.id, inviter.id, "invited", { email, sent: res.ok });
  return res;
}

// Tells members who haven't joined yet that a new Secret Santa has started in the group.
export async function announceEvent(g, contest, by, origin) {
  const people = await sql`SELECT u.name, u.email FROM group_members m JOIN users u ON u.id = m.user_id
                           WHERE m.group_id = ${g.id} AND m.left_at IS NULL AND u.id <> ${by.id}
                             AND NOT EXISTS (SELECT 1 FROM entries e WHERE e.contest_id = ${contest.id} AND e.user_id = u.id)`;
  let sent = 0;
  for (const p of people) {
    const r = await sendEmail({ to: p.email, ...(await tmail("group_event", { admin: by.name || "Your group admin", group: g.name, contest: contest.name, budget: contest.budget || "" }, `${origin}/c/${contest.slug}`)) });
    if (r.ok) sent++;
    await sleep(600);
  }
  return sent;
}

// Group rules for a draw: exclusions from every group the Secret Santa belongs to, and the pairs from the
// group's previous Secret Santa, which the draw tries to avoid so nobody gets the same person two years running.
export async function groupDrawRules(contestId) {
  await ensureGroupTables();
  const excl = (await sql`SELECT x.a, x.b FROM group_exclusions x JOIN group_events ge ON ge.group_id = x.group_id WHERE ge.contest_id = ${contestId} AND ge.removed_at IS NULL`)
    .map(r => [String(r.a), String(r.b)]);
  const prev = (await sql`SELECT c.id FROM group_events ge JOIN group_events other ON other.group_id = ge.group_id AND other.contest_id <> ge.contest_id AND other.removed_at IS NULL
                          JOIN contests c ON c.id = other.contest_id
                          WHERE ge.contest_id = ${contestId} AND ge.removed_at IS NULL AND c.deleted_at IS NULL AND c.locked_at IS NOT NULL
                          ORDER BY c.locked_at DESC LIMIT 1`)[0];
  const avoid = [];
  if (prev) {
    const rows = await sql`SELECT user_id, match_cipher FROM entries WHERE contest_id = ${prev.id} AND match_cipher IS NOT NULL`;
    for (const r of rows) { try { avoid.push([String(r.user_id), String(openMatch(r.match_cipher))]); } catch {} }
  }
  return { exclusions: excl, avoid };
}

// Daily: email group members about birthdays coming up in the next 14 days. Once per person, per group, per year.
export async function birthdayReminders(origin) {
  await ensureGroupTables();
  const rows = [
    ...(await sql`SELECT g.id AS gid, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS slug, g.name AS gname, u.id AS uid, u.name, b.month, b.day, true AS member
                  FROM user_birthdays b JOIN users u ON u.id = b.user_id
                  JOIN group_members m ON m.user_id = u.id AND m.left_at IS NULL JOIN groups g ON g.id = m.group_id AND g.deleted_at IS NULL`),
    ...(await sql`SELECT g.id AS gid, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS slug, g.name AS gname, p.id AS uid, p.name, p.month, p.day, false AS member
                  FROM group_people p JOIN groups g ON g.id = p.group_id AND g.deleted_at IS NULL
                  WHERE p.removed_at IS NULL AND p.month IS NOT NULL`)
  ];
  let sent = 0;
  for (const r of rows) {
    const { days, year } = daysUntil(r.month, r.day);
    if (days < 1 || days > 14) continue;
    const when = new Date(Date.UTC(2000, r.month - 1, r.day)).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
    const mail = await tmail(r.member ? "birthday_member" : "birthday_relative",
      { person: firstName(r.name), fullname: r.name, group: r.gname, when, days: days === 1 ? "tomorrow" : `in ${days} days` },
      r.member ? `${origin}/g/${r.slug}?p=${r.uid}` : `${origin}/g/${r.slug}?view=calendar`);
    if (!mail) continue; // turned off by the super organizer
    const key = `bday-${r.gid}-${r.uid}-${year}`;
    const fresh = await sql`INSERT INTO notify_log (key, at) VALUES (${key}, now()) ON CONFLICT (key) DO NOTHING RETURNING key`;
    if (!fresh.length) continue;
    const others = await sql`SELECT u.email FROM group_members m JOIN users u ON u.id = m.user_id
                             WHERE m.group_id = ${r.gid} AND m.left_at IS NULL AND u.id <> ${r.uid} AND u.notify = true`;
    for (const o of others) {
      const res = await sendEmail({ to: o.email, ...mail });
      if (res.ok) sent++;
      await sleep(600);
    }
  }
  return sent;
}

// ---------- Family tree ----------
// Links are "parent" (a is the parent of b) and "spouse". The label keeps the words used: son, daughter or child
// describe b; father, mother or parent describe a.
// Grandparents, grandchildren, siblings and cousins all follow from these two.
export async function validNode(g, node) {
  const [t, id] = String(node || "").split(":");
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return false;
  if (t === "u") return !!(await sql`SELECT 1 FROM group_members WHERE group_id = ${g.id} AND user_id = ${id} AND left_at IS NULL`).length;
  if (t === "p") return !!(await sql`SELECT 1 FROM group_people WHERE group_id = ${g.id} AND id = ${id} AND removed_at IS NULL`).length;
  return false;
}

export async function relate(g, me, isAdmin, { a, b, kind, label }) {
  if (!["parent", "spouse"].includes(kind)) return "Pick a relationship.";
  if (a === b) return "Pick two different people.";
  if (!isAdmin && a !== `u:${me.id}` && b !== `u:${me.id}`) return "You can only add links that include you. A group admin can add others.";
  if (!(await validNode(g, a)) || !(await validNode(g, b))) return "Pick people from this group.";
  const rel = await sql`SELECT a, b, kind FROM group_relations WHERE group_id = ${g.id}`;
  if (kind === "parent") {
    if (rel.filter(r => r.kind === "parent" && r.b === b).length >= 2) return "Someone can have at most two parents in the tree.";
    // No loops: the parent can't already be a descendant of the child.
    const kids = n => rel.filter(r => r.kind === "parent" && r.a === n).map(r => r.b);
    const seen = new Set(), stack = [b];
    while (stack.length) { const n = stack.pop(); if (n === a) return "That would make someone their own ancestor."; if (!seen.has(n)) { seen.add(n); stack.push(...kids(n)); } }
  }
  const [x, y] = kind === "spouse" ? [a, b].sort() : [a, b];
  const word = kind === "parent" ? (["son", "daughter", "child", "father", "mother", "parent"].includes(label) ? label : "child") : "";
  await sql`INSERT INTO group_relations (group_id, a, b, kind, label, set_by) VALUES (${g.id}, ${x}, ${y}, ${kind}, ${word}, ${me.id})
            ON CONFLICT (group_id, a, b, kind) DO UPDATE SET label = EXCLUDED.label`;
  await log(g.id, me.id, "relate", { a: x, b: y, kind, label: word });
  return null;
}

export async function unrelate(g, me, isAdmin, { a, b, kind }) {
  if (!isAdmin && a !== `u:${me.id}` && b !== `u:${me.id}`) return "You can only remove links that include you.";
  const [x, y] = kind === "spouse" ? [a, b].sort() : [a, b];
  await sql`DELETE FROM group_relations WHERE group_id = ${g.id} AND a = ${x} AND b = ${y} AND kind = ${kind}`;
  await log(g.id, me.id, "unrelate", { a: x, b: y, kind });
  return null;
}
