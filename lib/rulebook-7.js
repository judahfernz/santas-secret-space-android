// Part 7 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## 7c. Party games

Added 9 Dec 2026. Ten clean, teen-friendly games the whole group plays together on their phones, usually in the same room. They are tucked away for now (9 Dec 2026): open them from **Games → Start a game → Party games** (their own category next to Live games). Tapping it goes straight to the party games page, where you pick a game (no dropdown, from 9 Dec 2026), or go to /g/{group}/party. Nothing on Home or the Games tab advertises them until someone starts one. Nothing involves drinking: points and silly, kind forfeits replace it.

**Who can start one.** Any member can start a party game and becomes its host. Only one party game can be open in a group at a time. When it starts, everyone in the group gets a notification (and a bell item) to join. The host can tap "Notify everyone" again, at most once every 3 minutes. While a game is open or on, a strip on Home and Games says who started it and how many have joined.

**Hosting.** The host chooses the game and its length, and whether they play as well as host. The host starts the game once enough people have joined (each game shows its minimum), moves it on (Reveal now, Next, Start voting), can skip a stuck turn, give anyone a bonus point, hide anything a player typed, and end the game for everyone. People can join mid-game from the next round, and can leave at any time; their turn is skipped.

**The ten games.**
- 👉 **Most Likely To** (3+): a prompt appears; everyone secretly votes for who fits best. The most-voted person gets a point, and so does everyone who voted for them.
- 🖐️ **Never Have I Ever** (2+): everyone starts with five fingers. Tap "I have" to lose one. The reveal shows who has and hasn't. Most fingers left wins.
- 🔥 **Hot Seat** (3+): take turns answering a fun question out loud, truthfully or with a bluff, then secretly tapping which. Others guess; right guesses score, and the hot seat scores for everyone fooled.
- 🕵️ **Fib Finder** (3+): a surprising true fact with a word missing. Everyone types a fake answer, then picks the real one from the mix. 2 points for the real answer, 1 for each person your fib fools. Typing the real answer is refused.
- 🧝 **Who's the Elf?** (3+): everyone sees the same secret place except one person, the elf. Ask each other questions out loud for a few minutes, then vote. Catching the elf scores for its voters; the elf scores 2 for escaping and 2 for guessing the place.
- 🤥 **Two Truths and a Lie** (3+): everyone writes three statements and marks the lie, then each person's three come up for a vote. A point for spotting it; the writer scores for everyone fooled.
- 🎭 **Act It Out** (2+): charades. Only the actor sees the word. The actor taps "Got it" and who guessed (both score), and can skip three words a turn. 45, 60 or 90 seconds a turn; easy or harder words.
- 🎡 **Wheel of Dares** (2+): spin for a quick, kind, safe dare to do in the room. Do it for a point or pass. The host picks which kinds of dare are on (silly, talent, kind, festive).
- 🃏 **Card Rules** (2+): a clean version of a card-rules party game. Take turns flipping a card; each rank has a rule or mini challenge for the room, sometimes with a question or a dare. Ends when the deck runs out.
- ↕️ **Higher or Lower** (1+): guess whether the next card is higher or lower (aces high). Each right guess is a point; bank them and pass whenever you like. A wrong guess ends your turn.

**Keeping it clean.** Every prompt, question, fact and dare is written for all ages: no drinking, romance, body or bathroom humour, risky stunts, money or anything mean. Anything players type (fibs, statements) is checked: links, emails, long numbers and rude words, including ones spelt with numbers or symbols, are refused. The host can also hide any typed answer. Secrets (votes, the elf, the lie, who wrote which fib) stay hidden until the reveal.

**New look (20 Dec 2026).** Party games now use the same cards, colours and layout as the other games:
- **Choosing:** one calm list (two columns on a computer). Each game shows its picture, a one-line hook ("Vote who in the room fits the prompt."), how many players and about how long. Tapping a game opens its sheet: what you'll do, **How it plays** in three steps, the settings (how long, time per turn, words, kinds of dares) and **Start**.
- **Waiting room:** a line says how many more players are needed, then the players, then one big button (Join, or Start for the host). The host's Share, Notify and End game sit in one row inside the same card.
- **Playing:** a slim line names the game and whose turn it is. The host's next step for the round (Reveal now, Start voting, Time to vote, Next) is one big button inside the game card, with Share, **⋯ More** (Give a point, Skip a turn) and End game in a row underneath. The rainbow of game colours is gone: pine green, holly red and gold, like everywhere else.

**Saved.** Every game, player, move and result is kept (party_sessions, party_players, party_moves, party_log). Nothing is deleted; players who leave are marked as left.

`;
