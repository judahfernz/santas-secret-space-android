// Norwegian (Bokmål) wording for every email, used for people whose language is Norwegian.
// Same keys and fill-ins as lib/templates.js. The super organizer's edits under Emails change the English wording;
// Norwegian readers get this wording.
const OFF = "Du kan slå av disse e-postene under «Oppdateringer» på profilen din.";

export const NB = {
  login: { subject: "🎄 {{code}} er koden din til Santa’s Secret Space", heading: "", body: "Ho ho ho! Her er koden for å bekrefte e-postadressen din:", button: "Bekreft e-posten min",
    after: "Skriv den inn på siden du kom fra, eller trykk på knappen på samme enhet. Koden og lenken virker én gang og utløper om 30 minutter. Har du ikke bedt om dette, kan du se bort fra e-posten." },
  drawn: { subject: "🎁 Hemmelig nisse: du skal kjøpe gave til {{recipient}}!", heading: "", body: "Hei {{name}},\n\nNavnene i **{{contest}}** er trukket. Du er hemmelig nisse for:", button: "Se ønskelisten og gaveideer", after: "Hysj! Hold det hemmelig. 🤫" },
  ended: { subject: "🎉 Den store avsløringen: {{contest}}", heading: "", body: "Hei {{name}},\n\n**{{contest}}** er over. Her ser du hvem som var hemmelig nisse for hvem:", button: "Se det på Santa’s Secret Space", after: "Takk for at du var med, og god jul! 🎄" },
  wish_changed: { subject: "🎁 {{who}} har oppdatert ønskelisten sin", heading: "{{who}} har oppdatert ønskelisten sin", body: "Gode nyheter for gavehandelen i «{{contest}}»: {{who}} har endret ønskelisten eller hva de liker.", button: "Se hva som er nytt", after: OFF },
  chat_to_giftee: { subject: "🤫 Den hemmelige nissen din har sendt deg en melding", heading: "Du har en melding fra den hemmelige nissen din", body: "Noen i «{{contest}}» har et spørsmål til deg. De er selvfølgelig anonyme.", button: "Les og svar", after: OFF },
  chat_to_santa: { subject: "💬 {{who}} svarte i nissechatten", heading: "{{who}} svarte deg", body: "{{who}} har svart på meldingen din i «{{contest}}».", button: "Åpne chatten", after: OFF },
  gift_picked: { subject: "✨ Den hemmelige nissen din har valgt gaven din", heading: "Den hemmelige nissen din har en idé", body: "Den hemmelige nissen din i «{{contest}}» har bestemt seg for hva du skal få.", button: "Åpne hemmelig nisse", after: OFF },
  gift_bought: { subject: "🎁 Den hemmelige nissen din har kjøpt gaven din!", heading: "Gaven din er pakket og venter", body: "Den hemmelige nissen din i «{{contest}}» har kjøpt gaven din. Ingen titting før gaveutvekslingen!", button: "Åpne hemmelig nisse", after: OFF },
  hint_request: { subject: "🎁 Den hemmelige nissen din vil gjerne ha et hint", heading: "Den hemmelige nissen din trenger et hint", body: "Den hemmelige nissen din i «{{contest}}» handler til deg, men ønskelisten din er tom.\n\nLegg til to eller tre ting du ønsker deg. Usikker på hva du skal be om? Trykk på **Hjelp meg å lage listen** så foreslår nissens alv noe.", button: "Legg til noen ønsker", after: OFF },
  nudge_wishlist: { subject: "🎁 Hjelp den hemmelige nissen din, {{who}}", heading: "Den hemmelige nissen din trenger et hint", body: "Ønskelisten din i «{{contest}}» er tom. Legg til to eller tre ting du ønsker deg, så nissen din slipper å gjette.", button: "Legg til noen ønsker", after: OFF },
  nudge_unseen: { subject: "🤫 Har du sett hvem du skal kjøpe gave til, {{who}}?", heading: "Personen din venter", body: "Navnene i «{{contest}}» er trukket, og du har ikke sett ennå. Se hvem du skal kjøpe gave til, og se ønskelisten deres.", button: "Vis personen min", after: OFF },
  group_invite: { subject: "🎄 {{inviter}} har invitert deg til {{group}}", heading: "Bli med i {{group}}", body: "{{inviter}} har invitert deg til gruppen sin for hemmelig nisse.\n\nNår du er med, får du beskjed om hver nissetrekning gruppen arrangerer, og ser alles ønskelister og bursdager.\n\nDenne lenken er bare til deg.", button: "Bli med i gruppen", after: OFF },
  group_event: { subject: "🎁 {{contest}} har startet. Er du med?", heading: "{{contest}} er i gang!", body: "{{admin}} har startet en ny hemmelig nisse i {{group}}.\n\nBudsjett: {{budget}}.\n\nTrykk nedenfor og bli med med ett trykk.", button: "Jeg er med", after: OFF },
  group_chat: { subject: "💬 {{who}} skrev i {{group}}", heading: "Nye meldinger i {{group}}", body: "**{{who}}**: «{{preview}}»", button: "Åpne gruppechatten", after: OFF },
  birthday_member: { subject: "🎂 {{person}} har bursdag {{when}}", heading: "{{person}} har snart bursdag", body: "{{fullname}} i {{group}} har bursdag {{when}}, {{days}}.\n\nØnskelisten er bare ett trykk unna.", button: "Se ønskelisten til {{person}}", after: OFF },
  birthday_relative: { subject: "🎂 {{person}} har bursdag {{when}}", heading: "{{person}} har snart bursdag", body: "{{fullname}} i {{group}} har bursdag {{when}}, {{days}}.\n\nPå tide å planlegge noe hyggelig.", button: "Åpne familiekalenderen", after: OFF },
  anniversary: { subject: "💍 {{couple}} har bryllupsdag {{when}}", heading: "En bryllupsdag nærmer seg", body: "{{couple}} i {{group}} feirer bryllupsdag {{when}}, {{days}}.\n\nEt kort, en telefon eller en liten overraskelse betyr mye.", button: "Åpne {{group}}", after: OFF },
  family_digest: { subject: "☀️ Uken din i {{group}}", heading: "Uken din i {{group}}", body: "Hei {{name}}, her er det som skjedde denne uken:\n\n{{summary}}", button: "Åpne {{group}}", after: OFF },
  idea_reminder: { subject: "💡 Gaveideene dine til {{person}}", heading: "{{person}} har {{occasion}} {{days}}", body: "Du har lagret {{count}} til {{person}}. Bare du kan se dem:\n\n{{ideas}}", button: "Se ønskelisten til {{person}} også", after: OFF }
};

