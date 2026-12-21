import { sql, firstName } from "./db";
import { PARTY_GAMES, cleanText } from "./partyContent";
import { mediaRow } from "./media";
import { newParty, addPlayer, removePlayer, start as engineStart, act as engineAct, viewFor, resolveOpt, DEFAULTS } from "./partyEngine";

// Party games (9 Dec 2026): ten clean, teen-friendly games for a group to play together on their phones, in the same
// room or on a video call. One party game at a time per group. The person who starts it is the host: they start it,
// move it on, can hide anything someone typed, give a point, skip a turn and end it. They can play too.
// The rules are in lib/partyEngine.js and the questions in lib/partyContent.js. New tables only; every move is kept.

let ready;
export function ensurePartyTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS party_sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      game text NOT NULL,
      host_id uuid REFERENCES users(id) ON DELETE SET NULL,
      host_plays boolean NOT NULL DEFAULT true,
      status text NOT NULL DEFAULT 'open',
      state jsonb NOT NULL,
      v int NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      started_at timestamptz,
      ended_at timestamptz,
      ended_by uuid
    )`;
    await sql`CREATE INDEX IF NOT EXISTS party_sessions_group ON party_sessions (group_id, created_at DESC)`;
    await sql`CREATE TABLE IF NOT EXISTS party_players (
      session_id uuid NOT NULL REFERENCES party_sessions(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at timestamptz NOT NULL DEFAULT now(),
      left_at timestamptz,
      PRIMARY KEY (session_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS party_moves (
      id bigserial PRIMARY KEY,
      session_id uuid NOT NULL REFERENCES party_sessions(id) ON DELETE CASCADE,
      user_id uuid,
      move text NOT NULL,
      data jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS party_log (
      id bigserial PRIMARY KEY,
      session_id uuid,
      user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
export const plog = (id, userId, action, detail = {}) =>
  sql`INSERT INTO party_log (session_id, user_id, action, detail) VALUES (${id}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

export async function currentParty(groupId) {
  return (await sql`SELECT * FROM party_sessions WHERE group_id = ${groupId} ORDER BY created_at DESC LIMIT 1`)[0] || null;
}
export const isOpen = p => !!p && p.status !== "over";

const clamp = (v, lo, hi, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
function cleanSettings(game, o = {}) {
  const d = DEFAULTS[game], out = {};
  if ("rounds" in d) out.rounds = clamp(o.rounds, 1, game === "never" ? 40 : game === "mostlikely" || game === "fib" ? 30 : 10, d.rounds);
  if (game === "elf") out.minutes = [3, 5, 8].includes(Number(o.minutes)) ? Number(o.minutes) : 5;
  if (game === "charades") { out.secs = [45, 60, 90].includes(Number(o.secs)) ? Number(o.secs) : 60; out.level = o.level === "advanced" ? "advanced" : "beginner"; }
  // Christmas Eve games (22 Dec 2026)
  if (game === "swap") { out.steals = [2, 3, 4].includes(Number(o.steals)) ? Number(o.steals) : 3; out.final = o.final !== false; }
  if (game === "forehead" || game === "carol") out.secs = [45, 60, 90].includes(Number(o.secs)) ? Number(o.secs) : 60;
  if (game === "forehead") out.custom = [...new Set(String(Array.isArray(o.custom) ? o.custom.join(",") : o.custom || "").split(/[,\n]/).map(w => w.trim().slice(0, 30)).filter(w => w && !cleanText(w, 30).error))].slice(0, 60);
  if (game === "carol") out.pack = ["carols", "kids", "both"].includes(o.pack) ? o.pack : "both";
  if (game === "missions") out.minutes = [30, 60, 90, 120].includes(Number(o.minutes)) ? Number(o.minutes) : 90;
  if (game === "telephone") out.steps = [0, 4, 6].includes(Number(o.steps)) ? Number(o.steps) : 0;
  if (game === "dares") { const p = (Array.isArray(o.packs) ? o.packs : []).filter(k => ["silly", "talent", "kind", "festive"].includes(k)); out.packs = p.length ? p : d.packs; }
  return out;
}

export async function createParty(group, me, game, o) {
  const settings = cleanSettings(game, o.settings);
  const hostPlays = o.hostPlays !== false;
  const state = newParty(game, settings);
  if (hostPlays) addPlayer(state, String(me.id));
  const p = (await sql`INSERT INTO party_sessions (group_id, game, host_id, host_plays, state) VALUES (${group.id}, ${game}, ${me.id}, ${hostPlays}, ${JSON.stringify(state)}::jsonb) RETURNING *`)[0];
  if (hostPlays) await sql`INSERT INTO party_players (session_id, user_id) VALUES (${p.id}, ${me.id}) ON CONFLICT DO NOTHING`;
  await plog(p.id, me.id, "created", { game, settings, hostPlays });
  return p;
}

// Change the state safely when several phones act at once (the version must still match).
export async function mutate(p, me, fn, move, data = {}) {
  for (let i = 0; i < 4; i++) {
    const row = (await sql`SELECT * FROM party_sessions WHERE id = ${p.id}`)[0];
    if (!row || row.status === "over") return { error: "This game has finished." };
    const out = fn(JSON.parse(JSON.stringify(row.state)), row);
    if (!out || out.error) return out || { error: "That move isn’t allowed." };
    const status = out.over ? "over" : out.phase === "lobby" ? "open" : "live";
    const r = await sql`UPDATE party_sessions SET state = ${JSON.stringify(out)}::jsonb, v = v + 1, status = ${status},
      started_at = COALESCE(started_at, ${status !== "open" ? new Date() : null}), ended_at = ${status === "over" ? new Date() : null}
      WHERE id = ${p.id} AND v = ${row.v} RETURNING id`;
    if (!r.length) continue;
    await sql`INSERT INTO party_moves (session_id, user_id, move, data) VALUES (${p.id}, ${me ? me.id : null}, ${move}, ${JSON.stringify(data)}::jsonb)`;
    return { ok: true };
  }
  return { error: "Someone else tapped at the same moment. Try again." };
}

export async function join(p, me) {
  await sql`INSERT INTO party_players (session_id, user_id) VALUES (${p.id}, ${me.id}) ON CONFLICT (session_id, user_id) DO UPDATE SET left_at = NULL`;
  return mutate(p, me, s => addPlayer(s, String(me.id)), "join");
}
export async function leave(p, me) {
  await sql`UPDATE party_players SET left_at = now() WHERE session_id = ${p.id} AND user_id = ${me.id}`;
  return mutate(p, me, s => removePlayer(s, String(me.id)), "leave");
}
export const start = (p, me) => mutate(p, me, s => engineStart(s), "start");
export async function move(p, me, m, data, host) {
  // Baby Photo Guess: a photo must be the player's own, uploaded to this group, and a picture.
  if (p.game === "babyphoto" && m === "photo") {
    const r = /^[0-9a-f-]{36}$/i.test(String((data || {}).media || "")) ? await mediaRow(data.media) : null;
    if (!r || r.removed_at || String(r.owner_id) !== String(me.id) || String(r.group_id) !== String(p.group_id) || !String(r.mime).startsWith("image/")) return { error: "That photo didn’t upload. Try again." };
  }
  return mutate(p, me, s => {
    const d = { ...(data || {}) };
    if (s.game === "fib" && m === "pick") { d.opt = resolveOpt(s, d.opt); if (!d.opt) return { error: "Pick one of the answers." }; }
    return engineAct(s, String(me.id), m, d, { host });
  }, m, data);
}
export async function finish(p, me) {
  const row = (await sql`SELECT * FROM party_sessions WHERE id = ${p.id}`)[0];
  const s = row.state; s.over = true; s.phase = "over";
  await sql`UPDATE party_sessions SET state = ${JSON.stringify(s)}::jsonb, v = v + 1, status = 'over', ended_at = now(), ended_by = ${me ? me.id : null} WHERE id = ${p.id}`;
  await plog(p.id, me ? me.id : null, "ended", {});
  return { over: true };
}

export async function partyView(group, me, p) {
  const row = (await sql`SELECT * FROM party_sessions WHERE id = ${p.id}`)[0];
  const s = row.state, myId = String(me.id);
  const people = await sql`SELECT u.id, u.name, u.email FROM party_players pp JOIN users u ON u.id = pp.user_id WHERE pp.session_id = ${p.id}`;
  const hostRow = (await sql`SELECT name, email FROM users WHERE id = ${row.host_id}`)[0];
  const names = Object.fromEntries(people.map(u => [String(u.id), firstName(u.name) || String(u.email).split("@")[0]]));
  return {
    id: row.id, game: row.game, info: PARTY_GAMES[row.game], status: row.status, isHost: String(row.host_id) === myId,
    hostName: hostRow ? firstName(hostRow.name) || String(hostRow.email).split("@")[0] : "The host", me: myId, joined: s.order.includes(myId),
    names, state: viewFor(s, myId, Date.now())
  };
}
