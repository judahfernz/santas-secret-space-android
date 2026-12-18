// Matching English interface text to its translation. Shared by the page (app/components/Translator.js)
// and the server (lib/i18n/index.js). A dictionary has exact strings, and templates like "{0} of {1} added".
const memos = new WeakMap();      // one memo per dictionary, so two languages on the server never mix
const norm = s => s.replace(/\s+/g, " ").trim();
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function prepare(raw) {
  const exact = new Map(Object.entries(raw.exact || {}));
  const tpl = (raw.tpl || []).map(([en, nb]) => {
    // "{0} of {1} added" → /^(.+?) of (.+?) added$/ ; the Norwegian side uses the same {0} {1}.
    const parts = en.split(/\{(\d+)\}/);
    let src = "^", order = [];
    for (let i = 0; i < parts.length; i++) {
      if (i % 2) { src += "(.+?)"; order.push(Number(parts[i])); } else src += reEsc(parts[i]);
    }
    const fixed = parts.filter((_, i) => !(i % 2)).sort((a, b) => b.length - a.length)[0] || "";
    return { re: new RegExp(src + "$", "s"), order, out: nb, key: fixed.trim() };
  }).filter(t => t.key.length >= 2).sort((a, b) => b.key.length - a.key.length);
  return { exact, tpl };
}

// English text → Norwegian, or null when it isn't the site's own wording.
export function tr(text, d) {
  if (!d) return null;
  const s = norm(text);
  if (!s || !/[A-Za-z]/.test(s)) return null;
  let memo = memos.get(d);
  if (!memo) memos.set(d, (memo = new Map()));
  if (memo.has(s)) return memo.get(s);
  let out = d.exact.has(s) ? d.exact.get(s) : null;
  if (out == null) {
    for (const t of d.tpl) {
      if (!s.includes(t.key)) continue;
      const m = s.match(t.re);
      if (!m) continue;
      const vals = {};
      t.order.forEach((n, i) => { const v = m[i + 1]; vals[n] = d.exact.has(v.trim()) ? d.exact.get(v.trim()) : (tr(v, d) || v); });
      out = t.out.replace(/\{(\d+)\}/g, (_, n) => (vals[n] != null ? vals[n] : ""));
      break;
    }
  }
  // Text put together from pieces ("new this week · 3 on the site now"): translate each piece on its own.
  if (out == null && s.includes(" · ")) {
    const parts = s.split(" · "), done = parts.map(p => tr(p, d));
    if (done.some(x => x != null)) out = parts.map((p, i) => done[i] != null ? done[i] : p).join(" · ");
  }
  // Lists joined with commas ("0 wishes, with you"): the same, piece by piece, when at least one piece is the site's wording.
  if (out == null && s.includes(", ")) {
    const parts = s.split(", "), done = parts.map(p => (d.exact.has(p) ? d.exact.get(p) : tplOnly(p, d)));
    if (done.some(x => x != null)) out = parts.map((p, i) => done[i] != null ? done[i] : p).join(", ");
  }
  if (memo.size > 20000) memo.clear();
  memo.set(s, out);
  return out;
}

// Templates only (no further splitting), for pieces of a comma list.
function tplOnly(s, d) {
  for (const t of d.tpl) {
    if (!s.includes(t.key)) continue;
    const m = s.match(t.re);
    if (!m) continue;
    const vals = {};
    t.order.forEach((n, i) => { const v = m[i + 1].trim(); vals[n] = d.exact.has(v) ? d.exact.get(v) : m[i + 1]; });
    return t.out.replace(/\{(\d+)\}/g, (_, n) => (vals[n] != null ? vals[n] : ""));
  }
  return null;
}
