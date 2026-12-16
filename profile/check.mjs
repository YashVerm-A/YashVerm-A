#!/usr/bin/env node
// Validates every generated SVG card and the README that references them.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLValidator } from 'fast-xml-parser';
import sharp from 'sharp';

const PROFILE_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(PROFILE_DIR, '..');
const CARDS_DIR = path.join(PROFILE_DIR, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const failures = [];
const fail = (file, message) => failures.push(`${file}: ${message}`);
const rel = (file) => path.relative(ROOT, file);

function checkSvg(file, svg) {
  const name = rel(file);
  const valid = XMLValidator.validate(svg);
  if (valid !== true) {
    fail(name, `invalid XML (${valid.err?.msg ?? 'unknown error'})`);
    return null;
  }

  if (/<script\b/i.test(svg)) fail(name, 'contains <script>');
  if (/<foreignObject\b/i.test(svg)) fail(name, 'contains <foreignObject>');
  if (/<a(?:\s|>)/i.test(svg)) fail(name, 'contains a clickable <a> element');
  if (/\son[a-z]+\s*=/i.test(svg)) fail(name, 'contains an inline event handler');
  if (/javascript:/i.test(svg)) fail(name, 'contains javascript: URL');
  if (/@import\b/i.test(svg)) fail(name, 'contains CSS @import');

  for (const match of svg.matchAll(/\b(?:href|xlink:href|src)\s*=\s*["']([^"']*)["']/gi)) {
    const value = match[1].trim();
    if (!value.startsWith('#') && !value.startsWith('data:')) {
      fail(name, `external reference ${JSON.stringify(value.slice(0, 80))}`);
    }
  }
  for (const match of svg.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    const value = match[1].trim();
    if (!value.startsWith('#') && !value.startsWith('data:')) {
      fail(name, `external CSS url(${JSON.stringify(value.slice(0, 80))})`);
    }
  }
  if (/<image\b/i.test(svg)) fail(name, 'embeds <image> (cards should be pure vector)');

  // Embedded, subset JetBrains Mono.
  const faces = svg.match(/@font-face\s*\{[^}]*\}/g) ?? [];
  const embedded = faces.filter(
    (face) =>
      /font-family\s*:\s*['"]?JetBrains Mono['"]?/i.test(face) &&
      /src\s*:\s*url\(\s*data:font\/woff2;base64,[A-Za-z0-9+/=]{200,}\s*\)/i.test(face),
  );
  if (!embedded.length) fail(name, 'missing embedded subset JetBrains Mono @font-face');
  const nonDataFaces = faces.filter((face) => !/data:font\/woff2;base64,/i.test(face));
  if (nonDataFaces.length) fail(name, 'font-face without embedded woff2 data');

  // Animation timing: one loop duration in 10-14 s, and all delays finish before it wraps.
  if (!/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{\s*\*\s*\{\s*animation\s*:\s*none\s*!important\s*;?\s*\}\s*\}/i.test(svg)) {
    fail(name, 'missing prefers-reduced-motion: reduce override');
  }
  const durations = new Set();
  for (const match of svg.matchAll(/animation\s*:\s*[a-zA-Z-]+\s+([\d.]+)s/g)) {
    durations.add(Number(match[1]));
  }
  if (durations.size === 0) fail(name, 'no CSS animations found');
  const durationList = [...durations];
  if (durationList.some((value) => !(value >= 10 && value <= 14))) {
    fail(name, `animation duration outside 10-14s (${durationList.join(', ')})`);
  }
  if (durationList.length > 1) {
    fail(name, `inconsistent animation durations (${durationList.join(', ')})`);
  }
  const duration = durationList[0];
  if (duration) {
    const delays = [...svg.matchAll(/animation-delay\s*:\s*([\d.]+)s/g)].map((match) => Number(match[1]));
    if (!delays.length) fail(name, 'no staggered animation-delay values');
    const maxDelay = Math.max(0, ...delays);
    if (maxDelay > 0.1 * duration + 1e-9) {
      fail(name, `max animation-delay ${maxDelay}s exceeds 10% of ${duration}s loop`);
    }
    if (0.9 * duration + maxDelay >= duration - 1e-9) {
      fail(name, `last element does not clear before loop wraps (0.9*${duration} + ${maxDelay} >= ${duration})`);
    }
  }
  if (!/@keyframes\s+pop\b/.test(svg)) fail(name, 'missing pop keyframes');
  if (!/<title>[^<]+<\/title>/.test(svg)) fail(name, 'missing non-empty <title>');
  return { duration };
}

async function renderSvg(file, svg) {
  const meta = await sharp(Buffer.from(svg)).metadata();
  if (!meta.width || !meta.height) throw new Error('rendered without dimensions');
  const png = await sharp(Buffer.from(svg), { density: 96 }).png().toBuffer();
  if (png.length < 500) throw new Error('rendered PNG is suspiciously small');
  const rootWidth = Number(svg.match(/<svg\b[^>]*\bwidth="([\d.]+)"/)?.[1]);
  const rootHeight = Number(svg.match(/<svg\b[^>]*\bheight="([\d.]+)"/)?.[1]);
  if (meta.width !== rootWidth || meta.height !== rootHeight) {
    throw new Error(`render size ${meta.width}x${meta.height} does not match ${rootWidth}x${rootHeight}`);
  }
  return { width: meta.width, height: meta.height, pngBytes: png.length };
}

function checkReadme(readme, svgNames) {
  const name = rel(README_PATH);
  if (/<script\b/i.test(readme)) fail(name, 'contains <script>');
  if (!/^<!-- Generated by profile\/render\.mjs/.test(readme)) {
    fail(name, 'missing generated-file header comment');
  }

  const pictures = [...readme.matchAll(/<picture>[\s\S]*?<\/picture>/g)];
  if (!pictures.length) fail(name, 'no <picture> blocks found');

  const referenced = new Set();
  const widths = { '100%': 0, '49%': 0, '23%': 0 };
  const wrapped = [];
  const expectedWidth = (id) => {
    if (id === 'stats' || id === 'languages' || id.startsWith('project-')) return '49%';
    if (id.startsWith('link-')) return '23%';
    return '100%';
  };

  for (const match of pictures) {
    const block = match[0];
    const before = readme.slice(Math.max(0, match.index - 120), match.index);
    const source = block.match(
      /<source\s+media="\(prefers-color-scheme:\s*dark\)"\s+srcset="([^"]+)"\s*\/?>/,
    );
    const img = block.match(
      /<img\s+src="([^"]+)"\s+alt="([^"]*)"\s+width="([^"]+)"\s*\/?>/,
    );
    if (!source) fail(name, `picture missing dark-mode <source>: ${block.slice(0, 90)}`);
    if (!img) {
      fail(name, `picture missing <img src alt width>: ${block.slice(0, 90)}`);
      continue;
    }
    const [, src, alt, width] = img;
    if (!alt.trim()) fail(name, `empty alt text on ${src}`);
    if (!(width in widths)) fail(name, `unexpected image width ${width} on ${src}`);
    else widths[width]++;
    if (!source) continue;
    const darkSrc = source[1];
    if (!/^profile\/cards\/[a-z0-9-]+-dark\.svg$/.test(darkSrc)) {
      fail(name, `bad dark srcset ${darkSrc}`);
      continue;
    }
    if (!/^profile\/cards\/[a-z0-9-]+-light\.svg$/.test(src)) {
      fail(name, `bad light src ${src}`);
      continue;
    }
    if (darkSrc.replace(/-dark\.svg$/, '') !== src.replace(/-light\.svg$/, '')) {
      fail(name, `light/dark mismatch for ${src} vs ${darkSrc}`);
    }
    const id = path.basename(src).replace(/-light\.svg$/, '');
    const expected = expectedWidth(id);
    if (width !== expected) fail(name, `${id} has width="${width}", expected "${expected}"`);
    referenced.add(path.basename(src));
    referenced.add(path.basename(darkSrc));

    const inAnchor = /<a\s+href="[^"]+"\s*>\s*$/.test(before);
    if (id.startsWith('project-') || id.startsWith('link-')) {
      if (!inAnchor) fail(name, `${id} should be wrapped in an <a href>`);
      const href = before.match(/<a\s+href="([^"]+)"\s*>\s*$/)?.[1] ?? '';
      if (!/^(https:\/\/|mailto:)/.test(href)) fail(name, `${id} has unexpected href ${href}`);
      wrapped.push(id);
    } else if (inAnchor) {
      fail(name, `${id} should not be wrapped in an <a>`);
    }
  }

  for (const file of svgNames) {
    if (!referenced.has(file)) fail(name, `card ${file} is not referenced`);
  }
  for (const file of referenced) {
    if (!svgNames.includes(file)) fail(name, `references missing card ${file}`);
  }
  if (widths['49%'] % 2 !== 0) fail(name, 'paired width="49%" images are not in even count');
  if (widths['23%'] % 4 !== 0) fail(name, 'quad width="23%" images are not in multiples of four');

  // The sample-data label must stay consistent between cards and alt text.
  for (const card of ['stats', 'languages', 'streak']) {
    const lightHas = fs.readFileSync(path.join(CARDS_DIR, `${card}-light.svg`), 'utf8').includes('>Sample data<');
    const darkHas = fs.readFileSync(path.join(CARDS_DIR, `${card}-dark.svg`), 'utf8').includes('>Sample data<');
    if (lightHas !== darkHas) fail(name, `${card} sample badge differs between themes`);
    const picture = pictures.find((match) => match[0].includes(`profile/cards/${card}-light.svg`));
    const alt = picture?.[0].match(/\salt="([^"]*)"/)?.[1] ?? '';
    if (lightHas && !/Sample data/i.test(alt)) {
      fail(name, `${card} uses sample data but alt text does not mention it`);
    }
    if (!lightHas && /Sample data/i.test(alt)) {
      fail(name, `${card} alt mentions sample data but card has no badge`);
    }
  }

  return { cardRefs: pictures.length, widths, wrapped };
}

