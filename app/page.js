import HomeServer from "./HomeServer";

export const revalidate = 600;
export const metadata = {
  title: { absolute: "Santa’s Secret Space: free Secret Santa generator with wishlists" },
  description: "Free online Secret Santa generator. Invite with one link, draw names in secret (couples kept apart), share wishlists and chat anonymously. Works in any browser.",
  alternates: { canonical: "/", languages: { en: "/", nb: "/no", "x-default": "/" } }
};

// The landing page (the Norwegian one is app/no/page.js).
export default function Page() { return <HomeServer lang="en" />; }
