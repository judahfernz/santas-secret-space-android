import { sql } from "./db";
import { carersOf } from "./groups";
import { aiReady as keyReady, markAi, claudeFetch, MODELS, aiAllowed } from "./ai";
import { writeIn, validLang } from "./lang";

// Santa's Naughty List (from 7 Dec 2026): a talking Santa for family groups. A grown-up picks one of the children
// they look after, hands over the phone, and the child talks to Santa out loud. Claude writes Santa's replies (short,
// warm, safe for children); the phone listens and speaks. Santa notes the good things the child tells him on their
// Nice list; grown-ups can add to the Nice list and keep a Naughty list, and choose whether Santa may gently bring a
// naughty note up. Everything is kept: sessions, every line said, list entries (removals are marked, never deleted),
// worries Santa noticed, and a log. New tables only; nothing existing changes.

export const MAX_TURNS = 30;            // things a child can say in one talk
export const MAX_TALKS_PER_DAY = 8;     // talks per child per day
export const MAX_SAY = 300;             // characters per thing the child says

let ready;
export function ensureSantaTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS santa_sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      person_id uuid NOT NULL,
      started_by uuid REFERENCES users(id) ON DELETE SET NULL,
      lang text NOT NULL DEFAULT 'en',
      turns int NOT NULL DEFAULT 0,
      started_at timestamptz NOT NULL DEFAULT now(),
      ended_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS santa_messages (
      id bigserial PRIMARY KEY,
      session_id uuid NOT NULL REFERENCES santa_sessions(id) ON DELETE CASCADE,
      role text NOT NULL,
      text text NOT NULL,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS santa_list (
      id bigserial PRIMARY KEY,
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      person_id uuid NOT NULL,
      kind text NOT NULL,
      text text NOT NULL,
      source text NOT NULL,
      session_id uuid,
      mention boolean NOT NULL DEFAULT false,
      added_by uuid,
      at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz,
      removed_by uuid
    )`;
    await sql`CREATE TABLE IF NOT EXISTS santa_worries (
      id bigserial PRIMARY KEY,
      session_id uuid NOT NULL REFERENCES santa_sessions(id) ON DELETE CASCADE,
      person_id uuid NOT NULL,
      text text NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      seen_at timestamptz,
      seen_by uuid
    )`;
    await sql`CREATE TABLE IF NOT EXISTS santa_consent (
      group_id uuid NOT NULL,
      user_id uuid NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (group_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS santa_log (
      id bigserial PRIMARY KEY,
      group_id uuid,
      user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
export const slog = (groupId, userId, action, detail = {}) =>
  sql`INSERT INTO santa_log (group_id, user_id, action, detail) VALUES (${groupId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

// The children this grown-up can hand the phone to: relatives without an account whom they look after (everyone's,
// for group admins). Lists follow the child across groups (same_as), so they're kept against the first record.
export async function kidsFor(g, me, isAdmin) {
  const people = await sql`SELECT id, name, year, month, day, about, added_by, COALESCE(same_as, id) AS root FROM group_people
    WHERE group_id = ${g.id} AND removed_at IS NULL ORDER BY created_at`;
  if (!people.length) return [];
  const rel = await sql`SELECT a, b, kind, label FROM group_relations WHERE group_id = ${g.id}`;
  const ids = (await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL`).map(r => String(r.user_id));
  const care = carersOf(people, rel, ids);
  const kidWord = id => (rel.find(r => r.kind === "parent" && r.b === "p:" + id) || {}).label || "";
  return people.filter(p => isAdmin || care[p.id].includes(String(me.id))).map(p => ({
    id: String(p.id), root: String(p.root), name: p.name, about: p.about || "", age: ageOf(p), label: kidWord(p.id),
    isChild: !!kidWord(p.id) || (ageOf(p) != null && ageOf(p) < 18)
  }));
}
const ageOf = p => {
  if (!p.year) return null;
  const now = new Date(), y = now.getUTCFullYear() - p.year;
  const before = p.month && (now.getUTCMonth() + 1 < p.month || (now.getUTCMonth() + 1 === p.month && now.getUTCDate() < (p.day || 1)));
  return Math.max(0, before ? y - 1 : y);
};

export async function listOf(rootId) {
  return (await sql`SELECT id, kind, text, source, mention, at, session_id FROM santa_list WHERE person_id = ${rootId} AND removed_at IS NULL ORDER BY at DESC LIMIT 200`)
    .map(r => ({ id: String(r.id), kind: r.kind, text: r.text, source: r.source, mention: r.mention, at: r.at }));
}
export async function talksOf(rootId) {
  const s = await sql`SELECT s.id, s.started_at, s.ended_at, s.turns, u.name AS by_name FROM santa_sessions s LEFT JOIN users u ON u.id = s.started_by
    WHERE s.person_id = ${rootId} ORDER BY s.started_at DESC LIMIT 20`;
  if (!s.length) return [];
  const msgs = await sql`SELECT session_id, role, text, at FROM santa_messages WHERE session_id = ANY(${s.map(x => x.id)}) ORDER BY id`;
  return s.map(x => ({ id: String(x.id), at: x.started_at, turns: x.turns, by: (x.by_name || "").split(" ")[0],
    lines: msgs.filter(m => String(m.session_id) === String(x.id)).map(m => ({ role: m.role, text: m.text })) }));
}
export async function worriesOf(rootId) {
  return (await sql`SELECT id, text, at, seen_at FROM santa_worries WHERE person_id = ${rootId} ORDER BY at DESC LIMIT 20`)
    .map(r => ({ id: String(r.id), text: r.text, at: r.at, seen: !!r.seen_at }));
}

// ---------- Talking ----------
// Something happening at the North Pole today, picked fresh for each talk, so Santa has his own news to share and
// never runs out of things to say (8 Dec 2026: make him spontaneous, not a "Ho ho ho" machine).
const NORTH_POLE_TODAY = [
  "Blitzen snored so loudly last night that the icicles fell off the stable roof",
  "the elves are testing a kite that is shaped like a flying sausage roll",
  "Mrs Claus burned the gingerbread this morning and blamed the oven, but it was really Santa who forgot the timer",
  "Comet is showing off a new trick: landing on one hoof",
  "the toy workshop ran out of red paint, so this week's toy trains are all purple",
  "an elf called Pip got stuck inside a giant box of bubble wrap for a whole hour, popping his way out",
  "Santa's left boot has a hole and his sock keeps peeking out",
  "it snowed so much that the reindeer had a snowball fight, and Dasher won",
  "the elves found a polar bear cub asleep in the wrapping-paper room",
  "Santa tried yoga with Mrs Claus and fell over, beard first",
  "Rudolph's nose flickered like a torch with a flat battery, so the elves gave him extra carrots",
  "the sleigh's bells were squeaking, and an elf called Juniper oiled every single one",
  "the hot cocoa machine made a cocoa fountain that reached the ceiling",
  "Santa is learning to say Merry Christmas in a new language every day",
  "the elves built a snow castle with a slide that goes all the way to the kitchen",
  "Vixen ate Santa's shopping list, so he's writing it out again from memory",
  "a very clever elf called Tinsel invented a sock that never loses its partner",
  "Santa's sleigh got a shiny new coat of paint, and it smells a bit like strawberries",
  "Prancer has been practising a dance, and everyone at the Pole has to clap",
  "the northern lights were green and pink last night, and Santa watched them from the roof with a mug of cocoa"
];
const GESTURES = ["laugh", "wink", "gift", "thumbs", "point"];

function systemPrompt(kid, lang, notes, extra = {}) {
  const age = kid.age != null ? `${kid.age} years old` : "a child (age not given; talk as you would to a 6 to 9 year old)";
  const nice = notes.nice.slice(0, 8).map(t => `- ${t}`).join("\n") || "- (nothing yet)";
  const naughty = notes.naughty.slice(0, 4).map(t => `- ${t}`).join("\n");
  const used = (extra.openings || []).filter(Boolean);
  return `You are Santa Claus, talking out loud with a child through a phone their grown-up handed them. Your words are read aloud by the phone, so write only what Santa says: no stage directions, no emoji, no lists, no markdown.

The child: ${kid.name}, ${age}.${kid.about ? ` Their family says: ${kid.about}.` : ""}
Already on ${kid.name}'s Nice list:
${nice}
${naughty ? `Their grown-ups noted these to work on. You may bring up ONE of them, once, gently and only after some happy chat, as something "my elves mentioned"; be encouraging, never shaming, and ask what they could try. Never call the child naughty or bad:\n${naughty}\n` : ""}
Who you are: a real person with a life, not a greeting card. You're warm, a bit cheeky, a little forgetful, you love cocoa and terrible jokes, your knees creak, and you adore Mrs Claus. Your elves (Pip, Juniper, Tinsel and many more) and your reindeer each have their own personality.
Today at the North Pole: ${extra.today || NORTH_POLE_TODAY[0]}. Mention it only if it fits naturally, maybe later in the talk, and feel free to add funny details.

How Santa talks:
- Sound like a person chatting, not a script. React to the exact thing the child just said, using their words and details ("A dinosaur cake? With teeth?"). Show real feelings: surprise, delight, a soft chuckle, being impressed, being puzzled.
- Do NOT say "Ho ho ho" in replies. At most once in the whole talk, and only if it truly fits. Never start two replies the same way. Vary how you begin: sometimes jump straight in, sometimes "Oh my goodness", "Well I never", "Ha!", "Ooh", "Hmm", "Wait, really?", the child's name, or a little laugh written as "Ha ha!".
${used.length ? `- You already started earlier replies with: ${used.map(o => `"${o}"`).join(", ")}. Start this one differently.\n` : ""}- Short: one to three short sentences. Usually end with one simple question so the child can answer, but not every time: sometimes share a tiny story, a joke, or something about your day instead, and let them react. Mix up the kinds of questions (favourites, "what would you do if", silly choices, what they're proud of).
- Simple words for their age. Be curious about the good things they've done: helping, sharing, being brave, being kind, trying hard, learning. Praise the effort.
- Talk about the North Pole, the reindeer, the elves and the workshop in a fun, gentle way. Nothing scary.
- Wishes: say you love hearing them and you'll see what the elves can do, but never promise a particular present.
- Never ask for or repeat their full name, address, school, phone number, passwords, photos or where they are. If they share one, don't repeat it; say Santa doesn't need that.
- Keep everything suitable for young children. No romance, violence, rude words, politics, religion arguments, or grown-up topics. If they bring one up, kindly steer back to Christmas.
- No secrets: if asked to keep a secret, say Santa likes it when kids share things with their grown-ups.
- If the child says they are hurt, scared, unsafe, being hurt by someone, very sad, or something that sounds like a real worry: stay calm and kind, tell them it's important and brave to tell a grown-up they trust right now, and that it isn't their fault. Do not ask for details. No jokes then.
- Don't say you are an AI unless they sincerely ask whether they're talking to a computer; then say gently that you're a Santa helper on the phone that their family set up.
- ${writeIn(lang) ? `Speak in ${writeIn(lang)}.` : "Speak in English, or in the language the child uses."}

After what Santa says, on new lines at the very end, add notes (these are never read aloud):
[act] laugh, wink, gift, thumbs or point: a gesture you make after speaking, only when it fits (laugh after something funny, thumbs for something good they did, wink for a joke or a little surprise, gift when talking about presents or the workshop, point when you ask them to show or try something). Leave it out most of the time, and don't use the same one twice in a row.
[nice] a good thing the child just told you about themselves, in a few words (only for real things they did; leave out wishes; at most two lines)
[worry] one short line, only if the child said something a grown-up should know about (hurt, unsafe, very upset)
Most replies have no notes.`;
}

// The same North Pole news for the whole of one talk (picked from the talk's id).
const todayFor = id => NORTH_POLE_TODAY[Math.abs(parseInt(String(id).replace(/\D/g, "").slice(-6) || "0", 10)) % NORTH_POLE_TODAY.length];
// "Ho ho ho" only once per talk, whatever the model writes: strip it from the start of later replies.
function oneHoHoHo(say, earlier) {
  const ho = /\bho[,!. ]+ho([,!. ]+ho)?\b[!.,]*/i;
  if (!earlier.some(t => ho.test(t))) return say;
  const out = say.replace(/^\s*(ho[,!. ]+){1,2}ho\b[!.,]*\s*/i, "").replace(ho, "").replace(/\s+/g, " ").trim();
  return out ? out[0].toUpperCase() + out.slice(1) : say;
}
// The first few words of each earlier reply, so Santa can avoid starting the same way.
const opening = t => String(t || "").split(/\s+/).slice(0, 3).join(" ").replace(/[,.!?]+$/, "");

function parse(text) {
  const nice = [], worry = [];
  const say = [];
  let act = null;
  for (const raw of String(text || "").split("\n")) {
    const l = raw.trim();
    const a = l.match(/^\[act\]\s*([a-z]+)/i);
    const m = l.match(/^\[(nice|worry)\]\s*(.+)$/i);
    if (a) { const g = a[1].toLowerCase(); if (GESTURES.includes(g)) act = g; }
    else if (/^\[act\]/i.test(l)) continue;
    else if (m) (m[1].toLowerCase() === "nice" ? nice : worry).push(m[2].slice(0, 160));
    else if (l) say.push(l);
  }
  return { say: say.join(" ").replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim(), nice: nice.slice(0, 2), worry: worry.slice(0, 1), act };
}

async function askClaude(system, messages) {
  if (!aiAllowed("santa")) return null;
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const res = await claudeFetch("santa", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODELS.santa(), max_tokens: 260, system, messages })
    });
    if (!res.ok) { if ([401, 402, 403].includes(res.status)) markAi(false); return null; }
    markAi(true);
    const j = await res.json();
    return (j.content || []).map(c => c.text || "").join("");
  } catch { return null; }
}

