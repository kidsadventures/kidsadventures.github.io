// The cat, parrot and gerbil homes: their pets' needs, care actions, idle life, roster and saving.
// One species is on screen at a time; every pet keeps living (and getting hungry) in the background.
import { $, clamp, lerp, pick, rand, svg, tween, wait } from '../util';
import { pickLine } from '../lines';
import { clockText, isNight, skyNow } from '../sky';
import { HOMES, critterMarkup } from './draw';
import { PARROT_WORDS, SPECIES, type Species, type SpeciesKey } from './species';
import { CritterView } from './view';
import { world } from '../world';

type StatKey = 'food' | 'energy' | 'fun' | 'hygiene' | 'health';

export interface Critter {
  id: string;
  species: SpeciesKey;
  name: string;
  variant: number;
  bornAt: number;
  lastUpdate: number;
  food: number;
  energy: number;
  fun: number;
  hygiene: number;
  health: number;
  asleep: boolean;
  words: string[];
  caught: number;
  missed: number;
  wheel: number;
  tunnels: number;
  /** At home, or visiting the dogs' yard. */
  place?: 'home' | 'yard';
}

interface SaveData {
  version: 1;
  pets: Critter[];
  selected: Partial<Record<SpeciesKey, string>>;
}

interface Actor {
  pet: Critter;
  view: CritterView;
  busy: boolean;
  idleIn: number;
  zzzIn: number;
  petCooldown: number;
  /** Somewhere off the floor (or out of sight) that it has to get down from. */
  spot: 'couch' | 'sill' | 'shelf' | 'house' | null;
  /** Out in the dogs' yard rather than at home. */
  visitor: boolean;
  fx: SVGGElement;
}

/** The dogs' yard, where visitors wander (see dog.ts / main.ts). */
const YARD = { ground: 330, minX: 190, maxX: 740 };
const YARD_SIZE: Record<SpeciesKey, number> = { cat: 1, parrot: 1.05, gerbil: 1 };

const SAVE_KEY = 'pupsim.critters.v1';
const MAX_PER_SPECIES = 4;
const SPEED = Math.max(1, Number(new URLSearchParams(location.search).get('speed')) || 1);
const HOUR = 3600;
const NEED_ICONS: Record<StatKey, string> = { food: '🍽️', fun: '🎾', hygiene: '🫧', energy: '😴', health: '🤒' };
const MOOD_ICONS = { happy: '😄', ok: '🙂', sad: '😟', sick: '🤒' } as const;

// spots in each home (see draw.ts)
const COUCH_LIFT = 83;
const SILL = { x: 600, lift: 139 };
const SHELF = { x: 378, lift: 195, cupX: 418, y: 150 };
const PARROT_DISH = 500;
const GERBIL_DISH = 455;
const GERBIL_HOUSE = 145;
const WHEEL = { x: 640, lift: 10 };
const TUBE = { from: 250, to: 430, height: 104 };

let pets: Critter[] = [];
let selected: Partial<Record<SpeciesKey, string>> = {};
let active: SpeciesKey | null = null;
let actors: Actor[] = [];
let visitors: Actor[] = [];
let cup: SVGGElement | null = null;
let cupTimer = 0;
const offeredAdopt = new Set<SpeciesKey>();

const uid = () => Math.random().toString(36).slice(2, 10);
const clamp100 = (v: number) => clamp(v, 0, 100);
const sp = (): Species => SPECIES[active!];
const say = (key: string, vars: { name?: string; friend?: string } = {}) => sayAs(active!, key, vars);
function sayAs(species: SpeciesKey, key: string, vars: { name?: string; friend?: string } = {}): string {
  return pickLine(`${species}.${key}`, SPECIES[species].lines[key] ?? ['…'], vars);
}

// ---------------------------------------------------------------- DOM

const app = $('#critter-app');
const home = $<SVGGElement>('#c-home');
const front = $<SVGGElement>('#c-front');
const propsLayer = $<SVGGElement>('#c-props');
const petsLayer = $<SVGGElement>('#c-pets');
const fx = $<SVGGElement>('#c-fx');
const overlays = $<SVGGElement>('#c-overlays');
const roster = $('#c-roster');
const actionsEl = $('#c-actions');
const toastEl = $('#c-toast');
const statEls = new Map<StatKey, { fill: HTMLElement; val: HTMLElement }>();
app.querySelectorAll<HTMLElement>('.stat').forEach((el) => {
  statEls.set(el.dataset.stat as StatKey, { fill: el.querySelector('.fill')!, val: el.querySelector('.val')! });
});

let toastTimer = 0;
function toast(text: string, ms = 3200): void {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), ms);
}

