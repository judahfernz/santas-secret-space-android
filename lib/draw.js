import { db, sql, archiveRound } from "./db";
import { sealMatch, openMatch, randomInt } from "./secure";
import { sendEmail, sleep } from "./email";
import { tmail } from "./templates";
import { groupDrawRules } from "./groups";

function cycle(ids) {
  const a = ids.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a.map((g, i) => [g, a[(i + 1) % a.length]]);
}

// A random circle where nobody draws someone they're excluded from (in either direction).
// Retries fresh shuffles, so every allowed circle stays equally likely. Returns null if none is found.
// "avoid" pairs (giver, receiver) are skipped when possible, e.g. last year's matches in the same group.
export function drawPairs(ids, exclusions = [], avoid = []) {
  const bad = new Set(exclusions.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
  const soft = new Set(avoid.map(([g, r]) => `${g}>${r}`));
  const tryDraw = (block, tries) => {
    for (let t = 0; t < tries; t++) {
      const pairs = cycle(ids);
      if (pairs.every(([g, r]) => !block.has(`${String(g)}>${String(r)}`))) return pairs;
    }
    return null;
  };
  if (soft.size) {
    const both = tryDraw(new Set([...bad, ...soft]), 20000);
    if (both) return both;
  }
  return tryDraw(bad, bad.size ? 20000 : 1);
}

export async function exclusionsFor(contestId) {
  return (await sql`SELECT a, b FROM contest_exclusions WHERE contest_id = ${contestId}`).map(r => [String(r.a), String(r.b)]);
}

// Locks the roster: draws names and stores each match encrypted. The organizer panel never shows matches.
export async function lockRoster(contestId, { onlyIfDue = false } = {}) {
  const locked = onlyIfDue
    ? await sql`UPDATE contests SET lock_at = now() WHERE id = ${contestId} AND status = 'open' AND close_at IS NOT NULL AND close_at <= now()
                AND (lock_at IS NULL OR lock_at < now() - interval '2 minutes') RETURNING id`
    : await sql`UPDATE contests SET lock_at = now() WHERE id = ${contestId}
                AND (lock_at IS NULL OR lock_at < now() - interval '2 minutes') RETURNING id`;
  if (!locked.length) return { ok: false, error: onlyIfDue ? null : "The roster is already being locked. Try again in a minute." };
  try {
    const people = await sql`SELECT user_id FROM entries WHERE contest_id = ${contestId} AND opt_out = false`;
    const ids = people.map(p => p.user_id);
    if (ids.length < 3) return { ok: false, error: "You need at least 3 people (not opted out) to lock the roster." };
    const active = new Set(ids.map(String));
    let groupRules = { exclusions: [], avoid: [] };
    try { groupRules = await groupDrawRules(contestId); } catch {}
    const excl = [...(await exclusionsFor(contestId)), ...groupRules.exclusions].filter(([a, b]) => active.has(a) && active.has(b));
    const pairs = drawPairs(ids, excl, groupRules.avoid);
    if (!pairs) return { ok: false, error: "The exclusions leave no fair way to draw names. Remove one or two exclusions and try again." };
    const q = db();
    await q.transaction([
      ...archiveRound(q, contestId),
      q`UPDATE entries SET in_draw = false, match_cipher = NULL, email_status = NULL, email_error = NULL, emailed_at = NULL, revealed_receiver = NULL,
          santa_gift_status = NULL, santa_gift_at = NULL WHERE contest_id = ${contestId}`,
      ...pairs.map(([giver, receiver]) => q`UPDATE entries SET in_draw = true, match_cipher = ${sealMatch(receiver)} WHERE contest_id = ${contestId} AND user_id = ${giver}`),
      q`UPDATE contests SET status = 'locked', locked_at = now(), reveal_requested = false WHERE id = ${contestId}`
    ]);
    return { ok: true, ids };
  } finally {
    await sql`UPDATE contests SET lock_at = NULL WHERE id = ${contestId}`;
  }
}

export async function emailGivers(contestId, userIds, origin) {
  const c = (await sql`SELECT * FROM contests WHERE id = ${contestId}`)[0];
  if (!c) return 0;
  const url = `${origin}/c/${c.slug}`;
  let sent = 0;
  for (const uid of userIds) {
    const rows = await sql`SELECT u.name, u.email, e.match_cipher FROM entries e JOIN users u ON u.id = e.user_id
                           WHERE e.contest_id = ${contestId} AND e.user_id = ${uid} AND e.in_draw = true`;
    if (!rows.length) continue;
    const p = rows[0];
    let recipient = "your match";
    try {
      const r = await sql`SELECT name FROM users WHERE id = ${openMatch(p.match_cipher)}`;
      if (r.length) recipient = r[0].name || "your match";
    } catch {}
    const res = await sendEmail({ to: p.email, ...(await tmail("drawn", { name: p.name || "there", recipient, contest: c.name, budget: c.budget || "", date: c.exchange_date || "" }, url, { rules: c.rules })) });
    if (res.ok) { sent++; await sql`UPDATE entries SET email_status = 'sent', email_error = NULL, emailed_at = now() WHERE contest_id = ${contestId} AND user_id = ${uid}`; }
    else await sql`UPDATE entries SET email_status = 'failed', email_error = ${res.error} WHERE contest_id = ${contestId} AND user_id = ${uid}`;
    await sleep(600); // stay under the email service's rate limit
  }
  return sent;
}

// Everyone's match, by name. Only used once a Secret Santa has ended and the results are public.
export async function allPairs(contestId) {
  const rows = await sql`SELECT e.user_id, e.match_cipher, u.name FROM entries e JOIN users u ON u.id = e.user_id
                         WHERE e.contest_id = ${contestId} AND e.in_draw = true AND e.match_cipher IS NOT NULL`;
  const names = Object.fromEntries((await sql`SELECT u.id, u.name FROM entries e JOIN users u ON u.id = e.user_id WHERE e.contest_id = ${contestId}`).map(r => [r.id, r.name]));
  const out = [];
  for (const r of rows) {
    let rid = null;
    try { rid = openMatch(r.match_cipher); } catch {}
    out.push({ giver: r.name || "Someone", receiver: (rid && names[rid]) || "Someone who left" });
  }
  return out.sort((a, b) => a.giver.localeCompare(b.giver));
}

// Emails everyone in the draw the full list of who was whose Secret Santa.
export async function emailResults(contestId, origin) {
  const c = (await sql`SELECT * FROM contests WHERE id = ${contestId}`)[0];
  if (!c) return { sent: 0, tried: 0 };
  const pairs = await allPairs(contestId);
  const people = await sql`SELECT u.name, u.email FROM entries e JOIN users u ON u.id = e.user_id
                           WHERE e.contest_id = ${contestId} AND e.in_draw = true AND e.opt_out = false`;
  let sent = 0;
  for (const p of people) {
    const r = await sendEmail({ to: p.email, ...(await tmail("ended", { name: p.name || "there", contest: c.name }, `${origin}/c/${c.slug}`, { pairs })) });
    if (r.ok) sent++;
    await sleep(600);
  }
  return { sent, tried: people.length };
}

// Locks any contest whose closing date has passed. Returns the contests that were locked.
export async function lockDueContests() {
  const due = await sql`SELECT id FROM contests WHERE status = 'open' AND deleted_at IS NULL AND close_at IS NOT NULL AND close_at <= now()`;
  const out = [];
  for (const c of due) {
    const r = await lockRoster(c.id, { onlyIfDue: true });
    if (r.ok) out.push({ id: c.id, ids: r.ids });
  }
  return out;
}
