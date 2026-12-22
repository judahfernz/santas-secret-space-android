// Part 48 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Game chat notifications (22 Dec 2026)
- **Inside the game:** as before, the chat button shows how many messages you haven't seen, and new ones pop up over the game for a few seconds.
- **Red dot outside the game:** the group's Games tab shows a red count of game-chat messages you haven't seen, from games you've been in during the last 24 hours. It shows on the group page and on every game page's menu. At the top of the Games page, "New in game chat" lists those games with their counts; tap one to go straight back to that game. Opening the game clears its count.
- **Phone notification:** when someone posts a message, a voice message or a video in a game's chat, everyone else who's been in that game in the last 12 hours gets a notification ("💬 Card table · <group>", "Meera: Nice hand! 👏"). Tapping it opens that game. It also goes in the bell.
  - Nobody gets one while they're looking at the game (they see the pop-up instead).
  - At most one every 3 minutes per person per game, so a busy table doesn't flood phones.
  - It follows the person's notification setting like every other update.
- A watch screen (TV) never counts as being in the game.
- Data: one new table, game_chat_seen (who has been in which game and the newest message they've had). Nothing is deleted.

`;
