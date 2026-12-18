import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables, memberRow, log } from "@/lib/groups";
import { ensureGameTables, glog, tzOr, seriesView, roundFor, organizersOf } from "@/lib/games/db";
import { TYPES, TYPE_IDS, score, wordFeedback, roundState, roundDate, addDays, localNow, isRevealed } from "@/lib/games/engine";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";
import { ensureDailyTables, rememberTz } from "@/lib/daily";
import { nudgeLine } from "@/lib/reminders";
import { userLang } from "@/lib/langstore";
import { pushTo } from "@/lib/push";

export const dynamic = "force-dynamic";
const WINDOW = 2 * 3600e3; // a started game can be finished for up to 2 hours

async function gate(email, id) {
  await ensureGroupTables(); await ensureGameTables();
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return { err: fail("This game doesn’t exist.", 404) };
  const s = (await sql`SELECT * FROM game_series WHERE id = ${id}`)[0];
  if (!s) return { err: fail("This game doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(s.group_id, me.id))) return { err: fail("Only members of this group can play.", 403) };
  const g = (await sql`SELECT COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = groups.id ORDER BY l.created_at LIMIT 1), slug) AS slug, name, kind FROM groups WHERE id = ${s.group_id}`)[0];
  return { s, me, g };
}
// Your time zone is fixed for a game once you first play it, so nobody can hop zones to replay a day.
async function tzFor(s, me, asked) {
  const lock = (await sql`SELECT tz FROM game_plays WHERE series_id = ${s.id} AND user_id = ${me.id} ORDER BY started_at LIMIT 1`)[0];
  return lock ? lock.tz : tzOr(asked);
}
// Answers are shown the next day, once the day has closed for the game's players. Never waits for everyone to play.
const revealed = async (s, day) => isRevealed(s, day, await sql`SELECT day, tz, started_at, finished_at FROM game_plays WHERE series_id = ${s.id}`);
const safeResult = (p, type) => {
  if (!p || !p.finished_at) return null;
  const d = p.detail || {};
  return { base: p.base, bonus: p.bonus, total: p.total, right: d.right, solved: d.solved, valid: d.valid, value: d.value, guesses: d.guesses,
    marks: type === "word" && p.state && Array.isArray(p.state.marks) ? p.state.marks : undefined,
    seconds: Math.round((new Date(p.finished_at) - new Date(p.started_at)) / 1000), type };
};
const answerOf = (type, detail) => {
  const d = detail || {};
  return { key: d.key, why: d.why, words: d.words, sol: d.sol, example: d.example, target: d.target, word: d.word };
};

export const GET = route(async (request, { email, params }) => {
  const { s, me, g, err } = await gate(email, params.id);
  if (err) return err;
  const q = new URL(request.url).searchParams;
  const tz = await tzFor(s, me, q.get("tz"));
  rememberTz(me.id, q.get("tz")).catch(() => {});
  const v = await seriesView(s, me, tz);
  v.group = g;
  v.types = TYPES;
  v.lineup = v.amOrganizer ? s.lineup : null;
  v.tzLocked = !!(await sql`SELECT 1 FROM game_plays WHERE series_id = ${s.id} AND user_id = ${me.id} LIMIT 1`)[0];
  v.lockedDays = (await sql`SELECT day FROM game_rounds WHERE series_id = ${s.id}`).map(r => r.day);
  const day = Number(q.get("day"));
  if (day >= 1 && day <= s.rounds) {
    const p = (await sql`SELECT * FROM game_plays WHERE series_id = ${s.id} AND day = ${day} AND user_id = ${me.id}`)[0];
    const open = await revealed(s, day);
    // Nobody played that day: make the day's puzzle now so its answers can still be shown.
    const r = (await sql`SELECT * FROM game_rounds WHERE series_id = ${s.id} AND day = ${day}`)[0] || (open ? await roundFor(s, day) : null);
    const top = (await sql`SELECT p.total, u.name, p.user_id FROM game_plays p JOIN users u ON u.id = p.user_id WHERE p.series_id = ${s.id} AND p.day = ${day} AND p.finished_at IS NOT NULL ORDER BY p.total DESC, p.finished_at`)
      .map(x => ({ name: x.name, total: x.total, isMe: String(x.user_id) === String(me.id) }));
    v.round = { day, type: s.lineup[day - 1], date: roundDate(s, day), result: safeResult(p, s.lineup[day - 1]),
      public: p || open ? (r ? r.public : null) : null, state: p ? p.state : null,
      answer: open && r ? answerOf(r.type, p && p.detail && Object.keys(p.detail).length ? p.detail : score(r.type, r.answer, null, 0, r.public).detail) : null,
      revealed: open, scores: p && p.finished_at || open ? top : null };
  }
  return json(v);
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const { s, me, err } = await gate(email, params.id);
  if (err) return err;
  const b = await body(request);
  const a = b.action;

  // ---------- Playing ----------
  if (["start", "guess", "submit"].includes(a)) {
    if (s.cancelled_at) return fail("This game was cancelled.");
    const day = Number(b.day);
    if (!(day >= 1 && day <= s.rounds)) return fail("That day doesn’t exist.");
    const type = s.lineup[day - 1];
    let p = (await sql`SELECT * FROM game_plays WHERE series_id = ${s.id} AND day = ${day} AND user_id = ${me.id}`)[0];
    if (a === "start") {
      if (p && p.finished_at) return fail("You’ve already played this day.");
      if (!p) {
        const tz = await tzFor(s, me, b.tz);
        const st = roundState(s, day, tz);
        if (st === "locked") return fail("This day hasn’t opened yet.");
        if (st === "missed") return fail("This day has closed. Missed days can’t be played later.");
        if (await revealed(s, day)) return fail("This day has closed and its answers are out. Missed days can’t be played later.");
        await roundFor(s, day);
        await sql`INSERT INTO game_plays (series_id, day, user_id, tz) VALUES (${s.id}, ${day}, ${me.id}, ${tz}) ON CONFLICT DO NOTHING`;
        p = (await sql`SELECT * FROM game_plays WHERE series_id = ${s.id} AND day = ${day} AND user_id = ${me.id}`)[0];
        await glog(s.id, me.id, "play_started", { day, type, tz });
      }
      const r = await roundFor(s, day);
      const left = WINDOW - (Date.now() - new Date(p.started_at));
      if (left <= 0) return json(await finish(s, p, r, null));
      return json({ day, type, public: r.public, state: p.state, startedAt: p.started_at, secondsLeft: Math.floor(left / 1000) });
    }
    if (!p) return fail("Start the game first.");
    if (p.finished_at) return fail("You’ve already played this day.");
    const r = await roundFor(s, day);
    const late = Date.now() - new Date(p.started_at) > WINDOW;
    if (a === "guess") {
      if (type !== "word") return fail("Guesses are for the daily word.");
      if (late) return json(await finish(s, p, r, null));
      const g = String(b.guess || "").trim().toLowerCase();
      if (!/^[a-z]{5}$/.test(g)) return fail("Type a 5-letter word.");
      const guesses = [...(p.state.guesses || []), g], marks = [...(p.state.marks || []), wordFeedback(g, r.answer.word)];
      const state = { guesses, marks };
      await sql`UPDATE game_plays SET state = ${JSON.stringify(state)}::jsonb WHERE id = ${p.id}`;
      if (g === r.answer.word || guesses.length >= 6) return json({ marks, ...(await finish(s, { ...p, state }, r, null)) });
      return json({ marks, done: false });
    }
    // submit
    return json(await finish(s, p, r, late ? null : b.given));
  }

  // ---------- Nudging a relative who hasn't played today ----------
  // One nudge per person per day from each player, at most 3 nudges a day for anyone. Push only, never email.
  if (a === "nudge") {
    await ensureDailyTables();
    if (s.cancelled_at) return fail("This game was cancelled.");
    const tz = await tzFor(s, me, b.tz);
    const today = localNow(tz).date;
    const day = Math.round((Date.parse(today) - Date.parse(s.start_date)) / 864e5 / s.interval_days) + 1;
    if (!(day >= 1 && day <= s.rounds) || roundDate(s, day) !== today) return fail("There’s no game today.");
    const mine = (await sql`SELECT finished_at FROM game_plays WHERE series_id = ${s.id} AND day = ${day} AND user_id = ${me.id}`)[0];
    if (!mine || !mine.finished_at) return fail("Play today’s game first, then you can nudge the others.");
    const to = String(b.userId || "");
    if (!/^[0-9a-f-]{36}$/i.test(to) || to === String(me.id) || !(await memberRow(s.group_id, to))) return fail("Pick someone in this group.");
    if ((await sql`SELECT 1 FROM game_plays WHERE series_id = ${s.id} AND day = ${day} AND user_id = ${to} AND finished_at IS NOT NULL`).length) return fail("They’ve already played today.");
    const got = (await sql`SELECT count(*)::int AS n FROM game_nudges WHERE series_id = ${s.id} AND day = ${day} AND to_id = ${to}`)[0].n;
    if (got >= 3) return fail("They’ve had enough nudges for today 😄");
    const ins = await sql`INSERT INTO game_nudges (series_id, day, from_id, to_id) VALUES (${s.id}, ${day}, ${me.id}, ${to}) ON CONFLICT DO NOTHING RETURNING id`;
    if (!ins.length) return fail("You’ve already nudged them today.");
    const t = TYPES[s.lineup[day - 1]] || {};
    const who = String(me.name || "").trim().split(/\s+/)[0] || "Someone";
    const lang = await userLang(to);
    const door = lang === "nb" ? (s.kind === "advent" ? "luke" : s.kind === "weekly" ? "uke" : "dag") : s.kind === "advent" ? "door" : s.kind === "weekly" ? "week" : "day";
    const words = nudgeLine({ lang, who, type: t.name, icon: t.icon, game: s.name, day, door }, `${to}:${today}:${me.id}`);
    const g = (await sql`SELECT COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = groups.id ORDER BY l.created_at LIMIT 1), slug) AS slug, name FROM groups WHERE id = ${s.group_id}`)[0];
    const r = await pushTo(to, "game_nudge", { ...words, who, game: s.name, group: g.name }, `${baseUrl(request)}/g/${g.slug}/game/${s.id}`).catch(() => null);
    await glog(s.id, me.id, "nudge", { day, to, delivered: r ? r.sent : 0 });
    return json({ ok: true, delivered: !!(r && r.sent) });
  }

  // ---------- Organizing ----------
  const orgs = await organizersOf(s);
  if (!orgs.has(String(me.id))) return fail("Only this game’s organizers can change it.", 403);
  const started = !!(await sql`SELECT 1 FROM game_plays WHERE series_id = ${s.id} LIMIT 1`)[0];

  if (a === "update") {
    const changes = {};
    const name = clip(b.name, 60);
    if (name && name !== s.name) changes.name = name;
    if (!started) {
      if (b.openHour != null && b.openHour !== "" && Number(b.openHour) >= 0 && Number(b.openHour) <= 23 && Number(b.openHour) !== s.open_hour) changes.open_hour = Number(b.openHour);
      if (/^\d{4}-\d{2}-\d{2}$/.test(b.startDate || "") && b.startDate !== s.start_date) {
        if (b.startDate < localNow(tzOr(b.tz)).date) return fail("Pick a start date from today onwards.");
        changes.start_date = b.startDate;
      }
    } else if (b.openHour != null || b.startDate) return fail("The start date and opening time can’t change once someone has played.");
    if (!Object.keys(changes).length) return json({ ok: true });
    await sql`UPDATE game_series SET name = ${changes.name || s.name}, open_hour = ${changes.open_hour ?? s.open_hour}, start_date = ${changes.start_date || s.start_date} WHERE id = ${s.id}`;
    await glog(s.id, me.id, "updated", { before: { name: s.name, open_hour: s.open_hour, start_date: s.start_date }, after: changes });
    return json({ ok: true });
  }
  if (a === "lineup") {
    // Only days nobody has opened yet can change.
    const fixed = new Set((await sql`SELECT day FROM game_rounds WHERE series_id = ${s.id}`).map(r => r.day));
    const want = Array.isArray(b.lineup) ? b.lineup : [];
    const next = s.lineup.map((t, i) => (fixed.has(i + 1) || !TYPE_IDS.includes(want[i]) ? t : want[i]));
    await sql`UPDATE game_series SET lineup = ${JSON.stringify(next)}::jsonb WHERE id = ${s.id}`;
    await glog(s.id, me.id, "lineup", { before: s.lineup, after: next });
    return json({ ok: true, lineup: next });
  }
  if (a === "addOrganizer" || a === "removeOrganizer") {
    const uid = String(b.userId || "");
    if (a === "addOrganizer") {
      if (!(await memberRow(s.group_id, uid))) return fail("Pick someone in this group.");
      await sql`INSERT INTO game_organizers (series_id, user_id, added_by) VALUES (${s.id}, ${uid}, ${me.id}) ON CONFLICT DO NOTHING`;
    } else {
      if (uid === String(s.created_by)) return fail("The person who started the game stays an organizer.");
      await sql`DELETE FROM game_organizers WHERE series_id = ${s.id} AND user_id = ${uid}`;
    }
    await glog(s.id, me.id, a, { userId: uid });
    return json({ ok: true });
  }
  if (a === "addPrize") {
    const title = clip(b.title, 120);
    if (!title) return fail("Give the prize a name.");
    if ((await sql`SELECT count(*)::int AS n FROM game_prizes WHERE series_id = ${s.id} AND removed_at IS NULL`)[0].n >= 10) return fail("A game can have up to 10 prizes.");
    const row = (await sql`INSERT INTO game_prizes (series_id, place, title, url, image, price, added_by, hide_price, hide_link)
      VALUES (${s.id}, ${Number(b.place) || null}, ${title}, ${clip(b.url, 600) || null}, ${clip(b.image, 600) || null}, ${clip(b.price, 40) || null}, ${me.id}, ${b.hidePrice === true}, ${b.hideLink === true}) RETURNING id`)[0];
    await glog(s.id, me.id, "prize_added", { id: row.id, title, place: Number(b.place) || null, url: clip(b.url, 600) || null, hidePrice: b.hidePrice === true, hideLink: b.hideLink === true });
    return json({ ok: true });
  }
  if (a === "prizeHide") {
    // Show or hide a prize's price and shop link from players. Logged; nothing else about the prize changes.
    const r = await sql`UPDATE game_prizes SET hide_price = ${b.hidePrice === true}, hide_link = ${b.hideLink === true}
                        WHERE id = ${Number(b.prizeId) || 0} AND series_id = ${s.id} AND removed_at IS NULL RETURNING id`;
    if (!r.length) return fail("That prize isn’t here any more.");
    await glog(s.id, me.id, "prize_visibility", { id: r[0].id, hidePrice: b.hidePrice === true, hideLink: b.hideLink === true });
    return json({ ok: true });
  }
  if (a === "removePrize") {
    await sql`UPDATE game_prizes SET removed_at = now() WHERE id = ${Number(b.prizeId) || 0} AND series_id = ${s.id} AND removed_at IS NULL`;
    await glog(s.id, me.id, "prize_removed", { id: Number(b.prizeId) || 0 });
    return json({ ok: true });
  }
  if (a === "cancel") {
    if (s.cancelled_at) return json({ ok: true });
    await sql`UPDATE game_series SET cancelled_at = now() WHERE id = ${s.id}`;
    await glog(s.id, me.id, "cancelled", {});
    await log(s.group_id, me.id, "game_cancelled", { seriesId: s.id, name: s.name });
    return json({ ok: true });
  }
  return fail("Unknown action.");
}, { auth: true });

// Scores a play once and keeps everything. Answers themselves stay hidden until the next day.
async function finish(s, p, r, given) {
  const fin = new Date();
  const secs = Math.max(1, Math.round((fin - new Date(p.started_at)) / 1000));
  const sc = score(r.type, r.answer, given, secs, { ...(p.state || {}), ...(r.public || {}) });
  const upd = (await sql`UPDATE game_plays SET finished_at = ${fin.toISOString()}, given = ${JSON.stringify(given ?? null)}::jsonb, base = ${sc.base}, bonus = ${sc.bonus}, total = ${sc.total}, detail = ${JSON.stringify(sc.detail)}::jsonb
    WHERE id = ${p.id} AND finished_at IS NULL RETURNING *`)[0];
  const row = upd || (await sql`SELECT * FROM game_plays WHERE id = ${p.id}`)[0];
  if (upd) await glog(s.id, p.user_id, "play_finished", { day: p.day, type: r.type, total: sc.total, seconds: secs });
  // The player's streak after this game, and whether it just reached a milestone worth celebrating.
  let streak = 0, milestone = null;
  try {
    const me = (await sql`SELECT * FROM users WHERE id = ${p.user_id}`)[0];
    const v = await seriesView(s, me, p.tz);
    streak = v.me.streak;
    if (upd && [3, 5, 7, 10, 14, 21, 24, 30, 50, 100].includes(streak)) milestone = streak;
  } catch {}
  return { done: true, result: safeResult(row, r.type), revealed: await revealed(s, p.day), streak, milestone };
}
