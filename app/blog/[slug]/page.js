import { notFound } from "next/navigation";
import { listPosts, postBySlug, renderPost, faqFrom } from "@/lib/blog";
import Scene from "../../components/Scene";
import Logo from "../../components/Logo";
import { BlogTop, Footer } from "../Chrome";
import "../blog.css";

export const revalidate = 600;
const site = () => process.env.APP_URL || "https://santassecret.space";
const day = (d, nb) => new Date(d).toLocaleDateString(nb ? "nb-NO" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = await postBySlug(slug).catch(() => null);
  if (!p) return { title: "Guide not found", robots: { index: false } };
  // Norwegian guides live under /no/blog.
  const nb = p.lang === "nb";
  const url = `${nb ? "/no" : ""}/blog/${p.slug}`;
  return {
    title: p.title, description: p.description, keywords: [p.keyword, ...(p.tags || [])],
    alternates: { canonical: url },
    openGraph: { ...(nb ? { locale: "nb_NO" } : {}), title: p.title, description: p.description, url, type: "article", publishedTime: new Date(p.published_at).toISOString(), authors: [p.author], tags: p.tags },
    twitter: { card: "summary", title: p.title, description: p.description }
  };
}

export default async function Post({ params }) {
  const { slug } = await params;
  const p = await postBySlug(slug).catch(() => null);
  if (!p) notFound();
  const { html, toc } = renderPost(p.body);
  const faqs = faqFrom(p.body);
  const nb = p.lang === "nb", base = nb ? "/no/blog" : "/blog";
  const more = (await listPosts({ lang: nb ? "nb" : "en" }).catch(() => [])).filter(x => x.slug !== p.slug).slice(0, 3);
  const url = `${site()}${base}/${p.slug}`;
  const ld = [
    { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.description, mainEntityOfPage: url, url,
      datePublished: new Date(p.published_at).toISOString(), dateModified: new Date(p.published_at).toISOString(), keywords: [p.keyword, ...(p.tags || [])].join(", "),
      author: { "@type": "Organization", name: p.author, url: site() }, publisher: { "@type": "Organization", name: "Santa’s Secret Space", url: site(), logo: { "@type": "ImageObject", url: `${site()}/icon/512` } },
      image: `${site()}/icon/512`, inLanguage: nb ? "nb" : "en" },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: site() },
      { "@type": "ListItem", position: 2, name: nb ? "Guider" : "Guides", item: `${site()}${base}` },
      { "@type": "ListItem", position: 3, name: p.title, item: url }] }
  ];
  if (faqs.length) ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  return (
    <>
      <BlogTop />
      <Scene compact slim>
        <nav className="b-crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href={base}>Guides</a></nav>
        <h1>{p.title}</h1>
        <p className="b-meta light">{day(p.published_at, nb)} · {p.minutes} min read</p>
      </Scene>
      <main className="page blog post">
        <article className="b-article">
          {toc.length > 2 && <details className="b-toc" open><summary>In this guide</summary><ol>{toc.map(t => <li key={t.id}><a href={`#${t.id}`}>{t.text.replace(/\*\*/g, "")}</a></li>)}</ol></details>}
          <div className="b-body" dangerouslySetInnerHTML={{ __html: html }} />
          {(p.tags || []).length > 0 && <ul className="chips b-tags">{p.tags.map(t => <li key={t}>{t}</li>)}</ul>}
        </article>
        <aside className="b-cta">
          <span className="b-cta-mark" aria-hidden="true"><Logo size={34} withName={false} /></span>
          <div><b>Run your Secret Santa here, free</b><p>One invite link, a fair secret draw, wishlists and anonymous chat. Even the organizer can’t peek.</p></div>
          <a className="btn red" href="/organizer/santas?new=1" data-track="blog-post-start">Start a Secret Santa</a>
        </aside>
        {more.length > 0 && <section className="b-related"><h2>More guides</h2><ul className="b-grid">{more.map(x => <li key={x.slug}><a href={`${base}/${x.slug}`}>
          <span className="b-emoji sm" aria-hidden="true">{x.emoji}</span><h3>{x.title}</h3><p>{x.description}</p></a></li>)}</ul></section>}
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </>
  );
}
