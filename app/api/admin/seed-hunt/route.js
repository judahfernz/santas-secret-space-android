// One-time setup of the Christmas Gnome Hunt (24 Dec 2026, Judah asked for it in chat): creates the hunt in the
// Fernandez family group with the super organizer as its organizer, the nine clue pages and the poster as pictures,
// the verses as text, no QR codes, and a start at 11:00 IST on 25 Dec. Needs the HUNT_SEED_TOKEN header; it never
// makes a second copy (if the hunt is there, it says so and changes nothing). Nothing is deleted.
import crypto from "crypto";
import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables } from "@/lib/groups";
import { json, fail, body, route } from "@/lib/util";
import { saveMedia } from "@/lib/media";
import { ensureHunt, createHunt, saveHunt, huntById } from "@/lib/hunt";
import { GNOME } from "@/lib/seed/gnome";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NAME = "The Christmas Gnome Hunt";
const START = "2026-12-25T05:30:00Z"; // 11:00 in India
const CLUES = [
  "Down the stairs you all must go,\nto the corner, nice and slow.\nFind the place where the fishes grow,\nspot the gnome and the clue will show!",
  "I’m big and blue and nice and cool.\nYou learn to swim and play the fool!\nKeep your feet dry, that’s the rule:\nlook around, not in, the …………!",
  "I’ve got two wheels and a thumpy sound.\nI take you for rides, round and round.\nOut of bounds is where fun is found!\nWhere do I park? Go look around!",
  "I was a tree, but I never grew:\na stack of presents, red, green and blue.\nDay by day, I shrank out of view.\nWhere did I stand? A gnome waits for you!",
  "Climb to the Kingdom of 69,\nto a simple tree with the best design.\nThe top floor has the very best view,\nbut it doesn’t make the very best stew!",
  "Find the red car! It isn’t far:\na gnome-sized ride for a driving star.\nIt’s not in the spot where it likes to dock.\nGrab a grown-up and look round the block!",
  "Cars wait at the Kingdom of 69’s gate.\nToo far to walk, so hop in, don’t be late!\nRide to the lair of the great Dadu,\nwhere a nice cool drink is waiting for you.\nFind the gnome, wherever he may roam,\nand carry him safely all the way home!",
  "Head to the King of Burgers for fries,\nbefore everybody breaks down and cries!\nAnd don’t you leave without your gnome:\nthis one, too, is coming home!",
  "Who is the mysterious man in red,\nwith a curly white beard and a hat on his head?\nWhere is he hiding? Here is the rule:\ngo to the place where the kulkuls are kool!\nIt’s the very last stop, so bring every gnome.\nHo ho ho! Santa will welcome you home!",
];
const RULES = `🎄 Starts at 11:00 on Christmas Day from Renate & Judah’s. It takes about an hour (11 to 12); the clock gives you 90 minutes.
👟 Wear shoes and carry a backpack: you’ll be bringing gnomes home.
🧭 There are 9 clues. You see one at a time; the rest stay hidden until you get there.
📸 At every spot, find the gnome and take a team photo with it. Judah checks the photo and your next clue opens.
🎒 Pick up every gnome you find and keep it safe. Bring them all to the last stop.
🚗 Some clues are further away. Always go with a grown-up, and only by car with a grown-up driving.
💡 Stuck? Ask Judah.
🏆 The team that finds the most gnomes, fastest, wins. Every team gets a reel of its photos at the end.`;

function open(b64, tok) {
  const raw = Buffer.from(b64, "base64"), key = crypto.createHash("sha256").update(tok).digest();
  const d = crypto.createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(raw.length - 16));
  return Buffer.concat([d.update(raw.subarray(12, raw.length - 16)), d.final()]);
}

export const POST = route(async (request) => {
  const want = process.env.HUNT_SEED_TOKEN || "", got = request.headers.get("x-seed-token") || "";
  if (!want || want.length < 20 || got.length !== want.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want))) return fail("Not allowed.", 403);
  const b = await body(request);
  await ensureGroupTables(); await ensureHunt();
  const admin = String(process.env.ADMIN_EMAIL || "").split(",")[0].trim().toLowerCase();
  if (!admin) return fail("No super organizer is set.", 500);
  const me = await ensureUser(admin);
  const match = `%${String(b.match || "fernand").replace(/[%_\\]/g, "")}%`;
  const groups = await sql`SELECT g.id, g.slug, g.name FROM groups g JOIN group_members m ON m.group_id = g.id AND m.user_id = ${me.id} AND m.left_at IS NULL
    WHERE g.name ILIKE ${match} ORDER BY g.created_at`;
  const pick = b.group ? groups.filter(g => String(g.id) === String(b.group)) : groups;
  const info = await Promise.all(groups.map(async g => ({ id: String(g.id), slug: g.slug, name: g.name,
    members: (await sql`SELECT count(*)::int AS n FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL`)[0].n,
    hunts: (await sql`SELECT id, name, status FROM hunts WHERE group_id = ${g.id} AND removed_at IS NULL`).map(h => ({ id: String(h.id), name: h.name, status: h.status })) })));
  if (b.dry || pick.length !== 1) return json({ dry: true, groups: info, note: pick.length === 1 ? "ready" : "pick one group" });
  const g = pick[0];
  const have = (await sql`SELECT id FROM hunts WHERE group_id = ${g.id} AND name = ${NAME} AND removed_at IS NULL`)[0];
  if (have) return json({ already: true, id: String(have.id), slug: g.slug });
  const tok = request.headers.get("x-seed-token");
  const pics = [];
  for (const x of GNOME) {
    const r = await saveMedia({ ownerId: me.id, groupId: g.id, purpose: "hunt", bytes: new Uint8Array(open(x, tok)), mime: "image/jpeg" });
    if (r.error) return fail(`Picture upload: ${r.error}`, 500);
    pics.push(r.id);
  }
  const c = await createHunt(g, me, { name: NAME, area: "Starts from Renate & Judah’s home", minutes: 90, clues: CLUES.length, qr: false });
  if (c.error) return fail(c.error, 409);
  const h = await huntById(c.id);
  const rows = await sql`SELECT id, n FROM hunt_clues WHERE hunt_id = ${h.id} AND removed_at IS NULL ORDER BY n`;
  const s = await saveHunt(h, me, { rules: RULES, cover: pics[0], launchAt: START,
    clues: rows.map((r, i) => ({ id: String(r.id), body: CLUES[i], hint: "", media: pics[i + 1], mediaKind: "image" })) });
  if (s.error) return fail(s.error, 500);
  await sql`INSERT INTO hunt_log (hunt_id, user_id, action, detail) VALUES (${h.id}, ${me.id}, 'seeded', ${JSON.stringify({ by: "Claude, at Judah’s request" })})`;
  return json({ ok: true, id: String(h.id), slug: g.slug, group: g.name, clues: rows.length });
});
