import dns from "node:dns/promises";
import net from "node:net";

// Reads a product link and returns its name, picture, price and a short description.
// It doesn't rely on preview tags alone: it tries several ways to fetch the page, reads the product data
// shops embed in the page (JSON-LD, microdata, inline JSON), then the visible text, then a rendering
// reader for pages built in JavaScript, and finally the product name written in the link itself.

function isPrivate(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const l = ip.toLowerCase();
  if (l.startsWith("::ffff:")) return isPrivate(l.slice(7));
  return l === "::" || l === "::1" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80");
}

async function checkUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error("That doesn’t look like a web link."); }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error("Only normal http(s) links work here.");
  const addrs = await dns.lookup(url.hostname, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error("Couldn’t find that website.");
  if (addrs.some(a => isPrivate(a.address))) throw new Error("That link can’t be used.");
  return url;
}

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", rupee: "₹", trade: "™", reg: "®", copy: "©" };
export const decode = s => String(s || "").replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
  if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return isNaN(n) ? m : String.fromCodePoint(n); }
  return ENT[e.toLowerCase()] ?? m;
}).replace(/\\u0026/g, "&").replace(/\s+/g, " ").trim();

function metaTags(html) {
  const out = {};
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const attrs = {};
    for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) attrs[m[1].toLowerCase()] = m[3] ?? m[4];
    const key = (attrs.property || attrs.name || attrs.itemprop || "").toLowerCase();
    if (key && attrs.content && !(key in out)) out[key] = decode(attrs.content);
  }
  return out;
}

function findProduct(node, depth = 0) {
  if (!node || depth > 7) return null;
  if (Array.isArray(node)) { for (const n of node) { const f = findProduct(n, depth + 1); if (f) return f; } return null; }
  if (typeof node !== "object") return null;
  const t = node["@type"];
  const is = x => x === "Product" || x === "ProductGroup" || x === "IndividualProduct";
  if (is(t) || (Array.isArray(t) && t.some(is))) return node;
  return findProduct(node["@graph"], depth + 1) || findProduct(node.mainEntity, depth + 1) || findProduct(Object.values(node).filter(v => typeof v === "object"), depth + 1);
}

function toNumber(v) {
  if (v === undefined || v === null || v === "") return NaN;
  const s = String(v).replace(/[^0-9.,]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(/,(?=\d{2},)/g, "").replace(/,/g, "");
  return Number(s);
}

export function formatPrice(amount, currency) {
  const n = toNumber(amount);
  if (!isFinite(n) || n <= 0 || n > 10_000_000) return "";
  const cur = String(currency || "INR").toUpperCase();
  const sym = { INR: "₹", USD: "$", EUR: "€", GBP: "£" }[cur];
  const s = n.toLocaleString("en-IN", { maximumFractionDigits: n % 1 ? 2 : 0 });
  return sym ? sym + s : `${s} ${cur}`;
}

// ---------- Name from the link itself (works even when the shop blocks us) ----------
const SKIP = new Set(["dp", "gp", "p", "product", "products", "buy", "item", "itm", "pd", "ip", "shop", "s", "c", "html", "en", "in", "en-in"]);
export function titleFromUrl(u) {
  const host = u.hostname.replace(/^(www|m|dl)\./, "");
  const segs = u.pathname.split("/").filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch { return s; } });
  let slug = "";
  if (/(^|\.)amazon\./.test(host)) { const i = segs.findIndex(s => s === "dp" || s === "gp"); slug = i > 0 ? segs[i - 1] : ""; }
  else if (/flipkart\.com$/.test(host)) { const i = segs.indexOf("p"); slug = i > 0 ? segs[i - 1] : ""; }
  else if (/myntra\.com$/.test(host)) { const i = segs.findIndex(s => /^\d{5,}$/.test(s)); slug = i > 0 ? segs[i - 1] : ""; }
  if (!slug) {
    // The longest wordy segment, e.g. /boat-rockerz-450-bluetooth-headphones/p/123
    slug = segs.filter(s => !SKIP.has(s.toLowerCase()) && /[a-z]/i.test(s) && /[-_+ ]/.test(s))
      .sort((a, b) => b.replace(/[^a-z]/gi, "").length - a.replace(/[^a-z]/gi, "").length)[0] || "";
  }
  slug = slug.replace(/\.(html?|aspx?|php)$/i, "").replace(/[-_+]+/g, " ")
    .replace(/\b(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{10,}\b/gi, "") // product codes like B0CHX1W1XY, itm123abc...
    .replace(/\b\d{6,}\b/g, "").replace(/\s+/g, " ").trim();
  if (slug.split(" ").length < 2 && slug.length < 6) return "";
  if (slug === slug.toLowerCase()) slug = slug.replace(/\b[a-z]/g, c => c.toUpperCase());
  return slug.slice(0, 200);
}

