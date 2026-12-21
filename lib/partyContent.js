// Party games content (9 Dec 2026). Everything here is written to be clean and friendly for families and teenagers:
// no drinking, no dating or romance, nothing gross, nothing mean about anyone, no politics or religion, and nothing
// tied to one country. Forfeits are silly, quick and safe to do in a living room.

import { EVE_GAMES } from "./partyEveContent";
// 22 Dec 2026: the Christmas Eve games (lib/partyEve.js) run on the same engine, so they're listed here too.
export const PARTY_GAMES = {
  mostlikely: { name: "Most Likely To", emoji: "👉", min: 3, blurb: "A prompt pops up. Everyone secretly picks who in the room fits it best, then the votes are revealed." },
  never: { name: "Never Have I Ever", emoji: "🖐️", min: 2, blurb: "Everyone starts with five fingers. Done the thing on screen? Lose a finger. Most fingers left wins." },
  hotseat: { name: "Hot Seat", emoji: "🔥", min: 3, blurb: "Take turns in the hot seat: answer a fun question out loud, truthfully or with a bluff. Everyone guesses which." },
  fib: { name: "Fib Finder", emoji: "🕵️", min: 3, blurb: "A surprising fact with a word missing. Everyone types a fake answer, then tries to spot the real one." },
  elf: { name: "Who’s the Elf?", emoji: "🧝", min: 3, blurb: "Everyone sees the same secret place, except the elf. Ask each other questions and find the elf before they work it out." },
  cards: { name: "Card Rules", emoji: "🃏", min: 2, blurb: "Flip a card on your turn. Every card has a rule or a mini challenge for the room." },
  higherlower: { name: "Higher or Lower", emoji: "↕️", min: 1, blurb: "Is the next card higher or lower? Build a streak for points, or pass before your luck runs out." },
  charades: { name: "Act It Out", emoji: "🎭", min: 2, blurb: "Act out the word on your phone, no talking. The room shouts guesses before the clock runs out." },
  twotruths: { name: "Two Truths and a Lie", emoji: "🤥", min: 3, blurb: "Everyone writes three things about themselves, one made up. The room votes on which is the lie." },
  dares: { name: "Wheel of Dares", emoji: "🎡", min: 2, blurb: "Spin the wheel and do the silly dare it lands on. Every dare is quick, kind and safe." },
  ...EVE_GAMES
};

export const MOST_LIKELY = [
  "Who is most likely to become famous?", "Who is most likely to laugh at the wrong moment?", "Who is most likely to forget their own birthday?",
  "Who is most likely to win a dance-off?", "Who is most likely to adopt ten pets?", "Who is most likely to get lost with a map in their hand?",
  "Who is most likely to become a chef?", "Who is most likely to sleep through an alarm?", "Who is most likely to start singing in public?",
  "Who is most likely to invent something brilliant?", "Who is most likely to win a game show?", "Who is most likely to eat dessert first?",
  "Who is most likely to talk to animals?", "Who is most likely to finish a whole puzzle in one night?", "Who is most likely to cry at a cartoon?",
  "Who is most likely to wear a costume to a party nobody else dresses up for?", "Who is most likely to become a teacher?",
  "Who is most likely to travel to every country?", "Who is most likely to have the messiest room?", "Who is most likely to win an argument with a robot?",
  "Who is most likely to be first in the queue for something new?", "Who is most likely to make everyone laugh at a serious moment?",
  "Who is most likely to wrap presents beautifully?", "Who is most likely to open presents early?", "Who is most likely to burn the toast?",
  "Who is most likely to become an astronaut?", "Who is most likely to remember everyone’s birthdays?", "Who is most likely to break into a dance while cooking?",
  "Who is most likely to fall asleep during a film?", "Who is most likely to give the best advice?", "Who is most likely to win a staring contest?",
  "Who is most likely to collect something unusual?", "Who is most likely to be late to their own party?", "Who is most likely to start a band?",
  "Who is most likely to know the answer to a trivia question?", "Who is most likely to eat the last biscuit?", "Who is most likely to plan a surprise party?",
  "Who is most likely to get the giggles in a quiet room?", "Who is most likely to become a famous writer?", "Who is most likely to try any food once?",
  "Who is most likely to keep a secret forever?", "Who is most likely to build the best snowman?", "Who is most likely to win a baking contest?",
  "Who is most likely to sing the loudest at a celebration?", "Who is most likely to fix anything with tape?", "Who is most likely to become a professional gamer?",
  "Who is most likely to have a hundred tabs open?", "Who is most likely to laugh at their own jokes?", "Who is most likely to run a marathon?",
  "Who is most likely to give everyone a nickname?", "Who is most likely to win at hide and seek?", "Who is most likely to be a superhero in secret?",
  "Who is most likely to bring snacks for everyone?", "Who is most likely to wear socks with sandals?", "Who is most likely to know every word of a song?",
  "Who is most likely to turn a small job into a big project?", "Who is most likely to make friends with a stranger in a lift?", "Who is most likely to win a pillow fight?",
  "Who is most likely to become a world record holder?", "Who is most likely to still be awake at midnight on New Year’s Eve?"
];

