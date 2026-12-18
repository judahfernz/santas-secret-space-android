// Short link for Instagram: santassecret.space/gifts-under-300 → gift list #5 (query string kept for UTM tags).
export function GET(req) {
  const u = new URL(req.url);
  return Response.redirect(new URL(`/gifts/secret-santa-gifts-under-300-nobody-has-heard-of${u.search}`, u), 308);
}
