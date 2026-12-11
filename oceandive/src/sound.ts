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

export const sfx = {
  collect: () => tone(880, 0.12, { to: 1320, type: 'triangle' }),
  pearl: () => {
    tone(1046, 0.1, { type: 'triangle' });
    tone(1568, 0.16, { type: 'triangle', delay: 0.08 });
  },
  hurt: () => tone(220, 0.3, { to: 90, type: 'square', vol: 0.08 }),
  air: () => tone(500, 0.08, { to: 900, vol: 0.06 }),
  discover: () => [660, 830, 990, 1320].forEach((f, i) => tone(f, 0.18, { type: 'triangle', delay: i * 0.09 })),
  level: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, { type: 'sine', delay: i * 0.1, vol: 0.18 })),
  over: () => [392, 330, 262].forEach((f, i) => tone(f, 0.3, { type: 'triangle', delay: i * 0.18 })),
};
