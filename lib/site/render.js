// Builds every public page of the v1 website (17 Dec 2026). Static parts come from the v1 export (lib/site/v1pages.js);
// gift lists come from app/gifts/lists.js and guides from the blog database, so new reels and daily guides appear by themselves.
import { v1 } from "./data";
import { page, phead, esc, SITE, HILL } from "./shell";
import { HOW, HOW_FAQ, PARTY, KIDS_INTRO, FEATURES } from "./content";
import { LISTS, listBySlug } from "@/app/gifts/lists";
import { PHOTOS } from "@/app/gifts/photos";
import { GAME_PAGES } from "@/lib/gamepages";
import { KID_GAMES, BANDS } from "@/lib/kidgames";
import { listPosts, postBySlug, renderPost, faqFrom } from "@/lib/blog";
import { FAQ } from "@/lib/faq";

const newest = () => [...LISTS].sort((a, b) => b.published.localeCompare(a.published));
const day = (d, nb, long) => new Date(d).toLocaleDateString(nb ? "nb-NO" : "en-GB", { day: "numeric", month: long ? "long" : "short", ...(long ? { year: "numeric" } : {}), timeZone: "UTC" });
const crumbLd = items => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE() + path })) });
const faqLd = qa => qa.length ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) } : null;
const faqHtml = qa => `<div class="faq">${qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
const cta = (h, p, href = "/organizer/santas?new=1", label = "Start a Secret Santa") => `<section class="cta small"><div class="cta-t"><h2>${h}</h2><p class="lede">${p}</p><a class="btn gold big" href="${href}" data-track="cta:${esc(label)}">${label}</a></div></section>`;
// The site never uses the word "free" (Judah's rule); the v1 export did in a few places.
const noFree = s => s.replace(/Start yours free/g, "Start yours").replace(/Free, and no app store needed\./g, "No app store needed.").replace(/\bfree Secret Santa generator\b/gi, "Secret Santa generator").replace(/Is it free\?/g, "Does it cost anything?").replace(/: free Secret Santa/g, ": Secret Santa").replace(/\bfree\b/gi, "at no cost").replace(/gratis nissetrekning/g, "nissetrekning").replace(/Gratis hemmelig nisse/g, "Hemmelig nisse");

/* ---------------- shared blocks ---------------- */
function reelCards(lists, cls = "") {
  return `<div class="reels ${cls}">${lists.map((l, i) => `<a class="reel-card" href="/gifts/${l.slug}" style="--i:${i}" data-track="reel:${l.slug}"><span class="rc-img"><img src="${esc(l.poster)}" alt="" loading="lazy" width="270" height="480"><i aria-hidden="true">▶</i></span><b>${esc(l.short)}</b></a>`).join("")}</div>`;
}
const tagOf = p => { const t = Array.isArray(p.tags) ? p.tags[0] : String(p.tags || "").split(",")[0]; const s = String(t || "").trim().replace(/[-_]/g, " "); return s ? s[0].toUpperCase() + s.slice(1) : "Guide"; };
function stamps(posts, base = "/blog", cls = "") {
  return `<div class="stamps ${cls}">${posts.map(p => `<a class="stamp" href="${base}/${p.slug}" data-track="guide:${esc(p.slug)}"><span class="st-art"><span>${esc(p.emoji || "🎄")}</span><em>${esc(tagOf(p))}</em></span><h3>${esc(p.title)}</h3><p>${esc(p.description || "")}</p><small>${p.minutes || 4} min read</small></a>`).join("")}</div>`;
}
const ghCard = (g, img) => `<a class="gh" href="/games/${g.slug}" style="--c:${g.color}" data-track="game:${g.slug}"><img src="${img || `/art/v1/games/game-${g.slug}.webp`}" alt="" width="900" height="820" loading="lazy"><span class="gh-sign"><b>${esc(g.name)}</b><small>${esc(g.alt || (g.kind === "daily" ? "Daily game" : ""))}</small></span></a>`;
const iconCard = (href, icon, name, small, color = "#C0283C") => `<a class="ic-card" href="${href}" style="--c:${color}"><span class="ic-art" aria-hidden="true">${icon}</span><b>${esc(name)}</b><small>${esc(small)}</small></a>`;

/* ---------------- home ---------------- */
export async function home(lang = "en") {
  const nb = lang === "nb", P = v1().PAGES[nb ? "no" : ""];
  let main = noFree(P.main);
  const posts = (await listPosts({ lang: nb ? "nb" : "en" }).catch(() => [])).slice(0, 3);
  const base = nb ? "/no/blog" : "/blog";
  // Live gift lists (every reel) and the three newest guides, in the v1 sections' own markup.
  main = main.replace(/<section class="gifts-sec">[\s\S]*?<\/section>/, `<section class="gifts-sec"><div class="wrap"><div class="sec-head"><div><h2>${nb ? "Gaveideer fra filmene våre" : "Gift ideas from our reels"}</h2><p class="lede">${nb ? "Fem uvanlige gaver i hver liste, med ekte priser og lenke til hver." : "Five unusual picks in every list, with real prices and a link for each."}</p></div><a class="btn red" href="/gifts" data-track="home:all-lists">${nb ? "Se alle gavelistene" : "See every gift list"}</a></div></div>${reelCards(newest())}</section>`);
  main = main.replace(/<section class="blog-sec">[\s\S]*?<\/section>/, !posts.length ? "" : `<section class="blog-sec"><div class="wrap"><div class="sec-head"><h2>${nb ? "Ferskt fra bloggen" : "Fresh from the blog"}</h2><a class="btn" href="${base}" data-track="home:blog">${nb ? "Les alle guidene" : "Read all the guides"}</a></div>${stamps(posts, base)}</div></section>`);
  // 21 Dec 2026 (Judah): returning people need a clear way back in. A second big button under Start; signed-in
  // visitors see it as "Open my family space" (the ACCOUNT script in app/s swaps it).
  main = main.replace(/<div class="h-cta">[\s\S]*?<\/div>/, `<div class="h-cta"><a class="btn gold big" href="#globe">${nb ? "Start Secret Santa" : "Start your Secret Santa"}</a><a class="btn big h-back" href="/signin?next=%2Fgo" data-me>${nb ? "Logg inn i familien din" : "Sign in to your family"}</a><a class="ul" href="#find">${nb ? "Fått en invitasjon? Finn Secret Santa-en din" : "Got an invite? Find your Secret Santa"}</a></div>`);
  // Every window opens its own page (Judah, 17 Dec: "every click should open a new page with more information").
  main = main.replace('href="/games/daily-trivia" style="--i:0"', 'href="/games/family" style="--i:0"').replace('href="/games/housie" style="--i:1"', 'href="/games/party" style="--i:1"')
    .replace('href="/groups" style="--i:3"', 'href="/features/family-groups" style="--i:3"').replace('href="#globe" style="--i:4"', 'href="/features/wishlists" style="--i:4"');
  main = main.replace(/(<section class="steps-sec"[\s\S]*?)(<\/div><\/section>)/, `$1<p class="center more-link"><a class="btn" href="/how" data-track="home:how">${nb ? "Slik fungerer det, steg for steg" : "How it works, step by step"}</a></p>$2`);
  return page({ lang, path: nb ? "/no" : "/", title: noFree(P.title), desc: noFree(P.desc), cls: P.cls, main, scripts: P.scripts, ld: P.ld.map(s => { try { return JSON.parse(noFree(s)); } catch { return null; } }), theme: P.theme || "#B80E1B" });
}

/* ---------------- How it works ---------------- */
export function how(lang = "en") {
  const P = v1().PAGES.how;
  // The 40-second film first (Judah: "the video right up at the top"), then every detail.
  const film = noFree(P.main).replace('<section class="phead how"><div class="wrap"><div><h1>How it works</h1><p class="lede">Forty seconds, start to finish.</p></div></div></section>',
    `<section class="phead how"><div class="wrap"><div><h1>How Secret Santa works</h1><p class="lede">Watch the 40-second film, then read every detail below.</p></div></div></section>`);
  const nav = `<nav class="how-nav" aria-label="On this page"><div class="wrap">${HOW.map(s => `<a href="#${s.id}">${s.icon} ${esc(s.h.replace(/^\d+\. /, ""))}</a>`).join("")}<a href="#questions">❓ Questions</a></div></nav>`;
  const steps = `<section class="paper how-detail"><div class="wrap narrow-ish">${HOW.map(s => `<article class="how-step" id="${s.id}"><span class="hs-icon" aria-hidden="true">${s.icon}</span><div><h2>${esc(s.h)}</h2>${s.p.map(t => `<p>${esc(t)}</p>`).join("")}<ul class="ticks">${s.list.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div></article>`).join("")}
    <div class="how-links"><a class="btn" href="/features/wishlists">More about wishlists</a><a class="btn" href="/features/family-groups">More about family groups</a><a class="btn" href="/games">See the games</a></div>
    <h2 id="questions" class="how-q">Questions people ask</h2>${faqHtml(HOW_FAQ)}</div></section>`;
  const main = film + nav + steps + cta("Ready when you are", "Two minutes to set up, one link to share.");
  return page({ lang, path: "/how", title: "How Secret Santa works, step by step · Santa’s Secret Space", desc: "How to run a Secret Santa online: invite with one link, keep wishlists, draw names fairly and secretly (not even the organizer can peek), chat anonymously and reveal at the end.", cls: P.cls, main, scripts: P.scripts, active: "/how",
    ld: [faqLd(HOW_FAQ), { "@context": "https://schema.org", "@type": "HowTo", name: "How to run a Secret Santa online", step: HOW.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.h.replace(/^\d+\. /, ""), text: s.p[0] })) }, crumbLd([["Home", "/"], ["How it works", "/how"]])] });
}

/* ---------------- games ---------------- */
const live = () => GAME_PAGES.filter(g => g.kind === "live"), daily = () => GAME_PAGES.filter(g => g.kind === "daily");
const CATS = [
  { href: "/games/family", icon: "🧩", name: "Family games", small: "A little puzzle every day", color: "#2E8A64" },
  { href: "/games/party", icon: "🥳", name: "Party games", small: "Live games for the whole room", color: "#C0283C" },
  { href: "/games/kids", icon: "🧸", name: "Games for little ones", small: "Daily habit games, under 7", color: "#E3B95A" }
];
export function games(lang = "en") {
  const P = v1().PAGES.games;
  const cats = `<section class="paper cats"><div class="wrap"><h2>Pick a kind of game</h2><div class="ic-grid">${CATS.map(c => iconCard(c.href, c.icon, c.name, c.small, c.color)).join("")}</div></div></section>`;
  const main = P.main.replace(/(<\/div><\/div>\s*<section class="paper">)/, "</div></div>" + cats + '<section class="paper">').replace("<h2>For parties and get-togethers</h2>", '<h2><a href="/games/party">For parties and get-togethers</a></h2>').replace("<h2>A little game every day</h2>", '<h2><a href="/games/family">A little game every day</a></h2>');
  return page({ lang, path: "/games", title: "Family and party games for Christmas · Santa’s Secret Space", desc: "Live party games for the whole room, a little puzzle every day, and habit games for little ones. All on everyone's own phone.", cls: P.cls, main, scripts: P.scripts, active: "/games", ld: [...P.ld.map(s => { try { return JSON.parse(s); } catch { return null; } }), crumbLd([["Home", "/"], ["Games", "/games"]])] });
}
function catPage({ path, h1, lede, prop, sections, faq = [], title, desc, lang }) {
  const main = phead({ h1, lede, prop, cls: "games-hero", crumb: '<nav class="b-crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/games">Games</a></nav>' }) +
    `<section class="paper">${sections}${faq.length ? `<div class="wrap"><h2>Questions</h2>${faqHtml(faq)}</div>` : ""}</section>` + cta("Play it with your family", "Start a group, invite everyone, and pick a game.", "/groups?new=1", "Start a group");
  return page({ lang, path, title, desc, cls: "p-games", main, active: "/games", ld: [faqLd(faq), crumbLd([["Home", "/"], ["Games", "/games"], [h1, path]])] });
}
export function family(lang) {
  const sec = `<div class="wrap"><h2>A little game every day</h2><p class="lede">The same puzzle for the whole family, opening each morning. One go each, one leaderboard, and a streak to keep.</p><div class="gh-grid">${daily().map(g => ghCard(g)).join("")}${ghCard(GAME_PAGES.find(g => g.slug === "daily-spin"))}</div>
    <ol class="path"><li><span aria-hidden="true">🗓️</span><p>Anyone in the group starts an advent calendar, a weekly puzzle or a one-off challenge.</p></li><li><span aria-hidden="true">🌅</span><p>A new door opens every morning, in everyone's own time zone.</p></li><li><span aria-hidden="true">⏱️</span><p>Answer fast for a speed bonus. Answers and scores show the next day, so nobody spoils it.</p></li><li><span aria-hidden="true">🏆</span><p>Day winners, streaks with freezes, badges and real prizes if you like.</p></li></ol></div>`;
  return catPage({ lang, path: "/games/family", h1: "Family games", lede: "A puzzle every day for the whole family: trivia, a festive word, mini Sudoku and more, with one family leaderboard.", prop: "/art/v1/scene/orn-puzzle.webp", sections: sec,
    faq: [["Does everyone get the same puzzle?", "Yes. Each day's puzzle is the same for the whole group, so you can compare scores at dinner."], ["What if someone misses a day?", "Streak freezes save a missed day now and then, and you earn them back by playing."], ["Is it all in English?", "Norwegian groups get Norwegian questions and words; the trivia is written for people anywhere in the world."]],
    title: "Family games: a puzzle every day · Santa’s Secret Space", desc: "Daily family games: trivia, a festive word, anagrams, mini Sudoku, make the number and odd one out, with one family leaderboard and streaks." });
}
export function party(lang) {
  const sec = `<div class="wrap"><h2>Live games for the whole room</h2><p class="lede">Everyone plays on their own phone at the same moment. Put it on the TV if you like: anyone can watch without joining.</p><div class="gh-grid">${live().map(g => ghCard(g)).join("")}</div></div>
    <div class="wrap"><h2>Inside Party games</h2><p class="lede">Ten quick, clean games for teens and grown-ups. Tap one to see how it plays.</p><div class="ic-grid">${PARTY.map(p => iconCard(`/games/party-games/${p.id}`, p.icon, p.name, `${p.min}+ players · ${p.tag}`, "#9A1F30")).join("")}</div></div>`;
  return catPage({ lang, path: "/games/party", h1: "Party games", lede: "Housie with the cage built in, Sketch & Guess, a pass-the-phone quiz, card tables and ten quick party games.", prop: "/art/v1/scene/orn-party.webp", sections: sec,
    faq: [["Do we need to be in the same room?", "No. Live games work across homes too; everyone sees the same thing at the same moment."], ["Can we put it on the TV?", "Yes. Open Watch on a laptop or TV and go full screen. It never shows anyone's own cards or tickets."], ["Is there real money?", "Never. Chips and tickets are for fun only and can't be bought."]],
    title: "Party games for families and friends · Santa’s Secret Space", desc: "Live party games on everyone's phone: Housie, Sketch & Guess, Genius 10, card tables, roulette and ten quick party games like Most Likely To and Who's the Elf?" });
}
export function kids(lang) {
  const sec = `<div class="wrap">${KIDS_INTRO.map(t => `<p class="lede">${esc(t)}</p>`).join("")}<div class="kid-grid">${KID_GAMES.map(g => `<article class="kid-card"><span class="kc-art" aria-hidden="true">${g.bg ? `<img src="${g.bg}" alt="" loading="lazy">` : ""}<i>${g.icon}</i></span><h3>${esc(g.name)}</h3><p><b>Habit:</b> ${esc(g.habit)}</p><p class="small">For ${g.bands.map(b => esc(BANDS[b].replace(/ \(.*\)/, ""))).join(" and ")}. Real-life mission: ${esc(g.mission)}</p></article>`).join("")}</div>
    <ol class="path"><li><span aria-hidden="true">🧒</span><p>A grown-up adds a helper with a first name and a picture friend. No photos, voices or emails.</p></li><li><span aria-hidden="true">⭐</span><p>One game a day earns 3 stars; doing the real-life mission earns 2 more.</p></li><li><span aria-hidden="true">🎁</span><p>A full Nice List card opens a present the grown-ups chose ahead of time.</p></li><li><span aria-hidden="true">🔒</span><p>Games fill the screen; only a grown-up can leave by holding the corner button.</p></li></ol></div>`;
  return catPage({ lang, path: "/games/kids", h1: "Games for little ones", lede: "Santa's Little Helpers: daily games that turn real habits into a game, with stars, stickers and a present at the end of every card.", prop: "/art/v1/village/stocking.webp", sections: sec,
    faq: [["What ages are they for?", "Little Elves games for under 3s, and Workshop Helpers games with levels for ages 3 to 6."], ["Do children need an account?", "No. They play on a grown-up's phone inside your family group."]],
    title: "Games for little ones: Santa's Little Helpers · Santa’s Secret Space", desc: "Daily habit games for young children: tidy the toy sack, brush Rudolph's teeth, feed the reindeer and more, with stars and a real-life mission." });
}
export function game(slug, lang = "en") {
  const P = v1().PAGES[`games/${slug}`]; if (!P) return null;
  let main = P.main;
  if (slug === "party-games") main = main.replace(/(<section class="hows">)/, `<section class="paper"><div class="wrap"><h2>The ten games</h2><div class="ic-grid">${PARTY.map(p => iconCard(`/games/party-games/${p.id}`, p.icon, p.name, `${p.min}+ players · ${p.tag}`, "#9A1F30")).join("")}</div></div></section>$1`);
  const g = GAME_PAGES.find(x => x.slug === slug);
  main = main.replace('<a class="back" href="/games">All games</a>', `<a class="back" href="${g && g.kind === "daily" ? "/games/family" : "/games/party"}">${g && g.kind === "daily" ? "Family games" : "Party games"}</a>`);
  return page({ lang, path: `/games/${slug}`, title: P.title, desc: P.desc, cls: P.cls, main, scripts: P.scripts, active: "/games", theme: P.theme,
    ld: [...P.ld.map(s => { try { return JSON.parse(s); } catch { return null; } }), crumbLd([["Home", "/"], ["Games", "/games"], [g ? g.name : slug, `/games/${slug}`]])] });
}
export function partyGame(id, lang = "en") {
  const p = PARTY.find(x => x.id === id); if (!p) return null;
  const others = PARTY.filter(x => x.id !== id);
  const main = `<div class="gp" style="--c:#9A1F30"><section class="gp-hero"><div class="wrap gp-grid"><div><a class="back" href="/games/party-games">Party games</a><p class="kind">One of the ten Party games</p><h1>${esc(p.name)}</h1><p class="alt">${esc(p.tag)}</p><p class="lede">${esc(p.lede)}</p><ul class="facts"><li><span aria-hidden="true">👥</span>${p.min}+ players</li><li><span aria-hidden="true">📱</span>Everyone on their own phone</li><li><span aria-hidden="true">✨</span>Clean and kind, for all ages</li></ul><a class="btn gold big" href="/groups?new=1">Play it with your family</a></div><span class="gp-emoji" aria-hidden="true">${p.icon}</span></div><svg class="hill gp-hill" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 64C180 10 330 8 520 46s330 58 520 14 290-40 400-8v68H0z"/></svg></section>
<section class="hows"><div class="wrap"><h2>How it plays</h2><ol class="path">${p.how.map((t, i) => `<li><span aria-hidden="true">${["1️⃣", "2️⃣", "3️⃣", "4️⃣"][i]}</span><p>${esc(t)}</p></li>`).join("")}</ol><div class="score-box"><b>Points</b><p>${esc(p.score)}</p></div>
<div class="faq"><details><summary>How do we start it?</summary><p>In your family group, open Games → Start a game → Party games and pick ${esc(p.name)}. Everyone else gets a notification to join.</p></details><details><summary>Is it safe for children?</summary><p>Yes. Every prompt is written for all ages, and anything players type is checked. The host can hide any answer.</p></details></div></div></section>
<section class="more-g"><div class="wrap"><h2>More party games</h2><div class="ic-grid">${others.map(o => iconCard(`/games/party-games/${o.id}`, o.icon, o.name, o.tag, "#9A1F30")).join("")}</div><p class="center"><a class="btn" href="/games/party">All party games</a></p></div></section></div>`;
  return page({ lang, path: `/games/party-games/${id}`, title: `${p.name}: how to play · Santa’s Secret Space`, desc: `${p.lede} ${p.score}`, cls: "p-game", main, active: "/games", theme: "#9A1F30",
    ld: [crumbLd([["Home", "/"], ["Games", "/games"], ["Party games", "/games/party-games"], [p.name, `/games/party-games/${id}`]])] });
}

