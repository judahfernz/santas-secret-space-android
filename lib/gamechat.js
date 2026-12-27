// In-game chat (20 Dec 2026, Judah): a little chat inside each live game (card tables, Live Tombola, Sketch & Guess,
// party games), for the people in that group. Quick lines, emoji and typing. Separate from the group's Chat tab.
// Kept: every message stays in game_chat; a removal only marks it.
import { sql, firstName } from "./db";
import { ensureMedia } from "./media";
import { cleanText } from "./partyContent";

let ready = null;
export function ensureGameChat() {
  if (!ready) ready = (async () => {
    await ensureMedia();
    await sql`CREATE TABLE IF NOT EXISTS game_chat (
      id bigserial PRIMARY KEY,
      group_id uuid NOT NULL,
      kind text NOT NULL,
      game_id text NOT NULL,
      user_id uuid NOT NULL,
      body text NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz,
      removed_by uuid
    )`;
    await sql`CREATE INDEX IF NOT EXISTS game_chat_game ON game_chat (group_id, kind, game_id, id)`;
    // 21 Dec 2026 (Judah): voice messages. The recording is kept in its own table; the chat line points at it.
    await sql`ALTER TABLE game_chat ADD COLUMN IF NOT EXISTS voice_id bigint`;
    await sql`ALTER TABLE game_chat ADD COLUMN IF NOT EXISTS media_id uuid`;
    // 22 Dec 2026 (Judah): who has a game open and what they've seen, for the red dots outside the game and for
    // phone notifications to players who aren't looking at the game right now.
    await sql`CREATE TABLE IF NOT EXISTS game_chat_seen (
      group_id uuid NOT NULL, user_id uuid NOT NULL, kind text NOT NULL, game_id text NOT NULL,
      last_id bigint NOT NULL DEFAULT 0, path text, at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (group_id, user_id, kind, game_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS notify_log (key text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS game_chat_voice (
      id bigserial PRIMARY KEY,
      group_id uuid NOT NULL,
      user_id uuid NOT NULL,
      mime text NOT NULL,
      secs real NOT NULL,
      b64 text NOT NULL,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export const KINDS = new Set(["cards", "tombola", "sketch", "party", "tiles", "virar"]);
const EMOJI = /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s){1,24}$/u;

export async function listChat(groupId, kind, gameId, after = 0) {
  await ensureGameChat();
  const rows = await sql`SELECT c.id, c.user_id, c.body, c.at, c.removed_at, c.voice_id, v.secs, c.media_id, md.secs AS msecs, md.removed_at AS mgone, u.name, u.email FROM game_chat c JOIN users u ON u.id = c.user_id
    LEFT JOIN game_chat_voice v ON v.id = c.voice_id
    LEFT JOIN media md ON md.id = c.media_id
    WHERE c.group_id = ${groupId} AND c.kind = ${kind} AND c.game_id = ${gameId} AND c.id > ${after} ORDER BY c.id DESC LIMIT 60`;
  return rows.reverse().map(r => ({ id: Number(r.id), uid: String(r.user_id), name: (r.name || String(r.email).split("@")[0]).split(" ")[0], body: r.removed_at ? null : r.body, at: r.at,
    voice: r.voice_id && !r.removed_at ? { id: Number(r.voice_id), secs: Math.round(Number(r.secs) || 0) } : null,
    video: r.media_id && !r.removed_at && !r.mgone ? { id: String(r.media_id), secs: Math.round(Number(r.msecs) || 0) } : null }));
}

export async function postChat(groupId, kind, gameId, userId, body) {
  await ensureGameChat();
  const raw = String(body || "").trim();
  let text;
  if (EMOJI.test(raw)) text = raw.slice(0, 24);
  else { const c = cleanText(raw, 200); if (c.error) return c; text = c.text; }
  const n = (await sql`SELECT count(*)::int AS n FROM game_chat WHERE user_id = ${userId} AND at > now() - interval '1 minute'`)[0].n;
  if (n >= 10) return { error: "That’s a lot of messages. Wait a moment." };
  const r = (await sql`INSERT INTO game_chat (group_id, kind, game_id, user_id, body) VALUES (${groupId}, ${kind}, ${gameId}, ${userId}, ${text}) RETURNING id`)[0];
  return { ok: true, id: Number(r.id) };
}

export async function removeChat(groupId, id, me, canRemoveAny) {
  await ensureGameChat();
  const r = (await sql`SELECT user_id FROM game_chat WHERE id = ${id} AND group_id = ${groupId}`)[0];
  if (!r) return { error: "That message is gone." };
  if (String(r.user_id) !== String(me) && !canRemoveAny) return { error: "You can only remove your own messages." };
  await sql`UPDATE game_chat SET removed_at = now(), removed_by = ${me} WHERE id = ${id} AND removed_at IS NULL`;
  return { ok: true };
}

// Voice messages (21 Dec 2026): up to 30 seconds, at most about 450 KB, from the phone's own recorder.
export const VOICE_MAX_SECS = 30, VOICE_MAX_BYTES = 450 * 1024;
const VOICE_TYPES = /^audio\/(webm|ogg|mp4|mpeg|aac|x-m4a)(;.*)?$/i;
export async function postVoice(groupId, kind, gameId, userId, bytes, mime, secs) {
  await ensureGameChat();
  if (!VOICE_TYPES.test(mime || "")) return { error: "That recording type isn’t supported." };
  if (!bytes || bytes.length < 200) return { error: "That recording was empty. Try again." };
  if (bytes.length > VOICE_MAX_BYTES) return { error: "That recording is too long. Keep it under 30 seconds." };
  const s = Math.min(VOICE_MAX_SECS, Math.max(1, Number(secs) || 1));
  const n = (await sql`SELECT count(*)::int AS n FROM game_chat WHERE user_id = ${userId} AND at > now() - interval '1 minute'`)[0].n;
  if (n >= 10) return { error: "That’s a lot of messages. Wait a moment." };
  const v = (await sql`INSERT INTO game_chat_voice (group_id, user_id, mime, secs, b64) VALUES (${groupId}, ${userId}, ${String(mime).split(";")[0]}, ${s}, ${Buffer.from(bytes).toString("base64")}) RETURNING id`)[0];
  const r = (await sql`INSERT INTO game_chat (group_id, kind, game_id, user_id, body, voice_id) VALUES (${groupId}, ${kind}, ${gameId}, ${userId}, ${"🎤 Voice message"}, ${v.id}) RETURNING id`)[0];
  return { ok: true, id: Number(r.id) };
}
export async function getVoice(groupId, voiceId) {
  await ensureGameChat();
  const r = (await sql`SELECT v.mime, v.b64 FROM game_chat_voice v JOIN game_chat c ON c.voice_id = v.id
    WHERE v.id = ${voiceId} AND v.group_id = ${groupId} AND c.removed_at IS NULL LIMIT 1`)[0];
  return r ? { mime: r.mime, bytes: Buffer.from(r.b64, "base64") } : null;
}

// Video messages (21 Dec 2026): the clip is already uploaded (lib/media.js); this adds it to the game's chat.
export async function postVideo(groupId, kind, gameId, userId, mediaId) {
  await ensureGameChat();
  const { mediaRow } = await import("./media");
  const m = await mediaRow(mediaId);
  if (!m || m.removed_at || String(m.owner_id) !== String(userId) || String(m.group_id) !== String(groupId) || !String(m.mime).startsWith("video/")) return { error: "That video isn’t available." };
  const n = (await sql`SELECT count(*)::int AS n FROM game_chat WHERE user_id = ${userId} AND at > now() - interval '1 minute'`)[0].n;
  if (n >= 10) return { error: "That’s a lot of messages. Wait a moment." };
  const r = (await sql`INSERT INTO game_chat (group_id, kind, game_id, user_id, body, media_id) VALUES (${groupId}, ${kind}, ${gameId}, ${userId}, ${"🎥 Video message"}, ${m.id}) RETURNING id`)[0];
  return { ok: true, id: Number(r.id) };
}

// ---- Notifications (22 Dec 2026, Judah) ----
// Each time a player's game screen checks for messages, it records that they're in this game and the newest message
// they've had. Outside the game, the Games tab shows a red dot for unseen messages from games you've been in (last
// 24 hours). When someone posts, everyone else who's been in that game in the last 12 hours and isn't looking at it
// right now gets a phone notification (and a bell entry): at most one every 3 minutes per person per game.
export const GAME_NAMES = { cards: "Card table", tombola: "Live Tombola", sketch: "Sketch & Guess", party: "Party game", tiles: "Word Tiles", virar: "Virar" };
const goodPath = p => typeof p === "string" && /^\/g\/[^\s]{1,280}$/.test(p) && !p.includes("watch=1") ? p : null;

const lastSeen = new Map(); // 23 Dec 2026: fewer database writes
export async function markSeen(groupId, userId, kind, gameId, path) {
  const k = `${groupId}:${userId}:${kind}:${gameId}`, now = Date.now();
  if (now - (lastSeen.get(k) || 0) < 8000) return;
  lastSeen.set(k, now); if (lastSeen.size > 5000) lastSeen.clear();
  await ensureGameChat();
  const top = (await sql`SELECT COALESCE(max(id), 0)::bigint AS id FROM game_chat WHERE group_id = ${groupId} AND kind = ${kind} AND game_id = ${gameId}`)[0].id;
  const pth = goodPath(path);
  await sql`INSERT INTO game_chat_seen (group_id, user_id, kind, game_id, last_id, path, at) VALUES (${groupId}, ${userId}, ${kind}, ${gameId}, ${top}, ${pth}, now())
    ON CONFLICT (group_id, user_id, kind, game_id) DO UPDATE SET last_id = GREATEST(game_chat_seen.last_id, EXCLUDED.last_id), path = COALESCE(EXCLUDED.path, game_chat_seen.path), at = now()`;
}

export async function unreadGames(groupId, userId) {
  await ensureGameChat();
  const rows = await sql`SELECT s.kind, s.game_id, s.path, count(c.id)::int AS n, max(c.id)::bigint AS top
    FROM game_chat_seen s JOIN game_chat c ON c.group_id = s.group_id AND c.kind = s.kind AND c.game_id = s.game_id
      AND c.id > s.last_id AND c.user_id <> s.user_id AND c.removed_at IS NULL AND c.at > now() - interval '24 hours'
    WHERE s.group_id = ${groupId} AND s.user_id = ${userId} AND s.at > now() - interval '24 hours'
    GROUP BY s.kind, s.game_id, s.path ORDER BY top DESC LIMIT 10`;
  const games = rows.map(r => ({ kind: r.kind, id: r.game_id, name: GAME_NAMES[r.kind] || "Game", path: r.path, n: r.n }));
  return { total: games.reduce((a, g) => a + g.n, 0), games };
}

async function allowed(key, minutes) {
  return (await sql`INSERT INTO notify_log (key, at) VALUES (${key}, now())
    ON CONFLICT (key) DO UPDATE SET at = now() WHERE notify_log.at < now() - make_interval(mins => ${minutes}) RETURNING key`).length > 0;
}

export async function notifyGameChat({ g, kind, gameId, from, text, origin, pushTo }) {
  try {
    await ensureGameChat();
    const people = await sql`SELECT s.user_id, s.path FROM game_chat_seen s JOIN group_members m ON m.group_id = s.group_id AND m.user_id = s.user_id AND m.left_at IS NULL
      WHERE s.group_id = ${g.id} AND s.kind = ${kind} AND s.game_id = ${gameId} AND s.user_id <> ${from.id}
        AND s.at > now() - interval '12 hours' AND s.at < now() - interval '15 seconds'`;
    if (!people.length) return 0;
    const who = firstName(from.name) || String(from.email || "").split("@")[0] || "Someone";
    const preview = String(text).replace(/\s+/g, " ").slice(0, 90) + (String(text).length > 90 ? "…" : "");
    let n = 0;
    for (const p of people) {
      if (!(await allowed(`gamechat:${kind}:${gameId}:${p.user_id}`, 3))) continue;
      const url = `${origin}${p.path || `/g/${g.slug}#games`}`;
      try { await pushTo(p.user_id, "game_chat", { who, preview, game: GAME_NAMES[kind] || "Game", group: g.name }, url); n++; } catch (e) { console.error("game chat notify", e); }
    }
    return n;
  } catch (e) { console.error("game chat notify", e); return 0; }
}
