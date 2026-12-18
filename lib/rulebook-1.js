// Part 1 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `# Secret Santa – Organizer rule book

Also shown in the app at santassecret.space/organizer/rules (Organizer panel → Rule book). This document and the in-app page are the same text, and both are updated whenever a rule is added or changed.

## 1. Who can do what
- **Super organizer** (Judah): sees every organizer and Secret Santa, can manage any of them, is the only one who can change someone's email, and edits the wording of every email (see Emails and phone notifications).
- **Organizer**: anyone who creates a Secret Santa. Runs settings, people and the draw, can make co-organizers, and can delete it.
- **Co-organizer**: promoted by the organizer from people who joined. Manages people, settings and the draw. Can't delete, promote others or remove the organizer.
- **Participant**: joins via the invite link, keeps a wishlist, sees their match, and chats anonymously.
### Organizers who also play
- **Getting to the organizer panel:** the gold "You organize this Secret Santa" strip is gone everywhere. Organizers use the **profile menu → Organizer panel**, or the **Organizer panel** card on the Me tab (inside a Secret Santa it opens that Secret Santa).
- **In the organizer panel:**
  - The header button reads **My Santa view** when you've joined (or "See the invite page" if not), and opens in the same tab.
  - The left menu has the same link under the Secret Santa's tabs.
  - On the Dashboard, Secret Santas you've joined show "You're in" and a **My view** link on each row.
  - "Secret Santas you've joined" lists only ones run by someone else, so nothing appears twice.
- The organizer still can't see matches until the Secret Santa is ended; the Santa view shows only your own person.

## 2. Running a Secret Santa
### Setting up
- Create with a name. Budget, exchange day (a real date) and place, draw date and house rules are optional and editable until the draw.
- Each Secret Santa has its own invite link, plus a QR code for sharing in person.
- Joining needs only a name and email, confirmed with a 6-digit code. There are no passwords.
- Likes and the wishlist are optional and come after joining (Wishlist and Me tabs).
- Pasting a product link fills in its name, picture and price. If a shop blocks the page or its site is down, the name is taken from the link itself and a note says the shop didn't answer. A shop's error page ("503 Service Unavailable", "502 Bad Gateway", "Too Many Requests" and the like) is never used as a gift's name. This applies everywhere a link is pasted: wishlists, children's and grandparents' wishlists, the first wish when joining, and game prizes.
- With an exchange date set, everyone sees a countdown and can add it to their calendar.
- Each organizer can run up to 25 Secret Santas.
### The draw
- You need at least 3 people who haven't opted out.
- "Lock the draw now" works any time, after confirming the list of names.
- A scheduled draw date triggers automatically: when anyone opens the site, or at the daily 6 am IST check at the latest.
- Random shuffled circle: nobody gets themselves, and each person gives and gets one gift.
- **Exclusions** (Draw tab) stop two people drawing each other (couples, siblings). If no fair draw is possible, the draw stops and says so.
- In a group, the group's exclusions also apply, and the draw avoids repeating the group's previous matches (see Groups).
- Locking closes sign-ups and emails everyone their match.
### After the draw
- Anonymous Secret Santa Chat, limited to 10 messages a minute. Badges count unread messages only.
- Gift status (Picked, Bought, Given) is shared with the giftee without revealing who. Organizers see totals only.
- **Reminders** (Overview): one click emails people with an empty wishlist, or who haven't opened their match. Once per 12 hours each.
- "Opened" under People means that person looked at their page since the draw.
- Emails (and phone notifications; see Emails and phone notifications): draw; wishlist change (at most every 3 hours); chat (at most every 30 minutes); gift updates. Each person can switch extras off with **Updates** on their Me tab (this stops both the emails and the notifications), and optional emails can be switched off for everyone by the super organizer.
- Failed emails show under People and can be resent from the ⋯ menu.
### When plans change
- **Add more and redraw** (Draw tab, after names are drawn): for latecomers.
  - Type each new person's name and email (up to 20 at a time), then confirm. Names are drawn again for everyone, and everyone gets an email with their new person.
  - New people sign in with the email you entered. Someone who already has an account keeps their own name.
  - People who joined since the draw are included automatically. Anyone who opted out isn't put back in, and anyone already in is skipped; both are listed after the redraw.
  - Every addition is logged.