/* ---------------- feature pages ---------------- */
export function feature(id, lang = "en") {
  const f = FEATURES[id]; if (!f) return null;
  const main = phead({ h1: esc(f.title), lede: esc(f.lede), prop: f.prop }) + `<section class="paper"><div class="wrap"><div class="feat-grid">${f.blocks.map(([h, p]) => `<article class="feat"><h3>${esc(h)}</h3><p>${esc(p)}</p></article>`).join("")}</div><p class="center"><a class="btn" href="/how">How Secret Santa works</a></p></div></section>` + cta("Try it with your family", "Start a Secret Santa in two minutes, or a group for the whole year.");
  return page({ lang, path: `/features/${id}`, title: `${f.title} · Santa’s Secret Space`, desc: f.lede, main, ld: [crumbLd([["Home", "/"], [f.title, `/features/${id}`]])] });
}

/* ---------------- gift lists ---------------- */
const imgFor = it => { let pid = ""; try { pid = new URL(it.url).searchParams.get("pid") || ""; } catch {} return PHOTOS[pid] || it.image || ""; };
export function gifts(lang = "en") {
  const L = newest();
  const main = phead({ h1: 'Secret Santa gifts <em>nobody else</em> will bring', lede: "Every list here started as one of our Instagram reels: five unusual gifts, real prices, and a link for each one. Pick a budget and go.", prop: "/art/v1/scene/p-gifts.webp", cls: "gifts-h", kicker: "🎄 Santa's gift lists" }) +
    `<div class="gifts-page paper"><div class="g-wrap"><ul class="g-grid">${L.map((l, i) => `<li><a href="/gifts/${l.slug}" data-track="gifts-list:${l.slug}"><span class="g-thumb"><img src="${esc(l.poster)}" alt="" loading="${i < 3 ? "eager" : "lazy"}" width="270" height="480"><span class="g-play" aria-hidden="true">▶</span>${i === 0 ? '<span class="g-new">Newest</span>' : ""}</span><span class="g-card-in"><h2>${esc(l.short)}</h2><p>${esc(l.items.map(it => it.name).slice(0, 3).join(", "))} and more</p><span class="g-date">${day(l.published)}</span></span></a></li>`).join("")}</ul>
<section class="g-cta"><h3>Running the Secret Santa too?</h3><p>Draw names in two minutes. Nobody can peek, not even the organiser. It costs nothing.</p><a href="/organizer/santas?new=1" data-track="gifts-start-index">Run your Secret Santa at no cost</a></section><p class="g-follow">New list every day on Instagram: <a href="https://www.instagram.com/santassecretspace/" target="_blank" rel="noopener">@santassecretspace</a></p></div></div>`;
  return page({ lang, path: "/gifts", main, title: "Santa's gift lists: unusual Secret Santa gifts by budget · Santa’s Secret Space", desc: "Secret Santa gift lists from our Instagram reels: unusual gifts under ₹300, ₹500 and ₹1,000, with real prices, links and the video for every list.", active: "/gifts",
    ld: [{ "@context": "https://schema.org", "@type": "CollectionPage", name: "Santa's gift lists", url: `${SITE()}/gifts`, hasPart: L.map(l => ({ "@type": "Article", headline: l.title, url: `${SITE()}/gifts/${l.slug}` })) }, crumbLd([["Home", "/"], ["Gift lists", "/gifts"]])] });
}
export function giftList(slug, lang = "en") {
  const l = listBySlug(slug); if (!l) return null;
  const url = `${SITE()}/gifts/${l.slug}`, others = newest().filter(o => o.slug !== l.slug);
  const main = `<section class="phead gifts-h"><div class="wrap"><div><div class="g-crumbs"><a href="/gifts">Santa's gift lists</a> › #${l.n}</div><span class="g-kicker">${l.emoji} Santa's gift list #${l.n}</span><h1 class="g-h1">${esc(l.title)}</h1><div class="g-meta">Flipkart prices checked ${esc(l.checked)} · 3 min read</div></div></div>${HILL}</section>
<div class="gifts-page paper"><div class="g-wrap"><div class="g-intro">${l.intro.map(p => `<p>${esc(p)}</p>`).join("")}</div>
<figure class="g-reel"><video controls playsinline preload="none" poster="${esc(l.poster)}"><source src="${esc(l.video)}" type="video/mp4"></video><figcaption class="g-reel-cap">🎬 Santa explains all five. <a href="${esc(l.instagram)}" target="_blank" rel="noopener">Watch it on Instagram</a></figcaption></figure>
<p class="g-note">Flipkart prices on ${esc(l.checked)}. Prices change, so check before you buy.</p><h2 class="g-h2">The five picks</h2><div class="g-grid">${l.items.map((it, i) => { const im = imgFor(it); return `<article class="g-card" id="gift-${i + 1}"><div class="g-card-img">${im ? `<img src="${esc(im)}" alt="${esc(it.name)}" loading="lazy">` : `<span class="g-icon" aria-hidden="true">${it.icon || "🎁"}</span>`}</div><div class="g-num">${i + 1}</div><div class="g-card-body"><h3 class="g-card-title">${esc(it.name)}</h3><span class="g-price">${esc(it.price)}</span><p class="g-who">🎯 Perfect for: ${esc(it.who)}</p><p class="g-text">${esc(it.text)}</p><a class="g-btn" href="${esc(it.url)}" target="_blank" rel="nofollow sponsored noopener" data-track="gift-click:${l.slug}:${i + 1}">See it on Flipkart →</a></div></article>`; }).join("")}</div>
<h2 class="g-h2">${esc(l.tableTitle)}</h2><table class="g-table"><thead><tr>${l.tableHead.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${l.table.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>
<div class="g-verdict"><div class="g-santa" aria-hidden="true">🎅</div><div><b>Santa's verdict</b><p>${esc(l.verdict)}</p></div></div>
<h2 class="g-h2">Questions people ask</h2><div class="g-faq">${l.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
<section class="g-cta"><h3>Running the Secret Santa too?</h3><p>Draw names in two minutes. Nobody can peek, not even the organiser, and everyone gets a wishlist. It costs nothing.</p><a href="/organizer/santas?new=1" data-track="gifts-start:${l.slug}">Run your Secret Santa at no cost</a></section>
<h2 class="g-h2">More gift lists</h2>${reelCards(others, "in")}
<p class="g-follow" style="margin-top:24px">Want a new list every day? Follow <a href="https://www.instagram.com/santassecretspace/" target="_blank" rel="noopener">@santassecretspace</a> on Instagram.</p></div></div>`;
  return page({ lang, path: `/gifts/${l.slug}`, main, title: `${l.title} · Santa’s Secret Space`, desc: l.description, active: "/gifts", image: l.poster, ld: [
    { "@context": "https://schema.org", "@type": "Article", headline: l.title, description: l.description, datePublished: l.published, dateModified: l.published, image: [l.poster], mainEntityOfPage: url, author: { "@type": "Organization", name: "Santa's Secret Space" }, publisher: { "@type": "Organization", name: "Santa's Secret Space", url: SITE() } },
    { "@context": "https://schema.org", "@type": "VideoObject", name: l.title, description: l.description, thumbnailUrl: [l.poster], uploadDate: l.published, contentUrl: l.video, duration: l.duration, embedUrl: url },
    { "@context": "https://schema.org", "@type": "ItemList", name: l.title, itemListElement: l.items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: `${it.name} (${it.price})`, url: it.url })) },
    faqLd(l.faq), crumbLd([["Home", "/"], ["Gift lists", "/gifts"], [l.short, `/gifts/${l.slug}`]])] });
}

