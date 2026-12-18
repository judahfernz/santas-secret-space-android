// The games of Santa's Little Helpers (14 Dec 2026). Shared by the server (stars, today's job) and the game player.
// Little Elves (under 3): one big action repeated, nothing to get wrong, works with taps as well as drags (research:
// toddlers find dragging hard, press hard and slip, so every target is big and forgiving).
// Workshop Helpers (3 to 6): sorting, order and simple rules, with three levels that unlock as they play.
// Positions are percentages of a 4:3 picture. "tray" items wait on a shelf under the picture.

export const STARS = { play: 3, mission: 2, three: 1, week: 3 };
export const cardSize = n => Math.min(50, 25 + 5 * (n - 1));
export const LEVELS = ["Snowflake", "Little Elf", "Toy Maker", "Reindeer Keeper", "Head Elf", "Santa's Right Hand"];
export const FACES = { deer: "🦌", bear: "🐻", penguin: "🐧", bunny: "🐰", fox: "🦊", owl: "🦉", snowman: "⛄", elf: "🧝", star: "⭐", cat: "🐱", puppy: "🐶", lion: "🦁" };
export const BANDS = { little: "Little Elves (under 3)", big: "Workshop Helpers (3 to 6)" };

// Under 36 months: little. No birth month: big (the carers can switch it).
export function bandOf(ym, day) {
  if (!/^\d{4}-\d{2}$/.test(ym || "")) return "big";
  const [y, m] = ym.split("-").map(Number);
  const [ty, tm] = day.split("-").map(Number);
  return (ty - y) * 12 + (tm - m) < 36 ? "little" : "big";
}

const BAUBLES = ["#D62839", "#F2B53A", "#2E8A64", "#3A7BD5", "#C04BC9", "#F2763A", "#D62839", "#F2B53A", "#3A7BD5"];
const TREE_SPOTS = [[50, 20], [40, 36], [60, 36], [33, 53], [50, 50], [67, 53], [30, 71], [50, 68], [70, 71]];

