// Draws, moves and animates one SVG dog. Knows nothing about stats.
import { type BreedKey, type CoatKey, type Shape, BREEDS, COATS } from './breeds';
import { svg, wait } from './util';

export const GROUND = 330;
export const MIN_X = 190;
export const MAX_X = 740;

interface Geometry {
  headX: number;
  headY: number;
  mouthX: number;
  top: number;
  markup: string;
}

const EARS: Record<Shape['ear'], string> = {
  floppy: `<g transform="translate(-9 -19)"><g class="ear-anim"><path class="coat-dark" d="M0 0 C -14 2 -21 22 -14 37 C -8 42 3 31 5 14 Z"/></g></g>`,
  long: `<g transform="translate(-9 -19)"><g class="ear-anim"><path class="coat-dark" d="M0 0 C -16 2 -25 30 -17 50 C -9 57 4 40 5 14 Z"/></g></g>`,
  pointy: `<g transform="translate(-4 -18)"><g class="ear-anim">
      <path class="coat-dark" d="M-10 4 L -4 -26 L 12 0 Z"/>
      <path d="M-6 0 L -3.5 -16 L 6 -1 Z" fill="var(--muzzle)" opacity=".7"/></g></g>`,
  fluffy: `<circle class="coat" cx="-2" cy="-24" r="12"/>
    <g transform="translate(-9 -12)"><g class="ear-anim">
      <circle class="coat-dark" cx="-4" cy="6" r="11"/><circle class="coat-dark" cx="-7" cy="20" r="10"/><circle class="coat-dark" cx="-2" cy="31" r="8"/></g></g>`,
};

const TAILS: Record<Shape['tail'], { markup: string; top: number }> = {
  normal: { top: -34, markup: `<path class="coat-stroke" d="M0 0 Q -18 -8 -24 -34" fill="none" stroke-width="11" stroke-linecap="round"/>` },
  curly: { top: -40, markup: `<path class="coat-stroke" d="M0 0 C -10 -14 -26 -18 -24 -30 C -22 -40 -8 -38 -10 -28" fill="none" stroke-width="9" stroke-linecap="round"/>` },
  stub: { top: -8, markup: `<path class="coat-stroke" d="M0 0 L -9 -7" fill="none" stroke-width="12" stroke-linecap="round"/>` },
  fluffy: { top: -44, markup: `<path class="coat-stroke" d="M0 0 Q -26 -14 -16 -42" fill="none" stroke-width="17" stroke-linecap="round"/>` },
  pom: { top: -44, markup: `<path class="coat-stroke" d="M0 0 Q -14 -10 -18 -30" fill="none" stroke-width="6" stroke-linecap="round"/><circle class="coat" cx="-18" cy="-34" r="10"/>` },
  whip: { top: -22, markup: `<path class="coat-stroke" d="M0 0 Q -24 0 -34 -20" fill="none" stroke-width="8" stroke-linecap="round"/>` },
};

