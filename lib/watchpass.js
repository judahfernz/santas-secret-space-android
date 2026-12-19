// Cast passes (19 Dec 2026, Judah: "a cast option on the watch screen"). A Chromecast opens the watch page in its own
// browser, without the member's sign-in. So the watch screen asks for a pass: a signed link that lets that one browser
// watch that one group's live games, read-only, for 8 hours. It can't play, send moves or open anything else: the API
// only accepts it for GET requests that carry ?watch=1 for the same group, and those already build the onlooker view.
import { SignJWT, jwtVerify } from "jose";
import { derivedKey } from "./secure";

export const PASS_COOKIE = "santa_watch";
export const PASS_HOURS = 8;

export async function makePass({ email, slug, path }) {
  return new SignJWT({ email, g: slug, p: path })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${PASS_HOURS}h`)
    .sign(derivedKey("watch-pass"));
}

export async function readPass(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, derivedKey("watch-pass"));
    return typeof payload.email === "string" && typeof payload.g === "string" ? payload : null;
  } catch { return null; }
}

// The signed-in email to use for a watch-only GET when there's no session: the member who made the pass.
export async function passEmail(request, slug) {
  if (request.method !== "GET" || !slug) return null;
  let watching = false;
  try { watching = new URL(request.url).searchParams.get("watch") === "1"; } catch {}
  if (!watching) return null;
  const p = await readPass(request.cookies.get(PASS_COOKIE)?.value);
  return p && p.g === slug ? p.email : null;
}
