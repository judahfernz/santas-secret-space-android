// What a shared game link may show to anyone who has it: the game's name, its group's name (already public in
// group link previews), its format, where it's up to and how many people play. Never who plays or their scores.
import { sql } from "./db";
import { ensureGroupTables, groupBySlug } from "./groups";
import { ensureGameTables } from "./games/db";
import { TYPES, localNow, roundDate, seriesOver, addDays } from "./games/engine";

const FAMILY_TZ = "Asia/Kolkata";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortDate = iso => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
export const hourWords = h => (h === 0 ? "midnight" : h === 12 ? "noon" : h < 12 ? `${h} am` : `${h - 12} pm`);
const NOUN = { advent: ["door", "doors"], weekly: ["week", "weeks"], once: ["game", "games"] };
const FORMAT = { advent: "Advent calendar", weekly: "Weekly puzzle", once: "One-off challenge" };

// Loads one game, checked against the group in the link. Returns null if it doesn't exist or isn't in that group.
export async function gameShareInfo(groupSlug, id, now = new Date()) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return null;
  await ensureGroupTables(); await ensureGameTables();
  const s = (await sql`SELECT * FROM game_series WHERE id = ${id}`)[0];
  if (!s) return null;
  const g = groupSlug ? await groupBySlug(groupSlug) : (await sql`SELECT g.*, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS slug FROM groups g WHERE g.id = ${s.group_id} AND g.deleted_at IS NULL`)[0];
  if (!g || String(g.id) !== String(s.group_id)) return null;
  const players = (await sql`SELECT count(DISTINCT user_id)::int AS n FROM game_plays WHERE series_id = ${s.id} AND finished_at IS NOT NULL`)[0].n;
  const today = localNow(FAMILY_TZ, now).date;
  const lineup = Array.isArray(s.lineup) ? s.lineup : [];
  const end = roundDate(s, s.rounds);
  let day = 0;
  for (let d = 1; d <= s.rounds; d++) if (roundDate(s, d) <= today) day = d;
  const status = s.cancelled_at ? "cancelled" : seriesOver(s, now) || today > end ? "over" : today < s.start_date ? "upcoming" : "live";
  const todayType = status === "live" && roundDate(s, day) === today ? lineup[day - 1] : null;
  return {
    id: s.id, name: s.name, group: g.name, groupSlug: g.slug, kind: FORMAT[s.kind] ? s.kind : "advent",
    rounds: s.rounds, start: s.start_date, end, openHour: s.open_hour, status, day, todayType,
    types: [...new Set(lineup)].filter(t => TYPES[t]), players
  };
}

// One line on where the game is up to, in the same words everywhere (preview text and picture).
export function statusLine(i) {
  const [one, many] = NOUN[i.kind] || NOUN.advent;
  if (i.status === "cancelled") return "This game was cancelled";
  if (i.status === "over") return "Finished. Open it to see who won";
  if (i.status === "upcoming") return `Starts ${shortDate(i.start)}, opens at ${hourWords(i.openHour)}`;
  if (i.kind === "once") return i.todayType ? `Today’s the day: ${TYPES[i.todayType].name}` : `On ${shortDate(i.start)}`;
  const which = i.kind === "advent" ? `Door ${i.day} of ${i.rounds}` : `Week ${i.day} of ${i.rounds}`;
  return i.todayType ? `${which} opens today: ${TYPES[i.todayType].name}` : `${which}. Next ${one} soon`;
}

export function formatLine(i) {
  const [one, many] = NOUN[i.kind] || NOUN.advent;
  return i.kind === "once" ? FORMAT.once : `${FORMAT[i.kind]}, ${i.rounds} ${i.rounds === 1 ? one : many}`;
}

// "trivia, the daily word, Mini Sudoku and more"
export function typesPhrase(types) {
  const n = types.map(t => ({ trivia: "trivia", word: "the daily word", anagram: "anagram races", sudoku: "Mini Sudoku", number: "number puzzles", odd: "odd one out" }[t])).filter(Boolean);
  if (!n.length) return "quick daily puzzles";
  if (n.length <= 2) return n.join(" and ");
  return `${n.slice(0, 3).join(", ")}${n.length > 3 ? " and more" : ""}`;
}

export const FORMAT_NAMES = FORMAT;
export { addDays };
