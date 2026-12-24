// Part 56 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Treasure hunt (24 Dec 2026)
A live game under Games → Live games → Treasure Hunt (and a strip at the top of Home and Games while one is on).

**Setting up (the organizer)**
- Anyone in the group can set one up: a name, a rough area (optional, e.g. "the house and back garden"), how long it runs (30 min to 2 hours) and how many clues (1–30, more can be added later).
- Each clue has words, a picture or a PDF (or both), and an optional hint. A picture or PDF can be up to 4 MB; photos are shrunk on the phone first.
- 🖨️ Print QR codes: one code per clue, to hide at the spot that clue leads to. Each code is a plain link, so any phone camera can scan it.
- 🚀 Launch: every clue needs words or a picture first. Launching tells everyone in the group and starts the countdown.
- Organizers are whoever set it up plus the group's admins. They see every clue and photo and don't play.
- While it's on: photos to check (Approve, or Try again with a reason), the leaderboard, +10 minutes, End now, and the QR codes.
- Only one hunt is on or being set up in a group at a time. Past hunts stay, with their results and reels.

**Teams**
- Anyone in the group signs up a team: a name, a badge (12 Christmas emoji) and teammates' names, which can be anyone (kids, cousins, friends) and can be left blank.
- Every team has a team link. Anyone with it can join that team, even if they're not in the group. They need to sign in, and they only see the hunt, never the rest of the group. Each person is on one team per hunt and can leave.
- Teams can sign up before launch; their first clue appears the moment it starts.

**Playing**
- A team sees one clue at a time (clue 3 of 5), with a trail showing how far they've got. Later clues and their pictures can't be seen until the team reaches them.
- 💡 Hint: tap to open it if the clue has one. Hints used are counted.
- Every step needs a team photo at the spot:
  - Scan the clue's QR code (in the app with 🔳 Scan the code, or with the phone camera), then take the photo: approved at once, next clue.
  - Or just take the photo: it goes to the organizer, who approves it or sends it back with a reason. Scanning the code while waiting approves it straight away.
  - A code for a later clue says "solve clue 2 first"; an old one says it's already found.
- Notifications: the group when it starts; organizers when a photo needs checking; the team when a photo is approved or sent back, and when they find the treasure.

**The end**
- The hunt ends when the countdown runs out, when the organizer ends it, or when every team has found every clue.
- Leaderboard: most clues found, then whoever finished first, then whoever got their last clue soonest.
- Each team gets a reel: a slideshow of their photos in clue order (title card, each photo with a slow zoom, the clue number and time, then a 🏆 card). "Save video" saves it to the phone. A team that finishes early can watch theirs straight away; once the hunt is over, everyone in the group and every team can watch every team's reel.

**Data**
- New tables only: hunts, hunt_clues, hunt_teams, hunt_players, hunt_finds, hunt_hints, hunt_log (every action). Nothing is deleted; taking a clue out or leaving a team only marks it.
- PDFs are accepted only for treasure hunt clues.

`;
