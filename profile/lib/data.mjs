// Loads fetched GitHub data, or builds deterministic sample data labelled in the cards.

import fs from 'node:fs';
import path from 'node:path';
import { isoDate, mulberry32, parseISODate } from './theme.mjs';

export function loadProfileData(profileDir, config) {
  const dataPath = path.join(profileDir, 'data', 'github.json');
  if (fs.existsSync(dataPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
      const matchesUser =
        !raw.username || String(raw.username).toLowerCase() === String(config.username || '').toLowerCase();
      if (matchesUser && raw.calendar?.weeks?.length) {
        return { sample: false, data: normalizeFetched(raw) };
      }
      console.warn('profile/data/github.json does not match config.json (or has no calendar) - using sample data.');
    } catch (error) {
      console.warn(`Could not read profile/data/github.json (${error.message}) - using sample data.`);
    }
  } else {
    console.warn('No profile/data/github.json yet - rendering cards with labelled sample data.');
  }
  return { sample: true, data: buildSampleData(config) };
}

function normalizeFetched(raw) {
  const weeks = raw.calendar.weeks.map((week) =>
    week.map((day) => ({ date: day.date, count: Math.max(0, Number(day.count) || 0) })),
  );
  const languages = (raw.languages ?? [])
    .filter((lang) => lang && Number(lang.size) > 0)
    .map((lang) => ({ name: lang.name, size: Number(lang.size) }))
    .sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
  return {
    source: 'github',
    fetchedAt: raw.fetchedAt ?? null,
    followers: Number(raw.followers) || 0,
    commits: Number(raw.commits) || 0,
    pullRequests: Number(raw.pullRequests) || 0,
    issues: Number(raw.issues) || 0,
    stars: Number(raw.stars) || 0,
    repos: Number(raw.repos) || 0,
    totalContributions: weeks.flat().reduce((sum, day) => sum + day.count, 0),
    calendar: { weeks },
    languages,
  };
}

function buildSampleData() {
  const today = new Date();
  const todayIso = isoDate(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())));
  const todayDate = parseISODate(todayIso);

  // Match GitHub's calendar shape: starts on the Sunday on/before (today - 364 days), ends today.
  const start = new Date(todayDate);
  start.setUTCDate(start.getUTCDate() - 364);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());

  const dates = [];
  for (let d = new Date(start); d <= todayDate; d.setUTCDate(d.getUTCDate() + 1)) dates.push(isoDate(d));

  const rng = mulberry32(0x5eed2026);
  const counts = dates.map(() => {
    const r = rng();
    if (r > 0.46) return 0;
    const q = rng();
    if (q < 0.56) return 1;
    if (q < 0.81) return 2;
    if (q < 0.92) return 3;
    if (q < 0.975) return 4;
    return 5 + Math.floor(rng() * 4);
  });

  // A 19-day longest streak earlier in the year.
  const longestLen = 19;
  const forcedStart = Math.min(122, Math.max(2, counts.length - longestLen - 8));
  for (let i = forcedStart - 2; i < forcedStart + longestLen + 2; i++) {
    if (i >= 0 && i < counts.length) counts[i] = 0;
  }
  for (let i = forcedStart; i < forcedStart + longestLen; i++) counts[i] = 1 + Math.floor(rng() * 6);

  // A 5-day current streak ending today, with a zero right before it.
  const currentLen = 5;
  const last = counts.length - 1;
  if (last - currentLen >= 0) counts[last - currentLen] = 0;
  for (let i = last - currentLen + 1; i <= last; i++) {
    counts[i] = 1 + Math.floor(rng() * 5) + (i === last ? 2 : 0);
  }

  // Keep the forced streak the unique longest one.
  let run = 0;
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] > 0) {
      run++;
      const inForced = i >= forcedStart && i < forcedStart + longestLen;
      if (run >= longestLen && !inForced) {
        counts[i] = 0;
        run = 0;
      }
    } else {
      run = 0;
    }
  }

  const weeks = [];
  for (let i = 0; i < dates.length; i += 7) {
    weeks.push(
      dates.slice(i, i + 7).map((date, offset) => ({
        date,
        count: counts[i + offset] ?? 0,
      })),
    );
  }

  return {
    source: 'sample',
    fetchedAt: null,
    followers: 7,
    commits: 247,
    pullRequests: 18,
    issues: 12,
    stars: 23,
    repos: 10,
    totalContributions: counts.reduce((sum, value) => sum + value, 0),
    calendar: { weeks },
    languages: [
      { name: 'Python', size: 4120000 },
      { name: 'JavaScript', size: 2630000 },
      { name: 'TypeScript', size: 1840000 },
      { name: 'HTML', size: 850000 },
      { name: 'CSS', size: 320000 },
      { name: 'SQL', size: 240000 },
    ],
  };
}

