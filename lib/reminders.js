import crypto from "crypto";
import { t } from "./i18n";

// Reminder wording that changes every day. The purpose stays the same ("today's game is open", "today's question"),
// but the words fit the moment: a streak on the line, how many of the family already played, who's leading, the last
// door, a weekend. The choice is seeded by person and date, so two people rarely get the same line and nobody gets
// the same line two days running. Nothing here depends on one country: no local festivals, no fixed time zone.

const pickIndex = (seed, n) => crypto.createHash("sha256").update(seed).digest().readUInt32BE(0) % n;
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] == null ? "" : String(v[k])));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// "the family", "the team" or "the group", from the group's type (ctx.groupKind).
const crowdWords = k => { const w = { family: "family", company: "team" }[k] || "group"; return { crowd: w, Crowd: w[0].toUpperCase() + w.slice(1) }; };

// Norwegian: "familien", "teamet" or "gruppen" (and the same with a capital).
const crowdNb = k => { const w = { family: "familien", company: "teamet" }[k] || "gruppen"; return { crowd: w, Crowd: w[0].toUpperCase() + w.slice(1) }; };

// Picks from the most fitting pools first; each pool is a set of variations.
function choose(seed, pools, v, avoid) {
  const usable = pools.filter(p => p.when).map(p => p.lines);
  // Mix the best pool with a general one now and then, so even a long streak doesn't always say "streak".
  const pool = usable.length > 1 && pickIndex(seed + "mix", 4) === 0 ? usable[usable.length - 1] : usable[0];
  let i = pickIndex(seed, pool.length);
  if (avoid != null && pool.length > 1 && fill(pool[i], v) === avoid) i = (i + 1) % pool.length;
  return fill(pool[i], v);
}

// ctx: { first, day, rounds, kind, game, type, icon, streak, played, others, leader, leaderIsMe, weekday (0 = Sunday), freezes }
export function gameReminder(ctx, seed) {
  if (ctx.lang === "nb") return gameReminderNb(ctx, seed);
  const v = { ...ctx, ...crowdWords(ctx.groupKind), unit: ctx.kind === "weekly" ? "week" : "day", door: ctx.kind === "advent" ? "Door" : ctx.kind === "weekly" ? "Week" : "Day" };
  v.streakText = plural(ctx.streak, v.unit, v.unit + "s");
  v.playedText = plural(ctx.played, "person has", "people have");
  const last = ctx.rounds > 1 && ctx.day === ctx.rounds;
  const weekend = ctx.weekday === 0 || ctx.weekday === 6;
  const titles = [
    { when: last, lines: ["🏁 The final {door} is open", "🎉 Last one: {door} {day} of {rounds}", "🏁 One last puzzle in {game}"] },
    { when: ctx.streak >= 3, lines: ["🔥 {streakText} and counting", "🔥 Don’t break the chain, {first}", "🔥 Your streak is still alive"] },
    { when: ctx.played >= 2, lines: ["👀 {played} of the {crowd} have played", "🏃 The {crowd}’s ahead of you", "🎯 Your turn, {first}"] },
    { when: true, lines: ["🎄 {door} {day} is still open", "{icon} {type} is waiting", "⏰ A few hours left for {door} {day}", "🎁 Psst, {first}: {door} {day}", "✨ Two minutes of fun?", "🧩 Today’s puzzle misses you"] }
  ];
  const lines = [
    { when: last, lines: ["The last {type} of {game}. Finish strong; the winner is decided at midnight.", "This is it: {door} {day} of {rounds}. Every point counts now.", "Final round. {leaderLine}"] },
    { when: ctx.streak >= 2, lines: ["Your {streakText} streak ends at midnight unless you play. Two minutes keeps it going.", "{streakText} in a row. Keep it alive with today’s {type}.", "Streaks like yours don’t happen by accident. Today’s {type} is waiting.", "You haven’t missed a {unit} yet. Don’t start now 🔥"] },
    { when: ctx.played >= 1 && !ctx.leaderIsMe && ctx.leader, lines: ["{playedText} played today and {leader} is in front. Still time to catch up.", "{leader} is leading {game}. A good {type} tonight could change that.", "{playedText} already cracked today’s {type}. Your turn!"] },
    { when: ctx.played === 0, lines: ["Nobody has solved today’s {type} yet. First one in gets the bragging rights.", "The whole {crowd} is still on today’s {type}. Get there first?", "Fresh puzzle, no scores yet. Set the bar for everyone."] },
    { when: ctx.leaderIsMe, lines: ["You’re top of {game}. Today’s {type} keeps you there.", "Leaders don’t skip a day 👑 Today’s {type} is open."] },
    { when: weekend, lines: ["A slow weekend moment? Today’s {type} takes about two minutes.", "Weekend puzzle with your coffee or tea? {door} {day} is open."] },
    { when: true, lines: ["Today’s {icon} {type} closes at midnight. It takes about two minutes.", "{door} {day} of {game} is open. Peek inside? 🎁", "A quick {type} before bed? Your {crowd}’s scores are waiting.", "Your daily two-minute puzzle in {game} is still open."] }
  ];
  v.leaderLine = ctx.leader ? (ctx.leaderIsMe ? "You’re in the lead." : `${ctx.leader} is in the lead.`) : "Anyone can still win.";
  return { title: choose(seed + "t", titles, v), line: choose(seed + "l", lines, v) };
}

