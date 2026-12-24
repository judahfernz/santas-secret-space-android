// Videos and photos people record in the app (21 Dec 2026, Judah): video messages in chats and status reels.
// Files live in a private Vercel Blob store (santas-media); nobody can open them directly. The site streams them only
// to members of the group they were shared in (app/api/media/[id]). Every file has a row here; removing marks it.
import { put, get } from "@vercel/blob";
import { sql } from "./db";

export const MEDIA_MAX_BYTES = 4 * 1024 * 1024;   // a 15-second phone video at our settings is about 1.5–2.5 MB
export const VIDEO_MAX_SECS = 15;
const TYPES = { "video/webm": "webm", "video/mp4": "mp4", "video/quicktime": "mov", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };  // pdf: treasure hunt clues only (lib/hunt.js)
export const PURPOSES = new Set(["game", "chat", "status", "capsule", "hunt"]);  // capsule: time capsule videos and photos (lib/keepsakes.js)

let ready;
export function ensureMedia() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS media (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id uuid NOT NULL,
      group_id uuid NOT NULL,
      purpose text NOT NULL,
      pathname text NOT NULL,
      mime text NOT NULL,
      bytes int NOT NULL,
      secs real,
      at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS media_owner ON media (owner_id, at DESC)`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export async function saveMedia({ ownerId, groupId, purpose, bytes, mime, secs }) {
  await ensureMedia();
  const type = String(mime || "").split(";")[0].toLowerCase();
  if (!TYPES[type]) return { error: "That kind of file isn’t supported. Record a video or pick a photo." };
  if (!PURPOSES.has(purpose)) return { error: "Where is this going?" };
  if (type === "application/pdf" && purpose !== "hunt") return { error: "That kind of file isn’t supported. Record a video or pick a photo." };
  if (type === "application/pdf" && !(bytes && bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) return { error: "That doesn’t look like a PDF." };
  if (!bytes || bytes.length < 500) return { error: "That recording was empty. Try again." };
  if (bytes.length > MEDIA_MAX_BYTES) return { error: type === "application/pdf" ? "That PDF is too big. Keep it under 4 MB." : "That’s too big. Keep videos under 15 seconds." };
  const n = (await sql`SELECT count(*)::int AS n FROM media WHERE owner_id = ${ownerId} AND at > now() - interval '10 minutes'`)[0].n;
  if (n >= 20) return { error: "That’s a lot of videos in a short time. Wait a few minutes." };
  const isVideo = type.startsWith("video/");
  const s = isVideo ? Math.min(VIDEO_MAX_SECS + 1, Math.max(1, Number(secs) || 1)) : null;
  const blob = await put(`${purpose}/${groupId}/${ownerId}.${TYPES[type]}`, Buffer.from(bytes), { access: "private", contentType: type, addRandomSuffix: true });
  const row = (await sql`INSERT INTO media (owner_id, group_id, purpose, pathname, mime, bytes, secs) VALUES (${ownerId}, ${groupId}, ${purpose}, ${blob.pathname}, ${type}, ${bytes.length}, ${s}) RETURNING id`)[0];
  return { ok: true, id: String(row.id), kind: isVideo ? "video" : "photo", secs: s };
}

export async function mediaRow(id) {
  await ensureMedia();
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return null;
  return (await sql`SELECT * FROM media WHERE id = ${id}`)[0] || null;
}
export async function removeMedia(id, byId) {
  await ensureMedia();
  await sql`UPDATE media SET removed_at = now() WHERE id = ${id} AND removed_at IS NULL`;
}

// Stream a file. Phones (Safari especially) ask for videos in pieces ("Range"); the files are small, so we read the
// whole file and answer with the piece asked for.
export async function mediaResponse(row, request) {
  const r = await get(row.pathname, { access: "private" });
  if (!r || r.statusCode !== 200) return new Response("Not found", { status: 404 });
  const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
  const total = buf.length;
  const headers = { "Content-Type": row.mime, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" };
  const range = request.headers.get("range");
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (m) {
    let start = m[1] === "" ? total - Number(m[2]) : Number(m[1]);
    let end = m[1] !== "" && m[2] !== "" ? Number(m[2]) : total - 1;
    if (!(start >= 0) || start >= total || end < start) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${total}` } });
    end = Math.min(end, total - 1);
    return new Response(buf.subarray(start, end + 1), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(buf, { headers: { ...headers, "Content-Length": String(total) } });
}
