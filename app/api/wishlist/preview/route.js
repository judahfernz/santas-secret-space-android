import { previewLink } from "@/lib/scrape";
import { route, json, fail, body } from "@/lib/util";

// Reading a shop page can take a few tries (and a rendering pass for JavaScript-built pages).
export const maxDuration = 30;

export const POST = route(async (request) => {
  const { url } = await body(request);
  try { return json(await previewLink(url)); }
  catch (e) {
    const known = /link|website|http/i.test(e.message || "");
    return fail(known ? e.message : "Couldn’t read that page. You can still fill in the details yourself.", 422);
  }
}, { auth: true });
