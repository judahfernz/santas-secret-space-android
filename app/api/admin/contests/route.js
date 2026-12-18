import { sql, ensureUser } from "@/lib/db";
import { randomInt } from "@/lib/secure";
import { cleanName } from "@/lib/groups";
import { ensureContestGroup, contestGroupFor } from "@/lib/contestgroups";
import { route, json, fail, body, clip, normEmail } from "@/lib/util";

export const dynamic = "force-dynamic";

// My Secret Santas (ones I created or co-organize). The super organizer can pass ?owner=<email> to see another organizer's, or ?scope=all.
export const GET = route(async (request, { email, isSuper }) => {
  const q = new URL(request.url).searchParams;
  const scope = isSuper && q.get("scope") === "all" ? "all" : null;
  const ownerEmail = isSuper && q.get("owner") ? normEmail(q.get("owner")) : email;
  const rows = scope === "all"
    ? await sql`SELECT c.id, c.slug, c.name, c.budget, c.exchange_date, c.close_at, c.status, c.locked_at, c.created_at, u.email AS owner_email, u.name AS owner_name,
        (SELECT count(*)::int FROM entries e WHERE e.contest_id = c.id AND e.opt_out = false) AS people
      FROM contests c LEFT JOIN users u ON u.id = c.owner_id WHERE c.deleted_at IS NULL ORDER BY c.created_at DESC`
    : await sql`SELECT c.id, c.slug, c.name, c.budget, c.exchange_date, c.close_at, c.status, c.locked_at, c.created_at, u.email AS owner_email, u.name AS owner_name,
        (SELECT count(*)::int FROM entries e WHERE e.contest_id = c.id AND e.opt_out = false) AS people
      FROM contests c JOIN users u ON u.id = c.owner_id
      WHERE c.deleted_at IS NULL AND (u.email = ${ownerEmail}
         OR c.id IN (SELECT co.contest_id FROM contest_organizers co JOIN users x ON x.id = co.user_id WHERE x.email = ${ownerEmail}))
      ORDER BY c.created_at DESC`;
  return json({ contests: rows.map(r => ({ ...r, role: r.owner_email === ownerEmail ? "owner" : "co" })), owner: ownerEmail });
}, { auth: true });

// Anyone signed in can start their own Secret Santa.
export const POST = route(async (request, { email }) => {
  const b = await body(request);
  const name = clip(b.name, 80);
  if (!name) return fail("Give your Secret Santa a name.");
  let closeAt = null;
  if (b.closeAt) { const d = new Date(b.closeAt); if (isNaN(d)) return fail("That draw date isn’t valid."); closeAt = d.toISOString(); }
  const me = await ensureUser(email);
  const mine = (await sql`SELECT count(*)::int AS n FROM contests WHERE owner_id = ${me.id} AND deleted_at IS NULL`)[0].n;
  if (mine >= 25) return fail("You’ve reached 25 Secret Santas. Delete an old one first.");
  if (b.organizerName && !me.name) await sql`UPDATE users SET name = ${clip(b.organizerName, 60)} WHERE id = ${me.id}`;
  // Readable name plus a short code: the link itself lets people join before the draw, so it must not be guessable.
  const base = cleanName(name, 32, "santa");
  const code = Array.from({ length: 5 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");
  const on = /^\d{4}-\d{2}-\d{2}$/.test(String(b.exchangeOn || "")) ? b.exchangeOn : "";
  const dateText = on ? new Date(on + "T12:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : clip(b.date, 40);
  const rows = await sql`INSERT INTO contests (slug, name, budget, exchange_date, exchange_on, rules, close_at, owner_id)
    VALUES (${base + "-" + code}, ${name}, ${clip(b.budget, 40)}, ${dateText}, ${on}, ${clip(b.rules, 2000)}, ${closeAt}, ${me.id}) RETURNING *`;
  // Every Secret Santa lives in a group. One started from a group is linked to it by the group page; any other gets its own, with the same name.
  let group = null;
  // Pages inside a group (/g/...) link the new Secret Santa to that group straight after, so they don't get a second one.
  let fromGroupPage = false;
  try { fromGroupPage = new URL(request.headers.get("referer") || "").pathname.startsWith("/g/"); } catch {}
  if (!b.inGroup && !fromGroupPage) { try { await ensureContestGroup(rows[0], { force: true }); group = await contestGroupFor(rows[0].id, me.id); } catch (e) { console.error("new santa group", e); } }
  return json({ id: rows[0].id, slug: rows[0].slug, group });
}, { auth: true });
