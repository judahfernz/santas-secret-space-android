import { sql } from "@/lib/db";
import { ensureUsageTable, FEATURES, MODELS, PRICES, monthCap, monthSpend, costOf } from "@/lib/ai";
import { route, json, fail, body } from "@/lib/util";

export const dynamic = "force-dynamic";

const safe = async (q, d = []) => { try { return await q; } catch { return d; } };
const n = v => Number(v || 0);

// Organizer panel → AI usage (super organizer, 11 Dec 2026). Every Claude call since tracking began, what it cost,
// which feature made it, plus a rough estimate of the spend before tracking from the features' own logs.
export const GET = route(async () => {
  await ensureUsageTable();
  const first = (await sql`SELECT min(at) AS at FROM ai_usage`)[0].at;
  const period = async iv => (await sql`SELECT count(*)::int AS calls, COALESCE(sum(cost_usd),0) AS cost, COALESCE(sum(input_tokens),0)::bigint AS tin, COALESCE(sum(output_tokens),0)::bigint AS tout
    FROM ai_usage WHERE at > now() - ${iv}::interval`)[0];
  const [today, week, month30] = await Promise.all([period("1 day"), period("7 days"), period("30 days")]);
  const all = (await sql`SELECT count(*)::int AS calls, COALESCE(sum(cost_usd),0) AS cost FROM ai_usage`)[0];
  const features = await sql`SELECT feature, count(*)::int AS calls, sum(CASE WHEN ok THEN 0 ELSE 1 END)::int AS failed,
      COALESCE(sum(input_tokens),0)::bigint AS tin, COALESCE(sum(output_tokens),0)::bigint AS tout, COALESCE(sum(cost_usd),0) AS cost,
      (array_agg(model ORDER BY at DESC))[1] AS model, sum(CASE WHEN stop_reason = 'max_tokens' THEN 1 ELSE 0 END)::int AS cut
    FROM ai_usage WHERE at > now() - interval '30 days' GROUP BY feature ORDER BY cost DESC`;
  const days = await sql`SELECT to_char(at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS d, feature, COALESCE(sum(cost_usd),0) AS cost, count(*)::int AS calls
    FROM ai_usage WHERE at > now() - interval '30 days' GROUP BY 1, 2 ORDER BY 1`;
  const recent = await sql`SELECT at, feature, model, ok, status, stop_reason, input_tokens, output_tokens, cost_usd FROM ai_usage ORDER BY at DESC LIMIT 25`;
  // Who asks for the most gift ideas (fresh answers only; reused ideas cost nothing).
  const top = await safe(sql`WITH x AS (
      SELECT user_id AS uid, 1 AS n, 'wishideas' AS f FROM wish_ideas_log WHERE outcome = 'fresh' AND at > now() - interval '30 days'
      UNION ALL SELECT giver_id, fresh, 'elf' FROM elf_log WHERE fresh > 0 AND at > now() - interval '30 days')
    SELECT u.name, u.email, sum(CASE WHEN f = 'elf' THEN n ELSE 0 END)::int AS elf, sum(CASE WHEN f = 'wishideas' THEN n ELSE 0 END)::int AS lists
    FROM x JOIN users u ON u.id = x.uid GROUP BY u.name, u.email ORDER BY sum(n) DESC LIMIT 10`);

  // Before tracking: count the paid calls each feature logged itself, times a typical size on Sonnet 5.5
  // (input / output tokens per call, measured from the prompts). Rough, and clearly labelled as such.
  const cut = first || new Date();
  const S = "claude-sonnet-5-5";
  const est = (calls, tin, tout) => ({ calls, cost: calls * costOf(S, { input_tokens: tin, output_tokens: tout }) });
  const elfCalls = n((await safe(sql`SELECT COALESCE(sum(fresh),0)::int AS c FROM elf_log WHERE at < ${cut}`, [{ c: 0 }]))[0].c);
  const elfErr = n((await safe(sql`SELECT count(*)::int AS c FROM elf_log WHERE at < ${cut} AND error IS NOT NULL`, [{ c: 0 }]))[0].c);
  const listCalls = n((await safe(sql`SELECT count(*)::int AS c FROM wish_ideas_log WHERE at < ${cut} AND outcome IN ('fresh', 'error')`, [{ c: 0 }]))[0].c);
  const i18n = (await safe(sql`SELECT count(*)::int AS runs, COALESCE(sum(asked),0)::int AS asked FROM i18n_runs WHERE at < ${cut}`, [{ runs: 0, asked: 0 }]))[0];
  const blog = (await safe(sql`SELECT sum(CASE WHEN action = 'published' AND detail <> 'first posts' THEN 1 ELSE 0 END)::int AS ok,
      sum(CASE WHEN action = 'failed' THEN 1 ELSE 0 END)::int AS failed FROM blog_log WHERE at < ${cut}`, [{ ok: 0, failed: 0 }]))[0];
  const before = [
    { feature: "elf", ...est(elfCalls + elfErr, 1600, 1100) },
    { feature: "wishideas", ...est(listCalls, 1100, 1300) },
    { feature: "i18n", calls: n(i18n.runs), cost: n(i18n.runs) * costOf(S, { input_tokens: 1500, output_tokens: 0 }) + costOf(S, { input_tokens: n(i18n.asked) * 25, output_tokens: n(i18n.asked) * 32 }) },
    { feature: "blog", ...est(n(blog.ok) + n(blog.failed), 3000, 3800) }
  ].map(b => ({ ...b, label: FEATURES[b.feature] })).sort((a, b) => b.cost - a.cost);

  return json({
    first, today, week, month30, all,
    month: { spend: await monthSpend(), cap: await monthCap() },
    features: features.map(f => ({ ...f, label: FEATURES[f.feature] || f.feature })),
    models: Object.fromEntries(Object.keys(MODELS).map(k => [k, MODELS[k]()])),
    labels: FEATURES, prices: PRICES, days, recent, top, before
  });
}, { superOnly: true });

// Set the monthly cap (US dollars; 0 = no cap). Every change is logged.
export const POST = route(async (request, { email }) => {
  await ensureUsageTable();
  const { cap } = await body(request);
  const v = Math.max(0, Math.min(10000, Math.round(Number(cap) * 100) / 100));
  if (!Number.isFinite(v)) return fail("Type an amount in dollars, or 0 for no cap.");
  await sql`INSERT INTO ai_settings (key, value, by_email, at) VALUES ('month_cap_usd', ${String(v)}, ${email}, now())
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, by_email = EXCLUDED.by_email, at = now()`;
  await sql`INSERT INTO ai_settings_log (key, value, by_email) VALUES ('month_cap_usd', ${String(v)}, ${email})`;
  return json({ ok: true, cap: v });
}, { superOnly: true });
