import { sql, firstName } from "./db";
import { sendEmail } from "./email";
import { tmail } from "./templates";
import { pushTo, pushable } from "./push";
import { markAi, claudeFetch, MODELS, aiAllowed } from "./ai";
import { localNow, addDays, validTz, rngFor, roundDate, roundState, TYPES } from "./games/engine";
import { daysUntil, ensureGroupTables, canCare } from "./groups";
import { anniversariesFor, coupleDate } from "./anniversary";
import { gameReminder, questionReminder } from "./reminders";
import { userLang, groupLang } from "./langstore";
import { t as tr } from "./i18n";
import { ensureCountry } from "./country";

// Everyday features for groups: the question of the day, family stories, occasions the group celebrates,
// private gift-idea notes, "on this day" memories, and the reminders and Sunday digest that go with them.
// New tables only; nothing existing is changed. Nothing is tied to one country.
let ready;
export function ensureDailyTables() {
  if (!ready) ready = (async () => {
    await ensureGroupTables();
    // Each person's time zone, as last seen by their phone, so reminders arrive in their evening, not ours.
    await sql`CREATE TABLE IF NOT EXISTS user_tz (user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, tz text NOT NULL, at timestamptz NOT NULL DEFAULT now())`;
    // Question of the day is off unless a group admin turns it on (from 7 Dec 2026). New optional field; empty = off.
    await sql`ALTER TABLE groups ADD COLUMN IF NOT EXISTS qotd boolean`;
    await sql`CREATE TABLE IF NOT EXISTS group_questions (
      id bigserial PRIMARY KEY,
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      day text NOT NULL,
      kind text NOT NULL DEFAULT 'question',
      text text NOT NULL,
      source text NOT NULL DEFAULT 'bank',
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (group_id, day)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS group_answers (
      id bigserial PRIMARY KEY,
      question_id bigint NOT NULL REFERENCES group_questions(id) ON DELETE CASCADE,
      group_id uuid NOT NULL,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      person_id uuid,
      body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    await sql`CREATE INDEX IF NOT EXISTS group_answers_q ON group_answers (question_id)`;
    await sql`CREATE TABLE IF NOT EXISTS group_occasions (
      id bigserial PRIMARY KEY,
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      key text NOT NULL,
      name text NOT NULL,
      emoji text NOT NULL DEFAULT '🎉',
      month int, day int,
      dates jsonb NOT NULL DEFAULT '{}',
      added_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS gift_notes (
      id bigserial PRIMARY KEY,
      author_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject text NOT NULL,
      body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS game_nudges (
      id bigserial PRIMARY KEY,
      series_id uuid NOT NULL,
      day int NOT NULL,
      from_id uuid NOT NULL,
      to_id uuid NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (series_id, day, from_id, to_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS daily_log (
      id bigserial PRIMARY KEY,
      group_id uuid, user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
export const dlog = (groupId, userId, action, detail = {}) =>
  sql`INSERT INTO daily_log (group_id, user_id, action, detail) VALUES (${groupId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

// Remembers the time zone a person's phone reports (at most once an hour).
export async function rememberTz(userId, tz) {
  if (!userId || !tz || !validTz(tz)) return;
  await ensureDailyTables();
  await sql`INSERT INTO user_tz (user_id, tz, at) VALUES (${userId}, ${tz}, now())
            ON CONFLICT (user_id) DO UPDATE SET tz = EXCLUDED.tz, at = now() WHERE user_tz.tz <> EXCLUDED.tz OR user_tz.at < now() - interval '1 hour'`;
}
const HOME = "Asia/Kolkata";
async function tzOf(ids) {
  if (!ids.length) return {};
  const rows = await sql`SELECT user_id, tz FROM user_tz WHERE user_id = ANY(${ids})`;
  return Object.fromEntries(rows.map(r => [String(r.user_id), r.tz]));
}

// ---------- Question of the day and family stories ----------
// Warm, simple questions that work in any country and for any age. Claude writes fresh ones when it's available.
const QUESTIONS = [
  "What’s a smell that takes you straight back to childhood?", "What’s the best meal you’ve had this year?", "Which song always gets you dancing?",
  "What’s something small that made you smile this week?", "If you could live anywhere for a month, where would it be?", "What’s your go-to comfort food?",
  "What’s a skill you’d love to learn?", "Who was your favourite teacher, and why?", "What’s the best gift you’ve ever received?",
  "What’s a film you could watch again and again?", "Tea or coffee, and how do you take it?", "What’s your favourite way to spend a lazy morning?",
  "What was your first job?", "What’s a family tradition you’d never give up?", "If you could have any superpower for a day, what would it be?",
  "What’s the funniest thing a child in the family has said?", "Which book would you hand to everyone here?", "What’s your favourite season, and why?",
  "Sweet or savoury breakfast?", "What’s a place you visited that surprised you?", "What did you want to be when you grew up?",
  "What’s the best advice you’ve ever been given?", "What’s one thing on your bucket list?", "Which board game or card game do you always win?",
  "What’s your hidden talent?", "Which dish do you cook best?", "What’s a holiday memory you’ll never forget?",
  "If you opened a shop, what would it sell?", "What’s the last thing that made you laugh out loud?", "Which animal would you be, and why?",
  "Early bird or night owl?", "What’s a gift you’ve given that you’re proud of?", "What would your perfect day off look like?",
  "What’s your favourite photo of the family, and what’s the story behind it?", "What’s something you’re looking forward to?",
  "Which three things would you take to a desert island?", "What was your favourite toy as a child?", "What’s a word or phrase only our family uses?",
  "What’s the kindest thing a stranger has done for you?", "Mountains, beach or city?", "What’s a small luxury you love?",
  "Which year of your life would you relive?", "What’s your favourite thing about this time of year?", "What’s a song that reminds you of someone here?",
  "If you could have dinner with anyone, who would it be?", "What’s the most useful thing you own?", "What’s your proudest moment this year?",
  "What’s a food you hated as a child but love now?", "What made you smile today?", "What’s one thing everyone here should try at least once?"
];
const STORIES = [
  "Tell us about the house you grew up in.", "How did you meet your best friend?", "What was school like when you were young?",
  "Tell us about your first job and your first pay.", "What’s a family recipe, and who taught it to you?", "Tell us about a trip that changed you.",
  "What was your wedding day like, or a big day you’ll never forget?", "What games did you play as a child?", "Who in the family do you take after, and how?",
  "What’s the bravest thing you’ve ever done?", "Tell us about your grandparents.", "What was the first film you saw in a cinema?",
  "What’s a mistake that taught you something important?", "Tell us about a time the whole family was together.", "What did a normal Sunday look like when you were ten?",
  "What’s a piece of music that means a lot to you, and why?", "Tell us about a pet you loved.", "What’s something you wish you’d asked your parents?",
  "What was the first thing you bought with your own money?", "Tell us about a celebration you remember from childhood.", "What’s a lesson you’d pass on to the youngest here?",
  "How has the place you grew up changed?", "Tell us about a friend you’ve kept for a lifetime.", "What did your family do for fun when you were little?"
];
// Family groups get a story prompt once a week (Sunday, by each person's own date): answer for yourself or for a
// relative you look after, like a grandparent who isn't on the app. The answers build a family story book.
const isStoryDay = (g, day) => (g.kind || "family") === "family" && new Date(day + "T12:00:00Z").getUTCDay() === 0;

async function claudeQuestion(g, kind, recent, lang = "en") {
  if (!aiAllowed("daily")) return null; // 11 Dec 2026: built-in questions only, no Claude
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const who = { family: "a family", company: "colleagues at work", friends: "a group of friends" }[g.kind || "family"] || "a group";
  const ask = kind === "story"
    ? `Write one warm storytelling prompt for ${who} who use a private app together. Older relatives answer it with a memory (one to five sentences). It should invite a personal memory, work for people in any country and culture, and avoid religion, politics, money, health and anything sad or sensitive.`
    : `Write one fun "question of the day" for ${who} who use a private app together. Everyone answers in one line${(g.kind || "family") === "family" ? ", from children to grandparents" : ""}. It must work for people in any country and culture, avoid local holidays, religion, politics, money, health and anything sensitive, and be easy to answer.`;
  const res = await claudeFetch("daily", {
    method: "POST", signal: AbortSignal.timeout(15000),
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELS.daily(), max_tokens: 200,
      messages: [{ role: "user", content: `${ask}${lang === "nb" ? "\nWrite it in natural, everyday Norwegian Bokmål, the way a Norwegian would ask it (not translated English)." : ""}\nDon't repeat any of these:\n${recent.slice(0, 40).map(q => "- " + q).join("\n")}\nReply with JSON only: {"q":"the question"}` }] })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { if ([401, 403].includes(res.status)) await markAi(false).catch(() => {}); return null; }
  const text = (data.content || []).filter(x => x.type === "text").map(x => x.text).join("");
  const q = String(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)).q || "").trim().slice(0, 200);
  return q.length > 8 ? q : null;
}

// Today's question for a group, by the viewer's own date. Made the first time anyone opens it that day, then shared.
export async function questionFor(g, day) {
  await ensureDailyTables();
  const have = (await sql`SELECT * FROM group_questions WHERE group_id = ${g.id} AND day = ${day}`)[0];
  if (have) return have;
  const kind = isStoryDay(g, day) ? "story" : "question";
  const recent = (await sql`SELECT text FROM group_questions WHERE group_id = ${g.id} ORDER BY day DESC LIMIT 60`).map(r => r.text);
  // In the group's language (set by its admins, or the language most members use).
  const lang = await groupLang(g.id);
  let text = await claudeQuestion(g, kind, recent, lang).catch(() => null), source = "claude";
  if (!text) {
    // Only family groups get questions that mention the family.
    const all = (kind === "story" ? STORIES : QUESTIONS).filter(q => (g.kind || "family") === "family" || !/famil/i.test(q));
    const bank = all.filter(q => !recent.includes(lang === "nb" ? tr(q, "nb") : q));
    const list = bank.length ? bank : all;
    text = list[Math.floor(rngFor(g.id, day, kind)() * list.length)]; source = "bank";
    if (lang === "nb") text = tr(text, "nb");
  }
  await sql`INSERT INTO group_questions (group_id, day, kind, text, source) VALUES (${g.id}, ${day}, ${kind}, ${text}, ${source}) ON CONFLICT (group_id, day) DO NOTHING`;
  return (await sql`SELECT * FROM group_questions WHERE group_id = ${g.id} AND day = ${day}`)[0];
}

// Latest answer per person (members answer for themselves; carers can answer a story for a relative). Changes are kept.
async function answersOf(questionIds) {
  if (!questionIds.length) return [];
  return sql`SELECT DISTINCT ON (a.question_id, a.user_id, COALESCE(a.person_id::text, '')) a.id, a.question_id, a.user_id, a.person_id, a.body, a.created_at,
      u.name AS user_name, p.name AS person_name
    FROM group_answers a JOIN users u ON u.id = a.user_id LEFT JOIN group_people p ON p.id = a.person_id
    WHERE a.question_id = ANY(${questionIds}) AND a.removed_at IS NULL
    ORDER BY a.question_id, a.user_id, COALESCE(a.person_id::text, ''), a.id DESC`;
}
const shapeAnswer = (a, meId) => ({ id: String(a.id), who: a.person_name || a.user_name || "Someone", by: a.person_id ? firstName(a.user_name) : null,
  personId: a.person_id, isMe: !a.person_id && String(a.user_id) === String(meId), mine: String(a.user_id) === String(meId), body: a.body, at: a.created_at });

// ---------- Occasions ----------
// A catalogue of celebrations from around the world. Each group picks the ones it celebrates; nothing is assumed
// from one country. Fixed dates and rules (like "second Sunday in May") are worked out every year. Dates that move
// with lunar or religious calendars are set by a group admin for each year, because they differ by place and tradition.
export const OCCASIONS = {
  new_year: { name: "New Year", emoji: "🎆", fixed: [1, 1] },
  lunar_new_year: { name: "Lunar New Year", emoji: "🧧", movable: true, countries: ["CN", "HK", "TW", "SG", "MY", "VN", "KR", "ID"] },
  valentines: { name: "Valentine’s Day", emoji: "💝", fixed: [2, 14] },
  womens_day: { name: "International Women’s Day", emoji: "🌷", fixed: [3, 8] },
  holi: { name: "Holi", emoji: "🎨", movable: true, countries: ["IN", "NP"] },
  nowruz: { name: "Nowruz", emoji: "🌱", movable: true, countries: ["IR", "AF", "AZ", "TJ", "UZ", "KZ"] },
  eid_fitr: { name: "Eid al-Fitr", emoji: "🌙", movable: true, countries: ["AE", "SA", "QA", "KW", "BH", "OM", "EG", "JO", "TR", "PK", "BD", "ID", "MY", "MA", "NG"] },
  mothering_sunday: { name: "Mothering Sunday", emoji: "💐", rule: "easter-21", countries: ["GB", "IE"] },
  easter: { name: "Easter", emoji: "🐣", rule: "easter", countries: ["GB", "IE", "US", "CA", "AU", "NZ", "DE", "FR", "IT", "ES", "NL", "PH", "BR", "MX", "ZA", "PL", "PT"] },
  vesak: { name: "Vesak", emoji: "🪷", movable: true, countries: ["LK", "TH", "MM", "KH", "LA", "SG", "MY"] },
  mothers_day: { name: "Mother’s Day", emoji: "💐", rule: [5, 0, 2] },
  eid_adha: { name: "Eid al-Adha", emoji: "🐑", movable: true, countries: ["AE", "SA", "QA", "KW", "BH", "OM", "EG", "JO", "TR", "PK", "BD", "ID", "MY", "MA", "NG"] },
  fathers_day: { name: "Father’s Day", emoji: "👔", rule: [6, 0, 3] },
  christmas_july: { name: "Christmas in July", emoji: "☀️", fixed: [7, 25] },
  friendship_day: { name: "Friendship Day", emoji: "🤝", fixed: [7, 30] },
  raksha_bandhan: { name: "Raksha Bandhan", emoji: "🪢", movable: true, countries: ["IN", "NP"] },
  grandparents_day: { name: "Grandparents’ Day", emoji: "👵", movable: true },
  mid_autumn: { name: "Mid-Autumn Festival", emoji: "🥮", movable: true, countries: ["CN", "HK", "TW", "SG", "MY", "VN"] },
  rosh_hashanah: { name: "Rosh Hashanah", emoji: "🍎", movable: true, countries: ["IL"] },
  thanksgiving_ca: { name: "Thanksgiving (Canada)", emoji: "🍂", rule: [10, 1, 2], countries: ["CA"] },
  navratri: { name: "Navratri / Durga Puja", emoji: "🪔", movable: true, countries: ["IN", "NP", "BD"] },
  diwali: { name: "Diwali", emoji: "🪔", movable: true, countries: ["IN", "NP", "SG", "MY", "LK", "MU", "FJ", "TT", "GY"] },
  halloween: { name: "Halloween", emoji: "🎃", fixed: [10, 31], countries: ["US", "CA", "GB", "IE"] },
  thanksgiving_us: { name: "Thanksgiving (US)", emoji: "🦃", rule: [11, 4, 4], countries: ["US"] },
  hanukkah: { name: "Hanukkah", emoji: "🕎", movable: true, countries: ["IL", "US"] },
  christmas: { name: "Christmas", emoji: "🎄", fixed: [12, 25] }
};
const UNIVERSAL = ["christmas", "new_year", "mothers_day", "fathers_day", "valentines", "christmas_july"];

function easter(y) { // Anonymous Gregorian algorithm
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function nthWeekday(y, month, weekday, n) {
  const firstDay = new Date(Date.UTC(y, month - 1, 1)).getUTCDay();
  const d = 1 + ((weekday - firstDay + 7) % 7) + (n - 1) * 7;
  return `${y}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
const iso = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
// The date of an occasion in a given year, or null if an admin hasn't set it for that year.
function dateIn(o, y) {
  const c = OCCASIONS[o.key] || {};
  if (o.month && o.day) return iso(y, o.month, o.day);          // a custom date that repeats every year
  if (c.fixed) return iso(y, c.fixed[0], c.fixed[1]);
  if (c.rule === "easter") return easter(y);
  if (c.rule === "easter-21") return addDays(easter(y), -21);
  if (Array.isArray(c.rule)) return nthWeekday(y, c.rule[0], c.rule[1], c.rule[2]);
  return (o.dates || {})[String(y)] || null;
}
// The next date on or after "today" (YYYY-MM-DD), with how many days away.
export function nextDate(o, today) {
  const y = +today.slice(0, 4);
  for (const yy of [y, y + 1]) {
    const d = dateIn(o, yy);
    if (d && d >= today) return { date: d, days: Math.round((Date.parse(d) - Date.parse(today)) / 864e5) };
  }
  return null;
}
export async function occasionsOf(g, today) {
  await ensureDailyTables();
  const rows = await sql`SELECT id, key, name, emoji, month, day, dates FROM group_occasions WHERE group_id = ${g.id} AND removed_at IS NULL ORDER BY created_at`;
  return rows.map(o => ({ id: String(o.id), key: o.key, name: o.name, emoji: o.emoji, movable: !!(OCCASIONS[o.key] || {}).movable && !(o.month && o.day),
    custom: o.key === "custom", dates: o.dates || {}, next: nextDate(o, today) }))
    .sort((a, b) => (a.next ? a.next.days : 9999) - (b.next ? b.next.days : 9999));
}
// Suggestions: the universal ones, plus those celebrated where the group's members say they live.
export async function occasionSuggestions(g, taken) {
  await ensureCountry();
  const countries = (await sql`SELECT DISTINCT upper(u.country) AS c FROM group_members m JOIN users u ON u.id = m.user_id
                               WHERE m.group_id = ${g.id} AND m.left_at IS NULL AND u.country IS NOT NULL AND u.country <> ''`).map(r => r.c);
  const keys = Object.keys(OCCASIONS).filter(k => !taken.includes(k));
  const local = keys.filter(k => (OCCASIONS[k].countries || []).some(c => countries.includes(c)));
  const universal = keys.filter(k => UNIVERSAL.includes(k) && !local.includes(k));
  const rest = keys.filter(k => !local.includes(k) && !universal.includes(k));
  const shape = k => ({ key: k, name: OCCASIONS[k].name, emoji: OCCASIONS[k].emoji, movable: !!OCCASIONS[k].movable });
  return { suggested: [...local, ...universal].map(shape), more: rest.map(shape), basedOn: countries };
}

// ---------- Memories: "on this day" in earlier years ----------
export async function memoriesFor(g, today, meId) {
  const md = today.slice(5);
  const qs = await sql`SELECT id, day, kind, text FROM group_questions WHERE group_id = ${g.id} AND substring(day from 6) = ${md} AND day < ${today} ORDER BY day DESC LIMIT 3`;
  const ans = await answersOf(qs.map(q => q.id));
  const out = qs.map(q => ({ kind: q.kind, year: q.day.slice(0, 4), text: q.text, answers: ans.filter(a => a.question_id === q.id).slice(0, 3).map(a => shapeAnswer(a, meId)) }))
    .filter(m => m.answers.length);
  const ended = await sql`SELECT c.name, c.slug, c.ended_at FROM group_events ge JOIN contests c ON c.id = ge.contest_id
                          WHERE ge.group_id = ${g.id} AND c.deleted_at IS NULL AND c.status = 'ended' AND to_char(c.ended_at, 'MM-DD') = ${md}
                            AND c.ended_at < ${today}::date`;
  for (const c of ended) out.push({ kind: "reveal", year: new Date(c.ended_at).getUTCFullYear().toString(), text: `The big reveal of ${c.name}`, slug: c.slug, answers: [] });
  return out;
}

// ---------- Gift-idea notes (private) ----------
// "Remember this for Mum": only the author ever sees their notes. Subject is "u:<member id>" or "p:<relative id>".
export async function notesFor(authorId, subject) {
  await ensureDailyTables();
  return (await sql`SELECT id, body, created_at FROM gift_notes WHERE author_id = ${authorId} AND subject = ${subject} AND removed_at IS NULL ORDER BY created_at DESC`)
    .map(n => ({ id: String(n.id), body: n.body, at: n.created_at }));
}

// ---------- Today in a group: everything the Today card shows ----------
export async function todayView(g, me, tz) {
  await ensureDailyTables();
  const day = localNow(tz).date;
  // Question of the day only when the group's admins turned it on (Group settings). Off: no question is written.
  // 22 Dec 2026 (speed): the parts that don't depend on the question load at the same time as it.
  const [onRow, recentWishes, occasions, storyRow, memories] = await Promise.all([
    sql`SELECT qotd FROM groups WHERE id = ${g.id}`,
    sql`SELECT u.id, u.name, count(*)::int AS n FROM wishlist w JOIN users u ON u.id = w.user_id
                                 JOIN group_members m ON m.user_id = u.id AND m.group_id = ${g.id} AND m.left_at IS NULL
                                 WHERE w.created_at > now() - interval '7 days' AND u.id <> ${me.id} GROUP BY u.id, u.name ORDER BY max(w.created_at) DESC LIMIT 6`,
    occasionsOf(g, day),
    sql`SELECT count(DISTINCT q.id)::int AS n FROM group_questions q JOIN group_answers a ON a.question_id = q.id AND a.removed_at IS NULL
                                WHERE q.group_id = ${g.id} AND q.kind = 'story'`,
    memoriesFor(g, day, me.id).catch(() => [])
  ]);
  const storyCount = storyRow[0].n;
  // Question of the day only when the group's admins turned it on (Group settings). Off: no question is written.
  const on = onRow[0]?.qotd === true;
  const q = on ? await questionFor(g, day) : null;
  const all = q ? await answersOf([q.id]) : [];
  const answered = all.some(a => String(a.user_id) === String(me.id));
  // People this member looks after, for answering a story on their behalf.
  const people = q && q.kind === "story" ? await sql`SELECT id, name FROM group_people WHERE group_id = ${g.id} AND removed_at IS NULL ORDER BY created_at` : [];
  const care = await Promise.all(people.map(p => canCare(g, me, false, p.id).catch(() => null)));
  const mine = people.filter((p, i) => care[i]).map(p => ({ id: p.id, name: p.name }));
  return {
    day,
    qotd: on,
    question: q ? { id: String(q.id), kind: q.kind, text: q.text, answered, count: new Set(all.map(a => `${a.user_id}:${a.person_id || ""}`)).size,
      answers: answered ? all.map(a => shapeAnswer(a, me.id)) : [], forPeople: mine } : null,
    recentWishes: recentWishes.map(r => ({ id: r.id, name: r.name, n: r.n })),
    occasions, nextOccasion: occasions.find(o => o.next) || null,
    memories,
    storyCount
  };
}

// The family story book: every story prompt that has answers, newest first.
export async function storyBook(g, meId) {
  const qs = await sql`SELECT id, day, text FROM group_questions WHERE group_id = ${g.id} AND kind = 'story' ORDER BY day DESC LIMIT 60`;
  const ans = await answersOf(qs.map(q => q.id));
  return qs.map(q => ({ day: q.day, text: q.text, answers: ans.filter(a => a.question_id === q.id).map(a => shapeAnswer(a, meId)) })).filter(s => s.answers.length);
}

// ---------- Reminders (hourly) ----------
const slugOf = g => g.pretty || g.slug;
async function onceKey(key) {
  return (await sql`INSERT INTO notify_log (key, at) VALUES (${key}, now()) ON CONFLICT (key) DO NOTHING RETURNING key`).length > 0;
}

// 8 pm where each person is: today's game, if they haven't played it. If there's no game for them today, today's
// question instead, but only when others have answered and at most every other day. Wording varies (lib/reminders.js).
export async function eveningReminders(origin, now = new Date()) {
  await ensureDailyTables();
  const series = await sql`SELECT s.*, g.name AS gname, g.kind AS gkind, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS gslug
                           FROM game_series s JOIN groups g ON g.id = s.group_id AND g.deleted_at IS NULL WHERE s.cancelled_at IS NULL`;
  let games = 0, questions = 0;
  const remindedToday = new Set();
  for (const s of series) {
    const members = await sql`SELECT u.id, u.name FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ${s.group_id} AND m.left_at IS NULL AND u.notify = true`;
    if (!members.length) continue;
    const can = await pushable(members.map(m => m.id));
    const plays = await sql`SELECT p.day, p.user_id, p.total, p.finished_at, p.tz, u.name FROM game_plays p JOIN users u ON u.id = p.user_id WHERE p.series_id = ${s.id}`;
    const tzs = await tzOf(members.map(m => m.id));
    for (const m of members) {
      const uid = String(m.id);
      if (!can.has(uid)) continue;
      const mine = plays.filter(p => String(p.user_id) === uid);
      const tz = (mine[0] && mine[0].tz) || tzs[uid];
      if (!tz) continue;
      const l = localNow(tz, now);
      if (l.hour !== 20) continue;
      const day = Math.round((Date.parse(l.date) - Date.parse(s.start_date)) / 864e5 / s.interval_days) + 1;
      if (day < 1 || day > s.rounds || roundDate(s, day) !== l.date || roundState(s, day, tz, now) !== "open") continue;
      if (mine.some(p => p.day === day)) { remindedToday.add(uid + l.date); continue; }   // played or playing: no reminder
      if (!mine.length && day > 2) continue;   // never played this game: only invited on its first two days
      if (!(await onceKey(`remind:${s.id}:${day}:${uid}`))) continue;
      let streak = 0;
      for (let d = day - 1; d >= 1 && mine.some(p => p.day === d && p.finished_at); d--) streak++;
      const today = plays.filter(p => p.day === day && p.finished_at);
      const totals = {};
      for (const p of plays) if (p.finished_at) totals[p.user_id] = { name: p.name, total: ((totals[p.user_id] || {}).total || 0) + (p.total || 0) };
      const lead = Object.entries(totals).sort((a, b) => b[1].total - a[1].total)[0];
      const t = TYPES[s.lineup[day - 1]] || {};
      const lang = await userLang(uid);
      const words = gameReminder({ lang, groupKind: s.gkind, first: firstName(m.name) || (lang === "nb" ? "du" : "there"), day, rounds: s.rounds, kind: s.kind, game: s.name, type: t.name, icon: t.icon,
        streak, played: today.length, leader: lead ? firstName(lead[1].name) : null, leaderIsMe: lead ? String(lead[0]) === uid : false,
        weekday: new Date(l.date + "T12:00:00Z").getUTCDay() }, `${uid}:${l.date}`);
      await pushTo(uid, "game_reminder", { ...words, game: s.name, group: s.gname, day: String(day) }, `${origin}/g/${s.gslug}/game/${s.id}`);
      remindedToday.add(uid + l.date);
      games++;
    }
  }
  // Question of the day, for people with no game reminder tonight.
  const groups = await sql`SELECT g.id, g.name, g.kind, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS gslug
                           FROM groups g WHERE g.deleted_at IS NULL AND g.qotd = true AND EXISTS (SELECT 1 FROM group_questions q WHERE q.group_id = g.id AND q.created_at > now() - interval '2 days')`;
  for (const g of groups) {
    const members = await sql`SELECT u.id, u.name FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ${g.id} AND m.left_at IS NULL AND u.notify = true`;
    const can = await pushable(members.map(m => m.id));
    const tzs = await tzOf(members.map(m => m.id));
    for (const m of members) {
      const uid = String(m.id);
      if (!can.has(uid) || !tzs[uid]) continue;
      const l = localNow(tzs[uid], now);
      if (l.hour !== 20 || remindedToday.has(uid + l.date)) continue;
      const q = (await sql`SELECT id, text FROM group_questions WHERE group_id = ${g.id} AND day = ${l.date}`)[0];
      if (!q) continue;
      const ans = await sql`SELECT DISTINCT user_id FROM group_answers WHERE question_id = ${q.id} AND removed_at IS NULL`;
      if (ans.some(a => String(a.user_id) === uid) || ans.length < 1) continue;
      const recent = (await sql`SELECT 1 FROM notify_log WHERE key LIKE ${`qremind:${g.id}:${uid}:%`} AND at > now() - interval '40 hours'`).length;
      if (recent || !(await onceKey(`qremind:${g.id}:${uid}:${l.date}`))) continue;
      const lang = await userLang(uid);
      const words = questionReminder({ lang, groupKind: g.kind, group: g.name, question: lang === "nb" ? tr(q.text, "nb") : q.text, answered: ans.length, first: firstName(m.name) || (lang === "nb" ? "du" : "there") }, `${uid}:${l.date}`);
      await pushTo(uid, "question_reminder", { ...words, group: g.name }, `${origin}/g/${g.gslug}#today`);
      remindedToday.add(uid + l.date);
      questions++;
    }
  }
  return { games, questions };
}

// ---------- Sunday digest (hourly check, sent at 10 am on Sunday where each person is) ----------
export async function sundayDigest(origin, now = new Date()) {
  await ensureDailyTables();
  const rows = await sql`SELECT m.group_id, g.name AS gname, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS gslug,
                           u.id, u.name, u.email, t.tz
                         FROM group_members m JOIN groups g ON g.id = m.group_id AND g.deleted_at IS NULL JOIN users u ON u.id = m.user_id
                         LEFT JOIN user_tz t ON t.user_id = u.id
                         WHERE m.left_at IS NULL AND u.notify = true`;
  const cache = {};
  let sent = 0;
  for (const r of rows) {
    const l = localNow(r.tz || HOME, now);
    if (new Date(l.date + "T12:00:00Z").getUTCDay() !== 0 || l.hour !== 10) continue;
    const key = `digest:${r.group_id}:${r.id}:${l.date}`;
    const lang = await userLang(r.id);
    const ck = r.group_id + l.date + lang;
    const s = cache[ck] || (cache[ck] = await weekSummary(r.group_id, l.date, lang));
    if (!s.lines.length) continue;   // a quiet week: no email
    const mail = await tmail("family_digest", { name: firstName(r.name) || "there", group: r.gname, headline: s.headline, summary: s.lines.join("\n") }, `${origin}/g/${r.gslug}`);
    if (!mail || !(await onceKey(key))) continue;
    const res = await sendEmail({ to: r.email, ...mail }).catch(() => ({}));
    if (res && res.ok) sent++;
    await new Promise(x => setTimeout(x, 400));
  }
  return sent;
}
// lang "nb": the same summary written in Norwegian.
async function weekSummary(groupId, today, lang = "en") {
  const nb = lang === "nb";
  const lines = [], bits = [];
  const dd = n => nb ? `${n} ${n === 1 ? "dag" : "dager"}` : `${n} ${n === 1 ? "day" : "days"}`;
  const series = await sql`SELECT id, name, start_date, interval_days, rounds FROM game_series WHERE group_id = ${groupId} AND cancelled_at IS NULL`;
  for (const s of series) {
    const plays = await sql`SELECT p.day, p.user_id, p.total, u.name FROM game_plays p JOIN users u ON u.id = p.user_id WHERE p.series_id = ${s.id} AND p.finished_at IS NOT NULL`;
    const wins = {};
    for (let d = 1; d <= s.rounds; d++) {
      const date = roundDate(s, d);
      if (date >= today || date < addDays(today, -7)) continue;
      const top = plays.filter(p => p.day === d).sort((a, b) => b.total - a.total)[0];
      if (top && top.total > 0) wins[top.name] = (wins[top.name] || 0) + 1;
    }
    const best = Object.entries(wins).sort((a, b) => b[1] - a[1])[0];
    if (best) {
      lines.push(nb ? `🏆 ${firstName(best[0])} vant ${dd(best[1])} i ${s.name}` : `🏆 ${firstName(best[0])} won ${dd(best[1])} in ${s.name}`);
      bits.push(nb ? `${firstName(best[0])} vant ${dd(best[1])}` : `${firstName(best[0])} won ${dd(best[1])}`);
    }
  }
  const ans = (await sql`SELECT count(*)::int AS n FROM group_answers a JOIN group_questions q ON q.id = a.question_id
                         WHERE q.group_id = ${groupId} AND a.removed_at IS NULL AND a.created_at > now() - interval '7 days'`)[0].n;
  if (ans) { lines.push(nb ? `💬 ${ans} ${ans === 1 ? "svar" : "svar"} på dagens spørsmål` : `💬 ${ans} ${ans === 1 ? "answer" : "answers"} to the question of the day`); }
  const wishers = await sql`SELECT DISTINCT u.name FROM wishlist w JOIN users u ON u.id = w.user_id JOIN group_members m ON m.user_id = u.id AND m.group_id = ${groupId} AND m.left_at IS NULL
                            WHERE w.created_at > now() - interval '7 days' LIMIT 4`;
  if (wishers.length) {
    const n = wishers.map(w => firstName(w.name));
    lines.push(nb ? `🎁 ${n.join(", ")} har lagt til nye ønsker` : `🎁 ${n.join(", ")} added new wishes`);
    bits.push(nb ? `${wishers.length} ${wishers.length === 1 ? "ny oppdatering av ønskelister" : "nye oppdateringer av ønskelister"}` : `${wishers.length} new ${wishers.length === 1 ? "wishlist update" : "wishlist updates"}`);
  }
  const bdays = await sql`SELECT u.name, b.month, b.day FROM user_birthdays b JOIN users u ON u.id = b.user_id JOIN group_members m ON m.user_id = u.id AND m.group_id = ${groupId} AND m.left_at IS NULL`;
  const soon = bdays.map(b => ({ ...b, days: daysUntil(b.month, b.day).days })).filter(b => b.days >= 0 && b.days <= 14).sort((a, b) => a.days - b.days);
  for (const b of soon.slice(0, 3)) {
    const when = new Date(Date.UTC(2000, b.month - 1, b.day)).toLocaleDateString(nb ? "nb-NO" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    lines.push(nb ? `🎂 ${firstName(b.name)} har bursdag ${when}` : `🎂 ${firstName(b.name)}’s birthday is on ${when}`);
  }
  if (soon[0]) bits.push(nb ? `${firstName(soon[0].name)} har bursdag ${soon[0].days <= 7 ? "denne uken" : "snart"}` : `${firstName(soon[0].name)}’s birthday is ${soon[0].days <= 7 ? "this week" : "coming up"}`);
  const occ = (await occasionsOf({ id: groupId }, today)).find(o => o.next && o.next.days <= 30);
  if (occ) {
    const on = nb ? tr(occ.name, "nb") : occ.name;
    lines.push(nb ? `${occ.emoji} ${on} er om ${dd(occ.next.days)}` : `${occ.emoji} ${occ.name} is in ${dd(occ.next.days)}`);
    bits.push(nb ? `${on} nærmer seg` : `${occ.name} is coming up`);
  }
  const headline = bits.length ? bits.slice(0, 3).join(", ").replace(/, ([^,]*)$/, nb ? " og $1" : " and $1") + "." : "";
  return { lines, headline: headline.charAt(0).toUpperCase() + headline.slice(1) };
}

// ---------- Daily: anniversaries and private gift-idea reminders ----------
export async function anniversaryReminders(origin) {
  await ensureDailyTables();
  const pairs = await sql`SELECT r.group_id, r.a, r.b, g.name AS gname, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS gslug
                          FROM group_relations r JOIN groups g ON g.id = r.group_id AND g.deleted_at IS NULL WHERE r.kind = 'spouse' AND r.a LIKE 'u:%' AND r.b LIKE 'u:%'`;
  let sent = 0;
  for (const p of pairs) {
    const a = p.a.slice(2), b = p.b.slice(2);
    const ann = await anniversariesFor([a, b]);
    const d = coupleDate(ann[a], ann[b]);
    if (!d) continue;
    const { days, year } = daysUntil(d.month, d.day);
    if (days < 1 || days > 14) continue;
    const names = await sql`SELECT id, name FROM users WHERE id = ANY(${[a, b]})`;
    const couple = names.map(n => firstName(n.name)).filter(Boolean).join(" & ");
    const when = new Date(Date.UTC(2000, d.month - 1, d.day)).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    const mail = await tmail("anniversary", { couple, group: p.gname, when, days: days === 1 ? "tomorrow" : `in ${days} days` }, `${origin}/g/${p.gslug}?view=calendar`);
    if (!mail || !(await onceKey(`ann-${p.group_id}-${a}-${b}-${year}`))) continue;
    const others = await sql`SELECT u.email FROM group_members m JOIN users u ON u.id = m.user_id
                             WHERE m.group_id = ${p.group_id} AND m.left_at IS NULL AND u.notify = true AND u.id <> ALL(${[a, b]})`;
    for (const o of others) { const r = await sendEmail({ to: o.email, ...mail }).catch(() => ({})); if (r && r.ok) sent++; await new Promise(x => setTimeout(x, 400)); }
  }
  return sent;
}
export async function ideaReminders(origin) {
  await ensureDailyTables();
  const subjects = await sql`SELECT author_id, subject, array_agg(body ORDER BY created_at) AS bodies FROM gift_notes WHERE removed_at IS NULL GROUP BY author_id, subject`;
  let sent = 0;
  for (const s of subjects) {
    const [t, id] = s.subject.split(":");
    let person, month, day, link;
    if (t === "u") {
      const r = (await sql`SELECT u.name, b.month, b.day FROM users u LEFT JOIN user_birthdays b ON b.user_id = u.id WHERE u.id::text = ${id}`)[0];
      if (!r) continue; person = r.name; month = r.month; day = r.day;
    } else {
      const r = (await sql`SELECT name, month, day FROM group_people WHERE id::text = ${id} AND removed_at IS NULL`)[0];
      if (!r) continue; person = r.name; month = r.month; day = r.day;
    }
    if (!month) continue;
    const { days, year } = daysUntil(month, day);
    if (days !== 7) continue;
    const g = (await sql`SELECT COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS gslug
                         FROM group_members a JOIN groups g ON g.id = a.group_id AND g.deleted_at IS NULL
                         WHERE a.user_id = ${s.author_id} AND a.left_at IS NULL AND (${t} = 'p' AND EXISTS (SELECT 1 FROM group_people p WHERE p.id::text = ${id} AND p.group_id = g.id)
                           OR ${t} = 'u' AND EXISTS (SELECT 1 FROM group_members b WHERE b.group_id = g.id AND b.user_id::text = ${id} AND b.left_at IS NULL)) LIMIT 1`)[0];
    link = g ? `${origin}/g/${g.gslug}${t === "u" ? `?p=${id}` : ""}` : `${origin}/groups`;
    const author = (await sql`SELECT email, notify FROM users WHERE id = ${s.author_id}`)[0];
    if (!author || !author.notify) continue;
    const mail = await tmail("idea_reminder", { person: firstName(person), occasion: "birthday", days: "in 7 days",
      count: `${s.bodies.length} ${s.bodies.length === 1 ? "idea" : "ideas"}`, ideas: s.bodies.map(b => "• " + b).join("\n") }, link);
    if (!mail || !(await onceKey(`idea-${s.author_id}-${s.subject}-${year}`))) continue;
    const r = await sendEmail({ to: author.email, ...mail }).catch(() => ({}));
    if (r && r.ok) sent++;
  }
  return sent;
}
