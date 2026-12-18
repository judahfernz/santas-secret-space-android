// Short link for Instagram: santassecret.space/more-gifts-under-500 → gift list #4 (query string kept for UTM tags).
export function GET(req) {
  const u = new URL(req.url);
  return Response.redirect(new URL(`/gifts/more-secret-santa-gifts-under-500-nobody-has-heard-of${u.search}`, u), 308);
}
