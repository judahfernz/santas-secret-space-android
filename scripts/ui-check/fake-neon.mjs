const U = "http://127.0.0.1:5555";
function build(strings, values) { let text = ""; strings.forEach((s, i) => { text += s; if (i < values.length) text += "$" + (i + 1); }); return { text, params: values.map(v => v instanceof Date ? v.toISOString() : (v && typeof v === "object" && !Array.isArray(v)) ? JSON.stringify(v) : v) }; }
async function post(path, body) { const r = await fetch(U + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) { const e = new Error(j.error || "db error"); e.code = j.code; throw e; } return j; }
function neon() {
  const q = (strings, ...values) => { const o = build(strings, values); const p = { ...o, then: (a, b) => post("/q", o).then(a, b), catch: f => post("/q", o).catch(f) }; return p; };
  q.query = (text, params = []) => post("/q", { text, params });
  q.transaction = async list => { const qs = typeof list === "function" ? list(q) : list; return post("/tx", { queries: qs.map(x => ({ text: x.text, params: x.params })) }); };
  return q;
}
export { neon }; export const neonConfig = {};