// Shop suffixes and sales phrases in page titles: "Buy X Online at Best Price in India | Flipkart.com"
export function cleanTitle(t) {
  let s = decode(t);
  s = s.replace(/^(buy|shop)\s+/i, "")
    .replace(/\s+(online\s+)?at\s+(the\s+)?(best|lowest|low)\s+price.*$/i, "")
    .replace(/\s*[:|–—-]\s*(amazon(\.in)?|flipkart(\.com)?|myntra|nykaa|ajio|meesho|tata\s?cliq|croma|reliance\s?digital|firstcry|pepperfry|ikea|decathlon|jiomart|snapdeal|bigbasket|swiggy|zepto|blinkit)\b.*$/i, "")
    .replace(/\s*:\s*[A-Z][\w &,]+$/, m => (m.length < 40 ? "" : m)) // trailing " : Electronics"
    .replace(/\s+-\s+[^-]*\b\d{5,}\s*$/, "") // Myntra: " - Tshirts for Men 1700944"
    .replace(/\s+/g, " ").trim();
  return s;
}

const BLOCKED = /robot check|captcha|are you a human|access denied|attention required|just a moment|request blocked|unusual traffic|enable javascript|page not found|not found|404|something went wrong|oops|site maintenance|under maintenance|online shopping (site|india)|^(amazon|flipkart|myntra|nykaa|ajio|meesho)(\.\w+)?$/i;
// A shop's error page ("503 Service Temporarily Unavailable", "Error 502", "403 Forbidden", "Too Many Requests").
// Anchored to how error pages are worded, so product names with numbers (Levi's 503 jeans) still work.
const SERVER_ERROR = /^\s*(?:(?:http\s*)?(?:error\s*)?[45]\d\d\b|error\s*:?\s*[45]\d\d\b)|\b[45]\d\d\s*[-:–]?\s*(?:service|bad gateway|gateway|internal|forbidden|unauthori[sz]ed|too many|request|server|error)|service (?:temporarily )?unavailable|temporarily unavailable|bad gateway|gateway time-?out|internal server error|too many requests|request (?:rejected|denied)|^\s*forbidden\b|^\s*error\s*$|server error|web server is returning an unknown error|origin (?:is )?unreachable|^\s*error\s*1\d{3}\b/i;
const isErrorTitle = t => BLOCKED.test(t || "") || SERVER_ERROR.test(t || "");
const BAD_IMG = /logo|sprite|placeholder|favicon|not-?found|404|promos?\//i;