// Someone in the group tapped "Nudge". ctx: { who, type, icon, game, day, door }
export function nudgeLine(ctx, seed) {
  if (ctx.lang === "nb") {
    const v = { ...ctx, type: t(ctx.type, "nb"), door: t(ctx.door, "nb") };
    const titles = [{ when: true, lines: ["👋 {who} puffet på deg", "🎄 {who} venter på deg", "👀 {who} vil se poengsummen din", "🔔 Et puff fra {who}"] }];
    const lines = [{ when: true, lines: ["Dagens {icon} {type} er åpen i {game}.", "{who} har allerede spilt dagens {type}. Din tur!", "To minutter, én {type}, og {who} slutter å puffe 😉", "{game}, {door} {day}: kom og spill."] }];
    return { title: choose(seed + "t", titles, v), line: choose(seed + "l", lines, v) };
  }
  const v = { ...ctx };
  const titles = [{ when: true, lines: ["👋 {who} nudged you", "🎄 {who} is waiting for you", "👀 {who} wants to see your score", "🔔 A nudge from {who}"] }];
  const lines = [{ when: true, lines: ["Today’s {icon} {type} is open in {game}.", "{who} already played today’s {type}. Your move!", "Two minutes, one {type}, and {who} stops nudging 😉", "{game}, {door} {day}: come and play."] }];
  return { title: choose(seed + "t", titles, v), line: choose(seed + "l", lines, v) };
}

// Today's question in a group. ctx: { group, question, answered (how many), first }
export function questionReminder(ctx, seed) {
  if (ctx.lang === "nb") {
    const v = { ...ctx, ...crowdNb(ctx.groupKind), answeredText: `${ctx.answered} ${ctx.answered === 1 ? "person" : "personer"}` };
    const titles = [
      { when: ctx.answered >= 2, lines: ["💬 {answered} i {crowd} har svart i dag", "👀 {answeredText} har svart i {group}", "💬 Vil du se hva alle svarte?"] },
      { when: true, lines: ["💬 Dagens spørsmål i {group}", "🤔 Et spørsmål til deg, {first}", "💬 {Crowd} vil gjerne vite"] }
    ];
    const lines = [{ when: true, lines: ["«{question}» Svar for å se deres.", "«{question}»", "Én linje holder: «{question}»", "«{question}» Svarene blir i {group}."] }];
    return { title: choose(seed + "t", titles, v), line: choose(seed + "l", lines, v) };
  }
  const v = { ...ctx, ...crowdWords(ctx.groupKind), answeredText: plural(ctx.answered, "person", "people") };
  const titles = [
    { when: ctx.answered >= 2, lines: ["💬 {answered} of the {crowd} answered today", "👀 {answeredText} answered in {group}", "💬 See what everyone said?"] },
    { when: true, lines: ["💬 Today’s question in {group}", "🤔 A question for you, {first}", "💬 Your {crowd} wants to know"] }
  ];
  const lines = [{ when: true, lines: ["“{question}” Answer to see theirs.", "“{question}”", "One line is enough: “{question}”", "“{question}” Answers stay inside {group}."] }];
  return { title: choose(seed + "t", titles, v), line: choose(seed + "l", lines, v) };
}

