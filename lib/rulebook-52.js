// Part 52 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## People lookup and wishlist safety (22 Dec 2026)
- **Organizer panel → Website → People lookup** (super organizer only). Type part of a name or email. For every matching account it shows: email, when the account was made and last seen, groups, Secret Santas, the wishlist as it is now, everything removed from the wishlist (when, and by whom) with a **Put back** button, and their tracked activity (signed in, added a wish, removed a wish…). Matches are never shown.
- If two or more accounts match, it says so: a wishlist belongs to an account (its email), so someone who signs in with a different email sees an empty list.
- **Removed wishlist items are now kept.** Before any wishlist item is removed, a full copy goes into a new table, wishlist_removed, with who removed it and when. Putting it back adds it to the wishlist again. Removals before 22 Dec 2026 were not kept.
- Only the owner can remove an item from their wishlist, one at a time. Nothing else in the app removes wishlist items. (Deleting a whole account would, but the app has no way to do that.)

`;
