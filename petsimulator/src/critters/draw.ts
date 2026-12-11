// SVG drawings for cats, parrots and gerbils, and the rooms they live in.
// Animals face right with their feet at y = 0.
import { type SpeciesKey, type Variant } from './species';

function cat(v: Variant): string {
  const c = v.colors;
  const p = v.pattern ?? 'solid';
  const points = p === 'points';
  const legColor = points ? c.dark : c.fur;
  const stripes = p === 'tabby'
    ? `<g fill="${c.dark}" opacity=".85">
        <path d="M-14 -43 q 4 10 -2 16 q 8 -6 6 -17 z"/><path d="M-2 -44 q 4 10 -2 16 q 8 -6 6 -17 z"/>
        <path d="M-26 -38 q 4 8 -1 13 q 7 -5 5 -14 z"/><path d="M10 -42 q 3 8 -1 13 q 6 -5 4 -13 z"/>
      </g>`
    : '';
  const tuxChest = p === 'tuxedo' ? `<ellipse cx="22" cy="-30" rx="12" ry="14" fill="${c.belly}"/>` : '';
  const paws = p === 'tuxedo' ? c.belly : legColor;
  return `
    <path class="c-tail" d="M-30 -30 C -58 -36 -56 -74 -42 -80" fill="none" stroke="${points ? c.dark : c.fur}" stroke-width="8" stroke-linecap="round"/>
    ${p === 'tabby' ? `<path d="M-49 -52 l6 3 M-52 -62 l7 1 M-48 -72 l6 -1" stroke="${c.dark}" stroke-width="3" stroke-linecap="round"/>` : ''}
    <rect x="-27" y="-16" width="10" height="16" rx="4" fill="${legColor}"/>
    <rect x="-14" y="-16" width="10" height="16" rx="4" fill="${legColor}"/>
    <ellipse cx="0" cy="-27" rx="34" ry="18" fill="${c.fur}"/>
    <ellipse cx="4" cy="-17" rx="22" ry="8" fill="${c.belly}"/>
    ${stripes}${tuxChest}
    <rect x="12" y="-18" width="10" height="18" rx="4" fill="${legColor}"/>
    <rect x="24" y="-18" width="10" height="18" rx="4" fill="${legColor}"/>
    <rect x="12" y="-5" width="10" height="5" rx="2.5" fill="${paws}"/><rect x="24" y="-5" width="10" height="5" rx="2.5" fill="${paws}"/>
    <g transform="translate(32 -48)"><g class="c-head">
      <path d="M-14 -6 L-12 -27 L-1 -14 Z" fill="${points ? c.dark : c.fur}"/>
      <path d="M2 -14 L12 -28 L16 -6 Z" fill="${points ? c.dark : c.fur}"/>
      <path d="M-10 -10 L-10 -21 L-4 -14 Z M5 -14 L11 -22 L12 -9 Z" fill="#f4a7b0"/>
      <circle r="17" fill="${c.fur}"/>
      ${points ? `<ellipse cx="9" cy="4" rx="11" ry="9" fill="${c.dark}" opacity=".8"/>` : ''}
      ${p === 'tabby' ? `<path d="M-6 -15 l2 7 M0 -16 l0 7 M6 -15 l-2 7" stroke="${c.dark}" stroke-width="2.4" stroke-linecap="round"/>` : ''}
      <ellipse cx="9" cy="6" rx="8" ry="6" fill="${points ? c.dark : c.belly}"/>
      <path d="M14 1 l4 0 l-2 3 z" fill="#f08a9a"/>
      <path d="M16 4 q 0 4 -4 5 M16 4 q 1 4 5 4" fill="none" stroke="#5a4a44" stroke-width="1.2" stroke-linecap="round"/>
      <g class="eyes-open"><ellipse cx="7" cy="-4" rx="3.6" ry="4.4" fill="${c.eye}"/><ellipse cx="7.8" cy="-4" rx="1.2" ry="3.4" fill="#111"/><circle cx="8.6" cy="-5.6" r=".9" fill="#fff"/></g>
      <path class="eyes-closed" d="M3 -3 q 4 3 8 0" fill="none" stroke="#2a2a2a" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M12 7 l14 -3 M12 9 l14 2 M12 8 l13 6" stroke="#ffffffcc" stroke-width=".9"/>
    </g></g>`;
}

