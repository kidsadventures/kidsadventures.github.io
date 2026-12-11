import './style.css';
import {
  CREATURES, type CreatureKey, H, type ItemKind, SEABED, SURF, W,
  drawBackground, drawBubble, drawCreature, drawItem, drawJelly, drawPuffer, drawSub, drawTrench,
} from './draw';
import { isMuted, setMuted, sfx } from './sound';

// ---------------------------------------------------------------- setup

const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Missing ${sel}`);
  return el;
};

const canvas = $<HTMLCanvasElement>('#game');
const ctx = canvas.getContext('2d')!;
const dpr = Math.min(2, window.devicePixelRatio || 1);
canvas.width = W * dpr;
canvas.height = H * dpr;
ctx.scale(dpr, dpr);

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

// ---------------------------------------------------------------- saving

const SAVE_KEY = 'oceandive.v1';
interface Save { best: number; found: CreatureKey[]; muted: boolean }
function loadSave(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as Partial<Save>;
    return { best: s.best ?? 0, found: s.found ?? [], muted: s.muted ?? false };
  } catch {
    return { best: 0, found: [], muted: false };
  }
}
const save = loadSave();
const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save));
setMuted(save.muted);

// ---------------------------------------------------------------- game state

const MAX_HEARTS = 3;
const POINTS: Record<ItemKind, number> = { shell: 10, star: 25, pearl: 50 };
const TRENCH = { x: W / 2, y: SEABED - 6 };

interface Item { kind: ItemKind; x: number; y: number; phase: number }
interface Jelly { x: number; y: number; baseY: number; vx: number; phase: number }
interface Puffer { x: number; y: number; vx: number; puff: number }
interface Friend { key: CreatureKey; x: number; y: number; vx: number; vy: number; turnIn: number; found: boolean }
interface Particle {
  kind: 'bubble' | 'spark' | 'text';
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; r: number;
  text?: string; color?: string;
}

const player = { x: W / 2, y: SURF + 30, vx: 0, vy: 0, face: 1, hurtFor: 0, bubbleIn: 0 };
let mode: 'title' | 'play' | 'paused' | 'over' = 'title';
let level = 1;
let score = 0;
let hearts = MAX_HEARTS;
let air = 100;
let collected = 0;
let goal = 0;
let trenchOpen = false;
let foundThisRun: CreatureKey[] = [];
let lowAirWarned = false;
let items: Item[] = [];
let jellies: Jelly[] = [];
let puffers: Puffer[] = [];
let friend: Friend | null = null;
let particles: Particle[] = [];
let time = 0;

// ---------------------------------------------------------------- input

const keys = new Set<string>();
let pointer: { x: number; y: number } | null = null;

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && mode === 'play') e.preventDefault();
  if (k === 'p' || k === 'escape') {
    if (mode === 'play') pause();
    else if (mode === 'paused') resume();
    return;
  }
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => {
  keys.clear();
  pointer = null;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'play') pause();
});

function toGame(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointer = toGame(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (pointer) pointer = toGame(e);
});
const endPointer = () => (pointer = null);
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

// ---------------------------------------------------------------- HUD & screens

const hud = {
  hearts: $('#hearts'),
  air: $('#air-fill'),
  level: $('#level'),
  goal: $('#goal'),
  score: $('#score'),
};
const screens = {
  title: $('#title-screen'),
  over: $('#over-screen'),
  pause: $('#pause-screen'),
};
const bannerEl = $('#banner');
let bannerTimer = 0;

function banner(html: string, ms = 2200): void {
  bannerEl.innerHTML = html;
  bannerEl.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove('show'), ms);
}

let shownHearts = -1;
function updateHud(): void {
  if (shownHearts !== hearts) {
    hud.hearts.textContent = '❤️'.repeat(hearts) + '🤍'.repeat(MAX_HEARTS - hearts);
    hud.hearts.setAttribute('aria-label', `${hearts} lives`);
    shownHearts = hearts;
  }
  hud.air.style.width = `${air}%`;
  hud.air.classList.toggle('low', air < 30);
  hud.level.textContent = String(level);
  hud.goal.textContent = trenchOpen ? 'Dive!' : `${collected}/${goal}`;
  hud.score.textContent = String(score);
}

function showScreen(which: keyof typeof screens | null): void {
  for (const [k, el] of Object.entries(screens)) el.classList.toggle('hidden', k !== which);
}

/** Small pictures of every creature for the menu; unknown ones are dark shapes. */
function renderDex(): void {
  const dex = $('#dex');
  dex.innerHTML = '';
  for (const c of CREATURES) {
    const found = save.found.includes(c.key);
    const fig = document.createElement('figure');
    fig.className = found ? 'found' : '';
    fig.title = found ? `${c.name}: ${c.fact}` : 'Not found yet';
    const cv = document.createElement('canvas');
    cv.width = 120;
    cv.height = 90;
    const g = cv.getContext('2d')!;
    g.scale(2, 2);
    drawCreature(g, c.key, 30, 24, 1, 0.3, 0.6);
    if (!found) {
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#9fb3c4';
      g.fillRect(0, 0, 60, 45);
    }
    const cap = document.createElement('figcaption');
    cap.textContent = found ? c.name : '???';
    fig.append(cv, cap);
    dex.append(fig);
  }
  $('#best-line').textContent = save.best > 0 ? `Best score: ⭐ ${save.best}` : '';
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

const pauseBtn = $<HTMLButtonElement>('#pause-btn');
pauseBtn.addEventListener('click', () => (mode === 'play' ? pause() : mode === 'paused' ? resume() : undefined));

function pause(): void {
  mode = 'paused';
  keys.clear();
  pointer = null;
  showScreen('pause');
  pauseBtn.textContent = '▶';
}
function resume(): void {
  mode = 'play';
  showScreen(null);
  pauseBtn.textContent = '⏸';
}

$('#play-btn').addEventListener('click', newGame);
$('#again-btn').addEventListener('click', newGame);
$('#resume-btn').addEventListener('click', resume);
$('#menu-btn').addEventListener('click', () => {
  mode = 'title';
  renderDex();
  showScreen('title');
});

// ---------------------------------------------------------------- levels

function spawnItems(count: number): void {
  items = [];
  let tries = 0;
  while (items.length < count && tries++ < 500) {
    const roll = Math.random();
    const kind: ItemKind = roll < 0.45 ? 'shell' : roll < 0.75 ? 'star' : 'pearl';
    const x = rand(40, W - 40);
    const y = kind === 'pearl' ? rand(SURF + 70, SEABED - 70) : SEABED - rand(6, 16);
    if (Math.abs(x - TRENCH.x) < 60 && kind !== 'pearl') continue;
    if (items.some((it) => dist(it.x, it.y, x, y) < 50)) continue;
    items.push({ kind, x, y, phase: rand(0, 6) });
  }
}

function startLevel(n: number): void {
  level = n;
  collected = 0;
  goal = Math.min(5 + n * 2, 16);
  trenchOpen = false;
  air = 100;
  lowAirWarned = false;
  player.x = W / 2;
  player.y = SURF + 30;
  player.vx = player.vy = 0;
  particles = [];

  spawnItems(goal + 3);

  const speed = 40 + n * 8;
  jellies = Array.from({ length: Math.min(1 + n, 7) }, (_, i) => {
    const y = rand(SURF + 110, SEABED - 60);
    return { x: (W / (Math.min(1 + n, 7) + 1)) * (i + 1), y, baseY: y, vx: (Math.random() < 0.5 ? -1 : 1) * rand(speed * 0.5, speed), phase: rand(0, 6) };
  });
  puffers = Array.from({ length: Math.min(Math.floor(n / 2), 4) }, () => ({
    x: rand(60, W - 60),
    y: rand(SURF + 120, SEABED - 40),
    vx: (Math.random() < 0.5 ? -1 : 1) * rand(50, 60 + n * 6),
    puff: 0,
  }));

  const info = CREATURES[(n - 1) % CREATURES.length];
  friend = {
    key: info.key,
    x: Math.random() < 0.5 ? 80 : W - 80,
    y: rand(SURF + 100, SEABED - 80),
    vx: 0, vy: 0, turnIn: 0,
    found: false,
  };

  const deep = n > 1 ? `<small>${n * 100} m deep. A ${info.name.toLowerCase()} lives here, can you find it?</small>` : '<small>Grab the treasure, then find the glowing trench.</small>';
  banner(`Level ${n}${deep}`, 3000);
}

function newGame(): void {
  score = 0;
  hearts = MAX_HEARTS;
  foundThisRun = [];
  shownHearts = -1;
  startLevel(1);
  mode = 'play';
  pauseBtn.textContent = '⏸';
  showScreen(null);
  sfx.air(); // wakes up audio on this click
}

function gameOver(reason: string): void {
  mode = 'over';
  sfx.over();
  const newBest = score > save.best;
  if (newBest) save.best = score;
  persist();
  $('#over-title').textContent = reason;
  $('#final-score').textContent = String(score);
  $('#over-best').textContent = newBest ? '🏆 New best score!' : `Best: ⭐ ${save.best}`;
  $('#over-found').textContent = foundThisRun.length
    ? `You found: ${foundThisRun.map((k) => CREATURES.find((c) => c.key === k)!.name).join(', ')}`
    : `You reached level ${level}.`;
  showScreen('over');
}

// ---------------------------------------------------------------- effects

function addText(x: number, y: number, text: string, color = '#fff'): void {
  particles.push({ kind: 'text', x, y, vx: 0, vy: -40, life: 1, max: 1, r: 0, text, color });
}
function burst(x: number, y: number, color: string, n = 10): void {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const s = rand(40, 140);
    particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, max: 0.6, r: rand(2, 4), color });
  }
}
function bubble(x: number, y: number, r = rand(2, 5)): void {
  particles.push({ kind: 'bubble', x, y, vx: rand(-10, 10), vy: rand(-70, -40), life: 1.5, max: 1.5, r });
}

function hurt(fromX: number, fromY: number, why: string): void {
  if (player.hurtFor > 0) return;
  hearts--;
  shownHearts = -1;
  player.hurtFor = 1.6;
  const a = Math.atan2(player.y - fromY, player.x - fromX);
  player.vx = Math.cos(a) * 320;
  player.vy = Math.sin(a) * 320;
  sfx.hurt();
  burst(player.x, player.y, '#ff6b6b', 12);
  if (hearts <= 0) {
    gameOver(why === 'air' ? 'Out of air!' : 'Out of hearts!');
  } else if (why === 'air') {
    banner('Out of air! 🫧<small>Swim up to the surface to breathe.</small>');
  }
}

// ---------------------------------------------------------------- update

function update(dt: number): void {
  // Controls
  let ax = 0;
  let ay = 0;
  if (keys.has('arrowleft') || keys.has('a')) ax -= 1;
  if (keys.has('arrowright') || keys.has('d')) ax += 1;
  if (keys.has('arrowup') || keys.has('w')) ay -= 1;
  if (keys.has('arrowdown') || keys.has('s')) ay += 1;
  if (pointer) {
    const dx = pointer.x - player.x;
    const dy = pointer.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      const strength = Math.min(1, d / 80);
      ax = (dx / d) * strength;
      ay = (dy / d) * strength;
    }
  }
  const len = Math.hypot(ax, ay);
  if (len > 1) {
    ax /= len;
    ay /= len;
  }
  const ACCEL = 900;
  const MAX = 240;
  player.vx += ax * ACCEL * dt;
  player.vy += ay * ACCEL * dt;
  const drag = Math.pow(0.08, dt);
  player.vx *= drag;
  player.vy *= drag;
  const sp = Math.hypot(player.vx, player.vy);
  if (sp > MAX && player.hurtFor < 1.4) {
    player.vx *= MAX / sp;
    player.vy *= MAX / sp;
  }
  player.x = clamp(player.x + player.vx * dt, 34, W - 34);
  player.y = clamp(player.y + player.vy * dt, SURF - 6, SEABED - 22);
  if (Math.abs(player.vx) > 15) player.face = player.vx > 0 ? 1 : -1;
  player.hurtFor = Math.max(0, player.hurtFor - dt);

  // Little bubbles from the propeller
  player.bubbleIn -= dt * (0.5 + sp / 120);
  if (player.bubbleIn <= 0 && player.y > SURF + 10) {
    bubble(player.x - player.face * 40, player.y + rand(-4, 4), rand(1.5, 3.5));
    player.bubbleIn = 0.25;
  }

  // Air
  const atSurface = player.y < SURF + 16;
  if (atSurface) {
    if (air < 99 && Math.random() < dt * 8) sfx.air();
    air = Math.min(100, air + 70 * dt);
    lowAirWarned = false;
  } else {
    const lasts = Math.max(14, 26 - level * 1.5); // seconds of air
    air -= (100 / lasts) * dt;
    if (air < 30 && !lowAirWarned) {
      lowAirWarned = true;
      banner('Low air! 🫧<small>Swim up to the surface.</small>');
    }
    if (air <= 0) {
      air = 45;
      hurt(player.x, player.y + 1, 'air');
      if (mode !== 'play') return;
    }
  }

  // Treasure
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    const iy = it.kind === 'pearl' ? it.y + Math.sin(time * 2 + it.phase) * 5 : it.y;
    if (dist(player.x, player.y, it.x, iy) < 34) {
      items.splice(i, 1);
      collected++;
      score += POINTS[it.kind];
      addText(it.x, iy - 10, `+${POINTS[it.kind]}`, it.kind === 'pearl' ? '#fff6a8' : '#ffffff');
      burst(it.x, iy, it.kind === 'shell' ? '#ff9fb2' : it.kind === 'star' ? '#ff8a3d' : '#ffffff', 8);
      if (it.kind === 'pearl') sfx.pearl();
      else sfx.collect();
      if (!trenchOpen && collected >= goal) {
        trenchOpen = true;
        banner('The trench is open! ⬇️<small>Swim into the glowing hole to dive deeper.</small>');
      }
    }
  }

  // Into the trench
  if (trenchOpen && dist(player.x, player.y, TRENCH.x, TRENCH.y) < 44) {
    const bonus = 100 * level;
    score += bonus;
    sfx.level();
    if (hearts < MAX_HEARTS && level % 2 === 0) {
      hearts++;
      shownHearts = -1;
    }
    startLevel(level + 1);
    addText(W / 2, SURF + 60, `Level bonus +${bonus}`, '#9fffe0');
    return;
  }

  // Jellyfish drift and bob
  for (const j of jellies) {
    j.x += j.vx * dt;
    if (j.x < -30) j.x = W + 30;
    if (j.x > W + 30) j.x = -30;
    j.y = j.baseY + Math.sin(time * 1.3 + j.phase) * 30;
    if (dist(player.x, player.y, j.x, j.y + 6) < 34) hurt(j.x, j.y, 'jelly');
  }

  // Pufferfish puff up when you get close
  for (const p of puffers) {
    const near = dist(player.x, player.y, p.x, p.y) < 130;
    p.puff = clamp(p.puff + (near ? 2.5 : -1.2) * dt, 0, 1);
    p.x += p.vx * dt * (1 - p.puff * 0.7);
    if (p.x < 30 || p.x > W - 30) {
      p.vx *= -1;
      p.x = clamp(p.x, 30, W - 30);
    }
    const r = 15 * (1 + p.puff * 0.7) + (p.puff > 0.15 ? 5 * p.puff : 0);
    if (dist(player.x, player.y, p.x, p.y) < r + 18) hurt(p.x, p.y, 'puffer');
  }

  // Friendly creature wanders around
  if (friend) {
    const f = friend;
    f.turnIn -= dt;
    if (f.turnIn <= 0) {
      const a = rand(0, Math.PI * 2);
      const s = rand(30, 60);
      f.vx = Math.cos(a) * s;
      f.vy = Math.sin(a) * s * 0.5;
      f.turnIn = rand(1.5, 3.5);
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.x < 60 || f.x > W - 60) f.vx = Math.abs(f.vx) * (f.x < 60 ? 1 : -1);
    if (f.y < SURF + 70 || f.y > SEABED - 50) f.vy = Math.abs(f.vy) * (f.y < SURF + 70 ? 1 : -1);
    f.x = clamp(f.x, 50, W - 50);
    f.y = clamp(f.y, SURF + 60, SEABED - 40);

    if (!f.found && dist(player.x, player.y, f.x, f.y) < 50) {
      f.found = true;
      const info = CREATURES.find((c) => c.key === f.key)!;
      const isNew = !save.found.includes(f.key);
      score += 30;
      addText(f.x, f.y - 30, '+30', '#c9f7ff');
      burst(f.x, f.y, '#c9f7ff', 14);
      sfx.discover();
      if (isNew) {
        save.found.push(f.key);
        persist();
        foundThisRun.push(f.key);
        banner(`New creature: ${info.name}! 🎉<small>${info.fact}</small>`, 4500);
      } else {
        banner(`Hi again, ${info.name}! 👋<small>${info.fact}</small>`, 3500);
      }
    }
  }

  updateParticles(dt);
}

function updateParticles(dt: number): void {
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') {
      p.vx *= Math.pow(0.1, dt);
      p.vy *= Math.pow(0.1, dt);
    }
    if (p.kind === 'bubble' && p.y < SURF) p.life = 0;
  }
  particles = particles.filter((p) => p.life > 0);
}

// ---------------------------------------------------------------- draw

function draw(): void {
  ctx.clearRect(0, 0, W, H);
  drawBackground(ctx, level, time);

  if (trenchOpen) drawTrench(ctx, TRENCH.x, TRENCH.y, time);

  for (const it of items) drawItem(ctx, it.kind, it.x, it.y, time, it.phase);

  if (friend) {
    const face = friend.vx >= 0 ? 1 : -1;
    drawCreature(ctx, friend.key, friend.x, friend.y, face, time, friend.key === 'whale' ? 1.2 : 1);
    if (!friend.found && mode === 'play') {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(time * 4) * 0.3;
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', friend.x, friend.y - 40);
      ctx.restore();
    }
  }

  for (const p of puffers) drawPuffer(ctx, p.x, p.y, p.vx >= 0 ? 1 : -1, p.puff, time);
  for (const j of jellies) drawJelly(ctx, j.x, j.y, time, j.phase);

  for (const p of particles) {
    const a = Math.max(0, p.life / p.max);
    if (p.kind === 'bubble') drawBubble(ctx, p.x, p.y, p.r, 0.7 * a);
    else if (p.kind === 'spark') {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color!;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  if (mode !== 'title') {
    const flicker = player.hurtFor > 0 && Math.floor(time * 12) % 2 === 0;
    if (!flicker) drawSub(ctx, player.x, player.y, player.face, time, clamp(player.vy / 900, -0.25, 0.25));
  }

  // Floating score text on top of everything
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px ui-rounded, system-ui, sans-serif';
  for (const p of particles) {
    if (p.kind !== 'text') continue;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.strokeText(p.text!, p.x, p.y);
    ctx.fillStyle = p.color!;
    ctx.fillText(p.text!, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  // Darkness in the deep, with a light around the sub
  if (level >= 4 && mode !== 'title') {
    const dark = Math.min(0.75, (level - 3) * 0.15);
    const g = ctx.createRadialGradient(player.x, player.y, 60, player.x, player.y, 260);
    g.addColorStop(0, 'rgba(2,8,24,0)');
    g.addColorStop(1, `rgba(2,8,24,${dark})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, SURF, W, H - SURF);
  }
}

