import { NextResponse } from "next/server";
import { translateMissing, progress } from "@/lib/i18n/auto";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Every few minutes on Vercel: Claude translates whatever site wording is still missing in each language.
// Once every language is complete it does nothing. Only one run at a time, and it only ever translates the site's own
// fixed wording, so calling it by hand is harmless (that is how it is started right after a release).
export async function GET() {
  try {
    const out = await translateMissing();
    return NextResponse.json({ out, progress: await progress() });
  } catch (e) {
    console.error("i18n cron", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
