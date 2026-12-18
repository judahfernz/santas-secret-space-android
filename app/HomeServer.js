import HomeClient from "./HomeClient";
import Home2 from "./components/home2/Home2";
import { listPosts } from "@/lib/blog";
import { FAQ } from "@/lib/faq";
import { t } from "@/lib/i18n";
import { LANG_IDS } from "@/lib/lang";
import { SKINS } from "@/lib/skins";
import { landingScript } from "@/lib/seasons";
import { landingLook } from "@/lib/landinglook";
import LandingLook from "./components/LandingLook";
import { LISTS } from "./gifts/lists";

// The landing page. The page itself is interactive (app/HomeClient.js); this wrapper adds the newest guides
// and the structured data search engines read: the website, the organisation, the app and the questions.
export default async function HomeServer({ lang = "en" }) {
  let posts = [];
  try { posts = (await listPosts({ lang })).slice(0, 4).map(p => ({ slug: p.slug, title: p.title, emoji: p.emoji, description: p.description, tags: p.tags, minutes: p.minutes, published_at: new Date(p.published_at).toISOString() })); } catch (e) { console.error("home posts", e); }
  const site = (process.env.APP_URL || "https://santassecret.space").replace(/\/$/, "");
  const ld = [
    { "@context": "https://schema.org", "@type": "WebSite", name: "Santa’s Secret Space", alternateName: "Santas Secret Space", url: `${site}/`, inLanguage: LANG_IDS },
    { "@context": "https://schema.org", "@type": "Organization", name: "Santa’s Secret Space", url: `${site}/`, logo: `${site}/icon/512` },
    { "@context": "https://schema.org", "@type": "WebApplication", name: "Santa’s Secret Space", url: `${site}/`, applicationCategory: "LifestyleApplication",
      operatingSystem: "Any (web browser, installs as an app)", browserRequirements: "Requires JavaScript",
      description: "Free Secret Santa generator: invite with one link, a fair secret draw with exclusions, wishlists, anonymous chat, AI gift ideas, family groups, birthdays and daily family games.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: ["Secret draw with exclusions", "No repeats from last year", "Wishlists from shop links", "Anonymous Secret Santa chat", "AI gift ideas in your currency", "Family groups and birthdays", "Advent calendar games", "Installs from the browser"] },
    { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: lang, mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: t(q, lang), acceptedAnswer: { "@type": "Answer", text: t(a, lang) } })) }
  ];
  // 11 Dec 2026: the landing page's seasonal look, chosen in the visitor's browser before the page draws.
  const fonts = Object.fromEntries(SKINS.map(s => [s.id, [s.font || "", s.theme]]));
  const look = await landingLook();
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: landingScript(fonts, look) }} />
      <LandingLook />
      {/* 14 Dec 2026: the rebuilt landing page (one winter night) is the English home page; /no keeps the earlier page until its words are translated. */}
      {lang === "en" ? <Home2 posts={posts.slice(0, 3)} lists={[...LISTS].sort((a, b) => b.published.localeCompare(a.published)).map(l => ({ slug: l.slug, short: l.short, poster: l.poster, published: l.published }))} /> : <HomeClient posts={posts} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </>
  );
}
