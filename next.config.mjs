export default {
  // The share pictures for games read their fonts from assets/fonts at run time; make sure they ship with that route.
  outputFileTracingIncludes: { "/og/game/[id]": ["./assets/fonts/*"] },
  // santassecret.space/no is the Norwegian version: the same pages, shown in Norwegian (see lib/lang.js).
  // The blog has its own Norwegian guides, so it is told which language was asked for.
  // Since 17 Dec 2026 the public website (home, How it works, games, gift lists, guides) is built in the v1 red-and-gold
  // design by app/s/[[...p]]/route.js; these rules send those pages there first. The app's own pages are not listed.
  async rewrites() {
    const site = ["/", "/how", "/games", "/games/:a", "/games/party-games/:b", "/features/:a", "/gifts", "/gifts/:a", "/blog", "/blog/:a"];
    const s = p => p === "/" ? "/s" : "/s" + p;
    return {
      beforeFiles: [
        ...site.map(p => ({ source: p, destination: s(p) })),
        { source: "/no", destination: "/s/no" },
        ...site.filter(p => p !== "/" && !p.startsWith("/gifts")).map(p => ({ source: "/no" + p, destination: "/s/no" + p }))
      ],
      afterFiles: [
        { source: "/no/blog", destination: "/blog?lang=nb" },
        { source: "/no/blog/:slug", destination: "/blog/:slug?lang=nb" },
        { source: "/no/:path*", destination: "/:path*" }
      ]
    };
  }
};