export const NEVER = [
  "Never have I ever fallen asleep in a car.", "Never have I ever sung in the shower.", "Never have I ever burnt toast.",
  "Never have I ever lost a sock in the wash.", "Never have I ever built a snowman.", "Never have I ever been on a plane.",
  "Never have I ever tried to cut my own hair.", "Never have I ever laughed so hard I cried.", "Never have I ever eaten a whole pizza by myself.",
  "Never have I ever forgotten someone’s name right after meeting them.", "Never have I ever walked into a glass door.", "Never have I ever stayed up all night.",
  "Never have I ever won a prize in a competition.", "Never have I ever ridden a horse.", "Never have I ever tripped over nothing.",
  "Never have I ever talked to my pet like a person.", "Never have I ever waved back at someone who wasn’t waving at me.", "Never have I ever gone camping.",
  "Never have I ever broken a bone.", "Never have I ever cooked a meal for my whole family.", "Never have I ever peeked at a present before opening it.",
  "Never have I ever played a musical instrument.", "Never have I ever seen snow fall.", "Never have I ever been on a roller coaster.",
  "Never have I ever finished a book in one day.", "Never have I ever had a nickname I didn’t like.", "Never have I ever planted something that grew.",
  "Never have I ever got lost in a shopping centre.", "Never have I ever pretended to be asleep.", "Never have I ever spilled a drink on myself.",
  "Never have I ever been in a school play.", "Never have I ever watched the same film more than five times.", "Never have I ever had a sleepover.",
  "Never have I ever made a snow angel.", "Never have I ever met someone famous.", "Never have I ever eaten breakfast for dinner.",
  "Never have I ever fallen off a bike.", "Never have I ever written a letter by hand.", "Never have I ever danced in the rain.",
  "Never have I ever flown a kite.", "Never have I ever baked a cake from scratch.", "Never have I ever sent a message to the wrong person.",
  "Never have I ever been stuck in a lift.", "Never have I ever tried to learn a new language.", "Never have I ever stayed in a hotel.",
  "Never have I ever seen the sea.", "Never have I ever worn odd socks on purpose.", "Never have I ever won a board game against everyone.",
  "Never have I ever got a song stuck in my head for a whole day.", "Never have I ever tried to juggle.", "Never have I ever said “you too” to a waiter who said “enjoy your meal”.",
  "Never have I ever hidden vegetables to avoid eating them.", "Never have I ever been to a wedding.", "Never have I ever wrapped a present badly on purpose.",
  "Never have I ever fallen asleep during a film at the cinema.", "Never have I ever made a wish on a shooting star.", "Never have I ever climbed a tree.",
  "Never have I ever been on a boat.", "Never have I ever laughed at a joke I didn’t understand.", "Never have I ever kept a diary."
];

export const HOT_SEAT = [
  "What’s the best present you’ve ever been given?", "If you could have any superpower for a day, what would it be?", "What’s your most-used emoji?",
  "What’s the strangest food you’ve ever tried?", "If you could live anywhere in the world, where would it be?", "What’s a skill you wish you had?",
  "What’s the funniest thing that’s happened to you this year?", "Which animal would you be, and why?", "What was your favourite toy as a small child?",
  "If you could meet anyone from history, who would it be?", "What’s the last thing that made you laugh out loud?", "What’s your secret talent?",
  "What would you do with a free day and no screens?", "What’s the best holiday you’ve ever had?", "Which song always gets you dancing?",
  "What’s a food you could eat every day?", "If you wrote a book, what would it be about?", "What’s the bravest thing you’ve ever done?",
  "Which film could you watch again and again?", "What’s something on your bucket list?", "What job would you do if you could do anything?",
  "What’s your favourite family tradition?", "What’s the best compliment you’ve ever had?", "If you had a robot, what would you make it do?",
  "What’s the silliest thing you’ve ever been scared of?", "What’s your favourite smell?", "Which three things would you take to a desert island?",
  "What’s your favourite way to spend a rainy day?", "What’s a small thing that makes you really happy?", "If you could be famous for one thing, what would it be?",
  "What’s the best advice you’ve ever been given?", "What’s your earliest memory?", "If you could swap lives with someone for a day, who would it be?",
  "What’s the most impressive thing you can cook?", "Which season do you like best, and why?", "What’s a game you always win?",
  "What’s your dream pet?", "What’s the funniest word you know?", "What’s something you’ve learned this year?", "What would your perfect birthday look like?"
];

