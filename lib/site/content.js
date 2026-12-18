// Words for the public pages added with the v1 website (17 Dec 2026): the detailed How it works page, a page for each
// of the ten party games, the kids' games, and the feature pages. Written for families anywhere; no brands or characters.

// santassecret.space/how: everything about running a Secret Santa, under the 40-second film.
export const HOW = [
  { id: "start", icon: "🎄", h: "1. Start a Secret Santa", p: [
    "Give it a name (\"Family Christmas 2026\"), and if you like a budget, the day you swap gifts and the day names are drawn. All of it can change until the draw.",
    "You only need your email. There are no passwords: we send you a 6-digit code to check it's you."],
    list: ["Takes about two minutes", "Up to 25 Secret Santas per organizer", "Add house rules everyone sees on their invite"] },
  { id: "invite", icon: "🔗", h: "2. Share one link", p: [
    "You get one invite link and a QR code. Drop the link in the family chat: everyone joins with just their name and email.",
    "You see everyone who joins and can remove anyone added by mistake. Groups (your family, office or friends kept together year after year) stay invite-only."],
    list: ["Works in any phone or computer browser", "Installs from the browser like an app, with no app store", "Personal invite links fill in each person's name for them"] },
  { id: "wishlists", icon: "🎁", h: "3. Everyone makes a wishlist", p: [
    "Paste any shop link and the name, picture and price fill themselves in. Or type an idea, or add one \"Surprise me\" wish with hints and a budget.",
    "Stuck? Help me build my list suggests ideas for your interests and budget, in your own currency and with shops from your country."],
    list: ["Star how much you want each wish", "Add likes and things to avoid", "Children and grandparents without an account get lists too"] },
  { id: "draw", icon: "🔒", h: "4. A fair, secret draw", p: [
    "When everyone is in (at least 3 people), you lock the draw, or set a date and it happens by itself. Names are drawn in a random circle: nobody gets themselves, and everyone gives and gets one gift.",
    "Add never-draw pairs for couples and siblings. In a group, nobody gets the same person as last year."],
    list: ["Everyone gets an email with their person", "The name stays hidden on screen until you tap it", "Latecomers can be added with a redraw"] },
  { id: "privacy", icon: "🙈", h: "5. Nobody can peek, not even the organizer", p: [
    "Matches are stored locked. The organizer only ever sees counts, like how many have opened their person, so they can join their own Secret Santa without spoiling it.",
    "At the end the organizer can end it and reveal everyone at once, or ask each person if they want to share their own match."],
    list: ["Organizers see who joined and who has a wishlist", "Never who drew whom", "Nothing is deleted: redraws keep earlier rounds on record"] },
  { id: "elf", icon: "🧝", h: "6. Santa's elf suggests gifts", p: [
    "Pick a budget and up to three kinds of gift, and the elf gives five ideas for each, with a price and a link to shops in your person's country.",
    "Add a twist (funny, cosy, practical…) for new ideas. Everything is saved, so the same ideas come back instantly next time."],
    list: ["Ideas spread across several shops", "Example photos for each idea", "Ask for a hint if your person's list is empty"] },
  { id: "chat", icon: "💬", h: "7. Chat in secret", p: [
    "Ask your person about sizes and colours: they see you as \"Your Secret Santa\". Your Santa can ask you too. There's also an Everyone chat with names, for the whole group.",
    "Mark your gift as picked, bought and given: your person sees how it's going, never who."],
    list: ["Quick questions to tap and send", "Phone notifications and emails you can switch off", "Organizers never read the secret chats"] },
  { id: "after", icon: "🏡", h: "8. After December, the lights stay on", p: [
    "Your family stays together in a group: birthday reminders two weeks before, a family tree, a daily puzzle with one family leaderboard, game nights and next year's Secret Santa with one tap.",
    "Everything is invite-only, and works for families anywhere in the world, in 12 languages."],
    list: ["Daily games and a family streak", "Live party games on everyone's phone", "Daily habit games for the little ones"] }
];

