import { joinMeta } from "@/lib/meta";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }) {
  const p = await params;
  return joinMeta(p.token);
}
export default function Layout({ children }) { return children; }
