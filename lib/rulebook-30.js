// Part 30 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Who can do what in a group: owner, admins, members, game organizers (21 Dec 2026)
- **Owner (👑, one per group):** whoever made the group. Can do everything an admin can. **Nobody can remove the owner, take away their admin role, move them or give them an end date.** The owner can't leave either until they hand the group over. Only the owner hands it over: Group settings → Members and admins → **Make owner** next to someone (the old owner stays an admin). The super organizer can also hand a group over if the owner is unreachable.
  - Groups made before 21 Dec got an owner the first time they were opened: whoever made the group if they're still in it, otherwise the admin who's been in it longest.
- **Admins:** invite and remove people, move people to another group, make or remove other admins, temporary members, group settings. A group always keeps at least one admin.
- **Members:** everyone can invite people (since 18 Dec), make anything in the group, and leave.
- **Game organizers are separate:** who runs a game (the host, the dealer, co-organizers at a card table) is set inside each game and has nothing to do with group roles.
- **Moving someone who joined the wrong group:** Group settings → Members and admins → **Move** next to them, pick the other group. You need to be an admin of both groups. They're added to the other group, taken out of this one (kept on record, like Remove), and get a notification. No new invite link needed. They stay in any Secret Santa they'd already joined. The owner can't be moved.
- **Records (new table only):** group_owners keeps every ownership, oldest first, with who handed it over; the latest row is the owner. Moves are in group_log as "moved-out" and "moved-in" in both groups. Nothing existing was deleted.

`;