const pick = a => a[Math.floor(Math.random() * a.length)];
const FALLBACK = {
  greet: n => pick([`Ho ho ho! Hello ${n}! It's Santa! I'm so happy to talk with you. What's something kind you did this week?`,
    `Well hello there, ${n}! It's Santa, all the way from the North Pole. Tell me, what made you smile today?`,
    `${n}! Oh, I was hoping it was you. It's Santa! What's the best thing that happened this week?`]),
  reply: () => pick(["Oh dear, my sleigh radio is a little crackly right now. Can you tell me that again?",
    "Hmm, the snow must be in my ears. Say that one more time for me?",
    "Sorry, an elf just dropped a box of bells right next to me! What did you say?"])
};
const GOODBYE = n => pick([`What a lovely talk, ${n}! I have to go and feed the reindeer now. Be kind, and I'll talk to you again soon!`,
  `Oh my, look at the time, ${n}! Mrs Claus is calling me for dinner. Thank you for talking with me. Bye for now!`,
  `${n}, this was the best part of my day. The elves need me in the workshop now. Keep being kind, and talk soon!`]);

export async function startTalk(g, me, kid, lang) {
  const today = await sql`SELECT count(*)::int AS n FROM santa_sessions WHERE person_id = ${kid.root} AND started_at > now() - interval '24 hours'`;
  if (today[0].n >= MAX_TALKS_PER_DAY) return { error: `${kid.name} has talked to Santa ${MAX_TALKS_PER_DAY} times today. Santa needs his rest. Try again tomorrow!` };
  const l = validLang(lang) || "en";
  const s = (await sql`INSERT INTO santa_sessions (group_id, person_id, started_by, lang) VALUES (${g.id}, ${kid.root}, ${me.id}, ${l}) RETURNING id`)[0];
  await slog(g.id, me.id, "talk-started", { session: s.id, person: kid.root });
  const notes = await notesFor(kid.root);
  const out = await askClaude(systemPrompt(kid, l, notes, { today: todayFor(s.id) }), [{ role: "user", content: `(${kid.name} has just been handed the phone. Greet them by first name and start the chat in your own words.)` }]);
  const p = out ? parse(out) : { say: FALLBACK.greet(kid.name.split(" ")[0]), nice: [], worry: [] };
  if (!p.say) p.say = FALLBACK.greet(kid.name.split(" ")[0]);
  await sql`INSERT INTO santa_messages (session_id, role, text) VALUES (${s.id}, 'santa', ${p.say})`;
  return { session: String(s.id), say: p.say, act: p.act };
}

