// Short link for Instagram: santassecret.space/5-gifts-under-500 → gift list #1 (query string kept for UTM tags).
export function GET(req) {
  const u = new URL(req.url);
  return Response.redirect(new URL(`/gifts/secret-santa-gifts-under-500-nobody-has-heard-of${u.search}`, u), 308);
}
