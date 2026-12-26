// Treasure hunt (24 Dec 2026, Judah). A live game: an organizer sets up clues (words, a picture or a PDF, and an
// optional hint), picks a rough area and how long it runs, then launches it. A countdown starts at launch.
//  • Anyone in the group signs up a team (a name, an emoji and their teammates' names, which can be anybody). Each
//    team gets a join link so teammates who aren't in the group (other kids, friends) can join that team, and only
//    that team: they see the hunt and nothing else of the group.
//  • A team sees one clue at a time. To move on they must take a photo at the spot. Two ways:
//      1. Scan the clue's QR code (hidden at the spot, printed from the organizer's sheet), then take the photo:
//         approved at once, next clue.
//      2. Just take the photo and send it: the organizer approves it (or sends it back) and the next clue opens.
//  • When the countdown ends, or every team has finished, the hunt is over. Each team gets a reel of its photos.
// Organizers: whoever made the hunt and the group's admins. They see every clue and every photo, and they don't play.
// Nothing is ever deleted: removals only mark rows removed, and every action is logged (hunt_log).
import crypto from "crypto";
import { sql, firstName } from "./db";
import { ensureGroupTables, memberRow } from "./groups";

export const MAX_CLUES = 30, MAX_TEAMS = 40, MAX_NAMES = 12;
export const TEAM_EMOJI = ["🦌", "⛄", "🎅", "🧝", "🐧", "🌟", "🎄", "🍪", "🔔", "🎁", "🐻‍❄️", "🦉"];

