// Athletic tricks: what each one costs, how hard it is, and what unlocks it.
import type { LineKey } from './lines';

export type TrickKey = 'jump' | 'backflip' | 'spin' | 'roll' | 'frontflip' | 'handstand' | 'double';

export interface Trick {
  label: string;
  icon: string;
  /** CSS animation class on the dog's flip group, and how long it runs. */
  anim: string;
  ms: number;
  /** Skill a dog starts with, and how much each attempt teaches (before breed traits). */
  start: number;
  learn: number;
  energy: number;
  fun: number;
  /** Special shout before trying it (sometimes used instead of a generic line). */
  shout: LineKey;
  /** Skill needed in other tricks before this one can be tried. */
  unlock?: Partial<Record<TrickKey, number>>;
}

export const TRICKS: Record<TrickKey, Trick> = {
  jump: { label: 'High jump', icon: '🦘', anim: 'highjump', ms: 950, start: 30, learn: 4, energy: 8, fun: 8, shout: 'shoutJump' },
  backflip: { label: 'Backflip', icon: '🤸', anim: 'backflip', ms: 950, start: 10, learn: 3, energy: 12, fun: 12, shout: 'shoutBackflip' },
  spin: { label: 'Tornado spin', icon: '🌪️', anim: 'spin', ms: 1100, start: 10, learn: 3, energy: 10, fun: 12, shout: 'shoutSpin', unlock: { jump: 50 } },
  roll: { label: 'Barrel roll', icon: '🛢️', anim: 'roll', ms: 1100, start: 10, learn: 3, energy: 12, fun: 14, shout: 'shoutRoll', unlock: { backflip: 35 } },
  frontflip: { label: 'Front flip', icon: '🔄', anim: 'frontflip', ms: 950, start: 8, learn: 2.5, energy: 14, fun: 15, shout: 'shoutFront', unlock: { backflip: 60 } },
  handstand: { label: 'Handstand', icon: '🙃', anim: 'handstand', ms: 2400, start: 8, learn: 2.5, energy: 12, fun: 15, shout: 'shoutHand', unlock: { roll: 50, spin: 40 } },
  double: { label: 'Double backflip', icon: '🌟', anim: 'double', ms: 1350, start: 3, learn: 2, energy: 18, fun: 22, shout: 'shoutDouble', unlock: { backflip: 85, frontflip: 50 } },
};

export const TRICK_KEYS = Object.keys(TRICKS) as TrickKey[];

export interface TrickRecord {
  skill: number;
  landed: number;
  flopped: number;
}

export type TrickBook = Partial<Record<TrickKey, TrickRecord>>;

/** A dog's record for a trick, created on first use. */
export function recordOf(book: TrickBook, key: TrickKey): TrickRecord {
  return (book[key] ??= { skill: TRICKS[key].start, landed: 0, flopped: 0 });
}

export function isUnlocked(book: TrickBook, key: TrickKey): boolean {
  const req = TRICKS[key].unlock ?? {};
  return (Object.entries(req) as [TrickKey, number][]).every(([k, need]) => recordOf(book, k).skill >= need);
}

/** "Backflip 35%, Tornado spin 40%" — what's still needed to unlock a trick. */
export function requirementText(book: TrickBook, key: TrickKey): string {
  const req = TRICKS[key].unlock ?? {};
  return (Object.entries(req) as [TrickKey, number][])
    .map(([k, need]) => `${TRICKS[k].label} ${need}%${recordOf(book, k).skill >= need ? ' ✓' : ''}`)
    .join(', ');
}

// ---------------------------------------------------------------- dexterity

/** At 100 dexterity, tricks cost this much less energy. */
const MAX_SAVING = 0.5;
const STARTER_TRICKS = TRICK_KEYS.filter((k) => !TRICKS[k].unlock).length;

/**
 * 0–100, from how many tricks a dog knows, how well it knows them and how many
 * it has landed. A brand-new dog starts at 0.
 */
export function dexterityOf(book: TrickBook): number {
  let mastery = 0;
  let unlocked = 0;
  let landed = 0;
  for (const k of TRICK_KEYS) {
    const t = TRICKS[k];
    const r = book[k];
    if (r) {
      mastery += (r.skill - t.start) / (100 - t.start);
      landed += r.landed;
    }
    if (isUnlocked(book, k)) unlocked++;
  }
  mastery /= TRICK_KEYS.length;
  const variety = (unlocked - STARTER_TRICKS) / (TRICK_KEYS.length - STARTER_TRICKS);
  const experience = 1 - Math.exp(-landed / 60);
  const dex = 100 * (0.45 * mastery + 0.3 * variety + 0.25 * experience);
  return Math.max(0, Math.min(100, dex));
}

/** How much less energy tricks cost, 0–0.5. */
export function energySaving(book: TrickBook): number {
  return (MAX_SAVING * dexterityOf(book)) / 100;
}

/** Energy a trick costs this dog, after its dexterity discount. */
export function energyCost(book: TrickBook, key: TrickKey): number {
  return Math.round(TRICKS[key].energy * (1 - energySaving(book)));
}
