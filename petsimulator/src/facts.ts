// Fun facts about real animals, shown at the top of the page for whichever tab is open.
import { $ } from './util';

const DOG_FACTS = [
  'A dog’s sense of smell is somewhere between 10,000 and 100,000 times sharper than a human’s.',
  'Every dog’s nose print is unique, a bit like a human fingerprint.',
  'Dogs sweat mainly through the pads of their paws.',
  'Dogs can hear much higher-pitched sounds than people can.',
  'Puppies are born with their eyes and ears closed.',
  'Dogs have a third eyelid that helps keep their eyes clean and moist.',
  'A wagging tail doesn’t always mean a happy dog: the speed and direction of the wag matter too.',
  'Dogs often curl up to sleep to stay warm and protect their belly.',
  'Greyhounds can sprint at around 70 km/h (about 45 mph).',
  'Dalmatian puppies are born pure white; their spots appear as they grow.',
  'Dogs have about 1,700 taste buds; humans have around 9,000.',
  'Whiskers help dogs sense what’s around them, even in the dark.',
  'Dogs can learn the meaning of many words and hand signals.',
  'Basenjis don’t really bark; they make a yodel-like sound instead.',
  'Dogs drink by curling their tongue backward to scoop up water.',
  'Dogs see colour, mostly in shades of blue and yellow.',
  'A dog’s normal body temperature is a little higher than a human’s, around 38–39 °C.',
  'Dogs dream while they sleep, which is why their paws sometimes twitch.',
  'Puppies have 28 baby teeth; adult dogs have 42.',
  'Dogs have lived alongside humans for well over 15,000 years.',
  'Newfoundlands have webbed feet, which makes them strong swimmers.',
  'Dogs can read human emotions from our faces and tone of voice.',
  'Playing with other dogs teaches puppies how gently to bite.',
];

const CAT_FACTS = [
  'Cats spend roughly two-thirds of their day sleeping.',
  'A cat’s purr vibrates at around 25–150 Hz.',
  'Cats can rotate their ears about 180 degrees.',
  'Most cats can’t taste sweetness.',
  'A group of cats is called a clowder.',
  'Cats have a reflective layer in their eyes that helps them see in dim light.',
  'Adult cats mostly meow to talk to people, not to other cats.',
  'A cat’s whiskers are roughly as wide as its body and help it judge tight spaces.',
  'Cats walk by moving both legs on one side, then both on the other, like camels and giraffes.',
  'Slow blinking at a cat is a friendly signal; many cats blink back.',
  'Kittens are born with blue eyes; their adult colour develops over the first weeks.',
  'Cats knead with their paws, a habit left over from kittenhood.',
];

const PARROT_FACTS = [
  'Parrots are zygodactyl: two toes point forward and two point backward.',
  'Some large parrots, like macaws, can live for 50 years or more.',
  'African grey parrots are famous for learning and using many words.',
  'Parrots use their beak like a third foot when climbing.',
  'Many parrots enjoy misting or bathing to keep their feathers in good shape.',
  'Parrots are very social and usually live in flocks in the wild.',
  'A cockatiel’s crest moves up and down to show its mood.',
  'Budgies (budgerigars) originally come from Australia.',
  'Parrots can see ultraviolet light, which makes their feathers look even more colourful to each other.',
  'Some parrots learn to mimic household sounds like phones and microwaves.',
  'Kakapos, from New Zealand, are flightless parrots that are active at night.',
];

const GERBIL_FACTS = [
  'Gerbils come originally from deserts and dry grasslands, such as in Mongolia.',
  'Gerbils drum their back feet when excited or to warn others.',
  'Gerbils are social and usually do best living in pairs or small groups.',
  'Gerbils love to dig and build tunnels in deep bedding.',
  'A gerbil’s tail is about as long as its body.',
  'Gerbils produce very little urine, an adaptation to dry habitats.',
  'Gerbils can stand on their hind legs to look around for danger.',
  'Gerbils usually live around 2–4 years.',
  'Gerbils groom each other to strengthen their bonds.',
  'Gerbils’ teeth never stop growing, so they need things to gnaw.',
];

export type FactTopic = 'dog' | 'cat' | 'parrot' | 'gerbil';
const TOPICS: Record<FactTopic, string[]> = { dog: DOG_FACTS, cat: CAT_FACTS, parrot: PARROT_FACTS, gerbil: GERBIL_FACTS };
let topic: FactTopic = 'dog';
let showNext: (() => void) | null = null;

/** Switch the facts to another animal (shows one straight away). */
export function setFactTopic(t: FactTopic): void {
  if (t === topic) return;
  topic = t;
  showNext?.();
}

const SHOW_MS = 14_000;
const FADE_MS = 600;

/** Rotate fun facts in the banner, in a shuffled order without back-to-back repeats. */
export function startFacts(): void {
  const el = $('#fun-fact');
  const text = el.querySelector<HTMLElement>('.fact-text')!;
  const orders = new Map<FactTopic, string[]>();
  let timer = 0;

  const next = () => {
    let order = orders.get(topic) ?? [];
    if (!order.length) {
      order = [...TOPICS[topic]].sort(() => Math.random() - 0.5);
      orders.set(topic, order);
      if (order[order.length - 1] === text.textContent) order.unshift(order.pop()!);
    }
    el.classList.remove('show');
    setTimeout(() => {
      text.textContent = order.pop()!;
      el.classList.add('show');
    }, FADE_MS);
  };

  showNext = () => {
    clearInterval(timer);
    next();
    timer = window.setInterval(next, SHOW_MS);
  };
  showNext();
}