function setPos(el: SVGElement, x: number, y: number, rot = 0): void {
  el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)})`);
}

function floatText(x: number, y: number, text: string, cls = 'float', ms = 1400, layer = fx): void {
  const t = svg('text', { x, y, class: cls, 'text-anchor': 'middle' });
  t.textContent = text;
  t.style.setProperty('--dx', `${rand(-20, 20)}px`);
  layer.append(t);
  setTimeout(() => t.remove(), ms);
}

function hearts(a: Actor, n = 3): void {
  const h = a.view.head();
  for (let i = 0; i < n; i++) setTimeout(() => floatText(h.x + rand(-18, 18), h.y + rand(-5, 8), '❤️', 'float', 1400, a.fx), i * 140);
}

function sparkle(x: number, y: number, n = 4, spread = 50): void {
  for (let i = 0; i < n; i++) setTimeout(() => floatText(x + rand(-spread, spread), y + rand(-10, 20), pick(['✨', '⭐'])), i * 90);
}

// ---------------------------------------------------------------- pet state

function createCritter(species: SpeciesKey, name: string, variant: number): Critter {
  const now = Date.now();
  return {
    id: uid(), species, name, variant, bornAt: now, lastUpdate: now,
    food: 80, energy: 85, fun: 70, hygiene: 90, health: 100, asleep: false,
    words: [], caught: 0, missed: 0, wheel: 0, tunnels: 0,
  };
}

function change(p: Critter, delta: Partial<Record<StatKey, number>>): void {
  for (const [k, v] of Object.entries(delta) as [StatKey, number][]) p[k] = clamp100(p[k] + v);
}

function simulate(p: Critter, seconds: number): void {
  let remaining = Math.min(seconds, 7 * 24 * HOUR);
  while (remaining > 0) {
    const dt = Math.min(remaining, 60);
    step(p, dt / HOUR);
    remaining -= dt;
  }
}

function step(p: Critter, h: number): void {
  const r = SPECIES[p.species].rates;
  p.food -= r.food * h * (p.asleep ? 0.5 : 1);
  p.fun -= r.fun * h * (p.asleep ? 0.3 : 1);
  p.hygiene -= r.hygiene * h;
  if (p.asleep) {
    p.energy += r.energyAsleep * h;
    if (p.energy >= 100) p.asleep = false;
  } else {
    p.energy -= r.energyAwake * h;
    if (p.energy <= 5) p.asleep = true;
  }
  for (const k of ['food', 'fun', 'hygiene', 'energy'] as const) p[k] = clamp100(p[k]);
  const needs = [p.food, p.fun, p.hygiene, p.energy];
  const critical = needs.filter((v) => v < 10).length;
  if (critical > 0) p.health -= 6 * critical * h;
  else if (Math.min(...needs) >= 40) p.health += 8 * h;
  p.health = clamp100(p.health);
}

function moodOf(p: Critter): keyof typeof MOOD_ICONS {
  if (p.health < 30) return 'sick';
  const low = Math.min(p.food, p.fun, p.hygiene, p.energy);
  if (low < 20) return 'sad';
  if (p.fun >= 65 && low >= 40) return 'happy';
  return 'ok';
}

function topNeed(p: Critter): StatKey | null {
  if (p.health < 40) return 'health';
  const keys: StatKey[] = ['food', 'fun', 'hygiene'];
  if (!p.asleep) keys.push('energy');
  let worst: StatKey | null = null;
  for (const k of keys) if (p[k] < 30 && (worst === null || p[k] < p[worst])) worst = k;
  return worst;
}

function persist(): void {
  const data: SaveData = { version: 1, pets, selected };
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

function load(): void {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw) as SaveData;
    if (data?.version !== 1 || !Array.isArray(data.pets)) return;
    pets = data.pets.filter((p) => p.species in SPECIES);
    selected = data.selected ?? {};
    for (const p of pets) {
      simulate(p, ((Date.now() - p.lastUpdate) / 1000) * SPEED);
      p.lastUpdate = Date.now();
    }
  } catch {
    /* corrupted save: start fresh */
  }
}

// ---------------------------------------------------------------- actors on screen

/** Everyone of the shown species, at home or out in the yard. */
const family = (): Actor[] => [...actors, ...visitors.filter((v) => v.pet.species === active)];
const current = (): Actor | null =>
  family().find((a) => a.pet.id === selected[active!]) ?? family()[0] ?? null;

function addActor(p: Critter, x: number): Actor {
  const species = SPECIES[p.species];
  const view = new CritterView(petsLayer, overlays, species, species.variants[p.variant] ?? species.variants[0]);
  view.x = x;
  view.face(Math.random() < 0.5 ? 1 : -1);
  const a: Actor = { pet: p, view, busy: false, idleIn: rand(1, 4), zzzIn: 0, petCooldown: 0, spot: null, visitor: false, fx };
  view.el.addEventListener('click', () => {
    if (current() === a) void run('pet');
    else select(a);
  });
  // where it was sleeping when we walked in
  if (p.asleep) settleAsleep(a, actors.length);
  actors.push(a);
  view.update(0);
  return a;
}

function settleAsleep(a: Actor, index: number): void {
  if (a.pet.species === 'cat') {
    a.view.x = 70 + (index % 3) * 60;
    a.view.lift = COUCH_LIFT;
    a.spot = 'couch';
  } else if (a.pet.species === 'gerbil') {
    a.view.x = GERBIL_HOUSE;
    a.view.setHidden(true);
    a.spot = 'house';
  }
}

function select(a: Actor): void {
  selected[active!] = a.pet.id;
  for (const x of actors) x.view.flag('selected', x === a && actors.length > 1);
  renderRoster();
  renderPanel();
  persist();
}

function startAction(a: Actor): void {
  a.busy = true;
  a.view.stop();
  renderPanel();
}

function endAction(a: Actor): void {
  a.busy = false;
  a.idleIn = rand(3, 6);
  persist();
  renderPanel();
}

const alive = (a: Actor) => actors.includes(a);

/** Jump from the current height to another (and optionally sideways), in an arc. */
async function hop(a: Actor, toLift: number, toX = a.view.x, ms = 450): Promise<void> {
  const v = a.view;
  const fromLift = v.lift;
  const fromX = v.x;
  if (toX !== fromX) v.face(toX > fromX ? 1 : -1);
  await tween(ms, (t) => {
    v.lift = lerp(fromLift, toLift, t) + Math.sin(Math.PI * t) * 40;
    v.x = lerp(fromX, toX, t);
  });
  v.lift = toLift;
}

/** Get down from wherever it is (couch, sill, house…) before doing something. */
async function getDown(a: Actor): Promise<void> {
  if (a.spot === 'house') {
    a.view.setHidden(false);
    a.view.x = GERBIL_HOUSE;
    a.spot = null;
    await a.view.moveTo(GERBIL_HOUSE + 70);
  } else if (a.spot) {
    a.spot = null;
    await hop(a, 0, a.view.x + rand(-30, 30));
  }
}

/** Put a pet in the dogs' yard as a visitor. */
function addVisitor(p: Critter, x: number): Actor {
  const species = SPECIES[p.species];
  const view = new CritterView($<SVGGElement>('#dogs'), $<SVGGElement>('#overlays'), species, species.variants[p.variant] ?? species.variants[0]);
  view.ground = YARD.ground;
  view.size = YARD_SIZE[p.species];
  view.x = x;
  view.setBall(p.species === 'gerbil');
  view.face(Math.random() < 0.5 ? 1 : -1);
  const a: Actor = {
    pet: p, view, busy: false, idleIn: rand(1, 3), zzzIn: 0, petCooldown: 0, spot: null,
    visitor: true, fx: $<SVGGElement>('#fx'),
  };
  view.el.addEventListener('click', () => petIt(a));
  visitors.push(a);
  view.update(0);
  return a;
}

// ---------------------------------------------------------------- going out and coming in

async function goOut(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  startAction(a);
  await getDown(a);
  v.say(sayAs(p.species, 'goOut'), 1400);
  await wait(500);
  if (p.species === 'gerbil') {
    await hop(a, 230, v.x, 600); // scooped up
  } else if (p.species === 'parrot') {
    v.flag('flying', true);
    const x0 = v.x;
    await tween(1200, (t) => {
      v.face(1);
      v.x = lerp(x0, 880, t);
      v.lift = Math.sin((Math.PI / 2) * t) * 120;
    });
  } else {
    await v.moveTo(-80, sp().speed * 1.5);
  }
  if (!alive(a)) return;
  v.destroy();
  actors = actors.filter((x) => x !== a);
  p.place = 'yard';
  const out = addVisitor(p, -40);
  void out.view.moveTo(rand(260, 520), SPECIES[p.species].speed);
  toast(`🌳 ${p.name} went out to the yard. Visit on the 🐶 Dogs tab!`, 3600);
  persist();
  renderRoster();
  renderPanel();
}

function comeIn(a: Actor): void {
  const p = a.pet;
  a.view.destroy();
  visitors = visitors.filter((x) => x !== a);
  p.place = 'home';
  if (active !== p.species) return persist();
  const s = SPECIES[p.species];
  const home = addActor(p, p.species === 'gerbil' ? rand(300, 500) : s.minX);
  if (p.species === 'gerbil' && !p.asleep) {
    // set back down into the tank
    home.view.lift = 230;
    home.busy = true;
    void hop(home, 0, home.view.x, 600).then(() => endAction(home));
  } else if (!p.asleep) {
    home.view.x = -60;
    void home.view.moveTo(rand(s.minX + 40, s.maxX - 60));
  }
  setTimeout(() => home.view.say(sayAs(p.species, 'comeIn'), 1600), 600);
  toast(`🏠 ${p.name} is back home.`);
  persist();
  select(home);
}

// ---------------------------------------------------------------- actions

async function run(key: string): Promise<void> {
  const a = current();
  if (!a) return;
  if (key === 'place') {
    if (a.visitor) return comeIn(a);
    if (a.busy) return;
    if (a.pet.asleep) return a.view.say('Zzz… 💤');
    return goOut(a);
  }
  if (a.visitor) return toast(`🌳 ${a.pet.name} is out in the yard. Bring them inside first!`, 2600);
  if (key === 'pet') return petIt(a);
  if (a.busy) return;
  if (a.pet.asleep && key !== 'sleep') return a.view.say('Zzz… 💤');
  switch (key) {
    case 'feed': return feed(a);
    case 'sleep': return toggleSleep(a);
    case 'play': return featherPlay(a);
    case 'groom': return groom(a);
    case 'scratch': return scratchPost(a);
    case 'teach': return teach(a);
    case 'fly': return fly(a);
    case 'mist': return mist(a);
    case 'wheel': return wheelRun(a);
    case 'tunnel': return tunnel(a);
    case 'clean': return cleanTank(a);
  }
}

async function feed(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.food > 92) return v.say(say('stuffed'));
  startAction(a);
  await getDown(a);
  v.say(say('feedStart'), 1300);
  let dishX: number;
  let bowl: SVGGElement | null = null;
  if (p.species === 'parrot') dishX = PARROT_DISH;
  else if (p.species === 'gerbil') dishX = GERBIL_DISH;
  else {
    dishX = clamp(v.x + (v.x < 400 ? 130 : -130), sp().minX + 30, sp().maxX - 30);
    bowl = svg('g', { class: 'prop-fade' });
    bowl.innerHTML = `<path d="M-22 -14 H22 L17 0 H-17 Z" fill="#e5484d"/><rect x="-22" y="-16" width="44" height="5" rx="2.5" fill="#c93a3f"/><text y="-17" text-anchor="middle" font-size="16">🐟</text>`;
    setPos(bowl, dishX, sp().ground);
    propsLayer.append(bowl);
  }
  const d: 1 | -1 = dishX > v.x ? 1 : -1;
  await v.moveTo(dishX - d * v.reach() * 0.8, sp().speed * 1.4);
  v.face(d);
  v.flag('eating', true);
  const icon = sp().actions.find((x) => x.key === 'feed')!.icon;
  for (let i = 0; i < 3; i++) setTimeout(() => floatText(v.mouth().x, v.mouth().y, icon), i * 600);
  await wait(2200);
  v.flag('eating', false);
  change(p, { food: 35, fun: 3 });
  v.say(say('feedEnd'));
  if (bowl) {
    bowl.querySelector('text')?.remove();
    setTimeout(() => {
      bowl!.style.opacity = '0';
      setTimeout(() => bowl!.remove(), 400);
    }, 600);
  }
  endAction(a);
}

function petIt(a: Actor): void {
  if (a.petCooldown > 0) return;
  a.petCooldown = 0.6;
  const p = a.pet;
  // cats aren't always in the mood
  if (p.species === 'cat' && !p.asleep && !a.busy && Math.random() < (p.fun < 25 ? 0.5 : 0.12)) {
    a.view.say(sayAs('cat', 'swat'));
    floatText(a.view.head().x, a.view.head().y, '💢', 'float', 1400, a.fx);
    return renderPanel();
  }
  hearts(a, p.asleep ? 1 : 3);
  change(p, { fun: p.asleep ? 2 : 6 });
  if (!a.busy && !p.asleep && Math.random() < 0.5) a.view.say(sayAs(p.species, 'petted'));
  if (active) renderPanel();
}

async function toggleSleep(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.asleep) {
    p.asleep = false;
    if (p.energy < 40) change(p, { fun: -5 });
    v.say(say('wake'));
    persist();
    renderPanel();
    startAction(a);
    await getDown(a);
    return endAction(a);
  }
  if (p.energy > (isNight() ? 97 : 80)) return v.say(say('notSleepy'));
  startAction(a);
  await getDown(a);
  v.say(say('sleep'), 1400);
  if (p.species === 'cat') {
    const slot = actors.filter((x) => x.spot === 'couch').length;
    await v.moveTo(sp().minX + slot * 25, sp().speed);
    await hop(a, COUCH_LIFT, 75 + slot * 60);
    a.spot = 'couch';
  } else if (p.species === 'gerbil') {
    await v.moveTo(GERBIL_HOUSE + 10, sp().speed);
    await wait(400);
    v.setHidden(true);
    a.spot = 'house';
  }
  p.asleep = true;
  endAction(a);
}

// ---- cats

async function featherPlay(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.energy < 15) return v.say(say('tooTired'));
  startAction(a);
  await getDown(a);
  const g = svg('g', {});
  const string = svg('path', { stroke: '#6b5a4a', 'stroke-width': 1.5, fill: 'none' });
  const feather = svg('text', { 'text-anchor': 'middle', 'font-size': 28 });
  feather.textContent = '🪶';
  g.append(string, feather);
  propsLayer.append(g);
  const put = (x: number, y: number) => {
    string.setAttribute('d', `M${x} 0 L${x} ${y - 20}`);
    feather.setAttribute('x', String(x));
    feather.setAttribute('y', String(y));
  };
  v.say(say('playStart'), 1300);
  let hits = 0;
  for (let round = 0; round < 3 && alive(a); round++) {
    const dir: 1 | -1 = v.x < 400 ? 1 : -1;
    const fx0 = clamp(v.x + dir * rand(130, 200), sp().minX, sp().maxX);
    // the feather dances while the cat crouches and wiggles
    v.face(dir);
    v.flag('crouch', true);
    await tween(1100, (t) => put(fx0 + Math.sin(t * 12) * 10, sp().ground - 12 - Math.abs(Math.sin(t * 9)) * 22));
    v.flag('crouch', false);
    const hit = Math.random() < 0.55;
    const startX = v.x;
    const landX = fx0 - dir * v.reach() * 0.6;
    await tween(420, (t) => {
      v.x = lerp(startX, landX, t);
      v.lift = Math.sin(Math.PI * t) * 70;
      if (!hit) put(fx0, sp().ground - 12 - t * 120); // whisked away
    });
    v.lift = 0;
    if (hit) {
      hits++;
      p.caught++;
      sparkle(fx0, sp().ground - 40, 3, 25);
      v.say(say('pounceHit'), 1100);
    } else {
      p.missed++;
      v.say(say('pounceMiss'), 1100);
    }
    await wait(700);
  }
  g.remove();
  change(p, { fun: 16 + hits * 3, energy: -10, food: -4 });
  hearts(a, 2);
  v.say(say('playEnd'));
  endAction(a);
}

async function groom(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.hygiene > 92) return v.say(say('groomAlready'));
  startAction(a);
  v.say(say('groomStart'), 1300);
  const brush = svg('text', { 'text-anchor': 'middle', 'font-size': 26 });
  brush.textContent = '🪮';
  fx.append(brush);
  const y = sp().ground - v.lift - 62 * v.size;
  await tween(2400, (t) => {
    brush.setAttribute('x', String(v.x + Math.sin(t * Math.PI * 6) * 30 * v.size));
    brush.setAttribute('y', String(y));
  });
  brush.remove();
  sparkle(v.x, y, 5, 40);
  p.hygiene = 100;
  change(p, { fun: 4 });
  hearts(a, 2);
  v.say(say('groomEnd'));
  endAction(a);
}

async function scratchPost(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.energy < 10) return v.say(say('tooTired'));
  startAction(a);
  await getDown(a);
  await v.moveTo(sp().maxX, sp().speed * 1.3);
  v.face(1);
  v.flag('scratching', true);
  v.say(say('scratch'), 1800);
  for (let i = 0; i < 6; i++) setTimeout(() => floatText(705 + rand(-8, 8), 280 + rand(-30, 20), pick(['〰️', '✨'])), i * 250);
  await wait(2000);
  v.flag('scratching', false);
  change(p, { fun: 12, energy: -4 });
  endAction(a);
}

function placeCup(): void {
  if (active !== 'cat' || cup) return;
  cup = svg('g', {});
  cup.innerHTML = `<path d="M-8 -18 H8 L6 0 H-6 Z" fill="#4f86f7"/><path d="M8 -14 q 7 1 5 8 q -2 4 -6 3" fill="none" stroke="#4f86f7" stroke-width="2.5"/>`;
  setPos(cup, SHELF.cupX, SHELF.y);
  propsLayer.append(cup);
}

/** Jump on the shelf and knock the cup off. Classic. */
async function mischief(a: Actor): Promise<void> {
  const v = a.view;
  if (!cup) return;
  startAction(a);
  await v.moveTo(SHELF.x - 30, sp().speed);
  await hop(a, SHELF.lift, SHELF.x);
  a.spot = 'shelf';
  v.face(1);
  await wait(700);
  v.say('…', 900);
  await wait(900);
  const c = cup;
  cup = null;
  v.flag('eating', true); // paw-ish head bob
  await wait(300);
  v.flag('eating', false);
  if (c && alive(a)) {
    await tween(650, (t) => setPos(c, lerp(SHELF.cupX, SHELF.cupX + 70, t), SHELF.y + (sp().ground - SHELF.y) * t * t, t * 200));
    c.remove();
    floatText(SHELF.cupX + 70, sp().ground - 20, '💥', 'float', 1200);
    v.say(say('mischief'));
  }
  clearTimeout(cupTimer);
  cupTimer = window.setTimeout(placeCup, 45_000);
  await wait(1200);
  await hop(a, 0, SHELF.x + 60);
  a.spot = null;
  change(a.pet, { fun: 8 });
  endAction(a);
}

async function windowWatch(a: Actor): Promise<void> {
  const v = a.view;
  startAction(a);
  await v.moveTo(SILL.x - 40, sp().speed);
  await hop(a, SILL.lift, SILL.x);
  a.spot = 'sill';
  v.face(1);
  await wait(1200);
  if (alive(a)) v.say(say('window'), 2200);
  await wait(3200);
  await hop(a, 0, SILL.x - 60);
  a.spot = null;
  change(a.pet, { fun: 5 });
  endAction(a);
}

// ---- parrots

async function teach(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.energy < 10) return v.say(say('tooTired'));
  startAction(a);
  v.say(say('teachStart'), 1100);
  await wait(1300);
  const unknown = PARROT_WORDS.filter((w) => !p.words.includes(w));
  if (!unknown.length) {
    v.say(say('teachAll'));
  } else {
    const word = pick(unknown);
    const smart = SPECIES.parrot.variants[p.variant]?.smart ?? 0.45;
    if (Math.random() < smart) {
      p.words.push(word);
      v.say(word.replace('{name}', p.name), 2200);
      sparkle(v.head().x, v.head().y, 4, 30);
      toast(`🦜 ${p.name} learned to say “${word.replace('{name}', p.name)}”!`);
    } else {
      v.say(say('teachFail'));
    }
  }
  change(p, { fun: 8, energy: -4 });
  await wait(1200);
  endAction(a);
}

async function fly(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.energy < 20) return v.say(say('tooTired'));
  startAction(a);
  v.say(say('flyStart'), 1100);
  v.flag('flying', true);
  const x0 = v.x;
  const x1 = rand(sp().minX, sp().maxX);
  let lastX = x0;
  await tween(3200, (t) => {
    const x = clamp(lerp(x0, x1, t) + Math.sin(t * Math.PI * 2) * 240, 60, 740);
    v.lift = Math.sin(Math.PI * t) * 150 + Math.sin(t * Math.PI * 4) * 25 * Math.sin(Math.PI * t);
    if (Math.abs(x - lastX) > 0.5) v.face(x > lastX ? 1 : -1);
    v.x = lastX = x;
  });
  v.lift = 0;
  v.flag('flying', false);
  change(p, { fun: 18, energy: -10, food: -4 });
  hearts(a, 2);
  v.say(say('flyEnd'));
  endAction(a);
}

async function mist(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.hygiene > 92) return v.say(say('mistAlready'));
  startAction(a);
  v.say(say('mistStart'), 1300);
  v.flag('fluffed', true);
  for (let i = 0; i < 22; i++) {
    setTimeout(() => {
      const drop = svg('circle', { class: 'drop', cx: v.x + rand(-30, 30), cy: sp().ground - rand(30, 110), r: rand(2, 3.5) });
      drop.style.setProperty('--dx', `${rand(-20, 20)}px`);
      drop.style.setProperty('--dy', `${rand(20, 50)}px`);
      fx.append(drop);
      setTimeout(() => drop.remove(), 850);
    }, i * 80);
  }
  await wait(1900);
  v.flag('flapping', true);
  await wait(900);
  v.flag('flapping', false);
  v.flag('fluffed', false);
  p.hygiene = 100;
  change(p, { fun: 5 });
  v.say(say('mistEnd'));
  endAction(a);
}

// ---- gerbils

async function wheelRun(a: Actor, solo = false): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.energy < 15) return v.say(say('tooTired'));
  if (actors.some((x) => x !== a && x.busy && Math.abs(x.view.x - WHEEL.x) < 5)) return v.say('Someone’s on the wheel!');
  startAction(a);
  await getDown(a);
  if (!solo) v.say(say('wheelStart'), 1100);
  await v.moveTo(WHEEL.x - 60, sp().speed * 1.6);
  await hop(a, WHEEL.lift, WHEEL.x, 350);
  v.face(1);
  v.flag('wheeling', true);
  const wheel = home.querySelector('.wheel-spin');
  wheel?.classList.add('on');
  const ms = solo ? 2500 : 4200;
  await wait(ms);
  wheel?.classList.remove('on');
  v.flag('wheeling', false);
  const before = p.wheel;
  p.wheel += (ms / 1000) * rand(18, 30);
  await hop(a, 0, WHEEL.x - 80, 350);
  if (Math.floor(p.wheel / 1000) > Math.floor(before / 1000)) toast(`🎡 ${p.name} has run ${Math.floor(p.wheel / 1000)} km on the wheel!`);
  change(p, solo ? { fun: 6, energy: -4 } : { fun: 18, energy: -12, food: -5 });
  if (!solo) v.say(say('wheelEnd'));
  endAction(a);
}

async function tunnel(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.energy < 10) return v.say(say('tooTired'));
  startAction(a);
  await getDown(a);
  v.say(say('tunnelStart'), 1100);
  await v.moveTo(TUBE.from - 30, sp().speed * 1.5);
  v.face(1);
  await tween(1500, (t) => {
    v.x = lerp(TUBE.from, TUBE.to, t);
    v.lift = Math.sin(Math.PI * t) * TUBE.height;
  });
  v.lift = 0;
  await v.moveTo(TUBE.to + 40, sp().speed);
  p.tunnels++;
  change(p, { fun: 14, energy: -6 });
  v.say(say('tunnelEnd'));
  hearts(a, 2);
  endAction(a);
}

async function cleanTank(a: Actor): Promise<void> {
  const { pet: p, view: v } = a;
  if (p.hygiene > 92) return v.say(say('cleanAlready'));
  startAction(a);
  v.say(say('cleanStart'), 1400);
  const sponge = svg('text', { 'text-anchor': 'middle', 'font-size': 30 });
  sponge.textContent = '🧽';
  fx.append(sponge);
  await tween(2400, (t) => {
    sponge.setAttribute('x', String(lerp(70, 730, t)));
    sponge.setAttribute('y', String(330 + Math.sin(t * Math.PI * 10) * 6));
    if (Math.random() < 0.15) floatText(lerp(70, 730, t), 320, '✨', 'float', 900);
  });
  sponge.remove();
  for (const x of actors) x.pet.hygiene = 100; // they all share the tank
  change(p, { fun: 4 });
  v.say(say('cleanEnd'));
  endAction(a);
}

// ---------------------------------------------------------------- idle life

const isFree = (a: Actor) => !a.busy && !a.pet.asleep;

function updateIdle(a: Actor, dt: number): void {
  const { pet: p, view: v } = a;
  if (!isFree(a) || v.moving) return;
  a.idleIn -= dt;
  if (a.idleIn > 0) return;
  const tired = p.energy < 30;
  a.idleIn = rand(3, 7) * (tired ? 2 : 1);

  const need = topNeed(p);
  const friends = actors.filter((o) => o !== a && isFree(o) && !o.spot);
  const r = Math.random();
  if (need && r < 0.25) return v.say(say(`need${need[0].toUpperCase()}${need.slice(1)}`));
  if (a.spot) return void getDown(a);
  if (friends.length && !tired && r < 0.38) return void socialize(a, pick(friends));
  if (p.species === 'cat' && world.dogsInside.length && r < 0.48) return v.say(say('dogGuest', { friend: pick(world.dogsInside) }));
  if (r < 0.62) {
    const fast = p.species === 'gerbil' && Math.random() < 0.5;
    return void v.moveTo(rand(sp().minX, sp().maxX), sp().speed * (fast ? 1.8 : tired ? 0.6 : 1));
  }
  if (r < 0.85 && !tired) return speciesIdle(a);
  if (p.species === 'parrot' && p.words.length && Math.random() < 0.6) v.say(pick(p.words).replace('{name}', p.name));
  else v.say(say('idle'));
}

function speciesIdle(a: Actor): void {
  const v = a.view;
  const r = Math.random();
  if (a.pet.species === 'cat') {
    if (r < 0.3) void windowWatch(a);
    else if (r < 0.6) {
      v.flag('eating', true); // licking its fur
      v.say('*licks paw*', 1400);
      change(a.pet, { hygiene: 3 });
      setTimeout(() => v.flag('eating', false), 1600);
    } else if (r < 0.8 && cup) void mischief(a);
    else void zoomies(a);
  } else if (a.pet.species === 'parrot') {
    v.flag('flapping', true);
    setTimeout(() => v.flag('flapping', false), 1100);
    if (r < 0.5) v.say(a.pet.words.length ? pick(a.pet.words).replace('{name}', a.pet.name) : say('idle'), 1600);
  } else {
    if (r < 0.4) {
      v.flag('standing', true);
      setTimeout(() => v.flag('standing', false), 1600);
    } else if (r < 0.75) {
      v.flag('digging', true);
      for (let i = 0; i < 8; i++) {
        setTimeout(() => {
          const bit = svg('circle', { class: 'drop dirtbit', cx: v.x - v.dir * 20, cy: sp().ground - 4, r: rand(1.5, 3) });
          bit.style.setProperty('--dx', `${-v.dir * rand(20, 50)}px`);
          bit.style.setProperty('--dy', `${-rand(10, 35)}px`);
          fx.append(bit);
          setTimeout(() => bit.remove(), 850);
        }, i * 120);
      }
      setTimeout(() => v.flag('digging', false), 1100);
    } else void wheelRun(a, true);
  }
}

async function zoomies(a: Actor): Promise<void> {
  startAction(a);
  a.view.say('*zoomies*', 1200);
  for (let i = 0; i < 3 && alive(a); i++) await a.view.moveTo(i % 2 ? sp().minX : sp().maxX, sp().speed * 3);
  change(a.pet, { fun: 6, energy: -3 });
  endAction(a);
}

async function socialize(a: Actor, o: Actor): Promise<void> {
  const side: 1 | -1 = a.view.x < o.view.x ? -1 : 1;
  const gap = a.view.reach() + o.view.reach() - 6 * a.view.size;
  let tx = o.view.x + side * gap;
  if (tx < sp().minX - 30 || tx > sp().maxX + 30) tx = o.view.x - side * gap;
  await a.view.moveTo(tx);
  if (!isFree(a) || !isFree(o) || a.view.moving || Math.abs(a.view.x - tx) > 1 || o.spot) return;
  const dir: 1 | -1 = o.view.x > a.view.x ? 1 : -1;
  a.view.face(dir);
  o.view.stop();
  o.view.face(dir === 1 ? -1 : 1);
  o.idleIn = 3;
  a.view.say(say('social', { friend: o.pet.name }), 1500);
  await wait(900);
  if (!isFree(o)) return;
  o.view.say(say('social', { friend: a.pet.name }), 1500);
  change(a.pet, { fun: 5 });
  change(o.pet, { fun: 5 });
  await wait(600);
  hearts(a, 1);
  hearts(o, 1);
}

/** What visitors get up to in the yard. */
function visitorIdle(a: Actor, dt: number): void {
  const { pet: p, view: v } = a;
  if (a.busy || p.asleep || v.moving) return;
  a.idleIn -= dt;
  if (a.idleIn > 0) return;
  a.idleIn = rand(2.5, 6);
  const s = SPECIES[p.species];
  const r = Math.random();
  if (world.dogsInYard.length && r < 0.22) {
    v.say(sayAs(p.species, 'yardDog', { friend: pick(world.dogsInYard) }));
  } else if (r < 0.62) {
    void v.moveTo(rand(YARD.minX, YARD.maxX), s.speed * (p.species === 'gerbil' ? 0.7 : 1));
  } else if (p.species === 'parrot' && r < 0.78 && p.energy > 25) {
    void yardFlight(a);
  } else if (p.species === 'cat' && r < 0.78) {
    void bugPounce(a);
  } else if (p.species === 'parrot' && p.words.length && Math.random() < 0.5) {
    v.say(pick(p.words).replace('{name}', p.name));
  } else {
    v.say(sayAs(p.species, 'yard'));
  }
}

async function yardFlight(a: Actor): Promise<void> {
  const v = a.view;
  a.busy = true;
  v.flag('flying', true);
  const x0 = v.x;
  const x1 = rand(YARD.minX, YARD.maxX);
  let lastX = x0;
  await tween(2600, (t) => {
    const x = clamp(lerp(x0, x1, t) + Math.sin(t * Math.PI * 2) * 160, 40, 760);
    v.lift = Math.sin(Math.PI * t) * 180;
    if (Math.abs(x - lastX) > 0.5) v.face(x > lastX ? 1 : -1);
    v.x = lastX = x;
  });
  v.lift = 0;
  v.flag('flying', false);
  change(a.pet, { fun: 8, energy: -3 });
  a.busy = false;
}

async function bugPounce(a: Actor): Promise<void> {
  const v = a.view;
  a.busy = true;
  v.say('*stalks a bug*', 1200);
  v.flag('crouch', true);
  await wait(1000);
  v.flag('crouch', false);
  const x0 = v.x;
  const x1 = clamp(x0 + v.dir * 70, YARD.minX, YARD.maxX);
  await tween(400, (t) => {
    v.x = lerp(x0, x1, t);
    v.lift = Math.sin(Math.PI * t) * 45;
  });
  v.lift = 0;
  floatText(v.head().x, v.head().y, pick(['🦋', '🐞', '💨']), 'float', 1400, a.fx);
  change(a.pet, { fun: 6 });
  a.busy = false;
}

// ---------------------------------------------------------------- UI

function formatAge(ms: number): string {
  const mins = Math.floor(ms / 60000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  if (d > 0) return `${d}d ${h}h old`;
  if (h > 0) return `${h}h ${mins % 60}m old`;
  return `${mins % 60}m old`;
}

function renderRoster(): void {
  roster.innerHTML = '';
  if (!active) return;
  for (const a of family()) {
    const chip = document.createElement('button');
    chip.dataset.id = a.pet.id;
    chip.className = a === current() ? 'active' : '';
    chip.innerHTML = `<span class="mood"></span><span class="who"><b></b><small></small></span><i class="alert"></i>`;
    chip.querySelector('b')!.textContent = a.pet.name;
    chip.querySelector('small')!.textContent = a.visitor ? '🌳 In the yard' : sp().variants[a.pet.variant]?.label ?? sp().label;
    chip.onclick = () => select(a);
    roster.append(chip);
  }
  const add = document.createElement('button');
  add.className = 'add';
  add.textContent = `＋ Adopt a ${sp().label.toLowerCase()}`;
  add.disabled = family().length >= MAX_PER_SPECIES;
  add.title = add.disabled ? `You can have up to ${MAX_PER_SPECIES} ${sp().plural.toLowerCase()}` : '';
  add.onclick = openAdopt;
  roster.append(add);
  updateRoster();
}

function updateRoster(): void {
  for (const a of family()) {
    const chip = roster.querySelector<HTMLElement>(`[data-id="${a.pet.id}"]`);
    if (!chip) continue;
    chip.querySelector('.mood')!.textContent = a.pet.asleep ? '😴' : MOOD_ICONS[moodOf(a.pet)];
    const need = topNeed(a.pet);
    chip.querySelector('.alert')!.classList.toggle('on', need !== null);
    chip.title = need ? `${a.pet.name} needs attention (${need})` : a.pet.name;
  }
}

function buildActions(): void {
  actionsEl.innerHTML = '';
  for (const act of sp().actions) {
    const b = document.createElement('button');
    b.dataset.cAction = act.key;
    b.innerHTML = `${act.icon}<span>${act.label}</span>`;
    b.onclick = () => void run(act.key);
    actionsEl.append(b);
  }
  const place = document.createElement('button');
  place.dataset.cAction = 'place';
  place.className = 'together-btn';
  place.onclick = () => void run('place');
  actionsEl.append(place);
}

function renderSpecial(a: Actor | null): void {
  const box = $('#c-special');
  const title = $('#c-special-title');
  if (!a) {
    title.textContent = '';
    box.innerHTML = '';
    return;
  }
  const p = a.pet;
  if (p.species === 'cat') {
    title.textContent = 'Hunting';
    const tries = p.caught + p.missed;
    box.innerHTML = `<div class="special-row"><span>🪶 Feathers caught</span><b>${p.caught}</b></div>
      <div class="special-row"><span>🎯 Pounce accuracy</span><b>${tries ? Math.round((p.caught / tries) * 100) : 0}%</b></div>
      <div class="record">Play with the feather to sharpen ${p.name}'s hunting.</div>`;
  } else if (p.species === 'parrot') {
    title.textContent = `Vocabulary · ${p.words.length} of ${PARROT_WORDS.length} words`;
    const key = p.words.join('|');
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      box.innerHTML = p.words.length
        ? `<div class="word-list">${p.words.map((w, i) => `<button type="button" class="word" data-word="${i}" title="Ask ${p.name} to say it">🔊 ${w.replace('{name}', p.name)}</button>`).join('')}</div>`
        : `<div class="record">No words yet. Press “Teach word” and ${p.name} might pick one up!</div>`;
    }
    return;
  } else {
    title.textContent = 'Exercise';
    const km = p.wheel >= 1000 ? `${(p.wheel / 1000).toFixed(2)} km` : `${Math.round(p.wheel)} m`;
    box.innerHTML = `<div class="special-row"><span>🎡 Wheel distance</span><b>${km}</b></div>
      <div class="special-row"><span>🕳️ Tunnel runs</span><b>${p.tunnels}</b></div>`;
  }
  box.dataset.key = '';
}

