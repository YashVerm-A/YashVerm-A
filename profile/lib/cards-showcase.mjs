// Projects heading, project cards, link buttons and footer.

import { hashUnit, iconMarkup, n, tw, wrapWords } from './theme.mjs';
import { shell } from './svg.mjs';

export function buildProjectsHeading(b, p, ctx) {
  const W = 1280;
  const H = 140;
  const projects = Array.isArray(ctx.config.projects) ? ctx.config.projects : [];
  const parts = [shell(p, W, H, 24)];

  // Decorative contribution-style mosaic on the right.
  const cols = 24;
  const rows = 4;
  const cell = 11;
  const gap = 5;
  const gridW = cols * cell + (cols - 1) * gap;
  const gridH = rows * cell + (rows - 1) * gap;
  const gx = W - 40 - gridW;
  const gy = (H - gridH) / 2;
  const total = cols * rows;
  const step = Math.min(0.011, 1.0 / Math.max(1, total - 1));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const v = hashUnit(c, r, 11);
      const level = v < 0.3 ? 0 : v < 0.56 ? 1 : v < 0.78 ? 2 : v < 0.93 ? 3 : 4;
      const delay = 0.08 + idx * step;
      parts.push(
        `<rect x="${n(gx + c * (cell + gap))}" y="${n(gy + r * (cell + gap))}" width="${cell}" height="${cell}" rx="3" fill="${p.shades[level]}" class="p" style="animation-delay:${n(delay, 3)}s"/>`,
      );
    }
  }

  parts.push(
    `<rect x="40" y="45" width="16" height="16" rx="4" fill="${p.accent}" class="p" style="animation-delay:0.05s"/>`,
    b.text(68, 79, 'PROJECTS', {
      size: 38,
      weight: 700,
      fill: p.text,
      spacing: 2.5,
      cls: 'fd',
      delay: 0.08,
    }),
    b.text(42, 107, `${projects.length} repositories`, {
      size: 15,
      fill: p.muted,
      cls: 'fd',
      delay: 0.18,
    }),
  );

  return {
    body: parts.join('\n'),
    duration: 12,
    width: W,
    height: H,
    title: `Projects heading: ${projects.length} repositories`,
  };
}

export function buildProject(b, p, ctx, project, index, total) {
  const W = 630;
  const H = 280;
  const parts = [shell(p, W, H, 22)];

  // 4x4 mirrored identicon built from squares.
  const seed = 5 + index * 3;
  const filledGrid = Array.from({ length: 4 }, () => [false, false, false, false]);
  let filledCount = 0;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      const on = hashUnit(c, r, seed) > 0.48;
      filledGrid[r][c] = on;
      filledGrid[r][3 - c] = on;
      if (on) filledCount += c === 1 ? 2 : 2;
    }
  }
  if (filledCount < 4 || filledCount > 12) {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) filledGrid[r][c] = !filledGrid[r][c];
  }
  const iconParts = [`<rect x="32" y="28" width="52" height="52" rx="12" fill="${p.empty}" stroke="${p.border}" stroke-width="1.5"/>`];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (!filledGrid[r][c]) continue;
      iconParts.push(
        `<rect x="${39 + c * 10}" y="${35 + r * 10}" width="8" height="8" rx="2" fill="${p.accent}"/>`,
      );
    }
  }
  parts.push(`<g class="fl" style="animation-delay:0.06s">${iconParts.join('')}</g>`);

  parts.push(
    b.text(100, 62, String(project.name ?? ''), {
      size: 26,
      weight: 700,
      fill: p.text,
      cls: 'fd',
      delay: 0.12,
    }),
  );

  // Pixel arrow (top-right) made of squares, like a little contribution graph.
  const arrow = ['..###', '....#', '...##', '..#.#', '.#..#', '#...#'];
  const acell = 5;
  const agap = 1;
  const ax = 598 - (5 * acell + 4 * agap);
  const ay = 30;
  let arrowIndex = 0;
  for (let r = 0; r < arrow.length; r++) {
    for (let c = 0; c < 5; c++) {
      if (arrow[r][c] !== '#') continue;
      const delay = 0.34 + arrowIndex * 0.024;
      arrowIndex++;
      parts.push(
        `<rect x="${ax + c * (acell + agap)}" y="${ay + r * (acell + agap)}" width="${acell}" height="${acell}" rx="1.2" fill="${p.accent}" class="p" style="animation-delay:${n(delay, 3)}s"/>`,
      );
    }
  }

  // Description: up to two lines.
  let descLines = wrapWords(String(project.description ?? ''), 566, 16);
  if (descLines.length > 2) {
    descLines = descLines.slice(0, 2);
    descLines[1] = `${descLines[1].slice(0, -1)}…`;
  }
  descLines.forEach((line, i) => {
    parts.push(
      b.text(32, 116 + i * 24, line, {
        size: 16,
        fill: p.text,
        cls: 'fd',
        delay: 0.18 + i * 0.07,
      }),
    );
  });

  // Tags as little square-chip tiles.
  const tags = (Array.isArray(project.tags) ? project.tags : []).slice(0, 3).map(String);
  const tagSize = 13;
  let tx = 32;
  tags.forEach((tag, i) => {
    const w = 37 + tw(tag, tagSize);
    if (tx + w > 598) return;
    const delay = 0.4 + i * 0.09;
    parts.push(
      `<g class="p" style="animation-delay:${n(delay, 3)}s">` +
        `<rect x="${n(tx)}" y="160" width="${n(w)}" height="28" rx="8" fill="${p.empty}"/>` +
        `<rect x="${n(tx + 12)}" y="171" width="6" height="6" rx="1.5" fill="${p.accent}"/>` +
        b.text(tx + 25, 178.5, tag, { size: tagSize, weight: 700, fill: p.text }) +
        `</g>`,
    );
    tx += w + 8;
  });

  const counter = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  parts.push(
    `<line x1="32" y1="218" x2="598" y2="218" stroke="${p.border}" stroke-width="1.5"/>`,
    `<rect x="32" y="238" width="10" height="10" rx="2.5" fill="${p.accent}" class="p" style="animation-delay:0.6s"/>`,
    b.text(50, 248, String(project.language ?? 'Language'), {
      size: 15,
      weight: 700,
      fill: p.text,
      cls: 'fd',
      delay: 0.62,
    }),
    b.text(598, 248, counter, {
      size: 12,
      fill: p.muted,
      anchor: 'end',
      cls: 'fd',
      delay: 0.7,
    }),
  );

  return {
    body: parts.join('\n'),
    duration: 12,
    width: W,
    height: H,
    title: `${project.name}: ${project.description} (${project.language})`,
  };
}

