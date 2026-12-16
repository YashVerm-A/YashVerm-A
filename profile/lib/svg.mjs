// SVG assembly, per-card font subsetting and shared drawing helpers.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { escXml, n, tw } from './theme.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = path.resolve(HERE, '..', 'assets', 'fonts');

const FONT_FILES = {
  400: path.join(FONT_DIR, 'JetBrainsMono-Regular.ttf'),
  700: path.join(FONT_DIR, 'JetBrainsMono-Bold.ttf'),
};
const fontBuffers = {};
const subsetCache = new Map();

export class Builder {
  constructor(theme) {
    this.p = theme;
    this.used = { 400: new Set(), 700: new Set() };
  }

  track(text, weight = 400) {
    const bucket = this.used[weight] ?? this.used[400];
    for (const ch of String(text)) bucket.add(ch);
  }

  text(x, y, str, options = {}) {
    const p = this.p;
    const {
      size = 14,
      weight = 400,
      fill = p.text,
      anchor = 'start',
      delay = null,
      cls = '',
      opacity = 1,
      spacing = 0,
    } = options;
    this.track(str, weight);
    const classes = [];
    if (weight === 700) classes.push('b');
    if (cls) classes.push(cls);
    let attrs = `x="${n(x)}" y="${n(y)}" font-size="${n(size, 2)}" fill="${fill}"`;
    if (classes.length) attrs += ` class="${classes.join(' ')}"`;
    if (anchor !== 'start') attrs += ` text-anchor="${anchor}"`;
    if (opacity !== 1) attrs += ` opacity="${n(opacity)}"`;
    if (spacing) attrs += ` letter-spacing="${n(spacing)}"`;
    if (delay != null) attrs += ` style="animation-delay:${n(delay, 3)}s"`;
    return `<text ${attrs}>${escXml(str)}</text>`;
  }
}

function baseCss(d) {
  return [
    "text{font-family:'JetBrains Mono','SFMono-Regular',ui-monospace,Menlo,Consolas,monospace;font-weight:400}",
    '.b{font-weight:700}',
    `.p{transform-box:fill-box;transform-origin:center;animation:pop ${d}s cubic-bezier(.3,.8,.3,1) infinite both}`,
    `.fd{animation:fade ${d}s cubic-bezier(.25,.7,.25,1) infinite both}`,
    `.fl{transform-box:fill-box;transform-origin:center;animation:flip ${d}s cubic-bezier(.3,.8,.3,1) infinite both}`,
    `.dr{transform-box:fill-box;transform-origin:center;animation:drop ${d}s cubic-bezier(.3,.8,.3,1) infinite both}`,
    `.ln{transform-box:fill-box;transform-origin:50% 0%;animation:draw ${d}s cubic-bezier(.3,.7,.3,1) infinite both}`,
    `.r{animation:rand ${d}s linear infinite both}`,
    `.sw{animation:sweep ${d}s cubic-bezier(.4,0,.2,1) infinite both}`,
    '@keyframes pop{0%{opacity:0;transform:scale(.15)}5%{opacity:1;transform:scale(1.12)}8%{opacity:1;transform:scale(1)}85%{opacity:1;transform:scale(1)}90%{opacity:0;transform:scale(.2)}100%{opacity:0;transform:scale(.2)}}',
    '@keyframes fade{0%{opacity:0;transform:translateY(6px)}5%{opacity:1;transform:translateY(0)}85%{opacity:1;transform:translateY(0)}90%{opacity:0;transform:translateY(4px)}100%{opacity:0;transform:translateY(4px)}}',
    '@keyframes flip{0%{opacity:0;transform:perspective(360px) rotateY(-82deg) scale(.94)}6%{opacity:1;transform:perspective(360px) rotateY(0deg) scale(1)}85%{opacity:1;transform:perspective(360px) rotateY(0deg) scale(1)}90%{opacity:0;transform:perspective(360px) rotateY(78deg) scale(.94)}100%{opacity:0;transform:perspective(360px) rotateY(78deg) scale(.94)}}',
    '@keyframes drop{0%{opacity:0;transform:translateY(-44px) scale(.92)}6%{opacity:1;transform:translateY(0) scale(1)}85%{opacity:1;transform:translateY(0) scale(1)}90%{opacity:0;transform:translateY(-24px) scale(.96)}100%{opacity:0;transform:translateY(-24px) scale(.96)}}',
    '@keyframes draw{0%{opacity:1;transform:scaleY(0)}16%{opacity:1;transform:scaleY(1)}85%{opacity:1;transform:scaleY(1)}90%{opacity:0;transform:scaleY(1)}100%{opacity:0;transform:scaleY(1)}}',
    '@keyframes rand{0%{opacity:1}14%{opacity:1}22%{opacity:0}85%{opacity:0}88%{opacity:1}100%{opacity:1}}',
    '@keyframes sweep{0%,24%{opacity:0;transform:translateX(0)}27%{opacity:1}38%{opacity:0;transform:translateX(760px)}100%{opacity:0;transform:translateX(760px)}}',
    '@media (prefers-reduced-motion:reduce){*{animation:none !important}}',
  ].join('');
}

