// Header card: 40x40 portrait mosaic + pixel-font name grid on a contribution-style field.

import sharp from 'sharp';
import { PIXEL_FONT, hashUnit, n, tw, wrapWords } from './theme.mjs';
import { shell } from './svg.mjs';

const GRID = 40;

export async function loadPhotoGrid(photoPath) {
  const { data, info } = await sharp(photoPath)
    .rotate()
    .flatten({ background: '#F1E2DD' })
    .resize(GRID, GRID, { fit: 'cover', position: sharp.strategy.attention })
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.width !== GRID || info.height !== GRID) {
    throw new Error(`Photo crop produced ${info.width}x${info.height}, expected ${GRID}x${GRID}`);
  }
  const channels = info.channels;
  const cells = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const i = (y * GRID + x) * channels;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? r;
      const b = data[i + 2] ?? r;
      const rn = r / 255;
      const gn = g / 255;
      const bn = b / 255;
      const mx = Math.max(rn, gn, bn);
      const mn = Math.min(rn, gn, bn);
      const sat = mx === 0 ? 0 : (mx - mn) / mx;
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      cells.push({ r, g, b, sat, value: mx, luma, bg: sat < 0.22 && mx > 0.45 });
    }
  }

  let bgCount = cells.filter((cell) => cell.bg).length / cells.length;
  if (bgCount < 0.06 || bgCount > 0.8) {
    // Fallback for photos without a light/neutral backdrop: brightest 22% becomes background.
    const sortedLuma = cells.map((cell) => cell.luma).sort((a, b) => a - b);
    const cutoff = sortedLuma[Math.floor(sortedLuma.length * 0.78)];
    for (const cell of cells) cell.bg = cell.luma >= cutoff;
    bgCount = cells.filter((cell) => cell.bg).length / cells.length;
  }

  const fgLuma = cells
    .filter((cell) => !cell.bg)
    .map((cell) => cell.luma)
    .sort((a, b) => a - b);

  const cuts = [];
  if (fgLuma.length) {
    for (let k = 1; k < 7; k++) {
      cuts.push(fgLuma[Math.floor((k / 7) * (fgLuma.length - 1))]);
    }
  }

  const levels = cells.map((cell) => {
    if (cell.bg || !fgLuma.length) return 0;
    let level = 1;
    for (const cut of cuts) if (cell.luma > cut) level++;
    return Math.min(7, level);
  });

  return { levels, size: GRID, backgroundShare: bgCount };
}

export function headerHeight() {
  return 420;
}

