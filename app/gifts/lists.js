// Santa's gift lists: one page per Instagram reel, with the reel, the five picks and their shop links.
// Prices are real Flipkart prices on the date shown; update `checked` and the prices whenever they're re-checked.
const CDN = "https://d2ol7oe51mr4n9.cloudfront.net/user_3N9ccEaW4nLx2yrEi95ux8i05RI";
const IMG = "https://d8j0ntlcm91z4.cloudfront.net/user_3N9ccEaW4nLx2yrEi95ux8i05RI";
const fk = (itm, pid) => `https://www.flipkart.com/p/p/${itm}?pid=${pid}`;

export const LISTS = [
  {
    slug: "secret-santa-gifts-under-500-nobody-has-heard-of",
    n: 1,
    title: "5 Secret Santa gifts nobody's heard of (all under ₹500)",
    short: "5 gifts nobody's heard of, under ₹500",
    keyword: "secret santa gifts under 500",
    emoji: "🎁",
    description: "A self-stirring mug, pencils you can plant, a sunset lamp, a 3D pen and a brass sand timer: five Secret Santa gifts under ₹500 that nobody else will bring. Flipkart prices checked 11 Dec 2026.",
    published: "2026-12-11T01:30:00Z",
    checked: "11 December 2026",
    video: `${CDN}/66f1a47e-9611-43e9-ab74-fc1c229e9dec.mp4`,
    poster: `${CDN}/d61ddeb3-d1fc-48f1-8d34-61196002c452.png`,
    duration: "PT60S",
    instagram: "https://www.instagram.com/reel/Dgr_G-IyL0j/",
    intro: [
      "You drew a name. The budget is ₹500. And you already know three people are bringing a mug that says “World's Best Employee”.",
      "Not you. Here are five gifts that make the whole room ask “wait, where did you get that?”, all under ₹500 on Flipkart. Santa picked them for our Instagram reel, and this is the page with every link."
    ],
    items: [
      { name: "Self-stirring mug", price: "₹289", icon: "☕", url: fk("itme2277841bc1f2", "MUGH4U2DHEWWRHZG"), who: "The colleague on their fourth chai of the day", text: "Press one button and it stirs itself. It's lazy genius in mug form, and the only mug at the exchange that does a trick." },
      { name: "Plantable seed pencils", price: "₹159", icon: "🌱", url: fk("itm29380f3a04d48", "PNCGCYJGHCAZCCFC"), who: "The plant parent (or the person who kills every plant)", text: "Made from rolled newspaper with seeds in the tip. When the pencil gets too short to hold, plant it and it grows. Gift, stationery and a tiny science project in one." },
      { name: "Sunset lamp", price: "₹247", icon: "🌅", url: fk("itmdbd7cbfb68ca6", "TLPHRHNHF7ZJQHSZ"), who: "Anyone who takes a lot of selfies", text: "It throws a warm golden-hour glow on the wall, any time of day. Expect their next ten photos to be lit by your gift." },
      { name: "3D printing pen", price: "₹480", icon: "✏️", url: fk("itm8d2859743664d", "TDPH6RY4NNKZEM5U"), who: "The doodler in every meeting", text: "You draw in the air and it turns into a real, solid thing. It has a little LCD screen for the temperature, and it's the most “how is this under ₹500?” gift on the list." },
      { name: "Brass & wood sand timer", price: "₹338", icon: "⏳", url: fk("itm0b77e9329e84b", "SDKGFD6ZKHJZXFNV"), who: "The boss (yes, it works for the boss)", text: "A handmade five-minute timer in brass and wood. It looks like it came from an antique shop and makes any desk look calmer. Bonus: perfect for timing the stand-up that always runs long." }
    ],
    tableTitle: "Which one should you pick?",
    tableHead: ["If your person…", "Give them"],
    table: [
      ["lives on chai or coffee", "the self-stirring mug"],
      ["loves plants or the planet", "the seed pencils"],
      ["is always on Instagram", "the sunset lamp"],
      ["draws in every meeting", "the 3D pen"],
      ["is senior and hard to shop for", "the sand timer"]
    ],
    verdict: "If you don't know them well, the sand timer is the safest bet. If you want the loudest reaction in the room, it's the 3D pen.",
    faq: [
      ["What's a good Secret Santa gift under ₹500?", "Something they wouldn't buy themselves and nobody else will bring: a gadget with a trick (the self-stirring mug, the 3D pen) or something pretty for their desk (the sunset lamp, the sand timer)."],
      ["Are these prices still right?", "We checked every price on Flipkart on 11 December 2026. Prices change often, so tap through and check before you order."],
      ["What if the reel showed a different 3D pen?", "The pen in the reel went over ₹500 after we filmed it, so we swapped in a similar 3D pen with an LCD screen that's still under budget."],
      ["How do I run the Secret Santa itself?", "Draw names online in two minutes on Santa's Secret Space: a fair draw, nobody (not even the organiser) can peek, and everyone gets a wishlist they can fill from any shop link. It costs nothing."]
    ]
  },
  {
    slug: "secret-santa-gifts-for-colleague-you-barely-know",
    n: 2,
    title: "Drew a colleague you barely know? 5 desk gifts under ₹500 they'll actually use",
    short: "Desk gifts for the colleague you barely know",
    keyword: "secret santa gift for colleague",
    emoji: "💼",
    description: "A laptop stand, self-watering pots, a 2027 desk calendar, a touch lamp with a pen holder and a wrist-rest mouse pad: five safe-but-not-boring Secret Santa gifts for a colleague you barely know, all under ₹500. Flipkart prices checked 11 Dec 2026.",
    published: "2026-12-11T01:35:00Z",
    checked: "11 December 2026",
    video: `${CDN}/9a95ea06-87ef-4b54-80b4-9f5e04654918.mp4`,
    poster: `${CDN}/d0afb97e-8059-4fe2-9d0b-51922c6ffda2.png`,
    duration: "PT46S",
    instagram: "https://www.instagram.com/reel/DgyzLRGNdnz/",
    intro: [
      "You open the chit. It's someone from the other floor. You know their name, their coffee order (maybe), and absolutely nothing else.",
      "Don't panic, and don't buy a candle. The trick with a colleague you barely know is a gift they'll use at their desk every single day, so they think of you every time. Here are five, all under ₹500 on Flipkart."
    ],
    items: [
      { name: "Foldable laptop stand", price: "₹273", image: `${IMG}/hf_20261210_191312_edec81e9-9e26-4a47-8bc9-afb332e7d601.png`, url: fk("itmaf2adb22a8b37", "LASGYGY2JVXPRHRG"), who: "Anyone who hunches over a laptop all day (so, everyone)", text: "Lifts the screen to eye level and folds flat into a bag. More than 18,000 people have rated it 4.2★. Their neck will thank you by lunch." },
      { name: "Self-watering pots (pack of 5)", price: "₹245", image: `${IMG}/hf_20261210_191314_e53612a0-ff90-4c4c-943f-3c2f76a5076c.png`, url: fk("itmdc7ce2f66974f", "PCSHFVAKN7AZMVPV"), who: "The person who forgets to water anything", text: "Each pot has its own water tank at the bottom, so the plant drinks by itself. Five bright pots for under ₹250, and even they can't kill these plants." },
      { name: "2027 flip desk calendar", price: "₹198", image: `${IMG}/hf_20261210_191313_1841e8fc-9d83-4db0-8395-b5a0bcb2c393.png`, url: fk("itmc88981a43decf", "CLDH5VSUNZXUPBZQ"), who: "The planner (or the one who needs to plan their leave)", text: "A pretty floral flip calendar for next year. Practical, cheap, and the first thing they'll use on 1 January to plan every long weekend." },
      { name: "Touch lamp with pen & phone holder", price: "₹417", image: `${IMG}/hf_20261210_191313_9536c0fe-3b8a-48c5-9a17-4e8b4048cae1.png`, url: fk("itm3e444d2a57638", "TLPHHNMKTPJCFG7Z"), who: "The late-night worker", text: "Tap to switch between three light modes, with a pen holder and a phone stand built in. It tidies the desk and lights it in one go." },
      { name: "Mouse pad with wrist rest", price: "₹223", image: `${IMG}/hf_20261210_191314_18b726d6-a890-4228-89a3-0dc41aa04474.png`, url: fk("itmf2jd79yseyrbn", "ACCF2GF2UK8JHTNF"), who: "Anyone who lives on Excel", text: "A soft cushion under the wrist for the eight hours they spend clicking. More than 3,000 ratings, and it's the kind of thing nobody buys for themselves." }
    ],
    tableTitle: "Quick pick by budget",
    tableHead: ["Budget", "Give them"],
    table: [
      ["₹200", "the 2027 desk calendar"],
      ["₹250", "the self-watering pots or the mouse pad"],
      ["₹300", "the laptop stand"],
      ["₹450", "the touch lamp"]
    ],
    verdict: "The laptop stand. It's useful, it looks smart, and nobody has ever been disappointed by one.",
    faq: [
      ["What do you gift a colleague you don't know well?", "Something for their desk that they'll use every day: a laptop stand, a desk lamp or a wrist-rest mouse pad. Skip anything personal (perfume, clothes) when you don't know their taste."],
      ["Is ₹500 enough for a good office Secret Santa gift?", "Yes. Everything here is under ₹500 and rated 4★ or higher by real buyers."],
      ["Why is the lamp a bit different from the one in the video?", "The lamp in the reel went up to ₹464 after we filmed it, so we picked a similar touch lamp with a pen and phone holder that's still around ₹415."],
      ["How do we keep everyone to the budget?", "Set the budget when you draw names on Santa's Secret Space: everyone sees it on their invite, and wishlists help people pick something they actually want. It costs nothing."]
    ]
  },
  {
    slug: "secret-santa-gifts-under-1000-nobody-has-heard-of",
    n: 3,
    title: "5 Secret Santa gifts nobody's heard of (all under ₹1,000)",
    short: "5 gifts nobody's heard of, under ₹1,000",
    keyword: "secret santa gifts under 1000",
    emoji: "✨",
    description: "A plasma ball lamp, a hand-crank wooden music box, a USB heated eye mask, a plant propagation station and a flags-and-capitals world map puzzle: five rare Secret Santa gifts under ₹1,000. Flipkart prices checked 12 Dec 2026.",
    published: "2026-12-12T07:30:00Z",
    checked: "12 December 2026",
    video: `${CDN}/1e21f1fd-405e-4406-b474-e39a82b07b65.mp4`,
    poster: `${CDN}/fa0aad65-81ce-4ff9-b1bb-e49dbaec7032.png`,
    duration: "PT57S",
    instagram: "https://www.instagram.com/reel/Dg10f_aNE-F/",
    intro: [
      "The budget went up to ₹1,000, which means expectations went up too. Nobody wants to be the person who brought a ₹999 hamper of three chocolates and a candle.",
      "So Santa went digging for things people don't already own and have never seen at a gift exchange. Five of them, all under ₹1,000 on Flipkart, each with a little bit of magic."
    ],
    items: [
      { name: "Plasma ball touch lamp", price: "₹567", image: `${IMG}/hf_20261212_041331_23c7f12b-c337-453f-963e-f8a2b9d965b1.png`, url: fk("itm25978e29df740", "TLPH8AKPHFNZKGG2"), who: "The friend who still loves a science museum", text: "Touch the glass and purple lightning follows your fingers. It's a lamp, a desk toy and a party trick at once, rated 4.4★ by 160 buyers, and almost nobody owns one." },
      { name: "Hand-crank wooden music box", price: "₹334", image: `${IMG}/hf_20261212_041331_9f8bc34c-32a6-484a-aab1-eee3a0f235a3.png`, url: fk("itmf0916ae15e67e", "MTYH3Q7GZFHGYUMS"), who: "The sentimental one", text: "Turn the little brass handle and it plays “You Are My Sunshine”. Vintage carved wood, small enough for a desk, and rated 4.7★. It's the gift people keep for years." },
      { name: "USB heated eye mask", price: "₹407", image: `${IMG}/hf_20261212_041333_e76bff6f-c0df-4292-bd81-36341a4650ef.png`, url: fk("itmf7134b28f1d8f", "EMKHK3WUCYHZVEP7"), who: "Anyone who stares at screens all day", text: "Plug it into a laptop or power bank and it warms up gently over tired eyes, with an auto shut-off. Ten minutes and they forget their inbox exists." },
      { name: "Plant propagation station", price: "₹724", image: `${IMG}/hf_20261212_041331_81672c3f-7d35-4b7f-b0ea-3139d1b39612.png`, url: "https://www.flipkart.com/p/p/itm14a3007c81edd", who: "The plant person with too many cuttings", text: "Glass vases on a wooden stand where cuttings grow roots in water, so you can watch them grow right on the desk. Rated 4.3★, and it looks like a tiny science lab." },
      { name: "Mapology World Flags & Capitals puzzle", price: "₹649", image: `${IMG}/hf_20261212_041331_c30069cc-a856-4e22-b09d-92be23e2b0c0.png`, url: "https://www.flipkart.com/p/p/itm5476e22bc77be", who: "The traveller, the quiz champion, or a family with kids", text: "Every country is its own foam piece, with its flag and capital. More than 1,600 buyers rate it 4.5★, and grown-ups end up playing with it as much as kids do." }
    ],
    tableTitle: "Which one should you pick?",
    tableHead: ["If your person…", "Give them"],
    table: [
      ["loves gadgets and science", "the plasma ball lamp"],
      ["is sentimental", "the music box"],
      ["is always tired or on a laptop", "the heated eye mask"],
      ["has a windowsill full of plants", "the propagation station"],
      ["loves travel, quizzes or has kids", "the world map puzzle"]
    ],
    verdict: "For the biggest “whoa” in the room, the plasma ball. For the one they'll keep forever, the music box.",
    faq: [
      ["What's a good Secret Santa gift under ₹1,000?", "Something with a bit of wonder that they'd never buy for themselves: a plasma ball lamp, a hand-crank music box or a heated eye mask all feel more expensive than they are."],
      ["Are these prices still right?", "We checked every price on Flipkart on 12 December 2026. Prices change often, so tap through and check before you order."],
      ["Why don't the pictures look exactly like the products?", "The pictures are Santa's illustrations from the reel. Tap “See it on Flipkart” to see the real product photos before you buy."],
      ["How do I run the Secret Santa itself?", "Draw names online in two minutes on Santa's Secret Space: a fair draw, nobody (not even the organiser) can peek, and everyone gets a wishlist they can fill from any shop link. It costs nothing."]
    ]
  },
  {
    slug: "more-secret-santa-gifts-under-500-nobody-has-heard-of",
    n: 4,
    title: "5 MORE Secret Santa gifts nobody's heard of (under ₹500, Part 2)",
    short: "5 more gifts nobody's heard of, under ₹500",
    keyword: "unique secret santa gifts under 500",
    emoji: "🌊",
    description: "A wax seal kit with a warmer, an ocean wave projector lamp, a liquid motion bubbler, a magnetic stones table game and a tetris puzzle box: five more unusual Secret Santa gifts under ₹500. Flipkart prices checked 13 Dec 2026.",
    published: "2026-12-13T07:30:00Z",
    checked: "13 December 2026",
    video: `${CDN}/9cf2cc2c-1e9e-4661-aaf7-24dd97819542.mp4`,
    poster: `${CDN}/b5a626a7-8e18-4731-a9c7-e2d821cc36fc.png`,
    duration: "PT55S",
    instagram: "https://www.instagram.com/reel/Dg4L6hPuWP5/",
    intro: [
      "Part one was such a hit that the elves went digging again.",
      "Five more gifts under ₹500 that nobody at your exchange will have seen before, from a gift that makes every letter look royal to a game that will start a family fight (the good kind)."
    ],
    items: [
      { name: "Wax seal kit with warmer", price: "₹339", image: `${IMG}/hf_20261213_054809_8811dceb-dfd2-4673-a5b0-2fb9958f9dc4.png`, url: "https://www.flipkart.com/p/p/itm7a6d95105595c", who: "The one who still sends handwritten cards", text: "A wooden wax warmer, a seal stamp and wax beads. Melt, pour, press: every envelope they send now looks like it came from a palace. Rated 4.2★." },
      { name: "Ocean wave projector lamp", price: "₹253", image: `${IMG}/hf_20261213_054808_43e8435f-bffa-4d2d-81cb-ad924618585d.png`, url: "https://www.flipkart.com/p/p/itma46ea907c9692", who: "Anyone who needs to switch off at night", text: "It throws slow, rippling water light across the ceiling, so the whole room feels like it's under the sea. Rated 4.8★, and it's a proper wow when you turn it on in the dark." },
      { name: "Liquid motion bubbler", price: "₹245", image: `${IMG}/hf_20261213_054808_485850f3-150f-436d-a9e8-fefad966a69b.png`, url: "https://www.flipkart.com/p/p/itm9c734213af46a", who: "The stressed-out colleague", text: "Flip it and coloured drops trickle down a spiral. It's oddly calming to watch on a busy day, and it looks great on a desk. Rated 4.4★ by 70+ buyers." },
      { name: "Magnetic stones table game", price: "₹165", image: `${IMG}/hf_20261213_054808_622a70b7-db47-4939-a112-7fc5511b7769.png`, url: "https://www.flipkart.com/p/p/itm8c6f45403f29e", who: "The family that loves game night", text: "Take turns placing magnetic stones inside a loop of string. If any snap together, you take them all. Simple, loud, and perfect after Christmas dinner. Rated 4.2★." },
      { name: "Tetris tangram puzzle box", price: "₹127", image: `${IMG}/hf_20261213_054809_f7ec9c13-8ea4-4e5c-adcc-c27a9afca7a3.png`, url: "https://www.flipkart.com/p/p/itm21671844455c3", who: "The puzzle lover (or anyone with a long commute)", text: "Colourful tetris-shaped pieces in a little travel case, with challenges to fit them back in. Way harder than it looks, and nearly 2,000 buyers rate it 4.2★." }
    ],
    tableTitle: "Which one should you pick?",
    tableHead: ["If your person…", "Give them"],
    table: [
      ["writes cards and letters", "the wax seal kit"],
      ["loves a cosy bedroom", "the ocean wave lamp"],
      ["is always stressed at work", "the liquid bubbler"],
      ["has a big family", "the magnetic stones game"],
      ["loves puzzles", "the tetris puzzle box"]
    ],
    verdict: "For the biggest reaction, the ocean wave lamp. For the most thoughtful-looking gift, the wax seal kit.",
    faq: [
      ["What's an unusual Secret Santa gift under ₹500?", "Something they've never seen at a gift exchange: a wax seal kit, an ocean wave projector lamp or a magnetic stones game all feel special and cost well under ₹500."],
      ["Are these prices still right?", "We checked every price on Flipkart on 13 December 2026. Prices change often, so tap through and check before you order."],
      ["Where's part one?", "Part one has five more gifts nobody's heard of under ₹500: a self-stirring mug, plantable pencils, a sunset lamp, a 3D pen and a brass sand timer. It's in our gift lists."],
      ["How do I run the Secret Santa itself?", "Draw names online in two minutes on Santa's Secret Space: a fair draw, nobody (not even the organiser) can peek, and everyone gets a wishlist they can fill from any shop link. It costs nothing."]
    ]
  },
  {
    slug: "secret-santa-gifts-under-300-nobody-has-heard-of",
    n: 5,
    title: "5 Secret Santa gifts under ₹300 nobody's heard of",
    short: "5 gifts nobody's heard of, under ₹300",
    keyword: "secret santa gifts under 300",
    emoji: "🌵",
    description: "A dancing cactus that repeats what you say, a magic photo mug, a flask that shows the temperature, a mushroom lamp that turns on by itself and an infinity cube: five Secret Santa gifts under ₹300. Flipkart prices checked 13 Dec 2026.",
    published: "2026-12-13T15:00:00Z",
    checked: "13 December 2026",
    video: `${CDN}/78a086ef-bd48-4361-927d-0f92a285eb2d.mp4`,
    poster: `${CDN}/296869c9-b032-495b-af77-5aeeb9f23887.png`,
    duration: "PT50S",
    instagram: "https://www.instagram.com/reel/Dg5Hx8CgoLL/",
    intro: [
      "Office Secret Santa with a ₹300 limit? Santa hears you.",
      "Here are five gifts under ₹300 that look like you spent more, do something surprising, and that nobody at your exchange will have seen before."
    ],
    items: [
      { name: "Dancing, talking cactus", price: "₹265", image: `${IMG}/hf_20261213_111232_2110697e-512d-468a-a7dc-f2a925bb561d.png`, url: "https://www.flipkart.com/p/p/itmbe4f7d717b087", who: "The office clown (or anyone with kids at home)", text: "Say anything to it and it repeats it back in a squeaky voice while it wiggles and sings. Guaranteed to be the loudest gift at the exchange. Rated 4.0★ by 4,000+ buyers." },
      { name: "Magic heat-sensitive photo mug", price: "₹286", image: `${IMG}/hf_20261213_111231_8d341c33-5a5d-4707-a32d-7f433dc449f7.png`, url: "https://www.flipkart.com/p/p/itmc5b319ec9d1bf", who: "The chai lover who's a bit sentimental", text: "It looks like a plain black mug. Pour in something hot and your chosen photo slowly appears. Upload a team or family photo when you order. Rated 4.5★." },
      { name: "Smart temperature-display flask", price: "₹288", image: `${IMG}/hf_20261213_111233_d446cf27-2858-46fc-bcbe-0a57115f3c75.png`, url: "https://www.flipkart.com/p/p/itmd3ac0cba596f8", who: "The one who always burns their tongue", text: "Tap the lid and a little LED shows how hot the drink inside is. It keeps coffee hot for hours and looks far pricier than it is. Rated 4.2★." },
      { name: "Auto-sensor mushroom lamp", price: "₹182", image: `${IMG}/hf_20261213_111233_86267270-c86b-452f-a28e-7184e8893692.png`, url: "https://www.flipkart.com/p/p/itmf5befefac66a3", who: "Anyone with a cosy bedroom (or a dark staircase)", text: "A cute mushroom night light that switches itself on when the room gets dark and off when it's bright. Nearly 9,300 buyers rate it 4.0★." },
      { name: "Infinity cube", price: "₹175", image: `${IMG}/hf_20261213_111231_d9172169-3b03-453d-b05b-012ba4a2346d.png`, url: "https://www.flipkart.com/p/p/itm67ad58ef3a853", who: "The restless one in every meeting", text: "A little cube that folds over and over itself forever. Once it's in their hands they genuinely can't put it down. Rated 4.0★." }
    ],
    tableTitle: "Which one should you pick?",
    tableHead: ["If your person…", "Give them"],
    table: [
      ["loves a laugh", "the dancing cactus"],
      ["is sentimental", "the magic photo mug"],
      ["lives on coffee or chai", "the smart flask"],
      ["loves a cosy room", "the mushroom lamp"],
      ["can't sit still", "the infinity cube"]
    ],
    verdict: "For the biggest laugh, the dancing cactus. For the most personal gift, the magic photo mug.",
    faq: [
      ["What's a good Secret Santa gift under ₹300?", "Something that does a trick: a dancing cactus that repeats what you say, a mug that reveals a photo when it's hot, or a flask that shows the temperature all feel far more fun than their price."],
      ["Are these prices still right?", "We checked every price on Flipkart on 13 December 2026. Prices change often, so tap through and check before you order."],
      ["Why don't the pictures look exactly like the products?", "The pictures are Santa's illustrations from the reel. Tap “See it on Flipkart” to see the real product photos before you buy."],
      ["How do I run the Secret Santa itself?", "Draw names online in two minutes on Santa's Secret Space: a fair draw, nobody (not even the organiser) can peek, and everyone gets a wishlist they can fill from any shop link. It costs nothing."]
    ]
  },
  {
    slug: "more-secret-santa-gifts-under-1000-nobody-has-heard-of",
    n: 6,
    title: "5 MORE Secret Santa gifts nobody's heard of (under ₹1,000, Part 2)",
    short: "5 MORE gifts nobody's heard of, under ₹1,000",
    keyword: "unusual secret santa gifts under 1000",
    emoji: "🌌",
    description: "A floating tensegrity table, an astronaut galaxy projector, a personalised photo-cube lamp, moving sand art and a Newton's cradle: five more unusual Secret Santa gifts under ₹1,000. Flipkart prices checked 15 Dec 2026.",
    published: "2026-12-15T16:00:00Z",
    checked: "15 December 2026",
    video: `${CDN}/bda53a1e-4be7-4d73-ae46-b14c09273ef9.mp4`,
    poster: `${CDN}/2a1c0a8a-e9e7-4caa-81db-1e2d1cf51614.png`,
    duration: "PT55S",
    instagram: "https://www.instagram.com/reel/Dg-QI_sB8Rl/",
    intro: [
      "Part one (the plasma ball, the music box…) was such a hit that the elves went digging again.",
      "Here are five more gifts under ₹1,000 that nobody at your exchange will have seen, each with a little bit of magic. Santa picked them for our Instagram reel, and this is the page with every link."
    ],
    items: [
      { name: "Floating tensegrity table", price: "₹828", image: `${IMG}/hf_20261215_142340_0edabf69-6235-46a3-80b0-561503783239.png`, url: "https://www.flipkart.com/p/p/itm5c714557a16c0", who: "The one who loves a “how does that even work?” moment", text: "The top looks like it's hovering, held up only by thin chains. Everyone who walks past their desk will stop and stare, and nobody guesses the trick on the first try." },
      { name: "Astronaut galaxy projector", price: "₹699", image: `${IMG}/hf_20261215_142341_1cf462fc-436f-4cab-821b-a43033c1d5be.png`, url: "https://www.flipkart.com/p/p/itmd803169dc08b4", who: "Anyone who loves a cosy room at night", text: "A little astronaut that fills the ceiling with swirling stars and nebula, with a remote to change colours. It turns any bedroom into a planetarium." },
      { name: "Personalised photo-cube lamp", price: "₹678", image: `${IMG}/hf_20261215_142341_f204b555-daf6-43a7-8d98-38e410279945.png`, url: "https://www.flipkart.com/p/p/itm708a58e34255d", who: "The sentimental one (or a team you love)", text: "A glowing cube lamp with a different photo printed on every side. Send your photos when you order. Rated 3.8★." },
      { name: "Rotating moving sand art", price: "₹329", image: `${IMG}/hf_20261215_142342_5f24b5a9-db78-44ec-9726-cf82334cafe5.png`, url: "https://www.flipkart.com/p/p/itmec75b3c3e4bbb", who: "The stressed-out colleague", text: "Flip it and the sand slowly paints a new mountain landscape, every single time. Strangely calming to watch on a busy day. Rated 4.4★." },
      { name: "Newton's cradle", price: "₹445", image: `${IMG}/hf_20261215_142340_4021d82c-dd76-4fb8-95ae-9434c14e2371.png`, url: "https://www.flipkart.com/p/p/itmbc189ebe2794a", who: "The boss, or anyone with a big desk", text: "The classic clicking desk toy in chrome and wood. Once it's on a desk, nobody in the office can walk past without giving it a go. Rated 3.8★ by 60+ buyers." }
    ],
    tableTitle: "Which one should you pick?",
    tableHead: ["If your person…", "Give them"],
    table: [
      ["loves a puzzle or a party trick", "the floating table"],
      ["loves a cosy room", "the galaxy projector"],
      ["is sentimental", "the photo-cube lamp"],
      ["is always stressed at work", "the moving sand art"],
      ["has a big desk (or is the boss)", "the Newton's cradle"]
    ],
    verdict: "For the biggest “how?!”, the floating table. For the most personal gift, the photo-cube lamp.",
    faq: [
      ["What's an unusual Secret Santa gift under ₹1,000?", "Something nobody has on their desk yet: a floating tensegrity table, an astronaut galaxy projector or a moving sand art frame all get a reaction and cost well under ₹1,000."],
      ["Are these prices still right?", "We checked every price on Flipkart on 15 December 2026. Prices change often, so tap through and check before you order."],
      ["Where's part one?", "Part one has a plasma ball lamp, a hand-crank music box, a heated eye mask, a plant propagation station and a world map puzzle: santassecret.space/gifts-under-1000."],
      ["Why don't the pictures look exactly like the products?", "The pictures are Santa's illustrations from the reel. Tap “See it on Flipkart” to see the real product photos before you buy."],
      ["How do I run the Secret Santa itself?", "Draw names online in two minutes on Santa's Secret Space: a fair draw, nobody (not even the organiser) can peek, and everyone gets a wishlist they can fill from any shop link. It costs nothing."]
    ]
  }
];

export const listBySlug = (slug) => LISTS.find(l => l.slug === slug);
