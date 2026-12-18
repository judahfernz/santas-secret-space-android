// Norwegian (Bokmål) wording for every phone notification, for people whose language is Norwegian.
// Same kinds and fill-ins as PUSH in lib/push.js. Never names who someone is buying for.
export const PUSH_NB = {
  drawn: { title: "🎁 Navnene er trukket!", body: "Trykk for å se hvem du skal kjøpe gave til i {{contest}}." },
  ended: { title: "🎉 Den store avsløringen", body: "{{contest}} er over. Se hvem som var hemmelig nisse for hvem." },
  wish_changed: { title: "🎁 Personen din har oppdatert ønskelisten", body: "Se hva som er nytt før du handler." },
  chat_to_giftee: { title: "🤫 Melding fra den hemmelige nissen din", body: "Trykk for å lese og svare. De er anonyme." },
  chat_to_santa: { title: "💬 Personen din har svart", body: "Trykk for å åpne chatten." },
  gift_picked: { title: "✨ Den hemmelige nissen din har valgt gave", body: "Ingen titting!" },
  gift_bought: { title: "🎁 Gaven din er kjøpt!", body: "Den er pakket og venter." },
  hint_request: { title: "🎁 Den hemmelige nissen din vil ha et hint", body: "Legg til noen ønsker, eller la alven foreslå noe." },
  nudge_wishlist: { title: "🎁 Nissen din trenger et hint", body: "Ønskelisten din er tom. Legg til to eller tre ting." },
  nudge_unseen: { title: "🤫 Personen din venter", body: "Navnene er trukket. Trykk for å se hvem du skal kjøpe gave til." },
  group_event: { title: "🎁 {{contest}} har startet", body: "{{group}}: er du med? Bli med med ett trykk." },
  group_chat: { title: "💬 {{group}}", body: "{{who}}: {{preview}}" },
  birthday_member: { title: "🎂 {{person}} har bursdag {{days}}", body: "Se ønskelisten." },
  birthday_relative: { title: "🎂 {{person}} har bursdag {{days}}", body: "På tide å planlegge noe hyggelig." },
  game_reminder: { title: "{{title}}", body: "{{line}}" },
  game_nudge: { title: "{{title}}", body: "{{line}}" },
  question_reminder: { title: "{{title}}", body: "{{line}}" },
  anniversary: { title: "💍 {{couple}} har bryllupsdag {{days}}", body: "{{group}}: på tide å planlegge noe hyggelig." },
  family_digest: { title: "☀️ Uken din i {{group}}", body: "{{headline}}" },
  idea_reminder: { title: "💡 Gaveideene dine til {{person}}", body: "{{occasion}} {{days}}. Du har lagret {{count}}." }
};
