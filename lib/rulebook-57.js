// Part 57 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Treasure hunt: start time, rules, poster, no-QR (24 Dec 2026)
- **Starts by itself:** an organizer can set a start time. Until then teams can sign up and see the poster, the rules, a "Starts in" countdown and every clue as a locked card. At the start time the hunt launches itself (on the next visit; the hourly job at :30 UTC also starts it), tells the whole group and the organizer, and the countdown runs from the start time. "Start it now instead" is still there.
- **Sign-up strip:** while a hunt is open for sign-up or on, a strip sits at the top of the group's Home (and on Games) with Sign up / Play.
- **Rules:** a free-text box (line breaks kept), shown open before the start and folded during it.
- **Poster:** an optional picture at the top; tap to see it full size. Everyone in the hunt can see it.
- **QR codes on or off:** with them off there's nothing to print, no Scan button, and every team photo comes to the organizer to approve.
- **Clue cards:** ✅ found, 🧭 the one you're on, 🔒 hidden. Hidden clues' words and pictures never reach the phone.
- Clue words keep their line breaks, so verses look like verses.
- Data: new columns on hunts only (launch_at, rules, cover_id, qr).
- The Christmas Gnome Hunt (Fernandez family, 25 Dec 2026, 11:00 IST, 90 min, 9 clues, no QR) was set up by a one-time setup step at Judah's request. Its pictures are stored encrypted in the code (lib/seed/gnome.js) and only the live site can open them (HUNT_SEED_TOKEN).

`;
