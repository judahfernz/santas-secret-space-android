import crypto from "node:crypto";

function secret() {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 16) throw new Error("APP_SECRET is not set (use a long random string).");
  return s;
}
export function derivedKey(purpose) {
  return crypto.createHash("sha256").update(secret() + ":" + purpose).digest();
}

// Matches are stored encrypted. The organizer panel never decrypts or shows them.
export function sealMatch(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", derivedKey("match"), iv);
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}
export function openMatch(sealed) {
  const buf = Buffer.from(sealed, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", derivedKey("match"), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}

export const newToken = () => crypto.randomBytes(32).toString("base64url");
export const hashToken = t => crypto.createHash("sha256").update(t).digest("hex");
export const randomInt = n => crypto.randomInt(n);