// ---------- Price from inline JSON and visible text ----------
const PRICE_KEYS = [
  /"priceAmount"\s*:\s*"?(\d[\d,]*(?:\.\d+)?)/,                                 // Amazon
  /"displayPrice"\s*:\s*"[^"\d]*(\d[\d,]*(?:\.\d+)?)/,                          // Amazon
  /"(?:finalPrice|sellingPrice|fsp)"\s*:\s*\{[^{}]*?"(?:value|decimalValue)"\s*:\s*"?(\d[\d,]*(?:\.\d+)?)/, // Flipkart
  /"discounted(?:Price)?"\s*:\s*"?(\d[\d,]*(?:\.\d+)?)/,                        // Myntra
  /"(?:offerPrice|offer_price|salePrice|sale_price|sellingPrice|selling_price|finalPrice|final_price|specialPrice|special_price|discountedPrice|currentPrice|current_price)"\s*:\s*"?(\d[\d,]*(?:\.\d+)?)/,
  /"price"\s*:\s*\{[^{}]*?"(?:value|amount|current)"\s*:\s*"?(\d[\d,]*(?:\.\d+)?)/,
  /"price"\s*:\s*"?(\d[\d,]*(?:\.\d+)?)"?\s*[,}]/
];
const MONEY = /(₹|Rs\.?|INR|\$|€|£)\s?(\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/;
const SYM = { "₹": "INR", "Rs": "INR", "Rs.": "INR", "INR": "INR", "$": "USD", "€": "EUR", "£": "GBP" };

function visibleText(html) {
  return decode(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "));
}

function priceFromText(text) {
  // Prefer an amount near a price word; otherwise the first plausible amount.
  const near = text.match(new RegExp("(?:deal price|offer price|special price|sale price|selling price|our price|price|M\\.R\\.P)[^₹$€£\\d]{0,25}" + MONEY.source, "i"));
  const m = near ? [null, near[1], near[2]] : text.match(MONEY);
  if (!m) return "";
  const n = toNumber(m[2]);
  return n >= 10 ? formatPrice(n, SYM[m[1]] || "INR") : "";
}

// ---------- Parse one HTML page ----------
export function parseHtml(html, baseUrl) {
  const meta = metaTags(html);
  const out = { title: "", description: "", image: "", price: "", blocked: false };
  const titleTag = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  if (isErrorTitle(titleTag) || /api-services-support@amazon\.com|captcha/i.test(html.slice(0, 20000)) && !/productTitle/.test(html)) out.blocked = true;

  let product = null;
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { product = findProduct(JSON.parse(m[1].trim().replace(/[\u0000-\u001f]+/g, " "))); } catch {}
    if (product) break;
  }
  if (product && product.hasVariant && !product.offers) { const v = [].concat(product.hasVariant)[0]; if (v) product = { ...v, name: product.name || v.name, image: product.image || v.image }; }

  const micro = name => (html.match(new RegExp(`itemprop=["']${name}["'][^>]*content=["']([^"']+)["']`, "i")) || html.match(new RegExp(`content=["']([^"']+)["'][^>]*itemprop=["']${name}["']`, "i")) || [])[1];
  const byId = (id, tag = "[a-z0-9]+") => decode(((html.match(new RegExp(`id=["']${id}["'][^>]*>([\\s\\S]*?)</${tag}>`, "i")) || [])[1] || "").replace(/<[^>]+>/g, " "));

  // Name
  const h1 = decode(((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "").replace(/<[^>]+>/g, " "));
  const flipkartName = decode((html.match(/class=["'](?:VU-ZEz|B_NuCI|_35KyD6|yhB1nd)["'][^>]*>([\s\S]*?)<\/span>/i) || [])[1] || "");
  const candidates = [product?.name, meta["og:title"], meta["twitter:title"], micro("name"), byId("productTitle", "span"), byId("title", "h1"), flipkartName, h1, titleTag];
  if (!out.blocked) out.title = cleanTitle(candidates.map(decode).find(t => t && t.length > 2 && !isErrorTitle(t)) || "");

  // Description
  out.description = decode(product?.description || meta["og:description"] || meta["description"] || meta["twitter:description"] || "").slice(0, 300);

  // Picture
  let img = product?.image;
  if (Array.isArray(img)) img = img[0];
  if (img && typeof img === "object") img = img.url || img.contentUrl;
  const amazonImg = (html.match(/data-old-hires=["']([^"']+)["']/i) || html.match(/"hiRes"\s*:\s*"([^"]+)"/) || html.match(/id=["']landingImage["'][^>]*src=["']([^"']+)["']/i) || [])[1];
  const anyImg = (html.match(/"(?:imageUrl|image_url|mainImage|primaryImage|searchImage)"\s*:\s*"(https?:[^"]+)"/i) || [])[1];
  img = img || meta["og:image"] || meta["og:image:secure_url"] || meta["twitter:image"] || meta["twitter:image:src"] || micro("image") || amazonImg || anyImg || "";
  try { out.image = img ? new URL(decode(img).replace(/\\\//g, "/"), baseUrl).href : ""; } catch { out.image = ""; }
  if (out.image && (!/^https?:/.test(out.image) || BAD_IMG.test(out.image))) out.image = "";

  // Price: structured data first, then shop-specific JSON, then the visible page text.
  let offers = product?.offers;
  if (Array.isArray(offers)) offers = offers[0];
  if (offers && offers.offers) offers = [].concat(offers.offers)[0];
  const ldPrice = offers ? (offers.price ?? offers.lowPrice ?? offers.priceSpecification?.price ?? [].concat(offers.priceSpecification || [])[0]?.price) : undefined;
  const ldCur = offers ? (offers.priceCurrency || offers.priceSpecification?.priceCurrency) : undefined;
  out.price = formatPrice(ldPrice, ldCur)
    || formatPrice(meta["product:price:amount"] || meta["og:price:amount"] || meta["price"] || micro("price"), meta["product:price:currency"] || meta["og:price:currency"] || micro("priceCurrency"))
    || formatPrice((html.match(/class=["']a-offscreen["'][^>]*>\s*[₹$]?\s*([\d,]+(?:\.\d+)?)/i) || html.match(/class=["']a-price-whole["'][^>]*>([\d,]+)/i) || [])[1], "INR");
  if (!out.price) for (const re of PRICE_KEYS) { const m = html.match(re); if (m && formatPrice(m[1])) { out.price = formatPrice(m[1], /"priceCurrency"\s*:\s*"(USD|EUR|GBP)"/.exec(html)?.[1] || "INR"); break; } }
  if (!out.price && !out.blocked) out.price = priceFromText(visibleText(html).slice(0, 60000));
  return out;
}

// ---------- Fetching ----------
const BROWSER = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-IN,en-GB;q=0.9,en;q=0.8",
  "Cache-Control": "no-cache", "Upgrade-Insecure-Requests": "1",
  "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Site": "none", "Sec-Fetch-User": "?1",
  "sec-ch-ua": "\"Chromium\";v=\"131\", \"Not_A Brand\";v=\"24\"", "sec-ch-ua-mobile": "?0", "sec-ch-ua-platform": "\"Windows\""
};
const MOBILE = { ...BROWSER, "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "sec-ch-ua-mobile": "?1", "sec-ch-ua-platform": "\"iOS\"" };
// Link-preview robots: many shops serve them a light page with the product's details.
const PREVIEW = { "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "Accept": "text/html", "Accept-Language": "en-IN,en;q=0.9" };
const WHATSAPP = { "User-Agent": "WhatsApp/2.24.24.76 A", "Accept": "text/html", "Accept-Language": "en-IN,en;q=0.9" };

async function readLimited(res, max = 2_500_000) {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks = []; let size = 0;
  while (size < max) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); size += value.length;
  }
  try { reader.cancel(); } catch {}
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks.map(c => Buffer.from(c))));
}

async function fetchPage(start, headers, ms) {
  let url = start, res;
  const cookies = [];
  for (let hop = 0; hop < 6; hop++) {
    res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(ms), headers: cookies.length ? { ...headers, Cookie: cookies.join("; ") } : headers });
    for (const c of res.headers.getSetCookie?.() || []) cookies.push(c.split(";")[0]);
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) { url = await checkUrl(new URL(loc, url).href); continue; }
    break;
  }
  const type = res.headers.get("content-type") || "";
  const html = /html|xml|text\/plain/i.test(type) || !type ? await readLimited(res) : "";
  return { url, status: res.status, html };
}

// A reader service that renders the page like a browser, for shops that build their pages in JavaScript.
// `fresh` asks the reader not to reuse a page it saved earlier (a saved robot-check page would fail every time).
// `why` collects the reason a try failed, for the log.
async function readRendered(url, ms, fresh = false, why = []) {
  const headers = { "Accept": "application/json", "X-Return-Format": "html", "X-With-Images-Summary": "true", "X-Timeout": String(Math.max(3, Math.floor(ms / 1000) - 2)) };
  if (fresh) headers["X-No-Cache"] = "true";
  const res = await fetch("https://r.jina.ai/" + url.href, { signal: AbortSignal.timeout(ms), headers });
  if (!res.ok) { why.push("reader " + res.status); return null; }
  const data = await res.json().catch(() => null);
  const d = data && data.data;
  if (!d) { why.push("reader empty"); return null; }
  // The reader says when the shop answered with an error ("Target URL returned error 503: ..."); that page isn't the product.
  if (/returned error|\b[45]\d\d\b/i.test(String(d.warning || "")) || isErrorTitle(d.title)) { why.push("shop error: " + String(d.warning || d.title).slice(0, 60)); return null; }
  const parsed = d.html ? parseHtml(d.html, url) : { title: "", description: "", image: "", price: "" };
  if (parsed.blocked) { why.push("robot check"); return null; }
  const text = decode(d.content || d.text || "");
  return {
    title: parsed.title || (isErrorTitle(d.title) ? "" : cleanTitle(d.title || "")),
    description: parsed.description || decode(d.description || "").slice(0, 300),
    image: parsed.image || Object.values(d.images || {}).find(src => /^https?:/.test(src) && !BAD_IMG.test(src) && !/icon/i.test(src)) || "",
    price: parsed.price || priceFromText(text.slice(0, 40000))
  };
}

const amazonAsin = u => (/(^|\.)amazon\./.test(u.hostname) && (u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i) || [])[1]) || null;

export async function previewLink(raw) {
  const started = Date.now();
  const left = () => 24000 - (Date.now() - started);
  const first = await checkUrl(String(raw || "").trim());
  const result = { url: first.href, title: "", description: "", image: "", price: "" };
  const done = () => result.title && result.price && result.image;
  const merge = p => { if (!p) return; for (const k of ["title", "description", "image", "price"]) if (!result[k] && p[k]) result[k] = p[k]; };

  let finalUrl = first, shopError = 0;
  const attempts = [[first, BROWSER], [first, MOBILE], [first, PREVIEW], [first, WHATSAPP]];
  for (let i = 0; i < attempts.length && !done() && left() > 3000; i++) {
    const [u, headers] = attempts[i];
    try {
      const page = await fetchPage(u, headers, Math.min(8000, left() - 1000));
      if (i === 0) {
        finalUrl = page.url; result.url = page.url.href;
        // Amazon's short product page is lighter and less often blocked.
        const asin = amazonAsin(page.url);
        if (asin) attempts.splice(1, 0, [new URL(`https://${page.url.hostname}/dp/${asin}`), MOBILE]);
      }
      // Ignore pages that aren't the product: errors, or a redirect to the shop's home page.
      const wentHome = page.url.pathname.replace(/\/+$/, "").split("/").length < 2 && first.pathname.length > 3;
      if (page.status >= 400) shopError = page.status;
      if (page.html && page.status < 400 && !wentHome) { const p = parseHtml(page.html, page.url); if (!p.blocked) merge(p); else shopError = shopError || 403; }
    } catch {}
  }
  // The reader is turned away now and then by the same robot check (Amazon most of all), and a try that fails
  // fails fast. So keep trying, fresh each time, alternating the plain product link and the shared one,
  // until the name and price are in or the time is nearly up. This is what used to need a second or third tap.
  const asin = amazonAsin(finalUrl) || amazonAsin(first);
  const readUrls = asin ? [new URL(`https://${finalUrl.hostname.includes("amazon.") ? finalUrl.hostname : "www.amazon.in"}/dp/${asin}`), finalUrl] : [finalUrl];
  const why = [];
  // Amazon turns servers away in bursts of a few seconds, so spread the tries over the time we have: the reader
  // (fresh after the first), then the plain product page read directly, waiting a little longer each round.
  const direct = asin ? [[readUrls[0], BROWSER], [readUrls[0], MOBILE]] : [];
  for (let i = 0; (!result.title || !result.price) && left() > 3500 && i < 12; i++) {
    const useDirect = direct.length && i % 2 === 1;
    try {
      if (useDirect) {
        const [u, h] = direct[(i >> 1) % direct.length];
        const page = await fetchPage(u, h, Math.min(6000, left() - 1000));
        const p = page.status < 400 && page.html ? parseHtml(page.html, page.url) : null;
        if (p && !p.blocked) merge(p); else why.push("direct " + page.status + (p && p.blocked ? " robot check" : ""));
      } else merge(await readRendered(readUrls[(i >> 1) % readUrls.length], Math.min(12000, left() - 500), i > 0, why));
    } catch (e) { why.push(e && e.name === "TimeoutError" ? "timeout" : "failed"); }
    if ((!result.title || !result.price) && left() > 4500) await new Promise(r => setTimeout(r, Math.min(2500, 500 + i * 350)));
  }
  const guessed = !result.title;
  if (!result.title) result.title = titleFromUrl(finalUrl) || titleFromUrl(first);
  try { console.log("[preview]", JSON.stringify({ host: finalUrl.hostname, ms: Date.now() - started, ok: !!(result.title && result.price), tries: why.length, why: why.slice(-4) })); } catch {}

  result.title = result.title.slice(0, 200);
  result.partial = !result.title || !result.price || !result.image;
  // Say why, in plain words, when the shop's site turned us away or was down (instead of showing its error page).
  if (result.partial && shopError && !result.price && !result.image) {
    const name = guessed && result.title ? "We guessed the name from the link; check it and add" : result.title ? "Check the name and add" : "Type the name and add";
    result.note = shopError >= 500
      ? `That shop’s website didn’t let us read the page just now. ${name} the price and picture yourself, or tap Fetch again in a minute.`
      : `That shop doesn’t let other sites read its pages. ${name} the price and picture yourself.`;
  }
  return result;
}
