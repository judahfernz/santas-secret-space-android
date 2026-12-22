import "./globals.css";
import "./ui-kit.css";
import "./v6.css";
import "./skins.css";
import "./skins-more.css";
import "./skins-sunset.css";
import "./motion.css";
import "./invite.css";
import RegisterSW from "./components/RegisterSW";
import InstallPrompt from "./components/InstallPrompt";
import Track from "./components/Track";
import Journeys from "./components/Journeys";
import MiniTable from "./components/MiniTable";
import { SKIN_BOOT } from "@/lib/skins";
import { LANG_BOOT, LANG_HIDE_CSS } from "@/lib/lang";
import Translator from "./components/Translator";
import WatchMode from "./components/WatchMode";
import Delights from "./components/Delights";

// The browser's "this site can be installed" offer can arrive before the page's scripts start, so catch it
// straight away and keep it for the install pop-up and the Add to home screen buttons (it can be used once).
// An invite from the home page's snow globe carries ?for=Name: put the name into the join form's saved draft before the page starts.
const FOR_BOOT = "try{var m=location.pathname.match(/^(?:\\/no)?\\/c\\/([^\\/]+)/),f=new URLSearchParams(location.search).get('for');if(m&&f){var k='ss-draft-'+m[1];if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({f:{name:f.slice(0,60)}}))}}catch(e){}";
const CATCH_INSTALL = "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__ssBip=e;window.dispatchEvent(new Event('ss-bip'))});window.addEventListener('appinstalled',function(){window.__ssBip=null;try{localStorage.setItem('ss-installed','1')}catch(e){}});";

export const metadata = {
  metadataBase: new URL(process.env.APP_URL || "https://santassecret.space"),
  title: { default: "Santa’s Secret Space: free Secret Santa generator", template: "%s · Santa’s Secret Space" },
  description: "Draw names, share wishlists and keep the surprise. A free Secret Santa generator for families, friends and office parties, in any country.",
  applicationName: "Santa’s Secret Space",
  keywords: ["Secret Santa", "Secret Santa generator", "Secret Santa online", "gift exchange", "family Secret Santa", "office Secret Santa", "wishlist", "draw names"],
  category: "lifestyle",
  appleWebApp: { capable: true, title: "Santa’s Secret Space", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: { type: "website", siteName: "Santa’s Secret Space", locale: "en_GB", url: "/", title: "Santa’s Secret Space: free Secret Santa generator",
    description: "Draw names, share wishlists and keep the surprise.", images: [{ url: "/icon/512", width: 512, height: 512, alt: "Santa’s Secret Space" }] },
  twitter: { card: "summary", title: "Santa’s Secret Space", description: "Draw names, share wishlists and keep the surprise.", images: ["/icon/512"] },
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {})
};
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0E2A22" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700;800&family=Mountains+of+Christmas:wght@700&display=swap" rel="stylesheet" />
        {/* 11 Dec 2026: the seasonal and festival looks (lib/seasonart.js). Bump ?v= when they change. */}
        <link rel="stylesheet" href="/looks/seasons.css?v=20261211" />
        <style dangerouslySetInnerHTML={{ __html: LANG_HIDE_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT }} />
        <script dangerouslySetInnerHTML={{ __html: SKIN_BOOT }} />
        <script dangerouslySetInnerHTML={{ __html: CATCH_INSTALL }} />
        <script dangerouslySetInnerHTML={{ __html: FOR_BOOT }} />
      </head>
      <body>{children}<RegisterSW /><InstallPrompt /><Track /><Journeys /><MiniTable /><Translator /><WatchMode /><Delights /></body>
    </html>
  );
}
