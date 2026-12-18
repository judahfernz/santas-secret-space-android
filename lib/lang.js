// Languages of the site. English is how everything is written. Every other language is shown by translating the page
// in the browser (see app/components/Translator.js). Norwegian (Bokmål) has a hand-checked dictionary (lib/i18n/nb*.json) and
// Norwegian wording on the server (emails, notifications). The other languages use a dictionary Claude translates from the
// same English wording, saved once in the database (lib/i18n/auto.js) and served by /api/i18n.
export const LANGS = [
  { id: "en", name: "English", native: "English" },
  { id: "es", name: "Spanish", native: "Español" },
  { id: "fr", name: "French", native: "Français" },
  { id: "de", name: "German", native: "Deutsch" },
  { id: "pt", name: "Portuguese", native: "Português" },
  { id: "nb", name: "Norwegian", native: "Norsk (bokmål)" },
  { id: "ru", name: "Russian", native: "Русский" },
  { id: "ar", name: "Arabic", native: "العربية", rtl: true },
  { id: "hi", name: "Hindi", native: "हिन्दी" },
  { id: "id", name: "Indonesian", native: "Bahasa Indonesia" },
  { id: "zh", name: "Chinese (Simplified)", native: "简体中文" },
  { id: "ja", name: "Japanese", native: "日本語" }
];
export const LANG_IDS = LANGS.map(l => l.id);
export const validLang = l => (LANG_IDS.includes(l) ? l : null);
export const langInfo = l => LANGS.find(x => x.id === l) || LANGS[0];
export const langName = l => langInfo(l).name;
export const nativeName = l => langInfo(l).native;
export const isRtl = l => !!langInfo(l).rtl;
// Phone or browser languages that mean Norwegian.
export const isNorwegian = s => /^(nb|no|nn)(-|_|$)/i.test(String(s || "").trim());
// A phone or browser language ("pt-BR", "zh-Hans-CN", "in") → one of ours, or null.
export function langOfTag(s) {
  const x = String(s || "").trim().toLowerCase();
  if (!x) return null;
  if (isNorwegian(x)) return "nb";
  const base = x.split(/[-_]/)[0];
  if (base === "in") return "id";
  return LANG_IDS.includes(base) ? base : null;
}
// For Claude: the line that asks for natural writing in this language (empty for English).
export function writeIn(lang) {
  if (!lang || lang === "en" || !validLang(lang)) return "";
  if (lang === "nb") return "natural, everyday Norwegian Bokmål";
  if (lang === "pt") return "natural Portuguese (as spoken in Brazil)";
  if (lang === "zh") return "natural Simplified Chinese";
  return `natural, everyday ${langName(lang)}`;
}

// Runs in <head> before the page draws. Which language to show, in order:
// 1. a choice the person made (Profile → Language), kept on this device as ss-lang;
// 2. a santassecret.space/no link (remembered as ss-lang-hint for this visit only, in sessionStorage, so the rest of the
//    visit stays Norwegian; from 7 Dec 2026 it no longer outlives the visit, and the old lasting hint is removed);
// 3. the phone's or browser's languages: the first one we have wins; English stops the search.
// For any language but English the page is hidden for a moment until it has been translated, so English doesn't flash.
// Arabic is written right to left.
const IDS_JS = JSON.stringify(LANG_IDS);
export const LANG_BOOT = `(function(){try{var L=${IDS_JS},d=document.documentElement,p=location.pathname,l=null,c=null;function ok(x){return L.indexOf(x)>=0}function tag(s){s=String(s||'').toLowerCase();if(/^(nb|no|nn)(-|_|$)/.test(s))return'nb';var b=s.split(/[-_]/)[0];if(b==='in')b='id';return ok(b)?b:null}try{c=localStorage.getItem('ss-lang')}catch(e){}if(ok(c))l=c;try{localStorage.removeItem('ss-lang-hint')}catch(e){}if(!l&&(p==='/no'||p.indexOf('/no/')===0)){l='nb';try{sessionStorage.setItem('ss-lang-hint','nb')}catch(e){}}if(!l){var h=null;try{h=sessionStorage.getItem('ss-lang-hint')}catch(e){}if(ok(h))l=h}if(!l){var n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||''];for(var i=0;i<n.length;i++){var t=tag(n[i]);if(t){l=t;break}}}window.__ssLang=l||'en';if(l&&l!=='en'){d.lang=l==='zh'?'zh-Hans':l;if(l==='ar')d.dir='rtl';d.classList.add('ss-tr');setTimeout(function(){d.classList.remove('ss-tr')},2500)}}catch(e){}})();`;
export const LANG_HIDE_CSS = "html.ss-tr body{visibility:hidden}";

// Client only: the language in use, the person's own choice ("auto" or a language), and changing it.
export function currentLang() {
  if (typeof window === "undefined") return "en";
  return validLang(window.__ssLang) || "en";
}
export function langChoice() {
  try { const c = localStorage.getItem("ss-lang"); return validLang(c) || "auto"; } catch { return "auto"; }
}
// What the phone itself says, ignoring any choice.
export function phoneLang() {
  if (typeof navigator === "undefined") return "en";
  const n = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
  for (const x of n) { const l = langOfTag(x); if (l) return l; }
  return "en";
}
export function setLangChoice(choice) {
  try {
    if (validLang(choice)) localStorage.setItem("ss-lang", choice);
    else { localStorage.removeItem("ss-lang"); if (choice === "auto") { localStorage.removeItem("ss-lang-hint"); sessionStorage.removeItem("ss-lang-hint"); } }
  } catch {}
}
