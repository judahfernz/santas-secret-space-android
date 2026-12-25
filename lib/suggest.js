// 25 Dec 2026 (Judah): family members help each other out.
// 1. Suggested dates: anyone in a group can suggest a birthday for someone who hasn't added theirs, or an anniversary
//    for a couple (linked as "married to" in the tree) who haven't. It shows as "suggested" until the person (or either
//    partner, or for a relative without an account the people who look after them) confirms it or says it's not right.
//    Confirming only ever fills an empty date: nothing that's already saved is changed.
// 2. Secret gift ideas: anyone can suggest a gift for someone. The person it's for never sees it (not here, not on
//    their wishlist); everyone else in the group can, and can reserve it or mark it bought.
// 3. Chip in together: anyone can put a gift forward and ask others to join in. People tap "I'm in"; the person who
//    put it forward sees how many joined (and each share, if there's a price) and decides to go ahead.
// New tables only. Nothing is ever deleted: removing sets removed_at, leaving sets left_at, and every step is logged.
import { sql, firstName } from "./db";

let ready;
export function ensureSuggestTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS date_suggestions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL,
      kind text NOT NULL,
      subject text NOT NULL,
      partner text,
      month int NOT NULL,
      day int NOT NULL,
      year int,
      suggested_by uuid NOT NULL,
      status text NOT NULL DEFAULT 'open',
      decided_by uuid,
      decided_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS gift_ideas (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL,
      subject text NOT NULL,
      title text NOT NULL,
      url text NOT NULL DEFAULT '',
      price text NOT NULL DEFAULT '',
      note text NOT NULL DEFAULT '',
      wish_id uuid,
      added_by uuid NOT NULL,
      together boolean NOT NULL DEFAULT false,
      max_people int,
      status text NOT NULL DEFAULT 'idea',
      claimed_by uuid,
      decided_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz,
      removed_by uuid
    )`;
    await sql`CREATE TABLE IF NOT EXISTS gift_idea_joins (
      id bigserial PRIMARY KEY,
      idea_id uuid NOT NULL,
      user_id uuid NOT NULL,
      joined_at timestamptz NOT NULL DEFAULT now(),
      left_at timestamptz
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS gift_idea_joins_on ON gift_idea_joins (idea_id, user_id) WHERE left_at IS NULL`;
    await sql`CREATE TABLE IF NOT EXISTS suggest_log (
      id bigserial PRIMARY KEY,
      group_id uuid,
      user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export const slog = (groupId, userId, action, detail = {}) =>
  sql`INSERT INTO suggest_log (group_id, user_id, action, detail) VALUES (${groupId}, ${userId}, ${action}, ${JSON.stringify(detail)})`.catch(() => {});

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayText = (m, d) => `${d} ${MON[m - 1]}`;
const pairKey = (a, b) => [a, b].sort().join("|");
const nameFirst = n => firstName(n || "") || "Someone";

// "YYYY-MM-DD" or { month, day, year }: a real calendar date, or null.
export function parseDate(v) {
  let y = null, m, d;
  if (typeof v === "string") { const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim()); if (!x) return null; [y, m, d] = [Number(x[1]), Number(x[2]), Number(x[3])]; }
  else if (v && typeof v === "object") { y = v.year ? Number(v.year) : null; m = Number(v.month); d = Number(v.day); }
  else return null;
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const probe = new Date(Date.UTC(y || 2000, m - 1, d));
  if (probe.getUTCMonth() !== m - 1) return null;
  if (y && (y < 1900 || y > new Date().getUTCFullYear())) y = null;
  return { month: m, day: d, year: y };
}

// The open suggestions in a group, newest first, for the group page: { birthdays: {key: s}, anniversaries: {pair: s} }.
export async function openDateSuggestions(groupId) {
  await ensureSuggestTables();
  const rows = await sql`SELECT s.*, u.name AS by_name FROM date_suggestions s LEFT JOIN users u ON u.id = s.suggested_by
                         WHERE s.group_id = ${groupId} AND s.status = 'open' ORDER BY s.created_at DESC`;
  const birthdays = {}, anniversaries = {};
  for (const r of rows) {
    const s = { id: r.id, month: r.month, day: r.day, year: r.year, by: nameFirst(r.by_name), byId: String(r.suggested_by) };
    if (r.kind === "birthday") birthdays[r.subject] = birthdays[r.subject] || s;
    else anniversaries[pairKey(r.subject, r.partner)] = anniversaries[pairKey(r.subject, r.partner)] || s;
  }
  return { birthdays, anniversaries };
}

// Is this node (u:<id> member or p:<id> relative) in the group? Returns { kind, id, name, month } or null.
async function nodeIn(g, key) {
  const [t, id] = String(key || "").split(":");
  if (!id) return null;
  if (t === "u") {
    const r = (await sql`SELECT u.id, u.name, b.month FROM group_members m JOIN users u ON u.id = m.user_id LEFT JOIN user_birthdays b ON b.user_id = u.id
                         WHERE m.group_id = ${g.id} AND m.user_id::text = ${id} AND m.left_at IS NULL`)[0];
    return r ? { kind: "u", id: String(r.id), name: r.name, month: r.month } : null;
  }
  if (t === "p") {
    const r = (await sql`SELECT id, name, month FROM group_people WHERE group_id = ${g.id} AND id::text = ${id} AND removed_at IS NULL`)[0];
    return r ? { kind: "p", id: String(r.id), name: r.name, month: r.month } : null;
  }
  return null;
}

async function isSpousePair(g, a, b) {
  return (await sql`SELECT 1 FROM group_relations WHERE group_id = ${g.id} AND kind = 'spouse' AND ((a = ${a} AND b = ${b}) OR (a = ${b} AND b = ${a}))`).length > 0;
}

export async function suggestDate(g, me, { kind, subject, partner, date }, notify) {
  await ensureSuggestTables();
  const dt = parseDate(date);
  if (!dt) return { error: "Pick a date." };
  const who = await nodeIn(g, subject);
  if (!who) return { error: "That person isn’t in this group." };
  if (kind === "birthday") {
    if (subject === `u:${me.id}`) return { error: "Add your own birthday in your profile." };
    if (who.month) return { error: `${nameFirst(who.name)} already has a birthday saved.` };
  } else if (kind === "anniversary") {
    const other = await nodeIn(g, partner);
    if (!other || who.kind !== "u" || other.kind !== "u") return { error: "Anniversaries are for couples who both have an account." };
    if (!(await isSpousePair(g, subject, partner))) return { error: "Link them as “married to” in the family tree first." };
    if (subject === `u:${me.id}` || partner === `u:${me.id}`) return { error: "Add your own anniversary in your profile." };
    const has = await sql`SELECT 1 FROM user_anniversaries WHERE user_id::text = ANY(${[who.id, other.id]})`.catch(() => []);
    if (has.length) return { error: "That anniversary is already saved." };
  } else return { error: "Pick birthday or anniversary." };
  const row = (await sql`INSERT INTO date_suggestions (group_id, kind, subject, partner, month, day, year, suggested_by)
                         VALUES (${g.id}, ${kind}, ${subject}, ${kind === "anniversary" ? partner : null}, ${dt.month}, ${dt.day}, ${dt.year}, ${me.id}) RETURNING id`)[0];
  await slog(g.id, me.id, "date-suggested", { id: row.id, kind, subject, partner: partner || null, month: dt.month, day: dt.day, year: dt.year });
  // Tell the person (or both partners) so they can confirm it.
  const to = kind === "birthday" ? (who.kind === "u" ? [who.id] : []) : [subject, partner].map(k => k.slice(2));
  for (const uid of to) {
    await notify(uid, { title: kind === "birthday" ? `🎂 Is your birthday ${dayText(dt.month, dt.day)}?` : `💍 Is your anniversary ${dayText(dt.month, dt.day)}?`,
      line: `${nameFirst(me.name)} suggested it in ${g.name}. Tap to confirm or fix it.` }).catch(() => {});
  }
  return { ok: true };
}

// Confirm or turn down a suggestion. Only the person, either partner, or (for a relative) the people who look after them.
export async function decideDate(g, me, isAdmin, { id, ok }, canCare) {
  await ensureSuggestTables();
  const s = (await sql`SELECT * FROM date_suggestions WHERE id::text = ${String(id)} AND group_id = ${g.id}`)[0];
  if (!s) return { error: "That suggestion isn’t there anymore." };
  if (s.status !== "open") return { error: "That suggestion was already answered." };
  const mine = `u:${me.id}`;
  let allowed = s.subject === mine || s.partner === mine;
  if (!allowed && s.kind === "birthday" && s.subject.startsWith("p:")) allowed = await canCare(g, me, isAdmin, s.subject.slice(2));
  if (!allowed) return { error: s.kind === "birthday" ? "Only that person can confirm their birthday." : "Only the couple can confirm their anniversary." };
  if (ok) {
    // Fill an empty date only. If one was saved in the meantime, it stays as it is.
    if (s.kind === "birthday" && s.subject.startsWith("u:")) {
      await sql`INSERT INTO user_birthdays (user_id, month, day, year) VALUES (${s.subject.slice(2)}, ${s.month}, ${s.day}, ${s.year}) ON CONFLICT (user_id) DO NOTHING`;
    } else if (s.kind === "birthday") {
      await sql`UPDATE group_people SET month = ${s.month}, day = ${s.day}, year = ${s.year} WHERE id::text = ${s.subject.slice(2)} AND group_id = ${g.id} AND month IS NULL`;
    } else {
      const { ensureAnniversaryTables } = await import("./anniversary");
      await ensureAnniversaryTables();
      await sql`INSERT INTO user_anniversaries (user_id, month, day, year) VALUES (${me.id}, ${s.month}, ${s.day}, ${s.year}) ON CONFLICT (user_id) DO NOTHING`;
      await sql`INSERT INTO anniversary_log (user_id, action, month, day, year) VALUES (${me.id}, 'confirmed-suggestion', ${s.month}, ${s.day}, ${s.year})`;
    }
    // Any other open suggestions for the same date are answered by this one.
    await sql`UPDATE date_suggestions SET status = 'answered', decided_by = ${me.id}, decided_at = now()
              WHERE group_id = ${g.id} AND kind = ${s.kind} AND subject = ${s.subject} AND status = 'open' AND id <> ${s.id}`;
    await sql`UPDATE date_suggestions SET status = 'confirmed', decided_by = ${me.id}, decided_at = now() WHERE id = ${s.id}`;
    if (s.kind === "anniversary") await sql`UPDATE date_suggestions SET status = 'answered', decided_by = ${me.id}, decided_at = now()
              WHERE group_id = ${g.id} AND kind = 'anniversary' AND status = 'open' AND ((subject = ${s.partner} AND partner = ${s.subject}))`;
  } else {
    await sql`UPDATE date_suggestions SET status = 'not-right', decided_by = ${me.id}, decided_at = now() WHERE id = ${s.id}`;
  }
  await slog(g.id, me.id, ok ? "date-confirmed" : "date-not-right", { id: s.id, kind: s.kind, subject: s.subject });
  return { ok: true };
}

// ---------- Secret gift ideas and chipping in ----------
const shareOf = (price, n) => {
  const m = /([\d][\d,.\s]*)/.exec(String(price || "")); if (!m || !n) return "";
  const v = Number(m[1].replace(/[,\s]/g, "")); if (!(v > 0)) return "";
  const each = v / n; const cur = String(price).replace(m[1], "").trim();
  const num = each >= 100 ? Math.ceil(each).toLocaleString("en") : (Math.ceil(each * 100) / 100).toLocaleString("en");
  return cur ? (/^[^\d\s]+$/.test(cur) && String(price).trim().startsWith(cur) ? `${cur}${num}` : `${num} ${cur}`) : num;
};

// Everything the viewer may see about this person's hidden ideas. The person themselves gets nothing at all.
export async function ideasFor(g, me, subject) {
  await ensureSuggestTables();
  if (subject === `u:${me.id}`) return [];
  const rows = await sql`SELECT i.*, a.name AS by_name, c.name AS claim_name FROM gift_ideas i
                         LEFT JOIN users a ON a.id = i.added_by LEFT JOIN users c ON c.id = i.claimed_by
                         WHERE i.group_id = ${g.id} AND i.subject = ${subject} AND i.removed_at IS NULL ORDER BY i.together DESC, i.created_at DESC`;
  if (!rows.length) return [];
  const joins = await sql`SELECT j.idea_id, j.user_id, u.name FROM gift_idea_joins j JOIN users u ON u.id = j.user_id
                          WHERE j.idea_id = ANY(${rows.map(r => r.id)}) AND j.left_at IS NULL ORDER BY j.joined_at`;
  return rows.map(r => {
    const js = joins.filter(j => String(j.idea_id) === String(r.id));
    const n = js.length;
    return {
      id: r.id, title: r.title, url: r.url, price: r.price, note: r.note, fromWish: !!r.wish_id,
      by: String(r.added_by) === String(me.id) ? "you" : nameFirst(r.by_name), mine: String(r.added_by) === String(me.id),
      together: r.together, maxPeople: r.max_people, status: r.status,
      claim: r.claimed_by ? { by: String(r.claimed_by) === String(me.id) ? "you" : nameFirst(r.claim_name), mine: String(r.claimed_by) === String(me.id) } : null,
      people: js.map(j => (String(j.user_id) === String(me.id) ? "You" : nameFirst(j.name))), count: n, joined: js.some(j => String(j.user_id) === String(me.id)),
      share: shareOf(r.price, n), full: !!(r.max_people && n >= r.max_people), at: r.created_at
    };
  });
}

// A count of open chip-ins in the group the viewer could join (not for themselves), for the Home screen.
export async function openChipIns(g, me) {
  await ensureSuggestTables();
  return sql`SELECT i.id, i.title, i.subject, i.price, (SELECT count(*)::int FROM gift_idea_joins j WHERE j.idea_id = i.id AND j.left_at IS NULL) AS n,
               EXISTS (SELECT 1 FROM gift_idea_joins j WHERE j.idea_id = i.id AND j.user_id = ${me.id} AND j.left_at IS NULL) AS joined
             FROM gift_ideas i WHERE i.group_id = ${g.id} AND i.removed_at IS NULL AND i.together AND i.status = 'idea' AND i.subject <> ${`u:${me.id}`}
             ORDER BY i.created_at DESC LIMIT 20`;
}

const clip = (v, n) => String(v ?? "").trim().slice(0, n);
const httpUrl = v => { const s = clip(v, 1000); return /^https?:\/\//i.test(s) ? s : ""; };

export async function addIdea(g, me, b, notify) {
  await ensureSuggestTables();
  const who = await nodeIn(g, b.subject);
  if (!who) return { error: "That person isn’t in this group." };
  if (b.subject === `u:${me.id}`) return { error: "Ideas for yourself go on your own wishlist." };
  let title = clip(b.title, 200), url = httpUrl(b.url), price = clip(b.price, 40), wishId = null;
  // Putting one of their own wishes forward to chip in on.
  if (b.wishId) {
    const w = who.kind === "u"
      ? (await sql`SELECT id, title, url, price FROM wishlist WHERE id::text = ${String(b.wishId)} AND user_id::text = ${who.id}`)[0]
      : (await sql`SELECT id, title, url, price FROM person_wishes WHERE id::text = ${String(b.wishId)} AND removed_at IS NULL`)[0];
    if (!w) return { error: "That wish isn’t on their list anymore." };
    wishId = w.id; title = title || clip(w.title, 200) || "A wish from their list"; url = url || w.url || ""; price = price || clip(w.price, 40);
    const dup = (await sql`SELECT 1 FROM gift_ideas WHERE wish_id = ${w.id} AND together AND removed_at IS NULL AND status <> 'cancelled'`)[0];
    if (dup) return { error: "Someone already asked people to chip in on that wish. Join theirs instead." };
  }
  if (!title) return { error: "Say what the gift is." };
  const together = b.together === true || !!wishId;
  const max = together && Number(b.maxPeople) >= 2 && Number(b.maxPeople) <= 50 ? Math.floor(Number(b.maxPeople)) : null;
  const r = (await sql`INSERT INTO gift_ideas (group_id, subject, title, url, price, note, wish_id, added_by, together, max_people)
                       VALUES (${g.id}, ${b.subject}, ${title}, ${url}, ${price}, ${clip(b.note, 300)}, ${wishId}, ${me.id}, ${together}, ${max}) RETURNING id`)[0];
  if (together) await sql`INSERT INTO gift_idea_joins (idea_id, user_id) VALUES (${r.id}, ${me.id}) ON CONFLICT DO NOTHING`;
  await slog(g.id, me.id, together ? "chipin-started" : "idea-added", { id: r.id, subject: b.subject, title, wishId });
  if (together) await tellGroup(g, me, b.subject, who, { title: `🤝 Chip in for ${nameFirst(who.name)}?`, line: `${nameFirst(me.name)} wants to go in on “${title}”${price ? ` (${price})` : ""}. Tap to join.` }, notify);
  return { ok: true, id: r.id };
}

// Everyone in the group except the person the gift is for (and whoever did it).
async function tellGroup(g, me, subject, who, msg, notify) {
  const ids = (await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL`).map(r => String(r.user_id))
    .filter(id => id !== String(me.id) && `u:${id}` !== subject);
  for (const uid of ids) { await notify(uid, msg).catch(() => {}); }
}

// Reserve / bought / release a single idea; start, join, leave, go ahead, cancel a chip-in; remove an idea.
export async function ideaAction(g, me, isAdmin, b, { notify, setClaim }) {
  await ensureSuggestTables();
  const i = (await sql`SELECT * FROM gift_ideas WHERE id::text = ${String(b.id)} AND group_id = ${g.id} AND removed_at IS NULL`)[0];
  if (!i) return { error: "That idea isn’t there anymore." };
  if (i.subject === `u:${me.id}`) return { error: "That’s a surprise for you. No peeking!" };
  const mine = String(i.added_by) === String(me.id);
  const who = await nodeIn(g, i.subject);
  const nm = nameFirst(who && who.name);
  const a = b.action;
  const done = async (action, detail = {}) => { await slog(g.id, me.id, action, { id: i.id, ...detail }); return { ok: true }; };
  if (a === "ideaRemove") {
    if (!mine && !isAdmin) return { error: "Only the person who added it, or an admin, can remove it." };
    await sql`UPDATE gift_ideas SET removed_at = now(), removed_by = ${me.id}, updated_at = now() WHERE id = ${i.id}`;
    return done("idea-removed");
  }
  if (a === "reserve" || a === "bought" || a === "release") {
    if (i.together && i.status === "idea") return { error: "People are chipping in on this one. Join in instead." };
    if (i.claimed_by && String(i.claimed_by) !== String(me.id)) return { error: "Someone else has this one." };
    if (a === "release") await sql`UPDATE gift_ideas SET claimed_by = NULL, status = 'idea', updated_at = now() WHERE id = ${i.id} AND claimed_by = ${me.id}`;
    else await sql`UPDATE gift_ideas SET claimed_by = ${me.id}, status = ${a === "bought" ? "bought" : "reserved"}, updated_at = now() WHERE id = ${i.id} AND (claimed_by IS NULL OR claimed_by = ${me.id})`;
    return done("idea-" + a);
  }
  if (a === "together") {
    if (!mine) return { error: "Only the person who added it can ask others to chip in." };
    if (i.claimed_by) return { error: "Someone has already reserved it." };
    const max = Number(b.maxPeople) >= 2 && Number(b.maxPeople) <= 50 ? Math.floor(Number(b.maxPeople)) : null;
    await sql`UPDATE gift_ideas SET together = true, max_people = ${max}, updated_at = now() WHERE id = ${i.id}`;
    await sql`INSERT INTO gift_idea_joins (idea_id, user_id) VALUES (${i.id}, ${me.id}) ON CONFLICT DO NOTHING`;
    await tellGroup(g, me, i.subject, who, { title: `🤝 Chip in for ${nm}?`, line: `${nameFirst(me.name)} wants to go in on “${i.title}”${i.price ? ` (${i.price})` : ""}. Tap to join.` }, notify);
    return done("chipin-started");
  }
  if (a === "join" || a === "leave") {
    if (!i.together) return { error: "This one isn’t a chip-in." };
    if (i.status !== "idea") return { error: i.status === "cancelled" ? "This chip-in was called off." : "This chip-in is already decided." };
    if (a === "join") {
      const n = (await sql`SELECT count(*)::int AS n FROM gift_idea_joins WHERE idea_id = ${i.id} AND left_at IS NULL`)[0].n;
      if (i.max_people && n >= i.max_people) return { error: "It’s full: enough people are in already." };
      try { await sql`INSERT INTO gift_idea_joins (idea_id, user_id) VALUES (${i.id}, ${me.id})`; } catch { return { ok: true }; }
      if (!mine) await notify(String(i.added_by), { title: `🤝 ${nameFirst(me.name)} is in`, line: `${n + 1} ${n + 1 === 1 ? "person" : "people"} in on “${i.title}” for ${nm}.` }).catch(() => {});
      return done("chipin-joined", { people: n + 1 });
    }
    if (mine) return { error: "You started it. Call it off instead if you’re out." };
    await sql`UPDATE gift_idea_joins SET left_at = now() WHERE idea_id = ${i.id} AND user_id = ${me.id} AND left_at IS NULL`;
    return done("chipin-left");
  }
  if (a === "go" || a === "cancel" || a === "chipBought") {
    if (!mine) return { error: "Only the person who started it can decide." };
    if (a === "cancel") {
      await sql`UPDATE gift_ideas SET status = 'cancelled', decided_at = now(), updated_at = now() WHERE id = ${i.id}`;
      const ppl = (await sql`SELECT user_id FROM gift_idea_joins WHERE idea_id = ${i.id} AND left_at IS NULL AND user_id <> ${me.id}`).map(r => String(r.user_id));
      for (const uid of ppl) await notify(uid, { title: "🤝 Chip-in called off", line: `${nameFirst(me.name)} called off “${i.title}” for ${nm}.` }).catch(() => {});
      return done("chipin-cancelled");
    }
    if (a === "chipBought") {
      await sql`UPDATE gift_ideas SET status = 'bought', claimed_by = ${me.id}, updated_at = now() WHERE id = ${i.id}`;
      if (i.wish_id && setClaim) await setClaim({ wishId: i.wish_id, me, groupId: g.id, status: "bought" }).catch(() => {});
      return done("chipin-bought");
    }
    if (i.status !== "idea") return { error: "This chip-in is already decided." };
    const ppl = await sql`SELECT j.user_id FROM gift_idea_joins j WHERE j.idea_id = ${i.id} AND j.left_at IS NULL`;
    // A wish from their list is reserved too, so nobody else buys it.
    if (i.wish_id && setClaim) {
      const r = await setClaim({ wishId: i.wish_id, me, groupId: g.id, status: "reserved" });
      if (r && r.error) return { error: r.error };
    }
    await sql`UPDATE gift_ideas SET status = 'reserved', claimed_by = ${me.id}, decided_at = now(), updated_at = now() WHERE id = ${i.id}`;
    const share = shareOf(i.price, ppl.length);
    for (const p of ppl) if (String(p.user_id) !== String(me.id)) await notify(String(p.user_id), { title: `🎁 It’s on: “${i.title}”`, line: `${ppl.length} of you are getting it for ${nm}${share ? `, about ${share} each` : ""}.` }).catch(() => {});
    return done("chipin-go", { people: ppl.length });
  }
  return { error: "Unknown action." };
}
