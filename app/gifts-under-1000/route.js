// Short link for Instagram: santassecret.space/gifts-under-1000 → gift list #3 (query string kept for UTM tags).
export function GET(req) {
  const u = new URL(req.url);
  return Response.redirect(new URL(`/gifts/secret-santa-gifts-under-1000-nobody-has-heard-of${u.search}`, u), 308);
}
