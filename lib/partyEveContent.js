// Christmas Eve games (22 Dec 2026, Judah): the words, missions and songs. Clean, kind, worldwide; no brand names or
// characters; songs are only traditional ones, long out of copyright. See lib/partyEve.js for the rules.

export const EVE_GAMES = {
  swap: { name: "Gift Swap", emoji: "🎁", min: 3, blurb: "Everyone brings a wrapped gift. On your turn, open a new one or steal one somebody already opened. The app keeps the order and the steals fair." },
  oddone: { name: "Odd One Out", emoji: "🔍", min: 3, blurb: "Everyone gets the same secret word, except one person, who gets a close one and doesn’t know it. Give one-word clues and find the odd one out." },
  forehead: { name: "Forehead Guess", emoji: "🤔", min: 2, blurb: "Hold the phone to your forehead. Everyone shouts clues for the word on it. Tilt down when you get it, up to pass." },
  missions: { name: "Secret Missions", emoji: "🕶️", min: 3, blurb: "Everyone gets a secret, silly mission to pull off during the evening without being caught." },
  telephone: { name: "Sketch Telephone", emoji: "📞", min: 3, blurb: "Write a phrase, the next person draws it, the next guesses the drawing… then see how far it drifted." },
  parcel: { name: "Pass the Parcel", emoji: "🎶", min: 1, blurb: "Pass the phone round while the music plays. When it stops, whoever’s holding it does the forfeit." },
  babyphoto: { name: "Baby Photo Guess", emoji: "👶", min: 3, blurb: "Everyone secretly adds a photo of themselves as a child. Guess who’s who." },
  race: { name: "Reindeer Race", emoji: "🦌", min: 1, blurb: "Tap as fast as you can to race your reindeer across the screen. Best on the TV." },
  carol: { name: "Hum the Carol", emoji: "🎵", min: 2, blurb: "Hum the song on your phone, no words allowed. The room races to name it." }
};

// [the word most people get, the close word the odd one out gets]
export const ODD_PAIRS = [
  ["Snowman", "Snow angel"], ["Reindeer", "Moose"], ["Christmas tree", "Pine cone"], ["Stocking", "Sock"], ["Candy cane", "Lollipop"],
  ["Gingerbread house", "Gingerbread man"], ["Sleigh", "Sledge"], ["Chimney", "Fireplace"], ["Mittens", "Gloves"], ["Hot chocolate", "Coffee"],
  ["Wrapping paper", "Gift bag"], ["Star", "Angel"], ["Bells", "Drums"], ["Elf", "Fairy"], ["Ice skating", "Skiing"], ["Snowball", "Ice cube"],
  ["Christmas lights", "Candles"], ["Mince pie", "Cupcake"], ["Turkey", "Chicken"], ["Pudding", "Cake"], ["Ornament", "Bauble"], ["Wreath", "Garland"],
  ["North Pole", "South Pole"], ["Penguin", "Polar bear"], ["Scarf", "Hat"], ["Fruitcake", "Bread"], ["Carol singing", "Choir"], ["Tinsel", "Ribbon"],
  ["Advent calendar", "Diary"], ["Igloo", "Tent"], ["Cracker", "Balloon"], ["Snowflake", "Raindrop"], ["Holly", "Ivy"], ["Nutcracker", "Toy soldier"],
  ["Cinnamon", "Ginger"], ["Pyjamas", "Dressing gown"], ["Sledging", "Sliding"], ["New Year’s Eve", "Birthday party"], ["Present", "Parcel"],
  ["Fireworks", "Sparklers"], ["Cookies", "Biscuits"], ["Toy shop", "Sweet shop"], ["Christmas card", "Postcard"], ["Board game", "Card game"],
  ["Roast potatoes", "Chips"], ["Teddy bear", "Doll"], ["Mistletoe", "Leaf"], ["Frost", "Fog"]
];

// Forehead Guess: things a whole family can act, describe or shout about.
export const FOREHEAD_WORDS = [
  "Reindeer", "Snowman", "Candy cane", "Christmas tree", "Stocking", "Sleigh", "Chimney", "Elf", "Gingerbread man", "Mittens", "Ice skating",
  "Snowball fight", "Hot chocolate", "Wrapping paper", "Fairy lights", "Present", "Turkey", "Pudding", "Snowflake", "Penguin", "Polar bear",
  "Igloo", "North Pole", "Advent calendar", "Christmas card", "Carol singers", "Wreath", "Tinsel", "Star", "Angel", "Bells", "Cracker",
  "Fireplace", "Cookie", "Milk and cookies", "Scarf", "Woolly hat", "Pyjamas", "Board game", "Fireworks", "Countdown", "Sledge", "Ski lift",
  "Snow globe", "Toy shop", "Nutcracker", "Holly", "Mistletoe", "Pine cone", "Candle", "Ornament", "Gift tag", "Ribbon", "Bow", "Cinnamon",
  "Fruitcake", "Roast potatoes", "Grandma", "Grandpa", "Baby cousin", "Family photo", "Selfie", "Video call", "Airport", "Train", "Road trip",
  "Dancing", "Karaoke", "Pillow fight", "Hide and seek", "Treasure hunt", "Puzzle", "Dominoes", "Chess", "Balloon", "Party hat", "Cake",
  "Birthday", "Fridge", "Oven", "Washing up", "Dog", "Cat", "Hamster", "Robot", "Dinosaur", "Pirate", "Astronaut", "Superhero", "Mermaid",
  "Dragon", "Unicorn", "Castle", "Volcano", "Rainbow", "Moon", "Rocket", "Helicopter", "Bicycle", "Skateboard", "Football", "Swimming"
];

