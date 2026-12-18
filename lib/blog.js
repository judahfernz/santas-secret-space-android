import { sql } from "./db";
import { SEED_POSTS } from "./blogseed";
import { markAi, claudeFetch, MODELS, aiAllowed } from "./ai";

// The blog at /blog: guides that bring people to the site from search. Posts are only ever added.
// Hiding or showing a post is a new row in blog_log; the latest one decides.
let ready = null;
export function ensureBlog() {
  return (ready ||= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS blog_posts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      slug text UNIQUE NOT NULL,
      title text NOT NULL,
      description text NOT NULL DEFAULT '',
      body text NOT NULL,
      tags jsonb NOT NULL DEFAULT '[]',
      keyword text NOT NULL DEFAULT '',
      emoji text NOT NULL DEFAULT '🎁',
      author text NOT NULL DEFAULT 'The Santa’s Secret Space elves',
      source text NOT NULL DEFAULT 'seed',
      published_at timestamptz NOT NULL DEFAULT now(),
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS blog_log (
      id bigserial PRIMARY KEY,
      post_id uuid,
      action text NOT NULL,
      detail text NOT NULL DEFAULT '',
      by_email text NOT NULL DEFAULT '',
      at timestamptz NOT NULL DEFAULT now()
    )`;
    // Norwegian guides (lang 'nb'); older posts have no language and are English.
    await sql`ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS lang text`;
    for (const p of SEED_POSTS) {
      const r = await sql`INSERT INTO blog_posts (slug, title, description, body, tags, keyword, emoji, source, published_at)
        VALUES (${p.slug}, ${p.title}, ${p.description}, ${p.body}, ${JSON.stringify(p.tags)}, ${p.keyword}, ${p.emoji}, 'seed', ${p.published})
        ON CONFLICT (slug) DO NOTHING RETURNING id`;
      if (r.length) await sql`INSERT INTO blog_log (post_id, action, detail) VALUES (${r[0].id}, 'published', 'first posts')`;
    }
  })().catch(e => { ready = null; throw e; }));
}

export async function listPosts({ all = false, lang = null } = {}) {
  await ensureBlog();
  const rows = await sql`SELECT p.id, COALESCE(p.lang, 'en') AS lang, p.slug, p.title, p.description, p.tags, p.keyword, p.emoji, p.author, p.source, p.published_at, length(p.body) AS chars,
      COALESCE((SELECT l.action FROM blog_log l WHERE l.post_id = p.id AND l.action IN ('hidden','shown') ORDER BY l.at DESC LIMIT 1), 'shown') AS state
    FROM blog_posts p WHERE p.published_at <= now() ORDER BY p.published_at DESC`;
  return rows.map(r => ({ ...r, hidden: r.state === "hidden", minutes: readMinutes(r.chars) })).filter(r => (all || !r.hidden) && (!lang || r.lang === lang));
}

export async function postBySlug(slug) {
  await ensureBlog();
  const r = await sql`SELECT p.*, COALESCE((SELECT l.action FROM blog_log l WHERE l.post_id = p.id AND l.action IN ('hidden','shown') ORDER BY l.at DESC LIMIT 1), 'shown') AS state
    FROM blog_posts p WHERE p.slug = ${String(slug || "")} AND p.published_at <= now()`;
  const p = r[0];
  if (!p || p.state === "hidden") return null;
  return { ...p, minutes: readMinutes(p.body.length) };
}

export const readMinutes = chars => Math.max(2, Math.round((chars || 0) / 5.5 / 220));

// ---------- A small, safe Markdown renderer for posts ----------
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slugify = s => String(s).toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
function inline(t) {
  let s = esc(t);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => {
    let safe = /^(\/|https:\/\/|#)/.test(href) ? href.replace(/"/g, "") : "#";
    if (safe === "/organizer") safe = "/organizer/santas?new=1";
    const ext = safe.startsWith("https://") && !safe.startsWith("https://santassecret.space");
    return `<a href="${safe}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ""}${safe.startsWith("/organizer") ? ' data-track="blog-start"' : ""}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  return s;
}
// Returns the HTML and the list of section headings (for the contents box).
export function renderPost(md) {
  const lines = String(md || "").replace(/\r/g, "").split("\n");
  const out = [], toc = [];
  let list = null, para = [];
  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(" "))}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.tag}${list.start > 1 ? ` start="${list.start}"` : ""}>${list.items.map(i => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`); list = null; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if ((m = /^(#{2,3})\s+(.*)$/.exec(line))) {
      flushPara(); flushList();
      const id = slugify(m[2]);
      if (m[1] === "##") toc.push({ id, text: m[2] });
      out.push(`<h${m[1].length} id="${id}">${inline(m[2])}</h${m[1].length}>`);
      continue;
    }
    if ((m = /^>\s?(.*)$/.exec(line))) { flushPara(); flushList(); out.push(`<aside class="tip">${inline(m[1])}</aside>`); continue; }
    if ((m = /^[-*]\s+(.*)$/.exec(line))) { flushPara(); if (!list || list.tag !== "ul") { flushList(); list = { tag: "ul", items: [] }; } list.items.push(m[1]); continue; }
    if ((m = /^(\d+)[.)]\s+(.*)$/.exec(line))) { flushPara(); if (!list || list.tag !== "ol") { flushList(); list = { tag: "ol", items: [], start: +m[1] }; } list.items.push(m[2]); continue; }
    if (list && /^\s{2,}\S/.test(raw)) { list.items[list.items.length - 1] += " " + line.trim(); continue; }
    flushList(); para.push(line.trim());
  }
  flushPara(); flushList();
  return { html: out.join("\n"), toc };
}

// Questions inside a post ("### Can the organizer join?") become FAQ structured data for search engines.
export function faqFrom(md) {
  const parts = String(md || "").split(/\n(?=#{2,3}\s)/);
  const faqs = [];
  for (const p of parts) {
    const m = /^#{2,3}\s+(.+\?)\s*\n([\s\S]+)$/.exec(p.trim());
    if (m) faqs.push({ q: m[1].trim(), a: m[2].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*>#]/g, "").replace(/\s+/g, " ").trim().slice(0, 600) });
  }
  return faqs.slice(0, 8);
}

// ---------- The daily post ----------
// Topics people search for, roughly in the order they'll be written. Claude picks the first one not yet covered.
export const TOPICS = [
  ["secret santa generator", "How a Secret Santa generator works (and why it beats names in a hat)"],
  ["secret santa ideas for coworkers", "Secret Santa ideas for coworkers you barely know"],
  ["secret santa wishlist", "How to write a Secret Santa wishlist people actually use"],
  ["secret santa for long distance family", "Running a Secret Santa when the family lives in different countries"],
  ["white elephant vs secret santa", "White Elephant, Yankee Swap or Secret Santa: which gift game suits your group?"],
  ["secret santa questions", "25 questions to ask your Secret Santa person without giving yourself away"],
  ["secret santa reveal ideas", "Fun ways to do the big Secret Santa reveal"],
  ["secret santa for kids", "Secret Santa with children: making it fair and fun for all ages"],
  ["secret santa budget", "How to set a Secret Santa budget nobody feels awkward about"],
  ["virtual secret santa", "How to run a virtual Secret Santa over video call"],
  ["secret santa exclusions", "Keeping couples and housemates apart in a Secret Santa draw"],
  ["last minute secret santa gifts", "Last-minute Secret Santa gifts that don't look last-minute"],
  ["secret santa for friends", "A Secret Santa for your friend group: a simple plan"],
  ["handmade secret santa gifts", "Handmade Secret Santa gifts anyone can make in an evening"],
  ["secret santa poem", "Writing a short Secret Santa note or poem for your gift tag"],
  ["family gift exchange ideas", "Family gift exchange ideas beyond Secret Santa"],
  ["advent calendar for family", "A family advent calendar of daily games: how it works"],
  ["secret santa themes", "Secret Santa themes that make shopping easier"],
  ["experience gifts", "Experience gifts for Secret Santa: ideas and how to wrap them"],
  ["secret santa etiquette", "Secret Santa etiquette: what to do when things go wrong"],
  ["gift exchange for any occasion", "Gift exchanges for birthdays, Eid, Diwali, Hanukkah and more"],
  ["remembering family birthdays", "How to never miss a family birthday again"],
  ["secret santa for teachers", "Secret Santa in schools and staff rooms"],
  ["sustainable secret santa", "A low-waste Secret Santa: secondhand, local and wrapped well"],
  ["secret santa for introverts", "Secret Santa tips for people who hate surprises"],
  ["gift ideas under small budget", "Thoughtful gifts on a small budget, wherever you live"],
  ["office holiday party games", "Office holiday party games that work for remote and hybrid teams"],
  ["family group chat ideas", "Keeping the family group chat fun all year"],
  ["secret santa timeline", "A Secret Santa timeline: what to do and when"],
  ["new year gift exchange", "Starting a New Year gift exchange tradition"]
];

// Norwegian guides, for people searching in Norwegian (written in Norwegian, not translated).
export const TOPICS_NB = [
  ["hemmelig nisse", "Hemmelig nisse: slik fungerer det, og slik trekker du navn på nett"],
  ["nissetrekning på nett", "Nissetrekning på nett: trekk navn uten lapper i en lue"],
  ["hemmelig nisse gaveideer", "Gaveideer til hemmelig nisse når du knapt kjenner personen"],
  ["hemmelig nisse jobb", "Hemmelig nisse på jobben: en enkel plan for kollegaer"],
  ["ønskeliste jul", "Slik skriver du en ønskeliste til jul som folk faktisk bruker"],
  ["julegaveideer til familien", "Julegaver til hele familien uten stress"],
  ["pakkeleken regler", "Pakkeleken eller hemmelig nisse: hvilken gavelek passer dere?"],
  ["hemmelig nisse budsjett", "Hvor mye bør en gave til hemmelig nisse koste?"],
  ["julekalender for familien", "En julekalender med daglige spill for hele familien"],
  ["hemmelig nisse for barn", "Hemmelig nisse med barn: rettferdig og gøy for alle aldre"],
  ["hemmelig nisse avsløring", "Morsomme måter å avsløre hvem som var hemmelig nisse"],
  ["gaver til kollegaer", "Små gaver til kollegaer som ikke føles tilfeldige"],
  ["hjemmelagde julegaver", "Hjemmelagde julegaver du kan lage på én kveld"],
  ["hemmelig nisse på avstand", "Hemmelig nisse når familien bor spredt i flere land"],
  ["opplevelsesgaver", "Opplevelsesgaver: ideer og hvordan du pakker dem inn"],
  ["miljøvennlig jul", "En miljøvennlig hemmelig nisse: brukt, lokalt og pent pakket"],
  ["familiebursdager", "Slik glemmer du aldri en bursdag i familien igjen"],
  ["julebord leker", "Leker til julebordet som fungerer for alle"],
  ["siste liten julegave", "Julegaver i siste liten som ikke ser sånn ut"],
  ["spørsmål til hemmelig nisse", "Spørsmål du kan stille personen din uten å avsløre deg selv"]
];

async function callClaude(prompt, maxTokens) {
  if (!aiAllowed("blog")) throw new Error("Claude is not used for blog guides (only for the gift elf and wishlist ideas).");
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("No Anthropic key is set.");
  const res = await claudeFetch("blog", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELS.blog(), max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { if (res.status === 401 || res.status === 403 || res.status === 402) markAi(false); throw new Error((data.error && data.error.message) || `Claude answered ${res.status}`); }
  markAi(true);
  return (data.content || []).filter(x => x.type === "text").map(x => x.text).join("");
}

const BRIEF = `You write the blog for Santa's Secret Space (santassecret.space), a free website for running Secret Santa gift exchanges and keeping families, friends and offices together all year: a fair secret draw with exclusions (couples never draw each other, nobody gets the same person as last year), wishlists filled by pasting shop links, anonymous chat between a Santa and their person, an AI gift elf with ideas in your own currency, family groups with birthdays, a family tree and daily games like an advent calendar. It installs from the browser like an app. It is used by people in many countries.

Write one blog post for people searching Google for the keyword below.
Rules:
- Genuinely useful and specific, written for a reader anywhere in the world. Never assume one country, currency, religion or climate. When money matters, describe budgets as "low, middle and high" or give two or three currencies side by side.
- Plain, warm British English. Short sentences. No hype, no "In today's fast-paced world", no "Look no further". No emoji in the text.
- 900 to 1,300 words. Start with a two- or three-sentence answer to the searcher's question, then sections with "## " headings (5 to 8). Use "### " only for a short questions section near the end, each heading a real question ending in "?" followed by a short answer.
- Use "- " bullet lists or "1. " numbered lists where they help. Bold with **double stars** sparingly. You may use one line starting with "> " for a tip.
- Mention Santa's Secret Space naturally once or twice, where it actually helps, with a Markdown link to one of: /organizer (start a Secret Santa), /groups (start a group), /how (watch how it works). Never invent features beyond those listed above.
- No links to other websites. No headings called "Introduction" or "Conclusion".
Reply with JSON only, no code fences: {"title": "...under 65 characters, includes the keyword naturally...", "description": "...meta description, 140 to 160 characters...", "slug": "...short-kebab-case...", "tags": ["2 to 4 short tags"], "emoji": "one emoji for the card", "body": "...the Markdown..."}`;

// Same rules for the Norwegian guides, written in Norwegian Bokmål with links to the Norwegian pages.
const BRIEF_NB = BRIEF
  .replace("Plain, warm British English.", "Natural, warm Norwegian Bokmål as a Norwegian writer would write it (not translated English), using everyday words like \"hemmelig nisse\", \"nissetrekning\", \"ønskeliste\" and \"julegave\". Budgets in kroner are fine, but also suit readers outside Norway.")
  .replace("for people searching Google for the keyword below", "in Norwegian Bokmål for people searching Google in Norwegian for the keyword below")
  .replace("/organizer (start a Secret Santa), /groups (start a group), /how (watch how it works)", "/no/organizer (start a Secret Santa), /no/groups (start a group), /no/how (watch how it works)")
  .replace("No headings called \"Introduction\" or \"Conclusion\".", "No headings called \"Introduksjon\" or \"Konklusjon\". The JSON keys stay in English; every value is in Norwegian.");

export async function writePost({ topic, by = "daily", lang = "en" } = {}) {
  await ensureBlog();
  const nb = lang === "nb";
  const used = await sql`SELECT keyword, title, slug, COALESCE(lang, 'en') AS lang FROM blog_posts`;
  const usedKw = new Set(used.map(u => u.keyword.toLowerCase()));
  const pick = topic ? [topic, topic] : (nb ? TOPICS_NB : TOPICS).find(([k]) => !usedKw.has(k));
  if (!pick) throw new Error("Every planned topic has a post. Add more topics.");
  const [keyword, working] = pick;
  const same = used.filter(u => u.lang === (nb ? "nb" : "en"));
  const prompt = nb
    ? `${BRIEF_NB}\n\nKeyword: ${keyword}\nWorking title: ${working}\nNorwegian posts already on the blog (don't repeat them; you may link to one as /no/blog/slug if it really helps):\n${same.map(u => `- ${u.title} (/no/blog/${u.slug})`).join("\n") || "(none yet)"}`
    : `${BRIEF}\n\nKeyword: ${keyword}\nWorking title: ${working}\nPosts already on the blog (don't repeat them; you may link to one as /blog/slug if it really helps):\n${same.map(u => `- ${u.title} (/blog/${u.slug})`).join("\n")}`;
  // 11 Dec 2026: Norwegian posts run longer and were cut off at 4,000 tokens, so they failed to parse and were retried
  // (and paid for) every hour. 7,000 leaves room for a full post.
  const text = await callClaude(prompt, nb ? 7000 : 5000);
  let p;
  try { p = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch { throw new Error("Claude's post couldn't be read."); }
  const title = String(p.title || "").trim().slice(0, 90);
  const body = String(p.body || "").trim();
  if (!title || body.length < 3000) throw new Error("Claude's post was too short.");
  let slug = slugify(p.slug || title) || slugify(keyword);
  if (used.some(u => u.slug === slug)) slug = `${slug}-${new Date().toISOString().slice(0, 10)}`;
  const tags = (Array.isArray(p.tags) ? p.tags : []).map(t => String(t).slice(0, 30)).slice(0, 4);
  const r = await sql`INSERT INTO blog_posts (slug, title, description, body, tags, keyword, emoji, source, lang)
    VALUES (${slug}, ${title}, ${String(p.description || "").slice(0, 200)}, ${body}, ${JSON.stringify(tags)}, ${keyword}, ${String(p.emoji || "🎁").slice(0, 4)}, ${by === "daily" ? "claude-daily" : "claude-manual"}, ${nb ? "nb" : null})
    ON CONFLICT (slug) DO NOTHING RETURNING id, slug, title`;
  if (!r.length) throw new Error("A post with that link already exists.");
  await sql`INSERT INTO blog_log (post_id, action, detail, by_email) VALUES (${r[0].id}, 'published', ${nb ? `nb: ${keyword}` : keyword}, ${by === "daily" ? "" : by})`;
  return { ...r[0], lang: nb ? "nb" : "en" };
}

// Called every hour by the cron: one new English guide and one Norwegian guide a day, from about 9:30 am India time,
// each retried hourly if it fails.
export async function dailyPost() {
  // 11 Dec 2026 (Judah): guides are no longer written with the Anthropic key; Claude writes them in its own sessions instead.
  if (!aiAllowed("blog")) return "skipped: guides aren't written with the Anthropic key";
  await ensureBlog();
  const ist = new Date(Date.now() + 5.5 * 36e5);
  if (ist.getUTCHours() < 9) return "too early";
  const today = ist.toISOString().slice(0, 10);
  const out = [];
  for (const lang of ["en", "nb"]) {
    // Any guide published today counts, so the first five (5 Dec) and a guide written by hand both fill the day.
    const done = await sql`SELECT 1 FROM blog_posts WHERE source IN ('claude-daily', 'seed') AND COALESCE(lang, 'en') = ${lang}
      AND to_char(published_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') = ${today} LIMIT 1`;
    if (done.length) { out.push(`${lang}: already posted`); continue; }
    const key = lang === "en" ? `blog-try-${today}` : `blog-try-nb-${today}`;
    const tries = await sql`SELECT at FROM notify_log WHERE key = ${key} AND at > now() - interval '50 minutes'`;
    if (tries.length) { out.push(`${lang}: tried recently`); continue; }
    // 11 Dec 2026: at most 3 failed tries a day per language, so a guide that keeps failing isn't paid for every hour.
    const failedToday = await sql`SELECT count(*)::int AS n FROM blog_log WHERE action = 'failed' AND (detail LIKE 'nb: %') = ${lang === "nb"}
      AND to_char(at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') = ${today}`;
    if (failedToday[0].n >= 3) { out.push(`${lang}: failed 3 times today, waiting for tomorrow`); continue; }
    await sql`INSERT INTO notify_log (key, at) VALUES (${key}, now()) ON CONFLICT (key) DO UPDATE SET at = now()`;
    try { const p = await writePost({ lang }); out.push(`${lang}: posted ${p.slug}`); }
    catch (e) { await sql`INSERT INTO blog_log (action, detail) VALUES ('failed', ${`${lang === "nb" ? "nb: " : ""}${String(e.message || e)}`.slice(0, 300)})`; out.push(`${lang}: failed: ${e.message}`); }
  }
  return out.join("; ");
}

export async function setHidden(postId, hidden, email) {
  await ensureBlog();
  await sql`INSERT INTO blog_log (post_id, action, by_email) VALUES (${postId}, ${hidden ? "hidden" : "shown"}, ${email})`;
}