import { MORE_KID_GAMES } from "./kidgames-more";
const FIRST_GAMES = [
  {
    id: "tidy-sack", name: "Tidy the Toy Sack", icon: "🧸", bands: ["little", "big"], engine: "drop", bg: "/art/kid-playroom.webp",
    habit: "Putting toys away", mission: "Can you put 5 toys back in their box, just like Santa's sack?",
    say: { start: "Oh no, the toys are everywhere! Let's put them all in Santa's sack.", good: ["In it goes!", "Yay!", "Good tidying!", "Another one!"], done: "All tidy! Santa says thank you!" },
    levels: [
      { items: [["🧸", 18, 52], ["🥁", 36, 70], ["⚽", 12, 76], ["🚂", 46, 52], ["🪀", 28, 88]] },
      { items: [["🧸", 18, 52], ["🥁", 36, 70], ["⚽", 12, 76], ["🚂", 46, 52], ["🪀", 28, 88], ["🧩", 48, 86], ["🎺", 8, 60]] },
      { items: [["🧸", 18, 52], ["🥁", 36, 70], ["⚽", 12, 76], ["🚂", 46, 52], ["🪀", 28, 88], ["🧩", 48, 86], ["🎺", 8, 60], ["🪁", 32, 42], ["🎨", 56, 90]] }
    ],
    zones: [{ id: "sack", x: 61, y: 14, w: 38, h: 54, takes: "*", stack: [80, 30], label: "Santa's sack" }]
  },
  {
    id: "decorate-tree", name: "Decorate the Tree", icon: "🎄", bands: ["little", "big"], engine: "drop", bg: "/art/kid-tree.webp",
    habit: "Finishing a job", mission: "Help decorate something at home today: the tree, the table or your room.",
    say: { start: "This tree is bare! Put the shiny baubles on the glowing spots.", good: ["Sparkly!", "So pretty!", "Lovely!", "Ooh, shiny!"], done: "Look! The lights are on! What a beautiful tree!" },
    levels: [
      { tray: BAUBLES.slice(0, 5).map(c => ({ bauble: c })), spots: [0, 2, 4, 6, 8] },
      { tray: BAUBLES.slice(0, 7).map(c => ({ bauble: c })), spots: [0, 1, 2, 4, 5, 6, 8] },
      { tray: BAUBLES.map(c => ({ bauble: c })).concat([{ e: "⭐", star: true }]), spots: [0, 1, 2, 3, 4, 5, 6, 7, 8], star: true }
    ],
    spots: TREE_SPOTS, finale: "lights"
  },
  {
    id: "brush-rudolph", name: "Brush Rudolph's Teeth", icon: "🪥", bands: ["little", "big"], engine: "rub", bg: "/art/kid-teeth.webp", tool: "🪥",
    habit: "Brushing teeth", mission: "Time to brush your own teeth, top and bottom, just like Rudolph!",
    say: { start: "Rudolph ate too many sweets! Scrub away the sugar bugs. Brush, brush, brush!", good: ["Scrub scrub!", "Bye bye, sugar bug!", "So shiny!", "Keep brushing!"], done: "Sparkly clean teeth! Rudolph is smiling!" },
    levels: [
      { bugs: [[38, 52], [50, 52], [62, 52], [44, 70], [58, 70]] },
      { bugs: [[34, 52], [42, 52], [50, 52], [58, 52], [66, 52], [40, 70], [52, 70], [64, 70]] },
      { bugs: [[34, 52], [42, 52], [50, 52], [58, 52], [66, 52], [36, 70], [44, 70], [52, 70], [60, 70], [68, 70]] }
    ]
  },
  {
    id: "sweep-hearth", name: "Sweep the Fireplace", icon: "🧹", bands: ["little", "big"], engine: "rub", bg: "/art/kid-hearth.webp", tool: "🧹",
    habit: "Cleaning up", mission: "Help sweep up or wipe one little mess at home today.",
    say: { start: "Santa is coming down the chimney! Sweep away all the soot so his boots stay clean.", good: ["Swish swish!", "Nearly clean!", "Great sweeping!"], done: "So clean! Look, presents in the stockings!" },
    levels: [{ soot: [0, 68, 100, 32] }, { soot: [0, 62, 100, 38] }, { soot: [0, 56, 100, 44] }],
    finale: "stockings", gifts: [[31, 30], [50, 30], [70, 30]]
  },
  {
    id: "feed-reindeer", name: "Feed the Reindeer", icon: "🥕", bands: ["little", "big"], engine: "drop", bg: "/art/kid-stable.webp",
    habit: "Eating fruit and vegetables", mission: "Can you eat one fruit or vegetable today, like the reindeer?",
    say: { start: "The reindeer is hungry before the big flight! Give it the healthy food.", good: ["Yum!", "Crunchy!", "Munch munch!", "More please!"], no: "Hmm, reindeer don't eat sweets. Try the healthy food!", done: "Full tummy! Now the reindeer can fly!" },
    levels: [
      { tray: [{ e: "🥕", kind: "good" }, { e: "🍎", kind: "good" }, { e: "🥕", kind: "good" }, { e: "🍐", kind: "good" }] },
      { tray: [{ e: "🥕", kind: "good" }, { e: "🍭", kind: "sweet" }, { e: "🍎", kind: "good" }, { e: "🥦", kind: "good" }, { e: "🍩", kind: "sweet" }, { e: "🍌", kind: "good" }] },
      { tray: [{ e: "🥕", kind: "good" }, { e: "🍭", kind: "sweet" }, { e: "🍎", kind: "good" }, { e: "🍬", kind: "sweet" }, { e: "🥦", kind: "good" }, { e: "🍩", kind: "sweet" }, { e: "🍌", kind: "good" }, { e: "🍇", kind: "good" }] }
    ],
    zones: [{ id: "bowl", x: 62, y: 62, w: 36, h: 32, takes: "good", stack: [80, 72], label: "the bowl" }], finale: "hop"
  },
  {
    id: "morning-train", name: "Morning Routine Train", icon: "🚂", bands: ["big"], engine: "order",
    habit: "A morning routine", mission: "Do your morning train today: wake up, brush, get dressed, breakfast!",
    say: { start: "All aboard the morning train! What do we do first? Put the cards in order.", good: ["Toot toot!", "Yes!", "Next carriage!"], no: "Hmm, what comes before that?", done: "Toot toot! Your morning train is ready to go!" },
    levels: [
      { steps: [["😴", "Wake up"], ["🪥", "Brush teeth"], ["👕", "Get dressed"], ["🥣", "Breakfast"]] },
      { steps: [["😴", "Wake up"], ["🚽", "Toilet"], ["🪥", "Brush teeth"], ["👕", "Get dressed"], ["🥣", "Breakfast"]] },
      { steps: [["😴", "Wake up"], ["🚽", "Toilet"], ["🪥", "Brush teeth"], ["👕", "Get dressed"], ["🥣", "Breakfast"], ["🎒", "Pack your bag"]] }
    ]
  },
  {
    id: "sort-workshop", name: "Sort the Workshop", icon: "📚", bands: ["big"], engine: "drop", bg: "/art/kid-shelves.webp",
    habit: "Tidying by type", mission: "Put your books, cars and toys back in their own places.",
    say: { start: "The elves made a mess! Put each thing on its own shelf: books, cars and balls.", good: ["Right shelf!", "Neat!", "Well sorted!"], no: "Hmm, look at the picture on that shelf.", done: "The workshop is sorted! The elves are so happy!" },
    levels: [
      { scatter: [["📚", "books"], ["🚗", "cars"], ["⚽", "balls"], ["📕", "books"], ["🚙", "cars"], ["🏀", "balls"]] },
      { scatter: [["📚", "books"], ["🚗", "cars"], ["⚽", "balls"], ["📕", "books"], ["🚙", "cars"], ["🏀", "balls"], ["📗", "books"], ["🏎️", "cars"], ["🎾", "balls"]] },
      { scatter: [["📚", "books"], ["🚗", "cars"], ["⚽", "balls"], ["📕", "books"], ["🚙", "cars"], ["🏀", "balls"], ["📗", "books"], ["🏎️", "cars"], ["🎾", "balls"], ["📘", "books"], ["🚕", "cars"], ["🏐", "balls"]] }
    ],
    floor: [[8, 86], [20, 92], [32, 86], [44, 92], [56, 86], [68, 92], [80, 86], [92, 92], [14, 78], [74, 78], [26, 78], [88, 78]],
    zones: [
      { id: "books", x: 29, y: 16, w: 68, h: 16, takes: "books", hint: "📚", label: "the book shelf" },
      { id: "cars", x: 29, y: 35, w: 68, h: 15, takes: "cars", hint: "🚗", label: "the car shelf" },
      { id: "balls", x: 29, y: 52, w: 68, h: 14, takes: "balls", hint: "⚽", label: "the ball shelf" }
    ]
  },
  {
    id: "recycle-elves", name: "Recycling Elves", icon: "♻️", bands: ["big"], engine: "drop", bg: "/art/kid-playroom.webp",
    habit: "Recycling", mission: "Help put one thing in the right bin today.",
    say: { start: "The wrapping paper is everywhere! Put each thing in the right bin: paper, bottles and cans, or food.", good: ["Right bin!", "Recycled!", "Great job!"], no: "Hmm, which bin does that go in?", done: "Everything is in the right bin. The planet says thank you!" },
    levels: [
      { scatter: [["📦", "paper"], ["🥫", "cans"], ["🍌", "food"], ["📰", "paper"], ["🧴", "cans"], ["🍎", "food"]] },
      { scatter: [["📦", "paper"], ["🥫", "cans"], ["🍌", "food"], ["📰", "paper"], ["🧴", "cans"], ["🍎", "food"], ["✉️", "paper"], ["🥤", "cans"], ["🥕", "food"]] },
      { scatter: [["📦", "paper"], ["🥫", "cans"], ["🍌", "food"], ["📰", "paper"], ["🧴", "cans"], ["🍎", "food"], ["✉️", "paper"], ["🥤", "cans"], ["🥕", "food"], ["🎁", "paper"], ["🍼", "cans"], ["🥚", "food"]] }
    ],
    floor: [[8, 42], [20, 50], [32, 42], [44, 50], [56, 44], [10, 60], [22, 64], [34, 58], [46, 64], [56, 58], [28, 36], [44, 36]],
    zones: [
      { id: "paper", x: 4, y: 70, w: 28, h: 28, takes: "paper", bin: "#3A7BD5", hint: "📦", label: "the paper bin" },
      { id: "cans", x: 36, y: 70, w: 28, h: 28, takes: "cans", bin: "#F2B53A", hint: "🥫", label: "the bottles and cans bin" },
      { id: "food", x: 68, y: 70, w: 28, h: 28, takes: "food", bin: "#2E8A64", hint: "🍌", label: "the food bin" }
    ]
  },
  {
    id: "bedtime-train", name: "Bedtime Train", icon: "🌙", bands: ["big"], engine: "order", night: true,
    habit: "A bedtime routine", mission: "Do your bedtime train tonight, all the way to sleep.",
    say: { start: "The sleepy train is leaving! Put the bedtime cards in the right order.", good: ["Choo choo!", "Yes!", "Next one!"], no: "Hmm, what do we do before that?", done: "All aboard for dreamland! Night night!" },
    levels: [
      { steps: [["🛁", "Bath"], ["🪥", "Brush teeth"], ["📖", "Story"], ["😴", "Sleep"]] },
      { steps: [["🧸", "Tidy toys"], ["🛁", "Bath"], ["🪥", "Brush teeth"], ["📖", "Story"], ["😴", "Sleep"]] },
      { steps: [["🧸", "Tidy toys"], ["🛁", "Bath"], ["👚", "Pyjamas"], ["🪥", "Brush teeth"], ["📖", "Story"], ["😴", "Sleep"]] }
    ]
  }
];

