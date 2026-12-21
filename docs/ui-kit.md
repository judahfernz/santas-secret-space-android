# Santa's Secret Space – UI kit (v1, 18 Dec 2026)

> **The design system is now the source of truth:** https://claude.ai/artifact/E6UETsXdhr655KAgmjjtpb (21 Dec 2026). It holds every token (colours, type, spacing, radii, sizes, shadows), the brand book, game-screen and kids rules, and 14 components with live previews: Button, IconButton, Chip, Card, Panel, Sheet, Toast, Input, GamesBar, LiveStrip, GameIcon, ControlRow, TabBar, Chat. Its token names match the CSS variables in app/globals.css and app/ui-kit.css. If this file and the design system disagree, the design system wins; update this file to match.

One set of rules for every screen: the app (groups, Secret Santas, games, profile, organizer panel), the public
website, and the children's games. Anything new is built from these pieces. If something new is needed, add it here
first, then use it.

The kit lives in code too:
- `app/ui-kit.css` – the tokens (colours, type, spacing, radius, shadows) and the shared components below.
- `app/components/icons.js` – the one icon set (line icons, 24px grid, 2px stroke, round ends).
- `app/g/kids/toybox.css` – "Toybox", the children's sub-style (same rules, bigger and rounder).

## 1. Principles
1. **Play first.** On a game screen the game fills the phone. Controls sit in one row under the game, never in a
   separate card further down. If a player has to scroll to play, the screen is wrong.
2. **One primary action per screen.** It's the biggest, brightest button. Everything else is secondary or an icon.
3. **Icons for repeat actions, words for decisions.** Share, settings, close, sound, chart → round icon buttons
   (40px, with an accessible name). "Roll the next ball", "Give the prize", "Start" → words.
4. **Pop-ups open in place and close themselves.** A check, a picker or a confirm opens just under the button that
   opened it (or as a bottom sheet on phones) and closes when the job is done. Every pop-up has ✕, and an
   announcement can be closed after 3 seconds.
5. **Colour has a job.** Red = the main action, gold = celebrate or highlight, pine green = calm/secondary/success.
   Never decorate with a colour that means something else.
6. **Same thing, same look, everywhere.** A button, a card, a chip or a heading looks the same on every page.

## 2. Colour tokens
| Token | Hex | Use |
|---|---|---|
| `--night` | #0E2A22 | Page background (app), top bar |
| `--night-2` | #123829 | Raised dark surfaces |
| `--snow` | #FFFBF3 | Cards and sheets on dark pages |
| `--paper` | #FBF8F1 | Quiet panels inside cards |
| `--ink` | #1C2B25 | Body text on light |
| `--muted` | #5D6B64 | Secondary text (never lighter than this on light backgrounds) |
| `--line` | #E6DCCB | Borders and dividers |
| `--holly` | #C0283C | Primary action, live dot, errors |
| `--holly-dk` | #9A1F30 | Primary button edge / pressed |
| `--gold` | #E3B95A | Highlight, winner, "today", secondary call to action |
| `--gold-dk` | #B8892B | Gold button edge |
| `--pine` | #1F5A44 | Headings on light, success, calm actions |
| `--mint` | #E8F5EE | Success panels |
| `--rose` | #FDECEC | Warning/"not yet" panels |

Retired (replace when touched): #C8102E, #E2B649, #E9C46A, #F4D35E, #F7C948, #1F7A45, #2E8A64 (use the token
above that is closest). The public website (red and gold "v1") uses the same holly and gold.

## 3. Type
- **Body and UI:** Figtree, 17px base, 1.5 line height. Weights 500 (text), 700 (buttons, labels), 800 (numbers).
- **Display (page and group titles only):** the site's display face (`--font-display`). One per screen at most.
- **Brand lockup:** "Mountains of Christmas", only inside the logo.
- **Kids:** Fredoka (Toybox).
- Scale (rem): 0.82 small · 0.92 caption · 1 body · 1.15 lead · 1.35 h3 · 1.7 h2 · 2.2 h1 (phone) / 2.8 (laptop).
- Headings inside cards are h2 at 1.35rem in `--pine`; no all-caps labels; sentence case everywhere.

