// The public website in the v1 (red and gold) design, 17 Dec 2026. next.config.mjs sends the public pages here
// (home, How it works, games, gift lists, guides, feature pages, and the /no versions). The app's own pages are untouched.
import * as R from "@/lib/site/render";
import { html } from "@/lib/site/shell";
import { loadV1 } from "@/lib/site/data";

export const dynamic = "force-dynamic";

async function build(parts) {
  let lang = "en";
  if (parts[0] === "no") { lang = "nb"; parts = parts.slice(1); }
  const [a, b, c] = parts;
  if (!a) return R.home(lang);
  if (a === "how" && !b) return R.how(lang);
  if (a === "games") {
    if (!b) return R.games(lang);
    if (b === "family" && !c) return R.family(lang);
    if (b === "party" && !c) return R.party(lang);
    if (b === "kids" && !c) return R.kids(lang);
    if (b === "party-games" && c) return R.partyGame(c, lang);
    if (!c) return R.game(b, lang);
    return null;
  }
  if (a === "features" && b && !c) return R.feature(b, lang);
  if (a === "gifts" && lang === "en") return b ? (c ? null : R.giftList(b)) : R.gifts();
  if (a === "blog") return b ? (c ? null : R.post(b, lang)) : R.blog(lang);
  return null;
}

// 17 Dec 2026 fixes on every page:
// - Sign in comes back to your groups (it used to land on the home page and looked like a refresh).
// - Signed-in visitors see "My groups" where "Sign in" was, in the bar and the phone menu.
// - Styles and scripts are asked for under a new version, so browsers pick up the latest ones.
const ACCOUNT = `<script>fetch('/api/session',{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(d){if(!d||!d.signedIn)return;var nb=document.documentElement.lang==='nb';document.querySelectorAll('[data-me]').forEach(function(a){a.href='/go';a.textContent=nb?'Åpne familien min':'Open my family space';a.removeAttribute('data-me');a.setAttribute('data-track','open-family')});if(matchMedia('(display-mode: standalone)').matches&&location.pathname==='/'){location.replace('/go');return}document.querySelectorAll('a[href^="/signin"]').forEach(function(a){a.href='/groups';a.textContent=nb?'Mine grupper':'My groups';a.setAttribute('data-track','my-groups')})}).catch(function(){})</script>`;
// 18 Dec 2026: the version can be bumped from the site-art branch (pages.json ASSET_V) without a new deploy.
const assetV = d => /^[0-9a-z]{4,20}$/.test(d?.ASSET_V || "") ? d.ASSET_V : "20261218a";
// The link preview picture for pages that have none of their own (pages.json OG_IMAGE): the gift box opening.
const ogImg = (body, d) => /^https:\/\/www\.santassecret\.space\/og\/site\/[a-z0-9-]+\.(jpg|png|gif)$/.test(d?.OG_IMAGE || "") ? body.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")https:\/\/[^"]*\/icon\/512"/g, `$1${d.OG_IMAGE}"`) : body;
const polish = (body, d) => ogImg(body, d).replace(/href="\/signin"/g, 'href="/signin?next=%2Fgroups"').replace(/\?v=20261217a"/g, `?v=${assetV(d)}"`).replace("</body>", ACCOUNT + "</body>");

export async function GET(req, { params }) {
  const { p = [] } = await params;
  try {
    const d = await loadV1();
    const body = await build(p.map(s => decodeURIComponent(s)));
    if (body) return html(polish(body, d));
  } catch (e) { console.error("site page failed", p.join("/"), e); }
  try { return html(R.notFound(), { status: 404, maxAge: 60 }); }
  catch { return new Response("Page not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } }); }
}