function renderPanel(): void {
  if (!active) return;
  const a = current();
  const s = sp();
  $('#c-empty').classList.toggle('hidden', !!a);
  if (!a) {
    $('#c-name').textContent = `No ${s.plural.toLowerCase()} yet`;
    $('#c-variant').textContent = s.label;
    $('#c-blurb').textContent = s.blurb;
    $('#c-age').textContent = '';
    $('#c-rehome').textContent = '';
    actionsEl.querySelectorAll('button').forEach((b) => (b.disabled = true));
    renderSpecial(null);
    return;
  }
  const p = a.pet;
  for (const [k, { fill, val }] of statEls) {
    fill.style.width = `${p[k]}%`;
    fill.classList.toggle('mid', p[k] < 60 && p[k] >= 30);
    fill.classList.toggle('low', p[k] < 30);
    val.textContent = String(Math.round(p[k]));
  }
  $('#c-name').textContent = p.name;
  $('#c-variant').textContent = s.variants[p.variant]?.label ?? s.label;
  $('#c-blurb').textContent = a.visitor ? `🌳 Out in the yard with the dogs (🐶 Dogs tab)` : s.blurb;
  $('#c-age').textContent = formatAge(Date.now() - p.bornAt);
  if (!$('#c-rehome').classList.contains('confirm')) $('#c-rehome').textContent = `Find a new home for ${p.name}`;
  actionsEl.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const act = b.dataset.cAction;
    b.disabled = a.visitor ? act !== 'place' : a.busy && act !== 'pet';
    if (act === 'place') {
      const html = a.visitor
        ? '🏠<span>Bring inside</span>'
        : `🌳<span>${p.species === 'gerbil' ? 'Ball time in the yard' : 'Take outside'}</span>`;
      if (b.innerHTML !== html) b.innerHTML = html;
    }
    if (b.dataset.cAction === 'sleep') {
      const act = s.actions.find((x) => x.key === 'sleep')!;
      const html = p.asleep ? '☀️<span>Wake up</span>' : `${act.icon}<span>${act.label}</span>`;
      if (b.innerHTML !== html) b.innerHTML = html;
    }
  });
  renderSpecial(a);
  document.title = `${p.name} · Pup Simulator`;
}

