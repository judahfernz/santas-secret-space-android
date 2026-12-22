// Part 47 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## New Year goals (22 Dec 2026)

**The goals board** (\`/g/<group>/goals\`, and a "Goals for <year>" row on the group's Home)
- From 29 December each person can set up to 3 goals for the coming year (up to 140 letters each). Everyone in the group sees them. Setting and rewording stay open until 31 January, so latecomers get a turn.
- Each person marks their own goals On track, Struggling or Done, any time. Tap the same mark again to clear it. Only the person who set a goal can change, reword or take it off.
- Family can cheer someone else's goal (once each; tap again to take it back). You can't cheer your own.
- On 31 December the board shows how the year went: goals done out of goals set, each person's tally, and who did every one of theirs. This recap stays up until 31 January, above the new year's board.
- The Home row shows from 29 December, and all year once anyone in the group has a goal.

**Nudges** (the daily job; each person gets each one once per group)
- 29 December: "Set your goals for <year>" to everyone in every group.
- 1 April, 1 July, 1 October: a check-in to anyone whose goals aren't all done.
- 31 December: "How did <year> go?" to everyone who set a goal.
- They can be switched off like every other update.

**Private goals**
- The wishes jar has a new choice, "A goal for me". It's sealed like every wish until New Year's Eve, when the jar opens.

**Data**
- New tables only: group_goals, group_goal_cheers, group_goal_log (every add, reword, mark, cheer and removal) and group_goal_nudges. Taking a goal off only marks it removed; nothing is deleted.
- Dates use UTC so they're the same for every country.

`;
