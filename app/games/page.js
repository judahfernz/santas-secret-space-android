import { GamesIndex } from "./GameView";

export const metadata = {
  title: "Family games: Housie, Daily Spin, Sketch & Guess and more",
  description: "Live party games for the whole room (Housie, the Daily Spin slot machine, Sketch & Guess, Genius 10, card tables) and a little puzzle every day for the family.",
  alternates: { canonical: "/games" },
  openGraph: { title: "Family games on Santa’s Secret Space", description: "Party games on everyone's phone, and a daily puzzle for the whole family.", url: "/games", type: "website" }
};
export default function Page() { return <GamesIndex />; }
