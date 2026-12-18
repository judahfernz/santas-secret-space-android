import { sql } from "./db";

// Where someone lives decides the currency, price ranges and shops the gift elf uses.
// The country is optional. Anyone without one keeps the original India settings (₹, Indian shops).

// Price tiers per currency: the upper edge of each of the first five ranges (the sixth is "and up").
const TIERS = {
  INR: [500, 1000, 5000, 10000, 20000],
  USD: [15, 25, 50, 100, 200],
  CAD: [20, 35, 75, 150, 300],
  AUD: [20, 35, 75, 150, 300],
  NZD: [20, 35, 75, 150, 300],
  SGD: [20, 35, 75, 150, 300],
  GBP: [10, 20, 40, 75, 150],
  EUR: [10, 20, 45, 90, 180],
  CHF: [15, 25, 50, 100, 200],
  SEK: [150, 300, 600, 1200, 2500],
  NOK: [150, 300, 600, 1200, 2500],
  DKK: [100, 200, 400, 800, 1500],
  AED: [50, 100, 200, 400, 750],
  SAR: [50, 100, 200, 400, 750],
  QAR: [50, 100, 200, 400, 750],
  KWD: [5, 10, 20, 40, 75],
  BHD: [5, 10, 20, 40, 75],
  OMR: [5, 10, 20, 40, 75],
  JPY: [2000, 4000, 8000, 15000, 30000],
  ZAR: [250, 500, 1000, 2000, 4000],
  MYR: [50, 100, 200, 400, 800],
  HKD: [100, 200, 400, 800, 1500],
  PHP: [500, 1000, 2500, 5000, 10000],
  PKR: [2000, 4000, 8000, 15000, 30000],
  LKR: [3000, 6000, 12000, 25000, 50000],
  NPR: [800, 1600, 8000, 16000, 32000],
  BDT: [800, 1500, 6000, 12000, 25000]
};

