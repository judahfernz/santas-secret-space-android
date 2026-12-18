// Link previews (the card a chat app shows when someone pastes a link). Only what the invite page itself shows: never matches, emails or wishlists.
import { sql, contestBySlug, firstName } from "./db";
import { ensureGroupTables, groupBySlug, KINDS } from "./groups";
import { hashToken } from "./secure";
import { gameShareInfo, statusLine, formatLine, typesPhrase, shortDate } from "./gameShare";

const BRAND = "Santa’s Secret Space";
const people = n => `${n} ${n === 1 ? "person" : "people"}`;
// Invite and group pages are private, so search engines are asked not to list them (link previews still work).
const card = (title, description, path, image) => ({
  title: { absolute: title }, description, robots: { index: false, follow: false },
  openGraph: { title, description, siteName: BRAND, type: "website", url: path,
    images: [image ? { url: image.url, width: 1200, height: 630, alt: image.alt } : { url: "/icon/512", width: 512, height: 512, alt: BRAND }] },
  twitter: { card: image ? "summary_large_image" : "summary", title, description, images: [image ? image.url : "/icon/512"] }
});

export async function contestMeta(slug) {
  try {
    const c = await contestBySlug(slug);
    if (!c) return card(`Secret Santa · ${BRAND}`, "Draw names, share wishlists and keep the surprise.", `/c/${slug}`);
    const n = (await sql`SELECT count(*)::int AS n FROM entries WHERE contest_id = ${c.id} AND opt_out = false`)[0].n;
    const o = (await sql`SELECT name FROM users WHERE id = ${c.owner_id}`)[0];
    const by = firstName(o && o.name);
    const bits = [c.budget && `Budget ${c.budget}`, c.exchange_date && `Gifts on ${c.exchange_date}`, n && `${people(n)} in so far`].filter(Boolean).join(". ");
    const lead = c.status === "open" ? `${by ? by + " invited you" : "You’re invited"} to a Secret Santa. Join, add your wishlist and get your person when names are drawn.`
      : c.status === "locked" ? "Names have been drawn. Open it to see who you’re buying for." : "This Secret Santa has ended. Open it to see the reveal.";
    return card(`🎁 ${c.name}`, `${lead}${bits ? " " + bits + "." : ""}`, `/c/${slug}`);
  } catch { return card(`Secret Santa · ${BRAND}`, "Draw names, share wishlists and keep the surprise.", `/c/${slug}`); }
}

export async function groupMeta(slug) {
  const dflt = card(`A private group · ${BRAND}`, "A private space for Secret Santas, birthdays and games. Members only.", `/g/${slug}`);
  try {
    await ensureGroupTables();
    const g = await groupBySlug(slug);
    if (!g) return dflt;
    const n = (await sql`SELECT count(*)::int AS n FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL`)[0].n;
    const kind = (KINDS[g.kind] || "Family").toLowerCase();
    return card(`👪 ${g.name}`, `A private ${kind} group on ${BRAND}, with ${people(n)}. Secret Santas, birthdays, games and a group chat. Members only.`, `/g/${g.slug}`);
  } catch { return dflt; }
}

// A shared family game: its name, format and where it's up to, with a picture made for it (see /og/game).
const GAME_EMOJI = { advent: "🎄", weekly: "🧩", once: "🏆" };
export async function gameMeta(slug, id) {
  const dflt = card(`A family game · ${BRAND}`, "A short puzzle a day, the same for the whole family. Points, streaks and bragging rights. Members only.", `/g/${slug}/game/${id}`);
  try {
    const i = await gameShareInfo(slug, id);
    if (!i) return dflt;
    const lead = i.kind === "advent" ? `A door a day until ${shortDate(i.end)}: ${typesPhrase(i.types)}.`
      : i.kind === "weekly" ? `A new puzzle every week for ${i.rounds} weeks: ${typesPhrase(i.types)}.`
      : `One day, one puzzle, one winner: ${typesPhrase(i.types)}.`;
    const ended = i.status === "over" || i.status === "cancelled";
    const bits = [statusLine(i), i.players ? `${people(i.players)} ${ended ? "played" : "playing"}` : ended ? "" : "Be the first to play"].filter(Boolean).join(". ");
    const desc = `${lead} ${bits}. For everyone in ${i.group} on ${BRAND}.`;
    const v = `${i.status}-${i.day}-${i.players}`;   // a new picture address when the game moves on, so chat apps don't show an old one
    return card(`${GAME_EMOJI[i.kind]} ${i.name}`, desc, `/g/${i.groupSlug}/game/${i.id}`,
      { url: `/og/game/${i.id}?v=${encodeURIComponent(v)}`, alt: `${i.name}: ${formatLine(i)} for ${i.group}. ${statusLine(i)}.` });
  } catch { return dflt; }
}

export async function joinMeta(token) {
  const dflt = card(`You’re invited · ${BRAND}`, "Join a private group for Secret Santas, birthdays and games.", `/g/join/${token}`);
  try {
    await ensureGroupTables();
    const t = String(token || "").slice(0, 100);
    let g = (await sql`SELECT * FROM groups WHERE join_code = ${t} AND deleted_at IS NULL`)[0];
    let by = "";
    if (!g) {
      const inv = (await sql`SELECT * FROM group_invites WHERE token_hash = ${hashToken(t)}`.catch(() => []))[0];
      if (inv) {
        g = (await sql`SELECT * FROM groups WHERE id = ${inv.group_id} AND deleted_at IS NULL`)[0];
        const u = inv.invited_by && (await sql`SELECT name FROM users WHERE id = ${inv.invited_by}`)[0];
        by = firstName(u && u.name);
      }
    }
    if (!g) return dflt;
    const n = (await sql`SELECT count(*)::int AS n FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL`)[0].n;
    return card(`👪 Join ${g.name}`, `${by ? by + " invited you" : "You’re invited"} to join ${g.name} on ${BRAND}. ${people(n)} already in. Secret Santas, birthdays, games and a group chat.`, `/g/join/${t}`);
  } catch { return dflt; }
}
