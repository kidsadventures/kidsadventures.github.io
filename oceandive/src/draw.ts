// Everything that gets painted on the canvas.

export const W = 800;
export const H = 500;
/** Water line. */
export const SURF = 70;
/** Top of the sand. */
export const SEABED = 455;

export type ItemKind = 'shell' | 'star' | 'pearl';
export type CreatureKey = 'clownfish' | 'seahorse' | 'turtle' | 'octopus' | 'manta' | 'angler' | 'whale';

export interface CreatureInfo {
  key: CreatureKey;
  name: string;
  fact: string;
}

export const CREATURES: CreatureInfo[] = [
  { key: 'clownfish', name: 'Clownfish', fact: 'Clownfish live safely among the stinging arms of sea anemones.' },
  { key: 'seahorse', name: 'Seahorse', fact: 'Seahorse dads carry the eggs in a pouch until the babies hatch.' },
  { key: 'turtle', name: 'Sea turtle', fact: 'Sea turtles can hold their breath for hours while they rest.' },
  { key: 'octopus', name: 'Octopus', fact: 'An octopus has three hearts and blue blood.' },
  { key: 'manta', name: 'Manta ray', fact: 'Manta rays have one of the biggest brains of any fish.' },
  { key: 'angler', name: 'Anglerfish', fact: 'Anglerfish use a glowing lure on their head to catch food in the dark.' },
  { key: 'whale', name: 'Blue whale', fact: 'The blue whale is the biggest animal that has ever lived.' },
];

type Ctx = CanvasRenderingContext2D;

