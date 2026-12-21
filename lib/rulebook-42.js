// Part 42 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Journeys: where people get stuck (22 Dec 2026)

- Organizer panel → **Journeys** (super organizer only) shows what people do inside the app, so you can see where they give up:
  - funnels: getting started, from a Secret Santa invite, from a group invite, games, the planner, keepsakes;
  - errors people were shown, with the exact message;
  - frustrated taps (the same button 3 times in a second);
  - where visits end;
  - slowest server calls and pages, crashes, devices;
  - any single visit, step by step.
- What's recorded: the screen (page and tab), the label of the button tapped, error messages shown, timings and crashes. Key steps (signed in, joined a group, added a wish, joined a Secret Santa, started or finished a game, used the planner or keepsakes) are recorded by the server when they succeed.
- Never recorded: anything typed (messages, wishes, names entered), email addresses or links.
- Browsers set to "Do not track" or Global Privacy Control, and bots, are left out.
- It's separate from the public website's visitor counts (Traffic), which are unchanged.
- Rows are only ever added.

`;
