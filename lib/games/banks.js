import { TRIVIA_MORE } from "./trivia-more";
// Word lists and question banks for the family games. Puzzles are picked from these with a seed,
// so everyone in a group gets the same one on the same day.

// Daily word: 5-letter answers (festive and everyday). Guesses can be any 5 letters.
export const WORDS = ("candy carol cocoa frost holly merry jolly gifts snowy elves angel bells cider feast glove scarf skate sweet toast cheer " +
  "peace light magic north polar snack spice sugar bough chime berry cream dream flake globe grace happy heart honey lemon mango music party " +
  "piano quiet story table tiger train treat crown dance eagle faith fairy icing kings lodge maple night noble pearl reins robin roast santa " +
  "shine socks stars stove trees wings bloom cabin cloak coral daisy ember fudge giant jewel laugh lucky mirth nutty olive plaid quilt ruby " +
  "sheep sleep spark spoon storm swirl thank tulip vivid waltz woods yummy zesty chess curry glaze ghee").split(/\s+/).filter(w => /^[a-z]{5}$/.test(w));

// Anagram race: festive words, 5 to 9 letters.
export const ANAGRAMS = ["reindeer", "snowman", "tinsel", "ornament", "candle", "stocking", "chimney", "mistletoe", "presents", "sleigh",
  "gingerbread", "carols", "holiday", "winter", "festive", "pudding", "wreath", "lantern", "cookies", "blizzard", "icicle", "garland",
  "snowflake", "chocolate", "celebrate", "family", "rangoli", "sparkle", "twinkle", "jingle", "angels", "manger", "shepherd", "star",
  "wishes", "ribbon", "cracker", "mittens", "frosty", "nutmeg", "cinnamon", "plum", "toffee", "marzipan", "candles", "evergreen"]
  .filter(w => w.length >= 5 && w.length <= 10);

// Odd one out: four items, one doesn't belong. [items, index of the odd one, why]
// Each set must have exactly one fair answer, and nothing only one country would know (reviewed 6 Dec 2026).
export const ODD = [
  [["Dasher", "Comet", "Rudolph", "Bambi"], 3, "The others are Santa’s reindeer."],
  [["Mango", "Banana", "Carrot", "Papaya"], 2, "Carrot is a vegetable."],
  [["Mercury", "Venus", "Pluto", "Mars"], 2, "Pluto isn’t a planet any more."],
  [["Christmas", "New Year", "Halloween", "Wednesday"], 3, "Wednesday comes every week; the others come once a year."],
  [["Violin", "Cello", "Flute", "Viola"], 2, "The others are string instruments."],
  [["Rome", "Paris", "Sydney", "Madrid"], 2, "Sydney isn’t a capital city."],
  [["Eagle", "Penguin", "Sparrow", "Parrot"], 1, "Penguins can’t fly."],
  [["Cricket", "Tennis", "Chess", "Hockey"], 2, "Chess isn’t played with a ball."],
  [["Red", "Blue", "Green", "Pink"], 3, "The others are primary colours of light."],
  [["Square", "Triangle", "Circle", "Rectangle"], 2, "A circle has no corners."],
  [["Ganges", "Nile", "Everest", "Amazon"], 2, "Everest is a mountain."],
  [["Tiger", "Lion", "Leopard", "Wolf"], 3, "The others are big cats."],
  [["Copper", "Iron", "Oxygen", "Gold"], 2, "Oxygen isn’t a metal."],
  [["Tokyo", "Osaka", "Kyoto", "Seoul"], 3, "Seoul is in South Korea; the others are in Japan."],
  [["Cake", "Cookie", "Doughnut", "Pickle"], 3, "A pickle isn’t sweet."],
  [["Shakespeare", "Dickens", "Picasso", "Austen"], 2, "Picasso was a painter."],
  [["Whale", "Salmon", "Dolphin", "Seal"], 1, "A salmon is a fish; the others are mammals."],
  [["January", "June", "July", "April"], 3, "The others start with J."],
  [["Tea", "Coffee", "Milk", "Cocoa"], 2, "The others are made from leaves or beans."],
  [["Python", "JavaScript", "Swift", "Spaghetti"], 3, "The others are programming languages."],
  [["Star", "Bauble", "Tinsel", "Pumpkin"], 3, "A pumpkin is for Halloween."],
  [["Trumpet", "Trombone", "Tuba", "Harp"], 3, "The others are brass instruments."],
  [["2", "3", "9", "7"], 2, "9 isn’t a prime number."],
  [["Saturn", "Jupiter", "Moon", "Neptune"], 2, "The Moon isn’t a planet."],
  [["Mitten", "Scarf", "Sandal", "Beanie"], 2, "Sandals aren’t winter wear."],
  [["Elephant", "Giraffe", "Kangaroo", "Zebra"], 2, "Kangaroos aren’t from Africa."],
  [["Lotus", "Rose", "Tulip", "Fern"], 3, "A fern doesn’t flower."],
  [["Hockey", "Football", "Basketball", "Boxing"], 3, "Boxing isn’t a team sport."],
  [["Monday", "Friday", "March", "Sunday"], 2, "March is a month."],
  [["Bake", "Fry", "Boil", "Chop"], 3, "Chopping doesn’t use heat."],
  [["Sparrow", "Eagle", "Bat", "Parrot"], 2, "A bat is a mammal; the others are birds."],
  [["Gold", "Frankincense", "Silver", "Myrrh"], 2, "The others were the wise men’s gifts."],
  [["Lima", "Bogotá", "Quito", "Lisbon"], 3, "Lisbon is in Europe; the others are South American capitals."],
  [["4", "16", "25", "30"], 3, "30 isn’t a perfect square."],
  [["Bread", "Cake", "Butter", "Biscuit"], 2, "Butter isn’t baked."],
  [["Shark", "Octopus", "Crab", "Squid"], 0, "Sharks have a backbone."]
];

