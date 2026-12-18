// Server side: the same Norwegian dictionary the page uses, for text built on the server
// (link-preview titles, the landing page's questions, fill-ins inside emails and notifications).
import nb1 from "./nb1.json";
import nb2 from "./nb2.json";
import nb3 from "./nb3.json";
import nb4 from "./nb4.json";
import nb5 from "./nb5.json";
import nb6 from "./nb6.json";

// The dictionary is kept in six parts (the last holds corrections) (smaller files); together they are one.
export const mergeParts = parts => ({ exact: Object.assign({}, ...parts.map(p => p.exact || {})), tpl: parts.flatMap(p => p.tpl || []) });
const raw = mergeParts([nb1, nb2, nb3, nb4, nb5, nb6]);
// The site's English wording (the keys of the Norwegian dictionary): what every other language is translated from.
export const SOURCE = { exact: Object.keys(raw.exact), tpl: raw.tpl.map(x => x[0]) };
import { prepare, tr } from "./core";

let nb = null;
const dictFor = lang => (lang === "nb" ? (nb = nb || prepare(raw)) : null);

// The text in that language: its translation when there is one, otherwise the text as it was.
export function t(text, lang) {
  const d = dictFor(lang);
  if (!d || text == null) return text;
  return tr(String(text), d) || text;
}