// The evening game reminder in Norwegian: the same moments, written in Norwegian.
function gameReminderNb(ctx, seed) {
  const unit = ctx.kind === "weekly" ? ["uke", "uker"] : ["dag", "dager"];
  const v = { ...ctx, ...crowdNb(ctx.groupKind), type: t(ctx.type, "nb"), unit: unit[0], door: ctx.kind === "advent" ? "Luke" : ctx.kind === "weekly" ? "Uke" : "Dag" };
  v.streakText = `${ctx.streak} ${ctx.streak === 1 ? unit[0] : unit[1]}`;
  v.playedText = `${ctx.played} ${ctx.played === 1 ? "person har" : "personer har"}`;
  const last = ctx.rounds > 1 && ctx.day === ctx.rounds;
  const weekend = ctx.weekday === 0 || ctx.weekday === 6;
  v.leaderLine = ctx.leader ? (ctx.leaderIsMe ? "Du leder." : `${ctx.leader} leder.`) : "Alle kan fortsatt vinne.";
  const titles = [
    { when: last, lines: ["🏁 Siste {door} er åpen", "🎉 Den siste: {door} {day} av {rounds}", "🏁 Én siste oppgave i {game}"] },
    { when: ctx.streak >= 3, lines: ["🔥 {streakText} på rad", "🔥 Ikke bryt rekka, {first}", "🔥 Rekka di lever fortsatt"] },
    { when: ctx.played >= 2, lines: ["👀 {played} i {crowd} har spilt", "🏃 {Crowd} er foran deg", "🎯 Din tur, {first}"] },
    { when: true, lines: ["🎄 {door} {day} er fortsatt åpen", "{icon} {type} venter", "⏰ Noen timer igjen av {door} {day}", "🎁 Psst, {first}: {door} {day}", "✨ To minutter med moro?", "🧩 Dagens oppgave savner deg"] }
  ];
  const lines = [
    { when: last, lines: ["Den siste {type} i {game}. Avslutt sterkt; vinneren kåres ved midnatt.", "Nå gjelder det: {door} {day} av {rounds}. Hvert poeng teller.", "Siste runde. {leaderLine}"] },
    { when: ctx.streak >= 2, lines: ["Rekka di på {streakText} slutter ved midnatt hvis du ikke spiller. To minutter holder den i live.", "{streakText} på rad. Hold det gående med dagens {type}.", "En rekke som din kommer ikke av seg selv. Dagens {type} venter.", "Du har ikke gått glipp av en eneste {unit} ennå. Ikke begynn nå 🔥"] },
    { when: ctx.played >= 1 && !ctx.leaderIsMe && ctx.leader, lines: ["{playedText} spilt i dag, og {leader} leder. Fortsatt tid til å ta igjen.", "{leader} leder {game}. En god {type} i kveld kan endre det.", "{playedText} allerede løst dagens {type}. Din tur!"] },
    { when: ctx.played === 0, lines: ["Ingen har løst dagens {type} ennå. Den første får skryte.", "Hele {crowd} står fortsatt på dagens {type}. Bli den første?", "Ny oppgave, ingen poeng ennå. Sett listen for alle."] },
    { when: ctx.leaderIsMe, lines: ["Du ligger på topp i {game}. Dagens {type} holder deg der.", "Ledere hopper ikke over en dag 👑 Dagens {type} er åpen."] },
    { when: weekend, lines: ["Et rolig øyeblikk i helgen? Dagens {type} tar rundt to minutter.", "Helgeoppgave til kaffen eller teen? {door} {day} er åpen."] },
    { when: true, lines: ["Dagens {icon} {type} stenger ved midnatt. Den tar rundt to minutter.", "{door} {day} i {game} er åpen. Ta en titt? 🎁", "En rask {type} før leggetid? Poengene til {crowd} venter.", "Den daglige oppgaven din i {game} er fortsatt åpen."] }
  ];
  return { title: choose(seed + "t", titles, v), line: choose(seed + "l", lines, v) };
}
