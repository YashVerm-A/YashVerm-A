// Shared palette, pixel font, icon and text helpers.

import { createHash } from 'node:crypto';
import * as simpleIcons from 'simple-icons';

export const THEMES = {
  light: {
    mode: 'light',
    bg: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    muted: '#7A5E5A',
    accent: '#E1141A',
    empty: '#F1E2DD',
    shades: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    // 7 accent shades + empty background for the 40x40 portrait (light -> dark)
    faceShades: ['#F1E2DD', '#FCE7E2', '#F7C6BF', '#F08A80', '#E1141A', '#C20F16', '#9A0B10', '#5C0609'],
    lang: ['#9A0B10', '#E1141A', '#F08A80', '#F7C6BF'],
    other: '#7A5E5A',
    sweep: '#FFFFFF',
    sweepOpacity: 0.7,
  },
  dark: {
    mode: 'dark',
    bg: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    muted: '#A98F8B',
    accent: '#FF5A5E',
    empty: '#24100F',
    shades: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    // Same levels flipped (dark -> light) so the portrait still reads as a face
    faceShades: ['#24100F', '#2E0B0E', '#5A0D12', '#7C0F14', '#9A1218', '#E1141A', '#FF5A5E', '#FFB3B5'],
    lang: ['#FF5A5E', '#E1141A', '#9A1218', '#5A0D12'],
    other: '#A98F8B',
    sweep: '#FFE3E3',
    sweepOpacity: 0.45,
  },
};

export function escXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Compact number formatting for SVG attributes.
export function n(value, digits = 2) {
  let s = Number(value).toFixed(digits);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s;
}

// JetBrains Mono advance width is 0.6em.
export function tw(text, size) {
  return [...String(text)].length * size * 0.6;
}

export function hashUnit(x, y, seed = 0) {
  const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return v - Math.floor(v);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sha1(text) {
  return createHash('sha1').update(String(text)).digest('hex');
}

export function wrapWords(text, maxWidth, size, firstMaxWidth = maxWidth) {
  const cw = size * 0.6;
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  let limit = firstMaxWidth;
  const pushHard = (word) => {
    let w = word;
    while (w.length * cw > limit + 0.01) {
      const chars = Math.max(1, Math.floor(limit / cw));
      lines.push(w.slice(0, chars));
      w = w.slice(chars);
      limit = maxWidth;
    }
    return w;
  };
  for (const word of words) {
    if (!line) {
      line = pushHard(word);
      continue;
    }
    const candidate = `${line} ${word}`;
    if (candidate.length * cw <= limit + 0.01) {
      line = candidate;
      continue;
    }
    lines.push(line);
    limit = maxWidth;
    line = pushHard(word);
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseISODate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function isoDate(date) {
  const pad = (v) => String(v).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addDays(iso, delta) {
  const d = parseISODate(iso);
  d.setUTCDate(d.getUTCDate() + delta);
  return isoDate(d);
}

export function fmtDate(iso) {
  const d = parseISODate(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function shortDate(iso) {
  const d = parseISODate(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

// 5x7 pixel font, used for the name grid in the header.
export const PIXEL_FONT = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
};

// simple-icons does not ship these brands any more, so they use line icons.
const SI_MAP = {
  python: 'siPython',
  pytorch: 'siPytorch',
  tensorflow: 'siTensorflow',
  'scikit-learn': 'siScikitlearn',
  opencv: 'siOpencv',
  langchain: 'siLangchain',
  fastapi: 'siFastapi',
  'node.js': 'siNodedotjs',
  react: 'siReact',
  mongodb: 'siMongodb',
  docker: 'siDocker',
  git: 'siGit',
  linux: 'siLinux',
  pandas: 'siPandas',
  github: 'siGithub',
  instagram: 'siInstagram',
  gmail: 'siGmail',
};

const LINE_ICONS = {
  sql: '<ellipse cx="12" cy="5.5" rx="7" ry="3"/><path d="M5 5.5v6.5c0 1.7 3.1 3 7 3s7-1.3 7-3V5.5"/><path d="M5 12v6.5c0 1.7 3.1 3 7 3s7-1.3 7-3V12"/>',
  aws: '<path d="M7 18.2h9.8a4.1 4.1 0 0 0 .5-8.2 5.6 5.6 0 0 0-10.7 1.2A3.6 3.6 0 0 0 7 18.2Z"/><path d="M9.6 14.2 12 16.6l2.4-2.4"/>',
  linkedin:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V17"/><path d="M8 7.1v.15"/><path d="M12 17v-6.5"/><path d="M12 13.4c0-1.6 1-2.8 2.5-2.8S17 11.8 17 13.4V17"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.6 7.2 8.4 5.9 8.4-5.9"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3.2 12h17.6"/><path d="M12 3a13.5 13.5 0 0 1 0 18 13.5 13.5 0 0 1 0-18Z"/>',
  fallback:
    '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 4v16"/><path d="M4 12h16"/>',
};

export const MISSING_BRAND_ICONS = new Set(
  Object.keys(LINE_ICONS).filter((key) => !['fallback'].includes(key)),
);

export function iconMarkup(name, theme, x, y, size) {
  const key = String(name || '').toLowerCase().trim();
  const siKey = SI_MAP[key];
  const si = siKey ? simpleIcons[siKey] : undefined;
  const transform = `translate(${n(x)}, ${n(y)}) scale(${n(size / 24, 4)})`;
  if (si?.path) {
    return `<g transform="${transform}"><path d="${si.path}" fill="${theme.accent}"/></g>`;
  }
  const line = LINE_ICONS[key] ?? LINE_ICONS.fallback;
  return `<g transform="${transform}" fill="none" stroke="${theme.accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${line}</g>`;
}
