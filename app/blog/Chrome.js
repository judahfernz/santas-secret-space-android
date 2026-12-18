"use client";
import { TopBar, Footer, useSession } from "../components/ui";

// The site's top bar (with the signed-in profile button) and footer, around the server-rendered blog pages.
export function BlogTop() {
  const [session] = useSession();
  return <TopBar session={session} />;
}
export { Footer };
