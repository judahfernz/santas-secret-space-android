import { sql } from "./db";

// Our own visitor analytics for the public site (landing page, blog, how it works, invite pages).
// No cookies and no IP addresses are stored: a random id kept in the visitor's browser, the page, where they came from,
// their country and city (from Vercel's edge headers), and the kind of device. Rows are only ever added.
let ready = null;
export function ensureAnalytics() {
  return (ready ||= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS site_views (
      id bigserial PRIMARY KEY,
      at timestamptz NOT NULL DEFAULT now(),
      visitor text NOT NULL,
      session text NOT NULL,
      path text NOT NULL,
      title text NOT NULL DEFAULT '',
      referrer text NOT NULL DEFAULT '',
      source text NOT NULL DEFAULT 'Direct',
      channel text NOT NULL DEFAULT 'Direct',
      first_source text NOT NULL DEFAULT '',
      first_channel text NOT NULL DEFAULT '',
      utm_source text NOT NULL DEFAULT '', utm_medium text NOT NULL DEFAULT '', utm_campaign text NOT NULL DEFAULT '',
      utm_term text NOT NULL DEFAULT '', utm_content text NOT NULL DEFAULT '',
      country text NOT NULL DEFAULT '', region text NOT NULL DEFAULT '', city text NOT NULL DEFAULT '',
      device text NOT NULL DEFAULT '', os text NOT NULL DEFAULT '', browser text NOT NULL DEFAULT '',
      lang text NOT NULL DEFAULT '', screen int,
      new_visitor boolean NOT NULL DEFAULT false,
      user_id uuid
    )`;
    await sql`CREATE INDEX IF NOT EXISTS site_views_at ON site_views (at)`;
    await sql`CREATE INDEX IF NOT EXISTS site_views_visitor ON site_views (visitor)`;
    await sql`CREATE TABLE IF NOT EXISTS site_events (
      id bigserial PRIMARY KEY,
      at timestamptz NOT NULL DEFAULT now(),
      visitor text NOT NULL,
      session text NOT NULL,
      kind text NOT NULL,
      name text NOT NULL DEFAULT '',
      path text NOT NULL DEFAULT '',
      ms int
    )`;
    await sql`CREATE INDEX IF NOT EXISTS site_events_at ON site_events (at)`;
  })().catch(e => { ready = null; throw e; }));
}

const SEARCH = [[/(^|\.)google\./, "Google"], [/(^|\.)bing\.com$/, "Bing"], [/duckduckgo\.com$/, "DuckDuckGo"], [/(^|\.)yahoo\./, "Yahoo"],
  [/ecosia\.org$/, "Ecosia"], [/yandex\./, "Yandex"], [/baidu\.com$/, "Baidu"], [/naver\.com$/, "Naver"], [/search\.brave\.com$/, "Brave Search"], [/startpage\.com$/, "Startpage"]];
const AI = [[/chatgpt\.com$|chat\.openai\.com$/, "ChatGPT"], [/perplexity\.ai$/, "Perplexity"], [/claude\.ai$/, "Claude"], [/gemini\.google\.com$/, "Gemini"],
  [/copilot\.microsoft\.com$/, "Copilot"], [/you\.com$/, "You.com"]];
const SOCIAL = [[/(^|\.)facebook\.com$|(^|\.)fb\.(com|me)$|l\.facebook\.com$/, "Facebook"], [/instagram\.com$/, "Instagram"], [/^t\.co$|(^|\.)x\.com$|twitter\.com$/, "X (Twitter)"],
  [/linkedin\.com$|lnkd\.in$/, "LinkedIn"], [/reddit\.com$/, "Reddit"], [/pinterest\./, "Pinterest"], [/youtube\.com$|youtu\.be$/, "YouTube"], [/threads\.net$/, "Threads"], [/tiktok\.com$/, "TikTok"], [/quora\.com$/, "Quora"]];
const MESSAGING = [[/whatsapp|wa\.me$/, "WhatsApp"], [/telegram|t\.me$/, "Telegram"], [/messenger\.com$/, "Messenger"], [/slack\.com$/, "Slack"], [/teams\.(microsoft|live)\.com$/, "Teams"], [/discord/, "Discord"]];
const EMAIL = [[/mail\.google\.com$/, "Gmail"], [/outlook\.(live|office)\.com$/, "Outlook"], [/mail\.yahoo\.com$/, "Yahoo Mail"], [/mail\./, "Email"]];
const APPS = { "com.whatsapp": "WhatsApp", "com.google.android.gm": "Gmail", "com.google.android.googlequicksearchbox": "Google", "org.telegram.messenger": "Telegram",
  "com.facebook.katana": "Facebook", "com.instagram.android": "Instagram", "com.linkedin.android": "LinkedIn", "com.slack": "Slack" };
const match = (list, host) => { for (const [re, name] of list) if (re.test(host)) return name; return null; };

// Where a visit came from: a source (Google, WhatsApp…) and a channel (Organic search, Social…). Campaign tags win.
export function classify(referrer, utm, selfHost) {
  const um = String(utm.medium || "").toLowerCase(), us = String(utm.source || "").trim();
  if (us || um) {
    const channel = /cpc|ppc|paid|ads?$/.test(um) ? "Paid" : /email|newsletter/.test(um) ? "Email" : /social/.test(um) ? "Social"
      : /whatsapp|chat|messag/.test(um + us.toLowerCase()) ? "Messaging" : /organic|seo/.test(um) ? "Organic search" : "Campaign";
    return { source: us || um, channel };
  }
  let host = "";
  const r = String(referrer || "");
  if (r.startsWith("android-app://")) { const app = r.slice(14).split("/")[0]; return { source: APPS[app] || app, channel: APPS[app] === "Google" ? "Organic search" : /whatsapp|telegram|slack/.test(app) ? "Messaging" : "Referral" }; }
  try { host = new URL(r).hostname.replace(/^www\./, "").toLowerCase(); } catch { host = ""; }
  if (!host || (selfHost && host === selfHost.replace(/^www\./, ""))) return { source: "Direct", channel: "Direct" };
  let n;
  if ((n = match(AI, host))) return { source: n, channel: "AI assistants" };
  if ((n = match(SEARCH, host))) return { source: n, channel: "Organic search" };
  if ((n = match(SOCIAL, host))) return { source: n, channel: "Social" };
  if ((n = match(MESSAGING, host))) return { source: n, channel: "Messaging" };
  if ((n = match(EMAIL, host))) return { source: n, channel: "Email" };
  return { source: host, channel: "Referral" };
}

export function parseAgent(ua) {
  const u = String(ua || "");
  const device = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(u) ? "Tablet" : /Mobi|iPhone|iPod|Android/i.test(u) ? "Phone" : "Computer";
  const os = /Windows/i.test(u) ? "Windows" : /iPhone|iPad|iPod/i.test(u) ? "iOS" : /Mac OS X|Macintosh/i.test(u) ? "macOS" : /Android/i.test(u) ? "Android"
    : /CrOS/i.test(u) ? "ChromeOS" : /Linux/i.test(u) ? "Linux" : "Other";
  const browser = /FBAN|FBAV|Instagram/i.test(u) ? "In-app (Facebook/Instagram)" : /WhatsApp/i.test(u) ? "In-app (WhatsApp)" : /Edg\//.test(u) ? "Edge"
    : /OPR\/|Opera/.test(u) ? "Opera" : /SamsungBrowser/.test(u) ? "Samsung Internet" : /Firefox|FxiOS/.test(u) ? "Firefox"
    : /CriOS|Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "Other";
  return { device, os, browser };
}

export const isBot = ua => !ua || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp\/|embedly|vercel|headless|lighthouse|pingdom|uptime|curl|wget|python|go-http|axios|node-fetch/i.test(ua);

// Private pages are recorded by their kind only, never by their name.
export function cleanPath(p) {
  let path = String(p || "/").split("#")[0].split("?")[0].slice(0, 200) || "/";
  if (/^\/c\/[^/]+/.test(path)) return "/c/(invite)";
  if (/^\/g\/join\//.test(path)) return "/g/join/(invite)";
  if (/^\/g\/[^/]+\/game\//.test(path)) return "/g/(group)/game";
  if (/^\/g\/[^/]+/.test(path)) return "/g/(group)";
  return path.replace(/\/+$/, "") || "/";
}

// ---------- Reports for the super organizer ----------
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
export async function trafficReport(days) {
  await ensureAnalytics();
  const d = Math.max(1, Math.min(365, days | 0));
  const since = new Date(Date.now() - d * 864e5).toISOString();
  const prev = new Date(Date.now() - 2 * d * 864e5).toISOString();
  const [tot] = await sql`SELECT count(*)::int AS views, count(DISTINCT visitor)::int AS visitors, count(DISTINCT session)::int AS sessions,
      count(DISTINCT visitor) FILTER (WHERE new_visitor)::int AS new_visitors
    FROM site_views WHERE at >= ${since}`;
  const [old] = await sql`SELECT count(*)::int AS views, count(DISTINCT visitor)::int AS visitors, count(DISTINCT session)::int AS sessions
    FROM site_views WHERE at >= ${prev} AND at < ${since}`;
  const [bounce] = await sql`SELECT count(*)::int AS sessions, count(*) FILTER (WHERE n = 1)::int AS single FROM
    (SELECT session, count(*) AS n FROM site_views WHERE at >= ${since} GROUP BY session) s`;
  const [time] = await sql`SELECT COALESCE(round(avg(ms) FILTER (WHERE ms BETWEEN 1000 AND 1800000)), 0)::int AS avg_ms,
      COALESCE(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY ms) FILTER (WHERE ms BETWEEN 1000 AND 1800000)), 0)::int AS median_ms
    FROM site_events WHERE kind = 'leave' AND at >= ${since}`;
  const [live] = await sql`SELECT count(DISTINCT visitor)::int AS n FROM site_views WHERE at >= now() - interval '30 minutes'`;
  const [acc] = await sql`SELECT count(*)::int AS n FROM users WHERE created_at >= ${since}`;
  const [conv] = await sql`SELECT count(DISTINCT v.visitor)::int AS n FROM site_views v
    WHERE v.at >= ${since} AND v.user_id IS NULL AND EXISTS (SELECT 1 FROM site_views w WHERE w.visitor = v.visitor AND w.user_id IS NOT NULL AND w.at > v.at)`;

  const daily = await sql`SELECT to_char(date_trunc('day', at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS day,
      count(*)::int AS views, count(DISTINCT visitor)::int AS visitors
    FROM site_views WHERE at >= ${since} GROUP BY 1 ORDER BY 1`;
  // Sessions start where their first view was: channel, source and landing page are taken from it.
  const channels = await sql`SELECT channel AS label, count(*)::int AS sessions, count(DISTINCT visitor)::int AS visitors FROM
    (SELECT DISTINCT ON (session) session, visitor, channel FROM site_views WHERE at >= ${since} ORDER BY session, at) s GROUP BY 1 ORDER BY 2 DESC`;
  const sources = await sql`SELECT source AS label, max(channel) AS channel, count(*)::int AS sessions, count(DISTINCT visitor)::int AS visitors FROM
    (SELECT DISTINCT ON (session) session, visitor, source, channel FROM site_views WHERE at >= ${since} ORDER BY session, at) s GROUP BY 1 ORDER BY 3 DESC LIMIT 15`;
  const referrers = await sql`SELECT referrer AS label, count(*)::int AS sessions FROM
    (SELECT DISTINCT ON (session) session, referrer FROM site_views WHERE at >= ${since} ORDER BY session, at) s WHERE referrer <> '' GROUP BY 1 ORDER BY 2 DESC LIMIT 15`;
  const landing = await sql`SELECT path AS label, count(*)::int AS sessions, count(*) FILTER (WHERE n = 1)::int AS bounced FROM
    (SELECT DISTINCT ON (s.session) s.session, s.path, c.n FROM site_views s JOIN (SELECT session, count(*) AS n FROM site_views WHERE at >= ${since} GROUP BY session) c USING (session)
     WHERE s.at >= ${since} ORDER BY s.session, s.at) t GROUP BY 1 ORDER BY 2 DESC LIMIT 15`;
  const pages = await sql`SELECT path AS label, max(title) AS title, count(*)::int AS views, count(DISTINCT visitor)::int AS visitors FROM site_views WHERE at >= ${since} GROUP BY 1 ORDER BY 3 DESC LIMIT 20`;
  const campaigns = await sql`SELECT utm_campaign AS label, max(utm_source) AS source, max(utm_medium) AS medium, count(DISTINCT session)::int AS sessions, count(DISTINCT visitor)::int AS visitors
    FROM site_views WHERE at >= ${since} AND utm_campaign <> '' GROUP BY 1 ORDER BY 4 DESC LIMIT 15`;
  const countries = await sql`SELECT CASE country WHEN '' THEN '(unknown)' ELSE country END AS label, count(DISTINCT visitor)::int AS visitors FROM site_views WHERE at >= ${since} GROUP BY 1 ORDER BY 2 DESC LIMIT 15`;
  const cities = await sql`SELECT city || CASE WHEN country <> '' THEN ', ' || country ELSE '' END AS label, count(DISTINCT visitor)::int AS visitors FROM site_views WHERE at >= ${since} AND city <> '' GROUP BY 1 ORDER BY 2 DESC LIMIT 15`;
  const devices = await sql`SELECT device AS label, count(DISTINCT visitor)::int AS visitors FROM site_views WHERE at >= ${since} GROUP BY 1 ORDER BY 2 DESC`;
  const oses = await sql`SELECT os AS label, count(DISTINCT visitor)::int AS visitors FROM site_views WHERE at >= ${since} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`;
  const browsers = await sql`SELECT browser AS label, count(DISTINCT visitor)::int AS visitors FROM site_views WHERE at >= ${since} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`;
  const langs = await sql`SELECT CASE lang WHEN '' THEN '(unknown)' ELSE lang END AS label, count(DISTINCT visitor)::int AS visitors FROM site_views WHERE at >= ${since} GROUP BY 1 ORDER BY 2 DESC LIMIT 10`;
  const hours = await sql`SELECT extract(hour FROM at AT TIME ZONE 'Asia/Kolkata')::int AS hour, count(*)::int AS views FROM site_views WHERE at >= ${since} GROUP BY 1 ORDER BY 1`;
  const clicks = await sql`SELECT name AS label, count(*)::int AS clicks, count(DISTINCT visitor)::int AS visitors FROM site_events WHERE kind = 'click' AND at >= ${since} GROUP BY 1 ORDER BY 2 DESC LIMIT 15`;
  const signupSources = await sql`SELECT COALESCE(NULLIF(f.first_source, ''), f.source, '(no visit recorded)') AS label, count(*)::int AS accounts FROM users u
    LEFT JOIN LATERAL (SELECT v.first_source, v.source FROM site_views v WHERE v.visitor IN (SELECT visitor FROM site_views WHERE user_id = u.id) ORDER BY v.at LIMIT 1) f ON true
    WHERE u.created_at >= ${since} GROUP BY 1 ORDER BY 2 DESC LIMIT 12`;
  const blog = await sql`SELECT path AS label, max(title) AS title, count(*)::int AS views, count(DISTINCT visitor)::int AS visitors FROM site_views WHERE at >= ${since} AND path LIKE '/blog/%' GROUP BY 1 ORDER BY 3 DESC LIMIT 15`;

  const avgViews = tot.sessions ? Math.round((tot.views / tot.sessions) * 10) / 10 : 0;
  return {
    days: d,
    totals: { ...tot, live: live.n, bounceRate: pct(bounce.single, bounce.sessions), avgTimeMs: time.avg_ms, medianTimeMs: time.median_ms,
      viewsPerSession: avgViews, accounts: acc.n, signedUp: conv.n, conversion: pct(conv.n, tot.visitors) },
    previous: old, daily, hours, channels, sources, referrers, landing, pages, campaigns, countries, cities, devices, oses, browsers, langs, clicks, signupSources, blog
  };
}

export async function trafficSummary() {
  await ensureAnalytics();
  const [a] = await sql`SELECT count(DISTINCT visitor) FILTER (WHERE at >= now() - interval '7 days')::int AS week,
      count(DISTINCT visitor) FILTER (WHERE at >= now() - interval '14 days' AND at < now() - interval '7 days')::int AS prev,
      count(DISTINCT visitor) FILTER (WHERE at >= now() - interval '30 minutes')::int AS live,
      count(*) FILTER (WHERE at >= now() - interval '7 days' AND path LIKE '/blog%')::int AS blog
    FROM site_views WHERE at >= now() - interval '14 days'`;
  const top = await sql`SELECT source AS label, count(*)::int AS sessions FROM
    (SELECT DISTINCT ON (session) session, source FROM site_views WHERE at >= now() - interval '7 days' ORDER BY session, at) s GROUP BY 1 ORDER BY 2 DESC LIMIT 3`;
  return { ...a, top };
}
