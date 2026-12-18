// Words that follow a group's type, so only family groups talk about "the family".
// family: "the family", company: "the team", friends and other: "the group".
const WORD = { family: "family", company: "team" };
export const crowd = kind => WORD[kind] || "group";
export const theCrowd = kind => "the " + crowd(kind);
export const yourCrowd = kind => "your " + crowd(kind);
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// "Family games", "Team games", "Group games".
export const gamesTitle = kind => cap(crowd(kind)) + " games";

// A Secret Santa's own group gets a type guessed from its name; anything unclear is "other", never "family".
export function guessKind(name) {
  const n = String(name || "").toLowerCase();
  if (/\b(office|team|work|company|corporate|colleagues?|staff|dept|department|org)\b/.test(n)) return "company";
  if (/\b(family|famil|cousins?|fam|parivar|household|relatives?|grandparents?)\b/.test(n)) return "family";
  if (/\b(friends?|gang|buddies|squad|crew|besties|pals|club|class|batch|alumni|neighbou?rs?|book club)\b/.test(n)) return "friends";
  return "other";
}
