import { PARTY, FEATURES } from "@/lib/site/content";
import { listPosts } from "@/lib/blog";
import { LISTS } from "./gifts/lists";
import { GAME_PAGES } from "@/lib/gamepages";

export const revalidate = 3600;

// sitemap.xml: the landing page, how it works, the games and each game's page (13 Dec 2026), the blog, Santa's gift lists and every published guide, in English and Norwegian (/no).
export default async function sitemap() {
  const site = (process.env.APP_URL || "https://santassecret.space").replace(/\/$/, "");
  let posts = [];
  try { posts = await listPosts(); } catch (e) { console.error("sitemap", e); }
  const newest = posts[0] ? new Date(posts[0].published_at) : new Date();
  return [
    { url: `${site}/`, lastModified: new Date("2026-12-05"), changeFrequency: "weekly", priority: 1 },
    { url: `${site}/how`, lastModified: new Date("2026-12-05"), changeFrequency: "monthly", priority: 0.7 },
    { url: `${site}/games`, lastModified: new Date("2026-12-13"), changeFrequency: "weekly", priority: 0.8 },
    ...GAME_PAGES.map(g => ({ url: `${site}/games/${g.slug}`, lastModified: new Date("2026-12-13"), changeFrequency: "monthly", priority: 0.7 })),
    // 17 Dec 2026: v1 website pages (category pages, the ten party games, feature pages)
    ...["family", "party", "kids"].map(k => ({ url: `${site}/games/${k}`, lastModified: new Date("2026-12-17"), changeFrequency: "monthly", priority: 0.7 })),
    ...PARTY.map(g => ({ url: `${site}/games/party-games/${g.id}`, lastModified: new Date("2026-12-17"), changeFrequency: "monthly", priority: 0.5 })),
    ...Object.keys(FEATURES).map(k => ({ url: `${site}/features/${k}`, lastModified: new Date("2026-12-17"), changeFrequency: "monthly", priority: 0.6 })),
    { url: `${site}/no`, lastModified: new Date("2026-12-06"), changeFrequency: "weekly", priority: 0.9 },
    { url: `${site}/blog`, lastModified: newest, changeFrequency: "daily", priority: 0.8 },
    { url: `${site}/virar-fast/scorer`, lastModified: new Date("2026-12-31T03:00:00Z"), changeFrequency: "monthly", priority: 0.6 },
    { url: `${site}/no/blog`, lastModified: newest, changeFrequency: "daily", priority: 0.7 },
    { url: `${site}/gifts`, lastModified: new Date(LISTS.map(l => l.published).sort().pop()), changeFrequency: "daily", priority: 0.8 },
    ...LISTS.map(l => ({ url: `${site}/gifts/${l.slug}`, lastModified: new Date(l.published), changeFrequency: "weekly", priority: 0.7 })),
    ...posts.map(p => ({ url: `${site}${p.lang === "nb" ? "/no" : ""}/blog/${p.slug}`, lastModified: new Date(p.published_at), changeFrequency: "monthly", priority: 0.6 }))
  ];
}