// ---------------------------------------------------------------- colour helpers

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  const f = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgb(${f(r1, r2)},${f(g1, g2)},${f(b1, b2)})`;
}

/** 0 at the first level, 1 in the deepest, darkest water. */
export function depthOf(level: number): number {
  return Math.min(1, (level - 1) / 6);
}

// Fixed scenery so it doesn't jump around between frames.
const WEEDS = Array.from({ length: 11 }, (_, i) => ({
  x: 30 + i * 72 + ((i * 37) % 30),
  h: 40 + ((i * 53) % 45),
  c: i % 3,
}));
const ROCKS = [
  { x: 120, r: 26 }, { x: 330, r: 18 }, { x: 610, r: 30 }, { x: 735, r: 16 },
];

// ---------------------------------------------------------------- scene

export function drawBackground(ctx: Ctx, level: number, t: number): void {
  const d = depthOf(level);

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, SURF);
  sky.addColorStop(0, mix('#8fd3ff', '#3a4f7a', d));
  sky.addColorStop(1, mix('#e6f6ff', '#8aa0c8', d));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, SURF);

  // Water
  const water = ctx.createLinearGradient(0, SURF, 0, H);
  water.addColorStop(0, mix('#3fb6e8', '#123a6b', d));
  water.addColorStop(1, mix('#1a6fb0', '#050d24', d));
  ctx.fillStyle = water;
  ctx.fillRect(0, SURF, W, H - SURF);

  // Light rays, fading as we go deeper
  ctx.save();
  ctx.globalAlpha = 0.12 * (1 - d);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const x = 80 + i * 170 + Math.sin(t * 0.3 + i) * 20;
    ctx.beginPath();
    ctx.moveTo(x, SURF);
    ctx.lineTo(x + 40, SURF);
    ctx.lineTo(x + 140, H);
    ctx.lineTo(x + 60, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Surface waves
  ctx.fillStyle = mix('#bfeaff', '#5a7aa8', d);
  ctx.beginPath();
  ctx.moveTo(0, SURF - 4);
  for (let x = 0; x <= W; x += 10) ctx.lineTo(x, SURF + Math.sin(x / 40 + t * 2) * 3);
  ctx.lineTo(W, SURF + 6);
  ctx.lineTo(0, SURF + 6);
  ctx.closePath();
  ctx.fill();

  // Seaweed
  const weedCols = ['#3fa34d', '#2e8b57', '#6bbf59'];
  ctx.lineCap = 'round';
  for (const w of WEEDS) {
    ctx.strokeStyle = mix(weedCols[w.c], '#0f2d2a', d * 0.8);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(w.x, SEABED + 4);
    const sway = Math.sin(t * 1.2 + w.x) * 10;
    ctx.quadraticCurveTo(w.x + sway, SEABED - w.h / 2, w.x + sway * 1.4, SEABED - w.h);
    ctx.stroke();
  }

  // Rocks
  ctx.fillStyle = mix('#7d8a96', '#1d2533', d);
  for (const r of ROCKS) {
    ctx.beginPath();
    ctx.ellipse(r.x, SEABED + 4, r.r * 1.4, r.r, 0, Math.PI, 0);
    ctx.fill();
  }

  // Sand
  ctx.fillStyle = mix('#f2d49b', '#3b3a4a', d);
  ctx.beginPath();
  ctx.moveTo(0, SEABED);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, SEABED + Math.sin(x / 70) * 5);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
}

export function drawTrench(ctx: Ctx, x: number, y: number, t: number): void {
  ctx.save();
  const glow = 0.5 + Math.sin(t * 4) * 0.25;
  const g = ctx.createRadialGradient(x, y, 4, x, y, 70);
  g.addColorStop(0, `rgba(120,255,220,${glow})`);
  g.addColorStop(1, 'rgba(120,255,220,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 70, y - 70, 140, 140);
  ctx.fillStyle = '#04101f';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 46, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bouncing arrow
  const ay = y - 46 + Math.sin(t * 5) * 6;
  ctx.fillStyle = '#9fffe0';
  ctx.beginPath();
  ctx.moveTo(x - 14, ay);
  ctx.lineTo(x + 14, ay);
  ctx.lineTo(x, ay + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 5, ay - 14, 10, 15);
  ctx.restore();
}

// ---------------------------------------------------------------- player

export function drawSub(ctx: Ctx, x: number, y: number, face: number, t: number, tilt: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.rotate(tilt);

  // Propeller
  ctx.fillStyle = '#f2a33a';
  ctx.save();
  ctx.translate(-36, 0);
  ctx.scale(1, Math.sin(t * 25));
  ctx.beginPath();
  ctx.ellipse(-4, 0, 4, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d88a1f';
  ctx.fillRect(-36, -3, 8, 6);

  // Tower and periscope
  ctx.fillStyle = '#f2b928';
  ctx.beginPath();
  ctx.roundRect(-10, -27, 22, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#c98d12';
  ctx.fillRect(4, -37, 4, 12);
  ctx.fillRect(4, -37, 10, 4);

  // Body
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.ellipse(0, 0, 32, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2b928';
  ctx.beginPath();
  ctx.ellipse(0, 6, 30, 10, 0, 0, Math.PI);
  ctx.fill();

  // Windows
  for (const [wx, r] of [[13, 8], [-7, 5]] as const) {
    ctx.fillStyle = '#8a6a12';
    ctx.beginPath();
    ctx.arc(wx, -2, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9fe6ff';
    ctx.beginPath();
    ctx.arc(wx, -2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(wx - r * 0.35, -2 - r * 0.35, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- hazards

export function drawJelly(ctx: Ctx, x: number, y: number, t: number, phase: number): void {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(t * 3 + phase) * 0.08;
  ctx.strokeStyle = 'rgba(255,170,220,0.8)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 7, 2);
    for (let k = 1; k <= 4; k++) {
      ctx.lineTo(i * 7 + Math.sin(t * 4 + phase + k + i) * 4, 2 + k * 8);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,120,200,0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22 * pulse, 18 / pulse, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(-8, -9, 5, 3, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPuffer(ctx: Ctx, x: number, y: number, face: number, puff: number, t: number): void {
  const r = 15 * (1 + puff * 0.7);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  // Tail
  ctx.fillStyle = '#e8a02c';
  ctx.beginPath();
  ctx.moveTo(-r + 2, 0);
  ctx.lineTo(-r - 12, -8 + Math.sin(t * 10) * 2);
  ctx.lineTo(-r - 12, 8 + Math.sin(t * 10) * 2);
  ctx.closePath();
  ctx.fill();
  // Spikes
  if (puff > 0.15) {
    ctx.strokeStyle = '#b06b10';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a) * (r + 7 * puff), Math.sin(a) * (r + 7 * puff));
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffc94a';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.35, r * 0.7, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eye
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(r * 0.45, -r * 0.25, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(r * 0.5, -r * 0.25, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- treasure

export function drawItem(ctx: Ctx, kind: ItemKind, x: number, y: number, t: number, phase: number): void {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'shell') {
    ctx.fillStyle = '#ff9fb2';
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.arc(0, 10, 18, Math.PI * 1.1, Math.PI * 1.9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e06c86';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 10);
      const a = -Math.PI / 2 + i * 0.28;
      ctx.lineTo(Math.cos(a) * 17, 10 + Math.sin(a) * 17);
      ctx.stroke();
    }
    ctx.fillStyle = '#e06c86';
    ctx.fillRect(-5, 8, 10, 4);
  } else if (kind === 'star') {
    ctx.rotate(Math.sin(t + phase) * 0.15);
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 7 : 16;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd0a8';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 8, Math.sin(a) * 8, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.translate(0, Math.sin(t * 2 + phase) * 5);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
    const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, 9);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#d9d3f0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBubble(ctx: Ctx, x: number, y: number, r: number, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- friendly creatures

function eye(ctx: Ctx, x: number, y: number, r = 3.5): void {
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(x + r * 0.25, y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

/** Draws a creature centred on (x, y), facing right when face = 1. */
export function drawCreature(ctx: Ctx, key: CreatureKey, x: number, y: number, face: number, t: number, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face * scale, scale);
  const wig = Math.sin(t * 6);

  switch (key) {
    case 'clownfish': {
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-30, -10 + wig * 2);
      ctx.lineTo(-30, 10 + wig * 2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#fff';
      for (const sx of [-10, 6]) ctx.fillRect(sx, -15, 6, 30);
      ctx.restore();
      eye(ctx, 13, -3);
      break;
    }
    case 'seahorse': {
      ctx.translate(0, Math.sin(t * 2) * 3);
      ctx.fillStyle = '#ffb43a';
      ctx.strokeStyle = '#ffb43a';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(-12, 8, 0, 18);
      ctx.quadraticCurveTo(10, 26, 2, 30);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -2, 9, 14, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(2, -18, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(6, -18);
      ctx.lineTo(18, -14);
      ctx.stroke();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.ellipse(-9, 0, 4, 7 + wig, 0, 0, Math.PI * 2);
      ctx.fill();
      eye(ctx, 4, -20, 3);
      break;
    }
    case 'turtle': {
      ctx.fillStyle = '#8fd17a';
      for (const [fx, fy, s] of [[12, -14, 1], [12, 14, -1], [-14, -12, 1], [-14, 12, -1]] as const) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(s * (0.4 + wig * 0.3));
        ctx.beginPath();
        ctx.ellipse(0, s * -4, 6, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.ellipse(30, 0, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4f8a3c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3a6b2c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -17); ctx.lineTo(-8, 17);
      ctx.moveTo(8, -17); ctx.lineTo(8, 17);
      ctx.moveTo(-25, 0); ctx.lineTo(25, 0);
      ctx.stroke();
      eye(ctx, 33, -3, 2.5);
      break;
    }
    case 'octopus': {
      ctx.strokeStyle = '#b36ad9';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const bx = -15 + i * 6;
        ctx.beginPath();
        ctx.moveTo(bx, 6);
        ctx.quadraticCurveTo(bx + Math.sin(t * 4 + i) * 10, 20, bx + Math.sin(t * 4 + i + 1) * 8, 32);
        ctx.stroke();
      }
      ctx.fillStyle = '#c47be8';
      ctx.beginPath();
      ctx.ellipse(0, -6, 20, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9a3f2';
      ctx.beginPath();
      ctx.arc(-7, -14, 3, 0, Math.PI * 2);
      ctx.arc(5, -18, 2, 0, Math.PI * 2);
      ctx.fill();
      eye(ctx, -6, -2, 4);
      eye(ctx, 8, -2, 4);
      break;
    }
    case 'manta': {
      const flap = wig * 10;
      ctx.fillStyle = '#34495e';
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.quadraticCurveTo(0, -30 - flap, -14, -34 - flap);
      ctx.quadraticCurveTo(-10, -8, -22, 0);
      ctx.quadraticCurveTo(-10, 8, -14, 34 + flap);
      ctx.quadraticCurveTo(0, 30 + flap, 24, 0);
      ctx.fill();
      ctx.strokeStyle = '#34495e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(-44, Math.sin(t * 3) * 4);
      ctx.stroke();
      ctx.fillStyle = '#dfe8ef';
      ctx.beginPath();
      ctx.ellipse(6, 0, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      eye(ctx, 18, -6, 2.5);
      eye(ctx, 18, 6, 2.5);
      break;
    }
    case 'angler': {
      // Glowing lure
      const g = ctx.createRadialGradient(26, -30, 1, 26, -30, 18);
      g.addColorStop(0, 'rgba(255,250,170,0.95)');
      g.addColorStop(1, 'rgba(255,250,170,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(26, -30, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5b4a6e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, -18);
      ctx.quadraticCurveTo(14, -40, 26, -30);
      ctx.stroke();
      ctx.fillStyle = '#fffbd0';
      ctx.beginPath();
      ctx.arc(26, -30, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4b3d5c';
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(-34, -10 + wig * 2);
      ctx.lineTo(-34, 10 + wig * 2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      // Toothy grin
      ctx.fillStyle = '#1a1424';
      ctx.beginPath();
      ctx.ellipse(12, 8, 10, 6, 0, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(4 + i * 5, 8);
        ctx.lineTo(6.5 + i * 5, 12);
        ctx.lineTo(9 + i * 5, 8);
        ctx.fill();
      }
      eye(ctx, 8, -6, 4);
      break;
    }
    case 'whale': {
      ctx.fillStyle = '#4a7fc1';
      ctx.beginPath();
      ctx.moveTo(-34, 0);
      ctx.lineTo(-50, -12 + wig * 3);
      ctx.lineTo(-46, 0);
      ctx.lineTo(-50, 12 + wig * 3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, 40, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b9d4f0';
      ctx.beginPath();
      ctx.ellipse(6, 9, 30, 9, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#8fb3dd';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-10 + i * 8, 10);
        ctx.lineTo(-6 + i * 8, 17);
        ctx.stroke();
      }
      eye(ctx, 24, -4, 3);
      break;
    }
  }
  ctx.restore();
}