function renderPets(): void {
  for (const a of [...actors, ...visitors]) {
    const p = a.pet;
    a.view.flag('sleeping', p.asleep);
    a.view.flag('dirty', p.hygiene < 30);
    const need = topNeed(p);
    a.view.showNeed(need && !a.busy && !a.view.speaking && !p.asleep ? NEED_ICONS[need] : null);
  }
  if (!active) return;
  updateRoster();
  renderPanel();
}

function renderRoom(): void {
  const sky = skyNow();
  $('#c-sky-top').setAttribute('stop-color', sky.top);
  $('#c-sky-bot').setAttribute('stop-color', sky.bot);
  // indoors the lights are on, so night is a bit less dark
  $('#c-shade').setAttribute('opacity', (sky.shade * 0.7).toFixed(3));
  $('#c-clock').textContent = clockText();
}

// ---------------------------------------------------------------- adoption

const adoptModal = $('#c-adopt');
const preview = $<SVGSVGElement>('#c-adopt-preview');
const nameInput = $<HTMLInputElement>('#c-name-input');
let candidate = 0;

function rollCandidate(): void {
  const s = sp();
  let next = Math.floor(Math.random() * s.variants.length);
  if (s.variants.length > 1) while (next === candidate) next = Math.floor(Math.random() * s.variants.length);
  candidate = next;
  const v = s.variants[candidate];
  const g = svg('g', { class: `crit ${s.key}` });
  const fit = { cat: 'translate(0 10) scale(1.5)', parrot: 'translate(0 -22) scale(1.25)', gerbil: 'translate(30 -30) scale(2.4)' };
  const inner = svg('g', { transform: fit[s.key] });
  inner.innerHTML = critterMarkup(s.key, v);
  g.append(inner);
  preview.replaceChildren(g);
  $('#c-adopt-title').textContent = `A ${v.label.toLowerCase()} ${s.label.toLowerCase()} needs a home!`;
  $('#c-adopt-blurb').textContent = s.blurb;
}

