// 31 Dec 2026 (Judah): the Virar Fast scorer, for families playing with real cards. Public (no sign-in) so guides and
// search can link to it. Scores stay on the phone (localStorage); nothing is sent anywhere. Built from the 30 Dec scorer.
import fs from "fs";
import path from "path";
export const dynamic = "force-static";
const html = fs.readFileSync(path.join(process.cwd(), "app/virar-fast/scorer/page.html"), "utf8");
export function GET() {
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=600" } });
}
