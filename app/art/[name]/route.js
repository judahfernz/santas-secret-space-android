// Artwork made with Higgsfield, served from our own address so pages never point at the outside link.
// The first request fetches the file; Vercel's edge then keeps it for a year.
const H = "https://d2ol7oe51mr4n9.cloudfront.net/user_3N9ccEaW4nLx2yrEi95ux8i05RI/";
const ART = {
  // Game icons (21 Dec 2026): all 19 tiles in one picture, plus 3 looping icon videos. See app/g/games/GameIcon.js.
  "gi-sprite.jpg": [H + "75f8a57d-5a94-4795-9576-296244976612.jpg", "image/jpeg"],
  "gi-holdem.mp4": [H + "7d0235bb-f762-4efc-be48-08a309aed852.mp4", "video/mp4"],
  "gi-tombola.mp4": [H + "a2755bef-1040-4d2d-b1d6-1f8cf04e64a2.mp4", "video/mp4"],
  "gi-roulette.mp4": [H + "dda5bb3e-9b2b-44d2-8e2a-bd67ea48f1af.mp4", "video/mp4"],
  // Party game explainer clips (20 Dec 2026): 5-second loops, made smaller for phones (about 29 credits in all).
  "pt-mostlikely.mp4": [H + "b6f32672-9af4-41c2-a621-020eadc58b33.mp4", "video/mp4"],
  "pt-mostlikely.jpg": [H + "d2d0d89d-534b-413b-963f-8731f2bf5d8a.jpg", "image/jpeg"],
  "pt-never.mp4": [H + "63abef94-e7ed-4fb7-aa42-5f849e038827.mp4", "video/mp4"],
  "pt-never.jpg": [H + "bbf32e70-5670-4e38-841d-64edb33f884f.jpg", "image/jpeg"],
  "pt-charades.mp4": [H + "9a351872-9799-44fe-a5d5-bd735ea9de23.mp4", "video/mp4"],
  "pt-charades.jpg": [H + "700d3d2c-1b47-479c-96ed-1fced82024a2.jpg", "image/jpeg"],
  "pt-hotseat.mp4": [H + "30e45616-8a16-4746-8256-ff57b301ad19.mp4", "video/mp4"],
  "pt-hotseat.jpg": [H + "bec5271e-2bf5-4afb-8b83-454e2444e1d5.jpg", "image/jpeg"],
  "pt-dares.mp4": [H + "9c5e7425-3ed2-43af-9bfc-f5b6e0f24646.mp4", "video/mp4"],
  "pt-dares.jpg": [H + "7d4d59f4-25e6-4689-bca2-87362e552e15.jpg", "image/jpeg"],
  // The first test picture (13 Dec), kept for /preview/sleigh.
  // Live Tombola's glass globe (19 Dec 2026): the still, and a 4-second seamless loop of the balls mixing (9 credits in all).
  "tb-globe.webp": [H + "e44ed5c7-6a18-4349-924d-ba858735408d.webp", "image/webp"],
  "tb-globe.mp4": [H + "57ea0ba5-aecd-49ec-a833-a32e64ed0ea8.mp4", "video/mp4"],
  "sleigh.png": ["https://d8j0ntlcm91z4.cloudfront.net/user_3N9ccEaW4nLx2yrEi95ux8i05RI/hf_20261213_084013_9c927c64-586f-4dff-b0e0-626a3ef30306.png", "image/png"],
  // The reindeer team galloping in place, background keyed out (VP9 with transparency). Safari and iPhones get sleigh.webp instead.
  "sleigh-gallop.webm": [H + "9939b732-921b-45ba-a599-ab97ea7ca2f5.mp4", "video/webm"],
  "sleigh.webp": [H + "6c8da183-78d7-412a-93bc-6b2911cb6af1.webp", "image/webp"],
  "bauble.webp": [H + "20fd7138-ee76-41ee-a3e1-c1e6956faa58.webp", "image/webp"],
  "bells.webp": [H + "f5dcbea5-69bc-4054-be3e-a14e0e116520.webp", "image/webp"],
  "gift.webp": [H + "d5614448-3f8b-4578-a870-ce1ec017b25a.webp", "image/webp"],
  "holly.webp": [H + "34bb321e-205e-4484-b334-ef48c51a0411.webp", "image/webp"],
  "star.webp": [H + "ceb5f874-ee2f-4f19-8771-ed42b025f857.webp", "image/webp"],
  "tree.webp": [H + "b70732b3-1e7e-4c66-a751-141bde14ceb4.webp", "image/webp"],
  // Second round (13 Dec): the present opening, the fireplace loop and its still, and the three home-page steps.
  "gift-open.mp4": [H + "ff832c06-67ad-4cc9-a97e-1966a72cf40c.mp4", "video/mp4"],
  "fireplace.mp4": [H + "24adf1d6-f4a5-4fe2-be69-3a1c70972da8.mp4", "video/mp4"],
  "fireplace.jpg": [H + "7e9fe5fc-ce42-412e-af8e-23cc82870d6e.jpg", "image/jpeg"],
  "step-hat.webp": [H + "dcb4d2cc-08e6-4d7d-8720-ed65a00b5a0a.webp", "image/webp"],
  "step-tag.webp": [H + "2828d44d-df51-4cb1-9ccd-431f222180a2.webp", "image/webp"],
  "step-open.webp": [H + "2fbadd40-3fa8-43b3-949a-c5b17d155a0f.webp", "image/webp"],
  // The home page snow globe and its gift tag (13 Dec, third round).
  "globe.webp": [H + "9706fc41-5b58-4a93-ac89-e71c987c987e.webp", "image/webp"],
  "tag.webp": [H + "1bb5cd95-d585-4fc2-a9ed-f7de3808f5b2.webp", "image/webp"],
  // The rebuilt home page's night sky over the village (13 Dec, night): wide for computers, tall for phones.
  "night-wide.webp": [H + "ac5bbf53-6550-4512-b0f8-4e6187b2202f.webp", "image/webp"],
  "night-tall.webp": [H + "91dcd57c-d2f6-4efe-9cf2-ab55fa9ea52c.webp", "image/webp"],
  "kid-playroom.webp": [H + "4f6cb1b1-84a1-4545-885a-1a2326c83575.webp", "image/webp"],
  "kid-tree.webp": [H + "5a76b728-c128-4d17-a992-6eefd9ed7e34.webp", "image/webp"],
  "kid-shelves.webp": [H + "9b6ea831-af39-4be7-b856-3090d2986341.webp", "image/webp"],
  "kid-stable.webp": [H + "ec602a8d-f62f-492d-812d-9cca623955ea.webp", "image/webp"],
  "kid-teeth.webp": [H + "181e4ba1-ffb2-4d26-822b-29b4f6fef545.webp", "image/webp"],
  "kid-hearth.webp": [H + "4c8cef47-3851-40c1-b766-948bd365b070.webp", "image/webp"],
  "kid-door.webp": [H + "a83f1c65-d7e7-43db-87d9-c270627f8484.webp", "image/webp"],
  "kid-buddy.webp": [H + "7fff8a4e-6cd6-4fc4-a092-01bbbf92970c.webp", "image/webp"],
  // The home page comes alive (14 Dec 2026, morning): 5-second loops of the lit windows and the three steps.
  "win-star.mp4": [H + "0e9df047-8866-4822-872d-8b21f217347a.mp4", "video/mp4"],
  "win-bells.mp4": [H + "ff760ebb-80bc-4063-9200-3c6e740b226b.mp4", "video/mp4"],
  "win-bauble.mp4": [H + "af0c48b3-6bbb-412a-81a8-15eb51681d16.mp4", "video/mp4"],
  "win-tree.mp4": [H + "df2c951b-a42c-4b0e-beaf-054a76bfda2b.mp4", "video/mp4"],
  "win-gift.mp4": [H + "27a6dacd-22d0-4a31-92f6-c0b8865c96b8.mp4", "video/mp4"],
  "step-hat.mp4": [H + "2b38171b-caef-42c7-a4fd-e133f2a59844.mp4", "video/mp4"],
  "step-tag.mp4": [H + "1ada828d-6516-4eb2-b14c-ae335f605ce5.mp4", "video/mp4"],
  "step-open.mp4": [H + "cde48796-a47f-4a34-af05-98bec1041f47.mp4", "video/mp4"],
};
export const revalidate = 31536000;
// Videos are asked for in pieces (iPhones will not play a video without that), so a Range request gets just its part.
export async function GET(req, { params }) {
  const { name } = await params;
  const a = ART[name];
  if (!a) return new Response("Not found", { status: 404 });
  const r = await fetch(a[0], { next: { revalidate: 31536000 } });
  if (!r.ok) return new Response("Unavailable", { status: 502 });
  const buf = await r.arrayBuffer(), size = buf.byteLength;
  const head = { "content-type": a[1], "cache-control": "public, max-age=31536000, immutable", "accept-ranges": "bytes" };
  // Vercel's edge would keep the whole video and hand it back even when a phone asks for one piece, which iPhones
  // refuse to play; so videos skip the edge (browsers still keep them) and every piece request is answered here.
  if (a[1].startsWith("video/")) { head["vercel-cdn-cache-control"] = "no-store"; head["cdn-cache-control"] = "no-store"; }
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (m && (m[1] || m[2])) {
    let start = m[1] ? parseInt(m[1], 10) : Math.max(0, size - parseInt(m[2], 10));
    let end = m[1] && m[2] ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { ...head, "content-range": `bytes */${size}` } });
    return new Response(buf.slice(start, end + 1), { status: 206, headers: { ...head, "cache-control": "no-store", "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) } });
  }
  return new Response(buf, { headers: { ...head, "content-length": String(size) } });
}
