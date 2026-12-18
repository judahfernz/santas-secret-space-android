import { ensureUser } from "@/lib/db";
import { route, json, body } from "@/lib/util";
import { setSkin } from "@/lib/skinstore";

// Save the look someone picked, so it follows them to every device they sign in on.
export const POST = route(async (request, { email }) => {
  const b = await body(request);
  const u = await ensureUser(email);
  return json({ skin: await setSkin(u.id, b.skin) });
}, { auth: true });
