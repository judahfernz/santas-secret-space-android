import { sql } from "@/lib/db";
import { route, json, fail } from "@/lib/util";
import { listPosts, writePost, setHidden, TOPICS, TOPICS_NB, ensureBlog } from "@/lib/blog";
import { ensureAnalytics } from "@/lib/analytics";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Organizer panel → Blog (super organizer only): every guide with its views, the topics still to come, and the daily log.
export const GET = route(async () => {
  await ensureBlog(); await ensureAnalytics();
  const posts = await listPosts({ all: true });
  const views = await sql`SELECT path, count(*)::int AS views, count(DISTINCT visitor)::int AS visitors,
      count(*) FILTER (WHERE at >= now() - interval '7 days')::int AS week
    FROM site_views WHERE path LIKE '/blog/%' OR path LIKE '/no/blog/%' GROUP BY path`;
  const byPath = Object.fromEntries(views.map(v => [v.path, v]));
  const used = new Set(posts.map(p => p.keyword.toLowerCase()));
  const log = await sql`SELECT l.action, l.detail, l.by_email, l.at, p.title FROM blog_log l LEFT JOIN blog_posts p ON p.id = l.post_id ORDER BY l.at DESC LIMIT 30`;
  return json({
    posts: posts.map(p => { const v = byPath[`${p.lang === "nb" ? "/no" : ""}/blog/${p.slug}`] || {}; return { ...p, views: v.views || 0, visitors: v.visitors || 0, week: v.week || 0 }; }),
    upcoming: TOPICS.filter(([k]) => !used.has(k)).slice(0, 10).map(([keyword, title]) => ({ keyword, title, lang: "en" })),
    upcomingNb: TOPICS_NB.filter(([k]) => !used.has(k)).slice(0, 10).map(([keyword, title]) => ({ keyword, title, lang: "nb" })),
    log, aiKey: !!process.env.ANTHROPIC_API_KEY
  });
}, { superOnly: true });

export const POST = route(async (request, { email }) => {
  const b = await request.json().catch(() => ({}));
  if (b.action === "write") {
    const topic = b.keyword && b.title ? [String(b.keyword).slice(0, 80), String(b.title).slice(0, 120)] : null;
    try { const p = await writePost({ topic, by: email, lang: b.lang === "nb" ? "nb" : "en" }); return json({ ok: true, post: p }); }
    catch (e) { await sql`INSERT INTO blog_log (action, detail, by_email) VALUES ('failed', ${String(e.message).slice(0, 300)}, ${email})`; return fail(e.message, 502); }
  }
  // 22 Dec 2026: since 11 Dec guides aren't written with the Anthropic key. Claude writes them in its own sessions and
  // publishes the finished guide here (super organizer only, same checks as the daily writer). Posts are only ever added.
  if (b.action === "publish") {
    await ensureBlog();
    const nb = b.lang === "nb";
    const title = String(b.title || "").trim().slice(0, 90);
    const body = String(b.body || "").trim();
    const keyword = String(b.keyword || "").trim().toLowerCase().slice(0, 80);
    if (!title || !keyword) return fail("A guide needs a title and a keyword.");
    if (body.length < 3000) return fail("The guide is too short (at least 3,000 characters).");
    if (/\bfree\b/i.test(title + " " + body + " " + String(b.description || ""))) return fail("Don't use the word \"free\" (say \"at no cost\").");
    const slug = String(b.slug || title).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 70);
    if (!slug) return fail("Which link?");
    const tags = (Array.isArray(b.tags) ? b.tags : []).map(t => String(t).slice(0, 30)).slice(0, 4);
    const r = await sql`INSERT INTO blog_posts (slug, title, description, body, tags, keyword, emoji, source, lang)
      VALUES (${slug}, ${title}, ${String(b.description || "").slice(0, 200)}, ${body}, ${JSON.stringify(tags)}, ${keyword}, ${String(b.emoji || "🎁").slice(0, 4)}, 'claude-daily', ${nb ? "nb" : null})
      ON CONFLICT (slug) DO NOTHING RETURNING id, slug, title`;
    if (!r.length) return fail("A guide with that link already exists.");
    await sql`INSERT INTO blog_log (post_id, action, detail, by_email) VALUES (${r[0].id}, 'published', ${(nb ? "nb: " : "") + keyword + " (Claude session)"}, ${email})`;
    return json({ ok: true, post: { ...r[0], url: `/${nb ? "no/" : ""}blog/${r[0].slug}` } });
  }
  if (b.action === "hide" || b.action === "show") {
    if (!/^[0-9a-f-]{36}$/.test(String(b.id || ""))) return fail("Which post?");
    await setHidden(b.id, b.action === "hide", email);
    return json({ ok: true });
  }
  return fail("Unknown action.");
}, { superOnly: true });