- **Unlock the draw** (Draw tab, after names are drawn): to let more people join with the invite link.
  - Everyone's current person is cleared and chats start fresh; everyone who joined stays in. The old round is kept in the records.
  - The invite link takes sign-ups again. Optionally pick a time to lock again automatically; otherwise lock it again from the Draw tab.
  - Locking again draws names for everyone and emails each person their new person. Every unlock is logged.
- Dropout or a swap: **Redraw and email everyone**. An ended Secret Santa can't be redrawn; use **Start a new round** instead.
- A redraw gives everyone a new match and a fresh chat and gift status (the old round is kept).
- Wrong email: the super organizer changes it, or the person is removed and rejoins.
- Deleting is organizer-only and hides the Secret Santa for everyone.
### Starting your own and inviting people
- **Anyone can start one:** every signed-in person can start their own Secret Santa (up to 25) or their own group, and becomes its organizer or group admin. Nothing needs to be switched on for them.
- **＋ Start** sits in the top bar on every page, including inside a Secret Santa. It offers **Start a Secret Santa** and **Start a group**, plus quick links to My Secret Santas and My groups when signed in. It shows as ＋ Start on phones too.
- **Me tab → Your spaces** lists every other Secret Santa and group the person is in, with buttons to start their own.
- **Invite people** at the top of the page and **People tab → Invite someone** (while sign-ups are open): shares the Secret Santa's invite link (the phone's share sheet, or WhatsApp on a computer, or Copy link). Anyone with the link can join until names are drawn, as before; the organizer sees everyone who joins and can remove people. After the draw it explains that only the organizer can add people (Add more and redraw).
- **Nudges to run your own:** a "Run one for your own crowd?" card on Home once someone has 3 wishes, and "Run the next one?" after the big reveal. **Not now** hides each one for good on that device.
- **Groups stay invite-only:** only group admins invite people to a group. Someone who starts a group is its admin.
- **Organizer panel** is no longer in the top bar; it's in the profile menu and on the Me tab for people who run something. Everyone else uses ＋ Start.
- On phones the top bar shows only the music button, ＋ Start and your profile button (see Your profile); My groups and Organizer panel are in the menus.
### Inviting and sharing
- **Invite people** sits at the top of every Secret Santa (while sign-ups are open, for everyone in it) and every group (admins only).
- It opens a small sheet with the link, **Share the link** (the phone's share sheet), **WhatsApp**, **Email app** and **Copy**.
- **Groups:** the sheet also sends personal email invites (one or more addresses). Groups stay invite-only: only admins see the button and the invite tools. Anyone with the group link can join, so admins should share it only with people they trust (Make a new link turns the old one off).
- After the draw there's no invite button on a Secret Santa; only the organizer can add people (Add more and redraw).

## 3. Privacy and kept data
### What everyone can see
- **People tab**: everyone in a Secret Santa can open anyone else's profile (likes, things to avoid, about, birthday day and month) and wishlist, before and after the draw.
- Nobody, including any organizer, can see who drew whom until the Secret Santa is ended. Matches are encrypted.
- **Name hidden on screen:** the name of the person you're buying for stays hidden until you tap reveal, so nobody spots it over your shoulder.
  - Hidden on the Home card, the gift progress ("Your gift for your person"), the chat list ("Your person", with a 🎁 instead of their initials) and inside the chat (title, message labels and the message box).
  - **Show name** in the chat or **Tap to show** on Home reveals it everywhere; **Hide** hides it everywhere.
  - It hides again each time the app is opened or goes to the background.
- **End the Secret Santa** (Draw tab, after the draw): every pairing is shown to everyone, and everyone gets the full list by email.
- Without ending it, an organizer can ask before revealing: each person chooses whether to share their own match.
### History and kept data
- **Me tab → Your Secret Santa history**: every Secret Santa a person has been in, by year. Ended ones show who they bought for and who bought for them.
- Nothing is erased:
  - A redraw or reopening starts a new round. Earlier matches and chats are kept in the database but no longer shown.
  - Deleting a Secret Santa hides it everywhere but keeps its data.
  - People who leave or are removed are recorded.
  - Gift elf ideas and the search log are kept.
  - People added with "Add more and redraw" are recorded, with who added them.
  - Groups, email templates and notifications only add new tables and fields; existing people, Secret Santas, matches and wishlists are never changed by them.

## 4. Wishlists, gift ideas and reservations
### Getting wishlists filled in
- **First wish when joining:** right after joining, a single box asks for "one thing you'd love". Paste a shop link (name, picture and price are filled in) or just type an idea.
- **Help me build my list:** shown on the join screen, the Wishlist tab and My wishlist page, and on the wishlist of every child or relative without an account (for the people who look after them, and group admins: "Help me build Aarav's list").
  - Pick a budget (same six ranges as the gift elf) and up to 4 interests (your own profile interests come first, or type your own).
  - The elf suggests 6 ideas with prices and a shop link; "Add to my list" puts one straight on the wishlist. "More ideas" adds 6 new ones, up to 5 rounds.
  - **Several shops and a picture (from 6 Dec 2026):** ideas are spread across the country's shops (about a third each, never all from one shop), and each idea shows one or two large example photos of that kind of item, from Wikimedia Commons (openly licensed, credited on the photo). The photo shows the kind of thing, not the exact product, and says "Example photo". Adding the idea to a wishlist keeps the photo. The gift elf's ideas get the same shop spread and photos (saved with the idea). Every photo search is saved (idea_images) so it's looked up once.
  - Every result is saved and reused, so the same picks never call Claude twice, and earlier picks are one tap away. Every search is logged. Up to 15 new searches per person per day.
  - Only shown while the Anthropic key is working.
  - **For children and relatives:** the same steps, worded for them ("What is Aarav into?", "Add to Aarav's list"). Children get child interests (Lego & building, dinosaurs, science kits and more) and age-appropriate, safe ideas; the age comes from the birthday year when it's known. What the family wrote about them is used too. Their ideas are saved separately from your own and count towards your 15 searches a day.
- **Ask for a hint:** after the draw, if your person's wishlist is empty, their card shows "Ask for a hint". They get an email (never saying who asked) linking straight to "Help me build my list".
  - Once every 3 days per person, only while their list is empty, and not if they've turned off email nudges (then the Santa is told to try the chat).
  - Every request is logged. The email's wording is editable under Emails.
- The "Get Santa-ready" checklist now says the elf can suggest wishes.
### The gift elf
- Shown on a Santa's Home tab under their person, while the Anthropic key works (checked working on 1 Dec 2026).
- Two questions first:
  - **Budget**: Under ₹500, ₹500–1,000, ₹1,000–5,000, ₹5,000–10,000, ₹10,000–20,000, or ₹20,000 and up. The range holding the group budget is marked. People in other countries see ranges in their own money (see Your profile).
  - **Kind of gift**, up to 3: Elf's pick, Tech & gadgets, Home & kitchen, Fashion & accessories, Beauty & self-care, Books & stationery, Food & treats, Hobbies & DIY, Fitness & outdoors, Toys & games, Personalised gifts, Experiences.
- The elf then gives 5 ideas for each kind, each with a price and a link to a shop search (Amazon.in, Flipkart, Myntra or Nykaa).
- **5 more ideas** under any kind adds 5 new ones without repeats, up to 30 per kind.
- **Add a twist**: pick up to 3 words (some come from the person's profile, plus Funny, Cozy, Practical and others) or type your own, and the elf searches again. There is no open chat with the AI.
- Everything is saved for good and reused:
  - The same search never calls Claude twice. Ideas reappear instantly, including after a redraw or for a later Santa of the same person.
  - Earlier budgets stay one tap away.
  - Every search is logged.
- Each Santa can make up to 40 new searches a day. Saved ideas are always available.
### Surprise me wishes
- Anyone can add one **Surprise me** wish to their list (the button under the link box): instead of a product it holds **hints** (things they love, sizes, what they already have) and an optional **budget**.
- It shows as a gold dashed card with "✨ Happy to be surprised", the hints and "Budget …". It has no link or stars.
- One per list. It can be reserved like any other wish.
- The gift elf reads the hints and budget as "happy to be surprised" rather than as a product to avoid.
- **Records:** a new surprise field on wishlists (existing wishes untouched, all set to not-surprise).

### Gift reservations (everywhere)
- **One wishlist, one set of reservations:** a person's wishlist is the same in every group and Secret Santa, so a reservation follows it everywhere. Reserve a gift in a family group and it shows as taken in the Secret Santa too, and the other way round.
- **Where:** open anyone else's profile from People, in any group or Secret Santa, or your person's card after the draw. Each wish has **Reserve** and **I bought this**.
- **Reserved** gifts show "🔒 Reserved" and are greyed out a little for everyone else, so nobody buys the same thing. **Bought** gifts are greyed out and crossed through, with "✓ Bought".
- **Names:** inside a group, members see who reserved it ("Reserved by Priya"). Inside a Secret Santa nobody's name is shown, only "Reserved" or "Bought". A reservation made from a Secret Santa never shows a name anywhere, even in a group, so it can't give a Santa away.
- **Your own reservations** say "by you", stay in full colour with a green border, and can be marked bought, un-reserved, or a bought mark undone. Only the person who reserved a gift can change it.
- **The person whose wishlist it is never sees any of this**, anywhere: not on their profile, their wishlist, or in emails.
- One reservation per wish, first come first served. If someone else already has it, you're told it's taken (with their name only when it was reserved in a group you share).
- Wishes of relatives without an account (children, grandparents) can be reserved the same way inside their group. The people who look after them see the reservations too.
- Secret Santa gift tracking (picked, bought, given, which tells your person how it's going) is separate and unchanged.
- **Records:** tables wish_claims and wish_claim_log, plus a new field saying which Secret Santa a reservation was made in. Un-reserving keeps the row (marked released); every change is logged.

## 5. Chats
### Secret Santa chats
- The Chats tab now opens straight into the conversation. On phones it fills the screen between the top bar and the tabs, with the box to type in at the bottom.
- A switch at the top flips between **your person** and **your Santa**, each with its unread count.
- Messages are split by day; new messages only scroll you down if you were already at the bottom (otherwise a "New messages" button appears). The box grows as you type. On a computer, Enter sends; on phones, use the send button.
- **Quick questions** fill the box for you to edit and send: "What size are you?", "Favourite colour?" and more for your person; "Thank you, Santa!" and more for your Santa.
- Anonymity is unchanged: your person sees you as "Your Secret Santa", and their name stays hidden until you tap Show name.
- **Everyone chat:** a third chat, **👥 Everyone**, for all the people in the Secret Santa together, like the group chat in a group. The switch at the top reads **Person · Santa · Everyone** (Person shows their first name once you tap Show name).
  - **Names are shown here**, with each person's initials and colour, and the chat says so: "Everyone sees your name here. Your Santa chats stay secret." Messages from the two secret chats never appear in it.
  - **Open before and after the draw.** Before names are drawn it's the only chat on the Chats tab, with a note that the secret chats open at the draw. Afterwards it sits next to them, with its own unread count.
  - **Who:** everyone who joined and didn't opt out; after the draw, everyone in the draw. Nobody else can read or write.
  - **Same rules as group chat:** up to 1,000 characters, 10 messages a minute, the last 200 shown. The writer can remove their own message, and the organizer and co-organizers can remove any. Removed messages show as "Message removed" and are kept.
  - **Notifications:** the others get the "Group chat: new messages" email and phone notification ("Asha wrote in Family Christmas 2026"), at most every 30 minutes per person per Secret Santa, and not while they have the chat open. It opens straight into the Everyone chat, and follows each person's Updates switch and the super organizer's switch for that email.
  - **Records:** new tables (contest_group_messages, contest_group_reads). Nothing existing changed.
`;
