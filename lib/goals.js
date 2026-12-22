// New Year goals (22 Dec 2026, Judah). Each group has a goals board for the year ahead.
//  • From 29 December everyone can set up to 3 goals for the new year; the whole group sees them. Setting and rewording
//    stay open until 31 January, so people who are late still get a turn.
//  • On 1 April, 1 July and 1 October everyone with a goal that isn't done gets a nudge to mark it: on track, struggling
//    or done. The mark can be changed any time in between.
//  • Family can cheer a goal (one cheer per person per goal; tap again to take it back).
//  • On 31 December of the goal year the board shows how everyone did.
// Private goals go in the wishes jar instead ("A goal for me"), sealed until New Year's Eve (lib/keepsakes.js).
// Nothing here is ever deleted: removing a goal only marks it removed, and every change is logged.
import { sql, firstName } from "./db";
import { ensureGroupTables } from "./groups";

export const PER = 3, MAX = 140;
export const STATES = { on_track: "On track", struggling: "Struggling", done: "Done" };
export const CHECKINS = [[3, 1, "April"], [6, 1, "July"], [9, 1, "October"]]; // [month index, day, label]

let ready;
export function ensureGoals() {
  if (!ready) ready = (async () => {
    await ensureGroupTables();
    await sql`CREATE TABLE IF NOT EXISTS group_goals (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL,
      user_id uuid NOT NULL,
      year int NOT NULL,
      body text NOT NULL,
      state text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS group_goals_group_year ON group_goals (group_id, year)`;
    await sql`CREATE TABLE IF NOT EXISTS group_goal_cheers (
      goal_id uuid NOT NULL, user_id uuid NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (goal_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS group_goal_log (
      id bigserial PRIMARY KEY, goal_id uuid, group_id uuid, user_id uuid, action text NOT NULL, detail text, at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS group_goal_nudges (
      group_id uuid NOT NULL, user_id uuid NOT NULL, year int NOT NULL, key text NOT NULL, at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (group_id, user_id, year, key)
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// Tests can set the clock; production never does.
export function nowOf() { return process.env.GOALS_NOW ? new Date(process.env.GOALS_NOW) : new Date(); } // never set on the live site

// Which year's board is current: from 29 December it's the coming year's.
export function goalYear(now = nowOf()) {
  const y = now.getUTCFullYear();
  return now.getUTCMonth() === 11 && now.getUTCDate() >= 29 ? y + 1 : y;
}
// Setting goals: 29 December (year before) to 31 January.
export function settingOpen(year, now = nowOf()) {
  const t = now.getTime();
  return t >= Date.UTC(year - 1, 11, 29) && t < Date.UTC(year, 1, 1);
}
export const recapOpen = (year, now = nowOf()) => now.getTime() >= Date.UTC(year, 11, 31);
// The check-in we're in now (the latest one that has started this year), or null before 1 April.
export function currentCheckin(year, now = nowOf()) {
  let c = null;
  for (const [m, d, label] of CHECKINS) if (now.getTime() >= Date.UTC(year, m, d)) c = { key: `q-${m + 1}`, label };
  return now.getUTCFullYear() === year ? c : null;
}

const glog = (g, goalId, userId, action, detail = {}) =>
  sql`INSERT INTO group_goal_log (goal_id, group_id, user_id, action, detail) VALUES (${goalId}, ${g.id}, ${userId}, ${action}, ${JSON.stringify(detail)})`;
const nameOf = u => firstName(u.name) || String(u.email || "").split("@")[0] || "Someone";

export async function goalsView(g, me, now = nowOf()) {
  await ensureGoals();
  const year = goalYear(now);
  const rows = await sql`SELECT gg.*, u.name, u.email,
      (SELECT count(*)::int FROM group_goal_cheers c WHERE c.goal_id = gg.id) AS cheers,
      EXISTS (SELECT 1 FROM group_goal_cheers c WHERE c.goal_id = gg.id AND c.user_id = ${me.id}) AS cheered
    FROM group_goals gg JOIN users u ON u.id = gg.user_id
    JOIN group_members m ON m.group_id = gg.group_id AND m.user_id = gg.user_id AND m.left_at IS NULL
    WHERE gg.group_id = ${g.id} AND gg.year = ${year} AND gg.removed_at IS NULL ORDER BY gg.created_at`;
  const people = new Map();
  for (const r of rows) {
    const k = String(r.user_id);
    if (!people.has(k)) people.set(k, { userId: k, name: k === String(me.id) ? "You" : nameOf(r), mine: k === String(me.id), goals: [] });
    people.get(k).goals.push({ id: String(r.id), text: r.body, state: r.state || null, cheers: r.cheers, cheered: r.cheered });
  }
  const list = [...people.values()].sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0));
  const all = rows.length;
  // The recap of the year just ending shows from 31 December to 31 January, above the new year's board.
  const ry = year - 1, recapOn = recapOpen(ry, now) && now.getTime() < Date.UTC(year, 1, 1);
  let recap = null;
  if (recapOn) {
    const past = await sql`SELECT gg.user_id, gg.state, u.name, u.email FROM group_goals gg JOIN users u ON u.id = gg.user_id
      JOIN group_members m ON m.group_id = gg.group_id AND m.user_id = gg.user_id AND m.left_at IS NULL
      WHERE gg.group_id = ${g.id} AND gg.year = ${ry} AND gg.removed_at IS NULL`;
    if (past.length) {
      const by = new Map();
      for (const r of past) { const k = String(r.user_id); if (!by.has(k)) by.set(k, { name: k === String(me.id) ? "You" : nameOf(r), all: 0, done: 0 }); const p = by.get(k); p.all++; if (r.state === "done") p.done++; }
      const ppl = [...by.values()];
      recap = { year: ry, total: past.length, done: past.filter(r => r.state === "done").length, people: ppl.sort((a, b) => b.done - a.done),
        allDone: ppl.filter(p => p.done === p.all).map(p => p.name) };
    }
  }
  const mineN = (people.get(String(me.id)) || { goals: [] }).goals.length;
  return { year, canAdd: settingOpen(year, now) && mineN < PER, canEdit: settingOpen(year, now), per: PER, max: MAX,
    checkin: currentCheckin(year, now), recap, people: list, states: STATES,
    // The Home card shows while goals are being set, and all year once anyone has one.
    show: settingOpen(year, now) || all > 0 || !!recap };
}

async function myGoal(g, me, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null;
  return (await sql`SELECT * FROM group_goals WHERE id = ${id} AND group_id = ${g.id} AND removed_at IS NULL`)[0] || null;
}

export async function goalAction(g, me, b, now = nowOf()) {
  await ensureGoals();
  const year = goalYear(now);
  const a = String(b.action || "");
  if (a === "add") {
    if (!settingOpen(year, now)) return { error: `Goals for ${year} can be set from 29 December to 31 January.` };
    const text = String(b.text || "").replace(/\s+/g, " ").trim().slice(0, MAX);
    if (!text) return { error: "Write your goal first." };
    const n = (await sql`SELECT count(*)::int AS n FROM group_goals WHERE group_id = ${g.id} AND user_id = ${me.id} AND year = ${year} AND removed_at IS NULL`)[0].n;
    if (n >= PER) return { error: `You have ${PER} goals already. Take one off to add another.` };
    const r = (await sql`INSERT INTO group_goals (group_id, user_id, year, body) VALUES (${g.id}, ${me.id}, ${year}, ${text}) RETURNING id`)[0];
    await glog(g, r.id, me.id, "add", { text });
    return { ok: true, id: String(r.id) };
  }
  const goal = await myGoal(g, me, b.id);
  if (!goal) return { error: "That goal isn’t here any more." };
  const mine = String(goal.user_id) === String(me.id);
  if (a === "cheer") {
    if (mine) return { error: "You can’t cheer your own goal." };
    const had = (await sql`DELETE FROM group_goal_cheers WHERE goal_id = ${goal.id} AND user_id = ${me.id} RETURNING goal_id`).length;
    if (!had) await sql`INSERT INTO group_goal_cheers (goal_id, user_id) VALUES (${goal.id}, ${me.id}) ON CONFLICT DO NOTHING`;
    await glog(g, goal.id, me.id, had ? "uncheer" : "cheer");
    return { ok: true, cheered: !had };
  }
  if (!mine) return { error: "Only the person who set a goal can change it." };
  if (a === "state") {
    const st = b.state === null || b.state === "" ? null : String(b.state);
    if (st !== null && !STATES[st]) return { error: "Pick on track, struggling or done." };
    await sql`UPDATE group_goals SET state = ${st}, updated_at = now() WHERE id = ${goal.id}`;
    await glog(g, goal.id, me.id, "state", { from: goal.state, to: st });
    return { ok: true, state: st };
  }
  if (a === "edit") {
    if (!settingOpen(goal.year, now)) return { error: "Goals can be reworded until 31 January." };
    const text = String(b.text || "").replace(/\s+/g, " ").trim().slice(0, MAX);
    if (!text) return { error: "Write your goal first." };
    await sql`UPDATE group_goals SET body = ${text}, updated_at = now() WHERE id = ${goal.id}`;
    await glog(g, goal.id, me.id, "edit", { from: goal.body, to: text });
    return { ok: true };
  }
  if (a === "remove") {
    await sql`UPDATE group_goals SET removed_at = now() WHERE id = ${goal.id}`;
    await glog(g, goal.id, me.id, "remove");
    return { ok: true };
  }
  return { error: "Unknown action." };
}

// Daily job: the 29 December invitation, the three check-ins and the New Year's Eve recap. Each person gets each one
// once per group (group_goal_nudges), and only on its day or the day after (in case a run is missed).
export async function goalReminders(origin, pushTo, now = nowOf()) {
  await ensureGoals();
  const y = now.getUTCFullYear(), m = now.getUTCMonth(), d = now.getUTCDate();
  const within = (mm, dd, yy = y) => { const t = Date.UTC(yy, mm, dd); return now.getTime() >= t && now.getTime() < t + 2 * 86400000; };
  const jobs = [];
  if (within(11, 29)) jobs.push({ key: "invite", year: y + 1, who: "all" });
  for (const [mm, dd, label] of CHECKINS) if (within(mm, dd)) jobs.push({ key: `q-${mm + 1}`, year: y, who: "open", label });
  if (within(11, 31)) jobs.push({ key: "recap", year: y, who: "any" });
  let sent = 0;
  for (const j of jobs) {
    const rows = j.who === "all"
      ? await sql`SELECT g.id AS group_id, g.name AS group_name, g.slug, m.user_id FROM groups g JOIN group_members m ON m.group_id = g.id AND m.left_at IS NULL WHERE g.deleted_at IS NULL`
      : await sql`SELECT DISTINCT g.id AS group_id, g.name AS group_name, g.slug, gg.user_id FROM group_goals gg JOIN groups g ON g.id = gg.group_id AND g.deleted_at IS NULL
          JOIN group_members m ON m.group_id = g.id AND m.user_id = gg.user_id AND m.left_at IS NULL
          WHERE gg.year = ${j.year} AND gg.removed_at IS NULL AND (${j.who} = 'any' OR gg.state IS DISTINCT FROM 'done')`;
    for (const r of rows) {
      const fresh = (await sql`INSERT INTO group_goal_nudges (group_id, user_id, year, key) VALUES (${r.group_id}, ${r.user_id}, ${j.year}, ${j.key}) ON CONFLICT DO NOTHING RETURNING key`).length;
      if (!fresh) continue;
      const v = j.key === "invite" ? { title: `🎯 Set your goals for ${j.year}`, line: `${r.group_name}: up to ${PER} goals, and the family cheers you on.` }
        : j.key === "recap" ? { title: `🎆 How did ${j.year} go?`, line: `${r.group_name}: see everyone’s goals and who did theirs.` }
        : { title: `🎯 ${j.label} check-in`, line: `${r.group_name}: how are your goals going? On track, struggling or done?` };
      try { await pushTo(r.user_id, "goal_reminder", { ...v, group: r.group_name }, `${origin}/g/${r.slug}/goals`); sent++; } catch (e) { console.error(e); }
    }
  }
  return sent;
}