function openAdopt(): void {
  if (!active) return;
  rollCandidate();
  const taken = pets.map((p) => p.name);
  const free = sp().names.filter((n) => !taken.includes(n));
  nameInput.value = pick(free.length ? free : sp().names);
  adoptModal.classList.remove('hidden');
  nameInput.select();
}

function adopt(): void {
  if (!active) return;
  const name = nameInput.value.trim() || pick(sp().names);
  const p = createCritter(active, name, candidate);
  pets.push(p);
  const a = addActor(p, rand(sp().minX + 40, sp().maxX - 40));
  adoptModal.classList.add('hidden');
  $('#c-empty').classList.add('hidden');
  select(a);
  setTimeout(() => a.view.say(say('hello', { name }), 2500), 300);
  if (actors.length > 1) toast(`${sp().emoji} ${name} joined the family!`);
}

// ---------------------------------------------------------------- showing a species

export function showSpecies(species: SpeciesKey): void {
  hideSpecies();
  active = species;
  app.dataset.species = species;
  home.innerHTML = HOMES[species].back;
  front.innerHTML = HOMES[species].front;
  const s = SPECIES[species];
  const mine = pets.filter((p) => p.species === species && p.place !== 'yard');
  mine.forEach((p, i) => addActor(p, s.minX + ((s.maxX - s.minX) / mine.length) * (i + 0.5)));
  if (species === 'cat') placeCup();
  buildActions();
  const a = current();
  if (a) select(a);
  else renderRoster();
  renderRoom();
  renderPets();
  // offer a first pet once per visit
  if (!family().length && !offeredAdopt.has(species)) {
    offeredAdopt.add(species);
    openAdopt();
  }
}

