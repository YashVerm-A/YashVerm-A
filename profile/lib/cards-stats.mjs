// Stats, Languages and Streak cards.

import { n, tw, fmtDate } from './theme.mjs';
import { heading, sampleBadge, shell } from './svg.mjs';
import { calendarStats, languageGroups, levelForCount } from './data.mjs';

const numberFormat = new Intl.NumberFormat('en-US');

export function buildStats(b, p, ctx) {
  const W = 630;
  const H = 410;
  const data = ctx.data;
  const parts = [shell(p, W, H, 24)];
  parts.push(heading(b, 32, 46, 'STATS', { delay: 0.04, right: ctx.sample ? null : 'github', rightX: 598 }));
  if (ctx.sample) parts.push(sampleBadge(b, 598, 46, 0.1));

  const values = [data.commits, data.pullRequests, data.issues, data.stars, data.repos].map((value) =>
    Math.max(0, Number(value) || 0),
  );
  const labels = ['COMMITS', 'PRS', 'ISSUES', 'STARS', 'REPOS'];
  const maxBlocks = 8;
  const maxValue = Math.max(...values, 1);
  const block = 24;
  const blockGap = 4;
  const colGap = 14;
  const innerW = W - 64;
  const colW = (innerW - 4 * colGap) / 5;
  const baselineY = 334;
  const numberBaseline = 94;

  for (let col = 0; col < 5; col++) {
    const value = values[col];
    const colX = 32 + col * (colW + colGap);
    const bx = colX + (colW - block) / 2;
    const cx = colX + colW / 2;
    const blocks =
      value <= 0
        ? 0
        : Math.max(1, Math.min(maxBlocks, Math.ceil((Math.log1p(value) / Math.log1p(maxValue)) * maxBlocks)));

    // Empty track squares show the log-scale slots.
    for (let k = 0; k < maxBlocks; k++) {
      const y = baselineY - (k + 1) * block - k * blockGap;
      parts.push(`<rect x="${n(bx)}" y="${y}" width="${block}" height="${block}" rx="4" fill="${p.empty}"/>`);
    }

    // Blocks stack from the bottom, dropping in one after another.
    for (let k = 0; k < blocks; k++) {
      const y = baselineY - (k + 1) * block - k * blockGap;
      const delay = 0.12 + col * 0.06 + k * 0.04;
      parts.push(
        `<rect x="${n(bx)}" y="${y}" width="${block}" height="${block}" rx="4" fill="${p.accent}" class="dr" style="animation-delay:${n(delay, 3)}s"/>`,
      );
    }

    const numberDelay = 0.12 + col * 0.06 + blocks * 0.04 + 0.08;
    parts.push(
      b.text(cx, numberBaseline, numberFormat.format(value), {
        size: 30,
        weight: 700,
        anchor: 'middle',
        fill: p.text,
        cls: 'fd',
        delay: numberDelay,
      }),
      b.text(cx, 362, labels[col], {
        size: 11,
        weight: 700,
        anchor: 'middle',
        fill: p.muted,
        spacing: 1.2,
        cls: 'fd',
        delay: 0.14 + col * 0.06,
      }),
    );
  }

  parts.push(
    b.text(32, 390, 'log scale · commits/PRs/issues: last 12 months · stars/repos: all time', {
      size: 12,
      fill: p.muted,
      cls: 'fd',
      delay: 0.86,
    }),
  );

  return {
    body: parts.join('\n'),
    duration: 12,
    width: W,
    height: H,
    title: `GitHub stats: ${values[0]} commits, ${values[1]} PRs, ${values[2]} issues, ${values[3]} stars, ${values[4]} repos${ctx.sample ? ' (sample data)' : ''}`,
  };
}

export function languagesSummary(data) {
  return languageGroups(data.languages);
}