// Fib Finder: real, checkable facts. "q" has ___ where the missing answer goes; "a" is the real answer; "alt" are other spellings accepted as the real answer.
export const FIBS = [
  { q: "A group of flamingos is called a ___.", a: "flamboyance" },
  { q: "The national animal of Scotland is the ___.", a: "unicorn" },
  { q: "Wombats make poo shaped like ___.", a: "cubes", alt: ["cube", "squares", "square"] },
  { q: "An octopus has ___ hearts.", a: "three", alt: ["3"] },
  { q: "Botanically speaking, a banana is a ___.", a: "berry" },
  { q: "On Venus, a day is longer than a ___.", a: "year" },
  { q: "A baby kangaroo is called a ___.", a: "joey" },
  { q: "A group of owls is called a ___.", a: "parliament" },
  { q: "A group of hedgehogs is called a ___.", a: "prickle" },
  { q: "Sea otters hold ___ while they sleep so they don’t drift apart.", a: "hands", alt: ["paws", "hand"] },
  { q: "A shrimp’s heart is in its ___.", a: "head" },
  { q: "Koalas have ___ that are almost impossible to tell apart from human ones.", a: "fingerprints", alt: ["fingerprint"] },
  { q: "Honey found in ancient Egyptian tombs was still ___.", a: "edible", alt: ["eatable", "good to eat"] },
  { q: "A snail’s mouth has thousands of tiny ___.", a: "teeth", alt: ["tooth"] },
  { q: "A baby puffin is called a ___.", a: "puffling" },
  { q: "Butterflies taste with their ___.", a: "feet", alt: ["foot"] },
  { q: "A newborn giraffe can be about ___ metres tall.", a: "two", alt: ["2", "1.8", "6 feet"] },
  { q: "Cows have best friends and get ___ when they’re apart.", a: "stressed", alt: ["stress", "upset", "anxious"] },
  { q: "Polar bears have ___ skin under their white fur.", a: "black", alt: ["dark"] },
  { q: "The world’s oldest known living tree is a pine more than ___ years old.", a: "4,800", alt: ["4800", "4,000", "4000", "five thousand", "5000", "5,000"] },
  { q: "A “jiffy” is a real unit of ___.", a: "time" },
  { q: "Bees communicate where flowers are by ___.", a: "dancing", alt: ["dance", "a dance", "waggle dance"] },
  { q: "A group of ferrets is called a ___.", a: "business" },
  { q: "Penguins are only found naturally in the ___ hemisphere.", a: "southern", alt: ["south"] },
  { q: "Hummingbirds are the only birds that can fly ___.", a: "backwards", alt: ["backward"] },
  { q: "A blue whale’s heart is about the size of a small ___.", a: "car" },
  { q: "Starfish have no ___.", a: "brain", alt: ["brains", "blood"] },
  { q: "Goats have rectangular ___.", a: "pupils", alt: ["pupil", "eyes"] },
  { q: "Mount Everest grows a few ___ taller every year.", a: "millimetres", alt: ["millimeters", "mm"] },
  { q: "An ostrich’s eye is bigger than its ___.", a: "brain" }
];

// Who's the Elf?: places everyone (except the elf) sees.
export const ELF_PLACES = [
  "Santa’s workshop", "A snowy ski slope", "A beach on a hot day", "A space station", "A pirate ship", "A busy airport",
  "A school canteen", "A library", "A zoo", "A cinema", "A hospital", "A train journey", "A bakery", "A circus",
  "A football stadium", "A campsite", "A submarine", "A theme park", "A supermarket", "An ice rink", "A museum",
  "A farm", "A castle", "A wedding party", "A swimming pool", "A rainforest", "A fire station", "A hot air balloon"
];

// Card Rules: one clean rule for each rank.
export const CARD_RULES = {
  A: ["Compliment chain", "Everyone, in turn, gives the person next to them a genuine compliment."],
  "2": ["You!", "Pick someone to answer the fun question on screen."],
  "3": ["Me!", "You answer the fun question on screen."],
  "4": ["Floor", "Last person to touch the floor does a dare from the wheel."],
  "5": ["Thumb master", "You’re the thumb master. Whenever you quietly put your thumb on the table, the last person to copy you does a dare."],
  "6": ["Sky", "Last person to point at the sky does a dare from the wheel."],
  "7": ["Rhyme time", "Say a word. Go round the room rhyming with it. The first to get stuck does a dare."],
  "8": ["Buddy", "Pick a buddy. Until the next 8, whenever one of you does a dare, the other joins in."],
  "9": ["Categories", "Name a category (fruits, animals, countries). Go round naming things in it. First to repeat or get stuck does a dare."],
  "10": ["Story time", "Start a story with one word. Everyone adds one word in turn. Keep it going for two rounds."],
  J: ["Make a rule", "Make a fun rule for everyone until the next jack, like “no saying yes” or “talk like a robot”."],
  Q: ["Question master", "You’re the question master. Anyone who answers a question you ask does a dare."],
  K: ["Festive chorus", "Pick a festive song. Everyone hums it together for ten seconds. Best hummer gets a point."]
};

