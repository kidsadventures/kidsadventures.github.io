// Scenery for the dog park that dogs visit on walks. Ground line is y = 330.

function tree(x: number, s: number): string {
  return `<g transform="translate(${x} 330) scale(${s})">
    <rect x="-9" y="-95" width="18" height="95" rx="4" fill="#7a4f2c"/>
    <circle cx="0" cy="-120" r="44" fill="#4f9a3c"/>
    <circle cx="-30" cy="-98" r="30" fill="#5cae47"/>
    <circle cx="30" cy="-100" r="32" fill="#5cae47"/>
    <circle cx="8" cy="-142" r="26" fill="#68bb52"/>
  </g>`;
}

function fence(): string {
  let posts = '';
  for (let x = 10; x < 800; x += 50) {
    posts += `<rect x="${x - 4}" y="286" width="8" height="44" rx="2"/><path d="M${x - 4} 286 l4 -6 l4 6z"/>`;
  }
  return `<g fill="#c4945f"><rect y="294" width="800" height="6"/><rect y="312" width="800" height="6"/></g>
    <g fill="#a87a4c">${posts}</g>`;
}

const SLIDE = `<g>
  <ellipse cx="135" cy="334" rx="85" ry="9" fill="#e9cf8f"/>
  <g stroke="#3a6fd8" stroke-width="6" stroke-linecap="round">
    <path d="M60 330 V 236"/><path d="M88 330 V 236"/>
  </g>
  <g stroke="#3a6fd8" stroke-width="4">
    <path d="M60 310 H88 M60 288 H88 M60 266 H88 M60 246 H88"/>
  </g>
  <rect x="54" y="228" width="72" height="10" rx="4" fill="#f2a93b"/>
  <path d="M120 233 C 160 236 170 320 214 326" fill="none" stroke="#e5484d" stroke-width="12" stroke-linecap="round"/>
  <path d="M120 226 C 160 229 170 313 214 319" fill="none" stroke="#f47c80" stroke-width="3" stroke-linecap="round"/>
</g>`;

const TIRE_JUMP = `<g transform="translate(600 0)">
  <g stroke="#8a5a32" stroke-width="7" stroke-linecap="round"><path d="M-44 330 V250"/><path d="M44 330 V250"/><path d="M-47 250 H47"/></g>
  <path d="M-12 250 L-10 266 M12 250 L10 266" stroke="#d9c7a3" stroke-width="2"/>
  <circle cx="0" cy="288" r="22" fill="none" stroke="#2f2f35" stroke-width="10"/>
  <circle cx="0" cy="288" r="22" fill="none" stroke="#45454d" stroke-width="2" stroke-dasharray="4 6"/>
</g>`;

const BENCH = `<g transform="translate(715 330)">
  <rect x="-44" y="-50" width="88" height="8" rx="3" fill="#9c6b3f"/>
  <rect x="-44" y="-38" width="88" height="6" rx="3" fill="#9c6b3f"/>
  <rect x="-48" y="-26" width="96" height="8" rx="3" fill="#b77c48"/>
  <g fill="#4a4a52"><rect x="-40" y="-20" width="6" height="20"/><rect x="34" y="-20" width="6" height="20"/></g>
</g>`;

const SIGN = `<g transform="translate(455 330)">
  <rect x="-4" y="-64" width="8" height="64" fill="#8a5a32"/>
  <rect x="-52" y="-92" width="104" height="32" rx="6" fill="#f6e3c5" stroke="#8a5a32" stroke-width="3"/>
  <text x="0" y="-70" text-anchor="middle" font-size="15" font-weight="800" fill="#6b3a1f">DOG PARK 🐾</text>
</g>`;

const FLOWERS = [255, 300, 395, 520, 680]
  .map((x, i) => `<g transform="translate(${x} ${352 + (i % 2) * 18})"><circle r="4" fill="${['#ff7aa8', '#ffd54a', '#fff'][i % 3]}"/><circle r="1.6" fill="#f2a93b"/></g>`)
  .join('');

/** All the park scenery, back to front. */
export const PARK_MARKUP = `${tree(30, 1.05)}${tree(380, 0.7)}${tree(775, 1.1)}${fence()}${SIGN}${SLIDE}${TIRE_JUMP}${BENCH}${FLOWERS}`;