// Fixed parts of every email.
export const NB_LABELS = {
  budget: "Budsjett", exchange: "Gaveutveksling", rules: "Husregler", santa: "Nisse", boughtFor: "Kjøpte til",
  code: "Koden din er", open: "Åpne Santa’s Secret Space", footer: "Laget med kjærlighet, glitter og litt alvemagi"
};

// Fill-ins written in English on the server ("9 December", "in 8 days", "birthday"), in Norwegian.
const MONTHS = { January: "januar", February: "februar", March: "mars", April: "april", May: "mai", June: "juni", July: "juli", August: "august",
  September: "september", October: "oktober", November: "november", December: "desember",
  Jan: "jan.", Feb: "feb.", Mar: "mar.", Apr: "apr.", Jun: "jun.", Jul: "jul.", Aug: "aug.", Sep: "sep.", Oct: "okt.", Nov: "nov.", Dec: "des." };
export function nbVar(v, t) {
  if (v == null) return v;
  let s = String(v);
  // Several lines (the weekly digest, saved ideas): each line on its own.
  if (s.includes("\n")) return s.split("\n").map(l => nbVar(l, t)).join("\n");
  const whole = t(s, "nb");
  if (whole !== s) return whole;
  s = s.replace(/\b(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (_, d, m) => `${d}. ${MONTHS[m]}`);
  s = s.replace(/^in (\d+) days?$/, (_, n) => `om ${n} ${n === "1" ? "dag" : "dager"}`).replace(/^today$/, "i dag").replace(/^tomorrow$/, "i morgen");
  s = s.replace(/^(\d+) ideas?$/, (_, n) => `${n} ${n === "1" ? "idé" : "ideer"}`);
  if (s === "birthday") s = "bursdag"; else if (s === "anniversary") s = "bryllupsdag";
  return s;
}