/** Builds the dog's SVG markup from its breed's shape. Local coords: facing right, paws at y=0. */
export function buildDog(shape: Shape): Geometry {
  const L = shape.leg;
  const rx = shape.body;
  const ry = shape.bodyH;
  const cy = -(L + 12);
  const hip = -L;
  const headX = rx - 7;
  const headY = cy - 24;
  const tailX = -(rx - 6);
  const tailY = cy - 6;
  const short = shape.snout === 'short';
  const earTop = shape.ear === 'pointy' ? -44 : shape.ear === 'fluffy' ? -36 : -25;
  const top = Math.min(headY + earTop, tailY + TAILS[shape.tail].top);

  const leg = (cls: string, x: number, near: boolean) => `
    <g class="leg ${cls}" transform="translate(${x.toFixed(1)} ${hip})"><g class="leg-swing">
      <rect class="${near ? 'coat' : 'coat-dark'}" x="-7.5" y="0" width="15" height="${L}" rx="7.5"/>
      ${near ? `<ellipse class="coat" cx="2" cy="${L - 2}" rx="10" ry="5"/>` : ''}
    </g></g>`;
  const blob = (cls: string, fx: number, dy: number, w: number, h: number) =>
    `<ellipse class="${cls}" cx="${(fx * rx).toFixed(1)}" cy="${cy + dy}" rx="${w}" ry="${h}"/>`;

  const snout = short
    ? `<ellipse class="muzzle" cx="14" cy="8" rx="12" ry="10"/>
       <path class="tongue" d="M17 15 q 1 11 6 10 q 4 -1 2 -11 z"/>
       <path class="mouth" d="M12 14 q 5 5 10 0"/>
       <ellipse class="nose" cx="23" cy="2" rx="5" ry="4"/>`
    : `<ellipse class="muzzle" cx="22" cy="8" rx="19" ry="12"/>
       <path class="tongue" d="M27 17 q 1 13 7 12 q 5 -1 3 -13 z"/>
       <path class="mouth" d="M24 15 q 6 6 13 0"/>
       <ellipse class="nose" cx="39" cy="3" rx="6.5" ry="5"/>`;

  const markup = `
  <g class="dog-scale">
    <ellipse class="select-ring" cx="4" cy="1" rx="${rx + 16}" ry="11"/>
    <ellipse class="shadow" cx="5" cy="1" rx="${rx + 5}" ry="7"/>
    <g class="dog-flip"><g class="dog-body">
      <g transform="translate(${tailX} ${tailY})"><g class="tail">${TAILS[shape.tail].markup}</g></g>
      ${leg('leg-b back', -0.53 * rx, false)}
      ${leg('leg-a front', 0.7 * rx, false)}
      <ellipse class="coat" cx="0" cy="${cy}" rx="${rx}" ry="${ry}"/>
      <ellipse class="saddle" cx="${(-0.12 * rx).toFixed(1)}" cy="${cy - ry * 0.45}" rx="${(0.6 * rx).toFixed(1)}" ry="${(ry * 0.55).toFixed(1)}"/>
      ${blob('spot', -0.35, -10, 9, 6)}${blob('spot', 0.21, 10, 7, 5)}${blob('spot', -0.7, 8, 6, 4)}${blob('spot', 0.49, -14, 5, 4)}
      ${blob('dirt', -0.18, 14, 12, 6)}${blob('dirt', 0.42, -2, 7, 5)}${blob('dirt', -0.67, -8, 6, 4)}
      ${leg('leg-a back', -0.74 * rx, true)}
      ${leg('leg-b front', 0.49 * rx, true)}
      <g transform="translate(${headX} ${headY})">
        <rect class="collar" x="-20" y="-4" width="11" height="34" rx="5" transform="rotate(-25 -15 13)"/>
        <circle class="tag" cx="-6" cy="29" r="4.5"/>
        <g class="head-anim">
          <circle class="coat" r="25"/>
          <ellipse class="spot" cx="-6" cy="-14" rx="6" ry="4"/>
          ${snout}
          <g class="eye-open">
            <ellipse class="eye" cx="9" cy="-6" rx="4.2" ry="4.8"/>
            <circle cx="10.6" cy="-7.8" r="1.4" fill="#fff"/>
          </g>
          <path class="eye-closed" d="M4 -5 q 5 4 10 0"/>
          ${EARS[shape.ear]}
        </g>
      </g>
      <g class="flies" transform="translate(-5 ${cy - 48})">
        <g class="fly-orbit"><circle cx="28" cy="0" r="2.4"/></g>
        <g class="fly-orbit o2"><circle cx="-22" cy="6" r="2.2"/></g>
      </g>
    </g></g>
  </g>`;

  return { headX, headY, mouthX: headX + (short ? 22 : 32), top, markup };
}

