// Breeds and coat colors. A breed sets the dog's shape, which coats it can have,
// and gameplay traits (multipliers; 1 = average dog).
import { pick } from './util';

export type CoatKey =
  | 'golden' | 'chocolate' | 'black' | 'cream' | 'dalmatian' | 'white' | 'grey'
  | 'red' | 'tricolor' | 'fawn' | 'apricot' | 'sable' | 'bw';

export interface CoatColors {
  label: string;
  coat: string;
  dark: string;
  muzzle: string;
  spot: string;
  eyeRing: string;
  saddle?: string;
}

export const COATS: Record<CoatKey, CoatColors> = {
  golden:    { label: 'Golden',      coat: '#e3a95c', dark: '#b97d34', muzzle: '#f6dcae', spot: '#b97d34', eyeRing: 'none' },
  chocolate: { label: 'Chocolate',   coat: '#8b5a3c', dark: '#5e3a24', muzzle: '#c49a77', spot: '#5e3a24', eyeRing: 'none' },
  black:     { label: 'Black',       coat: '#36363c', dark: '#1d1d21', muzzle: '#707078', spot: '#1d1d21', eyeRing: '#9a9aa3' },
  cream:     { label: 'Cream',       coat: '#f4e6c8', dark: '#d9c296', muzzle: '#fff6e3', spot: '#d9c296', eyeRing: 'none' },
  dalmatian: { label: 'Spotty',      coat: '#fafafa', dark: '#d6d6d6', muzzle: '#ffffff', spot: '#222222', eyeRing: 'none' },
  white:     { label: 'White',       coat: '#f7f5f0', dark: '#e0dbd0', muzzle: '#ffffff', spot: '#e0dbd0', eyeRing: 'none' },
  grey:      { label: 'Grey & white', coat: '#8d939c', dark: '#5f646c', muzzle: '#f4f4f4', spot: '#5f646c', eyeRing: 'none' },
  red:       { label: 'Red',         coat: '#b5552b', dark: '#7e3519', muzzle: '#c96d42', spot: '#7e3519', eyeRing: 'none' },
  tricolor:  { label: 'Tricolor',    coat: '#c98a4b', dark: '#8a5a2e', muzzle: '#ffffff', spot: '#8a5a2e', eyeRing: 'none', saddle: '#2f2622' },
  fawn:      { label: 'Fawn',        coat: '#e4c99a', dark: '#3b302a', muzzle: '#3b302a', spot: '#3b302a', eyeRing: 'none' },
  apricot:   { label: 'Apricot',     coat: '#f0bf86', dark: '#d59c5f', muzzle: '#f6d3a8', spot: '#d59c5f', eyeRing: 'none' },
  sable:     { label: 'Sable',       coat: '#d98b3e', dark: '#b26a26', muzzle: '#fff7ee', spot: '#b26a26', eyeRing: 'none' },
  bw:        { label: 'Black & white', coat: '#2a2a2f', dark: '#141417', muzzle: '#ffffff', spot: '#141417', eyeRing: '#9a9aa3' },
};

export type BreedKey =
  | 'labrador' | 'corgi' | 'dachshund' | 'husky' | 'poodle' | 'pug'
  | 'dalmatian' | 'beagle' | 'collie' | 'mutt';

export interface Shape {
  size: number;   // overall scale
  leg: number;    // leg length
  body: number;   // body half-length
  bodyH: number;  // body half-height
  snout: 'long' | 'short';
  ear: 'floppy' | 'long' | 'pointy' | 'fluffy';
  tail: 'normal' | 'curly' | 'stub' | 'fluffy' | 'pom' | 'whip';
}

export interface Traits {
  hunger: number;  // how fast food drops
  energy: number;  // how fast energy drains while awake
  fun: number;     // how fast it gets bored
  hygiene: number; // how fast it gets dirty
  hardy: number;   // how fast health drops when neglected
  trick: number;   // how fast it learns tricks
  speed: number;   // running speed
}

export interface Breed {
  label: string;
  blurb: string;
  shape: Shape;
  coats: CoatKey[];
  traits: Partial<Traits>;
}