function parrot(v: Variant): string {
  const c = v.colors;
  return `
    <path d="M-4 -18 L-22 34 L-10 38 L4 -14 Z" fill="${c.tail}"/>
    <path d="M-2 -16 L-12 30 L-6 31 L3 -14 Z" fill="${c.body}" opacity=".5"/>
    <ellipse cx="0" cy="-30" rx="16" ry="25" fill="${c.body}" transform="rotate(12 0 -30)"/>
    <ellipse cx="5" cy="-26" rx="9" ry="16" fill="#ffffff" opacity=".15"/>
    <g class="p-wing"><path d="M-14 -48 C 4 -46 6 -18 -6 -6 C -16 -14 -18 -34 -14 -48 Z" fill="${c.wing}"/>
      <path d="M-11 -28 C -6 -22 -5 -14 -7 -9 M-14 -36 C -8 -30 -6 -22 -9 -16" stroke="#00000022" stroke-width="2" fill="none"/></g>
    <path d="M-4 0 l-3 -6 m3 6 l0 -7 m0 7 l3 -6 M5 0 l-3 -6 m3 6 l0 -7 m0 7 l3 -6" stroke="#7c7c84" stroke-width="2.4" stroke-linecap="round"/>
    <g transform="translate(4 -58)"><g class="c-head">
      ${v.crest ? `<path d="M-3 -10 C -10 -34 4 -36 4 -12 Z" fill="${c.head}"/><path d="M1 -11 C 2 -28 12 -26 7 -9 Z" fill="${c.head}"/>` : ''}
      <circle r="14" fill="${c.head}"/>
      <circle cx="5" cy="4" r="5.5" fill="${c.cheek}"/>
      <g class="eyes-open"><circle cx="5" cy="-3" r="4.2" fill="${c.ring}"/><circle cx="5.6" cy="-3" r="2.5" fill="#111"/><circle cx="6.3" cy="-3.8" r=".8" fill="#fff"/></g>
      <path class="eyes-closed" d="M2 -3 q 3 2.5 6 0" fill="none" stroke="#222" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M10 -7 C 24 -8 25 9 15 12 C 15 6 13 2 9 2 Z" fill="${c.beak}"/>
      <path d="M10 3 C 14 4 15 8 13 10" stroke="#00000033" stroke-width="1.5" fill="none"/>
    </g></g>`;
}

function gerbil(v: Variant): string {
  const c = v.colors;
  return `
    <path class="c-tail" d="M-16 -9 Q -36 -6 -50 -16" fill="none" stroke="${c.fur}" stroke-width="3.4" stroke-linecap="round"/>
    <ellipse cx="-50" cy="-17" rx="4.5" ry="3" fill="${c.tuft}" transform="rotate(-30 -50 -17)"/>
    <ellipse cx="-8" cy="-1.5" rx="7" ry="2.6" fill="${c.ear}"/>
    <ellipse cx="0" cy="-11" rx="18" ry="11.5" fill="${c.fur}"/>
    <ellipse cx="4" cy="-4.5" rx="12" ry="4.5" fill="${c.belly}"/>
    <ellipse cx="13" cy="-1.5" rx="3.4" ry="2" fill="${c.ear}"/>
    <g transform="translate(15 -15)"><g class="c-head">
      <ellipse cx="-2" cy="-8" rx="3.6" ry="4.8" fill="${c.ear}" transform="rotate(-15 -2 -8)"/>
      <circle r="9" fill="${c.fur}"/>
      <ellipse cx="6" cy="2" rx="5" ry="3.6" fill="${c.fur}"/>
      <ellipse cx="4" cy="4" rx="4" ry="2" fill="${c.belly}"/>
      <circle cx="10.6" cy="1" r="1.5" fill="#e9909c"/>
      <g class="eyes-open"><circle cx="3" cy="-2" r="2.3" fill="${c.eye}"/><circle cx="3.7" cy="-2.7" r=".7" fill="#fff"/></g>
      <path class="eyes-closed" d="M1 -2 q 2 1.6 4 0" fill="none" stroke="#222" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M9 2 l9 -2 M9 3 l9 1.5" stroke="#00000044" stroke-width=".5"/>
    </g></g>`;
}