// Wheel of Dares: silly, kind and safe. Nothing that involves food tricks, touching others, going outside or phones.
export const DARES = {
  silly: [
    "Talk like a pirate until your next turn.", "Do your best penguin walk across the room.", "Make your funniest face and hold it for five seconds.",
    "Say the alphabet backwards as fast as you can.", "Pretend to be a robot ordering a pizza.", "Speak in rhyme until your next turn.",
    "Do ten star jumps while singing a festive song.", "Narrate the next thirty seconds like a nature documentary.", "Balance a cushion on your head for 20 seconds.",
    "Do an impression of a sleepy reindeer.", "Pretend you’re a news reporter announcing that it’s snowing.", "Try to lick your elbow (it’s nearly impossible).",
    "Walk like a crab to the door and back.", "Say “red lorry, yellow lorry” five times fast.", "Make up a superhero name for yourself and do the pose.",
    "Pretend to be a statue until someone makes you laugh.", "Talk in slow motion for your next sentence.", "Do your best opera singing of the word “Christmas”."
  ],
  talent: [
    "Sing the chorus of any song you like.", "Show us your best dance move.", "Do a magic trick, or pretend to.", "Draw a reindeer with your eyes closed (paper is fine).",
    "Tell a joke. If nobody laughs, tell another.", "Do your best animal impression and let the room guess.", "Hum a song and let the room guess what it is.",
    "Recite a tongue twister three times without a mistake.", "Make up a short poem about the person on your left.", "Do your best impression of a famous cartoon voice (no names needed).",
    "Juggle two things (soft things only!).", "Spell your full name backwards out loud."
  ],
  kind: [
    "Say one thing you love about the person on your right.", "Give everyone in the room a high five.", "Tell the room about something kind someone did for you.",
    "Thank someone in the room for something they did this year.", "Give someone a genuine compliment about their laugh.", "Share your favourite memory with someone in the room.",
    "Tell us one thing you’re looking forward to.", "Make up a nice nickname for the person on your left.", "Say “thank you” in three languages (or make them up)."
  ],
  festive: [
    "Sing the first line of a festive song in a funny voice.", "Pretend to be a snowman melting in slow motion.", "Act out wrapping a giant present.",
    "Do your best Santa laugh, three times, each bigger than the last.", "Name five things you’d find in a stocking in ten seconds.", "Walk like an elf with very tiny steps.",
    "Pretend to be a Christmas tree being decorated.", "Describe your dream holiday dessert like a chef.", "Make the sound of sleigh bells using only your voice."
  ]
};
export const DARE_PACKS = { silly: "Silly", talent: "Talent show", kind: "Kind", festive: "Festive" };

// Free text people type (Fib Finder and Two Truths): kept friendly. Blocks swear words, insults, links, emails and phone numbers.
// Roots blocked anywhere in a word; short words only blocked as whole words (so "Dickens" or "Sussex" are fine).
const ROOTS = ["fuck", "shit", "bitch", "bastard", "cunt", "wank", "twat", "slut", "whore", "retard", "nigg", "asshole", "bollock", "porn", "cocaine", "vodka"];
const WORDS = ["dick", "dicks", "cock", "cocks", "pussy", "fag", "fags", "piss", "crap", "arse", "boob", "boobs", "tits", "sex", "sexy", "nude", "naked", "drunk", "beer", "weed", "stupid", "idiot", "ugly", "fat", "loser", "dumb", "kys"];
const PHRASES = ["kill yourself", "hate you", "shut up"];
export function cleanText(s, max = 120) {
  const t = String(s || "").replace(/\s+/g, " ").trim().slice(0, max);
  if (!t) return { error: "Type something first." };
  const low = t.toLowerCase();
  if (/https?:|www\.|\.com\b|@\w|\d{6,}/.test(low)) return { error: "No links, emails or phone numbers, please." };
  const norm = low.replace(/[1!|]/g, "i").replace(/0/g, "o").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/[5$]/g, "s").replace(/7/g, "t");
  const words = norm.split(/[^a-z]+/).filter(Boolean);
  if (words.some(w => ROOTS.some(r => w.includes(r))) || words.some(w => WORDS.includes(w)) || PHRASES.some(p => norm.includes(p)))
    return { error: "Let’s keep it friendly. Try different words." };
  return { text: t };
}
