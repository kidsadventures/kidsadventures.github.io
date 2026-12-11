// Cats, parrots and gerbils: how they look, how fast their needs change, what you can do with them,
// and what they say. Dogs live in the original game code.

export type SpeciesKey = 'cat' | 'parrot' | 'gerbil';

export interface Variant {
  label: string;
  colors: Record<string, string>;
  /** Cats: coat pattern. Parrots: has a crest. */
  pattern?: 'tabby' | 'solid' | 'points' | 'tuxedo';
  crest?: boolean;
  /** Parrots: how easily it learns words (0–1). */
  smart?: number;
}

export interface ActionDef {
  key: string;
  icon: string;
  label: string;
}

export interface Rates {
  food: number;
  fun: number;
  hygiene: number;
  energyAwake: number;
  energyAsleep: number;
}

export interface Species {
  key: SpeciesKey;
  label: string;
  plural: string;
  emoji: string;
  blurb: string;
  variants: Variant[];
  rates: Rates;
  /** Where feet touch down, the walkable range, drawing scale, walking speed. */
  ground: number;
  minX: number;
  maxX: number;
  size: number;
  speed: number;
  /** Head center and mouth, in the drawing's local coordinates (facing right, feet at 0). */
  head: [number, number];
  mouthX: number;
  actions: ActionDef[];
  names: string[];
  lines: Record<string, string[]>;
}

const COMMON_NEEDS = {
  needFood: ['I’m hungry…', 'Snack time?', '*stares at food*'],
  needFun: ['I’m bored…', 'Play with me!', '*sigh*'],
  needHygiene: ['I feel grubby…', '*itch itch*'],
  needEnergy: ['*yawn*', 'So sleepy…'],
  needHealth: ['I don’t feel good…', '*sad noises*'],
};

