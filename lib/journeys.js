// Journeys (22 Dec 2026, Judah: "build a tracking module to track user behaviour and understand where people are
// getting stuck"). What people do inside the app, so the super organizer can see where they give up:
//  • screens they open (page + tab) and how long they stay,
//  • what they tap (the button's label, never anything they type),
//  • errors they're shown, taps that didn't respond (rage taps: the same spot 3 times in a second),
//  • how fast the app answered (server calls and page loads), crashes,
//  • key steps, recorded by the server when they succeed (joined a group, added a wish, started a game…),
//    which make the funnels.
// No message text, no wishlist text, nothing typed. The public website keeps its own visitor counts (lib/analytics.js).
// Rows are only ever added.
import { sql } from "./db";

let ready;
export function ensureJourneys() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS app_events (
      id bigserial PRIMARY KEY,
      at timestamptz NOT NULL DEFAULT now(),
      session text NOT NULL,
      visitor text NOT NULL DEFAULT '',
      user_id uuid,
      kind text NOT NULL,
      screen text NOT NULL DEFAULT '',
      name text NOT NULL DEFAULT '',
      props jsonb,
      ms int,
      device text NOT NULL DEFAULT ''
    )`;
    await sql`CREATE INDEX IF NOT EXISTS app_events_at ON app_events (at)`;
    await sql`CREATE INDEX IF NOT EXISTS app_events_session ON app_events (session, at)`;
    await sql`CREATE INDEX IF NOT EXISTS app_events_kind ON app_events (kind, at)`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export const KINDS = new Set(["screen", "leave", "tap", "error", "rage", "api", "perf", "crash", "step"]);
const ID = /^[a-z0-9]{8,40}$/i;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const cut = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
// Never keep anything that looks personal: emails, long numbers, links.
const scrub = v => cut(v, 80).replace(/\S+@\S+/g, "(email)").replace(/https?:\/\/\S+/g, "(link)").replace(/\d{4,}/g, "#");

// A page as a screen name: /g/fernandez-family/party#games → /g/(group)/party
export function screenOf(path) {
  let p = cut(path, 200).split("?")[0];
  const [base, hash] = p.split("#");
  let s = base.replace(UUID, "(id)")
    .replace(/^\/g\/join\/[^/]+/, "/g/join/(invite)")
    .replace(/^\/g\/(?!join\b)[^/]+/, "/g/(group)")
    .replace(/^\/c\/[^/]+/, "/c/(invite)")
    .replace(/^\/organizer\/(?!santas|groups|games|traffic|blog|looks|social|giveaway|emails|push|settings|ai|rules|journeys)[^/]+/, "/organizer/(santa)")
    .replace(/^\/blog\/[^/]+/, "/blog/(post)").replace(/^\/gifts\/[^/]+/, "/gifts/(page)");
  s = s.replace(/\/game\/\(id\)|\/game\/[^/]+$/, "/game/(id)");
  if (hash && /^[a-z]{2,12}$/.test(hash)) s += "#" + hash;
  return s || "/";
}
// A server call as a route: /api/groups/fernandez-family/party → /api/groups/(group)/party
export function routeOf(url) {
  let p = cut(url, 200).split("?")[0].replace(/^https?:\/\/[^/]+/, "");
  return p.replace(UUID, "(id)").replace(/^\/api\/groups\/[^/]+/, "/api/groups/(group)").replace(/^\/api\/contests\/[^/]+/, "/api/contests/(santa)")
    .replace(/^\/api\/media\/[^/]+/, "/api/media/(id)");
}

function device(ua) {
  ua = String(ua || "");
  if (/; wv\)|Android.*Version\/[\d.]+ Chrome/.test(ua)) return "Android app";
  if (/Android/.test(ua)) return "Android";
  if (/iPhone|iPad|iPod/.test(ua)) return "iPhone";
  if (/Macintosh|Windows|Linux|CrOS/.test(ua)) return "Computer";
  return "Other";
}
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp/i;

// A batch from the browser (app/components/Journeys.js).
export async function recordBatch(b, userId, ua) {
  if (!b || !ID.test(String(b.s || "")) || BOT.test(String(ua || ""))) return 0;
  const list = Array.isArray(b.e) ? b.e.slice(0, 60) : [];
  const rows = [];
  for (const e of list) {
    if (!e || !KINDS.has(e.k) || e.k === "step") continue;
    const at = Number(e.t) && Math.abs(Date.now() - Number(e.t)) < 36e5 ? new Date(Number(e.t)) : new Date();
    let props = null;
    if (e.k === "error") props = { msg: scrub(e.m), status: Number(e.st) || null };
    if (e.k === "api") props = { n: Math.min(9999, Number(e.c) | 0), avg: Math.min(6e5, Number(e.a) | 0), max: Math.min(6e5, Number(e.x) | 0), err: Math.min(9999, Number(e.er) | 0) };
    if (e.k === "perf") props = { ttfb: Math.min(6e5, Number(e.f) | 0), load: Math.min(6e5, Number(e.l) | 0) };
    if (e.k === "crash") props = { msg: scrub(e.m) };
    rows.push({ at, kind: e.k, screen: screenOf(e.p), name: e.k === "api" || e.k === "error" ? routeOf(e.n) : scrub(e.n),
      props, ms: e.ms != null ? Math.max(0, Math.min(36e5, Number(e.ms) | 0)) : null });
  }
  if (!rows.length) return 0;
  await ensureJourneys();
  const dev = device(ua), vis = ID.test(String(b.v || "")) ? b.v : "";
  for (const r of rows)
    await sql`INSERT INTO app_events (at, session, visitor, user_id, kind, screen, name, props, ms, device)
      VALUES (${r.at}, ${b.s}, ${vis}, ${userId || null}, ${r.kind}, ${r.screen}, ${r.name}, ${r.props ? JSON.stringify(r.props) : null}::jsonb, ${r.ms}, ${dev})`;
  return rows.length;
}

// A key step, recorded by the server when it succeeds. Never throws: tracking must not break the app.
export function step(userId, name, props) {
  if (!userId) return;
  ensureJourneys().then(() => sql`INSERT INTO app_events (session, user_id, kind, name, props) VALUES ('server', ${userId}, 'step', ${cut(name, 60)}, ${props ? JSON.stringify(props) : null}::jsonb)`).catch(() => {});
}

// ---------- The report for the super organizer ----------
// Funnels: each step is "anyone who did any of these", in order, counted per person.
const SCREEN = s => ({ kind: "screen", like: s }), STEP = n => ({ kind: "step", name: n });
export const FUNNELS = [
  { key: "start", name: "Getting started", steps: [["Signed in", [STEP("signed_in")]], ["Opened a group", [SCREEN("/g/(group)%")]], ["Added a wish", [STEP("wish_added")]], ["Joined a Secret Santa", [STEP("santa_joined")]]] },
  { key: "invite", name: "From a Secret Santa invite", steps: [["Opened the invite", [SCREEN("/c/(invite)%")]], ["Signed in", [STEP("signed_in")]], ["Joined", [STEP("santa_joined")]], ["Added a wish", [STEP("wish_added")]]] },
  { key: "group", name: "From a group invite", steps: [["Opened the group link", [SCREEN("/g/join/%")]], ["Joined the group", [STEP("group_joined")]], ["Added a wish", [STEP("wish_added")]]] },
  { key: "games", name: "Live and party games", steps: [["Opened Games", [SCREEN("/g/(group)#games"), SCREEN("/g/(group)/party%")]], ["Started a game", [STEP("game_created")]], ["Game began", [STEP("game_started")]], ["Played to the end", [STEP("game_finished")]]] },
  { key: "planner", name: "Christmas planner", steps: [["Opened the planner", [SCREEN("/planner%")]], ["Added something", [STEP("planner_added")]], ["Linked a calendar", [STEP("planner_feed")]]] },
  { key: "keepsakes", name: "Time capsule and wishes jar", steps: [["Opened one", [SCREEN("/g/(group)/capsule%"), SCREEN("/g/(group)/wishes%")]], ["Put something in", [STEP("keepsake_added")]]] }
];

export async function journeysReport(days = 7) {
  await ensureJourneys();
  const d = Math.max(1, Math.min(90, Number(days) || 7));
  const since = new Date(Date.now() - d * 864e5);
  const [ov] = await sql`SELECT count(DISTINCT user_id)::int AS users, count(DISTINCT session) FILTER (WHERE session <> 'server')::int AS sessions,
      count(*) FILTER (WHERE kind = 'screen')::int AS screens, count(*) FILTER (WHERE kind = 'error')::int AS errors,
      count(*) FILTER (WHERE kind = 'rage')::int AS rage, count(*) FILTER (WHERE kind = 'crash')::int AS crashes
    FROM app_events WHERE at > ${since}`;
  const len = await sql`SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY secs) AS med, avg(n)::float AS per FROM (
      SELECT extract(epoch FROM max(at) - min(at)) AS secs, count(*) FILTER (WHERE kind = 'screen') AS n FROM app_events WHERE at > ${since} AND session <> 'server' GROUP BY session) x`;
  const screens = await sql`SELECT screen, count(*)::int AS views, count(DISTINCT coalesce(user_id::text, session))::int AS people,
      (SELECT avg(ms)::int FROM app_events l WHERE l.kind = 'leave' AND l.screen = e.screen AND l.at > ${since} AND l.ms < 1800000) AS avg_ms
    FROM app_events e WHERE kind = 'screen' AND at > ${since} GROUP BY screen ORDER BY views DESC LIMIT 25`;
  const exits = await sql`SELECT screen, count(*)::int AS n FROM (
      SELECT DISTINCT ON (session) session, screen FROM app_events WHERE at > ${since} AND kind = 'screen' ORDER BY session, at DESC) x
    GROUP BY screen ORDER BY n DESC LIMIT 12`;
  const errors = await sql`SELECT name AS route, props->>'msg' AS msg, max((props->>'status')::int) AS status, screen, count(*)::int AS n,
      count(DISTINCT coalesce(user_id::text, session))::int AS people, max(at) AS last
    FROM app_events WHERE kind = 'error' AND at > ${since} GROUP BY 1, 2, 4 ORDER BY n DESC LIMIT 25`;
  const rage = await sql`SELECT screen, name, count(*)::int AS n, count(DISTINCT session)::int AS sessions FROM app_events
    WHERE kind = 'rage' AND at > ${since} GROUP BY 1, 2 ORDER BY n DESC LIMIT 15`;
  const api = await sql`SELECT name AS route, sum((props->>'n')::int)::int AS calls,
      (sum((props->>'avg')::bigint * (props->>'n')::int) / nullif(sum((props->>'n')::int), 0))::int AS avg, max((props->>'max')::int) AS max,
      sum((props->>'err')::int)::int AS errs
    FROM app_events WHERE kind = 'api' AND at > ${since} GROUP BY 1 ORDER BY avg DESC NULLS LAST LIMIT 20`;
  const pages = await sql`SELECT screen, count(*)::int AS n, avg((props->>'ttfb')::int)::int AS ttfb, avg((props->>'load')::int)::int AS load,
      percentile_cont(0.9) WITHIN GROUP (ORDER BY (props->>'load')::int)::int AS p90
    FROM app_events WHERE kind = 'perf' AND at > ${since} GROUP BY 1 ORDER BY load DESC NULLS LAST LIMIT 15`;
  const crashes = await sql`SELECT props->>'msg' AS msg, screen, count(*)::int AS n, max(at) AS last FROM app_events WHERE kind = 'crash' AND at > ${since} GROUP BY 1, 2 ORDER BY n DESC LIMIT 10`;
  const taps = await sql`SELECT screen, name, count(*)::int AS n FROM app_events WHERE kind = 'tap' AND at > ${since} GROUP BY 1, 2 ORDER BY n DESC LIMIT 25`;
  const devices = await sql`SELECT device, count(DISTINCT session)::int AS n FROM app_events WHERE at > ${since} AND session <> 'server' GROUP BY 1 ORDER BY n DESC`;
  const daily = await sql`SELECT to_char(at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day, count(DISTINCT coalesce(user_id::text, session))::int AS people,
      count(*) FILTER (WHERE kind = 'error')::int AS errors FROM app_events WHERE at > ${since} GROUP BY 1 ORDER BY 1`;
  return { days: d, overview: { ...ov, medianSecs: len[0] && len[0].med != null ? Math.round(len[0].med) : 0, screensPerSession: len[0] && len[0].per ? Math.round(len[0].per * 10) / 10 : 0 },
    funnels: await funnels(since), screens, exits, errors, rage, api, pages, crashes, taps, devices, daily, sessions: await recentSessions(since) };
}

async function funnels(since) {
  const names = [...new Set(FUNNELS.flatMap(f => f.steps.flatMap(([, w]) => w.filter(x => x.kind === "step").map(x => x.name))))];
  const stepRows = await sql`SELECT user_id::text AS u, name, min(at) AS at FROM app_events WHERE kind = 'step' AND at > ${since} AND name = ANY(${names}) AND user_id IS NOT NULL GROUP BY 1, 2`;
  const screenRows = await sql`SELECT user_id::text AS u, screen, min(at) AS at FROM app_events WHERE kind = 'screen' AND at > ${since} AND user_id IS NOT NULL GROUP BY 1, 2`;
  const like = (pat, s) => new RegExp("^" + pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$").test(s);
  const when = (u, w) => {
    let best = null;
    for (const x of w) {
      const rows = x.kind === "step" ? stepRows.filter(r => r.u === u && r.name === x.name) : screenRows.filter(r => r.u === u && like(x.like, r.screen));
      for (const r of rows) if (!best || r.at < best) best = r.at;
    }
    return best;
  };
  const users = [...new Set([...stepRows, ...screenRows].map(r => r.u))];
  return FUNNELS.map(f => {
    const counts = f.steps.map(() => 0);
    for (const u of users) {
      // Count each step reached, in order (a later step without the earlier ones doesn't count).
      for (let i = 0; i < f.steps.length; i++) { if (!when(u, f.steps[i][1])) break; counts[i]++; }
    }
    return { key: f.key, name: f.name, steps: f.steps.map(([label], i) => ({ label, n: counts[i] })) };
  });
}

async function recentSessions(since) {
  return await sql`SELECT e.session, min(e.at) AS start, max(e.at) AS last, count(*) FILTER (WHERE e.kind = 'screen')::int AS screens,
      count(*) FILTER (WHERE e.kind IN ('error', 'crash'))::int AS errors, count(*) FILTER (WHERE e.kind = 'rage')::int AS rage,
      max(e.device) AS device, max(u.name) AS name,
      (SELECT screen FROM app_events l WHERE l.session = e.session AND l.kind = 'screen' ORDER BY l.at DESC LIMIT 1) AS ended
    FROM app_events e LEFT JOIN users u ON u.id = e.user_id
    WHERE e.at > ${since} AND e.session <> 'server' GROUP BY e.session ORDER BY max(e.at) DESC LIMIT 40`;
}

// One visit, step by step: what they saw, tapped, and what went wrong.
export async function sessionTimeline(session) {
  if (!ID.test(String(session || ""))) return [];
  await ensureJourneys();
  return await sql`SELECT at, kind, screen, name, props, ms FROM app_events WHERE session = ${session} ORDER BY at, id LIMIT 500`;
}
