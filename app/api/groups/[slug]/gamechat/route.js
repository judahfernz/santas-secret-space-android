// In-game chat for live games (20 Dec 2026). Members only; a watch screen (cast pass) can read it.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow } from "@/lib/groups";
import { route, json, fail, body } from "@/lib/util";
import { KINDS, listChat, postChat, removeChat, postVoice, getVoice, VOICE_MAX_BYTES, postVideo, markSeen, unreadGames, notifyGameChat } from "@/lib/gamechat";
import { pushTo } from "@/lib/push";
import { baseUrl } from "@/lib/util";

async function gate(email, slug) {
  await ensureGroupTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  const m = await memberRow(g.id, me.id);
  if (!m) return { err: fail("This group is invite-only.", 403) };
  return { g, me, m };
}
const key = (kind, id) => KINDS.has(kind) && /^[0-9a-z-]{1,64}$/i.test(id || "");

export const GET = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const u = new URL(request.url), kind = u.searchParams.get("kind"), id = u.searchParams.get("id");
  // ?voice=ID: play a voice message (members only).
  if (u.searchParams.get("voice")) {
    const v = await getVoice(x.g.id, Number(u.searchParams.get("voice")));
    if (!v) return fail("That voice message is gone.", 404);
    return new Response(v.bytes, { headers: { "Content-Type": v.mime, "Content-Length": String(v.bytes.length), "Cache-Control": "private, max-age=86400", "Accept-Ranges": "none" } });
  }
  // ?unread=1: games you've been in with messages you haven't seen (the red dots outside the game).
  if (u.searchParams.get("unread")) return json(await unreadGames(x.g.id, x.me.id));
  if (!key(kind, id)) return fail("Which game?", 400);
  if (u.searchParams.get("watch") !== "1") await markSeen(x.g.id, x.me.id, kind, String(id), u.searchParams.get("path"));
  return json({ messages: await listChat(x.g.id, kind, id, Number(u.searchParams.get("after")) || 0), me: String(x.me.id) });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const ct = request.headers.get("content-type") || "";
  if (ct.startsWith("audio/")) {
    // A voice message: the recording is the request body; which game and how long are in the address.
    const u = new URL(request.url), kind = u.searchParams.get("kind"), id = u.searchParams.get("id");
    if (!key(kind, id)) return fail("Which game?", 400);
    if (Number(request.headers.get("content-length") || 0) > VOICE_MAX_BYTES) return fail("That recording is too long. Keep it under 30 seconds.", 413);
    const bytes = new Uint8Array(await request.arrayBuffer());
    const r = await postVoice(x.g.id, kind, String(id), x.me.id, bytes, ct, u.searchParams.get("secs"));
    if (!r.error) await notifyGameChat({ g: x.g, kind, gameId: String(id), from: x.me, text: "🎤 Voice message", origin: baseUrl(request), pushTo });
    return r.error ? fail(r.error, 400) : json(r);
  }
  const b = await body(request);
  if (b.action === "remove") { const r = await removeChat(x.g.id, Number(b.id), x.me.id, x.m.role === "admin"); return r.error ? fail(r.error, 400) : json(r); }
  if (!key(b.kind, b.id)) return fail("Which game?", 400);
  if (b.action === "video") {
    const v = await postVideo(x.g.id, b.kind, String(b.id), x.me.id, String(b.media || ""));
    if (!v.error) await notifyGameChat({ g: x.g, kind: b.kind, gameId: String(b.id), from: x.me, text: "🎥 Video message", origin: baseUrl(request), pushTo });
    return v.error ? fail(v.error, 400) : json(v);
  }
  const r = await postChat(x.g.id, b.kind, String(b.id), x.me.id, b.text);
  if (!r.error) await notifyGameChat({ g: x.g, kind: b.kind, gameId: String(b.id), from: x.me, text: String(b.text || ""), origin: baseUrl(request), pushTo });
  return r.error ? fail(r.error, 400) : json(r);
}, { auth: true });
