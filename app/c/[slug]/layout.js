import { contestMeta } from "@/lib/meta";
import TitleHome from "../../components/TitleHome";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }) {
  const p = await params;
  return contestMeta(p.slug);
}
export default async function Layout({ children, params }) {
  const p = await params;
  return <>{children}<TitleHome base={p.slug} /></>;
}
