// Word lists for Sketch & Guess (8 Dec 2026). Themes follow the classic drawing-game categories (people, places and
// animals; objects; actions; difficult) plus a few family favourites. Two levels: Beginner is simple things anyone can
// draw in a few lines; Advanced is phrases and ideas that need cleverer drawings. Written for families anywhere in the
// world: no brands, characters, famous people or things only one country knows.
// "a|b" means both answers count when someone types a guess (the first is the one shown).

const L = s => s.split(",").map(x => x.trim()).filter(Boolean);

export const THEMES = [
  { key: "animals", name: "Animals", emoji: "🐘",
    beginner: L("cat,dog,fish,bird,cow,pig,duck,horse,sheep,rabbit|bunny,snake,frog,lion,elephant,giraffe,monkey,bear,owl,spider,bee,butterfly,turtle|tortoise,mouse,chicken|hen,snail,whale,crab,penguin,zebra,camel,octopus"),
    advanced: L("kangaroo,peacock,porcupine,flamingo,chameleon,jellyfish,seahorse,hedgehog,woodpecker,polar bear,hammerhead shark,koala,platypus,dragonfly,caterpillar,squirrel,rhinoceros|rhino,bat hanging upside down,dolphin jumping,parrot talking,ant colony,starfish,crocodile|alligator,llama,armadillo,sloth,eagle catching a fish,beehive,spider web,lobster") },
  { key: "objects", name: "Objects", emoji: "🔑",
    beginner: L("ball,cup|mug,chair,table,key,book,hat,shoe,sock,clock,phone,lamp,bed,door,spoon,fork,umbrella,glasses|spectacles,pencil,scissors,candle,bottle,box,bag,comb,toothbrush,kite,balloon,drum,guitar,teapot,ladder"),
    advanced: L("alarm clock,magnifying glass,hourglass|sand timer,headphones,wheelbarrow,typewriter,telescope,stethoscope,hammock,chandelier,vacuum cleaner,sewing machine,rolling pin,piggy bank,remote control,treasure chest,padlock,compass,microscope,hot water bottle,lawn mower,record player,paper clip,safety pin,birdcage,binoculars,fire extinguisher,suitcase,windmill,parachute") },
  { key: "actions", name: "Actions", emoji: "🏃",
    beginner: L("run|running,jump|jumping,swim|swimming,sleep|sleeping,eat|eating,dance|dancing,sing|singing,read|reading,cry|crying,laugh|laughing,walk|walking,climb|climbing,clap|clapping,wave|waving,cook|cooking,fly|flying,fish|fishing,kick|kicking,throw|throwing,paint|painting,sneeze|sneezing,yawn|yawning,hug|hugging,skip|skipping,write|writing,brush teeth|brushing teeth,sit|sitting,draw|drawing,ride a bike|cycling,blow bubbles"),
    advanced: L("juggling,sleepwalking,tightrope walking,moonwalking,brainstorming,daydreaming,eavesdropping,photobombing,window shopping,sunbathing,hiccuping|hiccups,snoring,tiptoeing,stargazing,gift wrapping|wrapping a present,ice skating,bungee jumping,rock climbing,meditating,knitting,sweeping,ironing,hide and seek,tug of war,blowing out candles,building a snowman,walking the dog,making a wish,changing a tyre|changing a tire,taking a selfie") },
  { key: "food", name: "Food", emoji: "🍕",
    beginner: L("apple,banana,cake,pizza,egg,bread,ice cream,carrot,cheese,grapes,orange,watermelon,strawberry,cookie|biscuit,sandwich,soup,milk,lemon,cherry,corn,pear,pineapple,tomato,mushroom,noodles,rice,honey,popcorn,cupcake,lollipop"),
    advanced: L("birthday cake,spaghetti,fried egg,pancakes,hot chocolate,fruit salad,gingerbread house,boiled egg,popsicle|ice lolly,sushi,burrito,pretzel,doughnut|donut,toast with jam,candy cane,corn on the cob,picnic basket,chocolate fountain,milkshake,bubble gum,cotton candy|candy floss,kebab,dumplings,taco,omelette,salad,pie,pizza delivery,lunch box,breakfast in bed") },
  { key: "places", name: "Places & scenery", emoji: "🏝️",
    beginner: L("house,beach,island,mountain,castle,school,park,farm,forest,river,bridge,road,tent,igloo,volcano,desert,lake,garden,city,shop,zoo,hospital,church,tower,cave,waterfall,boat,playground,sea|ocean,rainbow"),
    advanced: L("lighthouse,haunted house,treehouse,ski slope,train station,airport,space station,shipwreck,desert island,city skyline,amusement park|funfair,swimming pool,construction site,traffic jam,museum,library,cinema|movie theatre,campfire,harbour|harbor,rice field,snowy village,underwater cave,pyramid,windmill farm,hot air balloon festival,night market,mountain cabin,oasis,canyon,coral reef") },
  { key: "people", name: "People & jobs", emoji: "👩‍🚀",
    beginner: L("baby,king,queen,doctor,teacher,chef|cook,farmer,pirate,clown,police officer|policeman|policewoman,firefighter|fireman,astronaut,nurse,painter|artist,singer,dancer,robot,ghost,angel,witch,wizard,fairy,giant,mermaid,snowman,cowboy,ninja,soldier,grandma|granny,grandpa"),
    advanced: L("lifeguard,detective,magician,scientist,dentist,photographer,referee,conductor,mail carrier|postman|postwoman,lumberjack,beekeeper,deep sea diver|diver,tour guide,librarian,barber|hairdresser,surgeon,pilot,juggler,ventriloquist,knight in armour,superhero,mad scientist,stuntman|stunt double,news reader,personal trainer,fortune teller,tightrope walker,zookeeper,archaeologist,sculptor") },
  { key: "sports", name: "Sports & hobbies", emoji: "⚽",
    beginner: L("football|soccer,tennis,golf,boxing,skiing,swimming,running,cricket,basketball,bowling,cycling,fishing,camping,chess,yoga,karate,surfing,skating,baseball,volleyball,badminton,dancing,gardening,painting,singing,reading,cooking,photography,knitting,hiking"),
    advanced: L("scuba diving,skydiving,rock climbing,snowboarding,table tennis|ping pong,archery,fencing,weightlifting,water polo,horse riding,windsurfing,gymnastics,figure skating,marathon,high jump,pole vault,hockey,rowing,sailing,karaoke,bird watching,stamp collecting,origami,pottery,juggling,jigsaw puzzle,model trains,crossword,magic tricks,video games") },
  { key: "christmas", name: "Christmas & winter", emoji: "🎄",
    beginner: L("Christmas tree,present|gift,star,snowman,snowflake,candy cane,bell,stocking,reindeer,sleigh,elf,candle,wreath,angel,mittens|gloves,scarf,snow,ice,penguin,gingerbread man,cookies,fireplace,chimney,ornament|bauble,cracker,hot chocolate,boots,igloo,hat,sledge|sled"),
    advanced: L("Santa stuck in the chimney,snowball fight,mistletoe,northern lights|aurora,ice skating rink,frozen lake,carol singers|carolers,advent calendar,nativity scene,Christmas lights,wrapping paper,secret Santa,New Year fireworks,snow globe,elf workshop,reindeer flying,milk and cookies for Santa,ugly Christmas sweater|ugly jumper,winter wonderland,avalanche,yeti,polar express|night train,frostbite,hibernating bear,gift under the tree,Christmas dinner,party hat,countdown,toy factory,chestnuts roasting") },
  { key: "nature", name: "Nature & weather", emoji: "🌦️",
    beginner: L("sun,moon,star,cloud,rain,snow,tree,flower,leaf,grass,rainbow,lightning,wind,fire,rock|stone,mountain,sea,wave,island,shell,mushroom,cactus,rose,sunflower,apple tree,puddle,ice,stick,egg,nest"),
    advanced: L("thunderstorm,tornado,earthquake,solar eclipse,shooting star,sunrise,sunset,full moon,autumn leaves|fall leaves,spider web with dew,fog|mist,tide,iceberg,glacier,hailstorm,heatwave,drought,flood,erupting volcano,rainforest,seasons,photosynthesis,food chain,fossil,meteor,galaxy,constellation,compost,seed growing,climate change") },
  { key: "transport", name: "Transport", emoji: "🚂",
    beginner: L("car,bus,train,plane|aeroplane|airplane,boat,ship,bike|bicycle,truck|lorry,tractor,rocket,helicopter,taxi,scooter,motorbike|motorcycle,van,ambulance,fire truck|fire engine,police car,submarine,canoe,sailboat,hot air balloon,skateboard,horse and cart,tram,kayak,jeep,digger|excavator,go kart,wheelchair"),
    advanced: L("double decker bus,steam train,cable car,space shuttle,roller coaster,traffic light,petrol station|gas station,parking lot|car park,flat tyre|flat tire,speed bump,seat belt,zebra crossing|crosswalk,airport runway,tow truck,cargo ship,paper plane,drone,monorail,gondola,escalator,lift|elevator,auto rickshaw|tuk tuk,unicycle,tandem bicycle,bullet train,jet ski,parachute,limousine,camper van,dog sled") }
];

