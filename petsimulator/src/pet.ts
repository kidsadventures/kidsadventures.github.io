// Pet state, how it changes over time, and saving/loading.
import { type BreedKey, type CoatKey, BREEDS, traitsOf } from './breeds';
import { type TrickBook, type TrickKey, TRICKS } from './tricks';

export type StatKey = 'food' | 'energy' | 'fun' | 'hygiene' | 'health';
export type Mood = 'happy' | 'ok' | 'sad' | 'sick';
export type Stage = 'puppy' | 'adult' | 'senior';

export interface Pet {
  id: string;
  name: string;
  breed: BreedKey;
  coat: CoatKey;
  bornAt: number;
  lastUpdate: number;
  food: number;
  energy: number;
  fun: number;
  hygiene: number;
  health: number;
  asleep: boolean;
  tricks: TrickBook;
  /** The trick picked in the panel. */
  trick: TrickKey;
  /** Out in the yard (default) or visiting the living room. */
  place?: 'yard' | 'inside';
}

/** Older saves kept only backflip stats, in these fields. */
interface LegacyTricks {
  backflipSkill?: number;
  backflips?: number;
  flops?: number;
}

/** Bring a saved dog up to the current shape. */
function upgrade(d: Pet & LegacyTricks): Pet {
  if (!d.tricks) {
    d.tricks = {
      backflip: { skill: d.backflipSkill ?? TRICKS.backflip.start, landed: d.backflips ?? 0, flopped: d.flops ?? 0 },
    };
  }
  delete d.backflipSkill;
  delete d.backflips;
  delete d.flops;
  if (!(d.trick in TRICKS)) d.trick = 'backflip';
  return d;
}

export interface SaveData {
  version: 2;
  dogs: Pet[];
  selected: string | null;
  /** In-game time of day, in minutes since midnight. */
  clock?: number;
}

export const MAX_DOGS = 5;

/** How fast stats change, in points per hour of real time (before breed traits). */
const RATES = {
  food: 20,
  fun: 15,
  hygiene: 8,
  energyAwake: 10,
  energyAsleep: 45,
};

const HOUR = 3600;
const DAY_MS = 86_400_000;
const SAVE_KEY = 'pupsim.save.v2';
const OLD_SAVE_KEY = 'pupsim.save.v1';

const clamp = (v: number) => Math.max(0, Math.min(100, v));
const uid = () => Math.random().toString(36).slice(2, 10);

export function createPet(name: string, breed: BreedKey, coat: CoatKey): Pet {
  const now = Date.now();
  return {
    id: uid(),
    name,
    breed,
    coat,
    bornAt: now,
    lastUpdate: now,
    food: 80,
    energy: 85,
    fun: 70,
    hygiene: 90,
    health: 100,
    asleep: false,
    tricks: {},
    trick: 'backflip',
  };
}

/** Advance the pet by `seconds` of time. Works for one frame or a week away. */
export function simulate(p: Pet, seconds: number): void {
  let remaining = Math.min(seconds, 7 * 24 * HOUR);
  while (remaining > 0) {
    const dt = Math.min(remaining, 60);
    step(p, dt / HOUR);
    remaining -= dt;
  }
}

function step(p: Pet, h: number): void {
  const t = traitsOf(p.breed);
  p.food -= RATES.food * t.hunger * h * (p.asleep ? 0.5 : 1);
  p.fun -= RATES.fun * t.fun * h * (p.asleep ? 0.3 : 1);
  p.hygiene -= RATES.hygiene * t.hygiene * h;

  if (p.asleep) {
    p.energy += RATES.energyAsleep * h;
    if (p.energy >= 100) p.asleep = false; // wakes up fully rested
  } else {
    p.energy -= RATES.energyAwake * t.energy * h;
    if (p.energy <= 5) p.asleep = true; // passes out when exhausted
  }

  p.food = clamp(p.food);
  p.fun = clamp(p.fun);
  p.hygiene = clamp(p.hygiene);
  p.energy = clamp(p.energy);

  // Health falls while needs are neglected and recovers when they're met.
  const needs = [p.food, p.fun, p.hygiene, p.energy];
  const critical = needs.filter((v) => v < 10).length;
  if (critical > 0) p.health -= 6 * critical * t.hardy * h;
  else if (Math.min(...needs) >= 40) p.health += 8 * h;
  p.health = clamp(p.health);
}

export function change(p: Pet, delta: Partial<Record<StatKey, number>>): void {
  for (const [k, v] of Object.entries(delta) as [StatKey, number][]) {
    p[k] = clamp(p[k] + v);
  }
}

export function moodOf(p: Pet): Mood {
  if (p.health < 30) return 'sick';
  const low = Math.min(p.food, p.fun, p.hygiene, p.energy);
  if (low < 20) return 'sad';
  if (p.fun >= 65 && low >= 40) return 'happy';
  return 'ok';
}

/** The most urgent unmet need, if any. */
export function topNeed(p: Pet): StatKey | null {
  if (p.health < 40) return 'health';
  const candidates: StatKey[] = ['food', 'fun', 'hygiene'];
  if (!p.asleep) candidates.push('energy');
  let worst: StatKey | null = null;
  for (const k of candidates) {
    if (p[k] < 30 && (worst === null || p[k] < p[worst])) worst = k;
  }
  return worst;
}

export function stageOf(p: Pet, now = Date.now()): Stage {
  const days = (now - p.bornAt) / DAY_MS;
  if (days < 3) return 'puppy';
  if (days < 30) return 'adult';
  return 'senior';
}

export function load(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const data = JSON.parse(raw) as SaveData;
      if (data?.version === 2 && Array.isArray(data.dogs)) {
        data.dogs = data.dogs.filter((d) => d.breed in BREEDS).map(upgrade);
        return data;
      }
    }
    // Carry over a dog from the single-dog version as a mixed breed.
    const old = localStorage.getItem(OLD_SAVE_KEY);
    if (old) {
      const { version: _v, ...p } = JSON.parse(old) as Omit<Pet, 'id' | 'breed'> & LegacyTricks & { version: number };
      const pet = upgrade({ ...p, id: uid(), breed: 'mutt' } as Pet);
      return { version: 2, dogs: [pet], selected: pet.id };
    }
  } catch {
    /* corrupted save: start fresh */
  }
  return null;
}

export function save(data: SaveData): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  localStorage.removeItem(OLD_SAVE_KEY);
}