let ready;
export function ensureHunt() {
  if (!ready) ready = (async () => {
    await ensureGroupTables();
    await sql`CREATE TABLE IF NOT EXISTS hunts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), group_id uuid NOT NULL, created_by uuid NOT NULL,
      name text NOT NULL, area text, minutes int NOT NULL DEFAULT 60, status text NOT NULL DEFAULT 'draft',
      started_at timestamptz, ends_at timestamptz, ended_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(), removed_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS hunts_group ON hunts (group_id, created_at)`;
    // 24 Dec 2026: a start time (the hunt launches itself), rules, a cover picture, and whether QR codes are used.
    await sql`ALTER TABLE hunts ADD COLUMN IF NOT EXISTS launch_at timestamptz`;
    await sql`ALTER TABLE hunts ADD COLUMN IF NOT EXISTS rules text`;
    await sql`ALTER TABLE hunts ADD COLUMN IF NOT EXISTS cover_id uuid`;
    await sql`ALTER TABLE hunts ADD COLUMN IF NOT EXISTS qr boolean NOT NULL DEFAULT true`;
    // 24 Dec 2026 (Judah): a start time is a plan; the hunt only starts by itself if the organizer ticks it.
    await sql`ALTER TABLE hunts ADD COLUMN IF NOT EXISTS auto_start boolean NOT NULL DEFAULT false`;
    await sql`CREATE TABLE IF NOT EXISTS notify_log (key text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS hunt_clues (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), hunt_id uuid NOT NULL, n int NOT NULL,
      body text, hint text, media_id uuid, media_kind text, qr_token text NOT NULL UNIQUE,
      created_at timestamptz NOT NULL DEFAULT now(), removed_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS hunt_teams (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), hunt_id uuid NOT NULL, name text NOT NULL, emoji text,
      captain_id uuid NOT NULL, names jsonb NOT NULL DEFAULT '[]', join_code text NOT NULL UNIQUE,
      created_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz, removed_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS hunt_players (
      hunt_id uuid NOT NULL, team_id uuid NOT NULL, user_id uuid NOT NULL, joined_at timestamptz NOT NULL DEFAULT now(),
      left_at timestamptz, PRIMARY KEY (hunt_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS hunt_finds (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), hunt_id uuid NOT NULL, team_id uuid NOT NULL, clue_id uuid NOT NULL,
      by_user uuid, photo_id uuid, method text NOT NULL, status text NOT NULL, note text,
      at timestamptz NOT NULL DEFAULT now(), decided_by uuid, decided_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS hunt_finds_team ON hunt_finds (team_id, clue_id)`;
    await sql`CREATE TABLE IF NOT EXISTS hunt_hints (team_id uuid NOT NULL, clue_id uuid NOT NULL, by_user uuid, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (team_id, clue_id))`;
    // 26 Dec 2026 (Judah): where each clue leads, for organizers only (shown next to a team's photo when checking it),
    // and a message the organizer can send to every team during the hunt.
    await sql`ALTER TABLE hunt_clues ADD COLUMN IF NOT EXISTS answer text`;
    await sql`ALTER TABLE hunts ADD COLUMN IF NOT EXISTS notice text`;
    await sql`ALTER TABLE hunts ADD COLUMN IF NOT EXISTS notice_at timestamptz`;
    await sql`CREATE TABLE IF NOT EXISTS hunt_log (id bigserial PRIMARY KEY, hunt_id uuid, user_id uuid, action text NOT NULL, detail text, at timestamptz NOT NULL DEFAULT now())`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

const token = n => crypto.randomBytes(n).toString("base64url");
const hlog = (huntId, userId, action, detail = {}) => sql`INSERT INTO hunt_log (hunt_id, user_id, action, detail) VALUES (${huntId}, ${userId}, ${action}, ${JSON.stringify(detail)})`.catch(() => {});
const clean = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
// Verses and rules keep their line breaks (at most one blank line in a row).
const cleanLines = (s, n) => String(s || "").replace(/\r/g, "").split("\n").map(l => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
const nameOf = u => firstName(u && u.name) || String((u && u.email) || "").split("@")[0] || "Someone";
const isUuid = v => /^[0-9a-f-]{36}$/i.test(String(v || ""));

export async function huntById(id) {
  if (!isUuid(id)) return null;
  await ensureHunt();
  const h = (await sql`SELECT * FROM hunts WHERE id = ${id} AND removed_at IS NULL`)[0];
  return h ? await settle(h) : null;
}
// A live hunt whose time is up is over (checked whenever anyone looks).
async function settle(h) {
  if (h.status === "draft" && h.auto_start && h.launch_at && new Date(h.launch_at).getTime() <= Date.now()) {
    await autoLaunch(h);
    h = (await sql`SELECT * FROM hunts WHERE id = ${h.id}`)[0];
  }
  if (h.status === "live" && h.ends_at && new Date(h.ends_at).getTime() <= Date.now()) {
    const r = (await sql`UPDATE hunts SET status = 'over', ended_at = ends_at WHERE id = ${h.id} AND status = 'live' RETURNING *`)[0];
    if (r) { await hlog(h.id, null, "time_up"); return r; }
    return (await sql`SELECT * FROM hunts WHERE id = ${h.id}`)[0];
  }
  return h;
}
export async function currentHunt(groupId) {
  await ensureHunt();
  const rows = await sql`SELECT * FROM hunts WHERE group_id = ${groupId} AND removed_at IS NULL AND status IN ('draft','live') ORDER BY created_at DESC LIMIT 1`;
  return rows[0] ? await settle(rows[0]) : null;
}

// Who is this person to the hunt? organizer | player (with team) | member (can sign up) | null
export async function roleIn(h, g, me) {
  const m = await memberRow(g.id, me.id);
  const p = (await sql`SELECT p.team_id FROM hunt_players p JOIN hunt_teams t ON t.id = p.team_id AND t.removed_at IS NULL
    WHERE p.hunt_id = ${h.id} AND p.user_id = ${me.id} AND p.left_at IS NULL`)[0];
  // 26 Dec 2026 (Judah): the group's admins can play too. Whoever set the hunt up always runs it; an admin who is on a
  // team is a player in this hunt, and an admin who isn't helps run it.
  const creator = String(h.created_by) === String(me.id);
  const organizer = !!m && (creator || (m.role === "admin" && !p));
  return { organizer, member: !!m, teamId: p && !organizer ? String(p.team_id) : null };
}

async function cluesOf(huntId) { return sql`SELECT * FROM hunt_clues WHERE hunt_id = ${huntId} AND removed_at IS NULL ORDER BY n`; }
async function teamsOf(huntId) { return sql`SELECT * FROM hunt_teams WHERE hunt_id = ${huntId} AND removed_at IS NULL ORDER BY created_at`; }

// How far a team has got: approved finds in clue order. The team's current clue is the first one without one.
function progressOf(clues, finds, teamId) {
  const mine = finds.filter(f => String(f.team_id) === String(teamId));
  const approved = new Set(mine.filter(f => f.status === "approved").map(f => String(f.clue_id)));
  let done = 0; for (const c of clues) { if (approved.has(String(c.id))) done++; else break; }
  const cur = clues[done] || null;
  const curFinds = cur ? mine.filter(f => String(f.clue_id) === String(cur.id)).sort((a, b) => new Date(b.at) - new Date(a.at)) : [];
  const last = mine.filter(f => f.status === "approved").reduce((t, f) => Math.max(t, new Date(f.decided_at || f.at).getTime()), 0);
  return { done, cur, latest: curFinds[0] || null, last, curFinds };
}

export async function huntView(g, me, h) {
  await ensureHunt();
  const role = await roleIn(h, g, me);
  const [clues, teams, finds, players, hints] = await Promise.all([
    cluesOf(h.id), teamsOf(h.id),
    sql`SELECT * FROM hunt_finds WHERE hunt_id = ${h.id} ORDER BY at`,
    sql`SELECT p.team_id, p.user_id, u.name, u.email FROM hunt_players p JOIN users u ON u.id = p.user_id WHERE p.hunt_id = ${h.id} AND p.left_at IS NULL`,
    sql`SELECT hh.team_id, hh.clue_id FROM hunt_hints hh JOIN hunt_teams t ON t.id = hh.team_id WHERE t.hunt_id = ${h.id}`,
  ]);
  const total = clues.length;
  const board = teams.map(t => {
    const pr = progressOf(clues, finds, t.id);
    const ppl = players.filter(p => String(p.team_id) === String(t.id)).map(p => nameOf(p));
    return { id: String(t.id), name: t.name, emoji: t.emoji, done: pr.done, finished: !!t.finished_at, finishedAt: t.finished_at, last: pr.last,
      people: ppl, names: t.names || [], hints: hints.filter(x => String(x.team_id) === String(t.id)).length };
  }).sort((a, b) => b.done - a.done || (a.finishedAt && b.finishedAt ? new Date(a.finishedAt) - new Date(b.finishedAt) : 0) || (a.last || 9e15) - (b.last || 9e15));
  const out = {
    id: String(h.id), name: h.name, area: h.area, minutes: h.minutes, status: h.status, startedAt: h.started_at, endsAt: h.ends_at, endedAt: h.ended_at,
    launchAt: h.launch_at, autoStart: !!h.auto_start, rules: h.rules || "", cover: h.cover_id ? String(h.cover_id) : null, qr: h.qr !== false,
    total, board, role: role.organizer ? "organizer" : role.teamId ? "player" : role.member ? "member" : "none", now: new Date().toISOString(),
  };
  out.notice = h.notice ? { text: h.notice, at: h.notice_at } : null;
  const byId = Object.fromEntries(players.map(p => [String(p.user_id), nameOf(p)]));
  if (role.organizer) {
    out.clues = clues.map(c => ({ id: String(c.id), n: c.n, body: c.body || "", hint: c.hint || "", answer: c.answer || "", media: c.media_id ? String(c.media_id) : null, mediaKind: c.media_kind, qr: c.qr_token }));
    // 26 Dec 2026 (Judah): each photo to check carries its clue (words, picture, where it leads) and the team's earlier
    // tries at it, so the organizer knows exactly what they're looking at. Oldest first.
    out.pending = finds.filter(f => f.status === "pending").map(f => {
      const t = teams.find(x => String(x.id) === String(f.team_id)); const c = clues.find(x => String(x.id) === String(f.clue_id));
      const tries = finds.filter(x => String(x.team_id) === String(f.team_id) && String(x.clue_id) === String(f.clue_id) && x.status === "rejected");
      return { id: String(f.id), teamId: String(f.team_id), team: t ? `${t.emoji || ""} ${t.name}`.trim() : "A team", clue: c ? c.n : null, photo: f.photo_id ? String(f.photo_id) : null, at: f.at,
        by: byId[String(f.by_user)] || null, last: c ? c.n === clues.length : false,
        clueBody: c ? c.body || "" : "", clueMedia: c && c.media_id ? String(c.media_id) : null, clueKind: c ? c.media_kind : null, answer: c ? c.answer || "" : "",
        tries: tries.map(x => ({ photo: x.photo_id ? String(x.photo_id) : null, note: x.note || "" })) };
    });
    out.teams = teams.map(t => ({ id: String(t.id), name: t.name, join: t.join_code }));
    // Mission control: every team against every clue, and what's happened lately.
    out.grid = teams.map(t => {
      const pr = progressOf(clues, finds, t.id);
      const mine = finds.filter(f => String(f.team_id) === String(t.id));
      const prevAt = pr.done ? Math.max(...mine.filter(f => f.status === "approved").map(f => new Date(f.decided_at || f.at).getTime())) : (h.started_at ? new Date(h.started_at).getTime() : null);
      return { id: String(t.id), name: t.name, emoji: t.emoji, done: pr.done, finished: !!t.finished_at, since: prevAt ? new Date(prevAt).toISOString() : null,
        hints: hints.filter(x => String(x.team_id) === String(t.id)).length, people: players.filter(p => String(p.team_id) === String(t.id)).map(p => nameOf(p)).concat(t.names || []),
        cells: clues.map((c, i) => {
          const fs = mine.filter(f => String(f.clue_id) === String(c.id)).sort((a, b) => new Date(b.at) - new Date(a.at));
          const ap = fs.find(f => f.status === "approved"), pend = fs.find(f => f.status === "pending");
          const st = ap ? "found" : pend ? "check" : i === pr.done && h.status === "live" && !t.finished_at ? (fs.some(f => f.status === "rejected") ? "retry" : "now") : "locked";
          const f = ap || pend || null;
          return { n: c.n, state: st, find: f ? String(f.id) : null, photo: f && f.photo_id ? String(f.photo_id) : null, at: f ? f.decided_at || f.at : null, how: ap ? ap.method : null };
        }) };
    });
    const tn = id => { const t = teams.find(x => String(x.id) === String(id)); return t ? `${t.emoji || ""} ${t.name}`.trim() : "A team"; };
    const cn = id => { const c = clues.find(x => String(x.id) === String(id)); return c ? c.n : "?"; };
    const ev = [];
    for (const f of finds) {
      if (f.status === "replaced") continue;
      ev.push({ at: f.at, text: `${tn(f.team_id)} ${f.method === "organizer" ? "was let through" : f.method === "qr" && !f.photo_id ? "scanned the code for" : "sent a photo for"} clue ${cn(f.clue_id)}` });
      if (f.decided_at && f.method !== "organizer") ev.push({ at: f.decided_at, text: `${f.status === "approved" ? "✅" : f.status === "rejected" ? "↩️" : "•"} Clue ${cn(f.clue_id)} ${f.status === "approved" ? "approved" : f.status === "rejected" ? "sent back" : f.status} for ${tn(f.team_id)}${f.status === "rejected" && f.note ? `: ${f.note}` : ""}` });
    }
    for (const t of teams) if (t.finished_at) ev.push({ at: t.finished_at, text: `🏆 ${tn(t.id)} found every clue` });
    if (h.started_at) ev.push({ at: h.started_at, text: "🚀 The hunt started" });
    if (h.notice_at) ev.push({ at: h.notice_at, text: `📣 You told every team: ${h.notice}` });
    out.feed = ev.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 25);
  }
  // Someone in the group without a team can join any team straight from the hunt (no link needed).
  if (!role.organizer && !role.teamId && role.member) out.canJoin = true;
  // An admin helping run it can switch to playing by joining or making a team.
  if (role.organizer && String(h.created_by) !== String(me.id)) out.canPlay = true;
  if (role.teamId) {
    const t = teams.find(x => String(x.id) === role.teamId);
    const pr = progressOf(clues, finds, role.teamId);
    const usedHint = pr.cur && hints.some(x => String(x.team_id) === role.teamId && String(x.clue_id) === String(pr.cur.id));
    out.team = { id: role.teamId, name: t.name, emoji: t.emoji, names: t.names || [], join: t.join_code, captain: String(t.captain_id) === String(me.id),
      people: players.filter(p => String(p.team_id) === role.teamId).map(p => nameOf(p)), done: pr.done, finished: !!t.finished_at };
    // Only clues the team has reached are ever sent.
    out.found = clues.slice(0, pr.done).map(c => ({ n: c.n, body: c.body || "", media: c.media_id ? String(c.media_id) : null, mediaKind: c.media_kind }));
    out.clue = h.status === "live" && pr.cur ? { id: String(pr.cur.id), n: pr.cur.n, body: pr.cur.body || "", media: pr.cur.media_id ? String(pr.cur.media_id) : null, mediaKind: pr.cur.media_kind,
      hasHint: !!pr.cur.hint, hint: usedHint ? pr.cur.hint : null,
      state: pr.latest ? pr.latest.status : null, note: pr.latest && pr.latest.status === "rejected" ? pr.latest.note || "" : null,
      photo: pr.latest && pr.latest.photo_id && pr.latest.status === "pending" ? String(pr.latest.photo_id) : null, at: pr.latest ? pr.latest.at : null } : null;
    // The photos the team took at each spot they've found, for the trail.
    out.found = out.found.map(f => { const c = clues.find(x => x.n === f.n); const ap = finds.filter(x => String(x.team_id) === role.teamId && String(x.clue_id) === String(c.id) && x.status === "approved").pop();
      return { ...f, photo: ap && ap.photo_id ? String(ap.photo_id) : null }; });
  }
  // Reels: once the hunt is over (or a team has finished), each team's approved photos in clue order.
  if (h.status === "over" || (out.team && out.team.finished)) {
    const reelFor = tid => clues.map(c => { const f = finds.filter(x => String(x.team_id) === tid && String(x.clue_id) === String(c.id) && x.status === "approved").pop(); return f && f.photo_id ? { n: c.n, photo: String(f.photo_id), at: f.decided_at || f.at } : null; }).filter(Boolean);
    if (role.organizer || h.status === "over") out.reels = teams.map(t => ({ team: String(t.id), name: t.name, emoji: t.emoji, shots: reelFor(String(t.id)) }));
    else if (out.team) out.reels = [{ team: out.team.id, name: out.team.name, emoji: out.team.emoji, shots: reelFor(out.team.id) }];
  }
  return out;
}

export async function huntLite(groupId) {
  const h = await currentHunt(groupId);
  // Live, or set to start by itself (sign-up is open): both show at the top of the group.
  if (!h || !(h.status === "live" || (h.status === "draft" && h.launch_at))) return null;
  const n = (await sql`SELECT count(*)::int AS n FROM hunt_teams WHERE hunt_id = ${h.id} AND removed_at IS NULL`)[0].n;
  return { id: String(h.id), name: h.name, status: h.status, endsAt: h.ends_at, launchAt: h.launch_at, teams: n };
}

// ---- Organizer ----
export async function createHunt(g, me, b) {
  await ensureHunt();
  const cur = await currentHunt(g.id);
  if (cur) return { error: cur.status === "live" ? "A treasure hunt is already on in this group." : "There’s already a hunt being set up here.", id: String(cur.id) };
  const name = clean(b.name, 60) || "Treasure hunt";
  const r = (await sql`INSERT INTO hunts (group_id, created_by, name, area, minutes, qr) VALUES (${g.id}, ${me.id}, ${name}, ${clean(b.area, 120)}, ${clampMin(b.minutes)}, ${b.qr !== false}) RETURNING id`)[0];
  const n = Math.max(1, Math.min(MAX_CLUES, Number(b.clues) || 5));
  for (let i = 1; i <= n; i++) await sql`INSERT INTO hunt_clues (hunt_id, n, qr_token) VALUES (${r.id}, ${i}, ${token(9)})`;
  await hlog(r.id, me.id, "create", { name, clues: n });
  return { ok: true, id: String(r.id) };
}
const clampMin = m => Math.max(10, Math.min(24 * 60, Math.round(Number(m) || 60)));

export async function saveHunt(h, me, b) {
  if (h.status === "over") return { error: "This hunt is over." };
  const sets = {};
  if (b.name !== undefined) sets.name = clean(b.name, 60) || h.name;
  if (b.area !== undefined) sets.area = clean(b.area, 120);
  if (b.minutes !== undefined && h.status === "draft") sets.minutes = clampMin(b.minutes);
  if (Object.keys(sets).length) await sql`UPDATE hunts SET name = ${sets.name ?? h.name}, area = ${sets.area ?? h.area}, minutes = ${sets.minutes ?? h.minutes} WHERE id = ${h.id}`;
  if (b.rules !== undefined) await sql`UPDATE hunts SET rules = ${cleanLines(b.rules, 1500)} WHERE id = ${h.id}`;
  if (b.qr !== undefined) await sql`UPDATE hunts SET qr = ${!!b.qr} WHERE id = ${h.id}`;
  if (b.autoStart !== undefined) await sql`UPDATE hunts SET auto_start = ${!!b.autoStart} WHERE id = ${h.id}`;
  if (b.cover !== undefined) await sql`UPDATE hunts SET cover_id = ${isUuid(b.cover) ? b.cover : null} WHERE id = ${h.id}`;
  if (b.launchAt !== undefined && h.status === "draft") {
    const t = b.launchAt ? new Date(b.launchAt) : null;
    // 26 Dec 2026: a planned time that has passed but wasn't changed is fine (so 🚀 Start still works after it).
    const same = t && h.launch_at && Math.abs(t.getTime() - new Date(h.launch_at).getTime()) < 60000;
    if (t && (isNaN(t) || (!same && t.getTime() < Date.now() - 60000))) return { error: "Pick a start time in the future." };
    await sql`UPDATE hunts SET launch_at = ${t ? t.toISOString() : null} WHERE id = ${h.id}`;
  }
  if (Array.isArray(b.clues)) {
    const have = await cluesOf(h.id);
    for (const c of b.clues.slice(0, MAX_CLUES)) {
      const row = have.find(x => String(x.id) === String(c.id)); if (!row) continue;
      const media = c.media === null ? null : isUuid(c.media) ? c.media : row.media_id;
      const kind = media ? (["image", "pdf"].includes(c.mediaKind) ? c.mediaKind : row.media_kind) : null;
      await sql`UPDATE hunt_clues SET body = ${cleanLines(c.body, 600)}, hint = ${clean(c.hint, 200)}, media_id = ${media}, media_kind = ${kind}, answer = ${c.answer === undefined ? row.answer : clean(c.answer, 200)} WHERE id = ${row.id}`;
    }
  }
  if (b.addClue && h.status !== "over") {
    const have = await cluesOf(h.id);
    if (have.length < MAX_CLUES) await sql`INSERT INTO hunt_clues (hunt_id, n, qr_token) VALUES (${h.id}, ${have.length + 1}, ${token(9)})`;
  }
  if (b.removeClue && h.status === "draft") {
    const have = await cluesOf(h.id);
    const row = have.find(x => String(x.id) === String(b.removeClue));
    if (row && have.length > 1) {
      await sql`UPDATE hunt_clues SET removed_at = now() WHERE id = ${row.id}`;
      let n = 1; for (const c of have.filter(x => x.id !== row.id)) await sql`UPDATE hunt_clues SET n = ${n++} WHERE id = ${c.id}`;
    }
  }
  await hlog(h.id, me.id, "save");
  return { ok: true };
}

export async function launchHunt(g, h, me, origin, pushTo, at = null) {
  if (h.status !== "draft") return { error: "This hunt has already started." };
  let clues = await cluesOf(h.id);
  // 26 Dec 2026 (Judah): blank clues (say, an extra one added by mistake) never block the start: they're taken out
  // (hidden, not deleted, and logged). Only a hunt with no clues at all can't start.
  const empty = clues.filter(c => !(c.body || "").trim() && !c.media_id);
  if (empty.length === clues.length) return { error: "Every clue is empty. Add words or a picture to at least one first." };
  if (empty.length) {
    await sql`UPDATE hunt_clues SET removed_at = now() WHERE id = ANY(${empty.map(c => c.id)}) AND removed_at IS NULL`;
    await hlog(h.id, me ? me.id : null, "empty_clues_left_out", { clues: empty.map(c => c.n) });
    clues = await cluesOf(h.id);
  }
  // A scheduled hunt's countdown runs from its start time, whenever the launch is noticed.
  const started = (await sql`UPDATE hunts SET status = 'live', started_at = COALESCE(${at}::timestamptz, now()), ends_at = COALESCE(${at}::timestamptz, now()) + make_interval(mins => ${h.minutes})
    WHERE id = ${h.id} AND status = 'draft' RETURNING id`).length;
  if (!started) return { error: "This hunt has already started." };
  await hlog(h.id, me ? me.id : null, at ? "auto_launch" : "launch");
  me = me || { id: h.created_by };
  // Tell the group: sign up a team. (Teams that already signed up hear too.)
  const ppl = await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL AND user_id <> ${me.id}`;
  const extra = await sql`SELECT user_id FROM hunt_players WHERE hunt_id = ${h.id} AND left_at IS NULL`;
  // A scheduled start tells the organizer too.
  const ids = [...new Set([...ppl, ...extra].map(r => String(r.user_id)).concat(at ? [String(h.created_by)] : []))].filter(x => at || x !== String(me.id));
  for (const uid of ids) { try { await pushTo(uid, "hunt", { title: `🗺️ ${h.name} has started!`, line: String(uid) === String(h.created_by) && at ? `The countdown is running. Photos to check will come to you.` : `${clues.length} clues, ${h.minutes} minutes. Sign up your team and go.`, group: g.name }, `${origin}/g/${g.slug}/hunt/${h.id}`); } catch {} }
  return { ok: true };
}

// The start time has come: launch it (from any visit, or the hourly job).
async function autoLaunch(h) {
  const g = (await sql`SELECT id, slug, name FROM groups WHERE id = ${h.group_id}`)[0];
  const { pushTo } = await import("./push");
  const { baseUrl } = await import("./util");
  const r = await launchHunt(g, h, null, baseUrl(null) || "https://santassecret.space", pushTo, h.launch_at);
  if (r.error && !/already started/.test(r.error)) await hlog(h.id, null, "auto_launch_failed", { error: r.error });
}
export async function launchDue() {
  await ensureHunt();
  const due = await sql`SELECT * FROM hunts WHERE status = 'draft' AND removed_at IS NULL AND launch_at IS NOT NULL AND launch_at <= now()`;
  for (const h of due) {
    if (h.auto_start) { await settle(h); continue; }
    // Waiting for the organizer: remind them once that it's time.
    const fresh = (await sql`INSERT INTO notify_log (key) VALUES (${`hunt-go:${h.id}`}) ON CONFLICT DO NOTHING RETURNING key`).length;
    if (!fresh) continue;
    const g = (await sql`SELECT id, slug, name FROM groups WHERE id = ${h.group_id}`)[0];
    const { pushTo } = await import("./push"); const { baseUrl } = await import("./util");
    const ppl = await sql`SELECT user_id FROM group_members WHERE group_id = ${h.group_id} AND left_at IS NULL AND (role = 'admin' OR user_id = ${h.created_by})`;
    for (const p of ppl) { try { await pushTo(p.user_id, "hunt", { title: `⏰ Time to start ${h.name}`, line: "Everyone’s waiting. Tap to give the go-ahead.", group: g.name }, `${baseUrl(null) || "https://santassecret.space"}/g/${g.slug}/hunt/${h.id}`); } catch {} }
  }
  return due.length;
}

export async function endHunt(h, me) {
  if (h.status !== "live") return { error: "This hunt isn’t on." };
  await sql`UPDATE hunts SET status = 'over', ended_at = now() WHERE id = ${h.id}`;
  await hlog(h.id, me.id, "end");
  return { ok: true };
}
export async function extendHunt(h, me, mins) {
  if (h.status !== "live") return { error: "This hunt isn’t on." };
  const m = Math.max(5, Math.min(120, Number(mins) || 10));
  await sql`UPDATE hunts SET ends_at = ends_at + make_interval(mins => ${m}) WHERE id = ${h.id}`;
  await hlog(h.id, me.id, "extend", { m });
  return { ok: true };
}

export async function decide(g, h, me, findId, ok, note, origin, pushTo) {
  if (!isUuid(findId)) return { error: "That photo isn’t here." };
  const f = (await sql`SELECT * FROM hunt_finds WHERE id = ${findId} AND hunt_id = ${h.id}`)[0];
  if (!f || f.status !== "pending") return { error: "Someone has already looked at that one." };
  await sql`UPDATE hunt_finds SET status = ${ok ? "approved" : "rejected"}, note = ${ok ? null : clean(note, 140) || null}, decided_by = ${me.id}, decided_at = now() WHERE id = ${f.id}`;
  await hlog(h.id, me.id, ok ? "approve" : "reject", { find: String(f.id) });
  const fin = ok ? await maybeFinish(h, f.team_id) : false;
  const clue = (await sql`SELECT n FROM hunt_clues WHERE id = ${f.clue_id}`)[0];
  await tellTeam(f.team_id, me.id, ok ? { title: fin ? "🏆 You found the treasure!" : `✅ Clue ${clue.n} approved`, line: fin ? `Every clue found in ${h.name}. Watch your reel!` : "Your next clue is waiting." }
    : { title: `↩️ Clue ${clue.n}: try again`, line: clean(note, 140) || "The organizer couldn’t see the spot. Take another photo." }, `${origin}/g/${g.slug}/hunt/${h.id}`, pushTo, g);
  return { ok: true };
}

// 26 Dec 2026 (Judah): the organizer can let a stuck team through their current clue (approving a waiting photo if
// there is one), and send a message to every team.
export async function letThrough(g, h, me, teamId, origin, pushTo) {
  if (h.status !== "live") return { error: "The hunt isn’t on." };
  if (!isUuid(teamId)) return { error: "That team isn’t here." };
  const t = (await sql`SELECT * FROM hunt_teams WHERE id = ${teamId} AND hunt_id = ${h.id} AND removed_at IS NULL`)[0];
  if (!t) return { error: "That team isn’t here." };
  const s = await teamState(h, teamId);
  if (!s.cur) return { error: "They’ve found every clue already." };
  if (s.latest && ["pending", "scanned"].includes(s.latest.status)) await sql`UPDATE hunt_finds SET status = 'approved', decided_by = ${me.id}, decided_at = now() WHERE id = ${s.latest.id}`;
  else await sql`INSERT INTO hunt_finds (hunt_id, team_id, clue_id, by_user, method, status, decided_by, decided_at) VALUES (${h.id}, ${teamId}, ${s.cur.id}, ${me.id}, 'organizer', 'approved', ${me.id}, now())`;
  await hlog(h.id, me.id, "let_through", { team: String(teamId), n: s.cur.n });
  const fin = await maybeFinish(h, teamId);
  await tellTeam(teamId, me.id, { title: fin ? "🏆 You found the treasure!" : `✅ The organizer let you through clue ${s.cur.n}`, line: fin ? `Every clue done in ${h.name}. Watch your reel!` : "Your next clue is waiting." }, `${origin}/g/${g.slug}/hunt/${h.id}`, pushTo, g);
  return { ok: true, finished: fin };
}
export async function sendNotice(g, h, me, text, origin, pushTo) {
  if (h.status === "over") return { error: "This hunt is over." };
  const msg = clean(text, 200);
  await sql`UPDATE hunts SET notice = ${msg || null}, notice_at = ${msg ? new Date().toISOString() : null} WHERE id = ${h.id}`;
  await hlog(h.id, me.id, msg ? "notice" : "notice_clear", { text: msg });
  if (msg) {
    const ppl = await sql`SELECT DISTINCT user_id FROM hunt_players WHERE hunt_id = ${h.id} AND left_at IS NULL`;
    for (const p of ppl) if (String(p.user_id) !== String(me.id)) { try { await pushTo(p.user_id, "hunt", { title: `📣 ${h.name}`, line: msg, group: g.name }, `${origin}/g/${g.slug}/hunt/${h.id}`); } catch {} }
  }
  return { ok: true };
}

async function maybeFinish(h, teamId) {
  const clues = await cluesOf(h.id);
  const finds = await sql`SELECT * FROM hunt_finds WHERE team_id = ${teamId} AND status = 'approved'`;
  const pr = progressOf(clues, finds, teamId);
  if (pr.done < clues.length) return false;
  const r = await sql`UPDATE hunt_teams SET finished_at = now() WHERE id = ${teamId} AND finished_at IS NULL RETURNING id`;
  if (r.length) {
    await hlog(h.id, null, "finish", { team: String(teamId) });
    // Every team done? The hunt is over.
    const left = (await sql`SELECT count(*)::int AS n FROM hunt_teams WHERE hunt_id = ${h.id} AND removed_at IS NULL AND finished_at IS NULL`)[0].n;
    if (!left) await sql`UPDATE hunts SET status = 'over', ended_at = now() WHERE id = ${h.id} AND status = 'live'`;
  }
  return true;
}
async function tellTeam(teamId, exceptId, v, url, pushTo, g) {
  const ppl = await sql`SELECT user_id FROM hunt_players WHERE team_id = ${teamId} AND left_at IS NULL`;
  for (const p of ppl) if (String(p.user_id) !== String(exceptId)) { try { await pushTo(p.user_id, "hunt", { ...v, group: g.name }, url); } catch {} }
}
async function tellOrganizers(g, h, exceptId, v, url, pushTo) {
  const ppl = await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL AND (role = 'admin' OR user_id = ${h.created_by})`;
  for (const p of ppl) if (String(p.user_id) !== String(exceptId)) { try { await pushTo(p.user_id, "hunt", { ...v, group: g.name }, url); } catch {} }
}

// ---- Teams ----
export async function makeTeam(h, me, b) {
  if (h.status === "over") return { error: "This hunt is over." };
  const n = (await sql`SELECT count(*)::int AS n FROM hunt_teams WHERE hunt_id = ${h.id} AND removed_at IS NULL`)[0].n;
  if (n >= MAX_TEAMS) return { error: "There are as many teams as this hunt can take." };
  const name = clean(b.name, 40); if (!name) return { error: "Give your team a name." };
  const emoji = TEAM_EMOJI.includes(b.emoji) ? b.emoji : TEAM_EMOJI[n % TEAM_EMOJI.length];
  const names = (Array.isArray(b.names) ? b.names : []).map(x => clean(x, 40)).filter(Boolean).slice(0, MAX_NAMES);
  const t = (await sql`INSERT INTO hunt_teams (hunt_id, name, emoji, captain_id, names, join_code) VALUES (${h.id}, ${name}, ${emoji}, ${me.id}, ${JSON.stringify(names)}, ${token(6)}) RETURNING id`)[0];
  await sql`INSERT INTO hunt_players (hunt_id, team_id, user_id) VALUES (${h.id}, ${t.id}, ${me.id})
    ON CONFLICT (hunt_id, user_id) DO UPDATE SET team_id = EXCLUDED.team_id, left_at = NULL, joined_at = now()`;
  await hlog(h.id, me.id, "team", { name });
  return { ok: true, id: String(t.id) };
}
export async function editTeam(h, me, teamId, b) {
  const t = (await sql`SELECT * FROM hunt_teams WHERE id = ${teamId} AND hunt_id = ${h.id} AND removed_at IS NULL`)[0];
  if (!t) return { error: "That team isn’t here." };
  const names = Array.isArray(b.names) ? b.names.map(x => clean(x, 40)).filter(Boolean).slice(0, MAX_NAMES) : t.names;
  await sql`UPDATE hunt_teams SET name = ${clean(b.name, 40) || t.name}, emoji = ${TEAM_EMOJI.includes(b.emoji) ? b.emoji : t.emoji}, names = ${JSON.stringify(names)} WHERE id = ${t.id}`;
  await hlog(h.id, me.id, "team_edit");
  return { ok: true };
}
export async function teamByCode(code) {
  await ensureHunt();
  if (!/^[A-Za-z0-9_-]{4,20}$/.test(String(code || ""))) return null;
  return (await sql`SELECT * FROM hunt_teams WHERE join_code = ${code} AND removed_at IS NULL`)[0] || null;
}
export async function joinTeam(h, me, code) {
  if (h.status === "over") return { error: "This hunt is over." };
  const t = await teamByCode(code);
  if (!t || String(t.hunt_id) !== String(h.id)) return { error: "That team link doesn’t work any more." };
  await sql`INSERT INTO hunt_players (hunt_id, team_id, user_id) VALUES (${h.id}, ${t.id}, ${me.id})
    ON CONFLICT (hunt_id, user_id) DO UPDATE SET team_id = EXCLUDED.team_id, left_at = NULL, joined_at = now()`;
  await hlog(h.id, me.id, "join", { team: String(t.id) });
  return { ok: true, team: t.name };
}
// 26 Dec 2026 (Judah): people in the group can join any team from the hunt page; the team link is for people outside it.
export async function joinTeamById(h, me, teamId) {
  if (h.status === "over") return { error: "This hunt is over." };
  if (!isUuid(teamId)) return { error: "That team isn’t here." };
  const t = (await sql`SELECT * FROM hunt_teams WHERE id = ${teamId} AND hunt_id = ${h.id} AND removed_at IS NULL`)[0];
  if (!t) return { error: "That team isn’t here." };
  await sql`INSERT INTO hunt_players (hunt_id, team_id, user_id) VALUES (${h.id}, ${t.id}, ${me.id})
    ON CONFLICT (hunt_id, user_id) DO UPDATE SET team_id = EXCLUDED.team_id, left_at = NULL, joined_at = now()`;
  await hlog(h.id, me.id, "join", { team: String(t.id), from: "hunt" });
  return { ok: true, team: t.name };
}
export async function leaveTeam(h, me) {
  await sql`UPDATE hunt_players SET left_at = now() WHERE hunt_id = ${h.id} AND user_id = ${me.id} AND left_at IS NULL`;
  await hlog(h.id, me.id, "leave");
  return { ok: true };
}

// ---- Playing ----
async function teamState(h, teamId) {
  const clues = await cluesOf(h.id);
  const finds = await sql`SELECT * FROM hunt_finds WHERE team_id = ${teamId} ORDER BY at`;
  return { clues, ...progressOf(clues, finds, teamId) };
}
export async function useHint(h, me, teamId) {
  if (h.status !== "live") return { error: "The hunt isn’t on." };
  const s = await teamState(h, teamId);
  if (!s.cur || !s.cur.hint) return { error: "This clue has no hint." };
  await sql`INSERT INTO hunt_hints (team_id, clue_id, by_user) VALUES (${teamId}, ${s.cur.id}, ${me.id}) ON CONFLICT DO NOTHING`;
  await hlog(h.id, me.id, "hint", { n: s.cur.n });
  return { ok: true, hint: s.cur.hint };
}
// A photo at the spot. If the team scanned this clue's QR code, it's approved at once; otherwise it waits for the organizer.
export async function sendPhoto(g, h, me, teamId, clueId, photoId, origin, pushTo) {
  if (h.status !== "live") return { error: "The hunt isn’t on any more." };
  if (!isUuid(photoId)) return { error: "Take a photo first." };
  const s = await teamState(h, teamId);
  if (!s.cur || String(s.cur.id) !== String(clueId)) return { error: "Your team has already moved past that clue." };
  // 26 Dec 2026 (Judah): a team can send a better photo while the first is waiting; the organizer then sees only the new one.
  let replaced = false;
  if (s.latest && s.latest.status === "pending") { await sql`UPDATE hunt_finds SET status = 'replaced' WHERE id = ${s.latest.id} AND status = 'pending'`; replaced = true; }
  if (s.latest && s.latest.status === "scanned") {
    await sql`UPDATE hunt_finds SET photo_id = ${photoId}, status = 'approved', decided_at = now(), by_user = ${me.id} WHERE id = ${s.latest.id}`;
    await hlog(h.id, me.id, "found_qr", { n: s.cur.n });
    const fin = await maybeFinish(h, teamId);
    await tellTeam(teamId, me.id, { title: fin ? "🏆 You found the treasure!" : `✅ Clue ${s.cur.n} found`, line: fin ? "Every clue found. Watch your reel!" : "Your next clue is waiting." }, `${origin}/g/${g.slug}/hunt/${h.id}`, pushTo, g);
    return { ok: true, approved: true, finished: fin };
  }
  await sql`INSERT INTO hunt_finds (hunt_id, team_id, clue_id, by_user, photo_id, method, status) VALUES (${h.id}, ${teamId}, ${s.cur.id}, ${me.id}, ${photoId}, 'photo', 'pending')`;
  await hlog(h.id, me.id, "found_photo", { n: s.cur.n });
  const t = (await sql`SELECT name, emoji FROM hunt_teams WHERE id = ${teamId}`)[0];
  await tellOrganizers(g, h, me.id, { title: `📸 ${t.emoji || ""} ${t.name}: photo for clue ${s.cur.n}`.replace(/\s+/g, " "), line: replaced ? "They sent a new photo instead of the last one. Check it and let them on." : "Check their photo and let them on to the next clue." }, `${origin}/g/${g.slug}/hunt/${h.id}`, pushTo);
  return { ok: true, approved: false };
}

// Scanning a clue's QR code (the link /h/<token>). Works only for the clue the team is on.
export async function scanToken(tok, me) {
  await ensureHunt();
  if (!/^[A-Za-z0-9_-]{6,30}$/.test(String(tok || ""))) return { error: "This code isn’t one of ours." };
  const c = (await sql`SELECT * FROM hunt_clues WHERE qr_token = ${tok} AND removed_at IS NULL`)[0];
  if (!c) return { error: "This code isn’t one of ours." };
  const h = await huntById(c.hunt_id);
  if (!h) return { error: "This hunt has been taken down." };
  const g = (await sql`SELECT id, slug, name FROM groups WHERE id = ${h.group_id}`)[0];
  const base = { hunt: String(h.id), slug: g.slug, name: h.name, n: c.n };
  if (h.status === "draft") return { ...base, state: "notyet" };
  if (h.status === "over") return { ...base, state: "over" };
  const role = await roleIn(h, g, me);
  if (role.organizer) return { ...base, state: "organizer" };
  if (!role.teamId) return { ...base, state: "noteam" };
  const s = await teamState(h, role.teamId);
  if (c.n <= s.done) return { ...base, state: "done" };
  if (!s.cur || String(s.cur.id) !== String(c.id)) return { ...base, state: "ahead", on: s.cur ? s.cur.n : null };
  if (!s.latest || !["scanned", "pending"].includes(s.latest.status)) {
    await sql`INSERT INTO hunt_finds (hunt_id, team_id, clue_id, by_user, method, status) VALUES (${h.id}, ${role.teamId}, ${c.id}, ${me.id}, 'qr', 'scanned')`;
  } else if (s.latest.status === "pending") {
    // They'd already sent a photo; the scan proves it, so approve that photo now.
    await sql`UPDATE hunt_finds SET status = 'approved', method = 'qr', decided_at = now() WHERE id = ${s.latest.id}`;
    await hlog(h.id, me.id, "found_qr", { n: c.n });
    const fin = await maybeFinish(h, role.teamId);
    return { ...base, state: "approved", finished: fin };
  }
  await hlog(h.id, me.id, "scan", { n: c.n });
  return { ...base, state: "scanned" };
}

// May this person see this hunt photo or clue file? Organizers: all. Players: their team's photos, other teams' photos
// once the hunt is over, and clues their team has reached.
export async function huntMediaAllowed(row, me) {
  await ensureHunt();
  const clue = (await sql`SELECT c.*, h.group_id, h.created_by, h.status FROM hunt_clues c JOIN hunts h ON h.id = c.hunt_id WHERE c.media_id = ${row.id} AND c.removed_at IS NULL LIMIT 1`)[0];
  const find = clue ? null : (await sql`SELECT f.*, h.group_id, h.created_by, h.status FROM hunt_finds f JOIN hunts h ON h.id = f.hunt_id WHERE f.photo_id = ${row.id} LIMIT 1`)[0];
  const cover = (await sql`SELECT * FROM hunts WHERE cover_id = ${row.id} AND removed_at IS NULL LIMIT 1`)[0];
  if (cover) { const rc = await roleIn(cover, { id: cover.group_id }, me); return rc.organizer || rc.member || !!rc.teamId; }
  // Whoever uploaded a file can always see it (an organizer's picture before the clue is saved, a team's photo just sent).
  if (String(row.owner_id) === String(me.id)) return true;
  const x = clue || find; if (!x) return false;
  const h = { id: clue ? clue.hunt_id : find.hunt_id, created_by: x.created_by, status: x.status };
  const role = await roleIn(h, { id: x.group_id }, me);
  if (role.organizer) return true;
  if (find) return (role.teamId && String(find.team_id) === role.teamId) || (h.status === "over" && (role.member || !!role.teamId));
  if (!role.teamId) return false;
  const s = await teamState(h, role.teamId);
  return clue.n <= s.done + 1;
}
