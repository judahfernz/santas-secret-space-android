// Part 34 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## Video messages and status (21 Dec 2026, afternoon)
- **Video messages** (up to 15 seconds) in the group chat and in every live game's chat (poker and the rest): with the box empty, tap the green **camera** button, tap the big red button to record (it stops by itself at 15 s), watch it back, then **Send** or **Retake**. The flip button switches between front and back camera. The phone asks once for the camera and microphone. Videos show as a small card; tap to play with sound.
- **Status** (like stories, gone after 24 hours): a row of rings at the top of the group's **Home** and **People** tabs, and a ring around a person's picture on their **profile**. "Add yours" records a video (up to 15 s) or picks a video or photo from the phone, with an optional caption. Coloured ring = something you haven't watched; grey = all watched. In the viewer: tap right for next, left to go back, hold to pause. On your own: **Seen by N** (only you see who), **Add more**, **Remove** (up to 10 a day). Admins can remove anyone's.
- **Privacy:** files are kept in a private store on Vercel (santas-media, Vercel Blob, private). Nobody can open them by link; the site plays them only to members of the group they were shared in. Signed-out people and other groups get nothing.
- **Limits:** 15 seconds, 4 MB a file, 20 uploads per person per 10 minutes, shares the 10-a-minute chat limit.
- **Records (new tables and new fields only):** media (every file: who, which group, what for, size, length), status_posts and status_views; group_messages.media_id and game_chat.media_id point at a video. After 24 hours a status is no longer shown but is kept; removals only mark. Nothing existing changed.
- **Costs:** Vercel Blob is billed by storage and transfer (see the 21 Dec chat for figures). Short family clips stay small, but the store keeps every file, so storage grows over time.

`;