export const HOW_FAQ = [
  ["Does it cost anything?", "No. Create as many Secret Santas as you like and invite as many people as you need."],
  ["Can the organizer see who got whom?", "No. Matches are locked, so the organizer can play too. At the end they can reveal everyone at once."],
  ["What if someone drops out after the draw?", "The organizer can redraw and everyone gets an email with their new person. Earlier rounds are kept on record."],
  ["What if someone joins late?", "Before the draw, they just use the link. After it, the organizer adds them and names are drawn again for everyone."],
  ["Can we keep couples apart?", "Yes. Add never-draw pairs before the draw and those two never get each other."],
  ["Do people need to install anything?", "No. It works in any browser. If you'd like it on your home screen, it installs straight from the browser."],
  ["Which countries and languages does it work in?", "Anywhere. Pick your country for prices and shops in your own currency. The site comes in 12 languages."]
];

// The ten games inside Party games (santassecret.space/games/party-games/<id>). Rules as played in the app.
export const PARTY = [
  { id: "most-likely-to", name: "Most Likely To", icon: "👉", min: 3, tag: "Vote for who fits best",
    lede: "A prompt appears, like \"Most likely to cry at a film\". Everyone secretly votes for who fits best.",
    how: ["Everyone joins on their own phone.", "A prompt shows on every screen.", "Each person secretly taps who fits best.", "The reveal shows who got the most votes."],
    score: "The most-voted person gets a point, and so does everyone who voted for them." },
  { id: "never-have-i-ever", name: "Never Have I Ever", icon: "🖐️", min: 2, tag: "Five fingers each",
    lede: "Everyone starts with five fingers. A statement appears; tap \"I have\" if you've done it, and lose a finger.",
    how: ["Everyone starts with five fingers.", "A clean, kind statement appears.", "Tap \"I have\" or \"I haven't\" in secret.", "The reveal shows who has and hasn't."],
    score: "Whoever keeps the most fingers wins." },
  { id: "hot-seat", name: "Hot Seat", icon: "🔥", min: 3, tag: "Truth or bluff?",
    lede: "Take turns answering a fun question out loud, truthfully or with a bluff. Everyone else guesses which.",
    how: ["The person in the hot seat gets a question.", "They answer out loud, true or made up.", "They secretly tap which it was.", "Everyone else guesses."],
    score: "Right guesses score a point; the hot seat scores for everyone they fooled." },
  { id: "fib-finder", name: "Fib Finder", icon: "🕵️", min: 3, tag: "Spot the real answer",
    lede: "A surprising true fact appears with a word missing. Everyone types a fake answer, then tries to pick the real one.",
    how: ["A true fact shows with a blank.", "Everyone types a believable fake answer.", "All the answers are mixed with the real one.", "Everyone picks the one they think is real."],
    score: "2 points for picking the real answer, 1 for each person your fib fools." },
  { id: "whos-the-elf", name: "Who's the Elf?", icon: "🧝", min: 3, tag: "Find the one who doesn't know",
    lede: "Everyone sees the same secret place, except one person: the elf. Ask each other questions, then vote.",
    how: ["Everyone but the elf sees a secret place.", "Take turns asking each other questions out loud.", "The elf bluffs along and listens for clues.", "Vote on who the elf is."],
    score: "Catching the elf scores for its voters; the elf scores 2 for escaping and 2 for guessing the place." },
  { id: "two-truths-and-a-lie", name: "Two Truths and a Lie", icon: "🤥", min: 3, tag: "Which one is made up?",
    lede: "Everyone writes three statements about themselves and marks the lie. Then each person's three come up for a vote.",
    how: ["Everyone writes two truths and one lie.", "Each person's three statements come up in turn.", "Everyone votes for the lie.", "The writer reveals it."],
    score: "A point for spotting the lie; the writer scores for everyone fooled." },
  { id: "act-it-out", name: "Act It Out", icon: "🎭", min: 2, tag: "Charades on a timer",
    lede: "Only the actor sees the word. Act it out with no talking while the others shout guesses.",
    how: ["The actor sees a word on their phone.", "They act it out, no words or sounds.", "When someone gets it, the actor taps who.", "Up to three skips a turn."],
    score: "The actor and the guesser both score. 45, 60 or 90 seconds a turn; easy or harder words." },
  { id: "wheel-of-dares", name: "Wheel of Dares", icon: "🎡", min: 2, tag: "Quick, kind dares",
    lede: "Spin for a quick, kind and safe dare to do right there in the room. Do it for a point or pass.",
    how: ["The host picks which kinds of dare are on.", "Spin the wheel on your turn.", "Do the dare, or pass.", "Pass it on to the next person."],
    score: "A point for every dare done. Kinds: silly, talent, kind and festive." },
  { id: "card-rules", name: "Card Rules", icon: "🃏", min: 2, tag: "A rule for every card",
    lede: "Take turns flipping a card. Each rank has a rule or a mini challenge for the whole room.",
    how: ["Flip the top card on your turn.", "Its rank sets a rule or challenge.", "Some cards bring a question or a dare.", "The game ends when the deck runs out."],
    score: "A clean version of the classic card-rules party game, for all ages." },
  { id: "higher-or-lower", name: "Higher or Lower", icon: "↕️", min: 1, tag: "Push your luck",
    lede: "Guess whether the next card is higher or lower (aces high). Bank your points whenever you like.",
    how: ["A card is shown.", "Guess higher or lower.", "Each right guess is a point.", "Bank and pass, or keep going: a wrong guess ends your turn."],
    score: "Most points banked wins." }
];

