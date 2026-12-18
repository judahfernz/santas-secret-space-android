import { seasonCss } from "@/lib/seasonart";

// The seasonal and festival looks' stylesheet (lib/seasonart.js), built once and cached.
export const dynamic = "force-static";
export function GET() {
  return new Response(seasonCss(), { headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800" } });
}