// 18 Dec 2026: 42 more games (lib/kidgames-more.js) after the first nine, so the day's job changes for weeks.
export const KID_GAMES = [...FIRST_GAMES, ...MORE_KID_GAMES];
// Shelves on a child's page, so 50 games stay easy to browse (18 Dec 2026).
export const SHELVES = [
  ["move", "Move your body", "🤸", ["move"]],
  ["find", "Go and find", "🔎", ["hunt"]],
  ["help", "Help at home", "🏠", ["chores", "drop", "rub", "order"]],
  ["think", "Think and remember", "🧠", ["memory", "name", "count", "odd", "simon"]],
  ["fun", "Quick fun and calm", "🎈", ["pop", "breathe"]]
];
export const shelfOf = g => (SHELVES.find(s => s[3].includes(g.engine)) || SHELVES[2])[0];
export const gameById = id => KID_GAMES.find(g => g.id === id);
export const STICKERS = Object.fromEntries(KID_GAMES.map(g => [g.id, { icon: g.icon, name: g.name }]));
export const stickerOf = s => STICKERS[s] || (String(s).startsWith("week-") ? { icon: "🏅", name: `A whole week of helping (${s.slice(5)})` } : { icon: "⭐", name: s });

// Ideas a grown-up can pick for the present on a card.
export const REWARD_IDEAS = ["An extra bedtime story", "Choose what's for dinner", "A trip to the park", "Bake cookies together", "Stay up 15 minutes later", "A small toy", "A movie night with popcorn", "Pick a game to play with Mum or Dad"];
// Ideas for the carers' own everyday missions.
export const MISSION_IDEAS = ["Help set the table", "Put your shoes away", "Feed the pet", "Make your bed", "Say thank you to someone", "Water a plant", "Help carry the shopping", "Put dirty clothes in the basket"];