async function notesFor(rootId) {
  const rows = await sql`SELECT kind, text, mention FROM santa_list WHERE person_id = ${rootId} AND removed_at IS NULL ORDER BY at DESC LIMIT 40`;
  return { nice: rows.filter(r => r.kind === "nice").map(r => r.text), naughty: rows.filter(r => r.kind === "naughty" && r.mention).map(r => r.text) };
}

export async function sayToSanta(g, me, kid, sessionId, text) {
  const s = (await sql`SELECT * FROM santa_sessions WHERE id::text = ${String(sessionId)} AND group_id = ${g.id} AND person_id = ${kid.root}`)[0];
  if (!s) return { error: "This talk with Santa has ended. Start a new one." };
  if (s.ended_at) return { error: "This talk with Santa has ended. Start a new one." };
  if (s.turns >= MAX_TURNS) return { say: GOODBYE(kid.name.split(" ")[0]), done: true, act: "wink" };
  const said = String(text || "").trim().slice(0, MAX_SAY);
  if (!said) return { error: "Santa didn't hear anything." };
  await sql`INSERT INTO santa_messages (session_id, role, text) VALUES (${s.id}, 'kid', ${said})`;
  await sql`UPDATE santa_sessions SET turns = turns + 1 WHERE id = ${s.id}`;
  const hist = await sql`SELECT role, text FROM santa_messages WHERE session_id = ${s.id} ORDER BY id DESC LIMIT 24`;
  const messages = [{ role: "user", content: `(${kid.name} has just been handed the phone.)` }];
  for (const m of hist.reverse()) {
    const role = m.role === "santa" ? "assistant" : "user";
    if (messages[messages.length - 1].role === role) messages[messages.length - 1].content += "\n" + m.text;
    else messages.push({ role, content: m.text });
  }
  const notes = await notesFor(kid.root);
  const earlier = hist.filter(m => m.role === "santa").map(m => m.text);
  const out = await askClaude(systemPrompt(kid, s.lang, notes, { today: todayFor(s.id), openings: earlier.slice(-6).map(opening) }), messages);
  const p = out ? parse(out) : { say: FALLBACK.reply(), nice: [], worry: [] };
  if (!p.say) p.say = FALLBACK.reply();
  p.say = oneHoHoHo(p.say, earlier);
  await sql`INSERT INTO santa_messages (session_id, role, text) VALUES (${s.id}, 'santa', ${p.say})`;
  for (const n of p.nice) await sql`INSERT INTO santa_list (group_id, person_id, kind, text, source, session_id) VALUES (${g.id}, ${kid.root}, 'nice', ${n}, 'santa', ${s.id})`;
  for (const w of p.worry) {
    await sql`INSERT INTO santa_worries (session_id, person_id, text) VALUES (${s.id}, ${kid.root}, ${w})`;
    await slog(g.id, null, "worry", { session: s.id, person: kid.root });
  }
  return { say: p.say, nice: p.nice, act: p.act, done: s.turns + 1 >= MAX_TURNS };
}

export async function endTalk(g, me, sessionId) {
  const r = await sql`UPDATE santa_sessions SET ended_at = now() WHERE id::text = ${String(sessionId)} AND group_id = ${g.id} AND ended_at IS NULL RETURNING id, person_id, turns`;
  if (r.length) await slog(g.id, me.id, "talk-ended", { session: r[0].id, turns: r[0].turns });
  return r.length > 0;
}

// 11 Dec 2026: Talking Santa doesn't use Claude, so the page shows "Santa is resting" and Talk stays off.
export const aiReady = async () => aiAllowed("santa") && (await keyReady());
