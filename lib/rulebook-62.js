// Part 62 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Treasure hunt: Start works after the planned time (26 Dec 2026)
- Fix: 🚀 Start the hunt failed once the planned start time had passed, because saving refused a past time. A planned time that wasn't changed is now accepted; a new time must still be in the future.
- Organizer override: a big **🚀 Start the hunt now** button sits right under the countdown at the top of the organizer's hunt page. It starts the hunt immediately, whatever the planned time or countdown says. There's no pop-up: the first tap changes it to "Tap again to start it now", and the second tap starts it. The clock runs from that tap.
- Blank clues (for example an extra one added by mistake) no longer block the start. They're left out when the hunt starts: hidden, not deleted, and logged. Only a hunt where every clue is blank can't start.
`;