/** The animal, plus a shadow and a selection ring, in a group that can be flipped and scaled. */
export function critterMarkup(species: SpeciesKey, v: Variant): string {
  const body = species === 'cat' ? cat(v) : species === 'parrot' ? parrot(v) : gerbil(v);
  const rx = species === 'cat' ? 40 : species === 'parrot' ? 18 : 24;
  return `
    <ellipse class="sel-ring" cx="0" cy="1" rx="${rx + 12}" ry="8"/>
    <ellipse class="shadow" cx="0" cy="1" rx="${rx}" ry="5"/>
    <g class="c-bob">${body}</g>`;
}

// ---------------------------------------------------------------- homes

const WINDOW = (x: number, y: number, w: number, h: number) => `
  <rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" rx="6" fill="#fffaf2"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#c-sky)"/>
  <path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}" stroke="#fffaf2" stroke-width="7"/>
  <rect x="${x - 18}" y="${y + h + 6}" width="${w + 36}" height="11" rx="3" fill="#fffaf2"/>`;

const LIVING_ROOM = {
  back: `
    <rect width="800" height="345" fill="#f3e1c7"/>
    <g fill="#ecd6b8">${Array.from({ length: 20 }, (_, i) => `<rect x="${i * 40 + 18}" width="4" height="335"/>`).join('')}</g>
    <rect y="333" width="800" height="12" fill="#d9b98e"/>
    <rect y="345" width="800" height="55" fill="#c58b56"/>
    <g stroke="#b07a48" stroke-width="2">${[360, 378].map((y) => `<path d="M0 ${y} H800"/>`).join('')}
      ${[90, 260, 430, 600, 740].map((x, i) => `<path d="M${x} ${i % 2 ? 345 : 360} v${i % 2 ? 15 : 18}"/>`).join('')}</g>
    ${WINDOW(500, 60, 200, 140)}
    <g transform="translate(600 0)"><path d="M0 0 V28" stroke="#6b5a4a" stroke-width="2"/><path d="M-22 48 Q 0 22 22 48 Z" fill="#e0793a"/><circle cy="50" r="5" fill="#fff3c4"/></g>
    <rect x="290" y="150" width="140" height="9" rx="3" fill="#a0714a"/>
    <path d="M300 159 l8 14 M420 159 l-8 14" stroke="#a0714a" stroke-width="4"/>
    <g transform="translate(320 150)"><path d="M-10 0 L-8 -20 H8 L10 0 Z" fill="#d8743f"/><path d="M0 -20 C -18 -34 -12 -48 0 -36 C 6 -52 20 -40 4 -22 Z" fill="#5aad45"/></g>
    <g fill="#6c8fb8"><rect x="350" y="122" width="10" height="28" rx="2"/><rect x="362" y="126" width="9" height="24" rx="2" fill="#e5a94a"/><rect x="373" y="118" width="11" height="32" rx="2" fill="#b0566a"/></g>
    <g transform="translate(25 0)">
      <rect x="0" y="222" width="220" height="58" rx="18" fill="#6f8fbd"/>
      <rect x="0" y="262" width="220" height="68" rx="14" fill="#7c9cc9"/>
      <rect x="-12" y="248" width="32" height="82" rx="12" fill="#6f8fbd"/><rect x="200" y="248" width="32" height="82" rx="12" fill="#6f8fbd"/>
      <rect x="22" y="258" width="86" height="22" rx="9" fill="#8eabd4"/><rect x="112" y="258" width="86" height="22" rx="9" fill="#8eabd4"/>
      <rect x="8" y="330" width="8" height="12" fill="#5b4337"/><rect x="204" y="330" width="8" height="12" fill="#5b4337"/>
    </g>
    <g transform="translate(730 0)">
      <rect x="-40" y="335" width="80" height="10" rx="3" fill="#8a6c9c"/>
      <rect x="-12" y="200" width="24" height="135" fill="#d9c09a"/>
      <g stroke="#bfa27a" stroke-width="2">${Array.from({ length: 12 }, (_, i) => `<path d="M-12 ${210 + i * 11} l24 4"/>`).join('')}</g>
      <rect x="-32" y="190" width="64" height="14" rx="4" fill="#8a6c9c"/>
      <path d="M20 204 v24" stroke="#e5484d" stroke-width="2"/><circle cx="20" cy="232" r="5" fill="#e5484d"/>
    </g>
    <ellipse cx="410" cy="368" rx="170" ry="20" fill="#d98c8c"/>
    <ellipse cx="410" cy="368" rx="140" ry="14" fill="none" stroke="#e8a9a9" stroke-width="3"/>`,
  front: '',
};