// ---------------------------------------------------------------- loop

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (mode === 'play') {
    time += dt;
    update(dt);
    updateHud();
  } else if (mode === 'title') {
    time += dt;
    // Gentle demo scene behind the menu
    if (friend) {
      friend.x += 30 * dt;
      if (friend.x > W + 60) friend.x = -60;
    }
    updateParticles(dt);
    if (Math.random() < dt * 3) bubble(rand(0, W), SEABED, rand(2, 5));
  }
  draw();
  requestAnimationFrame(frame);
}

// Menu backdrop: a clownfish swimming by.
friend = { key: 'clownfish', x: 100, y: 300, vx: 1, vy: 0, turnIn: 0, found: true };
items = [
  { kind: 'shell', x: 160, y: SEABED - 10, phase: 0 },
  { kind: 'star', x: 520, y: SEABED - 12, phase: 1 },
  { kind: 'pearl', x: 640, y: 250, phase: 2 },
];
renderDex();
showScreen('title');
updateHud();
requestAnimationFrame(frame);

// Handy for testing in the browser console.
(window as unknown as { oceanDive: unknown }).oceanDive = {
  get state() {
    return { mode, level, score, hearts, air: Math.round(air), collected, goal, trenchOpen, items: items.length, friendFound: friend?.found };
  },
  player,
  items: () => items,
  friend: () => friend,
};
