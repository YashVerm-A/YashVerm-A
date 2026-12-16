#!/usr/bin/env node
// Draws every profile card in light + dark themes into profile/cards/ and writes README.md.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { THEMES, escXml } from './lib/theme.mjs';
import { Builder, assembleSvg } from './lib/svg.mjs';
import { loadProfileData } from './lib/data.mjs';
import { buildHeader, headerHeight, loadPhotoGrid } from './lib/cards-header.mjs';
import { buildAbout, aboutLayout, buildStack, stackHeight } from './lib/cards-core.mjs';
import {
  buildStats,
  buildLanguages,
  buildStreak,
  languagesSummary,
  streakSummary,
} from './lib/cards-stats.mjs';
import {
  buildProjectsHeading,
  buildProject,
  buildLink,
  buildFooter,
} from './lib/cards-showcase.mjs';

const PROFILE_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(PROFILE_DIR, '..');
const CARDS_DIR = path.join(PROFILE_DIR, 'cards');
const CONFIG_PATH = path.join(PROFILE_DIR, 'config.json');
const README_PATH = path.join(ROOT, 'README.md');

function slugify(value) {
  return (
    String(value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'card'
  );
}

function uniqueId(base, used) {
  let id = base;
  let counter = 2;
  while (used.has(id)) id = `${base}-${counter++}`;
  used.add(id);
  return id;
}

function picture(card, width) {
  const pic =
    `<picture>` +
    `<source media="(prefers-color-scheme: dark)" srcset="profile/cards/${card.files.dark}">` +
    `<img src="profile/cards/${card.files.light}" alt="${escXml(card.alt)}" width="${width}">` +
    `</picture>`;
  return card.href ? `<a href="${escXml(card.href)}">${pic}</a>` : pic;
}

function row(cards, width) {
  return `<p align="center">\n  ${cards.map((card) => picture(card, width)).join('\n  ')}\n</p>`;
}

function chunks(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

async function main() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const { sample, data } = loadProfileData(PROFILE_DIR, config);
  const photoPath = path.resolve(ROOT, config.photo);
  if (!fs.existsSync(photoPath)) {
    throw new Error(`Photo not found at ${photoPath} (set "photo" in profile/config.json)`);
  }
  const photo = await loadPhotoGrid(photoPath);
  const ctx = { config, data, sample, photo };

  const about = aboutLayout(config);
  const stack = Array.isArray(config.stack) ? config.stack : [];
  const projects = Array.isArray(config.projects) ? config.projects : [];
  const links = Array.isArray(config.links) ? config.links : [];
  const langInfo = languagesSummary(data);
  const streakInfo = streakSummary(data);
  const username = config.username || '';

  const usedIds = new Set();
  const specs = [];
  const add = (spec) => specs.push(spec);

  add({
    id: 'header',
    build: (b, p, c) => buildHeader(b, p, c),
    alt: `${config.name} - ${config.role}, based in ${config.location}. A 40x40 square portrait mosaic and a pixel-font name grid on a contribution-style field.`,
  });
  add({
    id: 'about',
    build: (b, p, c) => buildAbout(b, p, c),
    alt: `Git log --graph of ${config.name}: ${about.rows.map((rowItem) => rowItem.lines.join(' ')).join('; ')}.`,
  });
  add({
    id: 'stack',
    build: (b, p, c) => buildStack(b, p, c),
    alt: `Stack: ${stack.join(', ')}.`,
  });
  add({
    id: 'stats',
    build: (b, p, c) => buildStats(b, p, c),
    alt: `GitHub stats for ${username}: ${data.commits} commits, ${data.pullRequests} pull requests, ${data.issues} issues, ${data.stars} stars and ${data.repos} repos.${sample ? ' Sample data.' : ''}`,
  });
  add({
    id: 'languages',
    build: (b, p, c) => buildLanguages(b, p, c),
    alt: `Languages by share of public repo bytes: ${langInfo.groups.map((group) => `${group.name} ${group.percent.toFixed(1)}%`).join(', ')}.${sample ? ' Sample data.' : ''}`,
  });
  add({
    id: 'streak',
    build: (b, p, c) => buildStreak(b, p, c),
    alt: `Contribution calendar for the last 12 months: ${streakInfo.total} contributions, current streak ${streakInfo.current.len} days, longest streak ${streakInfo.longest.len} days.${sample ? ' Sample data.' : ''}`,
  });
  add({
    id: 'projects-heading',
    build: (b, p, c) => buildProjectsHeading(b, p, c),
    alt: `Projects heading with a decorative square mosaic and ${projects.length} repositories.`,
  });

  const projectCards = [];
  projects.forEach((project, index) => {
    const id = uniqueId(`project-${slugify(project.name)}`, usedIds);
    const tags = (Array.isArray(project.tags) ? project.tags : []).map(String);
    const description = String(project.description ?? '').replace(/\.\s*$/, '');
    const card = {
      id,
      href: project.url,
      build: (b, p, c) => buildProject(b, p, c, project, index, projects.length),
      alt: `${project.name} - ${description}. Language: ${project.language}. Tags: ${tags.join(', ')}.`,
    };
    projectCards.push(card);
    add(card);
  });

  const linkCards = [];
  links.forEach((link, index) => {
    const id = uniqueId(`link-${slugify(link.label || link.icon || index)}`, usedIds);
    const card = {
      id,
      href: link.href,
      build: (b, p, c) => buildLink(b, p, c, link),
      alt: `${link.label} - ${link.href}`,
    };
    linkCards.push(card);
    add(card);
  });

  add({
    id: 'footer',
    build: (b, p, c) => buildFooter(b, p, c),
    alt: 'git push origin main: a bar of squares fills up, then shows "Everything up-to-date".',
  });

  fs.mkdirSync(CARDS_DIR, { recursive: true });
  for (const entry of fs.readdirSync(CARDS_DIR)) {
    if (entry.endsWith('.svg')) fs.unlinkSync(path.join(CARDS_DIR, entry));
  }

  const rendered = [];
  for (const spec of specs) {
    const files = {};
    let dims = null;
    for (const mode of ['light', 'dark']) {
      const theme = THEMES[mode];
      const builder = new Builder(theme);
      const result = spec.build(builder, theme, ctx);
      const svg = await assembleSvg({
        width: result.width,
        height: result.height,
        body: result.body,
        used: builder.used,
        duration: result.duration,
        title: result.title,
      });
      const filename = `${spec.id}-${mode}.svg`;
      fs.writeFileSync(path.join(CARDS_DIR, filename), svg);
      files[mode] = filename;
      dims = { width: result.width, height: result.height, duration: result.duration };
    }
    rendered.push({ ...spec, files, ...dims });
  }

  const full = (id) => rendered.find((card) => card.id === id);
  const blocks = [];
  blocks.push(
    '<!-- Generated by profile/render.mjs. Edit profile/config.json and push; the Profile cards workflow redraws everything. -->',
  );
  blocks.push(row([full('header')], '100%'));
  blocks.push(row([full('about')], '100%'));
  blocks.push(row([full('stack')], '100%'));
  blocks.push(row([full('stats'), full('languages')], '49%'));
  blocks.push(row([full('streak')], '100%'));
  blocks.push(row([full('projects-heading')], '100%'));
  const renderedProjects = projectCards.map((card) => full(card.id));
  for (const pair of chunks(renderedProjects, 2)) blocks.push(row(pair, '49%'));
  const renderedLinks = linkCards.map((card) => full(card.id));
  for (const group of chunks(renderedLinks, 4)) blocks.push(row(group, '23%'));
  blocks.push(row([full('footer')], '100%'));
  const readme = `${blocks.join('\n\n')}\n`;
  fs.writeFileSync(README_PATH, readme);

  console.log(
    `Rendered ${rendered.length} cards x 2 themes (${rendered.length * 2} SVGs) into ${path.relative(ROOT, CARDS_DIR)}/ ` +
      `using ${sample ? 'SAMPLE data (labelled on cards)' : 'fetched GitHub data'}.`,
  );
  console.log(`Wrote ${path.relative(ROOT, README_PATH)}.`);
  console.log(
    `About: ${about.rows.length} commits, stack: ${stack.length} tools, projects: ${projects.length}, links: ${links.length}, ` +
      `languages: ${langInfo.groups.map((g) => `${g.name} ${g.percent.toFixed(1)}%`).join(' / ') || 'none'}, ` +
      `contributions: ${streakInfo.total}, current streak: ${streakInfo.current.len}, longest streak: ${streakInfo.longest.len}.`,
  );
  console.log(
    `Card sizes: ${[...new Set(rendered.map((card) => `${card.width}x${card.height}`))].join(', ')}; ` +
      `loops: ${[...new Set(rendered.map((card) => `${card.duration}s`))].join(', ')}.`,
  );
}

main().catch((error) => {
  console.error(`Render failed: ${error.stack || error.message}`);
  process.exit(1);
});