export const SPECIES: Record<SpeciesKey, Species> = {
  cat: {
    key: 'cat', label: 'Cat', plural: 'Cats', emoji: '🐱',
    blurb: 'Independent, curious and fond of knocking things over',
    variants: [
      { label: 'Orange tabby', pattern: 'tabby', colors: { fur: '#f0a04b', dark: '#c96d1f', belly: '#fbe1bf', eye: '#7cc36a' } },
      { label: 'Grey tabby', pattern: 'tabby', colors: { fur: '#a6a6ad', dark: '#6b6b74', belly: '#e4e4e8', eye: '#e8c547' } },
      { label: 'Black', pattern: 'solid', colors: { fur: '#2e2d33', dark: '#1d1c21', belly: '#3b3a41', eye: '#f2c94c' } },
      { label: 'Tuxedo', pattern: 'tuxedo', colors: { fur: '#2e2d33', dark: '#1d1c21', belly: '#f7f5f0', eye: '#8fd16a' } },
      { label: 'Siamese', pattern: 'points', colors: { fur: '#f1e4cc', dark: '#5b4337', belly: '#fbf3e4', eye: '#5ab4f0' } },
      { label: 'White', pattern: 'solid', colors: { fur: '#f7f5f0', dark: '#dcd6cc', belly: '#ffffff', eye: '#5ab4f0' } },
    ],
    rates: { food: 16, fun: 12, hygiene: 4, energyAwake: 9, energyAsleep: 50 },
    ground: 345, minX: 120, maxX: 680, size: 1.15, speed: 95,
    head: [30, -46], mouthX: 44,
    actions: [
      { key: 'feed', icon: '🐟', label: 'Feed' },
      { key: 'play', icon: '🪶', label: 'Feather' },
      { key: 'groom', icon: '🪮', label: 'Brush' },
      { key: 'scratch', icon: '🪵', label: 'Scratch post' },
      { key: 'pet', icon: '✋', label: 'Pet' },
      { key: 'sleep', icon: '💤', label: 'Nap' },
    ],
    names: ['Whiskers', 'Mittens', 'Pumpkin', 'Mochi', 'Salem', 'Ginger', 'Nala', 'Oreo', 'Pickle', 'Cleo', 'Tiger', 'Smokey', 'Biscuit', 'Clementine'],
    lines: {
      ...COMMON_NEEDS,
      needFood: ['Meow! Food!', '*meows at empty bowl*', 'MEOOOW.', 'The bowl is empty. Again.'],
      needFun: ['*knocks something over*', 'Entertain me, human.', '*bored tail flicks*', 'Mrrp?'],
      needHygiene: ['My fur is a mess…', '*grumpy lick*'],
      hello: ['Mrrrow? Hi, I’m {name}.', 'I suppose I live here now.', 'Meow! I’m {name}!', '*sniffs everything*'],
      feedStart: ['MEOW MEOW MEOW', 'Finally!', 'Is that fish?!', '*weaves between legs*', 'Mrrrp!'],
      feedEnd: ['*licks lips*', 'Acceptable.', 'Purrrr…', 'More, please.', 'Five stars.'],
      stuffed: ['I’m full.', '*sniffs and walks away*', 'Not hungry.'],
      playStart: ['*butt wiggle*', 'The feather!!', '*pupils go huge*', 'I will destroy it.'],
      pounceHit: ['Got it!', 'Mine!', '*proud chirp*', 'Too easy.'],
      pounceMiss: ['It moved!', 'I meant to miss.', '*pretends nothing happened*', 'Again!'],
      playEnd: ['That was fun.', '*flops on side*', 'I am the greatest hunter.', 'Purrr…'],
      groomStart: ['Ooh, the brush…', '*leans in*', 'Okay, but gently.'],
      groomEnd: ['So shiny!', '*purrs loudly*', 'I look fabulous.', 'Fine, that was nice.'],
      groomAlready: ['I already groomed myself.', 'My fur is perfect, thanks.'],
      scratch: ['*scratch scratch scratch*', 'Sharpening my claws!', 'Much better than the couch.', '*big stretch*'],
      petted: ['Purrrr…', '*head bump*', 'More chin scratches.', '*slow blink*', 'Mrrrp ♥'],
      swat: ['Hiss! Enough!', '*swats your hand*', 'Not now.', '*ears go flat*'],
      sleep: ['*curls into a loaf*', 'Nap time.', '*big yawn*', 'Don’t wake me.'],
      notSleepy: ['I’m not tired.', 'I have things to knock over.', 'Later.'],
      wake: ['*stretches*', 'Mrrp. Morning.', 'What did I miss?', '*yawns*'],
      tooTired: ['Too sleepy…', '*ignores you*', 'Maybe after a nap.'],
      idle: ['Meow.', 'Mrrp?', '*tail flick*', '*slow blink*', '*stares at nothing*', 'Purr…', '*chirps at a bug*'],
      window: ['*chatters at a bird*', 'Birds… so many birds…', '*tail twitches*', 'I could catch that.'],
      mischief: ['Oops.', '*stares at you*', 'It was like that when I got here.', 'Gravity works!'],
      social: ['*head bump*', 'Mrrp!', '*grooms {friend}*', 'Hi {friend}.', '*touches noses*'],
      goOut: ['Outside? Fine.', '*trots to the door*', 'Adventure time.', 'I shall inspect the yard.'],
      comeIn: ['Home sweet home.', '*shakes paws*', 'The couch missed me.', 'Mrrp. Back.'],
      yard: ['*sniffs a flower*', 'So much grass…', '*watches a butterfly*', '*rolls in the sun*', 'The great outdoors.'],
      yardDog: ['*hisses at {friend}*', '*puffs up at {friend}*', 'Keep your distance, {friend}.', '*ignores {friend}*', '*cautious sniff at {friend}*', '*head bumps {friend}*'],
      dogGuest: ['Why is {friend} in MY house?', '*hisses at {friend}*', '*sniffs {friend} suspiciously*', '*watches {friend} from a distance*', 'Fine, {friend} can stay.'],
    },
  },

  parrot: {
    key: 'parrot', label: 'Parrot', plural: 'Parrots', emoji: '🦜',
    blurb: 'Chatty, clever and always learning new words',
    variants: [
      { label: 'Green Amazon', smart: 0.5, colors: { body: '#4caf50', wing: '#2e8b3e', head: '#7ccf5a', cheek: '#ffd54a', tail: '#2e8b3e', beak: '#3b3b3b', ring: '#ffffff' } },
      { label: 'Scarlet macaw', smart: 0.45, colors: { body: '#e0302f', wing: '#2f6fd6', head: '#ea3b36', cheek: '#ffffff', tail: '#c9252a', beak: '#f2efe6', ring: '#ffffff' } },
      { label: 'Blue-and-gold macaw', smart: 0.45, colors: { body: '#ffc730', wing: '#2b7bd6', head: '#3c8de6', cheek: '#ffffff', tail: '#2b7bd6', beak: '#2b2b2b', ring: '#ffffff' } },
      { label: 'African grey', smart: 0.7, colors: { body: '#9aa0a6', wing: '#7a8086', head: '#b3b8bd', cheek: '#e6e8ea', tail: '#d6312f', beak: '#2b2b2b', ring: '#ffffff' } },
      { label: 'Cockatiel', smart: 0.35, crest: true, colors: { body: '#a7a8ad', wing: '#8b8c92', head: '#f6dc59', cheek: '#f28c3b', tail: '#8b8c92', beak: '#9a9a9a', ring: '#f6dc59' } },
      { label: 'Budgie', smart: 0.35, colors: { body: '#7fd05a', wing: '#4a9a35', head: '#f6e35a', cheek: '#3f6ad8', tail: '#2d5aa8', beak: '#e9c77a', ring: '#f6e35a' } },
    ],
    rates: { food: 18, fun: 18, hygiene: 7, energyAwake: 10, energyAsleep: 45 },
    ground: 250, minX: 170, maxX: 640, size: 1.35, speed: 60,
    head: [4, -58], mouthX: 18,
    actions: [
      { key: 'feed', icon: '🌻', label: 'Feed' },
      { key: 'teach', icon: '🗣️', label: 'Teach word' },
      { key: 'fly', icon: '🪽', label: 'Fly' },
      { key: 'mist', icon: '💦', label: 'Mist bath' },
      { key: 'pet', icon: '✋', label: 'Scritch' },
      { key: 'sleep', icon: '🌙', label: 'Bedtime' },
    ],
    names: ['Kiwi', 'Mango', 'Polly', 'Sunny', 'Captain', 'Skye', 'Peaches', 'Echo', 'Coco', 'Pistachio', 'Tango', 'Jasper', 'Pepper', 'Ziggy'],
    lines: {
      ...COMMON_NEEDS,
      needFood: ['Want a cracker!', 'Seeds? SEEDS?', '*rattles food cup*', 'Hungry bird!'],
      needFun: ['*SQUAWK*', 'Play! Play!', 'Bored bird…', '*bangs bell*'],
      needHygiene: ['*ruffles messy feathers*', 'Bath? Bath?'],
      hello: ['Hello! Hello!', '*whistles*', 'Pretty bird! I’m {name}!', 'SQUAWK! Hi!'],
      feedStart: ['Yum yum!', 'Seeds!!', '*happy chirp*', 'Treat? Treat!'],
      feedEnd: ['*crunch crunch*', 'Delicious!', '*throws a seed on the floor*', 'Thank you!'],
      stuffed: ['Full bird!', '*flings food away*', 'No thank you!'],
      teachStart: ['*tilts head*', '*listens closely*', 'Hmm?', '*bobs head*'],
      teachFail: ['Prr… bwrd?', 'Hewwo?', '*garbled squawk*', 'Wha… whatever?', 'Mmmph… cracker?'],
      teachAll: ['I know ALL the words!', 'Smart bird! Smart bird!'],
      flyStart: ['Wheee!', '*flap flap*', 'Up up and away!', 'SQUAWK!'],
      flyEnd: ['*shakes feathers*', 'What a flight!', 'Again! Again!', '*proud head bob*'],
      mistStart: ['*fluffs up*', 'Rain! Rain!', '*spreads wings*'],
      mistEnd: ['*shakes off water*', 'Squeaky clean!', 'Pretty bird!', '*preens happily*'],
      mistAlready: ['Already clean!', '*shakes head*'],
      petted: ['*leans into scritches*', '*soft chirp*', 'Good human!', '*fluffs up happily*', 'Love you!'],
      sleep: ['Night night!', '*tucks head under wing*', 'Goodnight!', '*sleepy chirp*'],
      notSleepy: ['Not sleepy! Not sleepy!', '*SQUAWK*', 'Play first!'],
      wake: ['Good morning!', '*morning whistle*', 'SQUAWK! I’m up!', 'Hello! Hello!'],
      tooTired: ['Tired bird…', '*sleepy blink*'],
      idle: ['*whistles*', 'SQUAWK!', '*bobs head*', '*preens*', '*rings the bell*', 'Hello?', '*clicks beak*'],
      social: ['Hello {friend}!', '*chirps at {friend}*', 'Pretty bird!', '*whistles a duet*', 'Squawk squawk!'],
      goOut: ['Outside! Outside!', 'Fresh air!', '*excited flapping*', 'Bye bye!'],
      comeIn: ['Home! Home!', 'Hello! I’m back!', '*happy whistle*'],
      yard: ['Fresh air!', '*whistles at the wild birds*', 'Look! Clouds!', 'Outside! Outside!', '*nibbles a leaf*'],
      yardDog: ['Woof woof, {friend}!', 'Hello {friend}!', '*squawks at {friend}*', 'Who’s a good dog?', 'Sit, {friend}! Sit!'],
    },
  },

  gerbil: {
    key: 'gerbil', label: 'Gerbil', plural: 'Gerbils', emoji: '🐹',
    blurb: 'Tiny, speedy and obsessed with digging',
    variants: [
      { label: 'Golden agouti', colors: { fur: '#c9955a', belly: '#f5e6cc', eye: '#1d1d1d', ear: '#e9b8a6', tuft: '#6b4a2b' } },
      { label: 'Black', colors: { fur: '#3a3638', belly: '#4a4547', eye: '#0f0f0f', ear: '#7a6a6a', tuft: '#1f1c1d' } },
      { label: 'White', colors: { fur: '#faf7f2', belly: '#ffffff', eye: '#d84a5f', ear: '#f5c9cf', tuft: '#e8e3da' } },
      { label: 'Grey agouti', colors: { fur: '#8d8a86', belly: '#e9e7e3', eye: '#1d1d1d', ear: '#d9b2aa', tuft: '#55524f' } },
      { label: 'Cinnamon', colors: { fur: '#d9894a', belly: '#fbead6', eye: '#b0333f', ear: '#efb9a8', tuft: '#a8602e' } },
    ],
    rates: { food: 22, fun: 14, hygiene: 10, energyAwake: 12, energyAsleep: 50 },
    ground: 336, minX: 90, maxX: 700, size: 2, speed: 150,
    head: [15, -15], mouthX: 24,
    actions: [
      { key: 'feed', icon: '🥕', label: 'Feed' },
      { key: 'wheel', icon: '🎡', label: 'Wheel' },
      { key: 'tunnel', icon: '🕳️', label: 'Tunnel' },
      { key: 'clean', icon: '🧽', label: 'Clean tank' },
      { key: 'pet', icon: '✋', label: 'Pet' },
      { key: 'sleep', icon: '🏠', label: 'Bedtime' },
    ],
    names: ['Nibbles', 'Peanut', 'Hazel', 'Pip', 'Squeak', 'Button', 'Cocoa', 'Sesame', 'Toffee', 'Acorn', 'Dot', 'Crumb', 'Bean', 'Nutmeg'],
    lines: {
      ...COMMON_NEEDS,
      needFood: ['*squeak* Food?', '*sniffs empty dish*', 'Seeds please!'],
      needFun: ['*restless scurrying*', 'Wheel time?', '*squeak squeak*'],
      needHygiene: ['This bedding is gross!', '*sneezes*'],
      hello: ['*squeak!* I’m {name}!', '*twitches nose*', 'Hi hi hi!', '*thumps feet happily*'],
      feedStart: ['*squeak!*', 'Food food food!', '*zooms to the dish*', 'Carrot?!'],
      feedEnd: ['*stuffs cheeks*', '*nom nom nom*', 'Delicious!', '*hides a seed for later*'],
      stuffed: ['*cheeks are full*', 'No room!', '*squeak* Later!'],
      wheelStart: ['Wheel!!', 'Gotta go fast!', '*squeak!*', 'Zoom zoom!'],
      wheelEnd: ['*pant pant*', 'New record!', 'Again!', '*dizzy squeak*'],
      tunnelStart: ['Into the tunnel!', '*squeak!*', 'Tube time!', 'Wheee!'],
      tunnelEnd: ['Again again!', '*pops out*', 'Peekaboo!', 'Best tunnel ever!'],
      cleanStart: ['Ooh, fresh bedding?', '*watches suspiciously*'],
      cleanEnd: ['So fresh!', '*starts digging immediately*', 'New bedding!!', '*happy squeaks*'],
      cleanAlready: ['It’s already clean!', '*keeps digging*'],
      petted: ['*squeak*', '*tiny nose boops*', '*sits very still*', '*grooms face*', '♥'],
      sleep: ['*curls up in nest*', 'Nap time…', '*sleepy squeak*', 'Goodnight!'],
      notSleepy: ['Not tired!', '*keeps scurrying*', 'Too much energy!'],
      wake: ['*stretches tiny paws*', '*squeak!* Morning!', '*pops out of house*'],
      tooTired: ['Too sleepy…', '*yawns tiny yawn*'],
      idle: ['*squeak*', '*digs furiously*', '*nose twitch*', '*thump thump*', '*grooms whiskers*', '*stands up and looks around*'],
      social: ['*grooms {friend}*', '*squeak squeak*', '*cuddles {friend}*', '*touches noses*'],
      goOut: ['*squeak!* Ball time?', 'Wheee!', '*twitches whiskers excitedly*'],
      comeIn: ['*digs straight into bedding*', 'Home!', '*happy thump*'],
      yard: ['*rolls around*', 'Wheee!', '*bump*', 'It’s so big out here!', 'Roll roll roll!'],
      yardDog: ['*rolls away from {friend}*', '*squeak!* Big dog!', 'Hi {friend}!', '*bonks into {friend}*'],
    },
  },
};

export const SPECIES_KEYS = Object.keys(SPECIES) as SpeciesKey[];

/** Words a parrot can learn. {name} is the parrot itself. */
export const PARROT_WORDS = [
  'Hello!', 'Pretty bird!', 'Want a cracker?', 'Good morning!', 'I love you!', 'Peekaboo!',
  'Who’s a good bird?', 'Woof woof!', 'Meow!', 'I’m {name}!', 'Thank you!', 'Uh oh!',
  'What’s up?', 'Bye bye!', '*phone ringing sound*', '*microwave beep*', 'Night night!', 'Yummy!',
];
