// About (git log --graph) and Stack cards.

import { sha1, tw, wrapWords, n } from './theme.mjs';
import { heading, shell } from './svg.mjs';
import { iconMarkup } from './theme.mjs';

const ABOUT_PREFIX = '(HEAD -> main) ';
const ABOUT = {
  width: 1280,
  chrome: 56,
  topPad: 28,
  bottomPad: 30,
  gap: 8,
  size: 16,
  hashX: 96,
  msgX: 180,
  dateX: 1244,
  maxMsgWidth: 936,
};

export function aboutLayout(config) {
  const entries = Array.isArray(config.about) ? config.about : [];
  const rows = entries.map((entry, index) => {
    const message = String(entry.message ?? '');
    const firstMax = index === 0 ? ABOUT.maxMsgWidth - tw(ABOUT_PREFIX, ABOUT.size) : ABOUT.maxMsgWidth;
    const lines = wrapWords(message, ABOUT.maxMsgWidth, ABOUT.size, firstMax);
    return {
      hash: sha1(message).slice(0, 7),
      date: String(entry.date ?? ''),
      lines,
      height: 64 + (lines.length - 1) * 24,
      first: index === 0,
    };
  });
  const content = rows.reduce((sum, row) => sum + row.height, 0) + ABOUT.gap * Math.max(0, rows.length - 1);
  const height = ABOUT.chrome + ABOUT.topPad + content + ABOUT.bottomPad;
  return { rows, height, ...ABOUT };
}

export function buildAbout(b, p, ctx) {
  const layout = aboutLayout(ctx.config);
  const { rows, height: H, width: W, size, hashX, msgX, dateX } = layout;
  const parts = [];

  // Shell with a filled terminal-style top bar.
  parts.push(
    `<rect x="1.25" y="1.25" width="${n(W - 2.5)}" height="${n(H - 2.5)}" rx="24" fill="${p.bg}"/>`,
    `<path d="M25 1.25 H${n(W - 25)} A23.75 23.75 0 0 1 ${n(W - 1.25)} 25 V56 H1.25 V25 A23.75 23.75 0 0 1 25 1.25 Z" fill="${p.empty}"/>`,
    `<line x1="1.25" y1="56" x2="${n(W - 1.25)}" y2="56" stroke="${p.border}" stroke-width="2.5"/>`,
    `<rect x="1.25" y="1.25" width="${n(W - 2.5)}" height="${n(H - 2.5)}" rx="24" fill="none" stroke="${p.border}" stroke-width="2.5"/>`,
  );

  // Window chrome: three little squares instead of traffic-light circles.
  const chromeFills = [p.accent, p.shades[2], p.shades[1]];
  [36, 53, 70].forEach((x, index) => {
    parts.push(
      `<rect x="${x}" y="23" width="10" height="10" rx="2.5" fill="${chromeFills[index]}" class="p" style="animation-delay:${n(0.02 + index * 0.06, 3)}s"/>`,
    );
  });
  parts.push(
    b.text(94, 33, 'git log --graph --oneline', {
      size: 14,
      fill: p.muted,
      cls: 'fd',
      delay: 0.1,
    }),
    b.text(dateX, 33, `${rows.length} ${rows.length === 1 ? 'commit' : 'commits'}`, {
      size: 13,
      fill: p.muted,
      anchor: 'end',
      cls: 'fd',
      delay: 0.14,
    }),
  );

  const step = rows.length > 1 ? Math.min(0.28, 0.86 / (rows.length - 1)) : 0;
  const nodeCenters = [];
  const rowMarkup = [];
  let cursor = layout.chrome + layout.topPad;

  rows.forEach((row, index) => {
    const delay = 0.08 + index * step;
    const centerY = cursor + 28.5;
    const baseline = cursor + 34;
    nodeCenters.push(centerY);

    rowMarkup.push(
      `<rect x="59" y="${n(centerY - 5)}" width="10" height="10" rx="2.5" fill="${p.accent}" class="p" style="animation-delay:${n(delay + 0.04, 3)}s"/>`,
    );
    rowMarkup.push(
      b.text(hashX, baseline, row.hash, { size, weight: 700, fill: p.accent, cls: 'fd', delay }),
    );
    let messageX = msgX;
    if (row.first) {
      rowMarkup.push(
        b.text(msgX, baseline, ABOUT_PREFIX.trimEnd(), {
          size,
          weight: 700,
          fill: p.accent,
          cls: 'fd',
          delay: delay + 0.01,
        }),
      );
      messageX = msgX + tw(ABOUT_PREFIX, size);
    }
    row.lines.forEach((line, lineIndex) => {
      const x = lineIndex === 0 ? messageX : msgX;
      rowMarkup.push(
        b.text(x, baseline + lineIndex * 24, line, {
          size,
          fill: p.text,
          cls: 'fd',
          delay: delay + 0.02 + lineIndex * 0.02,
        }),
      );
    });
    rowMarkup.push(
      b.text(dateX, baseline, row.date, {
        size: 14,
        fill: p.muted,
        anchor: 'end',
        cls: 'fd',
        delay: delay + 0.03,
      }),
    );
    cursor += row.height + layout.gap;
  });

  if (nodeCenters.length > 1) {
    const top = nodeCenters[0];
    const bottom = nodeCenters[nodeCenters.length - 1];
    parts.push(
      `<rect x="63" y="${n(top)}" width="2" height="${n(bottom - top)}" fill="${p.shades[2]}" class="ln"/>`,
    );
  }
  parts.push(...rowMarkup);

  return {
    body: parts.join('\n'),
    duration: 12,
    width: W,
    height: H,
    title: `Git log --graph of ${ctx.config.name}: ${rows.map((row) => row.lines.join(' ')).join('; ')}`,
  };
}

export function stackHeight(count) {
  const rows = Math.ceil(Math.max(0, count) / 8);
  return 70 + rows * 124 + Math.max(0, rows - 1) * 16 + 34;
}

export function buildStack(b, p, ctx) {
  const items = Array.isArray(ctx.config.stack) ? ctx.config.stack.map(String) : [];
  const W = 1280;
  const H = stackHeight(items.length);
  const parts = [shell(p, W, H, 24)];
  parts.push(
    heading(b, 40, 46, 'STACK', {
      right: `${items.length} tools`,
      rightX: 1240,
      delay: 0.04,
    }),
  );

  const tile = 124;
  const gap = 16;
  const gridX = 88;
  const top = 70;
  const step = items.length > 1 ? Math.min(0.07, 1.05 / (items.length - 1)) : 0;

  items.forEach((label, index) => {
    const col = index % 8;
    const row = Math.floor(index / 8);
    const x = gridX + col * (tile + gap);
    const y = top + row * (tile + gap);
    const delay = 0.06 + index * step;
    parts.push(
      `<g class="fl" style="animation-delay:${n(delay, 3)}s">` +
        `<rect x="${x}" y="${y}" width="${tile}" height="${tile}" rx="14" fill="${p.empty}" stroke="${p.border}" stroke-width="1.5"/>` +
        `<rect x="${x + 12}" y="${y + 12}" width="6" height="6" rx="1.5" fill="${p.accent}" opacity="0.5"/>` +
        iconMarkup(label, p, x + 42, y + 21, 40) +
        b.text(x + tile / 2, y + 96, label, {
          size: 14,
          weight: 700,
          fill: p.text,
          anchor: 'middle',
        }) +
        `</g>`,
    );
  });

  return {
    body: parts.join('\n'),
    duration: 13,
    width: W,
    height: H,
    title: `Stack: ${items.join(', ')}`,
  };
}
