// Everything the dogs say, grouped by situation. `{name}` is the speaking dog,
// `{friend}` the other dog in a two-dog moment.

const LINES = {
  // ---- care actions
  asleep: ['Zzz… 💤', '*snore*', 'Zzz… mmm… bacon…', '*twitchy paws*', '*sleepy mumble*', 'Zzz… squirrel… zzz…'],
  stuffed: ["I'm stuffed!", "Couldn't eat another bite.", 'Maybe later…', 'My tummy is full!', '*pushes bowl away*'],
  feedStart: ['Food!!', 'Ooh, dinner!', 'Yum yum!', 'Is that for me?!', 'FOOD FOOD FOOD', 'Finally!', 'I smell kibble!', '*drools*'],
  feedEnd: ['Delicious!', '*burp*', 'Thank you!', 'Best meal ever!', '*licks bowl*', 'Any seconds?', 'Mmm, crunchy!', 'Compliments to the chef!'],
  tooTired: ['Too tired to play…', '*flops over*', 'Maybe after a nap…', 'My legs are noodles…', 'So… sleepy…'],
  tooTiredWalk: ['Too tired for a walk…', 'Carry me?', 'Can we walk tomorrow?', '*refuses to move*'],
  fetchStart: ['Ball?! BALL!', 'Throw it! Throw it!', 'I’m ready!', 'Is that… the ball?!', '*wiggles butt*', 'This time I’ll catch it!', 'Ball ball ball!', '*eyes locked on ball*'],
  fetchEnd: ['Again! Again!', 'Best game ever!', 'I got it!!', 'Did you see me?!', 'One more throw?', '*drops ball at your feet*', 'Throw it farther!', 'I’m the fastest!'],
  walkStart: ['Walkies!!', 'Did someone say walk?!', 'Adventure time!', 'Leash! Leash!', 'Outside! Outside!', 'Let’s goooo!'],
  walkEnd: ['That was great!', 'Smelled SO many things!', 'I saw a squirrel!', 'I met a new friend!', 'I found a stick!', 'Home sweet home!', 'Can we go again tomorrow?', 'I peed on everything!'],
  alreadyClean: ["I'm already clean!", 'I smell great, thanks.', 'No bath needed!', 'Don’t even think about it.'],
  bathStart: ['Not the bath!', 'Noooo!', 'Wait, what did I do?!', 'I was clean yesterday!', '*tries to hide*', 'Betrayal!'],
  bathEnd: ['Brrr… so fresh!', 'I smell like flowers 😒', 'Never again.', 'Time to roll in the dirt!', 'Okay, that was kinda nice.', '*shakes on you*', 'I feel so fluffy!'],
  petted: ['Hehe!', 'More scritches!', '♥', 'Good human!', 'Right behind the ears!', '*leg kicks*', 'Don’t stop!', '*happy sigh*', 'I love you!'],
  wakeGrumpy: ['Five more minutes…', '*grumble*', 'Why so early?', 'I was having a good dream…'],
  wakeHappy: ['Good morning!', 'I’m awake! What did I miss?', 'Rise and shine!', 'Breakfast time?', '*big stretch*'],
  notSleepy: ["I'm not sleepy!", 'But I want to play!', 'Sleep is boring!', 'Five more minutes of fun!'],
  yawn: ['*yawn*', 'Nap time…', 'So cozy…', 'Goodnight!', '*circles three times*'],

  // ---- backflip
  flipTired: ['Too tired… 😴', 'No flips left in me…', 'Maybe after a nap…'],
  flipStart: ['Watch this!', 'Hold my bone.', 'Here goes nothing!', 'Are you watching?', 'I’ve been practicing!', 'Stand back!'],
  flipLand: ['Ta-da!', 'Nailed it!', 'Did you see that?!', 'Perfect 10!', 'I’m a natural!', 'Treat please!'],
  flipFlop: ['Oops…', 'I meant to do that.', 'One more try!', 'Ow, my dignity.', 'The ground moved!', 'Nobody saw that, right?', 'That was a warm-up.'],

  shoutJump: ['Sky high!', 'To the clouds!', 'Boing!', 'Higher than the fence!', 'Moon jump!'],
  shoutBackflip: ['Backflip time!', 'Going backwards!', 'Flip incoming!'],
  shoutSpin: ['Tornado!', 'Spin cycle!', 'Whirlwind mode!', 'Round and round!'],
  shoutRoll: ['Do a barrel roll!', 'Barrel roll!', 'Rolling in the air!', 'Sideways, baby!'],
  shoutFront: ['Front flip!', 'Forward roll!', 'Nose first!', 'The other way this time!'],
  shoutHand: ['Handstand!', 'Look, no back paws!', 'World upside down!', 'Balance… balance…'],
  shoutDouble: ['DOUBLE backflip!', 'Twice the flip!', 'The legendary double!', 'Hold my treats!'],
  unlocked: ['I learned something new!', 'New move unlocked!', 'Ooh, I wanna try that!', 'I feel stronger!'],

  // ---- dog park
  parkArrive: ['The dog park!!', 'So many dogs!', 'New friends!', 'So many smells!', 'Best. Place. Ever.', 'Hello everybody!'],
  parkMeet: ['Hi! I’m new here!', 'Nice to meet you, {friend}!', 'Wanna be friends, {friend}?', '*polite sniff*', 'Hey {friend}, you smell great!'],
  parkMeetBack: ['Hi! I’m {name}!', 'Welcome to the park!', 'I’m {name}, wanna play?', '*tail wag*', 'Ooh, a new friend!'],
  ballRace: ['Race you to the ball, {friend}!', 'First one there wins!', 'Ball! Go go go!', 'Bet I’m faster, {friend}!'],
  parkBye: ['Bye {friend}!', 'See you next time, {friend}!', 'Gotta go home!', 'Same time tomorrow?', 'Bye bye, park friends!'],
  parkHome: ['I made new friends!', 'The park was SO fun!', 'I played with {friend}!', 'Can we go back tomorrow?', '{friend} is my new best friend!', 'I’m so tired… and happy!'],

  // ---- other pets, inside and out
  yardVisitor: ['Who’s that?', 'Hi {friend}!', '*sniffs {friend}*', 'Wanna play, {friend}?', '*tilts head at {friend}*', '*play bows at {friend}*', 'New friend!'],
  insideDog: ['Ooh, the couch!', '*sniffs the rug*', 'It’s so cozy in here!', '*wags at the window*', 'Can I sit on the couch?', '*sniffs the scratching post*'],
  insideCat: ['Hi {friend}!', '*sniffs {friend}*', 'Wanna be friends, {friend}?', '*play bows at {friend}*', '{friend} smells funny!', '*wags at {friend}*'],
  goInside: ['Inside time!', 'Ooh, the house!', 'Couch time?', 'Coming!'],
  goOutside: ['Yard time!', 'Outside!!', 'Fresh air!', 'Zoomies outside!'],

  // ---- playing together
  noFriends: ['I have nobody to play with…', 'I wish I had a buddy…', 'Playing alone isn’t fun…'],
  allAsleep: ['Everyone is asleep…', 'Psst… wake up!', 'Why is everyone napping?'],
  nobodyFree: ['Nobody can play right now…', 'Everyone’s busy…', 'Aww, maybe later.'],
  tagStartPack: ["Tag! I'm it!", 'Ready or not!', 'I’m gonna get you all!', 'Run, everybody!'],
  tagStartPair: ['Bet you can’t catch me!', 'Race you, {friend}!', 'Catch me, {friend}!', 'Chase me!'],
  tagRun: ['Wheee!', 'Can’t catch me!', 'Too slow!', 'Zoomies!', 'Nyoom!', 'Over here!', 'Hehehe!'],
  tagCatch: ['Tag!', 'Gotcha!', "You're it!", 'Caught you, {friend}!', 'Got you!', 'Your turn!'],
  playEnd: ['That was fun!', '*pant pant*', 'Again!', 'Best friends!', 'I need water…', 'Let’s do that forever!', 'I won! …I think.'],
  tugStart: ['Tug-of-war!', 'Grab the other end, {friend}!', 'Rope time!', 'Bet I’m stronger!'],
  tugGrowl: ['Grrr!', 'It’s mine!', 'Rrrrr…', 'Let go!', '*growly noises*', 'Never!'],
  tugLose: ['Hey!', 'No fair!', 'Rematch!', 'I let you win.', 'You got lucky!', 'Next time, {friend}!'],
  tugWin: ['I win!', 'Victory!', 'Mine mine mine!', 'Too strong!', 'Champion!', 'All mine now!'],

  // ---- idle life
  bark: ['Woof!', 'Arf!', 'Bark bark!', '*sniff sniff*', 'Bork!', 'Ruff!', '*head tilt*', 'What was that noise?', 'I love this yard!', '*rolls in grass*', 'Was that a bird?!'],
  greet: ['*sniff sniff*', 'Hi {friend}!', 'Wanna play?', 'You smell nice!', 'Hey {friend}!', 'What’s up?', 'Buddy!', '*play bow*'],
  greetBack: ['Hi!', '*sniff*', 'Woof woof!', 'Tag, you’re it!', 'Oh hi {friend}!', '*tail wag*', 'Missed you!', 'Hello friend!'],
  tail: ['My tail!!', 'Who’s following me?!', 'I’ll get you this time!', 'Come back here, tail!', 'Round and round!'],
  hello: ["Hi! I'm {name}! 🐾", 'Hello! I’m {name}!', '{name}, reporting for cuddles!', 'Is this my new home?!'],

  // ---- needs
  needFood: ["I'm hungry…", 'Is it dinner time?', '*stomach growls*', 'I could eat a whole bowl…', '*stares at food bin*', 'Snack?'],
  needFun: ['Play with me!', "I'm bored…", 'Throw something!', 'Anybody wanna play?', '*sighs dramatically*', 'So… bored…'],
  needHygiene: ['I smell funny…', 'Itchy…', '*scratch scratch*', 'Is that smell me?', 'I rolled in something…'],
  needEnergy: ['*yawn*', 'So sleepy…', 'Need… nap…', '*eyes drooping*'],
  needHealth: ["I don't feel good…", '*whimper*', 'My tummy hurts…', '*sad eyes*'],
} satisfies Record<string, string[]>;

export type LineKey = keyof typeof LINES;

// A shuffled bag per situation: every line comes up once before any repeats,
// and a new bag never starts with the line that just ended the old one.
const bags = new Map<string, string[]>();
const last = new Map<string, string>();

function draw(key: string, list: readonly string[]): string {
  let bag = bags.get(key);
  if (!bag || bag.length === 0) {
    bag = [...list];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag.length > 1 && bag[bag.length - 1] === last.get(key)) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    bags.set(key, bag);
  }
  const text = bag.pop()!;
  last.set(key, text);
  return text;
}

/** A line for this situation, filling in {name} and {friend}. */
export function line(key: LineKey, vars: { name?: string; friend?: string } = {}): string {
  return pickLine(key, LINES[key], vars);
}

/** Same no-repeat picking for any list of lines (used by the other species). */
export function pickLine(key: string, list: readonly string[], vars: { name?: string; friend?: string } = {}): string {
  return draw(key, list)
    .replace(/\{name\}/g, vars.name ?? '')
    .replace(/\{friend\}/g, vars.friend ?? 'buddy');
}
