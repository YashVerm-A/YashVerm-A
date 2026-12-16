#!/usr/bin/env node
// Builds a local preview page that renders README.md at GitHub's 880px content
// width in Light, Dark, Both and Auto modes. Pass --serve to host it locally.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROFILE_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(PROFILE_DIR, '..');
const README_PATH = path.join(ROOT, 'README.md');
const CARDS_DIR = path.join(PROFILE_DIR, 'cards');
const OUT_PATH = path.join(ROOT, 'preview.html');
const SERVE = process.argv.includes('--serve');
const PORT = Number(process.env.PORT || 4180);

if (!fs.existsSync(README_PATH)) {
  console.error('README.md not found - run npm run render first.');
  process.exit(1);
}
if (!fs.existsSync(CARDS_DIR)) {
  console.error('profile/cards not found - run npm run render first.');
  process.exit(1);
}

const readme = fs.readFileSync(README_PATH, 'utf8').replace(/<\/template/gi, '&lt;/template');
const cardBlockCount = (readme.match(/<picture>/g) ?? []).length;
const svgCount = fs.readdirSync(CARDS_DIR).filter((file) => file.endsWith('.svg')).length;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile README cards - local preview</title>
<style>
  :root {
    --canvas: #e9e1d9;
    --ink: #241413;
    --muted: #715c57;
    --line: #cdbfb6;
    --panel: #fbf3ec;
    --accent: #e1141a;
    --deep: #1e0b0c;
  }
  * { box-sizing: border-box; }
  html { background: var(--canvas); }
  body {
    margin: 0;
    color: var(--ink);
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    background-color: var(--canvas);
    background-image: radial-gradient(rgba(30, 11, 12, .14) 1px, transparent 1.25px);
    background-size: 22px 22px;
    background-position: -11px -11px;
    -webkit-font-smoothing: antialiased;
  }
  .toolbar {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px 24px;
    padding: 13px 28px;
    background: rgba(251, 243, 236, .92);
    -webkit-backdrop-filter: blur(12px);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--line);
  }
  .brand { display: flex; align-items: center; gap: 12px; margin-right: auto; }
  .mark { display: grid; grid-template-columns: repeat(2, 9px); gap: 3px; flex: none; }
  .mark i { display: block; width: 9px; height: 9px; border-radius: 2px; }
  .mark i:nth-child(1) { background: #9a0b10; }
  .mark i:nth-child(2) { background: #f7c6bf; }
  .mark i:nth-child(3) { background: #f08a80; }
  .mark i:nth-child(4) { background: #e1141a; }
  .eyebrow {
    font: 700 10px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    letter-spacing: .16em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 2px;
  }
  h1 { margin: 0; font-size: 16px; line-height: 1.25; font-weight: 700; letter-spacing: -.01em; }
  .toolbar-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    font: 500 12px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    color: var(--muted);
    white-space: nowrap;
  }
  .toolbar-meta .chip {
    padding: 5px 8px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: rgba(255, 255, 255, .45);
  }
  .seg {
    display: flex;
    gap: 2px;
    padding: 4px;
    background: #efe4dc;
    border: 1px solid var(--line);
    border-radius: 11px;
  }
  .seg button {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--ink);
    font: 600 13px/1 ui-sans-serif, system-ui, -apple-system, sans-serif;
    padding: 8px 14px;
    border-radius: 7px;
    cursor: pointer;
    transition: background-color .15s ease, color .15s ease;
  }
  .seg button:hover { background: rgba(30, 11, 12, .07); }
  .seg button[aria-pressed="true"] { background: var(--deep); color: #fbf3ec; }
  .seg button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  main { padding: 30px 20px 56px; }
  .frames {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-start;
    gap: 32px;
  }
  .frame-shell { width: min(928px, 100%); }
  .frame-bar {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 0 4px 9px;
    font: 600 12px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    color: var(--muted);
  }
  .frame-bar .dot { width: 8px; height: 8px; border-radius: 2px; background: var(--accent); }
  .frame-bar .dot.dark { background: #ff5a5e; }
  .frame-bar .spacer { flex: 1; }
  .frame-bar .width { font-weight: 500; opacity: .85; }
  .readme-frame {
    width: 100%;
    padding: 24px;
    border-radius: 10px;
    outline: 1px solid #d0d7de;
    background: #ffffff;
    box-shadow: 0 1px 2px rgba(30, 11, 12, .08), 0 22px 44px -30px rgba(30, 11, 12, .55);
  }
  .readme-frame.theme-dark {
    background: #0d1117;
    outline-color: #30363d;
    box-shadow: 0 1px 2px rgba(0, 0, 0, .4), 0 22px 44px -26px rgba(0, 0, 0, .8);
  }
  .markdown-body {
    width: 880px;
    max-width: 100%;
    margin: 0 auto;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
    font-size: 16px;
    line-height: 1.5;
    overflow-wrap: break-word;
  }
  .readme-frame.theme-light .markdown-body { color: #1f2328; }
  .readme-frame.theme-dark .markdown-body { color: #e6edf3; }
  .markdown-body p { margin: 0 0 16px; }
  .markdown-body p:last-child { margin-bottom: 0; }
  .markdown-body p[align="center"] { text-align: center; }
  .markdown-body img { max-width: 100%; height: auto; border-style: none; vertical-align: middle; }
  .markdown-body picture { display: inline; }
  .markdown-body a { color: inherit; text-decoration: none; }
  .note {
    max-width: 880px;
    margin: 30px auto 0;
    text-align: center;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.6;
  }
  .note code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    background: rgba(251, 243, 236, .7);
    border: 1px solid var(--line);
    border-radius: 5px;
    padding: 1px 5px;
  }
  @media (max-width: 980px) {
    .toolbar { padding: 12px 16px; }
    .toolbar-meta { order: 3; width: 100%; }
    .readme-frame { padding: 16px; }
    .seg button { padding: 8px 11px; }
  }
  @media (max-width: 560px) {
    main { padding: 20px 10px 40px; }
    .readme-frame { padding: 10px; border-radius: 6px; }
    h1 { font-size: 15px; }
  }
</style>
</head>
<body>
<header class="toolbar">
  <div class="brand">
    <span class="mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    <div>
      <div class="eyebrow">Local preview</div>
      <h1>Profile README cards</h1>
    </div>
  </div>
  <div class="toolbar-meta" aria-label="Preview metadata">
    <span class="chip">${cardBlockCount} cards</span>
    <span class="chip">${svgCount} SVGs</span>
    <span class="chip">880px README</span>
  </div>
  <div class="seg" role="group" aria-label="Preview colour mode">
    <button type="button" data-mode="light" aria-pressed="false">Light</button>
    <button type="button" data-mode="dark" aria-pressed="false">Dark</button>
    <button type="button" data-mode="both" aria-pressed="false">Both</button>
    <button type="button" data-mode="auto" aria-pressed="false">Auto</button>
  </div>
</header>

<main>
  <div id="frames" class="frames" aria-live="polite"></div>
  <p class="note">
    Each frame is the generated <code>README.md</code> at GitHub's 880px content width. Images are the live files in
    <code>profile/cards/</code>, so the SVG loops play here just as they will in the README.
    Press <code>L</code>, <code>D</code>, <code>B</code> or <code>A</code> to switch modes.
  </p>
</main>

<template id="readme-source">
${readme}
</template>

<script>
(function () {
  var template = document.getElementById('readme-source');
  var framesRoot = document.getElementById('frames');
  var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-mode]'));
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  var validModes = ['light', 'dark', 'both', 'auto'];
  var initial = new URLSearchParams(window.location.search).get('mode');
  var mode = validModes.indexOf(initial) !== -1 ? initial : 'both';

  function buildFrame(theme, label) {
    var section = document.createElement('section');
    section.className = 'frame-shell';
    section.setAttribute('aria-label', label + ' theme preview');

    var bar = document.createElement('div');
    bar.className = 'frame-bar';
    var dot = document.createElement('span');
    dot.className = 'dot' + (theme === 'dark' ? ' dark' : '');
    var text = document.createElement('span');
    text.textContent = label;
    var spacer = document.createElement('span');
    spacer.className = 'spacer';
    var width = document.createElement('span');
    width.className = 'width';
    width.textContent = 'README width 880 px';
    bar.appendChild(dot);
    bar.appendChild(text);
    bar.appendChild(spacer);
    bar.appendChild(width);

    var frame = document.createElement('div');
    frame.className = 'readme-frame theme-' + theme;
    var body = document.createElement('div');
    body.className = 'markdown-body';

    var fragment = template.content.cloneNode(true);
    var pictures = fragment.querySelectorAll('picture');
    for (var i = 0; i < pictures.length; i++) {
      var picture = pictures[i];
      var img = picture.querySelector('img');
      var source = picture.querySelector('source');
      var lightSrc = img ? img.getAttribute('src') : '';
      var darkSrc = source ? source.getAttribute('srcset') : lightSrc;
      if (img) {
        img.setAttribute('src', theme === 'dark' ? darkSrc || lightSrc : lightSrc);
        img.setAttribute('loading', 'eager');
      }
      if (source && source.parentNode === picture) picture.removeChild(source);
    }
    body.appendChild(fragment);
    frame.appendChild(body);
    section.appendChild(bar);
    section.appendChild(frame);
    return section;
  }

  function render() {
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', String(buttons[i].getAttribute('data-mode') === mode));
    }
    framesRoot.replaceChildren();
    if (mode === 'both') {
      framesRoot.appendChild(buildFrame('light', 'Light'));
      framesRoot.appendChild(buildFrame('dark', 'Dark'));
    } else if (mode === 'auto') {
      var resolved = media.matches ? 'dark' : 'light';
      framesRoot.appendChild(buildFrame(resolved, 'Auto (' + resolved + ')'));
    } else {
      framesRoot.appendChild(buildFrame(mode, mode === 'dark' ? 'Dark' : 'Light'));
    }
    document.title = 'Profile README cards - ' + mode + ' preview';
  }

  function setMode(next) {
    if (validModes.indexOf(next) === -1) return;
    mode = next;
    var url = new URL(window.location.href);
    url.searchParams.set('mode', mode);
    window.history.replaceState(null, '', url.toString());
    render();
  }

  buttons.forEach(function (button) {
    button.addEventListener('click', function () {
      setMode(button.getAttribute('data-mode'));
    });
  });
  window.addEventListener('keydown', function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    var tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var key = event.key.toLowerCase();
    var map = { l: 'light', d: 'dark', b: 'both', a: 'auto' };
    if (map[key]) setMode(map[key]);
  });
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', function () {
      if (mode === 'auto') render();
    });
  } else if (typeof media.addListener === 'function') {
    media.addListener(function () {
      if (mode === 'auto') render();
    });
  }
  render();
})();
</script>
</body>
</html>
`;

fs.writeFileSync(OUT_PATH, html);
console.log(`Wrote ${path.relative(ROOT, OUT_PATH)} (${cardBlockCount} card blocks, ${svgCount} SVG files).`);

if (SERVE) {
  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.svg': 'image/svg+xml; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
  };
  const server = http.createServer((req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method not allowed');
        return;
      }
      const url = new URL(req.url, 'http://localhost');
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bad request');
        return;
      }
      if (pathname === '/') {
        res.writeHead(302, { Location: '/preview.html' });
        res.end();
        return;
      }
      if (pathname === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      const allowed =
        pathname === '/preview.html' || /^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(pathname);
      if (!allowed) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const filePath = path.join(ROOT, pathname);
      if (!filePath.startsWith(ROOT + path.sep) || !fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const stats = fs.statSync(filePath);
      const ext = path.extname(filePath);
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Length': stats.size,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(res);
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Preview server error: ${error.message}`);
    }
  });
  server.on('error', (error) => {
    console.error(`Preview server failed: ${error.message}`);
    process.exit(1);
  });
  server.listen(PORT, () => {
    console.log(`Preview server running at http://localhost:${PORT}/preview.html`);
    console.log(`Also available: http://localhost:${PORT}/preview.html?mode=light|dark|both|auto`);
  });
}