// Little Helpers' grown-up notes for the kids' games page.
export const KIDS_INTRO = [
  "Santa's Little Helpers are short daily games for children, played on a grown-up's phone. Each one is tied to a real habit, like putting toys away or brushing teeth.",
  "Every child gets one game a day for stars on their Nice List card, and a real-life mission to do afterwards. Grown-ups choose the present inside each full card."
];

// Feature pages: santassecret.space/features/<id>.
export const FEATURES = {
  wishlists: { title: "Wishlists that fill themselves", icon: "🎁", prop: "/art/v1/scene/orn-wish.webp",
    lede: "Paste any shop link and the name, picture and price pop in. Your Secret Santa always knows what you'd love.",
    blocks: [
      ["Paste a link from any shop", "Name, photo and price fill themselves in. If a shop doesn't answer, the name comes from the link and you can finish it by hand."],
      ["Help me build my list", "Pick a budget and a few interests and get six ideas at a time, spread across shops in your country and your currency."],
      ["Surprise me", "Don't want to list things? Add one Surprise me wish with hints (sizes, what you already have) and a budget."],
      ["Reserve without spoiling it", "Family can reserve a gift so nobody buys the same thing. The person whose list it is never sees reservations."],
      ["Lists for the little ones", "Children and grandparents without an account get wishlists too, kept by the people who look after them."],
      ["Ask for a hint", "After the draw, if your person's list is empty, ask for a hint. They get an email, never saying who asked."]
    ] },
  "family-groups": { title: "Your family, all year", icon: "🏡", prop: "/art/v1/scene/orn-tree.webp",
    lede: "A group keeps your family, office or friends together year after year: birthdays, a family tree, daily games and next year's Secret Santa.",
    blocks: [
      ["Invite-only", "Admins send personal email invites or share the group link. Nobody else can see or join."],
      ["Birthdays and anniversaries", "Everyone gets a nudge two weeks before each birthday, with a link to that person's wishlist."],
      ["A family tree you build together", "Add your own links (parent, child, partner) and grandparents, siblings and cousins follow."],
      ["A game every day", "Daily trivia, a festive word and mini Sudoku: the same puzzle for everyone, one family leaderboard."],
      ["Group chat", "One conversation for the whole group, separate from the secret Santa chats."],
      ["Next year in one tap", "Start next year's Secret Santa with last year's budget; nobody gets the same person again."]
    ] }
};
