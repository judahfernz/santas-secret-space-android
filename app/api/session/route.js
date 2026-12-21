import { sql, userByEmail, wishlistFor, publicProfile } from "@/lib/db";
import { route, json } from "@/lib/util";
import { readPass, PASS_COOKIE } from "@/lib/watchpass";
import { skinOf } from "@/lib/skinstore";
import { langRow } from "@/lib/langstore";

export const dynamic = "force-dynamic";

export const GET = route(async (request, { email, isSuper }) => {
  if (!email) {
    // A TV opened from a cast pass (19 Dec 2026): it may show its group's watch screen, nothing else, and gets no
    // profile, wishlist or other personal details.
    const p = await readPass(request.cookies.get(PASS_COOKIE)?.value);
    return json(p ? { signedIn: true, watchOnly: true, watchGroup: p.g, profile: null, wishlist: [], contests: [] } : { signedIn: false });
  }
  const u = await userByEmail(email);
  // 22 Dec 2026 (speed): this runs on every page, so its queries go out together.
  const [contests, org, lr, skin, wishlist] = u ? await Promise.all([
    sql`SELECT c.name, c.slug, c.status, c.exchange_date FROM entries e JOIN contests c ON c.id = e.contest_id
                                 WHERE e.user_id = ${u.id} AND c.deleted_at IS NULL ORDER BY c.created_at DESC`,
    sql`SELECT (SELECT count(*) FROM contests WHERE owner_id = ${u.id} AND deleted_at IS NULL)
                                         + (SELECT count(*) FROM contest_organizers WHERE user_id = ${u.id}) AS n`,
    langRow(u.id).catch(() => null), skinOf(u.id).catch(() => null), wishlistFor(u.id)
  ]) : [[], [{ n: 0 }], null, null, []];
  const organizes = org[0].n;
  return json({
    signedIn: true,
    langChoice: (lr && lr.lang) || "auto", langAuto: (lr && lr.lang_auto) || null, email, isSuper, isOrganizer: Number(organizes) > 0 || isSuper,
    profile: u ? publicProfile(u) : null,
    notify: u ? u.notify : true,
    skin, wishlist,
    contests: contests.map(c => c.status === "ended" ? { ...c, status: "locked", ended: true } : c)
  });
});