async function main() {
  if (!fs.existsSync(CARDS_DIR)) throw new Error('profile/cards does not exist - run npm run render first');
  const svgNames = fs.readdirSync(CARDS_DIR).filter((file) => file.endsWith('.svg')).sort();
  if (!svgNames.length) throw new Error('no SVG cards found - run npm run render first');

  const ids = new Set();
  for (const file of svgNames) {
    if (!/-light\.svg$|-dark\.svg$/.test(file)) fail(file, 'unexpected SVG file name');
    ids.add(file.replace(/-(light|dark)\.svg$/, ''));
  }
  for (const id of ids) {
    for (const mode of ['light', 'dark']) {
      if (!svgNames.includes(`${id}-${mode}.svg`)) fail(`${id}-${mode}.svg`, 'missing theme variant');
    }
  }

  let rendered = 0;
  const sizes = new Map();
  for (const file of svgNames) {
    const fullPath = path.join(CARDS_DIR, file);
    const svg = fs.readFileSync(fullPath, 'utf8');
    checkSvg(fullPath, svg);
    try {
      const meta = await renderSvg(fullPath, svg);
      rendered++;
      sizes.set(file, `${meta.width}x${meta.height}`);
    } catch (error) {
      fail(file, `sharp render failed: ${error.message}`);
    }
  }

  const readme = fs.readFileSync(README_PATH, 'utf8');
  const readmeInfo = checkReadme(readme, svgNames);

  if (failures.length) {
    console.error(`Validation FAILED with ${failures.length} issue${failures.length === 1 ? '' : 's'}:`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }

  const dimensions = [...new Set(sizes.values())].join(', ');
  console.log(`Valid SVG cards: ${svgNames.length} (${rendered} rendered with sharp, base state).`);
  console.log(`Card sizes: ${dimensions}.`);
  console.log(`Loops between 10s and 14s with staggered delays that finish before wrap; reduced-motion override present.`);
  console.log(
    `README: ${readmeInfo.cardRefs} <picture> blocks, all with alt text, dark source + light img; ` +
      `widths 100%=${readmeInfo.widths['100%']}, 49%=${readmeInfo.widths['49%']}, 23%=${readmeInfo.widths['23%']}; ` +
      `${readmeInfo.wrapped.length} linked project/link cards.`,
  );
  console.log(`Embedded subset fonts, no scripts/links/external references inside SVGs. All checks passed.`);
}

main().catch((error) => {
  console.error(`Check failed: ${error.stack || error.message}`);
  process.exit(1);
});