const BIRD_ROOM = {
  back: `
    <rect width="800" height="360" fill="#e3f1e6"/>
    <rect y="350" width="800" height="10" fill="#c7dcc9"/>
    <rect y="360" width="800" height="40" fill="#b98a5a"/>
    ${WINDOW(50, 50, 170, 140)}
    <g transform="translate(700 0)" stroke="#9aa6a8" stroke-width="2.5" fill="none">
      <path d="M-70 120 Q 0 40 70 120"/>
      ${Array.from({ length: 11 }, (_, i) => `<path d="M${-70 + i * 14} ${i === 0 || i === 10 ? 120 : 120 - Math.sin((i / 10) * Math.PI) * 40} V350"/>`).join('')}
      <path d="M-70 120 H70 M-70 200 H70 M-70 350 H70"/>
      <rect x="-20" y="250" width="40" height="8" fill="#a0714a" stroke="none"/>
    </g>
    <g transform="translate(420 0)">
      <path d="M0 0 V150" stroke="#c9a878" stroke-width="3"/>
      <path d="M-12 150 Q 0 132 12 150 Z" fill="#e8b83a"/><circle cy="153" r="3.5" fill="#e8b83a"/>
    </g>
    <g transform="translate(300 0)"><path d="M-24 0 V120 M24 0 V120" stroke="#c9a878" stroke-width="2.5"/><rect x="-30" y="118" width="60" height="7" rx="3" fill="#a0714a"/></g>
    <g fill="#e5484d"><circle cx="530" cy="232" r="5"/><circle cx="540" cy="242" r="5" fill="#4f86f7"/><circle cx="531" cy="252" r="5" fill="#f2c94c"/></g>
    <path d="M530 0 V227" stroke="#c9a878" stroke-width="2"/>
    <g transform="translate(110 360)"><path d="M-22 0 L-18 -36 H18 L22 0 Z" fill="#d8743f"/><path d="M0 -36 C -40 -70 -20 -110 0 -70 C 14 -120 50 -80 4 -36 Z" fill="#5aad45"/></g>
    <rect x="150" y="250" width="510" height="11" rx="5.5" fill="#a0714a"/>
    <rect x="160" y="258" width="10" height="100" fill="#8a5f3a"/><rect x="640" y="258" width="10" height="100" fill="#8a5f3a"/>
    <rect x="135" y="352" width="540" height="10" rx="4" fill="#8a5f3a"/>
    <g transform="translate(500 250)"><path d="M-14 0 L-11 -14 H11 L14 0 Z" fill="#4f86f7"/><ellipse cy="-14" rx="11" ry="3" fill="#a0612f"/></g>`,
  front: '',
};

