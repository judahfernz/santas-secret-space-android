import { gameMeta } from "@/lib/meta";

export const dynamic = "force-dynamic";
// The card a chat app shows when a game link is pasted: the game's own name, picture and where it's up to.
export async function generateMetadata({ params }) {
  const p = await params;
  return gameMeta(p.slug, p.id);
}
export default function Layout({ children }) { return children; }
