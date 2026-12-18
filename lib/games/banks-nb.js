// Norwegian word lists for groups whose language is Norwegian. Letters a to z only (no æ, ø or å),
// because the game keyboards and answer checks use a to z.

// Daily word: 5-letter Norwegian answers.
export const WORDS_NB = ("nisse gaver kaker julen engel glede fjell kirke lyset stall krans vante hjort ribbe kanel frost kulde treet elgen ulven " +
  "reven salme stuen varme kakao toget bamse dukke spill pakke papir smile kveld dagen tiden glass skole bilen huset sauen torsk epler druer " +
  "sirup boller lefse banan mango piano gitar stolt rolig hvite blank perle krone konge prins slott hytte ovnen skrin kiste tiger uglen spurv " +
  "trost roser storm solen havet elven stein dalen veien broen skier").split(/\s+/).filter(w => /^[a-z]{5}$/.test(w));

// Anagram race: Norwegian festive words, 5 to 10 letters.
export const ANAGRAMS_NB = ["julenisse", "reinsdyr", "stjerne", "kalender", "advent", "julekort", "glitter", "lysene", "pepperkake", "julegran",
  "juletre", "julesang", "marsipan", "kanelbolle", "gavepapir", "julenek", "nissefar", "nisselue", "julemat", "lutefisk", "lefse", "kransekake",
  "sjokolade", "karamell", "mandel", "julekake", "krybbe", "engler", "hyrder", "vinter", "istapp", "vanter", "skjerf", "lysestake", "adventslys",
  "festlig", "familie", "feiring", "pakker", "kjelke", "hjerter", "ribbe", "frost", "kulde"]
  .filter(w => /^[a-z]+$/.test(w) && w.length >= 5 && w.length <= 10);
