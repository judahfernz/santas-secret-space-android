import { notFound } from "next/navigation";
import { LISTS, listBySlug } from "../lists";
import { Top, Foot } from "../Frame";
import "../gifts.css";

const site = () => (process.env.APP_URL || "https://santassecret.space").replace(/\/$/, "");

export function generateStaticParams() {
  return LISTS.map(l => ({ slug: l.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const l = listBySlug(slug);
  if (!l) return { title: "List not found", robots: { index: false } };
  const url = `/gifts/${l.slug}`;
  return {
    title: l.title,
    description: l.description,
    keywords: [l.keyword, "secret santa gifts", "secret santa ideas", "gift ideas india"],
    alternates: { canonical: url },
    openGraph: { title: l.title, description: l.description, url, type: "article", publishedTime: l.published, images: [{ url: l.poster, width: 1080, height: 1920 }] },
    twitter: { card: "summary_large_image", title: l.title, description: l.description, images: [l.poster] }
  };
}

export default async function GiftList({ params }) {
  const { slug } = await params;
  const l = listBySlug(slug);
  if (!l) notFound();
  const url = `${site()}/gifts/${l.slug}`;
  const ld = [
    {
      "@context": "https://schema.org", "@type": "Article", headline: l.title, description: l.description,
      datePublished: l.published, dateModified: l.published, image: [l.poster], mainEntityOfPage: url,
      author: { "@type": "Organization", name: "Santa's Secret Space" },
      publisher: { "@type": "Organization", name: "Santa's Secret Space", url: site() }
    },
    {
      "@context": "https://schema.org", "@type": "VideoObject", name: l.title, description: l.description,
      thumbnailUrl: [l.poster], uploadDate: l.published, contentUrl: l.video, duration: l.duration, embedUrl: url
    },
    {
      "@context": "https://schema.org", "@type": "ItemList", name: l.title,
      itemListElement: l.items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: `${it.name} (${it.price})`, url: it.url }))
    },
    {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: l.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } }))
    },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${site()}/` },
        { "@type": "ListItem", position: 2, name: "Gift lists", item: `${site()}/gifts` },
        { "@type": "ListItem", position: 3, name: l.short, item: url }
      ]
    }
  ];
  const isReel = l.instagram.includes("/reel/");
  const others = LISTS.filter(o => o.slug !== l.slug);
  return (
    <main className="g-page">
      <div className="g-wrap">
        <Top />
        <div className="g-crumbs"><a href="/gifts">Santa's gift lists</a> › #{l.n}</div>
        <span className="g-kicker">{l.emoji} Santa's gift list #{l.n}</span>
        <h1 className="g-h1">{l.title}</h1>
        <div className="g-meta">Flipkart prices checked {l.checked} · 3 min read</div>

        <div className="g-intro">{l.intro.map((p, i) => <p key={i}>{p}</p>)}</div>

        <figure className="g-reel">
          <video controls playsInline preload="none" poster={l.poster} data-track={`reel-play:${l.slug}`}>
            <source src={l.video} type="video/mp4" />
          </video>
          <figcaption className="g-reel-cap">
            🎬 Santa explains all five in {l.duration.replace(/\D/g, "")} seconds. {isReel ? <a href={l.instagram} target="_blank" rel="noopener" data-track={`reel-ig:${l.slug}`}>Watch it on Instagram</a> : <a href={l.instagram} target="_blank" rel="noopener" data-track={`reel-ig:${l.slug}`}>Follow @santassecretspace</a>}
          </figcaption>
        </figure>

        <p className="g-note">Flipkart prices on {l.checked}. Prices change, so check before you buy.</p>

        <h2 className="g-h2">The five picks</h2>
        <div className="g-grid">
          {l.items.map((it, i) => (
            <article className="g-card" key={it.name} id={`gift-${i + 1}`}>
              <div className="g-card-img">{it.image ? <img src={it.image} alt={`Illustration of ${it.name}`} loading="lazy" /> : <span aria-hidden="true">{it.icon}</span>}</div>
              <div className="g-num">{i + 1}</div>
              <div className="g-card-body">
                <h3 className="g-card-title">{it.name}</h3>
                <span className="g-price">{it.price}</span>
                <p className="g-who">🎯 Perfect for: {it.who}</p>
                <p className="g-text">{it.text}</p>
                <a className="g-btn" href={it.url} target="_blank" rel="nofollow sponsored noopener" data-track={`gift-click:${l.slug}:${i + 1}`}>See it on Flipkart →</a>
              </div>
            </article>
          ))}
        </div>

        <h2 className="g-h2">{l.tableTitle}</h2>
        <table className="g-table">
          <thead><tr>{l.tableHead.map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{l.table.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table>

        <div className="g-verdict">
          <div className="g-santa" aria-hidden="true">🎅</div>
          <div><b>Santa's verdict</b><p>{l.verdict}</p></div>
        </div>

        <h2 className="g-h2">Questions people ask</h2>
        <div className="g-faq">
          {l.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>

        <section className="g-cta">
          <h3>Running the Secret Santa too?</h3>
          <p>Draw names in two minutes. Nobody can peek, not even the organiser, and everyone gets a wishlist. It costs nothing.</p>
          <a href="/organizer/santas?new=1" data-track={`gifts-start:${l.slug}`}>Run your Secret Santa at no cost</a>
        </section>

        {others.length > 0 && (
          <>
            <h2 className="g-h2">More gift lists</h2>
            <div className="g-list">
              {others.map(o => (
                <a key={o.slug} href={`/gifts/${o.slug}`} data-track={`gifts-more:${o.slug}`}>
                  <img src={o.poster} alt="" loading="lazy" />
                  <div><h2>{o.emoji} {o.title}</h2><p>{o.description}</p></div>
                </a>
              ))}
            </div>
          </>
        )}

        <p className="g-follow" style={{ marginTop: 24 }}>Want a new list every day? Follow <a href="https://www.instagram.com/santassecretspace/" target="_blank" rel="noopener">@santassecretspace</a> on Instagram.</p>
        <Foot />
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </main>
  );
}
