// Short link for Instagram: santassecret.space/more-gifts-under-1000 → gift list #6 (query string kept for UTM tags).
export function GET(req) {
  const u = new URL(req.url);
  return Response.redirect(new URL(`/gifts/more-secret-santa-gifts-under-1000-nobody-has-heard-of${u.search}`, u), 308);
}
