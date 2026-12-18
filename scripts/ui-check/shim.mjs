import fs from "node:fs";
import http from "node:http";
import { PGlite } from "@electric-sql/pglite";
const pg = new PGlite();
const commonsCalls = [];
const emails = []; const aiCalls = []; const pushes = [];
const read = req => new Promise(r => { let b = ""; req.on("data", c => b += c); req.on("end", () => r(b ? JSON.parse(b) : {})); });
http.createServer(async (req, res) => {
  const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  try {
    if (req.url === "/q") { const { text, params } = await read(req); const r = await pg.query(text, params); return send(200, r.rows); }
    if (req.url === "/tx") { const { queries } = await read(req); const out = await pg.transaction(async tx => { const o = []; for (const q of queries) o.push((await tx.query(q.text, q.params)).rows); return o; }); return send(200, out); }
    if (req.url === "/emails" && req.method === "POST") { const b = await read(req); emails.push(b); return send(200, { id: "e" + emails.length }); }
    if (req.url === "/emails") return send(200, emails);
    if (req.url === "/anthropic") { const b = await read(req); aiCalls.push(b); const n = aiCalls.length; const P = (b.messages && b.messages[0] && b.messages[0].content) || ""; if (P.includes("Santa’s Secret Space\", a warm")) { const lm = P.match(/into ([A-Za-z ()]+?)\./); const L = lm ? lm[1] : "X"; const tag = L.startsWith("Arabic") ? "عربي" : L.startsWith("Japanese") ? "日本" : "[" + L.slice(0, 2).toUpperCase() + "]"; const js = P.slice(P.indexOf("id → English):\n") + 15, P.indexOf("\n\nReply")); const inp = JSON.parse(js); const out = {}; for (const [k, v] of Object.entries(inp)) out[k] = tag + " " + v; return send(200, { content: [{ type: "text", text: JSON.stringify(out) }] }); } if (JSON.stringify(b).includes("trivia questions")) { const Q = [["Capital of Japan?", ["Osaka","Tokyo","Kyoto","Nagoya"], "Tokyo"], ["2+2?", ["3","5","4","6"], "4"], ["Red planet?", ["Venus","Mars","Jupiter","Saturn"], "Mars"], ["Largest ocean?", ["Atlantic","Indian","Arctic","Pacific"], "Pacific"], ["Bad one?", ["a","b","c","d"], "zzz"], ["Frozen water?", ["Steam","Ice","Fog","Dew"], "Ice"]]; return send(200, { content: [{ type: "text", text: JSON.stringify({ questions: Q.map(([q, options, answer]) => ({ q, options, answer })) }) }] }); } return send(200, { content: [{ type: "text", text: JSON.stringify({ keywords: ["Tea", "Mystery novels", "Gardening"], ideas: [1,2,3,4,5].map(i => ({ title: "Idea " + n + "." + i, why: "Because they love tea", price: "₹1,200–1,800", store: i === 2 ? "Bogus" : "Amazon.in", search: "gift " + i })) }) }] }); }
    if (req.url.startsWith("/commons")) { const q = new URL(req.url, "http://x").searchParams.get("gsrsearch") || ""; commonsCalls.push(q); if (/nothing/.test(q)) return send(200, {}); return send(200, { query: { pages: { "1": { index: 1, imageinfo: [{ thumburl: "http://127.0.0.1:5555/img/a.jpg", url: "x.jpg", width: 800, descriptionurl: "https://commons.wikimedia.org/wiki/File:A.jpg", extmetadata: { Artist: { value: "<a>Jane Doe</a>" }, LicenseShortName: { value: "CC BY-SA 4.0" } } }] }, "2": { index: 2, imageinfo: [{ thumburl: "http://127.0.0.1:5555/img/b.jpg", url: "y.jpg", width: 800, descriptionurl: "https://commons.wikimedia.org/wiki/File:B.jpg", extmetadata: {} }] } } } }); }
    if (req.url === "/commonscalls") return send(200, commonsCalls);
    if (req.url.startsWith("/img/")) { const f = req.url.includes("b.jpg") ? "img-b.jpg" : "img-a.jpg"; res.writeHead(200, { "content-type": "image/jpeg" }); return res.end(fs.readFileSync(new URL(f, import.meta.url))); }
    if (req.url === "/aicalls") return send(200, aiCalls);
    if (req.url.startsWith("/wp/")) { const chunks = []; for await (const c of req) chunks.push(c); pushes.push({ path: req.url, headers: req.headers, size: Buffer.concat(chunks).length, body: Buffer.concat(chunks).toString("base64") }); if (req.url.startsWith("/wp/gone")) return send(410, {}); res.writeHead(201); return res.end(); }
    if (req.url === "/pushes") return send(200, pushes);
    if (req.url === "/gateway") { const b = await read(req); aiCalls.push(b); return send(200, { choices: [{ message: { content: JSON.stringify({ overview: "Loves tea.", loves: ["Tea"], avoid: ["Nuts"], ideas: [{ title: "Tea sampler", why: "Tea lover", price: "₹800", store: "Flipkart", search: "assam tea" }] }) } }] }); }
    if (req.url.startsWith("/product")) { res.writeHead(200, { "content-type": "text/html" }); return res.end(`<html><head><title>Fallback title</title><meta property="og:title" content="Blue Fountain Pen &amp; Ink"><meta property="og:image" content="/img/pen.jpg"><meta name="description" content="A lovely pen"><script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Lamy Safari Fountain Pen","offers":{"@type":"Offer","price":"2499","priceCurrency":"INR"}}</script></head><body></body></html>`); }
    send(404, {});
  } catch (e) { send(500, { message: e.message }); }
}).listen(5555, () => console.log("shim up"));