export function hideSpecies(): void {
  for (const a of actors) a.view.destroy();
  actors = [];
  clearTimeout(cupTimer);
  cup = null;
  propsLayer.innerHTML = '';
  fx.innerHTML = '';
  adoptModal.classList.add('hidden');
  active = null;
}

// ---------------------------------------------------------------- loop & wiring

let lastFrame = performance.now();
let uiIn = 0;

function frame(now: number): void {
  const realDt = (now - lastFrame) / 1000;
  const dt = Math.min(0.1, realDt);
  lastFrame = now;

  // every pet lives on, seen or not
  for (const p of pets) {
    const a = actors.find((x) => x.pet === p) ?? visitors.find((x) => x.pet === p);
    const wasAsleep = p.asleep;
    simulate(p, realDt * SPEED);
    p.lastUpdate = Date.now();
    if (!a) continue;
    if (!wasAsleep && p.asleep) {
      a.view.stop();
      toast(`😴 ${p.name} was exhausted and fell asleep.`);
    } else if (wasAsleep && !p.asleep) {
      a.view.say(sayAs(p.species, 'wake'));
      void getDown(a);
    }
  }

  // visitors in the yard
  world.yardCritters = visitors.map((v) => ({ name: v.pet.name, species: v.pet.species }));
  world.catsHome = active === 'cat' ? actors.map((x) => x.pet.name) : [];
  for (const a of visitors) {
    a.petCooldown = Math.max(0, a.petCooldown - dt);
    a.view.setHidden(world.yardHidden);
    visitorIdle(a, dt);
    if (a.pet.asleep && !world.yardHidden) {
      a.zzzIn -= dt;
      if (a.zzzIn <= 0) {
        a.zzzIn = 1.4;
        const h = a.view.head();
        floatText(h.x, h.y + 10, 'z', 'zzz', 2400, a.fx);
      }
    }
    a.view.update(dt);
  }
  if (!active) {
    uiIn -= dt;
    if (uiIn <= 0) {
      uiIn = 0.25;
      renderPets();
    }
  }

  for (const a of actors) {
    a.petCooldown = Math.max(0, a.petCooldown - dt);
    updateIdle(a, dt);
    if (a.pet.asleep) {
      a.zzzIn -= dt;
      if (a.zzzIn <= 0) {
        a.zzzIn = 1.4;
        const h = a.spot === 'house' ? { x: GERBIL_HOUSE + 10, y: 250 } : a.view.head();
        floatText(h.x, h.y + 10, 'z', 'zzz', 2400);
      }
    }
    a.view.update(dt);
  }

  uiIn -= dt;
  if (uiIn <= 0 && active) {
    uiIn = 0.25;
    renderPets();
    renderRoom();
  }
  requestAnimationFrame(frame);
}

