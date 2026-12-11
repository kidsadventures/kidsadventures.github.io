import './style.css';
import { BREEDS, COATS, type BreedKey, type CoatKey, randomBreed, randomName, traitsOf } from './breeds';
import {
  type Pet, type Stage, type StatKey,
  MAX_DOGS, change, createPet, load, moodOf, save, simulate, stageOf, topNeed,
} from './pet';
import { DogView, GROUND, MAX_X, MIN_X, buildDog, paint } from './dog';
import { PARK_MARKUP } from './park';
import { $, clamp, lerp, pick, rand, svg, tween, wait } from './util';
import { type LineKey, line } from './lines';
import { setFactTopic, startFacts } from './facts';
import { world } from './world';
import { hideSpecies, initCritters, showSpecies } from './critters/game';
import { SPECIES_KEYS, type SpeciesKey } from './critters/species';
import {
  GAME_MIN_PER_SEC, MORNING, advanceClock, isNight, makeStars, minutes, minutesToMorning, renderSky, setClock,
} from './sky';
import {
  type TrickKey, TRICK_KEYS, TRICKS, dexterityOf, energyCost, energySaving, isUnlocked, recordOf, requirementText,
} from './tricks';

// ?speed=60 makes time run 60× faster (handy for testing).
const SPEED = Math.max(1, Number(new URLSearchParams(location.search).get('speed')) || 1);

/** One dog: its saved state, its on-screen view, and what it's doing right now. */
interface Buddy {
  pet: Pet;
  view: DogView;
  busy: boolean; // a care action or trick is playing
  idleIn: number;
  zzzIn: number;
  petCooldown: number;
  carrying: SVGGElement | null; // ball in its mouth
}

const dogsLayer = $<SVGGElement>('#dogs');
const overlaysLayer = $<SVGGElement>('#overlays');
const props = $<SVGGElement>('#props');
const fx = $<SVGGElement>('#fx');

let buddies: Buddy[] = [];
let selectedId: string | null = null;

const current = (): Buddy | null => buddies.find((b) => b.pet.id === selectedId) ?? buddies[0] ?? null;
const persist = () => save({ version: 2, dogs: buddies.map((b) => b.pet), selected: selectedId, clock: minutes() });

function speedOf(b: Buddy, base: number): number {
  return base * traitsOf(b.pet.breed).speed * (stageOf(b.pet) === 'senior' ? 0.7 : 1);
}

// ---------------------------------------------------------------- toast & effects

const toastEl = $('#toast');
let toastTimer = 0;
function toast(text: string, ms = 3200): void {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), ms);
}

function spawn(el: SVGElement, ms: number): void {
  fx.append(el);
  setTimeout(() => el.remove(), ms);
}

function floatText(x: number, y: number, text: string, cls = 'float', ms = 1400): void {
  const t = svg('text', { x, y, class: cls, 'text-anchor': 'middle' });
  t.textContent = text;
  t.style.setProperty('--dx', `${rand(-20, 20)}px`);
  spawn(t, ms);
}

function hearts(b: { view: DogView }, n = 3): void {
  const h = b.view.head();
  for (let i = 0; i < n; i++) {
    setTimeout(() => floatText(h.x + rand(-20, 20), h.y + rand(-5, 10), '❤️'), i * 140);
  }
}

// ---------------------------------------------------------------- props

function setPos(el: SVGElement, x: number, y: number): void {
  el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
}

function makeBowl(x: number): SVGGElement {
  const g = svg('g', { class: 'prop-fade' });
  g.append(
    svg('ellipse', { class: 'kibble', cx: 0, cy: -18, rx: 20, ry: 6, fill: '#a0612f' }),
    svg('path', { d: 'M-26 -18 H26 L20 0 H-20 Z', fill: '#4f86f7' }),
    svg('rect', { x: -26, y: -20, width: 52, height: 5, rx: 2.5, fill: '#3a6fd8' }),
  );
  setPos(g, x, GROUND);
  return g;
}

function makeBall(): SVGGElement {
  const g = svg('g', { class: 'prop-fade' });
  g.append(
    svg('circle', { r: 9, fill: '#c9e84a', stroke: '#9fbf2a', 'stroke-width': 1.5 }),
    svg('path', { d: 'M-8 -3 Q 0 3 8 -3', fill: 'none', stroke: '#fff', 'stroke-width': 1.5 }),
  );
  return g;
}

async function fadeOut(el: SVGElement): Promise<void> {
  el.style.opacity = '0';
  await wait(400);
  el.remove();
}

// ---------------------------------------------------------------- actions

type Action = 'feed' | 'play' | 'walk' | 'bath' | 'pet' | 'sleep' | 'trick' | 'together' | 'place';

const NEED_LINES: Record<StatKey, LineKey> = {
  food: 'needFood', fun: 'needFun', hygiene: 'needHygiene', energy: 'needEnergy', health: 'needHealth',
};
const NEED_ICONS: Record<StatKey, string> = { food: '🍖', fun: '🎾', hygiene: '🛁', energy: '😴', health: '🤒' };
const MOOD_ICONS = { happy: '😄', ok: '🙂', sad: '😟', sick: '🤒' } as const;

/** Clear idle poses before an action takes over. */
function startAction(b: Buddy): void {
  b.busy = true;
  b.view.stop();
  b.view.flag('sniffing', false);
  renderPanel();
}

function endAction(b: Buddy): void {
  b.busy = false;
  b.idleIn = rand(3, 6);
  persist();
  renderPanel();
}

async function run(action: Action): Promise<void> {
  const b = current();
  if (!b) return;
  if (action === 'place') return isInside(b) ? takeOutside(b) : takeInside(b);
  if (isInside(b)) return toast(`🏠 ${b.pet.name} is inside. Take them outside first!`, 2400);
  if (action === 'pet') return petDog(b);
  if (trip && trip.walker !== b) return toast(`🌳 Wait until ${trip.walker.pet.name} is back from the dog park.`, 2400);
  if (b.busy) return;
  if (b.pet.asleep && action !== 'sleep') return b.view.say(line('asleep'));

  switch (action) {
    case 'feed': return feed(b);
    case 'play': return playFetch(b);
    case 'walk': return walk(b);
    case 'bath': return bath(b);
    case 'sleep': return toggleSleep(b);
    case 'trick': return doTrick(b);
    case 'together': return playTogether(b);
  }
}

async function feed(b: Buddy): Promise<void> {
  const { pet: p, view: v } = b;
  if (p.food > 92) return v.say(line('stuffed'));
  startAction(b);
  const d: 1 | -1 = v.x < 450 ? 1 : -1;
  const bowlX = v.x + d * 150;
  const bowl = makeBowl(bowlX);
  props.append(bowl);
  v.say(line('feedStart'), 1200);
  await wait(300);
  await v.moveTo(bowlX - d * v.reach(), speedOf(b, 170));
  v.face(d);
  v.flag('eating', true);
  await wait(2200);
  v.flag('eating', false);
  bowl.querySelector('.kibble')?.remove();
  change(p, { food: 35, fun: 3, hygiene: -3 });
  v.say(line('feedEnd'));
  await wait(600);
  void fadeOut(bowl);
  endAction(b);
}