// 0 = no contributions; 1..4 follow the five square shades.
export function levelForCount(count) {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 5) return 3;
  return 4;
}

export function calendarStats(weeks) {
  const flat = weeks.flat();
  const total = flat.reduce((sum, day) => sum + Math.max(0, Number(day.count) || 0), 0);

  let longest = { len: 0, start: null, end: null, startIdx: null, endIdx: null };
  let run = 0;
  let runStart = 0;
  for (let i = 0; i < flat.length; i++) {
    if ((flat[i].count || 0) > 0) {
      if (run === 0) runStart = i;
      run++;
      if (run > longest.len) {
        longest = { len: run, start: flat[runStart].date, end: flat[i].date, startIdx: runStart, endIdx: i };
      }
    } else {
      run = 0;
    }
  }

  // A contribution today extends the streak; if today is still empty, count through yesterday.
  let endIdx = flat.length - 1;
  if (endIdx >= 0 && !((flat[endIdx].count || 0) > 0)) endIdx--;
  let curLen = 0;
  let curStartIdx = null;
  for (let i = endIdx; i >= 0 && (flat[i].count || 0) > 0; i--) {
    curLen++;
    curStartIdx = i;
  }

  return {
    flat,
    total,
    start: flat[0]?.date ?? null,
    end: flat[flat.length - 1]?.date ?? null,
    longest,
    current: {
      len: curLen,
      start: curLen ? flat[curStartIdx].date : null,
      end: curLen ? flat[endIdx].date : null,
      startIdx: curLen ? curStartIdx : null,
      endIdx: curLen ? endIdx : null,
    },
  };
}

export function languageGroups(languages) {
  const clean = (languages ?? [])
    .filter((lang) => lang && Number(lang.size) > 0)
    .map((lang) => ({ name: String(lang.name), size: Number(lang.size) }))
    .sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
  const total = clean.reduce((sum, lang) => sum + lang.size, 0);
  if (!total) return { total: 0, groups: [] };

  const top = clean.slice(0, 4).map((lang) => ({
    name: lang.name,
    size: lang.size,
    percent: (lang.size / total) * 100,
    other: false,
  }));
  const restSize = total - top.reduce((sum, group) => sum + group.size, 0);
  const groups = [...top];
  if (restSize > 0) {
    groups.push({ name: 'Other', size: restSize, percent: (restSize / total) * 100, other: true });
  }

  // Largest-remainder rounding so the 100 grid squares always add up to 100%.
  const raw = groups.map((group) => (group.size / total) * 100);
  const counts = raw.map((value) => Math.floor(value + 1e-9));
  let left = 100 - counts.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, frac: value - Math.floor(value + 1e-9) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  for (let k = 0; left > 0; k++, left--) counts[order[k % order.length].index]++;
  while (left < 0) {
    const target = counts.findLastIndex((value) => value > 0);
    counts[target]--;
    left++;
  }
  groups.forEach((group, index) => {
    group.squares = counts[index];
  });

  return { total, groups };
}
