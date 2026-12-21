// Part 33 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Voice messages in game chat (21 Dec 2026, afternoon)
- In any live game's chat (Hold'em, Blackjack, Roulette, Tombola, Sketch & Guess, party games, Word Tiles): with the text box empty, the red **mic** button records a voice message. Talk for up to **30 seconds** (it stops by itself at 30), then **Send**, or ✕ to throw it away. The phone asks once for the microphone.
- It shows as a small play bubble with its length; the pop-up over the game says "sent a voice message (8s)". Only members of the group can play it (signed-out people and other groups get nothing). The watch/TV screen doesn't play them.
- Limits: 30 seconds and about 450 KB each; shares the 10-a-minute limit with typed messages. Voice can't be checked by the word filter, so the sender can remove their own, and a group admin can remove any (as with typed messages).
- **Records (new table and one new field only):** game_chat_voice keeps each recording (who, when, length, type); game_chat.voice_id points at it. Nothing existing changed.

`;