// Shop search links. Claude picks from the shops listed for the country; Google Shopping works everywhere.
const enc = encodeURIComponent;
const slugQ = q => enc(q.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
export const STORE_URLS = {
  "Amazon.in": q => "https://www.amazon.in/s?k=" + enc(q),
  "Flipkart": q => "https://www.flipkart.com/search?q=" + enc(q),
  "Myntra": q => "https://www.myntra.com/" + slugQ(q),
  "Nykaa": q => "https://www.nykaa.com/search/result/?q=" + enc(q),
  "Amazon.com": q => "https://www.amazon.com/s?k=" + enc(q),
  "Target": q => "https://www.target.com/s?searchTerm=" + enc(q),
  "Walmart": q => "https://www.walmart.com/search?q=" + enc(q),
  "Etsy": q => "https://www.etsy.com/search?q=" + enc(q),
  "Amazon.co.uk": q => "https://www.amazon.co.uk/s?k=" + enc(q),
  "John Lewis": q => "https://www.johnlewis.com/search?search-term=" + enc(q),
  "Argos": q => "https://www.argos.co.uk/search/" + slugQ(q) + "/",
  "Amazon.ca": q => "https://www.amazon.ca/s?k=" + enc(q),
  "Best Buy Canada": q => "https://www.bestbuy.ca/en-ca/search?search=" + enc(q),
  "Amazon.com.au": q => "https://www.amazon.com.au/s?k=" + enc(q),
  "Mighty Ape": q => "https://www.mightyape.co.nz/search?q=" + enc(q),
  "Amazon.sg": q => "https://www.amazon.sg/s?k=" + enc(q),
  "Lazada": q => "https://www.lazada.sg/catalog/?q=" + enc(q),
  "Lazada Malaysia": q => "https://www.lazada.com.my/catalog/?q=" + enc(q),
  "Amazon.ae": q => "https://www.amazon.ae/s?k=" + enc(q),
  "Noon UAE": q => "https://www.noon.com/uae-en/search/?q=" + enc(q),
  "Amazon.sa": q => "https://www.amazon.sa/s?k=" + enc(q),
  "Noon Saudi": q => "https://www.noon.com/saudi-en/search/?q=" + enc(q),
  "Amazon.de": q => "https://www.amazon.de/s?k=" + enc(q),
  "Otto": q => "https://www.otto.de/suche/" + enc(q) + "/",
  "Amazon.fr": q => "https://www.amazon.fr/s?k=" + enc(q),
  "Fnac": q => "https://www.fnac.com/SearchResult/ResultList.aspx?Search=" + enc(q),
  "Amazon.nl": q => "https://www.amazon.nl/s?k=" + enc(q),
  "Bol.com": q => "https://www.bol.com/nl/nl/s/?searchtext=" + enc(q),
  "Amazon.it": q => "https://www.amazon.it/s?k=" + enc(q),
  "Amazon.es": q => "https://www.amazon.es/s?k=" + enc(q),
  "Amazon.se": q => "https://www.amazon.se/s?k=" + enc(q),
  "Galaxus": q => "https://www.galaxus.ch/en/search?q=" + enc(q),
  "Amazon.co.jp": q => "https://www.amazon.co.jp/s?k=" + enc(q),
  "Takealot": q => "https://www.takealot.com/all?qsearch=" + enc(q),
  "Daraz": q => "https://www.daraz.pk/catalog/?q=" + enc(q),
  "Prisjakt": q => "https://www.prisjakt.no/search?search=" + enc(q),
  "Komplett": q => "https://www.komplett.no/search?q=" + enc(q),
  "Prisjakt.se": q => "https://www.prisjakt.nu/search?search=" + enc(q),
  "PriceRunner": q => "https://www.pricerunner.dk/results?q=" + enc(q),
  "Google Shopping": q => "https://www.google.com/search?tbm=shop&q=" + enc(q)
};

// [code, name, currency, locale for number formatting, shops]
const LIST = [
  ["IN", "India", "INR", "en-IN", ["Amazon.in", "Flipkart", "Myntra", "Nykaa"]],
  ["US", "United States", "USD", "en-US", ["Amazon.com", "Target", "Walmart", "Etsy"]],
  ["GB", "United Kingdom", "GBP", "en-GB", ["Amazon.co.uk", "John Lewis", "Argos", "Etsy"]],
  ["CA", "Canada", "CAD", "en-CA", ["Amazon.ca", "Best Buy Canada", "Etsy"]],
  ["AU", "Australia", "AUD", "en-AU", ["Amazon.com.au", "Etsy", "Google Shopping"]],
  ["NZ", "New Zealand", "NZD", "en-NZ", ["Mighty Ape", "Etsy", "Google Shopping"]],
  ["AE", "United Arab Emirates", "AED", "en-AE", ["Amazon.ae", "Noon UAE"]],
  ["SA", "Saudi Arabia", "SAR", "en-SA", ["Amazon.sa", "Noon Saudi"]],
  ["QA", "Qatar", "QAR", "en-QA", ["Google Shopping"]],
  ["KW", "Kuwait", "KWD", "en-KW", ["Google Shopping"]],
  ["BH", "Bahrain", "BHD", "en-BH", ["Google Shopping"]],
  ["OM", "Oman", "OMR", "en-OM", ["Google Shopping"]],
  ["SG", "Singapore", "SGD", "en-SG", ["Amazon.sg", "Lazada"]],
  ["MY", "Malaysia", "MYR", "en-MY", ["Lazada Malaysia", "Google Shopping"]],
  ["HK", "Hong Kong", "HKD", "en-HK", ["Google Shopping"]],
  ["JP", "Japan", "JPY", "ja-JP", ["Amazon.co.jp"]],
  ["PH", "Philippines", "PHP", "en-PH", ["Google Shopping"]],
  ["DE", "Germany", "EUR", "de-DE", ["Amazon.de", "Otto", "Etsy"]],
  ["FR", "France", "EUR", "fr-FR", ["Amazon.fr", "Fnac", "Etsy"]],
  ["NL", "Netherlands", "EUR", "nl-NL", ["Bol.com", "Amazon.nl", "Etsy"]],
  ["BE", "Belgium", "EUR", "nl-BE", ["Bol.com", "Amazon.fr", "Etsy"]],
  ["IE", "Ireland", "EUR", "en-IE", ["Amazon.co.uk", "Etsy", "Google Shopping"]],
  ["IT", "Italy", "EUR", "it-IT", ["Amazon.it", "Etsy"]],
  ["ES", "Spain", "EUR", "es-ES", ["Amazon.es", "Etsy"]],
  ["PT", "Portugal", "EUR", "pt-PT", ["Amazon.es", "Google Shopping"]],
  ["AT", "Austria", "EUR", "de-AT", ["Amazon.de", "Etsy"]],
  ["FI", "Finland", "EUR", "fi-FI", ["Amazon.de", "Google Shopping"]],
  ["CH", "Switzerland", "CHF", "de-CH", ["Galaxus", "Google Shopping"]],
  ["SE", "Sweden", "SEK", "sv-SE", ["Amazon.se", "Prisjakt.se", "Google Shopping"]],
  ["NO", "Norway", "NOK", "nb-NO", ["Prisjakt", "Komplett", "Etsy", "Google Shopping"]],
  ["DK", "Denmark", "DKK", "da-DK", ["PriceRunner", "Etsy", "Google Shopping"]],
  ["ZA", "South Africa", "ZAR", "en-ZA", ["Takealot", "Google Shopping"]],
  ["PK", "Pakistan", "PKR", "en-PK", ["Daraz", "Google Shopping"]],
  ["LK", "Sri Lanka", "LKR", "en-LK", ["Google Shopping"]],
  ["NP", "Nepal", "NPR", "en-NP", ["Google Shopping"]],
  ["BD", "Bangladesh", "BDT", "en-BD", ["Google Shopping"]]
];
// "place" reads well in a sentence: "shops in the United Kingdom".
const WITH_THE = ["US", "GB", "AE", "NL", "PH"];
export const COUNTRIES = Object.fromEntries(LIST.map(([code, name, currency, locale, stores]) =>
  [code, { code, name, place: (WITH_THE.includes(code) ? "the " : "") + name, currency, locale, stores }]));
export const COUNTRY_OPTIONS = LIST.map(([code, name, currency]) => ({ code, name, currency })).sort((a, b) => a.name.localeCompare(b.name));
export const DEFAULT_COUNTRY = "IN";
export const countryOf = code => COUNTRIES[String(code || "").toUpperCase()] || null;

const money = (n, c) => new Intl.NumberFormat(c.locale, { style: "currency", currency: c.currency, maximumFractionDigits: 0 }).format(n);
const symbolOf = c => (new Intl.NumberFormat(c.locale, { style: "currency", currency: c.currency }).formatToParts(0).find(p => p.type === "currency") || {}).value || c.currency;

// India keeps its original range ids, so ideas saved before countries existed still line up.
const INDIA_IDS = ["u500", "500-1k", "1k-5k", "5k-10k", "10k-20k", "20k+"];
const INDIA_LABELS = ["Under ₹500", "₹500–1,000", "₹1,000–5,000", "₹5,000–10,000", "₹10,000–20,000", "₹20,000 and up"];
export function rangesFor(code) {
  const c = countryOf(code) || COUNTRIES[DEFAULT_COUNTRY];
  const t = TIERS[c.currency] || TIERS.USD;
  const ids = c.code === "IN" ? INDIA_IDS : INDIA_IDS.map((_, i) => `${c.code}:${i + 1}`);
  return ids.map((id, i) => {
    const min = i === 0 ? 0 : t[i - 1], max = i < 5 ? t[i] : null;
    if (c.code === "IN") return { id, label: INDIA_LABELS[i], min, max, country: "IN" };
    const label = i === 0 ? `Under ${money(max, c)}` : max == null ? `${money(min, c)} and up` : `${money(min, c)}–${money(max, c)}`;
    return { id, label, min, max, country: c.code };
  });
}
// The label for any range id, whichever country it belongs to (for ideas saved under another country).
export function rangeAnywhere(id) {
  const s = String(id || "");
  const code = s.includes(":") ? s.split(":")[0] : DEFAULT_COUNTRY;
  return rangesFor(code).find(r => r.id === s) || null;
}

// Everything a search prompt needs to know about where the gift will be bought.
export function marketFor(code) {
  const c = countryOf(code) || COUNTRIES[DEFAULT_COUNTRY];
  return { ...c, symbol: symbolOf(c), example: `${money((TIERS[c.currency] || TIERS.USD)[1], c)}–${money((TIERS[c.currency] || TIERS.USD)[2], c)}` };
}
// Shops that sell a bit of everything (the others are for one kind of thing, like Myntra for fashion).
const GENERAL = /^(Amazon|Flipkart|Target|Walmart|Argos|John Lewis|Etsy|Google Shopping|Otto|Fnac|Bol\.com|Noon|Lazada|Galaxus|Takealot|Daraz|Mighty Ape|Prisjakt|PriceRunner|Best Buy)/;
// Spreads ideas across a country's shops: about a third each (at least two). Extra ones move to the
// least-used shop that sells everything. (Until 6 Dec 2026 nearly every idea pointed at Amazon.)
export function spreadStores(market, ideas, queryOf) {
  const shops = market.stores.filter(x => STORE_URLS[x]);
  if (shops.length < 2) return ideas;
  const cap = Math.max(2, Math.ceil(ideas.length / 3)), count = {};
  return ideas.map(i => {
    let store = shops.includes(i.store) ? i.store : shops[0];
    if ((count[store] || 0) >= cap) {
      const alt = shops.filter(x => x !== store && GENERAL.test(x)).sort((a, b) => (count[a] || 0) - (count[b] || 0))[0];
      if (alt) store = alt;
    }
    count[store] = (count[store] || 0) + 1;
    return store === i.store ? i : { ...i, store, link: STORE_URLS[store](queryOf(i)) };
  });
}
// What to tell Claude about the shops, so ideas come from several of them.
export const storeAdvice = market => market.stores.length > 1
  ? `Spread the ideas across these shops (${market.stores.join(", ")}): pick the shop that best suits each item and use at least ${Math.min(3, market.stores.length)} different shops; no shop for more than half of the ideas.`
  : "";

export function storeLink(market, store, query) {
  const name = market.stores.includes(store) ? store : market.stores[0];
  return { store: name, link: STORE_URLS[name](query) };
}

// The range holding a written budget, e.g. "£25" in the UK. Only when the budget is in the same currency.
export function rangeForBudgetIn(budget, code) {
  const c = countryOf(code) || COUNTRIES[DEFAULT_COUNTRY];
  const b = String(budget || "");
  const sym = symbolOf(c);
  const sameCurrency = b.includes(sym) || new RegExp("\\b" + c.currency + "\\b", "i").test(b) || (c.code === "IN" && (/rs\.?/i.test(b) || !/[^\d\s,.\-–k]/i.test(b)));
  if (!sameCurrency) return null;
  const nums = b.replace(/,/g, "").match(/\d+(\.\d+)?\s*k?/gi);
  if (!nums) return null;
  const top = Math.max(...nums.map(s => parseFloat(s) * (/k/i.test(s) ? 1000 : 1)));
  if (!top) return null;
  const rs = rangesFor(c.code);
  return (rs.find(r => top > r.min && (r.max == null || top <= r.max)) || rs[0]).id;
}

// Storage: one optional column on users, plus a log of every change.
let ready;
export function ensureCountry() {
  if (!ready) ready = (async () => {
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS country text`;
    await sql`CREATE TABLE IF NOT EXISTS country_log (
      id bigserial PRIMARY KEY,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      before text, after text,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
export async function countryCodeOf(userId) {
  await ensureCountry();
  const r = (await sql`SELECT country FROM users WHERE id = ${userId}`)[0];
  return r && countryOf(r.country) ? r.country : null;
}
export async function setCountry(userId, code) {
  await ensureCountry();
  const next = code ? (countryOf(code) ? String(code).toUpperCase() : undefined) : null;
  if (next === undefined) throw new Error("Pick a country from the list.");
  const before = await countryCodeOf(userId);
  if (before === next) return next;
  await sql`UPDATE users SET country = ${next} WHERE id = ${userId}`;
  await sql`INSERT INTO country_log (user_id, before, after) VALUES (${userId}, ${before}, ${next})`;
  return next;
}
