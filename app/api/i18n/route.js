import { NextResponse } from "next/server";
import { AUTO_LANGS, dictionary } from "@/lib/i18n/auto";

export const dynamic = "force-dynamic";

// GET ?lang=es: the page dictionary for one of the Claude-translated languages ({ exact, tpl }), kept by the CDN for a few minutes.
// Anyone may read it: it is only the site's own wording.
export async function GET(request) {
  const lang = new URL(request.url).searchParams.get("lang");
  if (!AUTO_LANGS.includes(lang)) return NextResponse.json({ error: "Unknown language." }, { status: 404 });
  try {
    const d = await dictionary(lang);
    return NextResponse.json({ lang, n: Object.keys(d.exact).length + d.tpl.length, ...d }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=86400" } });
  } catch (e) {
    console.error("i18n", e);
    return NextResponse.json({ lang, n: 0, exact: {}, tpl: [] }, { headers: { "Cache-Control": "public, s-maxage=30" } });
  }
}
