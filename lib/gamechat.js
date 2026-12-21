// In-game chat (20 Dec 2026, Judah): a little chat inside each live game (card tables, Live Tombola, Sketch & Guess,
// party games), for the people in that group. Quick lines, emoji and typing. Separate from the group's Chat tab.
// Kept: every message stays in game_chat; a removal only marks it.
import { sql } from "./db";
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

export const KINDS = new Set(["cards", "tombola", "sketch", "party", "tiles"]);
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
