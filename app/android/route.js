import { sql } from "@/lib/db";
import { getSessionEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

// santassecret.space/android: the Android app (APK). Built and signed on GitHub (judahfernz/santas-secret-space-android)
// and published as its latest release; this link always points there. Every download is logged in install_events
// (event "apk-download"), the table the "Get the app" pop-up already uses. Nothing existing changes.
const APK = "https://github.com/judahfernz/santas-secret-space-android/releases/latest/download/santas-secret-space.apk";

export async function GET(request) {
  try {
    await sql`CREATE TABLE IF NOT EXISTS install_events (id bigserial PRIMARY KEY, user_id uuid, event text NOT NULL, platform text NOT NULL DEFAULT '', path text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now())`;
    let uid = null;
    try { const email = await getSessionEmail(request); if (email) uid = ((await sql`SELECT id FROM users WHERE email = ${email} LIMIT 1`)[0] || {}).id || null; } catch {}
    const ua = request.headers.get("user-agent") || "";
    const platform = /android/i.test(ua) ? "android" : /iphone|ipad|ipod/i.test(ua) ? "ios" : "desktop";
    const from = new URL(request.url).searchParams.get("from") || "";
    await sql`INSERT INTO install_events (user_id, event, platform, path) VALUES (${uid}, 'apk-download', ${platform}, ${from.slice(0, 200)})`;
  } catch {}
  return Response.redirect(APK, 302);
}