// Secret Missions. {name} becomes another player's name.
export const MISSIONS = [
  "Get {name} to say the word “reindeer”.", "Get {name} to pass you the salt (or anything to eat) three times.", "Make {name} laugh out loud.",
  "Get {name} to tell you their favourite Christmas memory.", "Get {name} to give you a high five.", "Get {name} to say “Merry Christmas” to you.",
  "Get {name} to stand up and swap seats with someone.", "Get {name} to hum or sing any Christmas song.", "Get {name} to tell you the time.",
  "Get {name} to say the word “snow”.", "Get {name} to compliment someone at the table.", "Get {name} to look under the table.",
  "Get {name} to show you a photo on their phone.", "Get {name} to name three reindeer.", "Get {name} to say “cheers” and clink glasses with you.",
  "Get {name} to ask you a question about yourself.", "Get {name} to do a thumbs up.", "Get {name} to say the word “pudding”.",
  "Say “that’s what Santa said” three times without anyone asking why.", "Use the word “jolly” in three different sentences.",
  "Start a slow clap and get at least two people to join in.", "Get the whole table to say “Merry Christmas” at the same time.",
  "Wear something on your head for five minutes without explaining why.", "Tell a joke and get at least two people to laugh.",
  "Get someone to sing a line of a carol with you.", "Swap seats with someone without them asking why.", "Make a toast to the cook.",
  "Get two people to do a cheers with you at once.", "Ask three different people what their favourite gift ever was.",
  "Say a word that rhymes with “Christmas” and get someone to try one too.", "Get someone to tell you their New Year goal.",
  "Do a little dance when nobody seems to be watching, and get one person to join in.", "Get everyone to agree on the best Christmas film.",
  "Finish one of {name}’s sentences.", "Agree with everything {name} says for five whole minutes.", "Get {name} to pull a funny face.",
  "Talk about the weather for one whole minute with {name}.", "Get {name} to guess your favourite Christmas food.",
  "Mention penguins three times during the meal.", "Get someone to wink at you."
];

// Sketch Telephone: starting phrases for anyone who'd rather not write their own.
export const PHRASES = [
  "A reindeer stuck in a chimney", "Grandma winning a snowball fight", "A snowman on holiday at the beach", "An elf who is afraid of heights",
  "A cat sleeping inside a present", "Santa doing yoga", "A penguin ice skating badly", "A Christmas tree on a bicycle",
  "Too many lights on one house", "A gingerbread man running from a dog", "A sleigh with a flat tyre", "Burnt cookies for Santa",
  "A dog wearing a Christmas jumper", "Twins opening the same gift", "A robot wrapping presents", "A polar bear eating ice cream",
  "Dad asleep after lunch", "The family photo where nobody is ready", "A rocket delivering gifts", "Snow falling inside the house",
  "A turkey hiding from the cook", "Kids sledging down the stairs", "A giant cracker that won’t pull", "Carol singers in the rain"
];

// Pass the Parcel: quick, kind forfeits anyone can do where they sit.
export const FORFEITS = [
  "Sing the first line of any Christmas song.", "Do your best reindeer impression.", "Tell everyone your favourite gift you’ve ever had.",
  "Say something kind about the person on your left.", "Do ten seconds of your best dance move.", "Name five things you’d find on a Christmas tree.",
  "Make the room laugh in ten seconds.", "Talk like a robot until your next turn.", "Pull your funniest face and hold it for five seconds.",
  "Do a dramatic weather report about the snow.", "Say the alphabet backwards from G.", "Give someone a compliment in a silly accent.",
  "Pretend to unwrap the best gift ever, with no gift.", "Tell a joke (any joke!).", "Name three things you’re thankful for this year.",
  "Do your best impression of someone in the room (kindly!).", "Balance something on your head for five seconds.",
  "Make up a two-line Christmas poem.", "Say “Merry Christmas” in as many languages as you can.", "Walk like a penguin around your chair.",
  "Act out building a snowman.", "Give a speech thanking everyone, like you just won an award.", "Hum a song and see who guesses it.",
  "Do a slow-motion sneeze.", "Describe your perfect Christmas morning in three words."
];

// Hum the Carol: traditional songs only, all long out of copyright.
export const CAROLS = [
  "Jingle Bells", "Silent Night", "Deck the Halls", "O Christmas Tree", "We Wish You a Merry Christmas", "Joy to the World",
  "Hark! The Herald Angels Sing", "O Come, All Ye Faithful", "The First Noel", "Good King Wenceslas", "God Rest Ye Merry, Gentlemen",
  "O Little Town of Bethlehem", "We Three Kings", "Away in a Manger", "Angels We Have Heard on High", "Up on the Housetop",
  "Jolly Old Saint Nicholas", "Auld Lang Syne", "Here We Come A-Wassailing", "The Holly and the Ivy", "Ding Dong Merrily on High",
  "Once in Royal David’s City", "O Holy Night", "It Came Upon the Midnight Clear", "I Saw Three Ships", "The Twelve Days of Christmas",
  "Go Tell It on the Mountain", "In the Bleak Midwinter", "Coventry Carol", "Christmas Is Coming"
];
export const KID_SONGS = [
  "Twinkle, Twinkle, Little Star", "Row, Row, Row Your Boat", "Old MacDonald Had a Farm", "Baa, Baa, Black Sheep", "London Bridge Is Falling Down",
  "Mary Had a Little Lamb", "Humpty Dumpty", "Hickory Dickory Dock", "Ring a Ring o’ Roses", "Frère Jacques",
  "The Itsy Bitsy Spider", "Pop Goes the Weasel", "Yankee Doodle", "Oh My Darling, Clementine", "She’ll Be Coming Round the Mountain",
  "Hot Cross Buns", "Jack and Jill", "This Old Man", "The Farmer in the Dell"
];
