// Part 11 of the organizer rule book, generated from docs/organizer-rule-book.md (see lib/rulebook.js).
export default `### Search engines and the blog
- **Search engines:** the landing page, How it works, the blog and every guide are open to search engines, with page titles, descriptions, link previews and structured data (the website, the app, the landing page's questions, each guide as an article with its questions). A sitemap (santassecret.space/sitemap.xml) and robots.txt list them.
- **Private pages are kept out:** Secret Santa and group pages, invites, sign-in, profile and the organizer panel ask search engines not to list them. Link previews in chat apps still work.
- **Google Search Console:** setting GOOGLE_SITE_VERIFICATION in Vercel adds the verification tag; then submit the sitemap there.
- **The blog** (santassecret.space/blog, linked from the footer and the landing page): practical guides on rules, budgets, gift ideas, families and offices, each with a contents box and a Start a Secret Santa button. Written for readers anywhere in the world, never tied to one country.
  - Five guides were published on 5 Dec 2026.
  - **A new guide every day:** from about 9:30 am India time, Claude writes one on the next topic in the plan (about 30 topics people search for) and publishes it. If it fails it tries again each hour. Days that already have a guide are skipped.
  - **Organizer panel → Blog** (super organizer): every guide with its views and readers, **Hide** / **Show** (a hidden guide leaves the blog and the sitemap; nothing is deleted), the topics coming next, **Write the next one now**, **Write about something else** (a search phrase and a working title), and a log of every guide written, hidden, shown or failed.
  - **Records:** new tables blog_posts and blog_log. Hiding is a new log row; guides are never changed or deleted.

### Traffic (super organizer)
- **Organizer panel → Traffic** shows visits to the public site for today, 7, 30 or 90 days, compared with the period before.
  - **Numbers:** visitors (and how many are new), visits, page views, pages per visit, visits that left after one page, time on a page (average and median), people who signed up or signed in after visiting, and new accounts.
  - **Lists:** visitors per day (hover for each day), channels (organic search, direct, messaging, social, AI assistants, email, referral, campaigns, paid), sources (Google, WhatsApp, ChatGPT and so on), landing pages, most viewed pages, referring websites, tagged campaigns (utm_source, utm_medium, utm_campaign), guides read, new accounts by where they first came from, start-button clicks, countries, cities, devices, operating systems, browsers, languages and time of day (India time).
- **How it counts:** no cookies and no IP addresses. Each browser keeps a random id, a visit ends after 30 quiet minutes, and the first source of each browser is remembered so sign-ups can be traced to it. Country and city come from Vercel. Bots and link-preview fetchers are left out. The organizer panel isn't counted.
- **Private pages** are counted only by kind ("Secret Santa invite pages", "Group pages"), never by name or title.
- The Overview shows visitors this week and the top sources, linking here.
- **Records:** new tables site_views and site_events. Rows are only added.

### The name
- The site is called **Santa’s Secret Space** everywhere: the logo, page titles, emails, notifications and the installed app. "Secret Santa" still means the gift exchange itself.
- **One brand lockup (from 11 Dec 2026):** the animated gift box with the name **Santa’s Secret Space** beside it, in the Christmas display font (Mountains of Christmas), always the same size and weight whatever look someone has picked. It's one shared piece (components/Logo.js) used on every page: the landing page, blog and guides, Santa's gift lists, How it works, sign-in, Secret Santas, groups, games, profile, "Which one?" (/go), the organizer panel and the footer.
  - **The name is never hidden.** On phones it used to disappear next to the logo on anything up to 400px wide (most phones, iPhones included). Now it stacks on two lines ("Santa’s" over "Secret Space") in the top bar.
  - **No stand-ins:** the gift list pages used a 🎅 and their own wordmark, and the blog's Start box a 🎅; both now use the gift box. Emails start with the gift-box icon and the name instead of 🎄. Emoji still decorate content (chat avatars, buttons), never in place of the logo.
  - The name is never translated.

`;
