# Linking Google and Apple calendars to the Christmas planner (research, 21 Dec 2026)

## What is live now (step 1: subscribe)

Every planner has a private calendar link (`/api/planner/ics?t=…`). The planner's "Put it in your calendar" sheet offers:

- **Google Calendar**: opens `calendar.google.com/calendar/r?cid=<webcal link>`, which adds it under "Other calendars".
- **Apple Calendar** (iPhone, iPad, Mac): the `webcal://` link, which iOS and macOS open as a subscription.
- **Outlook**: `outlook.live.com/calendar/0/addfromweb?url=…`.
- Copy the link, for anything else.

It is one-way (planner → their calendar) and read-only. It includes their own plans and gifts, plans shared into their
groups, Secret Santa draw and exchange days, birthdays, occasions and keepsake dates. Making a new link switches the old
one off. No sign-in with Google or Apple is needed, so there is no review by Google and nothing to store.

The catch: calendar apps fetch the link on their own schedule. Google refreshes subscribed calendars roughly every
8–24 hours and offers no way to speed it up; Apple and Outlook are usually a few hours. The feed asks for 6 hours
(`REFRESH-INTERVAL`, `X-PUBLISHED-TTL`), which Apple respects and Google ignores.

## Step 2: two-way with Google (Sign in with Google + Calendar API)

What it gives: instant updates in Google Calendar, and their Google events shown inside the planner.

What it needs:
1. A Google Cloud project with the OAuth consent screen, on the verified domain santassecret.space, with a homepage and
   a privacy policy page on that domain that say what calendar data is used for.
2. Scopes, narrowest first:
   - `calendar.app.created` (lets us make and manage our own "Christmas planner" calendar in their account; can't read
     their other calendars) — enough to push planner items in real time.
   - `calendar.events.readonly` or `calendar.readonly` only if we also want to show their own events in the planner.
   Calendar scopes that read or change events are "sensitive": Google must verify the app before the public can grant
   them. (The Cloud Console shows each scope's category when it's added; check `calendar.app.created` there first, as
   it may need less.) Verification needs
   a written reason for each scope, a demo video of the consent flow and the feature, and usually takes a few business
   days (more if Google asks questions). No paid security assessment is needed: that is only for "restricted" scopes
   such as Gmail and Drive.
3. Code: an OAuth flow (`/api/google/connect` and a callback), a new table for each person's Google tokens (refresh
   token encrypted at rest, revocable from the planner), a sync job (on every planner change, plus an hourly catch-up
   cron), and "Disconnect Google" that revokes the token and deletes it.
4. Until verified, it works for up to 100 test users we add by email, so the family could try it early.

Who must do what: Judah creates the Google Cloud project and the OAuth client (it's his Google account and he must
accept Google's terms) and adds the client ID and secret to Vercel. Claude builds the rest and prepares the
verification answers and the demo script.

## Step 3: Apple

Apple has no web API for iCloud Calendar. The options:
- **The subscription link (live now)** is the normal way websites get into Apple Calendar.
- **CalDAV with an app-specific password**: possible, but people would have to create a special iCloud password and
  type it into our site. That's poor for families and against our rule of never handling people's passwords. Not
  recommended.
- **A native app**: on iPhone, the EventKit framework can write to and read the phone's calendars after a one-tap
  permission. On Android (our Android app repo) the Calendar Provider does the same. This is the real two-way route,
  and it covers Google calendars on Android phones too, with no Google verification needed for that path.

## Recommendation

1. Now: the subscription link (done). It covers Google, Apple and Outlook with no accounts and no review.
2. Next, if people ask for instant updates: Google two-way with `calendar.app.created` only (smallest scope, easiest
   review), and a "Connect Google Calendar" button in the same sheet.
3. When the native apps ship: phone-calendar access via EventKit (iOS) and the Calendar Provider (Android).
