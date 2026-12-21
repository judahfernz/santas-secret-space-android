// Part 43 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Speed (22 Dec 2026)

- The group page downloads about 15% less (223 kB → 189 kB). The Games tab, chat, the wish builder and the look picker now load the first time they're opened.
- Server calls that make several database queries now run them side by side instead of one after another. Measured with a realistic database delay:
  - the sign-in check on every page: 144 → 59 ms;
  - opening a group: 459 → 222 ms;
  - the Today card: 340 → 255 ms;
  - the planner: 318 → 145 ms.
  What they return is unchanged.

`;