export const BREEDS: Record<BreedKey, Breed> = {
  labrador: {
    label: 'Labrador', blurb: 'Lives for snacks and learns quickly',
    shape: { size: 1, leg: 48, body: 57, bodyH: 28, snout: 'long', ear: 'floppy', tail: 'normal' },
    coats: ['golden', 'chocolate', 'black'],
    traits: { hunger: 1.3, trick: 1.2 },
  },
  corgi: {
    label: 'Corgi', blurb: 'Short legs, big heart, bigger appetite',
    shape: { size: 0.9, leg: 26, body: 60, bodyH: 26, snout: 'long', ear: 'pointy', tail: 'stub' },
    coats: ['sable', 'tricolor'],
    traits: { hunger: 1.2, speed: 0.85 },
  },
  dachshund: {
    label: 'Dachshund', blurb: 'Long, low and a little stubborn',
    shape: { size: 0.85, leg: 22, body: 66, bodyH: 22, snout: 'long', ear: 'long', tail: 'whip' },
    coats: ['red', 'chocolate', 'black'],
    traits: { speed: 0.8, trick: 0.8, fun: 1.1 },
  },
  husky: {
    label: 'Husky', blurb: 'Endless stamina and needs lots of play',
    shape: { size: 1.08, leg: 50, body: 58, bodyH: 28, snout: 'long', ear: 'pointy', tail: 'fluffy' },
    coats: ['grey', 'bw'],
    traits: { energy: 0.7, fun: 1.35, speed: 1.3 },
  },
  poodle: {
    label: 'Poodle', blurb: 'Very smart and picks up tricks fast',
    shape: { size: 0.95, leg: 54, body: 50, bodyH: 25, snout: 'long', ear: 'fluffy', tail: 'pom' },
    coats: ['white', 'apricot', 'black'],
    traits: { trick: 1.7, hygiene: 1.25 },
  },
  pug: {
    label: 'Pug', blurb: 'Snorty, snuggly couch potato',
    shape: { size: 0.75, leg: 30, body: 48, bodyH: 27, snout: 'short', ear: 'floppy', tail: 'curly' },
    coats: ['fawn', 'black'],
    traits: { energy: 1.3, speed: 0.75, trick: 0.8, hunger: 1.1 },
  },
  dalmatian: {
    label: 'Dalmatian', blurb: 'Athletic, spotty and always ready to run',
    shape: { size: 1.05, leg: 54, body: 56, bodyH: 26, snout: 'long', ear: 'floppy', tail: 'whip' },
    coats: ['dalmatian'],
    traits: { energy: 0.85, speed: 1.2 },
  },
  beagle: {
    label: 'Beagle', blurb: 'Follows its nose (and its stomach) everywhere',
    shape: { size: 0.85, leg: 38, body: 52, bodyH: 26, snout: 'long', ear: 'long', tail: 'normal' },
    coats: ['tricolor'],
    traits: { hunger: 1.25, fun: 1.1 },
  },
  collie: {
    label: 'Border Collie', blurb: 'A genius that gets bored easily',
    shape: { size: 1, leg: 48, body: 56, bodyH: 26, snout: 'long', ear: 'floppy', tail: 'whip' },
    coats: ['bw'],
    traits: { trick: 1.8, fun: 1.4, speed: 1.25 },
  },
  mutt: {
    label: 'Mixed breed', blurb: 'One of a kind and extra hardy',
    shape: { size: 0.92, leg: 40, body: 54, bodyH: 27, snout: 'long', ear: 'floppy', tail: 'curly' },
    coats: ['golden', 'chocolate', 'black', 'cream', 'white', 'red'],
    traits: { hardy: 0.6 },
  },
};

const DEFAULT_TRAITS: Traits = { hunger: 1, energy: 1, fun: 1, hygiene: 1, hardy: 1, trick: 1, speed: 1 };

export function traitsOf(breed: BreedKey): Traits {
  return { ...DEFAULT_TRAITS, ...(BREEDS[breed]?.traits ?? {}) };
}

export function randomBreed(): { breed: BreedKey; coat: CoatKey } {
  const breed = pick(Object.keys(BREEDS) as BreedKey[]);
  return { breed, coat: pick(BREEDS[breed].coats) };
}

const NAMES = [
  'Biscuit', 'Pepper', 'Maple', 'Waffles', 'Luna', 'Ziggy', 'Noodle', 'Pickles', 'Mochi', 'Bear',
  'Scout', 'Hazel', 'Toast', 'Juniper', 'Otis', 'Pretzel', 'Clover', 'Rocket', 'Bean', 'Sunny',
  'Nacho', 'Olive', 'Tofu', 'Pip', 'Dash', 'Cookie', 'Fig', 'Rolo', 'Daisy', 'Ollie',
];

export function randomName(taken: string[] = []): string {
  const free = NAMES.filter((n) => !taken.includes(n));
  return pick(free.length ? free : NAMES);
}