async function subsetBase64(weight, chars) {
  if (!fontBuffers[weight]) fontBuffers[weight] = fs.readFileSync(FONT_FILES[weight]);
  const text = [...new Set([' ', ...chars])].sort().join('');
  const key = `${weight}|${text}`;
  if (!subsetCache.has(key)) {
    subsetCache.set(
      key,
      subsetFont(fontBuffers[weight], text, { targetFormat: 'woff2' }).then((buf) => buf.toString('base64')),
    );
  }
  return subsetCache.get(key);
}

export async function assembleSvg({ width, height, body, used, duration, title }) {
  const faces = [];
  for (const weight of [400, 700]) {
    if (used[weight]?.size) {
      const b64 = await subsetBase64(weight, used[weight]);
      faces.push(
        `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${b64}) format('woff2')}`,
      );
    }
  }
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n` +
    `<title>${escXml(title)}</title>\n` +
    `<style>${faces.join('')}${baseCss(duration)}</style>\n` +
    `${body}\n</svg>\n`
  );
}

export function shell(p, w, h, rx = 24) {
  return `<rect x="1.25" y="1.25" width="${n(w - 2.5)}" height="${n(h - 2.5)}" rx="${rx}" fill="${p.bg}" stroke="${p.border}" stroke-width="2.5"/>`;
}

export function heading(b, x, y, label, { delay = 0.05, right = null, rightX = null } = {}) {
  const p = b.p;
  let out =
    `<rect x="${n(x)}" y="${n(y - 10.5)}" width="11" height="11" rx="2.5" fill="${p.accent}" class="p" style="animation-delay:${n(delay, 3)}s"/>` +
    b.text(x + 21, y, label, { size: 14, weight: 700, fill: p.text, spacing: 1.6, cls: 'fd', delay: delay + 0.03 });
  if (right) {
    out += b.text(rightX ?? x, y, right, {
      size: 13,
      fill: p.muted,
      anchor: 'end',
      cls: 'fd',
      delay: delay + 0.06,
    });
  }
  return out;
}

export function sampleBadge(b, xRight, baseline, delay = 0.12) {
  const p = b.p;
  const label = 'Sample data';
  const fs = 11;
  const w = Math.ceil(tw(label, fs) + 32);
  const x = xRight - w;
  const top = baseline - 18;
  return (
    `<g class="fd" style="animation-delay:${n(delay, 3)}s">` +
    `<rect x="${n(x)}" y="${n(top)}" width="${w}" height="24" rx="7" fill="${p.empty}" stroke="${p.border}" stroke-width="1.5"/>` +
    `<rect x="${n(x + 9)}" y="${n(top + 8.5)}" width="7" height="7" rx="1.5" fill="${p.accent}"/>` +
    b.text(x + 22, top + 16, label, { size: fs, weight: 700, fill: p.accent }) +
    `</g>`
  );
}
