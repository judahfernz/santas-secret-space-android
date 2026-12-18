// robots.txt: the public pages are open to search engines; private spaces, sign-in and the organizer panel are not.
export default function robots() {
  const site = (process.env.APP_URL || "https://santassecret.space").replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: ["/", "/blog", "/how"], disallow: ["/api/", "/organizer", "/profile", "/signin", "/go", "/c/", "/g/", "/groups", "/push-icon/", "/og/", "/no/organizer", "/no/profile", "/no/signin", "/no/go", "/no/c/", "/no/g/", "/no/groups"] }],
    sitemap: `${site}/sitemap.xml`,
    host: site
  };
}