async function playFetch(b: Buddy): Promise<void> {
  const { pet: p, view: v } = b;
  if (p.energy < 15) return v.say(line('tooTired'));
  startAction(b);
  const d: 1 | -1 = v.x < 465 ? 1 : -1;
  v.face(d);
  const startX = v.x;
  const ball = makeBall();
  props.append(ball);
  const from = v.mouth();
  const toX = d === 1
    ? clamp(Math.max(startX + 220, rand(620, 720)), 0, 770)
    : clamp(Math.min(startX - 220, rand(180, 260)), 120, 800);
  v.say(line('fetchStart'), 1200);
  await wait(500);

  const thrown = tween(750, (t) => {
    setPos(ball, lerp(from.x, toX, t), lerp(from.y, GROUND - 9, t) - Math.sin(Math.PI * t) * 150);
  });
  const chase = (async () => {
    await wait(150);
    await v.moveTo(toX - d * (v.reach() + 5), speedOf(b, 330));
  })();
  await Promise.all([thrown, chase]);

  b.carrying = ball;
  await v.moveTo(startX, speedOf(b, 260));
  b.carrying = null;
  const m = v.mouth();
  await tween(250, (t) => setPos(ball, m.x, lerp(m.y, GROUND - 9, t)));
  change(p, { fun: 22, energy: -10, food: -5, hygiene: -4 });
  hearts(b, 2);
  v.say(line('fetchEnd'));
  await wait(800);
  void fadeOut(ball);
  endAction(b);
}

async function walk(b: Buddy): Promise<void> {
  const { pet: p, view: v } = b;
  if (p.energy < 15) return v.say(line('tooTiredWalk'));
  startAction(b);
  v.say(line('walkStart'), 1200);
  await wait(700);
  const exitRight = v.x > 400;
  await v.moveTo(exitRight ? 900 : -100, speedOf(b, 190));
  if (!buddies.includes(b)) return;

  const met = trip ? [] : await visitPark(b); // only one dog at the park at a time
  if (!buddies.includes(b)) return;

  v.x = exitRight ? -100 : 900; // come home from the other side
  await v.moveTo(rand(350, 500), speedOf(b, 190));
  // the park is more fun (and muddier) than a plain walk
  change(p, met.length
    ? { fun: 22 + 4 * met.length, energy: -16, food: -8, hygiene: -14, health: 3 }
    : { fun: 18, energy: -12, food: -6, hygiene: -10, health: 3 });
  v.say(met.length ? line('parkHome', { friend: pick(met).name }) : line('walkEnd'));
  hearts(b, met.length ? 3 : 2);
  if (met.length) {
    const names = met.map((m) => `${m.name} the ${BREEDS[m.breed].label}`);
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    toast(`🐾 At the park, ${p.name} met ${list}!`, 4200);
  }
  await wait(600);
  endAction(b);
}

// ---------------------------------------------------------------- dog park

/** A dog that lives at the park: no stats, just a name, a look and some energy. */
interface ParkDog {
  name: string;
  breed: BreedKey;
  view: DogView;
  speed: number;
  busy: boolean;
  idleIn: number;
  carrying: SVGGElement | null;
}

let trip: { walker: Buddy; locals: ParkDog[] } | null = null;
const parkLayer = $<SVGGElement>('#park');
parkLayer.innerHTML = PARK_MARKUP;

function makeLocal(taken: string[]): ParkDog {
  const { breed, coat } = randomBreed();
  const view = new DogView(dogsLayer, overlaysLayer, breed, coat);
  const puppy = Math.random() < 0.3;
  view.size = BREEDS[breed].shape.size * (puppy ? 0.72 : 1);
  view.x = rand(MIN_X, MAX_X);
  view.face(Math.random() < 0.5 ? 1 : -1);
  view.flag('mood-happy', true);
  view.update(0);
  return {
    name: randomName(taken), breed, view,
    speed: traitsOf(breed).speed * (puppy ? 1.1 : 1),
    busy: false, idleIn: rand(0.5, 3), carrying: null,
  };
}

/** Swap the yard for the park (or back), with a quick fade. */
async function showPark(on: boolean, walker: Buddy, whileDark?: () => void): Promise<void> {
  sleepFade.classList.add('on');
  await wait(900);
  whileDark?.();
  parkLayer.classList.toggle('hidden', !on);
  $('#yard-house').classList.toggle('hidden', on);
  props.classList.toggle('hidden', on);
  for (const b of buddies) b.view.setHidden((on && b !== walker) || isInside(b));
  world.yardHidden = on;
  if (!on && trip) {
    for (const l of trip.locals) {
      l.carrying?.remove();
      l.view.destroy();
    }
  }
  await wait(150);
  sleepFade.classList.remove('on');
}

function updateLocals(dt: number): void {
  if (!trip) return;
  for (const l of trip.locals) {
    const v = l.view;
    if (!l.busy && !v.moving) {
      l.idleIn -= dt;
      if (l.idleIn <= 0) {
        l.idleIn = rand(1.5, 4.5);
        const r = Math.random();
        if (r < 0.5) void v.moveTo(rand(MIN_X, MAX_X), 120 * l.speed);
        else if (r < 0.7) v.say(line('bark'), 1500);
        else if (r < 0.85) {
          v.flag('sniffing', true);
          setTimeout(() => v.flag('sniffing', false), 1500);
        } else v.face(v.dir === 1 ? -1 : 1);
      }
    }
    v.update(dt);
    if (l.carrying) {
      const m = v.mouth();
      setPos(l.carrying, m.x, m.y);
    }
  }
}

/** Walk up to a park dog and say hello. */
async function meet(b: Buddy, l: ParkDog): Promise<void> {
  const v = b.view;
  l.busy = true;
  l.view.stop();
  const side: 1 | -1 = v.x < l.view.x ? -1 : 1;
  let tx = l.view.x + side * (v.reach() + l.view.reach() - 8);
  if (tx < MIN_X - 40 || tx > MAX_X + 40) tx = l.view.x - side * (v.reach() + l.view.reach() - 8);
  await v.moveTo(tx, speedOf(b, 170));
  const dir: 1 | -1 = l.view.x > v.x ? 1 : -1;
  v.face(dir);
  l.view.face(dir === 1 ? -1 : 1);
  v.say(line('parkMeet', { friend: l.name }), 1600);
  await wait(1000);
  l.view.say(line('parkMeetBack', { name: l.name }), 1600);
  await wait(900);
  hearts(b, 1);
  hearts(l, 1);
  l.busy = false;
  l.idleIn = rand(1, 2);
}

/** Tag around the park with one or two locals. */
async function parkChase(b: Buddy, locals: ParkDog[]): Promise<void> {
  type Runner = { view: DogView; speed: number; name: string };
  const players: Runner[] = [{ view: b.view, speed: speedOf(b, 1), name: b.pet.name }, ...locals];
  locals.forEach((l) => ((l.busy = true), l.view.stop()));
  let it = pick(players);
  it.view.say(line(players.length > 2 ? 'tagStartPack' : 'tagStartPair', { friend: players.find((pl) => pl !== it)!.name }), 1400);
  await wait(900);
  for (let round = 0; round < 3 + players.length && buddies.includes(b); round++) {
    const runner = pick(players.filter((pl) => pl !== it));
    let dest = rand(MIN_X, MAX_X);
    for (let i = 0; i < 5 && Math.abs(dest - it.view.x) < 220; i++) dest = rand(MIN_X, MAX_X);
    const dir: 1 | -1 = dest > it.view.x ? 1 : -1;
    const caught = dest - dir * (it.view.reach() + runner.view.reach() - 10);
    if (Math.random() < 0.5) runner.view.say(line('tagRun'), 1100);
    await Promise.all([
      runner.view.moveTo(dest, 290 * runner.speed),
      wait(250).then(() => it.view.moveTo(caught, 320 * it.speed)),
      ...players.filter((pl) => pl !== it && pl !== runner).map((pl) => pl.view.moveTo(rand(MIN_X, MAX_X), 260 * pl.speed)),
    ]);
    it.view.face(dir);
    it.view.say(line('tagCatch', { friend: runner.name }), 1200);
    floatText(runner.view.head().x, runner.view.head().y, pick(['💥', '✨', '❗']));
    it = runner;
    await wait(700);
  }
  locals.forEach((l) => ((l.busy = false), (l.idleIn = rand(1, 3))));
}

