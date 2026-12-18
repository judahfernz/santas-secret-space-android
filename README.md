# 🎄 Secret Santa

Live site: https://santassecret.space (Vercel project "family-secret-santa")

## Setup (done)

- Database: Neon, connected through Vercel Storage.
- Email: Resend, sending from santa@santassecret.space (domain verified; DNS records live in Vercel DNS).
- AI gift ideas: Claude via the Anthropic API (`ANTHROPIC_API_KEY`). Vercel only hosts the site.
- Other settings: `ADMIN_EMAIL`, `APP_SECRET` (never change it once a roster is locked), `APP_URL`, `EMAIL_FROM`, `RESEND_API_KEY`.

## How it works

- `/` landing page with the organizer login.
- `/organizer` create and manage contests; each one has its own invite link `/c/<slug>`.
- `/c/<slug>` step-by-step registration, the who's-in list (signed-in people only), and after locking: your gift tag, their wishlist and the AI elf.
- `/profile` your likes and wishlist (paste a link to pull in name, image and price; rate it 1–5 stars).
- Locking draws names (nobody gets themselves), stores matches encrypted, and emails each person the name of their match.
- A contest with a lock date locks itself when the date passes (on the next visit, or at the daily 6 am IST check).
