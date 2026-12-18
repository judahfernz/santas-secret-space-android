import { sql } from "@/lib/db";
import { route, json, body, clip } from "@/lib/util";

export const dynamic = "force-dynamic";

// Logs the "Get the app" pop-up: when it's shown, tapped, installed or put off, and on which kind of phone.
// A new table; nothing existing changes. Signed-out visitors are logged without a person.
let ready;
const ensure = () => (ready ||= sql`CREATE TABLE IF NOT EXISTS install_events (
    id bigserial PRIMARY KEY,
    user_id uuid,
    event text NOT NULL,
    platform text NOT NULL DEFAULT '',
    path text NOT NULL DEFAULT '',
    at timestamptz NOT NULL DEFAULT now()
  )`.catch(e => { ready = null; throw e; }));

const EVENT = /^(shown:(native|ios|android-steps|inapp-android|inapp-ios)|dismissed:(native|ios|android-steps|inapp-android|inapp-ios)|tapped|accepted|declined|installed|open-in-chrome)$/;
const PLATFORM = /^(android|ios|android-inapp|ios-inapp|desktop)$/;

export const POST = route(async (request, { email }) => {
  const b = await body(request);
  const event = String(b.event || "");
  if (!EVENT.test(event)) return json({ ok: false });
  await ensure();
  const u = email ? (await sql`SELECT id FROM users WHERE email = ${email} LIMIT 1`)[0] : null;
  await sql`INSERT INTO install_events (user_id, event, platform, path)
            VALUES (${u ? u.id : null}, ${event}, ${PLATFORM.test(b.platform) ? b.platform : ""}, ${clip(b.path, 200)})`;
  return json({ ok: true });
});
