import { LISTS } from "./lists";
import { Top, Foot } from "./Frame";
import "./gifts.css";
import "./grid.css";

const site = () => (process.env.APP_URL || "https://santassecret.space").replace(/\/$/, "");

export const metadata = {
  title: "Santa's gift lists: unusual Secret Santa gifts by budget",
  description: "Secret Santa gift lists from our Instagram reels: unusual gifts under ₹300, ₹500 and ₹1,000, with real prices, links and the video for every list.",
  alternates: { canonical: "/gifts" },
  openGraph: { title: "Santa's gift lists", description: "Unusual Secret Santa gifts by budget, with real prices, links and the reel.", url: "/gifts", type: "website" }
};

export default function Gifts() {
  const lists = [...LISTS].sort((a, b) => b.published.localeCompare(a.published));
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Santa's gift lists",
    url: `${site()}/gifts`,
    hasPart: lists.map(l => ({ "@type": "Article", headline: l.title, url: `${site()}/gifts/${l.slug}` }))
  };
  return (
    <main className="g-page">
      <div className="g-wrap">
        <Top />
        <span className="g-kicker">🎄 Santa's gift lists</span>
        <h1 className="g-h1">Secret Santa gifts <em>nobody else</em> will bring</h1>
        <div className="g-intro">
          <p>Every list here started as one of our Instagram reels: five unusual gifts, real prices, and a link for each one. Pick a budget and go.</p>
        </div>
        {/* 16 Dec 2026: a picture grid of every reel, newest first (Judah: one page with every list, in a nice thumbnail). */}
        <ul className="g-grid">
          {lists.map((l, i) => (
            <li key={l.slug}>
              <a href={`/gifts/${l.slug}`} data-track={`gifts-list:${l.slug}`}>
                <span className="g-thumb">
                  <img src={l.poster} alt="" loading={i < 3 ? "eager" : "lazy"} width="270" height="480" />
                  <span className="g-play" aria-hidden="true">▶</span>
                  {i === 0 && <span className="g-new">Newest</span>}
                </span>
                <span className="g-card-in">
                  <h2>{l.short}</h2>
                  <p>{l.items.map(it => it.name).slice(0, 3).join(", ")} and more</p>
                  <span className="g-date">{new Date(l.published).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <section className="g-cta">
          <h3>Running the Secret Santa too?</h3>
          <p>Draw names in two minutes. Nobody can peek, not even the organiser. It costs nothing.</p>
          <a href="/organizer/santas?new=1" data-track="gifts-start-index">Run your Secret Santa at no cost</a>
        </section>
        <p className="g-follow">New list every day on Instagram: <a href="https://www.instagram.com/santassecretspace/" target="_blank" rel="noopener">@santassecretspace</a></p>
        <Foot />
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </main>
  );
}
