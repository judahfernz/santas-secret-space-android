import { notFound } from "next/navigation";
import GameView from "../GameView";
import { GAME_PAGES, gamePage } from "@/lib/gamepages";

export const dynamicParams = false;
export function generateStaticParams() { return GAME_PAGES.map(g => ({ slug: g.slug })); }
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const g = gamePage(slug);
  if (!g) return {};
  const title = `${g.name}${g.alt ? ` (${g.alt})` : ""}: how to play with your family`;
  return { title, description: g.line, alternates: { canonical: `/games/${g.slug}` }, openGraph: { title, description: g.line, url: `/games/${g.slug}`, type: "article" } };
}
export default async function Page({ params }) {
  const { slug } = await params;
  const g = gamePage(slug);
  if (!g) notFound();
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: g.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} /><GameView slug={slug} /></>;
}