export function buildHeader(b, p, ctx) {
  const { config, photo } = ctx;
  const W = 1280;
  const H = headerHeight();
  const parts = [shell(p, W, H, 26)];

  // --- Portrait: 40x40 rounded squares, empty shade for the plain background.
  const cell = 8;
  const gap = 1.4;
  const pitch = cell + gap;
  const photoW = GRID * cell + (GRID - 1) * gap;
  const photoX = 40;
  const photoY = (H - photoW) / 2;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const level = photo.levels[y * GRID + x] ?? 0;
      const delay = 0.04 + (x + y) * 0.0105;
      parts.push(
        `<rect x="${n(photoX + x * pitch)}" y="${n(photoY + y * pitch)}" width="${cell}" height="${cell}" rx="1.8" fill="${p.faceShades[level]}" class="p" style="animation-delay:${n(delay, 3)}s"/>`,
      );
    }
  }

  // --- Name field: a contribution-style grid that resolves into the pixel-font name.
  const rawName = String(config.name || 'YASH').toUpperCase();
  const glyphChars = [...rawName].filter((ch) => PIXEL_FONT[ch] !== undefined);
  const nameChars = glyphChars.length ? glyphChars : ['Y', 'A', 'S', 'H'];
  const nameCols = nameChars.length * 5 + Math.max(0, nameChars.length - 1);
  const fieldRows = 13;
  const fieldCols = Math.max(35, nameCols + 12);
  const fieldPitch = Math.min(21, Math.floor((732 + 3) / fieldCols));
  const fieldCell = fieldPitch - 3;
  const fieldX = 460;
  const fieldY = 46;
  const fieldW = fieldCols * fieldPitch - 3;
  const fieldH = fieldRows * fieldPitch - 3;
  const nameOffsetCol = Math.floor((fieldCols - nameCols) / 2);
  const nameOffsetRow = Math.floor((fieldRows - 7) / 2);

  const nameCells = new Map();
  nameChars.forEach((ch, charIndex) => {
    const glyph = PIXEL_FONT[ch];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] !== '#') continue;
        const colInName = charIndex * 6 + c;
        nameCells.set(`${nameOffsetCol + colInName},${nameOffsetRow + r}`, { colInName, rowInName: r });
      }
    }
  });

  const backgroundRects = [];
  const overlayRects = [];
  const nameRects = [];
  for (let r = 0; r < fieldRows; r++) {
    for (let c = 0; c < fieldCols; c++) {
      const x = fieldX + c * fieldPitch;
      const y = fieldY + r * fieldPitch;
      const nameCell = nameCells.get(`${c},${r}`);
      if (nameCell) {
        const delay = 0.22 + nameCell.colInName * 0.045 + nameCell.rowInName * 0.004;
        nameRects.push(
          `<rect x="${n(x)}" y="${n(y)}" width="${fieldCell}" height="${fieldCell}" rx="4" fill="${p.shades[4]}" class="p" style="animation-delay:${n(delay, 3)}s"/>`,
        );
      } else {
        const baseHash = hashUnit(c, r, 3);
        const baseLevel = baseHash < 0.14 ? 1 : baseHash < 0.17 ? 2 : 0;
        backgroundRects.push(
          `<rect x="${n(x)}" y="${n(y)}" width="${fieldCell}" height="${fieldCell}" rx="4" fill="${p.shades[baseLevel]}"/>`,
        );
      }
      const randomHash = hashUnit(c, r, 7);
      const randomLevel =
        randomHash < 0.36 ? 0 : randomHash < 0.66 ? 1 : randomHash < 0.85 ? 2 : randomHash < 0.95 ? 3 : 4;
      overlayRects.push(
        `<rect x="${n(x)}" y="${n(y)}" width="${fieldCell}" height="${fieldCell}" rx="4" fill="${p.shades[randomLevel]}" class="r" opacity="0"/>`,
      );
    }
  }
  parts.push(backgroundRects.join(''), overlayRects.join(''), nameRects.join(''));

  // Soft light sweep clipped to the name grid.
  const nameX = fieldX + nameOffsetCol * fieldPitch;
  const nameY = fieldY + nameOffsetRow * fieldPitch;
  const nameW = nameCols * fieldPitch - 3;
  const nameH = 7 * fieldPitch - 3;
  parts.push(
    `<defs><clipPath id="nameClip"><rect x="${n(nameX)}" y="${n(nameY)}" width="${n(nameW)}" height="${n(nameH)}" rx="8"/></clipPath>` +
      `<linearGradient id="sweepGrad" x1="0" y1="0" x2="1" y2="0">` +
      `<stop offset="0" stop-color="${p.sweep}" stop-opacity="0"/>` +
      `<stop offset="0.5" stop-color="${p.sweep}" stop-opacity="${p.sweepOpacity}"/>` +
      `<stop offset="1" stop-color="${p.sweep}" stop-opacity="0"/></linearGradient></defs>` +
      `<g clip-path="url(#nameClip)"><g class="sw" opacity="0"><rect x="${n(nameX - 190)}" y="${n(nameY)}" width="190" height="${n(nameH)}" fill="url(#sweepGrad)"/></g></g>`,
  );

  // --- Role + location underneath the grid.
  const locationBaseline = 402;
  let roleSize = 20;
  let roleLines = wrapWords(config.role || '', 732, roleSize, 732);
  if (roleLines.length > 2) {
    roleSize = 17;
    roleLines = wrapWords(config.role || '', 732, roleSize, 732);
  }
  const lineHeight = 26;
  const lastRoleBaseline = locationBaseline - 26;
  const firstRoleBaseline = lastRoleBaseline - (roleLines.length - 1) * lineHeight;
  roleLines.forEach((line, index) => {
    parts.push(
      b.text(fieldX, firstRoleBaseline + index * lineHeight, line, {
        size: roleSize,
        weight: 700,
        fill: p.text,
        cls: 'fd',
        delay: 1.1 + index * 0.05,
      }),
    );
  });
  parts.push(
    `<rect x="${fieldX}" y="${n(locationBaseline - 9.5)}" width="8" height="8" rx="2" fill="${p.accent}" class="p" style="animation-delay:1.2s"/>`,
    b.text(fieldX + 16, locationBaseline, config.location || '', {
      size: 15,
      fill: p.muted,
      cls: 'fd',
      delay: 1.22,
    }),
  );

  return {
    body: parts.join('\n'),
    duration: 13,
    width: W,
    height: H,
    title: `${config.name} - ${config.role} (${config.location})`,
  };
}