// Trivia: used when the elf can't write fresh questions. [question, options, answer index]
// The first 40 (4 Dec 2026). TRIVIA below adds the 14 Dec 2026 questions from trivia-more.js.
const TRIVIA_FIRST = [
  ["In which country did the tradition of the Christmas tree begin?", ["Germany", "England", "Italy", "Norway"], 0],
  ["What is the name of the reindeer with a red nose?", ["Blitzen", "Rudolph", "Prancer", "Comet"], 1],
  ["Which planet is known as the Red Planet?", ["Venus", "Jupiter", "Mars", "Saturn"], 2],
  ["How many gifts are given in total in ‘The Twelve Days of Christmas’?", ["78", "144", "364", "12"], 2],
  ["What is the capital of Australia?", ["Sydney", "Melbourne", "Canberra", "Perth"], 2],
  ["How many legs does a spider have?", ["6", "8", "10", "12"], 1],
  ["Which country gifted the Statue of Liberty to the USA?", ["England", "Spain", "France", "Italy"], 2],
  ["What do people traditionally put on top of a Christmas tree?", ["A bell", "A star or angel", "A candle", "A sock"], 1],
  ["Who wrote ‘A Christmas Carol’?", ["Charles Dickens", "Mark Twain", "Jane Austen", "Leo Tolstoy"], 0],
  ["What is the largest ocean on Earth?", ["Atlantic", "Indian", "Arctic", "Pacific"], 3],
  ["How many players are there in a cricket team on the field?", ["9", "10", "11", "12"], 2],
  ["Which gas do plants take in from the air?", ["Oxygen", "Carbon dioxide", "Nitrogen", "Helium"], 1],
  ["In which film does Kevin get left home alone at Christmas?", ["Elf", "Home Alone", "Jingle All the Way", "The Grinch"], 1],
  ["What is the largest land animal?", ["Rhinoceros", "Hippopotamus", "African elephant", "Giraffe"], 2],
  ["Which famous ship sank in 1912?", ["Titanic", "Lusitania", "Bismarck", "Endeavour"], 0],
  ["What colour are mistletoe berries?", ["Red", "White", "Blue", "Black"], 1],
  ["How many sides does a hexagon have?", ["5", "6", "7", "8"], 1],
  ["Which country has the most people (2024 onwards)?", ["China", "USA", "India", "Indonesia"], 2],
  ["What is Santa called in France?", ["Père Noël", "Sinterklaas", "Babbo Natale", "Ded Moroz"], 0],
  ["Which is the longest river in the world (most common answer)?", ["Amazon", "Nile", "Yangtze", "Ganges"], 1],
  ["Who painted the Mona Lisa?", ["Michelangelo", "Van Gogh", "Leonardo da Vinci", "Raphael"], 2],
  ["What is frozen water called?", ["Steam", "Ice", "Dew", "Mist"], 1],
  ["How many days are there in a leap year?", ["364", "365", "366", "367"], 2],
  ["Which bird is a symbol of peace?", ["Crow", "Dove", "Eagle", "Owl"], 1],
  ["How many minutes are there in a day?", ["1,240", "1,440", "1,640", "1,840"], 1],
  ["In ‘The Nutcracker’, what does the nutcracker turn into?", ["A prince", "A mouse", "A soldier king", "A bird"], 0],
  ["Which element has the symbol ‘Fe’?", ["Fluorine", "Iron", "Lead", "Tin"], 1],
  ["What is the smallest continent?", ["Europe", "Antarctica", "Australia", "South America"], 2],
  ["How many continents are there?", ["5", "6", "7", "8"], 2],
  ["Which country is famous for the Christmas Yule Goat?", ["Sweden", "Brazil", "Japan", "Egypt"], 0],
  ["What do bees make?", ["Milk", "Honey", "Silk", "Wax only"], 1],
  ["Who was the first person to walk on the Moon?", ["Buzz Aldrin", "Yuri Gagarin", "Neil Armstrong", "Rakesh Sharma"], 2],
  ["Which instrument has 88 keys?", ["Guitar", "Piano", "Harmonium", "Violin"], 1],
  ["What is a baby kangaroo called?", ["Cub", "Kid", "Joey", "Calf"], 2],
  ["How many colours are usually listed in a rainbow?", ["5", "6", "7", "8"], 2],
  ["Which is the tallest mountain in the world?", ["K2", "Kilimanjaro", "Mount Everest", "Mont Blanc"], 2],
  ["What shape is a snowflake usually?", ["Four-sided", "Six-sided", "Eight-sided", "Round"], 1],
  ["Which is the hottest planet in our solar system?", ["Mercury", "Venus", "Mars", "Jupiter"], 1],
  ["What is the main ingredient in guacamole?", ["Tomato", "Avocado", "Pea", "Cucumber"], 1],
  ["Which country hosted the first modern Olympic Games in 1896?", ["France", "Greece", "USA", "Italy"], 1]
];

export const TRIVIA = [...TRIVIA_FIRST, ...TRIVIA_MORE];