/* ---------------- guides ---------------- */
export async function blog(lang = "en") {
  const nb = lang === "nb", base = nb ? "/no/blog" : "/blog";
  const posts = await listPosts({ lang: nb ? "nb" : "en" }).catch(() => []);
  const main = phead({ h1: nb ? "Guider og gaveideer til hemmelig nisse" : "Secret Santa guides and gift ideas", lede: nb ? "Regler, budsjett, gaveideer og planer for familie, venner og jobb. En ny guide hver dag." : "Rules, budgets, gift ideas and plans for families, friends and offices. A new guide every day.", prop: "/art/v1/scene/p-post.webp" }) +
    `<section class="paper"><div class="wrap">${nb ? "" : `<div class="sec-head"><h2>From our reels: Santa's gift lists</h2><a class="btn red" href="/gifts">All gift lists</a></div>${reelCards(newest(), "in")}`}${posts.length ? stamps(posts, base, "all") : `<p class="center">${nb ? "Nissene skriver fortsatt." : "The elves are still writing. Check back soon."}</p>`}</div></section>` + cta(nb ? "Kom i gang på to minutter" : "Run yours in two minutes", nb ? "Del én lenke, trekk navn i hemmelighet og la alle ha en ønskeliste." : "Share one link, draw names in secret, and let everyone keep a wishlist.", nb ? "/no/organizer/santas?new=1" : "/organizer/santas?new=1", nb ? "Start en nissetrekning" : "Start a Secret Santa");
  return page({ lang, path: base, main, title: nb ? "Guider og gaveideer til hemmelig nisse · Santa’s Secret Space" : "Secret Santa guides and gift ideas · Santa’s Secret Space", desc: nb ? "Praktiske guider til hemmelig nisse og gaveutveksling: regler, budsjett, gaveideer og tips." : "Practical guides for running a Secret Santa or family gift exchange: rules, budgets, gift ideas, office and family tips. New posts every day.", active: nb ? "/no/blog" : "/blog",
    ld: [{ "@context": "https://schema.org", "@type": "Blog", name: "Santa’s Secret Space guides", url: SITE() + base, inLanguage: nb ? "nb" : "en", blogPost: posts.slice(0, 20).map(p => ({ "@type": "BlogPosting", headline: p.title, url: `${SITE()}${base}/${p.slug}`, datePublished: new Date(p.published_at).toISOString() })) }] });
}
export async function post(slug, lang = "en") {
  const p = await postBySlug(slug).catch(() => null); if (!p) return null;
  const nb = p.lang === "nb", base = nb ? "/no/blog" : "/blog";
  const { html: body, toc } = renderPost(p.body); const faqs = faqFrom(p.body);
  const more = (await listPosts({ lang: nb ? "nb" : "en" }).catch(() => [])).filter(x => x.slug !== p.slug).slice(0, 3);
  const url = `${SITE()}${base}/${p.slug}`;
  const main = `<section class="phead post"><div class="wrap"><div><nav class="b-crumb" aria-label="Breadcrumb"><a href="${nb ? "/no" : "/"}">${nb ? "Hjem" : "Home"}</a> / <a href="${base}">${nb ? "Guider" : "Guides"}</a></nav><h1>${esc(p.title)}</h1><p class="b-meta light">${day(p.published_at, nb, true)} · ${p.minutes} min read</p></div></div>${HILL}</section>
<div class="post-body paper"><div class="wrap"><article class="b-article">${toc.length > 2 ? `<details class="b-toc" open><summary>${nb ? "I denne guiden" : "In this guide"}</summary><ol>${toc.map(t => `<li><a href="#${esc(t.id)}">${esc(t.text.replace(/\*\*/g, ""))}</a></li>`).join("")}</ol></details>` : ""}<div class="b-body">${body}</div>${(p.tags || []).length ? `<ul class="chips b-tags">${p.tags.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}</article>
<aside class="b-cta"><h2>${nb ? "Kjør nissetrekningen her" : "Run your Secret Santa here"}</h2><p>${nb ? "Del én lenke, trekk navn i hemmelighet, og ingen kan kikke, ikke engang arrangøren." : "Share one link, draw names in secret, and nobody can peek, not even the organizer."}</p><a class="btn red" href="${nb ? "/no/organizer/santas?new=1" : "/organizer/santas?new=1"}" data-track="guide-start:${esc(p.slug)}">${nb ? "Start en nissetrekning" : "Start a Secret Santa"}</a></aside>
${more.length ? `<section class="b-related"><h2>${nb ? "Flere guider" : "More guides"}</h2>${stamps(more, base)}</section>` : ""}${nb ? "" : `<section class="b-related"><h2>Gift lists from our reels</h2>${reelCards(newest().slice(0, 4), "in")}</section>`}</div></div>`;
  return page({ lang: nb ? "nb" : "en", main, path: `${base}/${p.slug}`, title: `${p.title} · Santa’s Secret Space`, desc: p.description, active: base, ld: [
    { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.description, mainEntityOfPage: url, url, datePublished: new Date(p.published_at).toISOString(), dateModified: new Date(p.published_at).toISOString(), author: { "@type": "Organization", name: p.author, url: SITE() }, publisher: { "@type": "Organization", name: "Santa’s Secret Space", url: SITE(), logo: { "@type": "ImageObject", url: `${SITE()}/icon/512` } }, image: `${SITE()}/icon/512`, inLanguage: nb ? "nb" : "en" },
    faqs.length ? faqLd(faqs.map(f => [f.q, f.a])) : null, crumbLd([["Home", "/"], [nb ? "Guider" : "Guides", base], [p.title, `${base}/${p.slug}`]])] });
}

/* ---------------- not found ---------------- */
export function notFound(lang = "en") {
  const main = phead({ h1: "This page went missing", lede: "Maybe the elves moved it. Try one of these instead." }) + `<section class="paper"><div class="wrap"><div class="ic-grid">${[["/", "🏠", "Home", "Start here"], ["/how", "🎄", "How it works", "Every step"], ["/games", "🎲", "Games", "Family and party games"], ["/gifts", "🎁", "Gift lists", "From our reels"], ["/blog", "📜", "Guides", "Rules and ideas"], ["/go", "🔎", "Find my Secret Santa", "Lost your link?"]].map(([h, i, n, s]) => iconCard(h, i, n, s)).join("")}</div></div></section>`;
  return page({ lang, path: "/404", title: "Page not found · Santa’s Secret Space", desc: "This page went missing.", main, noindex: true });
}
export { FAQ };
