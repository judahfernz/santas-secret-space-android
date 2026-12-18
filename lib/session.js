import { SignJWT, jwtVerify } from "jose";
import { derivedKey } from "./secure";

const COOKIE = "santa_session";

export async function getSessionEmail(request) {
  const token = request.cookies.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, derivedKey("session"));
    return typeof payload.email === "string" ? payload.email : null;
  } catch { return null; }
}

export async function setSession(response, email) {
  const token = await new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("60d")
    .sign(derivedKey("session"));
  response.cookies.set(COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60 });
}

export function clearSession(response) {
  response.cookies.set(COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
}