export function buildLanguages(b, p, ctx) {
  const W = 630;
  const H = 410;
  const { groups } = languagesSummary(ctx.data);
  const parts = [shell(p, W, H, 24)];
  parts.push(heading(b, 32, 46, 'LANGUAGES', { delay: 0.04, right: ctx.sample ? null : 'github', rightX: 598 }));
  if (ctx.sample) parts.push(sampleBadge(b, 598, 46, 0.1));

  const gridX = 32;
  const gridY = 92;
  const cell = 24;
  const gap = 4;
  const pitch = cell + gap;

  // 100 empty squares: each one is 1%.
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      parts.push(
        `<rect x="${gridX + col * pitch}" y="${gridY + row * pitch}" width="${cell}" height="${cell}" rx="4" fill="${p.empty}"/>`,
      );
    }
  }

  const colors = groups.map((group, index) => (group.other ? p.other : p.lang[Math.min(index, 3)]));
  const fillOrder = [];
  groups.forEach((group, index) => {
    for (let k = 0; k < group.squares; k++) fillOrder.push(index);
  });

  if (groups.length) {
    for (let i = 0; i < 100; i++) {
      const groupIndex = fillOrder[Math.min(i, fillOrder.length - 1)] ?? 0;
      const col = i % 10;
      const row = Math.floor(i / 10);
      const delay = 0.05 + i * 0.009;
      parts.push(
        `<rect x="${gridX + col * pitch}" y="${gridY + row * pitch}" width="${cell}" height="${cell}" rx="4" fill="${colors[groupIndex]}" class="p" style="animation-delay:${n(delay, 3)}s"/>`,
      );
    }
  }

  const lx = 344;
  const lr = 598;
  parts.push(
    b.text(lx, 108, 'LANGUAGE', { size: 11, weight: 700, fill: p.muted, spacing: 1.2, cls: 'fd', delay: 0.2 }),
    b.text(lr, 108, 'SHARE', { size: 11, weight: 700, fill: p.muted, spacing: 1.2, anchor: 'end', cls: 'fd', delay: 0.2 }),
  );

  if (groups.length) {
    groups.forEach((group, index) => {
      const y = 142 + index * 31;
      const delay = 0.72 + index * 0.05;
      parts.push(
        `<rect x="${lx}" y="${y - 13}" width="14" height="14" rx="3.5" fill="${colors[index]}" class="p" style="animation-delay:${n(delay, 3)}s"/>`,
        b.text(lx + 24, y, group.name, { size: 14, fill: p.text, cls: 'fd', delay: delay + 0.02 }),
        b.text(lr, y, `${group.percent.toFixed(1)}%`, {
          size: 14,
          weight: 700,
          fill: p.text,
          anchor: 'end',
          cls: 'fd',
          delay: delay + 0.02,
        }),
      );
    });
  } else {
    parts.push(
      b.text(lx, 142, 'No public language data yet', {
        size: 13,
        fill: p.muted,
        cls: 'fd',
        delay: 0.72,
      }),
    );
  }

  parts.push(
    b.text(32, 390, '1 square = 1% · languages by bytes across public repos', {
      size: 12,
      fill: p.muted,
      cls: 'fd',
      delay: 0.95,
    }),
  );

  return {
    body: parts.join('\n'),
    duration: 12,
    width: W,
    height: H,
    title: `Most-used languages by share of public repo bytes: ${groups.map((group) => `${group.name} ${group.percent.toFixed(1)}%`).join(', ')}${ctx.sample ? ' (sample data)' : ''}`,
  };
}

export function streakSummary(data) {
  return calendarStats(data.calendar.weeks);
}

