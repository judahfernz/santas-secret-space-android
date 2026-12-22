// Part 51 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Pop-out window and your-turn notifications (22 Dec 2026)
**Pop-out window (floats over other apps)**
- At a card table, "📺 Pop out" (also 📺 in the full-screen bar) opens a small floating window that stays on top of other apps when you leave the app. It shows the hand number, the board, your cards, the pot, your chips and whose turn it is, and gets a thick gold border on your turn. Close it with "📺 Close pop-out" or the window's own ✕.
- Phones only open a floating window when you tap something, so it can't pop out by itself when you leave. Tap Pop out first, then leave.
- It needs a phone or browser that supports picture-in-picture (Android with Chrome, and Chrome or Edge on a computer). Where it isn't supported, the button doesn't show.
- The in-app mini table (the small window in the corner of other screens in the app) still works as before.

**Your-turn notifications**
- When it becomes your turn at Hold'em or Blackjack and you haven't had the table on screen for 12 seconds, you get a notification: "🃏 Your turn · <table>: 40 to call. Everyone's waiting on you." Tapping it opens the table. It also goes in the bell.
- Roulette: when bets open, everyone seated who isn't looking is told "🎰 Bets are open".
- Each turn is notified once. Nobody is told about their own move, and nobody is told while they're looking at the table.
- Data: one new table, card_views (when each player last had the table on screen). Nothing is deleted.

`;
