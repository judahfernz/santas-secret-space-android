// Part 10 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `## 10. The site and the app
### Landing page, app install and upkeep
- The landing page opens with a 40-second "How it works" walkthrough in the hero, with the site's jingle as its soundtrack.
  - **Watch how it works** opens it in a big pop-up view from the start, with sound. The expand button next to the speaker does the same; ✕, tapping outside or Esc closes it.
  - Also at santassecret.space/how, and as an MP4 for sharing.
- **Save it as an app** (foot of the landing page, santassecret.space/#install): step-by-step cards for Android (Chrome → ⋮ → Install app) and iPhone (Safari → Share → Add to Home Screen). The card for the visitor's own phone is marked "Your phone", and there's a note for links opened inside WhatsApp or Instagram.
- **Android app (from 7 Dec 2026):** at the top of **Save it as an app**, **Download the Android app** gives the latest Android app (an APK, about 1 MB) from santassecret.space/android. It opens the site full-screen like any app, with notifications, and always shows the live site, so it never needs updating for new features. People open the downloaded file and, if the phone asks, allow installing from their browser. It's built and signed on GitHub (github.com/judahfernz/santas-secret-space-android, public; it holds only the app wrapper, and the signing key is kept in GitHub's secrets). Every download is logged (install_events, event apk-download). iPhones use the home-screen steps.
- The site installs like an app straight from the browser, no app store. It opens full-screen, has an offline page, and long-pressing the icon offers My wishlist, My Secret Santa and My groups.
- **"Get the app" pop-up:** a few seconds after anyone opens any page of the site in a phone browser, a pop-up offers the app (the logo, three reasons, and one button).
  - **Android (Chrome, Edge, Samsung Internet):** **Install app** opens the phone's own install dialog; one more tap and the app is on the home screen. Browsers never open that dialog without a tap, so the pop-up is that tap. If the browser hasn't offered an install, it shows the two menu steps instead.
  - **iPhone:** iPhones have no install dialog, so it shows the two Safari steps (Share, then Add to Home Screen) with an arrow towards the Share button.
  - **Inside WhatsApp, Instagram and other apps' browsers** (which can't install anything): on Android, **Open in Chrome** opens the same page in Chrome, where the pop-up offers the install; on iPhone it explains how to open it in Safari.
  - **How often:** at most once per visit. **Not now** hides it for a day. Once installed (or opened from the app) it never shows again on that phone. Computers only see it when the browser can install the site.
  - **Never in the way:** it waits while someone is typing (a sign-in code, a wish) or another pop-up is open, and doesn't show on the sign-in page.
  - **Records:** every time it's shown, tapped, installed or put off is logged with the kind of phone and the page, in a new table (install_events). Nothing existing changed.