export function initCritters(): void {
  load();
  pets.filter((p) => p.place === 'yard').forEach((p, i) => addVisitor(p, YARD.minX + 60 + i * 90));
  $<HTMLFormElement>('#c-adopt-form').onsubmit = (e) => {
    e.preventDefault();
    adopt();
  };
  $('#c-reroll').onclick = rollCandidate;
  $('#c-adopt-cancel').onclick = () => adoptModal.classList.add('hidden');
  $('#c-empty-adopt').onclick = openAdopt;
  // click a learned word and the parrot says it
  $('#c-special').addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('.word');
    const a = current();
    if (!btn || !a || a.pet.species !== 'parrot') return;
    const word = a.pet.words[Number(btn.dataset.word)];
    if (!word) return;
    if (a.pet.asleep) return a.view.say('Zzz… 💤');
    a.view.say(word.replace('{name}', a.pet.name), 2000);
    a.view.flag('flapping', true);
    setTimeout(() => a.view.flag('flapping', false), 700);
  });

  const rehome = $<HTMLButtonElement>('#c-rehome');
  let confirmTimer = 0;
  rehome.onclick = () => {
    const a = current();
    if (!a) return;
    if (!rehome.classList.contains('confirm')) {
      rehome.classList.add('confirm');
      rehome.textContent = `Click again to say goodbye to ${a.pet.name}`;
      confirmTimer = window.setTimeout(() => rehome.classList.remove('confirm'), 3000);
      return;
    }
    clearTimeout(confirmTimer);
    rehome.classList.remove('confirm');
    toast(`💌 ${a.pet.name} went to a loving new home.`);
    a.view.destroy();
    actors = actors.filter((x) => x !== a);
    visitors = visitors.filter((x) => x !== a);
    pets = pets.filter((p) => p !== a.pet);
    const next = family()[0];
    if (next) select(next);
    else {
      renderRoster();
      renderPanel();
      persist();
    }
  };

  setInterval(persist, 5000);
  document.addEventListener('visibilitychange', persist);
  requestAnimationFrame(frame);
}
