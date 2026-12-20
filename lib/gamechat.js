// In-game chat (20 Dec 2026, Judah): a little chat inside each live game (card tables, Live Tombola, Sketch & Guess,
// party games), for the people in that group. Quick lines, emoji and typing. Separate from the group's Chat tab.
// Kept: every message stays in game_chat; a removal only marks it.
import { sql } from "./db";
import { cleanText } from "./partyContent";

let ready = null;
export function ensureGameChat() {
  if (!ready) ready = (async () => {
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
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export const KINDS = new Set(["cards", "tombola", "sketch", "party", "tiles"]);
const EMOJI = /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s){1,24}$/u;

export async function listChat(groupId, kind, gameId, after = 0) {
  await ensureGameChat();
  const rows = await sql`SELECT c.id, c.user_id, c.body, c.at, c.removed_at, u.name, u.email FROM game_chat c JOIN users u ON u.id = c.user_id
    WHERE c.group_id = ${groupId} AND c.kind = ${kind} AND c.game_id = ${gameId} AND c.id > ${after} ORDER BY c.id DESC LIMIT 60`;
  return rows.reverse().map(r => ({ id: Number(r.id), uid: String(r.user_id), name: (r.name || String(r.email).split("@")[0]).split(" ")[0], body: r.removed_at ? null : r.body, at: r.at }));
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