/** A ball lands in the park and the walker races a local for it. */
async function ballRace(b: Buddy, l: ParkDog): Promise<void> {
  const v = b.view;
  l.busy = true;
  l.view.stop();
  const x = rand(MIN_X + 40, MAX_X - 40);
  const ball = makeBall();
  props.parentNode!.insertBefore(ball, props); // props are hidden at the park
  v.say(line('ballRace', { friend: l.name }), 1400);
  await tween(700, (t) => setPos(ball, lerp(400, x, t), lerp(60, GROUND - 9, t) - Math.sin(Math.PI * t) * 30));

  const spot = (d: DogView) => x - (d.x < x ? 1 : -1) * (d.reach() + 5);
  const mine = v.moveTo(spot(v), speedOf(b, 300)).then(() => 'walker' as const);
  const theirs = l.view.moveTo(spot(l.view), 300 * l.speed * rand(0.85, 1.15)).then(() => 'local' as const);
  const first = await Promise.race([mine, theirs]);
  const [winner, loser] = first === 'walker' ? [v, l.view] : [l.view, v];
  loser.stop();
  if (first === 'walker') b.carrying = ball;
  else l.carrying = ball;
  winner.say(line('tugWin'), 1400);
  loser.say(line('tugLose', { friend: first === 'walker' ? b.pet.name : l.name }), 1400);
  await winner.moveTo(clamp(winner.x + (winner.x < 450 ? 140 : -140), MIN_X, MAX_X), first === 'walker' ? speedOf(b, 200) : 200 * l.speed);
  b.carrying = null;
  l.carrying = null;
  void fadeOut(ball);
  if (first === 'walker') hearts(b, 2);
  l.busy = false;
  l.idleIn = rand(1, 3);
}

/** Spend a while at the park with some random dogs. Returns the dogs it played with. */
async function visitPark(b: Buddy): Promise<ParkDog[]> {
  const v = b.view;
  const taken = buddies.map((x) => x.pet.name);
  const locals: ParkDog[] = [];
  trip = { walker: b, locals };
  updateNightButton();
  const met = new Set<ParkDog>();
  try {
    await showPark(true, b, () => {
      // 2–4 random dogs are already playing when we arrive
      for (let i = Math.floor(rand(2, 5)); i > 0; i--) {
        const l = makeLocal(taken);
        taken.push(l.name);
        locals.push(l);
      }
      v.x = -100;
    });
    toast(`🌳 ${b.pet.name} arrived at the dog park!`, 2600);
    await v.moveTo(rand(240, 320), speedOf(b, 200));
    if (!buddies.includes(b)) return [];
    v.say(line('parkArrive'), 1500);
    await wait(1200);

    const first = pick(locals);
    await meet(b, first);
    met.add(first);
    if (!buddies.includes(b)) return [];

    if (Math.random() < 0.55) {
      const playmates = [first, ...(locals.length > 2 && Math.random() < 0.5 ? [pick(locals.filter((l) => l !== first))] : [])];
      await parkChase(b, playmates);
      playmates.forEach((l) => met.add(l));
    } else {
      await ballRace(b, first);
    }
    if (!buddies.includes(b)) return [];

    const others = locals.filter((l) => !met.has(l));
    if (others.length && Math.random() < 0.6) {
      const second = pick(others);
      await meet(b, second);
      met.add(second);
    }
    if (!buddies.includes(b)) return [];

    v.say(line('parkBye', { friend: pick([...met]).name }), 1500);
    await wait(900);
    await v.moveTo(900, speedOf(b, 200));
    return [...met];
  } finally {
    await showPark(false, b);
    trip = null;
  }
}

async function bath(b: Buddy): Promise<void> {
  const { pet: p, view: v } = b;
  if (p.hygiene > 90) return v.say(line('alreadyClean'));
  startAction(b);
  v.say(line('bathStart'), 1500);
  for (let i = 0; i < 24; i++) {
    setTimeout(() => {
      const bubble = svg('circle', {
        class: 'bubble',
        cx: v.x + rand(-70, 75) * v.size,
        cy: GROUND - rand(8, 115) * v.size,
        r: rand(5, 12),
      });
      spawn(bubble, 1700);
    }, i * 90);
  }
  await wait(2400);
  v.flag('shaking', true);
  for (let i = 0; i < 16; i++) {
    const a = rand(0, Math.PI * 2);
    const drop = svg('circle', { class: 'drop', cx: v.x, cy: GROUND - 60 * v.size, r: rand(2, 4) });
    drop.style.setProperty('--dx', `${Math.cos(a) * rand(60, 110)}px`);
    drop.style.setProperty('--dy', `${Math.sin(a) * rand(40, 80)}px`);
    spawn(drop, 850);
  }
  await wait(1000);
  v.flag('shaking', false);
  p.hygiene = 100;
  change(p, { fun: -6 });
  v.say(line('bathEnd'));
  endAction(b);
}

function petDog(b: Buddy): void {
  if (b.petCooldown > 0) return;
  b.petCooldown = 0.6;
  hearts(b, b.pet.asleep ? 1 : 3);
  change(b.pet, { fun: b.pet.asleep ? 2 : 6 });
  b.view.flag('petted', true);
  setTimeout(() => b.view.flag('petted', false), 1500);
  if (!b.busy && !b.pet.asleep && Math.random() < 0.5) {
    b.view.say(line('petted'));
  }
  renderPanel();
}

async function toggleSleep(b: Buddy): Promise<void> {
  const { pet: p, view: v } = b;
  if (p.asleep) {
    p.asleep = false;
    if (p.energy < 40) {
      change(p, { fun: -5 });
      v.say(line('wakeGrumpy'));
    } else v.say(line('wakeHappy'));
    persist();
    return renderPanel();
  }
  // at night they'll go to bed even if they aren't worn out
  if (p.energy > (isNight() ? 97 : 80)) return v.say(line('notSleepy'));
  startAction(b);
  v.say(line('yawn'), 1200);
  // nap beside the doghouse, each dog in its own spot
  await v.moveTo(MIN_X + 10 + buddies.indexOf(b) * 45, speedOf(b, 110));
  v.face(1);
  p.asleep = true;
  endAction(b);
}

