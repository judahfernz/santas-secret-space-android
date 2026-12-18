// The public website's frame in the v1 design (17 Dec 2026): santassecret.space's landing page, How it works, games,
// gift lists and guides. Pages are built as plain HTML (no React) from the v1 export, with the real header, footer,
// fonts and scripts. The app itself (Secret Santas, groups, games, profile, organizer panel) is unchanged.
// <html data-api="live"> makes the v1 scripts call the real sign-in and create endpoints.
import { v1 } from "./data";

export const V = "20261217a";   // bump to make browsers fetch the v1 scripts and styles again
export const SITE = () => (process.env.APP_URL || "https://santassecret.space").replace(/\/$/, "");
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" }[c]));
export const HILL = '<svg class="hill ph-hill" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 64C180 10 330 8 520 46s330 58 520 14 290-40 400-8v68H0z"/></svg>';

// Visits and clicks for Organizer panel → Traffic, the same as components/Track.js (no cookies; a random id per browser).
const TRACK = `(function(){try{var g=function(s,k){try{return s.getItem(k)}catch(e){return null}},t=function(s,k,v){try{s.setItem(k,v)}catch(e){}},r=function(){var a=new Uint8Array(12);crypto.getRandomValues(a);return Array.from(a,function(b){return(b%36).toString(36)}).join('')};
var v=g(localStorage,'ss-vid'),f=false;if(!v){v=r();t(localStorage,'ss-vid',v);f=true}var s=g(sessionStorage,'ss-sid'),l=+g(sessionStorage,'ss-sat')||0;if(!s||Date.now()-l>18e5){s=r();t(sessionStorage,'ss-sid',s);t(sessionStorage,'ss-ref',document.referrer||'')}t(sessionStorage,'ss-sat',String(Date.now()));
var first=g(sessionStorage,'ss-seen')!==s;if(first)t(sessionStorage,'ss-seen',s);var q=new URLSearchParams(location.search),u={};['source','medium','campaign','term','content'].forEach(function(k){var x=q.get('utm_'+k);if(x)u[k]=x});var ft=null;try{ft=JSON.parse(g(localStorage,'ss-ft')||'null')}catch(e){}
var send=function(b,beacon){var d=JSON.stringify(b);if(beacon&&navigator.sendBeacon){navigator.sendBeacon('/api/t',new Blob([d],{type:'text/plain'}));return Promise.resolve(null)}return fetch('/api/t',{method:'POST',body:d,keepalive:true,headers:{'content-type':'text/plain'}}).then(function(x){return x.status===200?x.json():null}).catch(function(){return null})};
send({k:'view',v:v,s:s,n:f,p:location.pathname,t:document.title,r:first?(g(sessionStorage,'ss-ref')||''):'',u:first?u:{},f:ft,l:navigator.language||'',w:screen.width}).then(function(x){if(x&&!ft)t(localStorage,'ss-ft',JSON.stringify(x))});
var t0=Date.now();addEventListener('pagehide',function(){send({k:'leave',v:v,s:s,p:location.pathname,ms:Date.now()-t0},true)});
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-track],a.btn,.btn');if(!a)return;var n=a.getAttribute('data-track')||((a.getAttribute('href')||'')+' '+(a.textContent||'').trim()).slice(0,80);send({k:'click',v:v,s:s,n:n,p:location.pathname},true)},true);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(function(){})}catch(e){}})();`;

function header(lang, active) {
  let h = v1().CHROME[lang === "nb" ? "nb" : "en"].head.replace(/ aria-current="page"/g, "");
  if (active) h = h.replace(new RegExp(`(<nav class="links"[^>]*>(?:(?!</nav>).)*?<a href="${active}")`, "s"), '$1 aria-current="page"');
  return h;
}

/** A whole page. main is HTML; ld is a list of JSON-LD objects. */
export function page({ lang = "en", path = "/", title, desc = "", cls = "", main, scripts = ["app.js"], ld = [], theme = "#B80E1B", active = "", image, noindex = false, head = "" }) {
  const site = SITE(), url = site + (path === "/" ? "/" : path), nb = lang === "nb";
  const img = image || `${site}/icon/512`;
  const ldTags = ld.filter(Boolean).map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("");
  return `<!doctype html><html lang="${nb ? "nb" : "en"}" data-api="live"><head><meta charset="utf-8"><script>window.BASE="/"</script><script>document.documentElement.classList.add("js")</script>
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}"><meta name="theme-color" content="${esc(theme)}">${noindex ? '<meta name="robots" content="noindex">' : ""}
<meta property="og:type" content="website"><meta property="og:site_name" content="Santa’s Secret Space"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(img)}">${nb ? '<meta property="og:locale" content="nb_NO">' : ""}<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon/192"><link rel="apple-touch-icon" href="/apple-icon"><link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caprasimo&family=Figtree:wght@300..900&display=swap">
<link rel="stylesheet" href="/v1/style.css?v=${V}"><link rel="stylesheet" href="/v1/site.css?v=${V}">${head}${ldTags}</head>
<body${cls ? ` class="${esc(cls)}"` : ""}>
<a class="skip" href="#main">${nb ? "Hopp til innholdet" : "Skip to content"}</a>
${header(lang, active)}
<main id="main">${main}</main>
${v1().CHROME[nb ? "nb" : "en"].foot}
<canvas id="snow" aria-hidden="true"></canvas>
${scripts.map(s => `<script defer src="/v1/${s}?v=${V}"></script>`).join("")}<script>${TRACK}</script></body></html>`;
}

export function html(body, { status = 200, maxAge = 600 } = {}) {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": `public, max-age=0, s-maxage=${maxAge}, stale-while-revalidate=86400` } });
}

// Page heading band used by every inner page: title, intro and an optional 3D prop on the right.
export function phead({ h1, lede = "", prop = "", cls = "", crumb = "", kicker = "" }) {
  return `<section class="phead ${cls}"><div class="wrap"><div>${crumb}${kicker ? `<span class="g-kicker">${kicker}</span>` : ""}<h1>${h1}</h1>${lede ? `<p class="lede">${lede}</p>` : ""}</div>${prop ? `<img class="prop" src="${prop}" alt="" width="1000" height="900">` : ""}</div>${HILL}</section>`;
}