## 4. Spacing, radius, shadow
- Spacing steps: 4 · 8 · 12 · 16 · 24 · 32 px (`--s1`…`--s6`). Cards have 16px padding on phones, 24px on laptops.
  Stacked cards are 12px apart.
- Radius: 10px chips/inputs, 16px cards, 22px sheets and pop-ups, 999px buttons and pills, 50% icon buttons.
- Shadows: cards `0 14px 40px -22px rgba(0,0,0,.55)`; chunky buttons use a 4px solid bottom edge in the darker tone.

## 5. Components
- **Buttons** (`.btn`): sizes `sm` 36px, default 44px, `big` 56px. Kinds: `red` (primary), `gold` (celebrate /
  secondary call to action), plain (outline on light), `ghost-light` (outline on dark). Disabled = paper grey.
  Text says exactly what happens ("Roll the next ball", not "Submit").
- **Icon button** (`.ic-btn`): 40px circle, 18px line icon, `aria-label` and `title` required. On dark: white outline;
  on light: `.ic-btn.on-light`.
- **Control row** (`.ctrl-row`): up to 3 equal buttons in one row under a game (e.g. View chart · Called out? ·
  End game). A 4th action goes behind "⋯".
- **Card** (`.card`): snow background, 16px radius, one h2. Don't nest cards; use `.panel` inside a card.
- **Panel** (`.panel`): paper background, 14px radius, for inline pop-outs (claims check, filters).
- **Sheet / dialog**: bottom sheet on phones (full width, 22px top corners, drag handle), centred card on laptops.
  Always ✕ top right, Esc closes, focus moves in and back.
- **Toast / announcement** (`.tb-flash` pattern): centred card, icon + one line, ✕ after 3s, auto-close after 15s.
- **Chips** (`.chip`): 28px pills for status ("Live", "Today", "Names are drawn").
- **Tabs**: the group's bottom tab bar (phones) / top tabs (laptop). Never two tab rows on one screen.
- **Header meta line** (`.g-meta`): "4 members · 1 Secret Santa" followed by icon buttons (share, settings) on the
  same line. No big header buttons.

## 6. Icons
One line-icon set (`app/components/icons.js`): share, settings, close, sound, sound-off, chart, users, gift, play,
pause, plus, check, chevron, bell, chat, home, games, person, trophy, flag, eye, more. 24px grid, 2px stroke,
`currentColor`. Emoji are for content (a gift on a tag, a game's picture), never as the icon of a button in the app's
chrome. Exception: the children's games, where emoji are the pictures.

## 7. Game screens (every live game)
```
┌ top bar (or Play-mode bar: game name · round · ✕ Exit) ┐
│ status line: "Call 12 of 90" / "Your turn"            │
│ THE GAME (cage + ball / table / board / card)          │
│ primary action (one big button)                        │
│ control row: [secondary] [secondary] [end/leave]       │
│ inline panel opens here when a control needs it        │
└ below the fold: tickets/hands, prizes, rules (folded)  ┘
```
- The status line and primary action never move between rounds.
- Host-only tools (notify, share, give chips) are one small row or behind "⋯", never a separate card on top.
- Winners: the announcement card (section 5), confetti only for the winner, then the result stays in the score list.
- Watch mode and Play full screen follow the same layout.

## 8. Children's games (Toybox)
Same principles, bigger: 64px minimum targets, Fredoka, sky-to-snow background, white chunky tiles with a 5–7px
bottom edge, five candy colours (cherry #FF5A5F, sun #FFC93C, mint #3DD6A0, sky #4DA3FF, grape #9B6BFF).
Never "wrong": a wiggle and a hint. Every game: intro (face, one sentence, "Let's go!"), play with progress dots,
party with stars, then the real-life mission for the grown-up.

## 9. Checklist for anything new
- [ ] Uses tokens, not raw hex.
- [ ] One primary button; repeat actions are icon buttons with labels.
- [ ] Fits a 390×844 phone without scrolling for the main task.
- [ ] Pop-ups open in place, close themselves when done, have ✕ and Esc.
- [ ] Sentence case, plain words, no "free", no brand names or characters, international.
- [ ] Works with reduced motion, keyboard focus visible, contrast at least 4.5:1 for text.
