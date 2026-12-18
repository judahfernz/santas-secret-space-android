import { sql, userByEmail, firstName } from "@/lib/db";
import { openMatch } from "@/lib/secure";
import { route, json } from "@/lib/util";

export const dynamic = "force-dynamic";

// Every Secret Santa this person has been part of, newest first. Once one has ended,
// it also says who they bought for and who bought for them. Running ones stay secret.
export const GET = route(async (request, { email }) => {
  const me = await userByEmail(email);
  if (!me) return json({ history: [] });
  const rows = await sql`SELECT c.id, c.slug, c.name, c.status, c.budget, c.exchange_date, c.created_at, c.ended_at, c.owner_id,
      e.opt_out, e.in_draw, e.match_cipher, o.name AS organizer,
      (SELECT count(*)::int FROM entries x WHERE x.contest_id = c.id AND x.opt_out = false) AS people
    FROM entries e JOIN contests c ON c.id = e.contest_id LEFT JOIN users o ON o.id = c.owner_id
    WHERE e.user_id = ${me.id} AND c.deleted_at IS NULL ORDER BY c.created_at DESC`;
  const history = [];
  for (const r of rows) {
    const h = { slug: r.slug, name: r.name, status: r.status, year: new Date(r.created_at).getFullYear(), budget: r.budget,
      exchange: r.exchange_date, organizer: firstName(r.organizer), people: r.people, isOrganizer: r.owner_id === me.id, optOut: r.opt_out };
    if (r.status === "ended" && r.in_draw) {
      try { const gid = openMatch(r.match_cipher); h.gaveTo = (await sql`SELECT name FROM users WHERE id = ${gid}`)[0]?.name || "Someone who left"; } catch {}
      const santas = await sql`SELECT u.name, e.match_cipher FROM entries e JOIN users u ON u.id = e.user_id WHERE e.contest_id = ${r.id} AND e.in_draw = true AND e.match_cipher IS NOT NULL`;
      h.gotFrom = santas.find(s => { try { return openMatch(s.match_cipher) === String(me.id); } catch { return false; } })?.name || null;
    }
    history.push(h);
  }
  return json({ history });
}, { auth: true });
