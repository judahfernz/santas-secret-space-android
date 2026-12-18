import { listPosts } from "@/lib/blog";
import Scene from "../components/Scene";
import { BlogTop, Footer } from "./Chrome";
import PostCover from "../components/PostCover";
import { LISTS } from "../gifts/lists";
import "./blog.css";
import "./cards.css";

export const revalidate = 600;
const META = {
  title: "Secret Santa guides, rules and gift ideas",
  description: "Practical guides for running a Secret Santa or family gift exchange: rules, budgets, gift ideas, office and family tips. New posts every day.",
  alternates: { canonical: "/blog", languages: { en: "/blog", nb: "/no/blog" } },
  openGraph: { title: "Secret Santa guides, rules and gift ideas", description: "Practical guides for running a Secret Santa, with new posts every day.", url: "/blog", type: "website" }
};
// /no/blog lists the Norwegian guides (see next.config.mjs).
const META_NB = {
  title: "Guider og gaveideer til hemmelig nisse",
  description: "Praktiske guider til hemmelig nisse og gaveutveksling i familien: regler, budsjett, gaveideer og tips til jobb og familie. Nye guider hver dag.",
  alternates: { canonical: "/no/blog", languages: { en: "/blog", nb: "/no/blog" } },
  openGraph: { title: "Guider og gaveideer til hemmelig nisse", description: "Praktiske guider til hemmelig nisse, med nye guider hver dag.", url: "/no/blog", type: "website", locale: "nb_NO" }
};
export async function generateMetadata({ searchParams }) {
  const q = await searchParams;
  return q && q.lang === "nb" ? META_NB : META;
}

const day = (d, nb) => new Date(d).toLocaleDateString(nb ? "nb-NO" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function Blog({ searchParams }) {
  const q = await searchParams;
  const nb = q && q.lang === "nb", base = nb ? "/no/blog" : "/blog";
  let posts = [];
  try { posts = await listPosts({ lang: nb ? "nb" : "en" }); } catch (e) { console.error("blog", e); }
  const [lead, ...rest] = posts;
  const site = process.env.APP_URL || "https://santassecret.space";
  const ld = { "@context": "https://schema.org", "@type": "Blog", name: "Santa’s Secret Space guides", url: `${site}${base}`, inLanguage: nb ? "nb" : "en",
    blogPost: posts.slice(0, 20).map(p => ({ "@type": "BlogPosting", headline: p.title, url: `${site}${base}/${p.slug}`, datePublished: new Date(p.published_at).toISOString() })) };
  return (
    <>
      <BlogTop />
      <Scene compact>
        <h1>Secret Santa guides and gift ideas</h1>
        <p className="lede">Rules, budgets, gift ideas and plans for families, friends and offices. A new guide every day.</p>
      </Scene>
      <main className="page wide blog">
        {!posts.length && <p className="muted center">The elves are still writing. Check back soon.</p>}
        {/* 16 Dec 2026: every card has a picture, like a normal blog. Gift lists from the Instagram reels sit on top. */}
        {!nb && <section className="b-reels" aria-labelledby="b-reels-h">
          <div className="b-sec-head"><h2 id="b-reels-h">From our reels: Santa's gift lists</h2><a href="/gifts" data-track="blog-index-all-lists">All gift lists</a></div>
          <ul className="b-reel-row">{[...LISTS].sort((a, b) => b.published.localeCompare(a.published)).map(l => <li key={l.slug}><a href={`/gifts/${l.slug}`} data-track={`blog-index-list:${l.slug}`}>
            <span className="b-poster"><img src={l.poster} alt="" loading="lazy" width="270" height="480" /><span className="b-play" aria-hidden="true">▶</span></span>
            <h3>{l.short}</h3><p className="b-meta">{day(l.published)} · 5 picks with prices</p>
          </a></li>)}</ul>
        </section>}
        {lead && <a className="b-lead" href={`${base}/${lead.slug}`}>
          <PostCover slug={lead.slug} emoji={lead.emoji} tags={lead.tags} big />
          <div><p className="b-meta">{day(lead.published_at, nb)} · {lead.minutes} min read</p><h2>{lead.title}</h2><p>{lead.description}</p><span className="b-more">{nb ? "Les guiden" : "Read the guide"}</span></div>
        </a>}
        {rest.length > 0 && <ul className="b-grid">{rest.map(p => <li key={p.slug}><a href={`${base}/${p.slug}`}>
          <PostCover slug={p.slug} emoji={p.emoji} tags={p.tags} />
          <div className="b-card-in"><h3>{p.title}</h3><p className="b-desc">{p.description}</p><p className="b-meta">{day(p.published_at, nb)} · {p.minutes} min read</p></div>
        </a></li>)}</ul>}
        <section className="cta-band">
          <h2>Run yours in two minutes</h2>
          <p>Share one link, draw names in secret, and let everyone keep a wishlist.</p>
          <a className="btn gold" href="/organizer/santas?new=1" data-track="blog-index-start">Start a Secret Santa</a>
        </section>
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </>
  );
}
