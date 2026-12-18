// Lets phones "install" the site: Add to Home Screen opens it full-screen like an app.
export default function manifest() {
  return {
    name: "Santa’s Secret Space",
    short_name: "Santa’s Secret Space",
    description: "Draw names, share wishlists, chat in secret and keep your family groups and birthdays in one place.",
    start_url: "/go",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0E2A22",
    theme_color: "#0E2A22",
    categories: ["lifestyle", "social"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ],
    shortcuts: [
      { name: "My wishlist", url: "/profile#wishlist", icons: [{ src: "/icon/192", sizes: "192x192" }] },
      { name: "My Secret Santa", url: "/go?find=1", icons: [{ src: "/icon/192", sizes: "192x192" }] },
      { name: "My groups", url: "/groups", icons: [{ src: "/icon/192", sizes: "192x192" }] }
    ]
  };
}
