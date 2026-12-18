import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables } from "@/lib/groups";
import { ensureGameTables } from "@/lib/games/db";
import { ensureBlog } from "@/lib/blog";
import { trafficSummary } from "@/lib/analytics";
import { aiReady } from "@/lib/ai";
import { route, json } from "@/lib/util";

export const dynamic = "force-dynamic";

// Organizer panel → Overview: what's happening in everything you run, and (for the super organizer) across the whole site.
// Counts and dates only. Matches are never read here.
export const GET = route(async (request, { email, isSuper }) => {
  await ensureGroupTables(); await ensureGameTables();
  const me = await ensureUser(email);
  const mine = await sql`SELECT c.id, c.slug, c.name, c.status, c.close_at, c.exchange_on, c.locked_at,
      (SELECT count(*)::int FROM entries e WHERE e.contest_id = c.id AND e.opt_out = false) AS people,
      (SELECT count(*)::int FROM entries e WHERE e.contest_id = c.id AND e.email_status = 'failed') AS failed,
      (SELECT count(*)::int FROM entries e WHERE e.contest_id = c.id AND e.opt_out = false
         AND NOT EXISTS (SELECT 1 FROM wishlist w WHERE w.user_id = e.user_id)) AS no_wishes
    FROM contests c WHERE c.deleted_at IS NULL AND (c.owner_id = ${me.id} OR c.id IN (SELECT contest_id FROM contest_organizers WHERE user_id = ${me.id}))
    ORDER BY c.created_at DESC`;
  const groups = await sql`SELECT g.id, g.name, m.role,
      (SELECT count(*)::int FROM group_members x WHERE x.group_id = g.id AND x.left_at IS NULL) AS members
    FROM groups g JOIN group_members m ON m.group_id = g.id AND m.user_id = ${me.id} AND m.left_at IS NULL WHERE g.deleted_at IS NULL`;
  const today = new Date().toISOString().slice(0, 10);
  const games = await sql`SELECT s.id, s.name, s.kind, s.start_date, s.rounds, s.interval_days, g.name AS group_name,
      COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS group_slug,
      (SELECT count(*)::int FROM game_plays p WHERE p.series_id = s.id AND p.finished_at IS NOT NULL AND p.started_at >= now() - interval '1 day') AS plays_today
    FROM game_series s JOIN groups g ON g.id = s.group_id AND g.deleted_at IS NULL
    WHERE s.cancelled_at IS NULL AND s.start_date <= ${today}
      AND (s.start_date::date + ((s.rounds - 1) * COALESCE(s.interval_days, 1)))::date >= ${today}::date
      AND EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = ${me.id} AND m.left_at IS NULL)
    ORDER BY s.start_date DESC LIMIT 10`;

  // Things worth a look, most urgent first.
  const now = Date.now();
  const attention = [];
  for (const c of mine) {
    if (c.status === "open" && c.close_at && new Date(c.close_at) - now < 7 * 864e5 && new Date(c.close_at) > now)
      attention.push({ kind: "draw", id: c.id, name: c.name, at: c.close_at, text: c.people < 3 ? `Names are drawn soon but only ${c.people} joined (3 needed)` : `Names are drawn soon, ${c.people} people in` });
    else if (c.status === "open" && c.people < 3) attention.push({ kind: "people", id: c.id, name: c.name, text: `${c.people} joined. Share the invite link (3 needed to draw)` });
    if (c.failed > 0) attention.push({ kind: "email", id: c.id, name: c.name, text: `${c.failed} email${c.failed === 1 ? "" : "s"} didn’t arrive. Resend from People` });
    if (c.status === "locked" && c.no_wishes > 0) attention.push({ kind: "wishes", id: c.id, name: c.name, text: `${c.no_wishes} ${c.no_wishes === 1 ? "person has" : "people have"} no wishlist. Send a reminder` });
  }
  const dates = [];
  for (const c of mine) {
    if (c.status === "open" && c.close_at && new Date(c.close_at) > now) dates.push({ id: c.id, name: c.name, what: "Names drawn", at: c.close_at });
    if (c.exchange_on && c.exchange_on >= today && c.status !== "ended") dates.push({ id: c.id, name: c.name, what: "Gift exchange", at: c.exchange_on + "T12:00:00Z" });
  }
  dates.sort((a, b) => new Date(a.at) - new Date(b.at));

  const out = {
    mine: { santas: mine.length, open: mine.filter(c => c.status === "open").length, drawn: mine.filter(c => c.status === "locked").length,
      ended: mine.filter(c => c.status === "ended").length, people: mine.reduce((n, c) => n + c.people, 0),
      groups: groups.length, adminOf: groups.filter(g => g.role === "admin").length, members: groups.reduce((n, g) => n + g.members, 0), games: games.length },
    attention: attention.slice(0, 8), dates: dates.slice(0, 6), games,
    recent: mine.slice(0, 5).map(c => ({ id: c.id, slug: c.slug, name: c.name, status: c.status, people: c.people }))
  };

  if (isSuper) {
    await ensureBlog();
    const [site] = await sql`SELECT
        (SELECT count(*)::int FROM users) AS users,
        (SELECT count(*)::int FROM users WHERE created_at >= now() - interval '7 days') AS users_week,
        (SELECT count(*)::int FROM contests WHERE deleted_at IS NULL) AS santas,
        (SELECT count(*)::int FROM contests WHERE deleted_at IS NULL AND status = 'open') AS santas_open,
        (SELECT count(*)::int FROM contests WHERE deleted_at IS NULL AND status = 'locked') AS santas_drawn,
        (SELECT count(*)::int FROM contests WHERE deleted_at IS NULL AND created_at >= now() - interval '7 days') AS santas_week,
        (SELECT count(*)::int FROM entries e JOIN contests c ON c.id = e.contest_id AND c.deleted_at IS NULL WHERE e.opt_out = false) AS entries,
        (SELECT count(*)::int FROM groups WHERE deleted_at IS NULL) AS groups,
        (SELECT count(*)::int FROM group_members WHERE left_at IS NULL) AS members,
        (SELECT count(*)::int FROM game_series WHERE cancelled_at IS NULL) AS games,
        (SELECT count(*)::int FROM game_plays WHERE finished_at IS NOT NULL AND started_at >= now() - interval '1 day') AS plays_day,
        (SELECT count(*)::int FROM wishlist) AS wishes,
        (SELECT count(*)::int FROM entries WHERE email_status = 'failed') AS failed_emails,
        (SELECT count(*)::int FROM blog_posts WHERE published_at <= now()) AS posts,
        (SELECT max(published_at) FROM blog_posts) AS last_post`;
    // Tables made by other parts of the site may not exist yet on a new database, so each of these can come back empty.
    const one = async (q, k) => { try { site[k] = (await q)[0].n; } catch { site[k] = null; } };
    await one(sql`SELECT COALESCE(sum(sent), 0)::int AS n FROM push_log WHERE at >= now() - interval '7 days'`, "push_week");
    await one(sql`SELECT count(*)::int AS n FROM elf_log WHERE at >= now() - interval '7 days'`, "elf_week");
    await one(sql`SELECT count(*)::int AS n FROM install_events WHERE event = 'installed' AND at >= now() - interval '30 days'`, "installs_month");
    let traffic = null;
    try { traffic = await trafficSummary(); } catch (e) { console.error("traffic", e); }
    out.site = site; out.traffic = traffic;
    out.health = { ai: await aiReady().catch(() => false), aiKey: !!process.env.ANTHROPIC_API_KEY, email: !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
      cronSecret: !!process.env.CRON_SECRET, push: true };
  }
  return json(out);
}, { auth: true });
