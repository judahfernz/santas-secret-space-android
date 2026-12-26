// Part 61 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Helping each other: suggested dates, secret gift ideas and chip-ins (25 Dec 2026)
**Suggested birthdays and anniversaries**
- On someone's profile in a group, anyone can tap "Know X's birthday? Suggest it" if X hasn't added one. For a couple linked as "married to" in the family tree (both with accounts), anyone else can suggest their anniversary.
- A suggestion shows as "birthday 4 Jul (suggested by Asha)" on the profile, Home and calendar straight away. No birthday reminder emails go out for it until it's confirmed.
- The person (or either partner) gets a notification and a box at the top of Home: "Yes, save it" or "Not right". For a relative without an account, the people who look after them (or an admin) answer.
- Confirming only fills an empty date: a date that's already saved is never changed. You can't suggest your own date, and nobody can suggest a date once one is saved.

**Secret gift ideas**
- Every profile (except your own) has a "🤫 Ideas and chip-ins for X" section. Anyone can suggest a gift (name, optional link, price and note).
- X never sees this section or anything in it: not on their profile, not on their wishlist, not on Home. Everyone else in the group does.
- Anyone else can reserve an idea, then mark it bought, or undo. Only the person who added an idea, or an admin, can remove it.

**Chip in together**
- "Start a chip-in": put a gift forward (anything, or one of X's wishlist items) with an optional price and an optional "at most N people". You're in straight away, and everyone in the group except X is notified.
- Others tap "I'm in" (or Leave). Everyone sees who's in and, if there's a price, about how much each person pays. Open chip-ins also show on Home ("🤝 Chip in together").
- Only the person who started it decides: "Go ahead with N" (everyone in is told, with the share) or "Call it off". If it's from X's wishlist, going ahead also reserves that wish so nobody else buys it. Later they can "Mark bought".
- Notifications: a new setting, "Family: chip-ins, gift ideas and suggested dates".
- Data: new tables only (date_suggestions, gift_ideas, gift_idea_joins, suggest_log). Nothing is deleted; every step is logged.

`;
