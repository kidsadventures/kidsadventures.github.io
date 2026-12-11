import './style.css';
import { isMuted, setMuted, sfx } from './sound';

// ---------------------------------------------------------------- helpers

const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Missing ${sel}`);
  return el;
};
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)];
function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// ---------------------------------------------------------------- tuning

/** Radius of the round garden. */
const ARENA = 1400;
/** Distance between stored body points. */
const STEP = 4;
const START_MASS = 10;
const SPEED = 150;
const BOOST_SPEED = 270;
const FOOD_TARGET = 1300;
const BOT_COUNT = 14;

const SKINS: readonly (readonly [string, string])[] = [
  ['#ff8a3d', '#ffc04d'],
  ['#4fb3f7', '#b3e5fc'],
  ['#b36ad9', '#e6c3f2'],
  ['#5cb85c', '#c5e8a5'],
  ['#ef5350', '#ffc2c8'],
  ['#f2c12e', '#fff3a6'],
  ['#26a69a', '#9fe0d8'],
  ['#ec407a', '#f8bbd0'],
];
const FOOD_COLORS = ['#ffd23f', '#ff8a3d', '#ff6b9a', '#7ee0ff', '#b98cff', '#9cff8a', '#ffffff'];
const BOT_NAMES = [
  'Noodle', 'Sir Wiggles', 'Captain Squirm', 'Jellybean', 'Zippy', 'Pickles', 'Sprinkles', 'Doodle',
  'Mango', 'Twisty', 'Bubbles', 'Pretzel', 'Spaghetti', 'Wormzilla', 'Lady Loop', 'Gummy',
  'Slinky', 'Professor Dirt', 'Bean', 'Squiggle',
];

const lengthPx = (mass: number) => 60 + mass * 4;
const radiusOf = (mass: number) => 8 + Math.min(16, Math.sqrt(mass) * 0.9);
const score = (w: Worm) => Math.floor(w.mass);

// ---------------------------------------------------------------- types

interface Pt { x: number; y: number }
interface Worm {
  id: number;
  name: string;
  skin: number;
  /** path[0] is the head. */
  path: Pt[];
  angle: number;
  target: number;
  mass: number;
  boosting: boolean;
  dropTimer: number;
  alive: boolean;
  isPlayer: boolean;
  /** Bot brain */
  think: number;
  goal: Pt | null;
  lazy: number;
  respawnIn: number;
}
interface Food { x: number; y: number; v: number; r: number; color: string; phase: number }

// ---------------------------------------------------------------- canvas

const stage = $('#stage');
const canvas = $<HTMLCanvasElement>('#game');
const ctx = canvas.getContext('2d')!;
let viewW = 800;
let viewH = 500;
let dpr = 1;

function resize(): void {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  viewW = stage.clientWidth;
  viewH = stage.clientHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
}
new ResizeObserver(resize).observe(stage);
resize();

// ---------------------------------------------------------------- save

const SAVE_KEY = 'wiggleworms.v1';
interface Save { best: number; name: string; skin: number; muted: boolean }
function loadSave(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as Partial<Save>;
    return { best: s.best ?? 0, name: s.name ?? '', skin: s.skin ?? 0, muted: s.muted ?? false };
  } catch {
    return { best: 0, name: '', skin: 0, muted: false };
  }
}
const save = loadSave();
const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save));
setMuted(save.muted);

// ---------------------------------------------------------------- world

let worms: Worm[] = [];
let food: Food[] = [];
let player: Worm | null = null;
let nextId = 1;
let mode: 'menu' | 'play' | 'paused' | 'dead' = 'menu';
let time = 0;
let cam = { x: 0, y: 0, zoom: 1 };
let bestThisRun = 0;

function randomSpot(margin = 200): Pt {
  const a = rand(0, Math.PI * 2);
  const r = Math.sqrt(Math.random()) * (ARENA - margin);
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

/** A place to spawn that isn't right next to another worm. */
function safeSpot(): Pt {
  let best = randomSpot(300);
  let bestD = 0;
  for (let i = 0; i < 25; i++) {
    const p = randomSpot(300);
    let d = Infinity;
    for (const w of worms) {
      if (!w.alive) continue;
      for (let k = 0; k < w.path.length; k += 8) d = Math.min(d, Math.hypot(w.path[k].x - p.x, w.path[k].y - p.y));
    }
    if (d > 400) return p;
    if (d > bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function makeWorm(name: string, skin: number, isPlayer: boolean, mass = START_MASS): Worm {
  const at = safeSpot();
  const angle = Math.atan2(-at.y, -at.x) + rand(-0.8, 0.8); // roughly toward the middle
  const n = Math.ceil(lengthPx(mass) / STEP);
  const path: Pt[] = [];
  for (let i = 0; i < n; i++) path.push({ x: at.x - Math.cos(angle) * i * STEP, y: at.y - Math.sin(angle) * i * STEP });
  return {
    id: nextId++, name, skin, path, angle, target: angle, mass, boosting: false, dropTimer: 0,
    alive: true, isPlayer, think: 0, goal: null, lazy: rand(0, 1), respawnIn: 0,
  };
}

function addFood(x: number, y: number, v: number, color = pick(FOOD_COLORS)): void {
  food.push({ x, y, v, r: 4 + Math.min(8, v * 1.6), color, phase: rand(0, 6) });
}
function sprinkleFood(): void {
  while (food.length < FOOD_TARGET) {
    const p = randomSpot(40);
    addFood(p.x, p.y, Math.random() < 0.1 ? 3 : 1);
  }
}

function usedNames(): Set<string> {
  return new Set(worms.filter((w) => w.alive).map((w) => w.name));
}
function newBot(): Worm {
  const used = usedNames();
  const name = pick(BOT_NAMES.filter((n) => !used.has(n)));
  return makeWorm(name, Math.floor(Math.random() * SKINS.length), false, Math.round(rand(10, 90)));
}

function resetWorld(): void {
  worms = [];
  food = [];
  for (let i = 0; i < BOT_COUNT; i++) worms.push(newBot());
  sprinkleFood();
}

// ---------------------------------------------------------------- input

const keys = new Set<string>();
let pointerAngle: number | null = null;
let pointerBoost = false;
let buttonBoost = false;
let activeTouches = 0;

window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'p' || k === 'escape') {
    if (mode === 'play') pause();
    else if (mode === 'paused') resume();
    return;
  }
  if (mode === 'play' && [' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => {
  keys.clear();
  pointerBoost = buttonBoost = false;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'play') pause();
});

function aimAt(e: PointerEvent): void {
  const r = canvas.getBoundingClientRect();
  const dx = e.clientX - r.left - r.width / 2;
  const dy = e.clientY - r.top - r.height / 2;
  if (Math.hypot(dx, dy) > 6) pointerAngle = Math.atan2(dy, dx);
}
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' || activeTouches > 0) aimAt(e);
});
canvas.addEventListener('pointerdown', (e) => {
  aimAt(e);
  if (e.pointerType === 'mouse') pointerBoost = true;
  else {
    activeTouches++;
    // A second finger on the screen also boosts.
    if (activeTouches >= 2) pointerBoost = true;
  }
});
const pointerEnd = (e: PointerEvent) => {
  if (e.pointerType === 'mouse') pointerBoost = false;
  else {
    activeTouches = Math.max(0, activeTouches - 1);
    if (activeTouches < 2) pointerBoost = false;
  }
};
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const boostBtn = $<HTMLButtonElement>('#boost-btn');
const boostOn = (e: Event) => {
  e.preventDefault();
  buttonBoost = true;
  boostBtn.classList.add('on');
};
const boostOff = () => {
  buttonBoost = false;
  boostBtn.classList.remove('on');
};
boostBtn.addEventListener('pointerdown', boostOn);
boostBtn.addEventListener('pointerup', boostOff);
boostBtn.addEventListener('pointercancel', boostOff);
boostBtn.addEventListener('pointerleave', boostOff);

// ---------------------------------------------------------------- UI

const screens = { start: $('#start-screen'), over: $('#over-screen'), pause: $('#pause-screen') };
function showScreen(which: keyof typeof screens | null): void {
  for (const [k, el] of Object.entries(screens)) el.classList.toggle('hidden', k !== which);
  const playing = which === null;
  $('#hud').classList.toggle('hidden', !playing);
  boostBtn.classList.toggle('hidden', !playing);
}

const toastEl = $('#toast');
let toastTimer = 0;
function toast(text: string, ms = 2200): void {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), ms);
}

const nameInput = $<HTMLInputElement>('#name-input');
nameInput.value = save.name;

function renderSkins(): void {
  const box = $('#skins');
  box.innerHTML = '';
  SKINS.forEach((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(i === save.skin));
    b.setAttribute('aria-label', `Colour ${i + 1}`);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 76;
    const g = cv.getContext('2d')!;
    g.scale(2, 2);
    g.fillStyle = SKINS[i][1];
    g.fillRect(0, 0, 38, 38);
    drawHead(g, 19, 21, 13, -Math.PI / 2, SKINS[i], -Math.PI / 2);
    b.append(cv);
    b.addEventListener('click', () => {
      save.skin = i;
      persist();
      renderSkins();
    });
    box.append(b);
  });
}

function updateBestLine(): void {
  $('#best-line').textContent = save.best > 0 ? `Your longest worm: 🪱 ${save.best}` : '';
}

const muteBtn = $<HTMLButtonElement>('#mute-btn');
function syncMute(): void {
  muteBtn.textContent = isMuted() ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', isMuted() ? 'Sound off' : 'Sound on');
}
muteBtn.addEventListener('click', () => {
  setMuted(!isMuted());
  save.muted = isMuted();
  persist();
  syncMute();
});
syncMute();

function startGame(): void {
  save.name = nameInput.value.trim().slice(0, 14);
  persist();
  const name = save.name || 'You';
  if (worms.length === 0) resetWorld();
  player = makeWorm(name, save.skin, true);
  worms.push(player);
  bestThisRun = START_MASS;
  keys.clear();
  pointerAngle = null;
  mode = 'play';
  showScreen(null);
  sfx.start();
  toast('Eat the glowing seeds! 🌟');
}
$('#play-btn').addEventListener('click', startGame);
nameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') startGame();
});
$('#again-btn').addEventListener('click', startGame);
$('#menu-btn').addEventListener('click', () => {
  mode = 'menu';
  renderSkins();
  updateBestLine();
  showScreen('start');
});
$('#resume-btn').addEventListener('click', resume);

function pause(): void {
  mode = 'paused';
  keys.clear();
  pointerBoost = buttonBoost = false;
  showScreen('pause');
}
function resume(): void {
  mode = 'play';
  showScreen(null);
}

const lengthEl = $('#length');
const leadersEl = $('#leaders');
let leaderTimer = 0;
function updateHud(dt: number): void {
  if (player) lengthEl.textContent = String(score(player));
  leaderTimer -= dt;
  if (leaderTimer > 0) return;
  leaderTimer = 0.4;
  const alive = worms.filter((w) => w.alive).sort((a, b) => b.mass - a.mass);
  const top = alive.slice(0, 5);
  const rows = top.map((w) => `<li class="${w.isPlayer ? 'me' : ''}"><span><span>${escapeHtml(w.name)}</span><b>${score(w)}</b></span></li>`);
  if (player?.alive && !top.includes(player)) {
    const rank = alive.indexOf(player) + 1;
    rows.push(`<li class="me" value="${rank}"><span><span>${escapeHtml(player.name)}</span><b>${score(player)}</b></span></li>`);
  }
  leadersEl.innerHTML = rows.join('');
}
function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

// ---------------------------------------------------------------- simulation

/** Is any other worm's body near this point? */
function dangerAt(self: Worm, x: number, y: number, pad: number): boolean {
  if (Math.hypot(x, y) > ARENA - pad) return true;
  for (const w of worms) {
    if (w === self || !w.alive) continue;
    const h = w.path[0];
    const reach = lengthPx(w.mass) + pad + 40;
    if (Math.abs(h.x - x) > reach || Math.abs(h.y - y) > reach) continue;
    const r = radiusOf(w.mass) + pad;
    for (let i = 0; i < w.path.length; i += 3) {
      const p = w.path[i];
      const dx = p.x - x;
      const dy = p.y - y;
      if (dx * dx + dy * dy < r * r) return true;
    }
  }
  return false;
}

function botThink(w: Worm): void {
  const head = w.path[0];
  const r = radiusOf(w.mass);

  // Find something tasty nearby.
  if (!w.goal || Math.random() < 0.3) {
    let best: Food | null = null;
    let bestScore = -Infinity;
    for (const f of food) {
      const d = Math.hypot(f.x - head.x, f.y - head.y);
      if (d > 380) continue;
      const s = f.v * 60 - d;
      if (s > bestScore) {
        bestScore = s;
        best = f;
      }
    }
    w.goal = best ? { x: best.x, y: best.y } : randomSpot(300);
  }
  let want = Math.atan2(w.goal.y - head.y, w.goal.x - head.x);

  // Look ahead in a few directions and avoid bumping into things.
  const look = 60 + r * 3;
  const pad = r + 14;
  if (dangerAt(w, head.x + Math.cos(w.angle) * look, head.y + Math.sin(w.angle) * look, pad)) {
    let bestA = w.angle + Math.PI;
    let bestDiff = Infinity;
    for (const off of [0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const a = w.angle + off;
      if (dangerAt(w, head.x + Math.cos(a) * look, head.y + Math.sin(a) * look, pad)) continue;
      const diff = Math.abs(wrapAngle(a - want));
      if (diff < bestDiff) {
        bestDiff = diff;
        bestA = a;
      }
    }
    want = bestA;
    w.goal = null;
  }
  w.target = want;

  // Sometimes dash for a big snack.
  const g = w.goal;
  w.boosting = !!g && w.mass > 30 && Math.hypot(g.x - head.x, g.y - head.y) < 160 && Math.random() < 0.25;

  w.think = 0.12 + w.lazy * 0.25;
}

function moveWorm(w: Worm, dt: number): void {
  const head = w.path[0];
  const r = radiusOf(w.mass);

  // Steering
  const turnRate = 4.2 - Math.min(1.8, w.mass / 250);
  const diff = wrapAngle(w.target - w.angle);
  w.angle = wrapAngle(w.angle + clamp(diff, -turnRate * dt, turnRate * dt));

  // Boosting costs length and leaves a trail of seeds
  const boosting = w.boosting && w.mass > START_MASS + 2;
  const speed = boosting ? BOOST_SPEED : SPEED;
  if (boosting) {
    w.dropTimer -= dt;
    if (w.dropTimer <= 0) {
      w.dropTimer = 0.22;
      w.mass -= 1;
      const tail = w.path[w.path.length - 1];
      addFood(tail.x + rand(-4, 4), tail.y + rand(-4, 4), 0.8, SKINS[w.skin][0]);
    }
  }

  let nx = head.x + Math.cos(w.angle) * speed * dt;
  let ny = head.y + Math.sin(w.angle) * speed * dt;

  // The hedge around the garden gently turns you back.
  const d = Math.hypot(nx, ny);
  const edge = ARENA - r;
  if (d > edge) {
    nx = (nx / d) * edge;
    ny = (ny / d) * edge;
    const inward = Math.atan2(-ny, -nx);
    const side = wrapAngle(w.angle - inward) > 0 ? 1 : -1;
    w.angle = wrapAngle(inward + side * 1.2);
    if (!w.isPlayer) w.target = w.angle;
  }

  // path[0] is the exact head; the body points behind it are laid every
  // STEP pixels, so the worm moves smoothly however small each frame's step is.
  head.x = nx;
  head.y = ny;
  let prev = w.path[1];
  while (prev) {
    const dx = nx - prev.x;
    const dy = ny - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= STEP) break;
    const p = { x: prev.x + (dx / dist) * STEP, y: prev.y + (dy / dist) * STEP };
    w.path.splice(1, 0, p);
    prev = p;
  }
  const want = Math.ceil(lengthPx(w.mass) / STEP) + 1;
  if (w.path.length > want) w.path.length = want;
}

function eat(w: Worm): void {
  const head = w.path[0];
  const r = radiusOf(w.mass);
  const reach = r + 42;
  for (let i = food.length - 1; i >= 0; i--) {
    const f = food[i];
    const dx = head.x - f.x;
    const dy = head.y - f.y;
    if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
    const d = Math.hypot(dx, dy);
    if (d < r + f.r * 0.5) {
      w.mass += f.v;
      food[i] = food[food.length - 1];
      food.pop();
      if (w.isPlayer) sfx.eat();
    } else if (d < reach) {
      // Seeds near your mouth get pulled in.
      f.x += (dx / d) * 200 * (1 / 60);
      f.y += (dy / d) * 200 * (1 / 60);
    }
  }
}

function popWorm(w: Worm, by: Worm | null): void {
  w.alive = false;
  const total = w.mass * 0.75;
  const pieces = Math.max(4, Math.floor(w.path.length / 5));
  const each = total / pieces;
  const [c1, c2] = SKINS[w.skin];
  for (let i = 0; i < pieces; i++) {
    const p = w.path[Math.floor((i / pieces) * w.path.length)];
    addFood(p.x + rand(-8, 8), p.y + rand(-8, 8), each, i % 2 ? c1 : c2);
  }
  if (w.isPlayer) {
    sfx.pop();
    endRun(by);
  } else {
    w.respawnIn = rand(2, 5);
    if (by?.isPlayer) {
      sfx.gotOne();
      toast(`You got ${w.name}! 🎉`);
    }
  }
}

function collide(): void {
  for (const a of worms) {
    if (!a.alive) continue;
    const head = a.path[0];
    const ra = radiusOf(a.mass);
    for (const b of worms) {
      if (b === a || !b.alive) continue;
      const bh = b.path[0];
      const reach = lengthPx(b.mass) + 60;
      if (Math.abs(bh.x - head.x) > reach || Math.abs(bh.y - head.y) > reach) continue;
      const rr = ra * 0.6 + radiusOf(b.mass) * 0.8;
      const rr2 = rr * rr;
      // Skip b's very first point so two heads meeting don't always both pop.
      for (let i = 2; i < b.path.length; i += 2) {
        const p = b.path[i];
        const dx = p.x - head.x;
        const dy = p.y - head.y;
        if (dx * dx + dy * dy < rr2) {
          popWorm(a, b);
          break;
        }
      }
      if (!a.alive) break;
    }
  }
}

function endRun(by: Worm | null): void {
  if (!player) return;
  const len = Math.floor(bestThisRun);
  const newBest = len > save.best;
  if (newBest) save.best = len;
  persist();
  mode = 'dead';
  $('#final-length').textContent = String(Math.floor(player.mass));
  $('#over-reason').textContent = by ? `You bumped into ${by.name}.` : 'Oops!';
  $('#over-best').textContent = newBest ? `🏆 New record! Longest: ${len}` : `Longest this time: ${len} · Record: ${save.best}`;
  // Show the pop for a moment before the menu.
  window.setTimeout(() => {
    if (mode === 'dead') showScreen('over');
  }, 900);
}

function step(dt: number): void {
  // Player steering
  if (player?.alive) {
    const left = keys.has('arrowleft') || keys.has('a');
    const right = keys.has('arrowright') || keys.has('d');
    if (left || right) {
      pointerAngle = null;
      player.target = player.angle + (right ? 1 : -1) * 0.6;
    } else if (pointerAngle !== null) {
      player.target = pointerAngle;
    } else {
      player.target = player.angle;
    }
    player.boosting = keys.has(' ') || keys.has('arrowup') || keys.has('w') || pointerBoost || buttonBoost;
  }

  for (const w of worms) {
    if (!w.alive) continue;
    if (!w.isPlayer) {
      w.think -= dt;
      if (w.think <= 0) botThink(w);
    }
    moveWorm(w, dt);
    eat(w);
  }
  collide();

  // Bring back bots that popped.
  for (let i = 0; i < worms.length; i++) {
    const w = worms[i];
    if (w.alive || w.isPlayer) continue;
    w.respawnIn -= dt;
    if (w.respawnIn <= 0) worms[i] = newBot();
  }
  worms = worms.filter((w) => w.alive || !w.isPlayer || w === player);

  if (Math.random() < dt * 20) sprinkleFood();
  if (player?.alive) bestThisRun = Math.max(bestThisRun, player.mass);
}

// ---------------------------------------------------------------- drawing

type Ctx = CanvasRenderingContext2D;

function drawHead(g: Ctx, x: number, y: number, r: number, angle: number, skin: readonly [string, string], look: number): void {
  g.fillStyle = skin[0];
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  // Eyes
  const ex = Math.cos(angle);
  const ey = Math.sin(angle);
  const px = -ey;
  const py = ex;
  for (const s of [-1, 1]) {
    const cx = x + ex * r * 0.35 + px * s * r * 0.45;
    const cy = y + ey * r * 0.35 + py * s * r * 0.45;
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1d1d1d';
    g.beginPath();
    g.arc(cx + Math.cos(look) * r * 0.14, cy + Math.sin(look) * r * 0.14, r * 0.19, 0, Math.PI * 2);
    g.fill();
  }
  // Rosy cheeks
  g.fillStyle = 'rgba(255,120,150,0.45)';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(x + ex * r * 0.05 + px * s * r * 0.75, y + ey * r * 0.05 + py * s * r * 0.75, r * 0.16, 0, Math.PI * 2);
    g.fill();
  }
}

function drawWorm(w: Worm): void {
  const r = radiusOf(w.mass);
  const [c1, c2] = SKINS[w.skin];
  const every = Math.max(1, Math.round((r * 0.5) / STEP));
  const path = w.path;

  if (w.boosting && w.mass > START_MASS + 2) {
    ctx.save();
    ctx.shadowColor = c2;
    ctx.shadowBlur = 18;
  }
  // Outline, then stripes, from tail to head.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = path.length - 1; i > 0; i -= every) {
    ctx.beginPath();
    ctx.arc(path[i].x, path[i].y + 2, r + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = path.length - 1; i > 0; i -= every) {
    const band = Math.floor((i * STEP) / (r * 1.6)) % 2;
    ctx.fillStyle = band ? c2 : c1;
    const taper = i > path.length - 6 ? 0.8 : 1;
    ctx.beginPath();
    ctx.arc(path[i].x, path[i].y, r * taper, 0, Math.PI * 2);
    ctx.fill();
  }
  if (w.boosting && w.mass > START_MASS + 2) ctx.restore();

  drawHead(ctx, path[0].x, path[0].y, r, w.angle, [c1, c2], w.target);

  if (!w.isPlayer || mode !== 'play') {
    ctx.font = '600 13px ui-rounded, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(w.name, path[0].x, path[0].y - r - 10);
  }
}

function hash(i: number, j: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawGround(): void {
  // Outside the hedge
  ctx.fillStyle = '#2f5d34';
  const vx0 = cam.x - viewW / 2 / cam.zoom;
  const vy0 = cam.y - viewH / 2 / cam.zoom;
  const vw = viewW / cam.zoom;
  const vh = viewH / cam.zoom;
  ctx.fillRect(vx0, vy0, vw, vh);

  // Lawn
  ctx.fillStyle = '#8fd17e';
  ctx.beginPath();
  ctx.arc(0, 0, ARENA, 0, Math.PI * 2);
  ctx.fill();

  // Little flowers and grass tufts, placed on a grid so they stay put.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, ARENA, 0, Math.PI * 2);
  ctx.clip();
  const G = 90;
  const i0 = Math.floor(vx0 / G) - 1;
  const j0 = Math.floor(vy0 / G) - 1;
  for (let i = i0; i <= i0 + vw / G + 2; i++) {
    for (let j = j0; j <= j0 + vh / G + 2; j++) {
      const h = hash(i, j);
      const x = i * G + hash(j, i) * G;
      const y = j * G + h * G;
      if (h < 0.55) {
        ctx.fillStyle = '#7cc46b';
        ctx.beginPath();
        ctx.ellipse(x, y, 10, 5, h * 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (h < 0.62) {
        ctx.fillStyle = ['#fff6a8', '#ffd1e0', '#ffffff'][Math.floor(h * 100) % 3];
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffb703';
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Hedge
  ctx.strokeStyle = '#3f8a3f';
  ctx.lineWidth = 36;
  ctx.beginPath();
  ctx.arc(0, 0, ARENA + 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#4e9e47';
  const bumps = 220;
  for (let k = 0; k < bumps; k++) {
    const a = (k / bumps) * Math.PI * 2;
    const bx = Math.cos(a) * (ARENA + 6);
    const by = Math.sin(a) * (ARENA + 6);
    if (Math.abs(bx - cam.x) > vw / 2 + 40 || Math.abs(by - cam.y) > vh / 2 + 40) continue;
    ctx.beginPath();
    ctx.arc(bx, by, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFood(): void {
  const vw = viewW / cam.zoom / 2 + 30;
  const vh = viewH / cam.zoom / 2 + 30;
  for (const f of food) {
    if (Math.abs(f.x - cam.x) > vw || Math.abs(f.y - cam.y) > vh) continue;
    const pulse = 1 + Math.sin(time * 4 + f.phase) * 0.15;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * 1.9 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMinimap(): void {
  const R = viewW < 600 ? 38 : 52;
  const cx = 14 + R;
  const cy = viewH - 14 - R;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(47,93,52,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const w of worms) {
    if (!w.alive) continue;
    const h = w.path[0];
    ctx.fillStyle = w.isPlayer ? '#d0601b' : 'rgba(47,93,52,0.7)';
    ctx.beginPath();
    ctx.arc(cx + (h.x / ARENA) * R, cy + (h.y / ARENA) * R, w.isPlayer ? 4 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw(): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawGround();
  drawFood();
  const vw = viewW / cam.zoom / 2;
  const vh = viewH / cam.zoom / 2;
  for (const w of worms) {
    if (!w.alive || w === player) continue;
    const h = w.path[0];
    const reach = lengthPx(w.mass) + 40;
    if (Math.abs(h.x - cam.x) > vw + reach || Math.abs(h.y - cam.y) > vh + reach) continue;
    drawWorm(w);
  }
  if (player?.alive) drawWorm(player);
  ctx.restore();

  if (mode === 'play' || mode === 'dead') drawMinimap();
}

// ---------------------------------------------------------------- loop

let last = performance.now();
let menuAngle = 0;
function frame(now: number): void {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;

  if (mode === 'play' || mode === 'dead' || mode === 'menu') {
    time += dt;
    step(dt);
  }

  // Camera follows you, and zooms out as you grow.
  const base = Math.min(viewW, viewH) / 620;
  if (player?.alive) {
    const h = player.path[0];
    cam.x += (h.x - cam.x) * Math.min(1, dt * 10);
    cam.y += (h.y - cam.y) * Math.min(1, dt * 10);
    const want = base * clamp(1.15 - (radiusOf(player.mass) - 10) / 30, 0.65, 1.15);
    cam.zoom += (want - cam.zoom) * Math.min(1, dt * 2);
  } else if (mode === 'menu') {
    // Slow drift over the garden behind the menu.
    menuAngle += dt * 0.05;
    cam.x = Math.cos(menuAngle) * 500;
    cam.y = Math.sin(menuAngle) * 500;
    cam.zoom = base * 0.9;
  }

  if (mode === 'play') updateHud(dt);
  draw();
  requestAnimationFrame(frame);
}

resetWorld();
renderSkins();
updateBestLine();
showScreen('start');
requestAnimationFrame(frame);

// Handy for testing from the browser console.
(window as unknown as { wiggle: unknown }).wiggle = {
  get state() {
    return {
      mode,
      length: player ? score(player) : 0,
      alive: player?.alive ?? false,
      worms: worms.filter((w) => w.alive).length,
      food: food.length,
      best: save.best,
    };
  },
  player: () => player,
  worms: () => worms,
};