export function buildStreak(b, p, ctx) {
  const W = 1280;
  const H = 320;
  const weeks = ctx.data.calendar.weeks;
  const stats = streakSummary(ctx.data);
  const parts = [shell(p, W, H, 24)];
  const topRight = 'last 12 months';
  parts.push(heading(b, 40, 46, 'CONTRIBUTIONS', { delay: 0.04, right: topRight, rightX: 1240 }));
  if (ctx.sample) {
    parts.push(sampleBadge(b, 1240 - tw(topRight, 13) - 14, 46, 0.1));
  }

  const weekCount = Math.max(1, weeks.length);
  const pitch = Math.min(17, Math.floor((900 + 3) / weekCount));
  const cell = pitch - 3;
  const gridX = 76;
  const gridY = 94;

  // Month labels above the columns.
  const seenMonths = new Set();
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  weeks.forEach((week, w) => {
    for (const day of week) {
      if (String(day.date).slice(8, 10) !== '01') continue;
      const monthKey = String(day.date).slice(0, 7);
      if (seenMonths.has(monthKey)) continue;
      seenMonths.add(monthKey);
      const monthIndex = Number(String(day.date).slice(5, 7)) - 1;
      parts.push(
        b.text(gridX + w * pitch, 80, monthNames[monthIndex] ?? '', {
          size: 11.5,
          fill: p.muted,
        }),
      );
    }
  });

  // Weekday labels: Mon / Wed / Fri.
  [
    [1, 'Mon'],
    [3, 'Wed'],
    [5, 'Fri'],
  ].forEach(([row, label]) => {
    parts.push(
      b.text(gridX - 12, gridY + row * pitch + cell / 2 + 4, label, {
        size: 11,
        fill: p.muted,
        anchor: 'end',
      }),
    );
  });

  const gridRects = [];
  const positions = [];
  weeks.forEach((week, w) => {
    week.forEach((day, r) => {
      const x = gridX + w * pitch;
      const y = gridY + r * pitch;
      const level = levelForCount(Number(day.count) || 0);
      const delay = 0.04 + w * 0.009 + r * 0.005;
      positions.push({ w, r, date: day.date });
      gridRects.push(
        `<rect x="${n(x)}" y="${y}" width="${cell}" height="${cell}" rx="3.5" fill="${p.shades[level]}" class="p" style="animation-delay:${n(delay, 3)}s"/>`,
      );
    });
  });
  parts.push(gridRects.join(''));

  // Longest streak: light up its days one at a time.
  const streakLen = stats.longest.len;
  if (streakLen > 0) {
    const step = streakLen > 1 ? Math.min(0.1, 0.55 / (streakLen - 1)) : 0;
    for (let i = stats.longest.startIdx; i <= stats.longest.endIdx; i++) {
      const pos = positions[i];
      if (!pos) continue;
      const x = gridX + pos.w * pitch;
      const y = gridY + pos.r * pitch;
      const order = i - stats.longest.startIdx;
      const delay = 0.72 + order * step;
      parts.push(
        `<g class="p" style="animation-delay:${n(delay, 3)}s">` +
          `<rect x="${n(x - 3)}" y="${n(y - 3)}" width="${cell + 6}" height="${cell + 6}" rx="5" fill="${p.accent}" opacity="0.2"/>` +
          `<rect x="${n(x - 1.5)}" y="${n(y - 1.5)}" width="${cell + 3}" height="${cell + 3}" rx="4" fill="${p.accent}" stroke="${p.bg}" stroke-width="1.2"/>` +
          `</g>`,
      );
    }
  }

  // Legend under the graph.
  const legendY = 246;
  const lessX = 40;
  const squaresX = lessX + tw('Less', 12) + 10;
  parts.push(
    b.text(lessX, legendY, 'Less', { size: 12, fill: p.muted, cls: 'fd', delay: 0.7 }),
  );
  for (let i = 0; i < 5; i++) {
    parts.push(
      `<rect x="${n(squaresX + i * 17)}" y="${legendY - 13}" width="13" height="13" rx="3" fill="${p.shades[i]}" class="p" style="animation-delay:${n(0.72 + i * 0.04, 3)}s"/>`,
    );
  }
  const moreX = squaresX + 5 * 17 - 4 + 10;
  parts.push(b.text(moreX, legendY, 'More', { size: 12, fill: p.muted, cls: 'fd', delay: 0.8 }));
  const highlightX = moreX + tw('More', 12) + 34;
  parts.push(
    `<rect x="${n(highlightX)}" y="${legendY - 13}" width="13" height="13" rx="3" fill="${p.accent}" class="p" style="animation-delay:0.86s"/>`,
    b.text(highlightX + 21, legendY, 'longest streak', {
      size: 12,
      weight: 700,
      fill: p.text,
      cls: 'fd',
      delay: 0.88,
    }),
  );

  // Right panel: total, current streak, longest streak.
  const px = 1004;
  const blocks = [
    {
      y: 72,
      label: 'TOTAL CONTRIBUTIONS',
      value: numberFormat.format(stats.total),
      sub:
        stats.start && stats.end
          ? `${fmtDate(stats.start)} – ${fmtDate(stats.end)}`
          : stats.start
            ? `since ${fmtDate(stats.start)}`
            : '',
      baseDelay: 0.35,
    },
    {
      y: 146,
      label: 'CURRENT STREAK',
      value: `${stats.current.len} ${stats.current.len === 1 ? 'day' : 'days'}`,
      sub: stats.current.len > 0 ? `${fmtDate(stats.current.start)} – ${fmtDate(stats.current.end)}` : 'no active streak',
      baseDelay: 0.55,
    },
    {
      y: 220,
      label: 'LONGEST STREAK',
      value: `${stats.longest.len} ${stats.longest.len === 1 ? 'day' : 'days'}`,
      sub: stats.longest.len > 0 ? `${fmtDate(stats.longest.start)} – ${fmtDate(stats.longest.end)}` : 'no contributions yet',
      baseDelay: 0.75,
    },
  ];
  blocks.forEach((block) => {
    parts.push(
      b.text(px, block.y + 12, block.label, {
        size: 11,
        weight: 700,
        fill: p.muted,
        spacing: 1.2,
        cls: 'fd',
        delay: block.baseDelay,
      }),
      b.text(px, block.y + 50, block.value, {
        size: 34,
        weight: 700,
        fill: p.text,
        cls: 'fd',
        delay: block.baseDelay + 0.05,
      }),
      b.text(px, block.y + 68, block.sub, {
        size: 12,
        fill: p.muted,
        cls: 'fd',
        delay: block.baseDelay + 0.1,
      }),
    );
  });

  return {
    body: parts.join('\n'),
    duration: 14,
    width: W,
    height: H,
    title: `Contribution calendar: ${stats.total} contributions, current streak ${stats.current.len} days, longest streak ${stats.longest.len} days${ctx.sample ? ' (sample data)' : ''}`,
  };
}
