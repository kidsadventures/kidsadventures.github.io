// Tiny sound effects made on the fly with Web Audio (no sound files needed).

let ac: AudioContext | null = null;
let muted = false;

export const isMuted = (): boolean => muted;
export function setMuted(m: boolean): void {
  muted = m;
}

function ctx(): AudioContext | null {
  if (muted) return null;
  if (!ac) {
    try {
      ac = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ac.state === 'suspended') void ac.resume();
  return ac;
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; to?: number; delay?: number } = {}): void {
  const a = ctx();
  if (!a) return;
  const start = a.currentTime + (opts.delay ?? 0);
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, start);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, start + dur);
  gain.gain.setValueAtTime(opts.vol ?? 0.15, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

let lastEat = 0;
export const sfx = {
  /** Throttled so a big snack doesn't turn into a buzz. */
  eat: () => {
    const now = performance.now();
    if (now - lastEat < 70) return;
    lastEat = now;
    tone(600 + Math.random() * 500, 0.06, { type: 'triangle', vol: 0.06 });
  },
  start: () => [392, 523, 659].forEach((f, i) => tone(f, 0.15, { type: 'triangle', delay: i * 0.08 })),
  pop: () => {
    tone(300, 0.35, { to: 60, type: 'square', vol: 0.08 });
    tone(900, 0.2, { to: 200, type: 'triangle', vol: 0.08 });
  },
  gotOne: () => [660, 880, 1100].forEach((f, i) => tone(f, 0.14, { type: 'triangle', delay: i * 0.07 })),
};