async function doTrick(b: Buddy): Promise<void> {
  const { pet: p, view: v } = b;
  const key = p.trick;
  const trick = TRICKS[key];
  if (!isUnlocked(p.tricks, key)) return v.say('I don’t know that one yet…');
  const cost = energyCost(p.tricks, key);
  if (p.energy < cost + 8) return v.say(line('flipTired'));
  startAction(b);
  v.say(Math.random() < 0.5 ? line(trick.shout) : line('flipStart'), 900);
  await wait(900);
  v.hush();
  change(p, { energy: -cost, food: -3 });

  const rec = recordOf(p.tricks, key);
  const landed = Math.random() < rec.skill / 100;
  const skillBefore = rec.skill;
  const lockedBefore = TRICK_KEYS.filter((k) => !isUnlocked(p.tricks, k));
  const dexBefore = Math.floor(dexterityOf(p.tricks));
  // practice makes perfect (you learn a bit more from a landing), and some breeds learn faster
  rec.skill = Math.min(100, rec.skill + trick.learn * (landed ? 1.2 : 1) * traitsOf(p.breed).trick);

  if (landed) {
    await v.play(trick.anim, trick.ms);
    rec.landed++;
    change(p, { fun: trick.fun });
    const h = v.head();
    const sparkle = key === 'double' ? 9 : 5;
    for (let i = 0; i < sparkle; i++) floatText(h.x + rand(-60, 60), h.y + rand(-10, 30), pick(['✨', '⭐', '🎉', trick.icon]));
    v.say(line('flipLand'));
  } else {
    await v.play('flop', 1700);
    rec.flopped++;
    change(p, { fun: 3 });
    v.say(line('flipFlop'));
  }

  if (Math.floor(rec.skill / 25) > Math.floor(skillBefore / 25)) {
    toast(`🎓 ${p.name}'s ${trick.label.toLowerCase()} skill is now ${Math.floor(rec.skill)}%!`);
  }
  const dexAfter = Math.floor(dexterityOf(p.tricks));
  if (Math.floor(dexAfter / 10) > Math.floor(dexBefore / 10)) {
    const saving = Math.round(energySaving(p.tricks) * 100);
    toast(`💪 ${p.name}'s dexterity rose to ${dexAfter}! Tricks now cost ${saving}% less energy.`, 4000);
  }
  const newlyUnlocked = lockedBefore.filter((k) => isUnlocked(p.tricks, k));
  if (newlyUnlocked.length) {
    const names = newlyUnlocked.map((k) => `${TRICKS[k].icon} ${TRICKS[k].label}`).join(' and ');
    await wait(1200);
    toast(`🔓 ${p.name} unlocked a new trick: ${names}!`, 4000);
    v.say(line('unlocked'));
    renderTricks();
  }
  await wait(400);
  endAction(b);
}

// ---------------------------------------------------------------- playing together

const PLAY_ENERGY = 15;
const canPlay = (b: Buddy) => !b.busy && !b.pet.asleep && b.pet.energy >= PLAY_ENERGY;
/** False once any player has been rehomed mid-game. */
const allHere = (players: Buddy[]) => players.every((p) => buddies.includes(p));

async function playTogether(b: Buddy): Promise<void> {
  const { pet: p, view: v } = b;
  if (buddies.length < 2) return v.say(line('noFriends'));
  if (p.energy < PLAY_ENERGY) return v.say(line('tooTired'));
  const friends = buddies.filter((o) => o !== b && canPlay(o));
  if (!friends.length) {
    const allAsleep = buddies.every((o) => o === b || o.pet.asleep);
    return v.say(line(allAsleep ? 'allAsleep' : 'nobodyFree'));
  }
  // tug-of-war is a two-dog game; tag works for the whole pack
  if (friends.length === 1 && Math.random() < 0.5) {
    await tugOfWar(b, friends[0]);
  } else if (friends.length > 1 && Math.random() < 0.35) {
    // pick the closest friend for tug-of-war
    const o = friends.reduce((a, c) => (Math.abs(c.view.x - v.x) < Math.abs(a.view.x - v.x) ? c : a));
    await tugOfWar(b, o);
  } else {
    await playTag([b, ...friends]);
  }
}

function finishPlay(players: Buddy[], gains: Partial<Record<StatKey, number>>): void {
  for (const pl of players) {
    if (!buddies.includes(pl)) continue;
    change(pl.pet, gains);
    hearts(pl, 2);
    endAction(pl);
  }
}

/** Tag: whoever is "it" chases another dog around the yard until they tag them. */
async function playTag(players: Buddy[]): Promise<void> {
  players.forEach(startAction);
  let it = pick(players);
  it.view.say(players.length > 2 ? line('tagStartPack') : line('tagStartPair', { friend: players.find((pl) => pl !== it)!.pet.name }), 1400);
  await wait(900);

  for (let round = 0; round < 3 + players.length && allHere(players); round++) {
    const others = players.filter((pl) => pl !== it);
    const runner = pick(others);
    // run somewhere far from the chaser
    let dest = rand(MIN_X, MAX_X);
    for (let i = 0; i < 5 && Math.abs(dest - it.view.x) < 220; i++) dest = rand(MIN_X, MAX_X);
    const dir: 1 | -1 = dest > it.view.x ? 1 : -1;
    const caught = dest - dir * (it.view.reach() + runner.view.reach() - 10);

    const moves = [
      runner.view.moveTo(dest, speedOf(runner, 290)),
      (async () => {
        await wait(250);
        await it.view.moveTo(caught, speedOf(it, 320));
      })(),
      // everyone else scatters
      ...others.filter((o) => o !== runner).map((o) => o.view.moveTo(rand(MIN_X, MAX_X), speedOf(o, 260))),
    ];
    if (Math.random() < 0.5) runner.view.say(line('tagRun'), 1100);
    await Promise.all(moves);
    if (!allHere(players)) break;

    it.view.face(dir);
    it.view.say(line('tagCatch', { friend: runner.pet.name }), 1200);
    floatText(runner.view.head().x, runner.view.head().y, pick(['💥', '✨', '❗']));
    it = runner;
    await wait(700);
  }

  finishPlay(players, { fun: 20 + 4 * (players.length - 2), energy: -12, food: -5, hygiene: -5 });
  for (const pl of players) {
    if (buddies.includes(pl) && Math.random() < 0.6) pl.view.say(line('playEnd'));
  }
}

