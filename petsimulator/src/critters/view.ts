// Draws, moves and animates one cat, parrot or gerbil. Knows nothing about stats.
import { svg } from '../util';
import { critterMarkup } from './draw';
import { type Species, type Variant } from './species';

export class CritterView {
  x = 400;
  /** Height above the species' ground line (jumping, flying, on the couch). */
  lift = 0;
  dir: 1 | -1 = 1;
  size: number;
  /** Where its feet touch down: its own home by default, or the yard when visiting. */
  ground: number;
  readonly el: SVGGElement;

  private scaleEl: SVGGElement;
  private overlay: SVGGElement;
  private speech: SVGGElement;
  private speechText: SVGTextElement;
  private speechBg: SVGRectElement;
  private needEl: SVGGElement;
  private needIcon: SVGTextElement;
  private speechTimer = 0;
  private target: number | null = null;
  private speed = 100;
  private onArrive: (() => void) | null = null;
  private destroyed = false;

  constructor(layer: SVGGElement, overlayLayer: SVGGElement, readonly sp: Species, variant: Variant) {
    this.size = sp.size;
    this.ground = sp.ground;
    this.el = svg('g', { class: `crit ${sp.key}` });
    this.scaleEl = svg('g', { class: 'crit-scale' });
    this.scaleEl.innerHTML = critterMarkup(sp.key, variant);
    this.el.append(this.scaleEl);
    layer.append(this.el);

    this.overlay = svg('g', { 'pointer-events': 'none' });
    this.overlay.innerHTML = `
      <g class="need hidden" transform="translate(30 -6)">
        <circle cx="-16" cy="30" r="5" fill="#fff"/><circle cx="-24" cy="42" r="3" fill="#fff"/>
        <circle r="21" fill="#fff" stroke="#0002"/>
        <text text-anchor="middle" dominant-baseline="central" font-size="20"></text>
      </g>
      <g class="speech hidden">
        <rect y="-17" height="34" rx="14" fill="#fff" stroke="#0002"/>
        <text text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="700" fill="#2d2a26"></text>
      </g>`;
    overlayLayer.append(this.overlay);
    this.speech = this.overlay.querySelector('.speech')!;
    this.speechText = this.speech.querySelector('text')!;
    this.speechBg = this.speech.querySelector('rect')!;
    this.needEl = this.overlay.querySelector('.need')!;
    this.needIcon = this.needEl.querySelector('text')!;
  }

  destroy(): void {
    this.destroyed = true;
    this.stop();
    clearTimeout(this.speechTimer);
    this.el.remove();
    this.overlay.remove();
  }

  get moving(): boolean {
    return this.target !== null;
  }

  get speaking(): boolean {
    return !this.speech.classList.contains('hidden');
  }

  moveTo(x: number, speed = this.sp.speed): Promise<void> {
    if (this.destroyed) return Promise.resolve();
    this.finishMove();
    this.target = x;
    this.speed = speed;
    return new Promise((resolve) => (this.onArrive = resolve));
  }

  stop(): void {
    this.target = null;
    this.finishMove();
    this.el.classList.remove('walking', 'running');
  }

  face(dir: 1 | -1): void {
    this.dir = dir;
  }

  flag(cls: string, on: boolean): void {
    this.el.classList.toggle(cls, on);
  }

  /** A see-through exercise ball around it (gerbils out in the yard). */
  setBall(on: boolean): void {
    this.el.querySelector('.play-ball')?.remove();
    if (!on) return;
    const ball = svg('g', { class: 'play-ball', 'pointer-events': 'none' });
    ball.innerHTML = `<circle cy="-24" r="26" fill="#bfe8ff55" stroke="#7fc7ef" stroke-width="2.5"/>
      <path d="M-14 -38 a 18 18 0 0 1 16 -8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    this.el.append(ball);
  }

  setHidden(hidden: boolean): void {
    this.el.style.display = hidden ? 'none' : '';
    this.overlay.style.display = hidden ? 'none' : '';
  }

  say(text: string, ms = 1900): void {
    this.speechText.textContent = text;
    this.speech.classList.remove('hidden');
    const w = this.speechText.getComputedTextLength() + 28;
    this.speechBg.setAttribute('width', String(w));
    this.speechBg.setAttribute('x', String(-w / 2));
    clearTimeout(this.speechTimer);
    this.speechTimer = window.setTimeout(() => this.hush(), ms);
  }

  hush(): void {
    this.speech.classList.add('hidden');
  }

  showNeed(icon: string | null): void {
    this.needEl.classList.toggle('hidden', icon === null);
    if (icon) this.needIcon.textContent = icon;
  }

  /** Head position in scene coordinates. */
  head(): { x: number; y: number } {
    const [hx, hy] = this.sp.head;
    return { x: this.x + hx * this.size * this.dir, y: this.ground - this.lift + hy * this.size };
  }

  mouth(): { x: number; y: number } {
    const h = this.head();
    return { x: this.x + this.sp.mouthX * this.size * this.dir, y: h.y + 6 * this.size };
  }

  /** Distance from center to mouth, for lining up with food dishes. */
  reach(): number {
    return this.sp.mouthX * this.size;
  }

  update(dt: number): void {
    if (this.target !== null) {
      const d = this.target - this.x;
      const step = this.speed * dt;
      if (Math.abs(d) <= step) {
        this.x = this.target;
        this.target = null;
        this.finishMove();
      } else {
        this.x += Math.sign(d) * step;
        this.dir = d > 0 ? 1 : -1;
      }
    }
    this.el.classList.toggle('walking', this.target !== null);
    this.el.classList.toggle('running', this.target !== null && this.speed > this.sp.speed * 1.6);
    this.render();
  }

  private finishMove(): void {
    const done = this.onArrive;
    this.onArrive = null;
    done?.();
  }

  private render(): void {
    const y = this.ground - this.lift;
    this.el.setAttribute('transform', `translate(${this.x.toFixed(1)} ${y.toFixed(1)})`);
    this.scaleEl.setAttribute('transform', `scale(${this.dir * this.size} ${this.size})`);
    const h = this.head();
    this.overlay.setAttribute('transform', `translate(${(h.x - 10 * this.dir).toFixed(1)} ${(h.y - 50).toFixed(1)})`);
  }
}