export function buildLink(b, p, ctx, link) {
  const W = 300;
  const H = 112;
  const parts = [shell(p, W, H, 20)];

  parts.push(
    `<g class="fl" style="animation-delay:0.05s">` +
      `<rect x="22" y="34" width="44" height="44" rx="11" fill="${p.empty}" stroke="${p.border}" stroke-width="1.5"/>` +
      iconMarkup(link.icon, p, 31, 43, 26) +
      `</g>`,
  );
  parts.push(
    b.text(80, 60, String(link.label ?? ''), {
      size: 19,
      weight: 700,
      fill: p.text,
      cls: 'fd',
      delay: 0.12,
    }),
  );
  for (let i = 0; i < 12; i++) {
    const delay = 0.2 + i * 0.022;
    parts.push(
      `<rect x="${80 + i * 8}" y="72" width="5" height="5" rx="1.2" fill="${i % 2 === 0 ? p.accent : p.shades[2]}" class="p" style="animation-delay:${n(delay, 3)}s"/>`,
    );
  }

  return {
    body: parts.join('\n'),
    duration: 11,
    width: W,
    height: H,
    title: `${link.label} link`,
  };
}

export function buildFooter(b, p, ctx) {
  const W = 1280;
  const H = 150;
  const username = ctx.config.username || 'username';
  const parts = [shell(p, W, H, 24)];

  parts.push(
    `<rect x="40" y="31" width="10" height="10" rx="2.5" fill="${p.accent}" class="p" style="animation-delay:0.05s"/>`,
    b.text(58, 43, '$', { size: 20, weight: 700, fill: p.muted, cls: 'fd', delay: 0.06 }),
    b.text(76, 43, 'git push origin main', { size: 20, weight: 700, fill: p.text, cls: 'fd', delay: 0.08 }),
    b.text(1240, 41, 'origin/main', { size: 13, fill: p.muted, anchor: 'end', cls: 'fd', delay: 0.16 }),
  );

  const count = 48;
  const size = 19;
  const gap = 6;
  const startX = (W - (count * size + (count - 1) * gap)) / 2;
  for (let i = 0; i < count; i++) {
    const color = p.shades[Math.min(4, 1 + Math.floor(i / 12))];
    const delay = 0.06 + i * 0.021;
    parts.push(
      `<rect x="${n(startX + i * (size + gap))}" y="70" width="${size}" height="${size}" rx="4" fill="${color}" class="p" style="animation-delay:${n(delay, 3)}s"/>`,
    );
  }

  parts.push(
    b.text(43, 127, `To github.com:${username}/${username}.git`, {
      size: 13,
      fill: p.muted,
      cls: 'fd',
      delay: 0.2,
    }),
    b.text(1237, 127, 'Everything up-to-date', {
      size: 16,
      weight: 700,
      fill: p.accent,
      anchor: 'end',
      cls: 'fd',
      delay: 1.02,
    }),
  );

  return {
    body: parts.join('\n'),
    duration: 12,
    width: W,
    height: H,
    title: 'git push origin main - Everything up-to-date',
  };
}
