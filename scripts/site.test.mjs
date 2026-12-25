// Run with node --test scripts/site.test.mjs. Only reads the built site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const content = JSON.parse(read('scripts/slides.json'));
const pages = [...Object.keys(content), 'digital-web', 'privacy'];
const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const file = id => id === 'home' ? 'index.html' : id + '.html';

test('Every section has a starting slide and an address for each language', () => {
  assert.equal(urls.length, pages.length * 3);
  for (const [section, slides] of Object.entries(content)) {
    assert.equal(slides[0].id, section);
    assert.ok(slides.every(slide => slide.title && slide.body));
  }
});

test('Images and fonts referenced by the stylesheet are available locally', () => {
  const stylesheet = new URL('css/style.css', root);
  for (const [, path] of read('css/style.css').matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    const asset = new URL(path, stylesheet);
    if (asset.protocol === 'file:') assert.ok(existsSync(asset), path);
  }
});

test('Only the home page loads seasonal greetings, initially hidden', () => {
  for (const route of pages) {
    const html = read(file(route));
    assert.equal(html.includes('class="greeting" hidden'), route === 'home');
    assert.equal(html.includes('src="js/greetings.js'), route === 'home');
  }
});

test('Old game bookmarks keep their language, theme and fragment on GitHub Pages', () => {
  const script = read('game/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  const url = new URL('https://example.org/project/game/?lang=sv&theme=light#intro');
  let destination;
  runInNewContext(script, {
    location: { search: url.search, hash: url.hash, replace: path => { destination = new URL(path, url); } },
  });
  assert.equal(destination.href, 'https://example.org/project/games/3d-fractal/?lang=sv&theme=light#intro');
});

test('The game applies the site theme before loading Three.js', () => {
  const script = read('games/3d-fractal/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const [search, saved, system, expected] of [
    ['?lang=sv&theme=light', 'dark', 'dark', 'light'],
    ['?theme=dark', 'light', 'light', 'dark'],
    ['?theme=invalid', 'light', 'dark', 'light'],
    ['', 'dark', 'light', 'dark'],
    ['', null, 'light', 'light'],
    ['', 'invalid', 'dark', 'dark'],
    ['?theme=invalid', undefined, 'dark', 'dark'],
  ]) {
    const dataset = {};
    runInNewContext(script, {
      document: { documentElement: { dataset } },
      location: { search },
      URLSearchParams,
      localStorage: { getItem(key) {
        if (saved === undefined) throw Error('Storage disabled');
        return key === '3df-theme' ? saved : null;
      } },
      matchMedia: query => ({ matches: query === '(prefers-color-scheme: ' + system + ')' }),
    });
    assert.equal(dataset.theme, expected);
  }
});

test('Both themes share the same responsive chessboard and full-size image', () => {
  const path = 'images/glass-chess';
  for (const size of ['-640', '']) assert.ok(existsSync(new URL(path + size + '.webp', root)));
  assert.ok(existsSync(new URL('css/chess-mask.svg', root)));
  for (const route of pages) {
    const html = read(file(route));
    assert.match(html, /class="theme-toggle"/);
    const board = route !== 'privacy';
    assert.equal(html.includes('aria-controls="chess-viewer"'), board);
    assert.equal(html.includes('<dialog id="chess-viewer"'), board);
    if (!board) continue;
    assert.ok(html.includes(`${path}-640.webp 640w, ${path}.webp 1254w`));
    assert.match(html, /<dialog id="chess-viewer"[^>]*>[\s\S]*?<img [^>]*src="images\/glass-chess\.webp"/);
    assert.doesNotMatch(html, /glass-chess-light/);
  }
});

for (const route of pages) {
  const html = read(file(route));
  test(route + ' has consistent metadata, unique IDs, and working local targets', () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, 'duplicate id');
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    const start = html.match(/data-start="([^"]+)"/)[1];
    assert.ok(ids.includes(start), 'missing first slide ' + start);
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)[1];
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(schema.url, canonical);
    for (const code of ['no', 'sv', 'en']) {
      const localized = canonical + (code === 'no' ? '' : '?lang=' + code);
      assert.ok(urls.includes(localized), localized);
      assert.ok(html.includes('hreflang="' + code + '" href="' + localized + '"'));
    }
    for (const [, link] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      if (/^(https:|mailto:)/.test(link)) continue;
      const url = new URL(link, new URL(file(route), root));
      const target = url.hash.slice(1);
      url.search = '';
      url.hash = '';
      assert.ok(existsSync(url), link);
      if (target) assert.ok(readFileSync(url, 'utf8').includes('id="' + target + '"'), link);
    }
  });
}
