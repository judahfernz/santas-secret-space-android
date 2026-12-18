// Part 12 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Wishes: links, typing by hand, and opening a wish (from 12 Dec 2026)

- **Fetching a shop link keeps trying for you.** Amazon (and some other shops) turn servers away in short bursts. The fetch now spreads its tries over about 20 seconds, switching between reading the page directly and a page-reading service, so one tap is enough. Before this, people had to tap Fetch two or three times. Tested with the shared link amzn.in/d/0fh6OM3u and three other Amazon products: all came back with name, price and photo on the first tap.
- If a shop still refuses, the message is honest: it only says "we guessed the name from the link" when we really did.
- **Add it by hand** has a **Link** box (optional). With a link typed in, "Fill in the rest from this link" fills only the boxes that are still empty, so nothing typed by hand is lost.
- **Every wish opens up.** Tap a wish's picture, name or "See it"/"Details" on any list (your own, your giftee's, a group's) to see the big picture, the full notes (cards cut notes to two lines), the price, how much it's wanted, and an "Open in [shop]" button. Edit from inside closes it and opens the form; claim buttons work inside it too.
- The Ask the elf log (elf_log) showed no failed searches; "Help me build my list" had three "garbled answer" errors on 7 Dec and none since.

`;
