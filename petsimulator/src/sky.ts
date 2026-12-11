// The in-game clock and the sky it drives: colors, sun, moon, stars and night shade.
import { $, lerp, rand, svg } from './util';

/** Game minutes that pass per real second: one game day = 24 real minutes. */
export const GAME_MIN_PER_SEC = 1;
export const DAY_MIN = 24 * 60;
export const MORNING = 6.5 * 60; // where "skip to morning" lands

let clock = 8 * 60; // minutes since midnight

export const minutes = () => clock;
export const hour = () => clock / 60;
export function setClock(m: number): void {
  clock = ((m % DAY_MIN) + DAY_MIN) % DAY_MIN;
}
export function advanceClock(realSec: number): void {
  setClock(clock + realSec * GAME_MIN_PER_SEC);
}

/** Evening through early morning: dogs go to bed happily and you can skip the night. */
export function isNight(): boolean {
  const h = hour();
  return h >= 20 || h < 5.5;
}

/** Game minutes from now until the next morning. */
export function minutesToMorning(): number {
  return (MORNING - clock + DAY_MIN) % DAY_MIN;
}

export function clockText(): string {
  const h = Math.floor(hour());
  const m = Math.floor(clock % 60);
  const icon = hour() >= 20.5 || hour() < 5 ? '🌙' : hour() < 7.5 ? '🌅' : hour() < 18 ? '☀️' : '🌇';
  return `${icon} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- sky keyframes

interface SkyKey {
  h: number;
  top: string;
  bot: string;
  shade: number;
  stars: number;
}

const NIGHT = { top: '#0b1335', bot: '#2b3a6b', shade: 0.3, stars: 1 };
const DAWN = { top: '#f6a96b', bot: '#fde2c3', shade: 0.08, stars: 0.15 };
const DAY = { top: '#6fc3ff', bot: '#d6f0ff', shade: 0, stars: 0 };
const DUSK = { top: '#3d4a8f', bot: '#f59e6b', shade: 0.12, stars: 0.3 };

const KEYS: SkyKey[] = [
  { h: 0, ...NIGHT },
  { h: 5, ...NIGHT },
  { h: 6.25, ...DAWN },
  { h: 7.75, ...DAY },
  { h: 17.5, ...DAY },
  { h: 19.25, ...DUSK },
  { h: 20.75, ...NIGHT },
  { h: 24, ...NIGHT },
];

function mixColor(a: string, b: string, t: number): string {
  const ca = parseInt(a.slice(1), 16);
  const cb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(lerp((ca >> shift) & 255, (cb >> shift) & 255, t));
  return `rgb(${ch(16)} ${ch(8)} ${ch(0)})`;
}

/** Position on a sky arc for t in 0..1: rises at the left, sets behind the hills on the right. */
function arc(t: number): { x: number; y: number } {
  return { x: 40 + t * 720, y: 330 - Math.sin(Math.PI * t) * 270 };
}

export function makeStars(): void {
  const g = $<SVGGElement>('#stars');
  for (let i = 0; i < 40; i++) {
    const s = svg('circle', { class: 'star', cx: rand(0, 800), cy: rand(0, 220), r: rand(0.6, 1.8) });
    s.style.animationDelay = `${rand(-3, 0)}s`;
    g.append(s);
  }
}

/** Sky colors, night shade and star brightness for the current time. */
export function skyNow(): { top: string; bot: string; shade: number; stars: number } {
  const h = hour();
  const i = KEYS.findIndex((k) => k.h > h);
  const a = KEYS[i - 1];
  const b = KEYS[i];
  const t = (h - a.h) / (b.h - a.h);
  return {
    top: mixColor(a.top, b.top, t),
    bot: mixColor(a.bot, b.bot, t),
    shade: lerp(a.shade, b.shade, t),
    stars: lerp(a.stars, b.stars, t),
  };
}

export function renderSky(): void {
  const h = hour();
  const sky = skyNow();
  $('#sky-top').setAttribute('stop-color', sky.top);
  $('#sky-bot').setAttribute('stop-color', sky.bot);
  $('#night-shade').setAttribute('opacity', sky.shade.toFixed(3));
  $('#stars').style.opacity = sky.stars.toFixed(3);
  $('#stars').style.display = '';

  // sun: up from 5:30 to 20:00
  const sun = $('#sun');
  const st = (h - 5.5) / 14.5;
  sun.style.display = st > 0 && st < 1 ? '' : 'none';
  if (st > 0 && st < 1) {
    const p = arc(st);
    sun.setAttribute('cx', p.x.toFixed(1));
    sun.setAttribute('cy', p.y.toFixed(1));
    // warmer near the horizon
    sun.setAttribute('fill', mixColor('#ff9147', '#ffd54a', Math.min(1, Math.sin(Math.PI * st) * 2.2)));
  }

  // moon: up from 19:00 to 7:00
  const moon = $('#moon');
  const mt = ((h - 19 + 24) % 24) / 12;
  moon.style.display = mt < 1 ? '' : 'none';
  if (mt < 1) {
    const p = arc(mt);
    moon.setAttribute('transform', `translate(${(p.x - 660).toFixed(1)} ${(p.y - 80).toFixed(1)})`);
  }

  $('#clock').textContent = clockText();
}
