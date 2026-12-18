// Short link for Instagram: santassecret.space/desk-gifts-under-500 → gift list #2 (query string kept for UTM tags).
export function GET(req) {
  const u = new URL(req.url);
  return Response.redirect(new URL(`/gifts/secret-santa-gifts-for-colleague-you-barely-know${u.search}`, u), 308);
}
