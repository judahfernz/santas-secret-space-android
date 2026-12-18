import HomeServer from "../HomeServer";

export const revalidate = 600;
// The Norwegian landing page: the same page, shown in Norwegian (the browser translates it, see lib/lang.js),
// with Norwegian guides and a Norwegian title and description for search engines.
export const metadata = {
  title: { absolute: "Santa’s Secret Space: gratis nissetrekning med ønskelister" },
  description: "Gratis hemmelig nisse på nett. Inviter med én lenke, trekk navn i hemmelighet (par holdes fra hverandre), del ønskelister og chat anonymt. Virker i alle nettlesere.",
  alternates: { canonical: "/no", languages: { en: "/", nb: "/no", "x-default": "/" } },
  openGraph: { type: "website", siteName: "Santa’s Secret Space", images: [{ url: "/icon/512", width: 512, height: 512, alt: "Santa’s Secret Space" }], locale: "nb_NO", url: "/no", title: "Santa’s Secret Space: gratis nissetrekning", description: "Trekk navn, del ønskelister og bevar overraskelsen." }
};

export default function Page() { return <HomeServer lang="nb" />; }
