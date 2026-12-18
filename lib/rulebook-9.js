// Part 9 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## 9. Emails and phone notifications
### Emails (super organizer)
- **Organizer panel → Emails** lists all 20 emails the site sends, grouped by purpose, each with when it goes out, who gets it and how often.
  - **Signing in:** sign-in code.
  - **The draw:** your person (names drawn, also sent on a redraw); the big reveal (when ended).
  - **Wishlists, chat and gifts:** wishlist updated (at most every 3 hours); chat message from your Santa and chat reply from your person (at most every 30 minutes each); gift picked; gift bought; your Santa asked for a hint (at most every 3 days).
  - **Organizer reminders:** add a wishlist; see your person (at most every 12 hours per Secret Santa).
  - **Groups and birthdays:** group invite; new Secret Santa in a group; Live Tombola: come and play (when a game opens, and when its caller taps Notify everyone); group chat: new messages (at most every 30 minutes per person per group; also sent for a Secret Santa's Everyone chat); birthday coming up (member); birthday coming up (relative not on the app).
  - **Family life, all year:** anniversary coming up (1 to 14 days before, once a year per couple); Sunday family digest (weekly, skipped on quiet weeks); your gift ideas (private, a week before the birthday of someone you saved ideas for).
- **Editing:** the subject, heading, text, button label and small print of each email can be changed.
  - Fill-ins like {{name}} or {{contest}} are replaced when the email is sent. Only the fill-ins listed for that email are accepted, so no template can reveal a match early.
  - A paragraph whose fill-in comes out empty is left out (for example "Budget: {{budget}}." when there's no budget).
  - **Double stars** make words bold. Everything typed is escaped, so it can't break the email.
- **Fixed parts** are always added automatically: the sign-in code box; the matched person's name with budget, exchange date and house rules; the reveal list.
- **Preview** updates as you type, using sample names. **Send a test to me** emails a copy marked [Test] to the super organizer.
- **Turning off:** wishlist, chat, gift, hint, group chat, birthday, anniversary, digest and gift-idea emails can be switched off for everyone. Sign-in, draw, reveal, invite and reminder emails can't. Switching an email off also stops its phone notification.
- **History:** every save and reset is kept. **Reset to default** brings back the original wording, and any earlier version can be loaded again. Edits live in new tables; the default wording stays in the code. Changes reach every email within about 30 seconds.
- Note: the default subjects of "Wishlist updated" and "Your person replied" include the person's first name ({{who}}). The super organizer can change them to "Your person" under Emails if inbox previews should stay anonymous too.
### Phone notifications
- Works from the browser-installed site, no app store needed.
  - **Android and desktop** (Chrome, Edge, Firefox): works in the browser or once installed.
  - **iPhone/iPad:** only after Share → Add to Home Screen (iOS 16.4 or later), opened from the home-screen icon. The switch explains this on iPhones.
  - Doesn't work inside WhatsApp/Instagram's built-in browser; the switch says to open the page in Chrome or Safari.
- **Turning on:** a "Turn on notifications" card on the Home tab (before and after the draw) and in chat; the full switch, with **Send a test** and **Turn off**, is on the Me tab under **Updates**. Each device is turned on separately.
- **What sends one:** the same moments as the emails, with the same limits: names drawn, the big reveal, wishlist updated, chat messages, gift picked or bought, hint requests, organizer reminders, a new group Secret Santa, group chat messages, birthdays, anniversaries, the Sunday digest and gift-idea reminders. Some are notifications only, never emails: the evening game reminder, nudges from family and the question reminder. Sign-in codes and group invites are email only.
- **Wording and pictures** can be changed by the super organizer (see Emails and phone notifications).
- **Privacy:** the lock-screen text never names who someone is buying for; it says "Your person replied" or "Your person updated their wishlist". Tapping opens the right page in the app.
- **Switches:** the person's **Updates** switch stops both emails and notifications. An email switched off for everyone (see Emails and phone notifications) also stops its notification.
- **Upkeep:** a phone that uninstalls the app or blocks notifications is switched off automatically after the first failed send (kept on record). Every send is logged. Signing keys are derived from the site's secret; changing that secret would mean everyone turns notifications on again.
### Push notifications (super organizer)
- **Organizer panel → Push notifications** lists every phone notification (20), with its picture, title and text, how many went out in the last 30 days, and whether it's on.
- **Editing:** change the title, text and picture. Fill-ins like {{contest}} or {{group}} work as in emails; only the listed ones are accepted. Pictures: the app icon, gift, Christmas tree, bell, chat bubble, birthday cake, star or Santa hat.
- **Preview** shows a phone lock screen with sample details as you type. **Send me a test** sends it to the super organizer's own devices with notifications on.
- **On or off** follows the email of the same name (see Emails and phone notifications).
- **Never name who someone is buying for** in a notification; it shows on the lock screen.
- **History:** every save and reset is kept; Reset to original brings back the default; any earlier version can be loaded again. Edits live in new tables (push_templates, push_template_log); defaults stay in the code.

### The bell: in-app notifications (8 Dec 2026)
- A bell sits in the top bar, right next to your profile button, with a red count of unread notifications. Tap it to see the list; tap an item to go there (it's marked read), or use "Mark all as read".
- Everything the site sends you is kept there: every email that has a phone notification (names drawn, the big reveal, chat messages, wishlist and gift updates, new Secret Santas in your groups, birthdays, anniversaries, the Sunday digest, your private gift-idea reminders) and every phone notification (game reminders, nudges, question of the day, Sketch & Guess invitations). You don't need phone notifications turned on to see them in the bell, and the bell still collects them when Updates is off (it's quiet and only shows in the app).
- Some reminders only go to the bell, never to email:
  - 1 hour left on today's game (11 pm where you are) if you haven't finished it.
  - 1 hour left to pull today's Daily Spin.
  - A Secret Santa in your group draws names within 24 hours and you haven't joined (once a day ahead, and again in the last 2 hours).
  - You've joined but your wishlist is empty, before the draw.
  - Names were drawn over a day ago and you haven't looked at your person yet.
  - The gift exchange is tomorrow (when the organizer entered the exchange date as a date).
  Each one shows at most once per person.
- In-app first, fewer emails: chat messages (from your Secret Santa or your person), group chat, wishlist updates, and "gift picked" or "gift bought" no longer email you if you've had the app open in the last 24 hours. You get them in the bell (and on your phone if notifications are on). If you haven't been around, the email still comes. Important emails (names drawn, the reveal, sign-in codes, invitations) always go by email.
- The bell counts only your own notifications; organizers never see anyone else's, and nothing about matches is shown to organizers.
- Kept data: each notification is saved (inbox), with when it was read; when an email was held back for the bell, that is logged too (inbox_log). Nothing is deleted.

`;