function makeRope(): SVGGElement {
  const g = svg('g', { class: 'prop-fade' });
  g.append(
    svg('path', { class: 'rope', fill: 'none', stroke: '#d8452f', 'stroke-width': 6, 'stroke-linecap': 'round' }),
    svg('path', { class: 'rope-stripe', fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-dasharray': '6 8' }),
    svg('circle', { class: 'knot-a', r: 6, fill: '#b8341f' }),
    svg('circle', { class: 'knot-b', r: 6, fill: '#b8341f' }),
  );
  return g;
}

/** Tug-of-war: two dogs grab a rope toy and pull until one wins. */
async function tugOfWar(a: Buddy, o: Buddy): Promise<void> {
  const players = [a, o];
  players.forEach(startAction);
  // a takes the left end, o the right
  if (a.view.x > o.view.x) [a, o] = [o, a];
  const rope = 60;
  const mid = clamp((a.view.x + o.view.x) / 2, MIN_X + 90, MAX_X - 90);
  a.view.say(line('tugStart', { friend: o.pet.name }), 1200);
  await Promise.all([
    a.view.moveTo(mid - rope / 2 - a.view.reach(), speedOf(a, 200)),
    o.view.moveTo(mid + rope / 2 + o.view.reach(), speedOf(o, 200)),
  ]);
  if (!allHere(players)) return finishPlay(players, {});
  a.view.face(1);
  o.view.face(-1);

  const toy = makeRope();
  props.append(toy);
  const drawRope = () => {
    const ma = a.view.mouth();
    const mo = o.view.mouth();
    const sag = 6 + Math.sin(performance.now() / 90) * 2;
    const d = `M${ma.x} ${ma.y} Q ${(ma.x + mo.x) / 2} ${(ma.y + mo.y) / 2 + sag} ${mo.x} ${mo.y}`;
    toy.querySelector('.rope')!.setAttribute('d', d);
    toy.querySelector('.rope-stripe')!.setAttribute('d', d);
    setPos(toy.querySelector('.knot-a')!, ma.x, ma.y);
    setPos(toy.querySelector('.knot-b')!, mo.x, mo.y);
  };
  drawRope();
  o.view.say(line('tugGrowl'), 1200);

  // stronger, more energetic dogs pull harder
  const power = (pl: Buddy) => pl.view.size * (0.5 + pl.pet.energy / 100) * rand(0.8, 1.2);
  const aWins = power(a) >= power(o);
  const ax = a.view.x;
  const ox = o.view.x;
  const winDir = aWins ? -1 : 1;
  await tween(3200, (t) => {
    if (!allHere(players)) return;
    // jerky back-and-forth, drifting toward the winner near the end
    const shift = Math.sin(t * Math.PI * 9) * 10 + winDir * Math.max(0, t - 0.6) * 90;
    a.view.x = ax + shift;
    o.view.x = ox + shift;
    drawRope();
  });
  if (!allHere(players)) {
    toy.remove();
    return finishPlay(players, {});
  }

  const [winner, loser] = aWins ? [a, o] : [o, a];
  loser.view.say(line('tugLose', { friend: winner.pet.name }), 1400);
  // the winner trots off with the toy in its mouth
  toy.remove();
  const prize = svg('g', { class: 'prop-fade' });
  prize.append(
    svg('path', { d: 'M-14 4 Q 0 -6 14 4', fill: 'none', stroke: '#d8452f', 'stroke-width': 6, 'stroke-linecap': 'round' }),
    svg('circle', { cx: -14, cy: 4, r: 5, fill: '#b8341f' }),
    svg('circle', { cx: 14, cy: 4, r: 5, fill: '#b8341f' }),
  );
  props.append(prize);
  winner.carrying = prize;
  winner.view.say(line('tugWin'), 1400);
  await winner.view.moveTo(clamp(winner.view.x + winDir * 120, MIN_X, MAX_X), speedOf(winner, 220));
  winner.carrying = null;
  void fadeOut(prize);
  finishPlay(players, { fun: 22, energy: -12, food: -5, hygiene: -3 });
}

// ---------------------------------------------------------------- idle life

const isFree = (b: Buddy) => !b.busy && !b.pet.asleep;

function updateIdle(b: Buddy, dt: number): void {
  const { pet: p, view: v } = b;
  if (!isFree(b) || v.moving) return;
  b.idleIn -= dt;
  if (b.idleIn > 0) return;
  const tired = p.energy < 30;
  b.idleIn = rand(3, 7) * (tired ? 2 : 1);

  const need = topNeed(p);
  const friends = buddies.filter((o) => o !== b && isFree(o) && o.view.x > 0 && o.view.x < 800);
  const r = Math.random();
  if (need && r < 0.3) {
    v.say(line(NEED_LINES[need]));
  } else if (world.yardCritters.length && r < 0.38) {
    v.say(line('yardVisitor', { friend: pick(world.yardCritters).name }));
  } else if (friends.length && !tired && r < 0.45) {
    void socialize(b, pick(friends));
  } else if (r < 0.7) {
    void v.moveTo(rand(MIN_X, MAX_X), speedOf(b, tired ? 70 : 110));
  } else if (r < 0.8) {
    v.flag('sniffing', true);
    setTimeout(() => v.flag('sniffing', false), 1600);
  } else if (r < 0.87) {
    v.face(v.dir === 1 ? -1 : 1);
  } else if (r < 0.94) {
    v.say(line('bark'));
  } else if (!tired) {
    void chaseTail(b);
  }
}

/** Walk up to another dog and say hello, nose to nose. */
async function socialize(a: Buddy, o: Buddy): Promise<void> {
  const side: 1 | -1 = a.view.x < o.view.x ? -1 : 1; // which side of `o` to stand on
  const gap = a.view.reach() + o.view.reach() - 8;
  let tx = o.view.x + side * gap;
  if (tx < MIN_X - 40 || tx > MAX_X + 40) tx = o.view.x - side * gap;
  await a.view.moveTo(tx, speedOf(a, 120));
  if (!isFree(a) || !isFree(o) || a.view.moving || Math.abs(a.view.x - tx) > 1) return;
  const dir: 1 | -1 = o.view.x > a.view.x ? 1 : -1;
  a.view.face(dir);
  o.view.stop();
  o.view.face(dir === 1 ? -1 : 1);
  o.idleIn = 3;
  a.view.say(line('greet', { friend: o.pet.name }), 1500);
  await wait(800);
  if (!isFree(o)) return;
  o.view.say(line('greetBack', { friend: a.pet.name }), 1500);
  change(a.pet, { fun: 5 });
  change(o.pet, { fun: 5 });
  await wait(600);
  hearts(a, 1);
  hearts(o, 1);
  // sometimes a greeting turns into a game
  if (Math.random() < 0.3 && [a, o].every((d) => canPlay(d) && d.pet.energy > 40)) {
    await wait(600);
    if (allHere([a, o]) && canPlay(a) && canPlay(o)) await playTag([a, o]);
  }
}

async function chaseTail(b: Buddy): Promise<void> {
  b.view.say(line('tail'), 1200);
  for (let i = 0; i < 10 && !b.busy; i++) {
    b.view.face(b.view.dir === 1 ? -1 : 1);
    await wait(120);
  }
}

// ---------------------------------------------------------------- dogs in the scene

function addBuddy(pet: Pet, x = rand(MIN_X + 40, MAX_X - 40)): Buddy {
  const view = new DogView(dogsLayer, overlaysLayer, pet.breed, pet.coat);
  view.x = x;
  view.face(Math.random() < 0.5 ? 1 : -1);
  const b: Buddy = { pet, view, busy: false, idleIn: rand(1, 4), zzzIn: 0, petCooldown: 0, carrying: null };
  view.el.addEventListener('click', () => {
    if (current() === b) void run('pet');
    else select(b);
  });
  buddies.push(b);
  if (trip) view.setHidden(true);
  if (pet.place === 'inside') {
    view.setHidden(true);
    b.busy = true; // keeps it out of yard games while it's away
  }
  sizeFor(b);
  view.update(0);
  return b;
}

function removeBuddy(b: Buddy): void {
  b.view.destroy();
  b.carrying?.remove();
  buddies = buddies.filter((x) => x !== b);
}

function sizeFor(b: Buddy): Stage {
  const stage = stageOf(b.pet);
  b.view.size = BREEDS[b.pet.breed].shape.size * (stage === 'puppy' ? 0.72 : 1);
  b.view.flag('senior', stage === 'senior');
  return stage;
}

function select(b: Buddy): void {
  selectedId = b.pet.id;
  for (const x of buddies) x.view.flag('selected', x === b && buddies.length > 1);
  renderRoster();
  renderTricks();
  renderPanel();
  persist();
}

// ---------------------------------------------------------------- UI rendering

const statEls = new Map<StatKey, { fill: HTMLElement; val: HTMLElement }>();
document.querySelectorAll<HTMLElement>('#dog-app .stat').forEach((el) => {
  statEls.set(el.dataset.stat as StatKey, { fill: el.querySelector('.fill')!, val: el.querySelector('.val')! });
});
const buttons = document.querySelectorAll<HTMLButtonElement>('#dog-app [data-action]');
const sleepBtn = $<HTMLButtonElement>('#sleep-btn');
const roster = $('#roster');

function formatAge(ms: number): string {
  const mins = Math.floor(ms / 60000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h old`;
  if (h > 0) return `${h}h ${m}m old`;
  return `${m}m old`;
}

/** Rebuild the roster chips (when dogs are added, removed or selected). */
function renderRoster(): void {
  roster.innerHTML = '';
  for (const b of buddies) {
    const chip = document.createElement('button');
    chip.dataset.id = b.pet.id;
    chip.className = b === current() ? 'active' : '';
    chip.innerHTML = `<span class="mood"></span><span class="who"><b></b><small></small></span><i class="alert"></i>`;
    chip.querySelector('b')!.textContent = b.pet.name;
    chip.querySelector('small')!.textContent = BREEDS[b.pet.breed].label;
    chip.onclick = () => select(b);
    roster.append(chip);
  }
  const add = document.createElement('button');
  add.className = 'add';
  add.textContent = '＋ Adopt';
  add.disabled = buddies.length >= MAX_DOGS;
  add.title = add.disabled ? `You can have up to ${MAX_DOGS} dogs` : 'Adopt another dog';
  add.onclick = () => openAdopt();
  roster.append(add);
  updateRoster();
}

/** Refresh moods and alert dots on the existing chips. */
function updateRoster(): void {
  for (const b of buddies) {
    const chip = roster.querySelector<HTMLElement>(`[data-id="${b.pet.id}"]`);
    if (!chip) continue;
    chip.querySelector('.mood')!.textContent = isInside(b) ? '🏠' : b.pet.asleep ? '😴' : MOOD_ICONS[moodOf(b.pet)];
    const need = topNeed(b.pet);
    const alert = chip.querySelector('.alert')!;
    alert.classList.toggle('on', need !== null);
    chip.title = need ? `${b.pet.name} needs attention (${need})` : b.pet.name;
  }
}

/** Per-dog visuals for every dog, plus the panel for the selected one. */
function renderDogs(): void {
  for (const b of buddies) {
    const { pet: p, view: v } = b;
    sizeFor(b);
    const mood = moodOf(p);
    for (const m of ['happy', 'ok', 'sad', 'sick']) v.flag(`mood-${m}`, !p.asleep && m === mood);
    v.flag('sleeping', p.asleep);
    v.flag('dirty', p.hygiene < 30);
    const need = topNeed(p);
    v.showNeed(need && !b.busy && !v.speaking && !p.asleep ? NEED_ICONS[need] : null);
  }
  updateRoster();
  renderPanel();
}

const trickList = $('#trick-list');

/** Rebuild the trick chips (when the selected dog changes or a trick unlocks). */
function renderTricks(): void {
  const b = current();
  trickList.innerHTML = '';
  if (!b) return;
  for (const key of TRICK_KEYS) {
    const chip = document.createElement('button');
    chip.dataset.trick = key;
    chip.setAttribute('role', 'radio');
    chip.onclick = () => {
      const now = current();
      if (!now) return;
      if (!isUnlocked(now.pet.tricks, key)) {
        toast(`🔒 ${TRICKS[key].label} needs: ${requirementText(now.pet.tricks, key)}`);
        return;
      }
      now.pet.trick = key;
      persist();
      renderPanel();
    };
    trickList.append(chip);
  }
  updateTrickChips();
}

/** Refresh chip labels, locks and the active trick without rebuilding. */
function updateTrickChips(): void {
  const b = current();
  if (!b) return;
  const p = b.pet;
  trickList.querySelectorAll<HTMLButtonElement>('button').forEach((chip) => {
    const key = chip.dataset.trick as TrickKey;
    const t = TRICKS[key];
    const open = isUnlocked(p.tricks, key);
    const text = open ? `${t.icon} ${t.label} <small>${Math.floor(recordOf(p.tricks, key).skill)}%</small>` : `🔒 ${t.label}`;
    if (chip.innerHTML !== text) chip.innerHTML = text;
    chip.classList.toggle('locked', !open);
    chip.classList.toggle('active', key === p.trick);
    chip.setAttribute('aria-checked', String(key === p.trick));
    chip.title = open ? `${t.label}` : `Locked — needs ${requirementText(p.tricks, key)}`;
  });
}

function renderPanel(): void {
  const b = current();
  if (!b) return;
  const p = b.pet;
  for (const [k, { fill, val }] of statEls) {
    const v = p[k];
    fill.style.width = `${v}%`;
    fill.classList.toggle('mid', v < 60 && v >= 30);
    fill.classList.toggle('low', v < 30);
    val.textContent = String(Math.round(v));
  }

  const breed = BREEDS[p.breed];
  $('#pet-name').textContent = p.name;
  $('#pet-breed').textContent = breed.label;
  $('#pet-stage').textContent = { puppy: 'Puppy', adult: 'Adult', senior: 'Senior' }[stageOf(p)];
  $('#pet-blurb').textContent = isInside(b)
    ? `🏠 Inside in the living room (🐱 Cats tab)`
    : `${COATS[p.coat].label} · ${breed.blurb}`;
  $('#pet-age').textContent = formatAge(Date.now() - p.bornAt);

  const inside = isInside(b);
  buttons.forEach((btn) => {
    const act = btn.dataset.action;
    btn.disabled = inside ? act !== 'place' : b.busy && act !== 'pet';
  });
  const placeBtn = $<HTMLButtonElement>('#place-btn');
  const placeHtml = inside ? '🌳<span>Take outside</span>' : '🏠<span>Take inside</span>';
  if (placeBtn.innerHTML !== placeHtml) placeBtn.innerHTML = placeHtml;
  if (trip?.walker === b) placeBtn.disabled = true;
  const togetherBtn = $<HTMLButtonElement>('#together-btn');
  if (buddies.length < 2 || inside) togetherBtn.disabled = true;
  togetherBtn.title = buddies.length < 2 ? 'Adopt another dog so they can play together' : `${p.name} plays with the pack`;
  sleepBtn.innerHTML = p.asleep ? '☀️<span>Wake up</span>' : '💤<span>Sleep</span>';

  const trick = TRICKS[p.trick];
  const rec = recordOf(p.tricks, p.trick);
  const article = /^[AEIOU]/.test(trick.label) ? 'an' : 'a';
  $('#trick-btn').textContent = `${trick.icon} Try ${article} ${trick.label.toLowerCase()}`;
  $('#skill-label').textContent = `${trick.label} skill`;
  $('#skill-val').textContent = `${Math.floor(rec.skill)}%`;
  $('#skill-fill').style.width = `${rec.skill}%`;
  const cost = energyCost(p.tricks, p.trick);
  $('#trick-record').textContent = `Landed ${rec.landed} · Flopped ${rec.flopped} · ⚡ ${cost} energy`;
  const saving = Math.round(energySaving(p.tricks) * 100);
  $('#dex-val').textContent = String(Math.floor(dexterityOf(p.tricks)));
  $('#dex-effect').textContent = saving > 0 ? `tricks cost ${saving}% less energy` : 'learn & land tricks to improve';
  updateTrickChips();

  $('#house-name').textContent = buddies.length === 1 ? p.name : `${buddies.length} pups`;
  if (!$('#dog-app').classList.contains('hidden')) document.title = `${p.name} · Pup Simulator`;
  $('#rehome').textContent = `Find a new home for ${p.name}`;
}

// ---------------------------------------------------------------- night

const nightBtn = $<HTMLButtonElement>('#night-btn');
const sleepFade = $('#sleep-fade');
let skipping = false;

/** At night, offer bedtime while dogs are up, and a skip once they're all asleep. */
function updateNightButton(): void {
  const show = isNight() && buddies.length > 0 && !skipping && !trip;
  const allAsleep = buddies.every((b) => b.pet.asleep);
  const anyFree = buddies.some((b) => !b.busy && !b.pet.asleep);
  const mode = !show ? null : allAsleep ? 'skip' : anyFree ? 'bed' : null;
  nightBtn.classList.toggle('hidden', mode === null);
  if (mode && nightBtn.dataset.mode !== mode) {
    nightBtn.dataset.mode = mode;
    nightBtn.textContent = mode === 'skip' ? '🌅 Skip to morning' : buddies.length > 1 ? '🛏️ Bedtime for everyone' : '🛏️ Bedtime';
  }
}

function bedtime(): void {
  for (const b of buddies) {
    if (!b.busy && !b.pet.asleep) void toggleSleep(b);
  }
}

async function skipToMorning(): Promise<void> {
  if (skipping || !buddies.every((b) => b.pet.asleep)) return;
  skipping = true;
  updateNightButton();
  sleepFade.classList.add('on');
  await wait(1000);

  // a full night's sleep: everyone wakes rested, a little hungry and scruffy
  const hours = minutesToMorning() / 60;
  for (const b of buddies) {
    const p = b.pet;
    change(p, { food: -1.6 * hours, fun: -0.6 * hours, hygiene: -0.8 * hours });
    if (Math.min(p.food, p.fun, p.hygiene) >= 40) change(p, { health: 10 });
    p.energy = 100;
    p.asleep = false;
    b.idleIn = rand(2, 4);
  }
  setClock(MORNING);
  renderSky();
  renderDogs();
  persist();
  await wait(400);

  sleepFade.classList.remove('on');
  await wait(700);
  toast(buddies.length > 1 ? '🌅 Good morning! The whole pack slept through the night.' : `🌅 Good morning! ${buddies[0].pet.name} slept through the night.`, 3600);
  buddies.forEach((b, i) => setTimeout(() => b.view.say(line('wakeHappy')), 300 + i * 450));
  skipping = false;
}

// ---------------------------------------------------------------- main loop

let lastFrame = performance.now();
let uiIn = 0;

function frame(now: number): void {
  const realDt = (now - lastFrame) / 1000;
  const dt = Math.min(0.1, realDt);
  lastFrame = now;
  if (!skipping) advanceClock(realDt);

  for (const b of buddies) {
    const { pet: p, view: v } = b;
    b.petCooldown = Math.max(0, b.petCooldown - dt);
    const wasAsleep = p.asleep;
    simulate(p, realDt * SPEED);
    p.lastUpdate = Date.now();
    if (!wasAsleep && p.asleep) {
      v.stop();
      toast(`😴 ${p.name} was exhausted and fell asleep.`);
    } else if (wasAsleep && !p.asleep) {
      v.say(line('wakeHappy'));
      toast(`☀️ ${p.name} woke up fully rested.`);
    }

    updateIdle(b, dt);
    if (p.asleep) {
      b.zzzIn -= dt;
      if (b.zzzIn <= 0) {
        b.zzzIn = 1.2;
        const h = v.head();
        floatText(h.x, h.y + 20, 'z', 'zzz', 2400);
      }
    }

    v.update(dt);
    if (b.carrying) {
      const m = v.mouth();
      setPos(b.carrying, m.x, m.y);
    }
  }

  updateLocals(dt);
  updateIndoor(dt);

  uiIn -= dt;
  if (uiIn <= 0) {
    uiIn = 0.25;
    world.dogsInYard = buddies.filter((x) => !isInside(x)).map((x) => x.pet.name);
    world.dogsInside = buddies.filter(isInside).map((x) => x.pet.name);
    renderIndoor();
    renderDogs();
    renderSky();
    updateNightButton();
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- adoption

const adoptModal = $('#adopt');
const preview = $<SVGSVGElement>('#adopt-preview');
const nameInput = $<HTMLInputElement>('#name-input');
let candidate: { breed: BreedKey; coat: CoatKey } = randomBreed();

function rollCandidate(): void {
  // avoid showing the same breed twice in a row
  let next = randomBreed();
  while (next.breed === candidate.breed) next = randomBreed();
  candidate = next;

  const breed = BREEDS[candidate.breed];
  const geo = buildDog(breed.shape);
  const g = svg('g', { class: 'dog mood-happy' });
  g.innerHTML = geo.markup;
  paint(g, candidate.breed, candidate.coat, geo);
  g.querySelector('.dog-scale')!.setAttribute('transform', `scale(${breed.shape.size})`);
  preview.replaceChildren(g);

  const article = /^[AEIOU]/.test(breed.label) ? 'An' : 'A';
  $('#adopt-title').textContent = `${article} ${breed.label} needs a home!`;
  $('#adopt-blurb').textContent = `${COATS[candidate.coat].label} coat · ${breed.blurb}`;
}

function openAdopt(): void {
  rollCandidate();
  nameInput.value = randomName(buddies.map((b) => b.pet.name));
  adoptModal.classList.remove('hidden');
  nameInput.select();
}

function closeAdopt(): void {
  adoptModal.classList.add('hidden');
}

function adopt(): void {
  const name = nameInput.value.trim() || randomName();
  const pet = createPet(name, candidate.breed, candidate.coat);
  const b = addBuddy(pet, buddies.length ? rand(MIN_X + 40, MAX_X - 40) : 420);
  closeAdopt();
  select(b);
  persist();
  setTimeout(() => b.view.say(line('hello', { name }), 2500), 300);
  if (buddies.length > 1) toast(`🐾 ${name} the ${BREEDS[pet.breed].label} joined the pack!`);
}

// ---------------------------------------------------------------- dogs inside the house

/** The living room floor (the 🐱 Cats tab), see critters/draw.ts. */
const ROOM = { ground: 345, minX: 140, maxX: 660 };

interface IndoorDog {
  b: Buddy;
  view: DogView;
  idleIn: number;
  zzzIn: number;
}

let indoor: IndoorDog[] = [];

function isInside(b: Buddy): boolean {
  return b.pet.place === 'inside';
}

async function takeInside(b: Buddy): Promise<void> {
  const { pet: p, view: v } = b;
  if (b.busy) return;
  if (p.asleep) return v.say('Zzz… 💤');
  startAction(b);
  v.say(line('goInside'), 1300);
  await wait(500);
  await v.moveTo(-100, speedOf(b, 200));
  if (!buddies.includes(b)) return;
  v.setHidden(true);
  p.place = 'inside';
  persist();
  renderPanel();
  updateRoster();
  toast(`🏠 ${p.name} went inside. Find them in the living room on the 🐱 Cats tab!`, 3600);
}

function takeOutside(b: Buddy): void {
  const { pet: p, view: v } = b;
  p.place = 'yard';
  v.setHidden(!!trip);
  v.x = -80;
  b.busy = true;
  void v.moveTo(rand(260, 420), speedOf(b, 200)).then(() => {
    if (!p.asleep) v.say(line('goOutside'));
    endAction(b);
  });
  if (p.asleep) {
    // carried out still sleeping: settle by the doghouse
    v.stop();
    v.x = MIN_X + 10 + buddies.indexOf(b) * 45;
    endAction(b);
  }
  renderPanel();
  updateRoster();
}

function showIndoorDogs(): void {
  hideIndoorDogs();
  for (const b of buddies.filter(isInside)) {
    const view = new DogView($<SVGGElement>('#c-pets'), $<SVGGElement>('#c-overlays'), b.pet.breed, b.pet.coat);
    view.ground = ROOM.ground;
    view.size = b.view.size;
    view.x = rand(ROOM.minX, ROOM.maxX);
    view.face(Math.random() < 0.5 ? 1 : -1);
    const d: IndoorDog = { b, view, idleIn: rand(1, 3), zzzIn: 0 };
    view.el.addEventListener('click', () => petIndoor(d));
    view.update(0);
    indoor.push(d);
  }
}

function hideIndoorDogs(): void {
  for (const d of indoor) d.view.destroy();
  indoor = [];
}

function floatIndoor(x: number, y: number, text: string, cls = 'float', ms = 1400): void {
  const t = svg('text', { x, y, class: cls, 'text-anchor': 'middle' });
  t.textContent = text;
  t.style.setProperty('--dx', `${rand(-20, 20)}px`);
  $('#c-fx').append(t);
  setTimeout(() => t.remove(), ms);
}

function petIndoor(d: IndoorDog): void {
  if (d.b.petCooldown > 0) return;
  d.b.petCooldown = 0.6;
  const h = d.view.head();
  const n = d.b.pet.asleep ? 1 : 3;
  for (let i = 0; i < n; i++) setTimeout(() => floatIndoor(h.x + rand(-20, 20), h.y + rand(-5, 10), '❤️'), i * 140);
  change(d.b.pet, { fun: d.b.pet.asleep ? 2 : 6 });
  if (!d.b.pet.asleep && Math.random() < 0.5) d.view.say(line('petted'));
}

function updateIndoor(dt: number): void {
  for (const d of indoor) {
    const { view: v, b } = d;
    if (!buddies.includes(b) || !isInside(b)) continue;
    if (b.pet.asleep) {
      v.stop();
      d.zzzIn -= dt;
      if (d.zzzIn <= 0) {
        d.zzzIn = 1.2;
        const h = v.head();
        floatIndoor(h.x, h.y + 20, 'z', 'zzz', 2400);
      }
    } else if (!v.moving) {
      d.idleIn -= dt;
      if (d.idleIn <= 0) {
        d.idleIn = rand(3, 7);
        const r = Math.random();
        if (r < 0.45) void v.moveTo(rand(ROOM.minX, ROOM.maxX), speedOf(b, 100));
        else if (r < 0.7 && world.catsHome.length) v.say(line('insideCat', { friend: pick(world.catsHome) }));
        else if (r < 0.85) v.say(line('insideDog'));
        else {
          v.flag('sniffing', true);
          setTimeout(() => v.flag('sniffing', false), 1500);
        }
      }
    }
    v.update(dt);
  }
}

/** Mood and sleep looks for the dogs in the living room. */
function renderIndoor(): void {
  // a dog brought outside while we're looking at the living room leaves it
  if (indoor.some((d) => !isInside(d.b) || !buddies.includes(d.b))) {
    for (const d of indoor.filter((x) => !isInside(x.b) || !buddies.includes(x.b))) d.view.destroy();
    indoor = indoor.filter((d) => isInside(d.b) && buddies.includes(d.b));
  }
  for (const { b, view } of indoor) {
    const mood = moodOf(b.pet);
    for (const m of ['happy', 'ok', 'sad', 'sick']) view.flag(`mood-${m}`, !b.pet.asleep && m === mood);
    view.flag('sleeping', b.pet.asleep);
    view.flag('dirty', b.pet.hygiene < 30);
  }
}

// ---------------------------------------------------------------- species tabs

type Tab = 'dog' | SpeciesKey;
const TAB_KEY = 'pupsim.tab';

function showTab(tab: Tab): void {
  document.querySelectorAll<HTMLButtonElement>('#species-tabs button').forEach((b) => {
    const on = b.dataset.species === tab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
  const dogs = tab === 'dog';
  $('#dog-app').classList.toggle('hidden', !dogs);
  $('#critter-app').classList.toggle('hidden', dogs);
  setFactTopic(tab);
  localStorage.setItem(TAB_KEY, tab);
  hideIndoorDogs();
  if (dogs) {
    hideSpecies();
    renderPanel();
    if (!buddies.length) openAdopt();
  } else {
    closeAdopt();
    showSpecies(tab);
    if (tab === 'cat') showIndoorDogs();
  }
}

function setupTabs(): void {
  document.querySelectorAll<HTMLButtonElement>('#species-tabs button').forEach((b) => {
    b.onclick = () => showTab(b.dataset.species as Tab);
  });
  const saved = localStorage.getItem(TAB_KEY);
  showTab(saved === 'dog' || SPECIES_KEYS.includes(saved as SpeciesKey) ? (saved as Tab) : 'dog');
}

// ---------------------------------------------------------------- wiring

function init(): void {
  startFacts();
  makeStars();
  renderSky();
  nightBtn.onclick = () => (nightBtn.dataset.mode === 'skip' ? void skipToMorning() : bedtime());

  buttons.forEach((btn) => btn.addEventListener('click', () => void run(btn.dataset.action as Action)));

  $<HTMLFormElement>('#adopt-form').onsubmit = (e) => {
    e.preventDefault();
    adopt();
  };
  $('#reroll').onclick = rollCandidate;
  $('#adopt-cancel').onclick = closeAdopt;

  const rehome = $<HTMLButtonElement>('#rehome');
  let confirmTimer = 0;
  const resetRehome = () => {
    clearTimeout(confirmTimer);
    rehome.classList.remove('confirm');
    const b = current();
    rehome.textContent = b ? `Find a new home for ${b.pet.name}` : '';
  };
  rehome.onclick = () => {
    const b = current();
    if (!b) return;
    if (!rehome.classList.contains('confirm')) {
      rehome.classList.add('confirm');
      rehome.textContent = `Click again to say goodbye to ${b.pet.name}`;
      confirmTimer = window.setTimeout(resetRehome, 3000);
      return;
    }
    toast(`💌 ${b.pet.name} went to a loving new home.`);
    removeBuddy(b);
    resetRehome();
    if (buddies.length) select(buddies[0]);
    else {
      selectedId = null;
      persist();
      renderRoster();
      openAdopt();
    }
  };

  setInterval(persist, 5000);
  document.addEventListener('visibilitychange', persist);

  const data = load();
  if (data && data.dogs.length) {
    const awaySec = (Date.now() - Math.max(...data.dogs.map((d) => d.lastUpdate))) / 1000;
    data.dogs.forEach((pet, i) => {
      simulate(pet, ((Date.now() - pet.lastUpdate) / 1000) * SPEED);
      pet.lastUpdate = Date.now();
      // spread the pack out across the yard
      const slot = (MAX_X - MIN_X) / data.dogs.length;
      addBuddy(pet, MIN_X + slot * (i + 0.5));
    });
    selectedId = data.selected;
    // the yard's clock kept running while you were away
    if (data.clock !== undefined) setClock(data.clock + awaySec * GAME_MIN_PER_SEC);
    renderSky();
    select(current()!);
    if (awaySec > 120) {
      const mins = Math.round(awaySec / 60);
      const away = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
      const who = buddies.length === 1 ? `${buddies[0].pet.name} missed you!` : 'The pack missed you!';
      toast(`👋 You were away ${away}. ${who}`, 4000);
    }
    renderDogs();
  } else {
    renderRoster();
  }
  initCritters();
  setupTabs();
  // ?hour=21 jumps the yard to that time of day (handy for testing)
  const startHour = new URLSearchParams(location.search).get('hour');
  if (startHour !== null && !Number.isNaN(Number(startHour))) {
    setClock(Number(startHour) * 60);
    renderSky();
  }
  requestAnimationFrame(frame);
}

init();