- A weekly code clean-up runs every Monday at 00:20 IST. It only removes dead code, never touches data, and only deploys if the build passes with behaviour unchanged.
### Home page and layout
- **Greyed-out buttons:** a main button that can't be used yet (nothing typed, nothing picked) shows in neutral grey rather than faded red.
- **Signed in, the home page** opens with "Hi, (first name)", your Secret Santas and your groups side by side (stacked on phones), each with a start button. The feature tour, questions and install guide are still below. Signed out, the home page is unchanged.
- **Inner tabs have a slim header:** in a Secret Santa or group, only Home shows the big Christmas scene. Wishlist, People, Chats, Games and Me show a slim title bar, so the content starts higher on phones.
- **Finding your way back from a game (from 7 Dec 2026):** every game page (a game, Daily Spin, Live Tombola, Santa's Naughty List) has a bar right under the top bar that says where you are, for example "Fernandes family › Games › Advent calendar", with a big **Back** button that goes up one level: Back to Games from a game, and Back to All children from a child's page in Santa's book. On phones the bar stays in place while scrolling. From 9 Dec 2026 the bar matches the dark top bar (and each look's colours): a round Back button, then a small line that always names the group (with a house icon) and the steps under it, and the page you're on in bold underneath. Each step can be tapped.
- **The group's tab bar on game pages (from 7 Dec 2026):** on phones, game pages now show the group's own tab bar at the bottom (Home, Chat, Games, People, Me, with Games lit), so the rest of the group is always one tap away. On computers the trail at the top does this instead. Game pages use the slim header, so the game starts higher on the screen. The group's own tabs already show where you are in the tab bar, so they don't have the extra bar.
- **Laptops:** a group's Home uses the full width in two columns (what's happening, then people, Secret Santas, to-dos and dates beside it). A Secret Santa's Home already did this.
- **Top bar:** the start button now says "Start" on phones too. My Secret Santas and My groups are in your profile menu on phones.
- **Signed-out group links** show the group's name (already public in link previews) and "Members only", above the sign-in box.
- **Organizer panel on phones:** the tables (My groups, Games) become one card per row, and a Secret Santa's progress steps run down the page. The crumb on a Secret Santa says My Santas.
- **Emails list** shows subjects with sample names filled in, like the push list.
### Tidier phone screens (9 Dec 2026)
- **No site footer inside the app:** group pages, Secret Santa pages and game pages no longer end with the logo and the list of languages (that footer stays on the landing page, guides and sign-in). The language is still changed under Profile → Language.
- **Group Home:** the **Your to-dos** card only shows when there's something to do. **Or link a Secret Santa you already run** only shows when no Secret Santa is running. Birthdays and anniversaries are listed once, in **Coming up** (no longer also as chips under Today). Headings say **Today** and **Everyone (4)** instead of repeating the group's name.
- **My groups:** the birthday box is gone from this page; birthdays are set on the profile.
- **The Christmas tune:** on phones, the ♪ button leaves the top bar for signed-in people. It's now in the profile menu (**Play the Christmas tune**), on every screen size.
- **Secret Santa:** the gift tag on Home is smaller, so the chats and exchange date show sooner. **Add to home screen** cards no longer show on a phone where the app has already been installed from the site.
- **Game pages (advent calendar, weekly puzzle, one-off):** the bar at the top names the game, so the big title is gone for signed-in players and **Share** is a small button. Today's door comes first (**Door 9 is open · Play**, or **Door 9 done: 60 points** once played), then points, rank and streak. Streak freezes show as a small 🧊 badge on the streak; the longer note only appears once a freeze has saved a streak. **The family today** shows who has played as small chips and says what's needed, for example "1 more player today keeps the family streak" (the "0 days together" badge is hidden until there's a streak).
- **Game start cards (19 Dec 2026):** on the party game, card table, Sketch & Guess, Tombola and Daily Spin start cards, the gap above the start button is even and the empty space under it is gone; the same empty strip is gone from the bottom of cards like About you, Invite more people and Language. On a phone, the Hold'em felt's dashed ring no longer runs through the end seats.
- Layout only: nothing about the data changed.

- **Phone menus (9 Dec 2026):** on phones the Start menu and the profile menu span the screen with an even gap on both sides, instead of hanging off the left edge. Long menus scroll.
- **Confirm buttons (9 Dec 2026):** when a yes/no question has to wrap (for example **End game** in the party host bar, or settings rows on phones), it shows as a tidy card: the question on its own line, then the two buttons side by side.

### Live now and sharing live games (9 Dec 2026)
- **Live now:** every live game that's open or being played (Live Tombola, Sketch & Guess, Texas Hold’em, Blackjack, party games) shows right at the top of the group's Home and Games tab, above everything else, including today's game.
- **Share:** each live game in Live now has a **Share** button next to it (the phone's share sheet, WhatsApp, email or Copy). The link opens that game directly. Groups stay invite-only: the link only opens for members.
- **Inside the game:** the host also has a Share button: **Share table** in Dealer tools (Hold’em and Blackjack) and **Share the game** in the party host bar. The Live Tombola caller has **Share the game** next to Notify everyone, and the Sketch & Guess host has it in the waiting room (from 11 Dec 2026).

### Card tables on one screen (9 Dec 2026)
- While a table is live, the big title is hidden (the bar at the top names the game), and your cards, the bet buttons and the dealer's **Deal the next hand** button stay pinned at the bottom of the screen, above the group's tab bar, so nobody has to scroll.
- **Betting (Hold’em):** **Fold**, **Check** or **Call**, and **Raise** (or **Bet**). Raise opens a panel with quick amounts (Min, ½ pot, ¾ pot, Pot, All in, each showing the amount), big **−** and **+** buttons that step by the big blind (hold to step faster), and a confirm button (**Raise to 120**) with **Back**. The old slider is gone.
- **Your turn:** a red "Your turn" line pulses, the phone vibrates (Android; iPhones don't let websites vibrate) and plays a short chime.
- **Keep screen on:** a **Screen stays on** switch above your seat keeps the phone awake while you're at the table (on by default, remembered on that phone; only where the browser supports it).
- **Dealer tools** (Share table, Give chips, Notify everyone, End the game) are folded into one card below. Between hands, **At the table** lists everyone's chips; during a hand the table itself shows them. **Last hands** is folded.
- **Pot:** "Main pot and side pots" now only shows once someone is all in for less than the others (it used to show a side pot before the flop).

### Party games: starting the next one (9 Dec 2026)
- When a party game is over, anyone can tap **Start a new party game** (the host sees **Play another party game**). It used to be the host only, which left everyone else stuck on the results.
- Opening Party games after the last one has finished goes straight to the game picker. Someone who was playing when it ended still sees the results first.

### Nightly UI check (from 10 Dec 2026)
- Every night at about 00:17 India time a scheduled task builds a test copy of the site with test data, screenshots every screen on a phone and a laptop, fixes obvious layout problems (spacing, margins, alignment, cut-off or overlapping text, things hanging off the edge) and deploys them. It never touches data, features or wording, and logs every change in the project doc claude/ui-nightly-log.md.
- **11 Dec 2026 check:** tick boxes and round option buttons were stretching full width, which squeezed the text beside them (Live Tombola's prize list, Daily Spin's "How long"). They're now their normal small size. On phones, organizer tables kept a number apart from its unit ("6 … days"); the number and unit now sit together on the right.
- **11 Dec 2026, later:** **Watch how to play** moved to the top of each daily game's start screen, between the one-line goal and the Start button (it used to sit at the bottom of the rules, where few people saw it).
- **Santa's gift lists (11 Dec 2026):** the header on gift list pages shows the name on one line with a red **Start yours** button and the links (Gift lists, Guides, How it works) as a row underneath. Each gift shows the **real product photo** from the shop (tagged "Real product photo"). The "Get the app" pop-up no longer covers gift lists and guides.

### AI usage and cost (from 11 Dec 2026)
- **Organizer panel → AI usage** (super organizer): every call to Claude is recorded with the tokens it used and what it cost (Anthropic's list prices), by feature: gift elf, Help me build my list, daily blog guides, translations, question of the day, daily trivia and Talking Santa. It shows today, the last 7 days, this month, a bar per day for 30 days, the latest calls, who asked for the most gift ideas, and a rough estimate of the spend before tracking began (from each feature's own logs).
- **Cheaper model for everyday ideas:** the gift elf and Help me build my list use Claude Haiku 5.5 instead of Sonnet 5.5, which costs about 20 times less ($0.10 / $0.50 against $2 / $10 per million tokens in / out). (No other feature calls Claude; see below.)
- **Monthly cap:** the super organizer can set a monthly limit in dollars. Once this month's spend reaches it, the gift elf and Help me build my list rest until the 1st (saved ideas still show; people are told so). Blog, translations and games carry on. Every change is logged.
- **Leaks fixed:** Norwegian blog guides were cut off at 4,000 tokens, could not be read and were retried (and paid for) every hour; they now get 7,000 tokens and at most 3 failed tries a day. A translation that came back unusable was asked for again every 5 minutes for good; each string is now tried at most 3 times, then left in English.
- **Records:** new tables ai_usage (one row per call), ai_settings and ai_settings_log (the cap and every change to it), i18n_misses (translation strings that failed and how often). Nothing existing changed.
- **The Anthropic key is only for gift ideas (from 11 Dec 2026, Judah's rule):** the site calls Claude for exactly two things: the gift elf (Ask the elf) and Help me build my list. Nothing else may use the key, and the code refuses any other call before it reaches Anthropic, so nothing else can spend money.
  - **Translations:** no longer made with the key. Wording already translated stays; new wording shows in English until Claude translates it in its own working sessions (on Judah's subscription) and ships it with the site.
  - **Blog guides:** the daily guide is no longer written with the key. Claude writes new guides in its own sessions instead. **Write the next one now** in Organizer panel → Blog says it's off.
  - **Question of the day and trivia:** come from the built-in lists only.
  - **Talking Santa:** needs a live reply for each thing a child says, so it can't run without the key. It shows "Santa is resting" and **Talk to Santa** is greyed out. Santa's book (lists, past talks, notes) still works.
  - **Seasonal looks** never used the key: they were drawn by Claude in a working session and are part of the site's code.

### Readable links and link previews
- **Group links** are now the group's name: santassecret.space/g/the-fernandes-family. A second group with the same name gets -2, -3 and so on.
- **Older groups** keep their original link, which still works, and get a readable one added automatically. Opening an old link shows the readable one in the address bar. Group join links (/g/join/…) are unchanged, for safety.
- **Secret Santa links** keep a short code after the name (santassecret.space/c/family-christmas-2026-k3m9p), now cut at a whole word. The code stays on purpose: anyone with a Secret Santa link can join before the draw, so the link mustn't be guessable from the name.
- **Link previews:** pasting a Secret Santa, group or group invite link into WhatsApp, iMessage or email shows a card with its name and a short line: who invited you, the budget, exchange date and how many are in (Secret Santas); the group type and member count (groups). Previews never show emails, wishlists or matches.
- **Records:** readable names live in a new table (link_names). Existing groups and Secret Santas are not changed.
### Organizer panel layout
- **Overview** is the first page of the panel (santassecret.space/organizer).
  - For everyone: their Secret Santas, people joined, groups and games running; **Needs a look** (a draw coming up with fewer than 3 people, emails that didn't arrive, people without a wishlist after the draw); **Coming up** (draw dates and gift exchanges); their latest Secret Santas and today's games.
  - For the super organizer, first: **Across the site** (visitors this week, accounts, Secret Santas, groups, games, blog guides, phone notifications, gift elf searches, app installs), the top sources of visits, and **Site health** (emails, Claude, failed emails, whether the scheduled jobs are protected).
  - Counts and dates only; matches are never read.
- **The menu, in order:** Overview · Secret Santas (list and New Secret Santa) · Groups · Games · Website (Traffic, Blog) · Notifications (Emails, Push notifications) · Settings (Technical settings, Rule book). Website, Notifications and Technical settings are for the super organizer; other organizers see Rule book under Help.
- **Global first for the super organizer:** Secret Santas, Groups and Games show everything on the site, with **Mine** as a filter (Secret Santas also has **By organizer**). Other organizers see only their own. Groups still show names and counts only; what's inside a group stays with its members.
- **Old links still work:** /organizer?new=1 opens New Secret Santa; /organizer/all and /organizer/groups/all open the same lists. Every "Start a Secret Santa" button on the site now opens the New Secret Santa form directly (after signing in, if needed).
- **Technical settings** (super organizer): whether each setting in Vercel is present (never its value), whether Claude is answering, the scheduled jobs and when they run, and the latest blog and phone-notification activity. Read-only.
- When a Secret Santa is open, its Overview, People, Draw and Settings appear under its name, as before. The sidebar stays in place while you move between pages.
- **A group's organizer view (from 9 Dec 2026):** in Organizer panel → Groups, tapping a group's name opens its organizer view (santassecret.space/organizer/groups/(group)): members with their role and when they joined, children and relatives without an account (count only), its Secret Santas (tap a name to manage it if you organize it; the 🎁 icon opens its Santa page) and its games. The small ↗ icon next to each group's name opens the group itself. Members of the group and the super organizer can open it; chats, wishlists, the family tree and matches are never shown there, and emails only to the super organizer. Admins also get **Open the group**, **Group settings** and **Invite people** buttons.

`;
