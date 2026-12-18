import { groupMeta } from "@/lib/meta";
import TitleHome from "../../components/TitleHome";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }) {
  const p = await params;
  return groupMeta(p.slug);
}
// The group's name is already public in link previews, so the signed-out page can show it as its title.
export default async function Layout({ children, params }) {
  const p = await params;
  const m = await groupMeta(p.slug).catch(() => null);
  const t = m && m.openGraph && m.openGraph.title;
  const name = t && /^👪 /.test(t) ? t.replace(/^👪 /, "") : "";
  return <>{name && <span id="g-public" data-name={name} hidden />}{children}<TitleHome base={p.slug} /></>;
}