const TANK = {
  back: `
    <rect width="800" height="400" fill="#efe6da"/>
    ${WINDOW(300, 40, 200, 100)}
    <rect x="30" y="60" width="740" height="320" rx="6" fill="#e9f6f8"/>
    <path d="M30 322 Q 120 306 220 318 T 420 314 T 620 320 T 770 312 V380 H30 Z" fill="#dcb47e"/>
    <rect x="30" y="345" width="740" height="35" fill="#c99c62"/>
    <g fill="#b88b55">${Array.from({ length: 40 }, (_, i) => `<circle cx="${45 + ((i * 97) % 720)}" cy="${328 + ((i * 37) % 44)}" r="${1.5 + (i % 3)}"/>`).join('')}</g>
    <g transform="translate(145 336)">
      <rect x="-55" y="-58" width="110" height="58" fill="#c8915a"/>
      <path d="M-66 -54 L0 -92 L66 -54 Z" fill="#9c6b3f"/>
      <path d="M-18 0 V-24 A18 18 0 0 1 18 -24 V0 Z" fill="#4a2f1c"/>
      <path d="M-55 -30 H55" stroke="#b37f4a" stroke-width="2"/>
    </g>
    <g transform="translate(520 0)">
      <rect x="-20" y="58" width="40" height="12" fill="#6d6d78"/>
      <rect x="-14" y="68" width="28" height="92" rx="8" fill="#bfe8ff" opacity=".85"/>
      <rect x="-14" y="110" width="28" height="50" rx="6" fill="#7ccaf2" opacity=".7"/>
      <path d="M0 160 V196" stroke="#9aa0a6" stroke-width="5" stroke-linecap="round"/>
    </g>
    <g transform="translate(455 338)"><ellipse rx="24" ry="7" fill="#e5484d"/><ellipse cy="-3" rx="20" ry="5" fill="#f2c94c"/><circle cx="-6" cy="-5" r="2.5" fill="#c58b56"/><circle cx="5" cy="-6" r="2.5" fill="#7cc36a"/></g>
    <g transform="translate(640 254)">
      <path d="M-50 82 L0 0 L50 82" stroke="#9aa0a6" stroke-width="6" fill="none"/>
      <circle r="76" fill="#ffffff55" stroke="#e86f9c" stroke-width="7"/>
      <g class="wheel-spin">${Array.from({ length: 8 }, (_, i) => `<path d="M0 0 L${(Math.cos((i * Math.PI) / 4) * 72).toFixed(1)} ${(Math.sin((i * Math.PI) / 4) * 72).toFixed(1)}" stroke="#f4a3c1" stroke-width="3"/>`).join('')}</g>
      <circle r="7" fill="#e86f9c"/>
    </g>`,
  front: `
    <path d="M250 336 C 262 190 418 190 430 336" fill="none" stroke="#7fd0ff" stroke-width="40" opacity=".45"/>
    <path d="M250 336 C 262 190 418 190 430 336" fill="none" stroke="#ffffff" stroke-width="3" opacity=".6" transform="translate(-10 0)"/>
    <rect x="26" y="52" width="748" height="12" rx="3" fill="#6d6d78"/>
    <rect x="30" y="60" width="740" height="320" rx="6" fill="none" stroke="#9cc9d3" stroke-width="8"/>
    <path d="M60 90 L110 70 M70 120 L150 80" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".6"/>`,
};

export const HOMES: Record<SpeciesKey, { back: string; front: string }> = {
  cat: LIVING_ROOM,
  parrot: BIRD_ROOM,
  gerbil: TANK,
};
