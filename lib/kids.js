import { sql, firstName } from "./db";
import { localNow, addDays, validTz } from "./games/engine";
import { KID_GAMES, gameById, bandOf, LEVELS, cardSize, STARS } from "./kidgames";

// Santa's Little Helpers (14 Dec 2026): a kids' corner in each family group. One short Christmas game a day that
// practises a real habit, played on a grown-up's phone. Children never get accounts: a child is a small profile
// that belongs to the grown-ups who care for them ("carers") and lives in the group. Stars fill a Nice List card;
// a full card unwraps a present the carers chose. Real-life missions earn extra stars only when a carer taps
// "We did it". Only a first name, birth month, a picture friend and the stars are kept: no photos, voice or
// contact of any kind. Everything lives in new tables; nothing existing changes. Every change is logged.

let ready;
export function ensureKidTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS kid_profiles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      name text NOT NULL,
      birth_ym text NOT NULL DEFAULT '',
      band text NOT NULL DEFAULT '',
      face text NOT NULL DEFAULT 'deer',
      carers uuid[] NOT NULL DEFAULT '{}',
      routine jsonb NOT NULL DEFAULT '[]',
      hidden boolean NOT NULL DEFAULT false,
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      deleted_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS kid_plays (
      kid_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
      game text NOT NULL,
      day date NOT NULL,
      stars int NOT NULL DEFAULT 0,
      bonus int NOT NULL DEFAULT 0,
      level int NOT NULL DEFAULT 1,
      played_by uuid REFERENCES users(id) ON DELETE SET NULL,
      at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (kid_id, game, day)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS kid_missions (
      kid_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
      day date NOT NULL,
      key text NOT NULL,
      text text NOT NULL,
      stars int NOT NULL DEFAULT 2,
      done_by uuid REFERENCES users(id) ON DELETE SET NULL,
      done_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (kid_id, day, key)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS kid_rewards (
      kid_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
      card int NOT NULL,
      text text NOT NULL DEFAULT '',
      url text NOT NULL DEFAULT '',
      set_by uuid REFERENCES users(id) ON DELETE SET NULL,
      set_at timestamptz NOT NULL DEFAULT now(),
      unwrapped_at timestamptz,
      PRIMARY KEY (kid_id, card)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS kid_stickers (
      kid_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
      sticker text NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (kid_id, sticker)
    )`;
    // 14 Dec 2026: a helper can be the same child as someone already in the family ("p:<person root>" for a relative
    // without an account, "u:<user id>" for a young member), so nobody has to add the same child twice.
    await sql`ALTER TABLE kid_profiles ADD COLUMN IF NOT EXISTS person_ref text`;
    await sql`CREATE TABLE IF NOT EXISTS kid_log (
      id bigserial PRIMARY KEY,
      kid_id uuid,
      group_id uuid,
      user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })();
  return ready;
}

export const klog = (kidId, groupId, userId, action, detail = {}) =>
  sql`INSERT INTO kid_log (kid_id, group_id, user_id, action, detail) VALUES (${kidId}, ${groupId}, ${userId}, ${action}, ${JSON.stringify(detail)})`;

export const FACES = ["deer", "bear", "penguin", "bunny", "fox", "owl", "snowman", "elf", "star", "cat", "puppy", "lion"];
export const cleanKidName = s => String(s || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
export const validYm = s => /^20\d\d-(0[1-9]|1[0-2])$/.test(String(s || "")) ? s : "";
export const today = tz => localNow(validTz(tz) ? tz : "Asia/Kolkata").date;

const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const dayNo = iso => Math.floor(Date.parse(iso + "T00:00:00Z") / 864e5);

// The band a child plays in: chosen by the carers, else from the birth month (under 3: "little", else "big").
export function kidBand(k, day) { return k.band || bandOf(k.birth_ym, day); }

// Today's job: the same for the whole day, different for each child, cycling through every game of their band.
export function todaysGame(k, day) {
  const list = KID_GAMES.filter(g => g.bands.includes(kidBand(k, day)));
  return list[(dayNo(day) + hash(k.id)) % list.length];
}

// Where a total number of stars sits on the cards: card 1 holds 25, then 5 more each, up to 50.
export function cardOf(total) {
  let n = 1, left = total;
  while (left >= cardSize(n)) { left -= cardSize(n); n++; }
  return { card: n, have: left, size: cardSize(n), done: n - 1 };
}
export const levelOf = done => LEVELS[Math.min(done, LEVELS.length - 1)];

export async function kidsOf(groupId) {
  return await sql`SELECT * FROM kid_profiles WHERE group_id = ${groupId} AND deleted_at IS NULL ORDER BY created_at`;
}
export async function kidById(groupId, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return null;
  return (await sql`SELECT * FROM kid_profiles WHERE id = ${id} AND group_id = ${groupId} AND deleted_at IS NULL`)[0] || null;
}
// Children already in the family who could become helpers: relatives without an account in this group (or ones I
// look after in my other groups), and young members with a birthday on file. Anyone who is a parent in a family tree,
// or 10 or older by their birth year, is left out, as is anyone who is already a helper here.
export async function kidCandidates(g, me, day) {
  const meNode = "u:" + me.id, nowY = Number(day.slice(0, 4)), nowM = Number(day.slice(5, 7));
  const young = (y, m) => !y || (nowY - y) * 12 + (nowM - (m || 6)) < 120;
  const taken = new Set((await sql`SELECT person_ref FROM kid_profiles WHERE group_id = ${g.id} AND deleted_at IS NULL AND person_ref IS NOT NULL`).map(r => r.person_ref));
  const people = await sql`SELECT p.id, COALESCE(p.same_as, p.id) AS root, p.name, p.year, p.month, p.group_id, gr.name AS gname,
      (SELECT r.label FROM group_relations r WHERE r.group_id = p.group_id AND r.kind = 'parent' AND r.b = 'p:' || p.id::text LIMIT 1) AS label,
      EXISTS (SELECT 1 FROM group_relations r WHERE r.group_id = p.group_id AND r.kind = 'parent' AND r.a = 'p:' || p.id::text) AS is_parent
    FROM group_people p JOIN groups gr ON gr.id = p.group_id AND gr.deleted_at IS NULL
    JOIN group_members m ON m.group_id = gr.id AND m.user_id = ${me.id} AND m.left_at IS NULL
    WHERE p.removed_at IS NULL AND (p.group_id = ${g.id} OR p.added_by = ${me.id} OR EXISTS (SELECT 1 FROM group_relations r WHERE r.group_id = p.group_id
      AND ((r.a = 'p:' || p.id::text AND r.b = ${meNode}) OR (r.b = 'p:' || p.id::text AND r.a = ${meNode}))))
    ORDER BY (p.group_id = ${g.id}) DESC, p.created_at`;
  const out = [], seen = new Set();
  for (const p of people) {
    const ref = "p:" + p.root;
    if (seen.has(ref) || taken.has(ref) || p.is_parent || !young(p.year, p.month)) continue;
    seen.add(ref);
    out.push({ ref, name: p.name, from: String(p.group_id) === String(g.id) ? "" : p.gname, rel: p.label || "",
      birth: p.year ? `${p.year}-${String(p.month || 1).padStart(2, "0")}` : "" });
  }
  const users = await sql`SELECT u.id, u.name, u.email, b.year, b.month FROM group_members m JOIN users u ON u.id = m.user_id
    JOIN user_birthdays b ON b.user_id = u.id WHERE m.group_id = ${g.id} AND m.left_at IS NULL AND b.year IS NOT NULL AND u.id <> ${me.id}`;
  for (const u of users) {
    const ref = "u:" + u.id;
    if (taken.has(ref) || !young(u.year, u.month)) continue;
    out.push({ ref, name: firstName(u.name) || String(u.email).split("@")[0], from: "", rel: "", birth: `${u.year}-${String(u.month || 1).padStart(2, "0")}` });
  }
  return out;
}

export const isCarer = (k, userId) => (k.carers || []).map(String).includes(String(userId));
export const canSee = (k, userId) => !k.hidden || isCarer(k, userId);

async function totals(kidId) {
  const [p] = await sql`SELECT COALESCE(sum(stars + bonus), 0)::int AS s FROM kid_plays WHERE kid_id = ${kidId}`;
  const [m] = await sql`SELECT COALESCE(sum(stars), 0)::int AS s FROM kid_missions WHERE kid_id = ${kidId}`;
  return p.s + m.s;
}
async function streakOf(kidId, day) {
  const rows = await sql`SELECT DISTINCT day::text AS d FROM kid_plays WHERE kid_id = ${kidId} AND stars > 0 AND day > ${addDays(day, -60)}::date ORDER BY d DESC`;
  const set = new Set(rows.map(r => r.d));
  let n = 0, d = set.has(day) ? day : addDays(day, -1);
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

// Everything a kid's page needs. "me" decides what grown-up controls show.
export async function kidView(g, k, me, tz) {
  const day = today(tz);
  const band = kidBand(k, day);
  const tg = todaysGame(k, day);
  const total = await totals(k.id);
  const c = cardOf(total);
  const plays = await sql`SELECT game, day::text AS day, stars, bonus, level FROM kid_plays WHERE kid_id = ${k.id} ORDER BY at DESC LIMIT 400`;
  const counts = {}; for (const p of plays) counts[p.game] = (counts[p.game] || 0) + 1;
  const playedToday = plays.some(p => p.day === day && p.game === tg.id);
  const missionsDone = await sql`SELECT key, text, stars FROM kid_missions WHERE kid_id = ${k.id} AND day = ${day}`;
  const doneKeys = new Set(missionsDone.map(m => m.key));
  const missions = [];
  if (playedToday) missions.push({ key: "game:" + tg.id, text: tg.mission, from: tg.name, stars: STARS.mission, done: doneKeys.has("game:" + tg.id) });
  for (const r of (k.routine || [])) missions.push({ key: "own:" + r.id, text: r.text, from: "Every day", stars: STARS.mission, done: doneKeys.has("own:" + r.id) });
  const rewards = await sql`SELECT card, text, url, unwrapped_at FROM kid_rewards WHERE kid_id = ${k.id} ORDER BY card`;
  const rw = Object.fromEntries(rewards.map(r => [r.card, r]));
  // Cards finished but not opened yet (the oldest first), and what's waiting on the current card.
  const ready = [];
  for (let n = 1; n <= c.done; n++) if (!(rw[n] && rw[n].unwrapped_at)) ready.push({ card: n, text: rw[n] ? rw[n].text : "", url: rw[n] ? rw[n].url : "" });
  const opened = rewards.filter(r => r.unwrapped_at).map(r => ({ card: r.card, text: r.text, at: r.unwrapped_at }));
  const stickers = (await sql`SELECT sticker FROM kid_stickers WHERE kid_id = ${k.id} ORDER BY at`).map(r => r.sticker);
  const carer = isCarer(k, me.id);
  const carerRows = (k.carers || []).length ? await sql`SELECT id, name, email FROM users WHERE id = ANY(${k.carers})` : [];
  return {
    id: k.id, name: k.name, face: k.face, band, bandSet: !!k.band, birth: k.birth_ym, hidden: k.hidden, day,
    total, card: c, level: levelOf(c.done), nextLevel: LEVELS[Math.min(c.done + 1, LEVELS.length - 1)],
    today: { game: tg.id, played: playedToday, level: levelFor(tg, counts[tg.id] || 0, band) },
    counts, streak: await streakOf(k.id, day), missions, ready,
    present: rw[c.card] ? { set: true, text: carer ? rw[c.card].text : "" } : { set: false },
    queue: carer ? rewards.filter(r => !r.unwrapped_at && r.card >= c.card).map(r => ({ card: r.card, text: r.text, url: r.url })) : [],
    opened, stickers, routine: carer ? (k.routine || []) : [],
    carer, carers: carerRows.map(u => ({ id: u.id, name: firstName(u.name) || String(u.email).split("@")[0] })),
    recent: plays.slice(0, 7).map(p => ({ game: p.game, day: p.day, stars: p.stars + p.bonus }))
  };
}

// Bigger children get harder versions as they play more (level 1 to 3); little ones always play the gentle one.
export function levelFor(game, timesPlayed, band) {
  if (band !== "big") return 1;
  return Math.min(3, 1 + Math.floor(timesPlayed / 3));
}

// A finished game. Today's job earns stars once a day (plus streak bonuses); replays are just for fun.
export async function recordPlay(g, k, me, gameId, tz) {
  const day = today(tz);
  const game = gameById(gameId);
  if (!game) return { error: "Unknown game." };
  const tg = todaysGame(k, day);
  const band = kidBand(k, day);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM kid_plays WHERE kid_id = ${k.id} AND game = ${game.id}`;
  const level = levelFor(game, n, band);
  const isToday = game.id === tg.id;
  let stars = 0, bonus = 0, newStickers = [];
  const before = await totals(k.id);
  if (isToday) {
    const ins = await sql`INSERT INTO kid_plays (kid_id, game, day, stars, level, played_by) VALUES (${k.id}, ${game.id}, ${day}, ${STARS.play}, ${level}, ${me.id})
      ON CONFLICT (kid_id, game, day) DO NOTHING RETURNING *`;
    if (ins.length) {
      stars = STARS.play;
      const streak = await streakOf(k.id, day);
      if (streak > 0 && streak % 7 === 0) { bonus += STARS.week; newStickers.push("week-" + streak / 7); }
      else if (streak > 0 && streak % 3 === 0) bonus += STARS.three;
      if (bonus) await sql`UPDATE kid_plays SET bonus = ${bonus} WHERE kid_id = ${k.id} AND game = ${game.id} AND day = ${day}`;
    }
  } else {
    await sql`INSERT INTO kid_plays (kid_id, game, day, stars, level, played_by) VALUES (${k.id}, ${game.id}, ${day}, 0, ${level}, ${me.id}) ON CONFLICT DO NOTHING`;
  }
  if (n === 0) newStickers.push(game.id);
  for (const s of newStickers) await sql`INSERT INTO kid_stickers (kid_id, sticker) VALUES (${k.id}, ${s}) ON CONFLICT DO NOTHING`;
  await klog(k.id, g.id, me.id, "played", { game: game.id, day, stars, bonus, level, today: isToday });
  const after = before + stars + bonus;
  return { stars, bonus, stickers: newStickers, cardDone: cardOf(after).done > cardOf(before).done, isToday };
}

export async function completeMission(g, k, me, key, tz) {
  const day = today(tz);
  const v = await kidView(g, k, me, tz);
  const m = v.missions.find(x => x.key === key);
  if (!m) return { error: "That mission isn't open today." };
  const ins = await sql`INSERT INTO kid_missions (kid_id, day, key, text, stars, done_by) VALUES (${k.id}, ${day}, ${key}, ${m.text}, ${STARS.mission}, ${me.id}) ON CONFLICT DO NOTHING RETURNING *`;
  if (ins.length) await klog(k.id, g.id, me.id, "mission-done", { key, text: m.text, day });
  return { stars: ins.length ? STARS.mission : 0, cardDone: ins.length && cardOf(v.total + STARS.mission).done > v.card.done };
}

export { KID_GAMES };