export const LEVELS = [
  { key: "beginner", name: "Beginner", how: "Simple things anyone can draw in a few lines. Good for young children." },
  { key: "advanced", name: "Advanced", how: "Phrases and ideas that need clever drawings, like a traffic jam or a solar eclipse." }
];

export const themeOf = k => THEMES.find(t => t.key === k);

// All the words for a game's themes and level, as { word, answers, theme }.
export function wordPool(themes, level) {
  const keys = themes && themes.length ? themes : THEMES.map(t => t.key);
  const out = [];
  for (const k of keys) {
    const t = themeOf(k); if (!t) continue;
    for (const w of t[level === "advanced" ? "advanced" : "beginner"]) {
      const answers = w.split("|").map(x => x.trim()).filter(Boolean);
      out.push({ word: answers[0], answers, theme: t.key });
    }
  }
  return out;
}

// Does a typed guess match? Letters only, any case; "a", "an", "the" and a plural "s" don't matter.
const norm = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ")
  .replace(/\b(a|an|the)\b/g, " ").replace(/\s+/g, " ").trim();
const stem = s => s.split(" ").map(w => (w.length > 3 && w.endsWith("es") && !w.endsWith("ses") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w)).join(" ");
export function matches(guess, answers) {
  const g = stem(norm(guess)).replace(/ /g, "");
  if (!g) return false;
  return (answers || []).some(a => stem(norm(a)).replace(/ /g, "") === g);
}
