// Your-turn notifications for card tables (22 Dec 2026, Judah). After any move at a table, the player whose turn it now
// is gets a phone notification (and a bell entry) if they haven't looked at the table in the last 12 seconds: they may
// be in another app, or elsewhere in this one. Roulette: when bets open, everyone seated who isn't looking is told.
// Each turn is notified once (notify_log). New table card_views only; nothing is deleted.
import { sql, firstName } from "./db";
import { tableView } from "./cards";

let ready;
function ensure() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS card_views (table_id uuid NOT NULL, user_id uuid NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (table_id, user_id))`;
    await sql`CREATE TABLE IF NOT EXISTS notify_log (key text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

const lastTouch = new Map(); // 23 Dec 2026: database quota ran out; don't write on every 1.5 s poll
export async function touchView(t, userId) {
  const k = `${t.id}:${userId}`, now = Date.now();
  if (now - (lastTouch.get(k) || 0) < 8000) return;
  lastTouch.set(k, now); if (lastTouch.size > 5000) lastTouch.clear();
  try { await ensure(); await sql`INSERT INTO card_views (table_id, user_id, at) VALUES (${t.id}, ${userId}, now()) ON CONFLICT (table_id, user_id) DO UPDATE SET at = now()`; } catch (e) { console.error("card view", e); }
}
const looking = async (t, uid) => (await sql`SELECT 1 FROM card_views WHERE table_id = ${t.id} AND user_id = ${uid} AND at > now() - interval '12 seconds'`).length > 0;
const once = async key => (await sql`INSERT INTO notify_log (key, at) VALUES (${key}, now()) ON CONFLICT (key) DO NOTHING RETURNING key`).length > 0;

export async function notifyTurn(g, actor, t, url, pushTo) {
  try {
    await ensure();
    if (!t || t.status !== "live") return 0;
    const v = await tableView(g, actor, t);
    const h = v && v.hand;
    if (!h || h.done) return 0;
    let sent = 0;
    if (t.game === "roulette") {
      if (h.phase !== "betting") return 0;
      for (const p of v.players) {
        if (p.me || p.out) continue;
        if (await looking(t, p.id) || !(await once(`cardturn:${t.id}:${h.n}:bets:${p.id}`))) continue;
        await pushTo(p.id, "game_nudge", { title: "🎰 Bets are open", line: `${t.name}: put your chips down before the wheel spins.`, who: "", game: t.name }, url); sent++;
      }
      return sent;
    }
    const target = t.game === "holdem" ? h.toAct : h.turn && h.turn.id;
    if (!target || String(target) === String(actor.id)) return 0;
    const key = `cardturn:${t.id}:${h.n}:${h.street || ""}:${(h.log || []).length}:${target}`;
    if (await looking(t, target) || !(await once(key))) return 0;
    const pl = (h.players || []).find(p => p.id === target) || {};
    const owe = t.game === "holdem" && h.currentBet ? Math.max(0, h.currentBet - (pl.bet || 0)) : 0;
    await pushTo(target, "game_nudge", { title: "🃏 Your turn", line: `${t.name}: ${owe ? `${owe.toLocaleString()} to call.` : "it’s your move."} Everyone’s waiting on you.`, who: firstName(actor.name) || "", game: t.name }, url);
    return 1;
  } catch (e) { console.error("card turn notify", e); return 0; }
}
