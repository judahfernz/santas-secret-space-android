// Part 64 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `
## Virar: the family calling game, live (27 Dec 2026)
- **Where:** Games → Start a game → Live games → **Virar**. For 3 to 10 players, one table per group at a time. It shows in the Live now strip while it's open or on, and its result goes on the Results page.
- **Cards out:** 52 is divided by the number of players and the remainder comes out, lowest first. 3 players: 17 cards each, one 2 out. 4: 13, none out. 5: 10, two 2s out. 6: 8, all four 2s out. 7: 7, three 2s out. 8: 6, all four 2s out. 9: 5, the four 2s and three 3s out. 10: 5, two 2s out. When only some of a rank go, clubs go first, then diamonds, hearts, spades.
- **Calling:** starting after the dealer, everyone calls how many hands they'll make. The calls can't add up to the number of cards each person holds, so the dealer (who calls last) has one number they can't pick.
- **Playing:** the player after the dealer leads. Follow suit if you can. The highest trump wins, or the highest card of the suit led. The winner leads next. The app only lets you play a card that's allowed.
- **Trumps:** whoever calls the most hands picks the suit, or no trumps, every round, once all the calls are in. If two people tie for the most, it's the one who called it first.
- **Scoring:** exactly your call scores double it. Over or under loses the call plus the difference (call 5, make 4: -6). Calling and making every hand adds 50; all but one adds 25 (with 8 cards: 66 for 8, 39 for 7). Calling 0 and making 0 scores 0.
- **Host:** starts the game, lets late joiners in (they play from the next round), can move for someone who's away (the smallest call, their longest suit as trumps, or their lowest card), remove someone, or end the game. If the host leaves, the next player becomes the host. The host or the next dealer deals each round. A round that isn't finished when the game ends doesn't count.
- **Leaving:** the app finishes the round for whoever left; their score stays on the scorecard.
- **Privacy:** each phone only ever gets its own cards. The watch screen shows no hands.
- **Changing a rule:** cards out, bonuses and scoring are at the top of lib/virarRules.js.
- Data: new tables only (vr_games, vr_seats, vr_requests, vr_moves, vr_log). Every call and card is kept.
`;
