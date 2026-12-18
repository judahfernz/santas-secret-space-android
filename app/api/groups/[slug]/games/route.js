import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureGameTables, glog, tzOr, seriesView } from "@/lib/games/db";
import { TYPE_IDS, suggestMix, localNow, validTz } from "@/lib/games/engine";
import { route, json, fail, body, clip } from "@/lib/util";

export const dynamic = "force-dynamic";

async function gate(email, slug) {
  await ensureGroupTables(); await ensureGameTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}

// Every game in the group, newest first, as this viewer sees it (their own time zone decides which day is open).
export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const tz = tzOr(new URL(request.url).searchParams.get("tz"));
  const list = await sql`SELECT * FROM game_series WHERE group_id = ${g.id} ORDER BY cancelled_at NULLS FIRST, start_date DESC, created_at DESC LIMIT 30`;
  const games = [];
  for (const s of list) {
    const lock = (await sql`SELECT tz FROM game_plays WHERE series_id = ${s.id} AND user_id = ${me.id} ORDER BY started_at LIMIT 1`)[0];
    const v = await seriesView(s, me, lock ? lock.tz : tz);
    games.push({ id: v.id, name: v.name, kind: v.kind, status: v.status, startDate: v.startDate, rounds: v.rounds, today: v.today, me: v.me,
      leader: v.board[0] ? { name: v.board[0].name, total: v.board[0].total } : null, players: v.board.length, winner: v.winner, amOrganizer: v.amOrganizer,
      played: v.days.filter(d => d.state === "played").length });
  }
  return json({ games, types: TYPE_IDS });
}, { auth: true });

// Any member can start a game; they become its organizer and can add co-organizers.
export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  if (b.action === "suggest") {
    const n = Math.min(60, Math.max(1, Number(b.rounds) || 24));
    return json({ lineup: suggestMix(n, `${g.id}:${Date.now()}`) });
  }
  const kind = ["advent", "weekly", "once"].includes(b.kind) ? b.kind : "advent";
  const name = clip(b.name, 60) || (kind === "advent" ? "Advent calendar" : kind === "weekly" ? "Weekly puzzle" : "Family challenge");
  const tz = tzOr(b.tz);
  const today = localNow(tz).date;
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(b.startDate || "") ? b.startDate : today;
  if (startDate < today) return fail("Pick a start date from today onwards.");
  const maxR = kind === "once" ? 1 : kind === "weekly" ? 52 : 31;
  const rounds = Math.min(maxR, Math.max(1, Number(b.rounds) || (kind === "advent" ? (/^\d{4}-12-(\d{2})$/.test(startDate) && +startDate.slice(8) <= 24 ? 25 - +startDate.slice(8) : 24) : kind === "weekly" ? 8 : 1)));
  const interval = kind === "weekly" ? 7 : 1;
  const openHour = Math.min(23, Math.max(0, Number.isInteger(Number(b.openHour)) && b.openHour !== "" && b.openHour != null ? Number(b.openHour) : 7));
  let lineup = Array.isArray(b.lineup) ? b.lineup.slice(0, rounds).map(t => (TYPE_IDS.includes(t) ? t : null)) : [];
  const fill = suggestMix(rounds, `${g.id}:${name}:${startDate}`);
  lineup = Array.from({ length: rounds }, (_, i) => lineup[i] || fill[i]);
  const s = (await sql`INSERT INTO game_series (group_id, name, kind, start_date, rounds, interval_days, open_hour, lineup, created_by)
    VALUES (${g.id}, ${name}, ${kind}, ${startDate}, ${rounds}, ${interval}, ${openHour}, ${JSON.stringify(lineup)}::jsonb, ${me.id}) RETURNING *`)[0];
  const co = [];
  for (const uid of (Array.isArray(b.coOrganizers) ? b.coOrganizers : []).slice(0, 5)) {
    if (String(uid) === String(me.id) || !(await memberRow(g.id, uid))) continue;
    await sql`INSERT INTO game_organizers (series_id, user_id, added_by) VALUES (${s.id}, ${uid}, ${me.id}) ON CONFLICT DO NOTHING`;
    co.push(uid);
  }
  for (const p of (Array.isArray(b.prizes) ? b.prizes : []).slice(0, 10)) {
    const title = clip(p && p.title, 120);
    if (!title) continue;
    await sql`INSERT INTO game_prizes (series_id, place, title, url, image, price, added_by, hide_price, hide_link)
      VALUES (${s.id}, ${Number(p.place) || null}, ${title}, ${clip(p.url, 600) || null}, ${clip(p.image, 600) || null}, ${clip(p.price, 40) || null}, ${me.id}, ${p.hidePrice === true}, ${p.hideLink === true})`;
  }
  await glog(s.id, me.id, "created", { kind, name, startDate, rounds, openHour, lineup, coOrganizers: co, tz: validTz(b.tz) ? b.tz : null });
  await log(g.id, me.id, "game_created", { seriesId: s.id, name, kind });
  return json({ id: s.id });
}, { auth: true });