/** Sets a dog element's coat colors and breed-specific CSS variables. */
export function paint(el: SVGGElement, breed: BreedKey, coat: CoatKey, geo: Geometry): void {
  const c = COATS[coat];
  const s = el.style;
  s.setProperty('--coat', c.coat);
  s.setProperty('--coat-dark', c.dark);
  s.setProperty('--muzzle', c.muzzle);
  s.setProperty('--spot', c.spot);
  s.setProperty('--eye-ring', c.eyeRing);
  s.setProperty('--saddle', c.saddle ?? 'none');
  // how far to drop when lying down, and where the back is when upside-down
  const shape = BREEDS[breed].shape;
  s.setProperty('--lie', `${Math.max(4, shape.leg - 18)}px`);
  s.setProperty('--flop-y', `${(-(shape.leg + 12) - shape.bodyH - geo.top - 4).toFixed(0)}px`);
  el.classList.toggle('coat-dalmatian', coat === 'dalmatian');
  el.classList.toggle('has-saddle', !!c.saddle);
}

export class DogView {
  x = 400;
  dir: 1 | -1 = 1;
  size = 1;
  /** Where its paws touch down (the yard by default; the living room floor is lower). */
  ground = GROUND;
  readonly el: SVGGElement;

  private geo: Geometry;
  private scaleEl: SVGGElement;
  private flipEl: SVGGElement;
  private overlay: SVGGElement;
  private speech: SVGGElement;
  private speechText: SVGTextElement;
  private speechBg: SVGRectElement;
  private needEl: SVGGElement;
  private needIcon: SVGTextElement;
  private speechTimer = 0;

  private target: number | null = null;
  private speed = 120;
  private onArrive: (() => void) | null = null;
  private destroyed = false;

  constructor(layer: SVGGElement, overlayLayer: SVGGElement, breed: BreedKey, coat: CoatKey) {
    this.geo = buildDog(BREEDS[breed].shape);
    this.el = svg('g', { class: 'dog' });
    this.el.innerHTML = this.geo.markup;
    paint(this.el, breed, coat, this.geo);
    layer.append(this.el);
    this.scaleEl = this.el.querySelector('.dog-scale')!;
    this.flipEl = this.el.querySelector('.dog-flip')!;

    this.overlay = svg('g', { class: 'dog-overlay', 'pointer-events': 'none' });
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

  /** Hide or show the dog and its speech bubble (e.g. while another dog is at the park). */
  setHidden(hidden: boolean): void {
    this.el.style.display = hidden ? 'none' : '';
    this.overlay.style.display = hidden ? 'none' : '';
  }

  get moving(): boolean {
    return this.target !== null;
  }

  get speaking(): boolean {
    return !this.speech.classList.contains('hidden');
  }

  /** Walk (or run) to x. Resolves on arrival, or when another move/stop replaces it. */
  moveTo(x: number, speed = 120): Promise<void> {
    if (this.destroyed) return Promise.resolve(); // nothing will ever move it again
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

  /** Play a one-shot CSS animation class (e.g. backflip) on the flip group. */
  async play(cls: string, ms: number): Promise<void> {
    this.flipEl.classList.remove(cls);
    void this.flipEl.getBoundingClientRect(); // restart the animation
    this.flipEl.classList.add(cls);
    await wait(ms);
    this.flipEl.classList.remove(cls);
  }

  /** Mouth position in scene coordinates (for carrying the ball). */
  mouth(): { x: number; y: number } {
    return { x: this.x + this.geo.mouthX * this.size * this.dir, y: this.ground + (this.geo.headY + 18) * this.size };
  }

  head(): { x: number; y: number } {
    return { x: this.x + this.geo.headX * this.size * this.dir, y: this.ground + (this.geo.headY - 11) * this.size };
  }

  /** Distance from the dog's center to its mouth, for lining up with bowls and balls. */
  reach(): number {
    return (this.geo.mouthX - 7) * this.size;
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
    this.el.classList.toggle('running', this.target !== null && this.speed > 200);
    this.render();
  }

  private finishMove(): void {
    const done = this.onArrive;
    this.onArrive = null;
    done?.();
  }

  private render(): void {
    this.el.setAttribute('transform', `translate(${this.x.toFixed(1)} ${this.ground})`);
    this.scaleEl.setAttribute('transform', `scale(${this.dir * this.size} ${this.size})`);
    this.overlay.setAttribute(
      'transform',
      `translate(${(this.x + (this.geo.headX - 30) * this.dir * this.size).toFixed(1)} ${(this.ground + (this.geo.headY - 55) * this.size).toFixed(1)})`,
    );
  }
}
