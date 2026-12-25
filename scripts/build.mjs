// Build the committed static pages with Node. No runtime template engine or bundler.
import { readFileSync, writeFileSync } from 'node:fs';
import { icons, consent, policy } from './fragments.mjs';
import { head, sitemap } from './seo.mjs';

const root = new URL('../', import.meta.url);
const decks = JSON.parse(readFileSync(new URL('scripts/slides.json', root), 'utf8'));
const sections = {
  home: 'Hjem|Start|Home',
  products: 'Produkter|Produkter|Products',
  services: 'Tjenester|Tjänster|Services',
  investments: 'Investeringer|Investeringar|Investments',
  about: 'Om oss|Om oss|About us',
  contact: 'Kontakt|Kontakt|Contact'
};
const lang = ['no', 'sv', 'en'];
const targets = { privacy: 'privacy' };
for (const [section, slides] of Object.entries(decks)) {
  if (!sections[section] || slides[0].id !== section) throw Error('Missing section ' + section);
  for (const {id} of slides) {
    if (id in targets || !/^[a-z-]+$/.test(id)) throw Error('Invalid slide id ' + id);
    targets[id] = id === 'web' ? 'digital-web' : section;
  }
}

function escape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}

function translate(value, code) {
  const local = typeof value === 'string'
    ? (value.includes('|') ? value.split('|')[lang.indexOf(code)] : value)
    : value[code];
  if (!local) throw Error('Missing ' + code + ' translation in ' + JSON.stringify(value));
  const [lead, accent] = escape(local).split('~');
  return lead + (accent ? '<em>' + accent + '</em>' : '');
}

function text(value) {
  return lang.map(code => `<span class="lang-${code}">${translate(value, code)}</span>`).join('');
}

const svg = path => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const arrow = svg('M4 12h16m-7-7 7 7-7 7');
const back = svg('M20 12H4l7-7m-7 7 7 7');
const external = svg('M5 19 19 5M5 5h14v14');
const sun = svg('M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5');
const moon = svg('M21 14A9.2 9.2 0 0 1 10 3a9.1 9.1 0 1 0 11 11Z');
const expand = svg('M14 4h6v6m0-6-6.5 6.5M10 20H4v-6m0 6 6.5-6.5');
const close = svg('M6 6l12 12M6 18 18 6');
const calendar = svg('M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2ZM7 3v4M17 3v4M3 10h18m-13 5 3 3 5-5');
const address = 'info@3dfractal.no';

function file(route) {
  return (route === 'home' ? 'index' : route) + '.html';
}

function link(id, inner, style = '', active = false) {
  if (!Object.hasOwn(targets, id)) throw Error('Unknown link ' + id);
  const href = file(targets[id]) + '#' + id;
  return `<a href="${href}" data-go="${id}"${style ? ' class="' + style + '"' : ''}${active ? ' aria-current="page"' : ''}>${inner}</a>`;
}

// Overlay only the letter outlines, aligned to the original glass wordmark.
const brand = `<img src="icons/wordmark.svg?v=5" width="360" height="80" alt="3D Fractal">
      <svg viewBox="0 0 360 80" aria-hidden="true">
        <use href="icons/wordmark.svg?v=5#letters"/>
      </svg>`;
const talk = `<span>${text('Snakk med oss|Prata med oss|Talk to us')}</span><span>${text(sections.contact)}</span>`;
const greeting = `
    <div class="greeting" hidden data-nosnippet aria-live="polite" aria-atomic="true">
      <div><strong></strong><span></span></div>
    </div>`;
const header = home => `<a class="skip" href="#main">${text('Gå til innholdet|Till innehållet|Skip to content')}</a>
  <header>
    ${link('home', brand, 'brand')}${home ? greeting : ''}
    ${link('contact', talk, 'talk')}
    <button type="button" class="theme-toggle">${sun}${moon}</button>
    <label class="language">
      <span class="sr">${text('Språk|Språk|Language')}</span>
      <select id="lang">
        <option value="no" lang="nb">Norsk bokmål</option>
        <option value="sv" lang="sv">Svenska</option>
        <option value="en" lang="en">English</option>
      </select>
      <span aria-hidden="true" class="lang-code">NO</span>${svg('m6 9 6 6 6-6')}
    </label>
  </header>`;

const chessSizes = '(orientation: portrait) min(88vw,38vh), min(43vw,740px)';
const chess = `<div class="signature">
      <img class="chess" src="images/glass-chess-640.webp"
        srcset="images/glass-chess-640.webp 640w, images/glass-chess.webp 1254w" sizes="${chessSizes}"
        width="1254" height="1254" alt="" fetchpriority="high">
      <button type="button" class="zoom-chess" aria-haspopup="dialog" aria-controls="chess-viewer">
        <span class="sr">${text('Forstørr sjakkbrettet|Förstora schackbrädet|Enlarge the chessboard')}</span>${expand}
      </button>
    </div>`;

const viewer = `<dialog id="chess-viewer" aria-labelledby="chess-title">
    <h2 class="sr" id="chess-title">${text('Sjakkbrett i glass på tre nivåer|Schackbräde i glas i tre nivåer|Three-level glass chessboard')}</h2>
    <img width="1254" height="1254" alt="" loading="lazy" src="images/glass-chess.webp">
    <button type="button" autofocus>${close}<span class="sr">${text('Lukk|Stäng|Close')}</span></button>
  </dialog>`;

const mail = {
  no: ['Kort samtale med 3D Fractal', 'Hei!', 'Jeg vil gjerne ta en kort prat om …', 'Passer det for dere …?'],
  sv: ['Kort samtal med 3D Fractal', 'Hej!', 'Jag vill gärna prata kort om …', 'Skulle det passa er …?'],
  en: ['A short call with 3D Fractal', 'Hi!', 'I’d like to discuss …', 'Would you be available …?']
};

function meeting(label) {
  return lang.map(code => {
    const [subject, ...lines] = mail[code];
    const url = 'mailto:' + address + '?subject=' + encodeURIComponent(subject) + '&amp;body=' + encodeURIComponent(lines.join('\r\n\r\n'));
    return `<a class="button primary lang-${code}" href="${url}">${calendar}${translate(label, code)}</a>`;
  }).join('\n          ');
}

function contact(label) {
  return `<div class="contact-info">
          ${meeting(label)}
          <div class="email-line">
            <a class="email" href="mailto:${address}">${address}</a>
            <button class="copy" type="button">${svg('M9 9h12v12H9zM15 6V3H3v12h3')}<span class="sr">${text('Kopier e-postadresse|Kopiera e-postadress|Copy email address')}</span></button>
          </div>
          <output role="status"></output>
          <div class="legal">
            ${link('privacy', text('Personvern|Integritetspolicy|Privacy policy'))}
            <button type="button" data-settings>${text('Cookieinnstillinger|Cookieinställningar|Cookie settings')}</button>
            <button type="button" class="theme-reset" hidden>${text('Følg enhetens fargetema|Följ enhetens färgtema|Use device theme')}</button>
          </div>
        </div>`;
}

function action({ layout, action, destination }) {
  if (layout === 'contact' || !action) return '';
  if (layout === 'hero') return `<div class="primary-actions">
            ${link(destination, text(action), 'button')}
            ${link('products', text('Våre produkter|Våra produkter|Our products'), 'button')}
          </div>`;
  if (destination === 'meeting') return meeting(action);
  const label = '<span>' + text(action) + '</span>';
  if (/^games\/(?:[a-z0-9_-]+\/)?$/i.test(destination))
    return `<a class="text-link game-link" href="${escape(destination)}">${label}${arrow}</a>`;
  if (/^(https:|mailto:)/.test(destination)) {
    const outside = destination.startsWith('https:');
    return `<a class="text-link" href="${escape(destination)}"${outside ? ' target="_blank" rel="noopener"' : ''}>${label}${outside ? external : arrow}</a>`;
  }
  return link(destination, label + arrow, layout === 'invitation' ? 'button primary' : 'text-link');
}

const choices = {
  advisory: 'Bedriftscoaching|Företagscoachning|Business coaching',
  strategy: 'Prioritere riktig|Prioritera rätt|Set priorities',
  change: 'Lede endring|Leda förändring|Lead change',
  development: 'Utvikle et produkt|Utveckla en produkt|Develop a product',
  ai: 'KI-rådgivning|AI-rådgivning|AI advisory',
  web: 'Nettsteder og digitale verktøy|Webb och digitala verktyg|Websites and digital tools'
};
const photos = ['one-sliders', 'ice-vault', 'listening-room', 'family-week', 'prototype-session'];

function photo(key, thumb = false) {
  if (key === 'ice-vault') {
    // The shortcut uses a single knight. Only the detail slide shows the game library.
    const size = thumb ? 480 : 800;
    const fit = thumb ? '' : ' style="width:auto;aspect-ratio:auto;margin-inline:auto;object-fit:contain"';
    const capture = (theme, suffix) => `<img class="photo ${theme}" src="images/games-overview${suffix}-${size}.webp"${fit} loading="${thumb ? 'eager' : 'lazy'}" decoding="async" alt="">`;
    return capture('dark', '') + capture('light', '-light');
  }
  return photoTag(key, thumb);
}

function photoTag(key, thumb, classes = 'photo') {
  const [small, large] = key === 'one-sliders' ? [640, 1200] : [480, 800];
  const src = size => 'images/' + key + '-' + size + '.webp';
  const sources = thumb ? '' : ` srcset="${src(small)} ${small}w, ${src(large)} ${large}w" sizes="(max-width:529px) 80vw, min(28vw,430px)"`;
  // Keep both themes ready in the product list, loading large previews on demand.
  const loading = thumb ? 'eager' : 'lazy';
  return `<img class="${classes}" src="${src(small)}"${sources} loading="${loading}" decoding="async" alt="">`;
}

function productShortcut({ id, layout, title }) {
  const label = photo(layout, true) + '<span>' + text(title) + '</span>' + arrow;
  return link(id, label);
}

function visual({ layout, action, aside, destination }) {
  if (layout === 'ice-vault') {
    return `<a class="visual game-link" href="${escape(destination)}"><span class="sr">${text(action)}</span>${photo(layout)}</a>`;
  }
  if (photos.includes(layout)) return `<div class="visual ${layout}">${photo(layout)}</div>`;
  if (layout === 'contact') return contact(action);
  if (layout === 'case') return `<div class="detail">${text(aside)}</div>`;
  if (layout === 'process') {
    const steps = ['Forstå|Förstå|Understand', 'Prioritere|Prioritera|Prioritise', 'Gjennomføre|Genomföra|Deliver', 'Følge opp|Följa upp|Review'];
    return '<ol class="process">' + steps.map(step => '<li>' + text(step) + '</li>').join('') + '</ol>';
  }
  if (layout === 'choices' || layout === 'products') {
    const links = layout === 'choices'
      ? Object.entries(choices).map(([id, label]) => link(id, '<span>' + text(label) + '</span>' + arrow))
      : decks.products.filter(s => photos.includes(s.layout)).map(productShortcut);
    return `<div class="shortcuts ${layout}">\n          ${links.join('\n          ')}\n        </div>`;
  }
  return '';
}

function slide(section, item) {
  const { id, title, body, layout, label } = item;
  const detail = visual(item);
  const tag = decks[section].length === 1 ? 'h1' : 'h2';
  const classes = ['slide', photos.includes(layout) ? 'editorial' : layout, detail && 'split'].filter(Boolean).join(' ');
  return `      <article class="${classes}" id="${id}" data-section="${section}" aria-labelledby="title-${id}">
        <div class="copy-block">
          ${label ? '<div class="meta">' + text(label) + '</div>\n          ' : ''}<${tag} id="title-${id}" tabindex="-1">${text(title)}</${tag}>
          <p>${text(body)}</p>
          ${action(item)}
        </div>
        ${detail}
      </article>`;
}

function pageBody(section) {
  if (section === 'privacy') return `<section class="sheet reading">
      <article id="privacy" class="policy" aria-labelledby="privacy-title">
        <a class="text-link" href="contact.html" data-return>${back}${text('Tilbake|Tillbaka|Back')}</a>
        ${policy}
      </article>
    </section>`;

  const slides = decks[section];
  const multiple = slides.length > 1;
  const label = text(sections[section]);
  const heading = `<div class="sheet-head">
      <h1 class="section-label">${icons[section]}${label}</h1>
      <button class="index-button" type="button" aria-haspopup="dialog" aria-controls="chooser">
        ${svg('M8 6h12M8 12h12M8 18h12M3 6h.6M3 12h.6M3 18h.6')}${text('Innhold|Innehåll|Contents')}
      </button>
    </div>`;
  const pager = `<div class="pager${slides.length > 6 ? ' long' : ''}" role="group">
      <div class="count" aria-hidden="true"></div>
      <div class="dots"></div>
      <div class="arrows">
        <button type="button" class="prev">${back}<span class="sr">${text('Forrige bilde|Föregående bild|Previous slide')}</span></button>
        <button type="button" class="next">${arrow}<span class="sr">${text('Neste bilde|Nästa bild|Next slide')}</span></button>
      </div>
    </div>`;
  return `<section class="sheet${section === 'home' ? ' landing' : ''}">
    ${multiple ? heading : ''}
    <div class="slides">
${slides.map(item => slide(section, item)).join('\n')}
    </div>
    ${multiple ? pager : ''}
    </section>
    ${chess}`;
}

function chooser(section) {
  if (!decks[section] || decks[section].length === 1) return '';
  const links = decks[section].map((item, i) =>
    link(item.id, '<small aria-hidden="true">' + String(i+1).padStart(2, '0') + '</small><span>' + text(item.title) + '</span>'));
  return `<div class="sr" id="announce" aria-live="polite" aria-atomic="true"></div>
  <dialog id="chooser" aria-labelledby="chooser-title">
    <div class="dialog-top">
      <h2 id="chooser-title">${text(sections[section])}</h2>
      <button type="button" data-close>${close}<span class="sr">${text('Lukk|Stäng|Close')}</span></button>
    </div>
    <div class="topic-list">
      ${links.join('\n      ')}
    </div>
  </dialog>`;
}

function page(route) {
  const section = route === 'digital-web' ? 'services' : route;
  const start = route === 'digital-web' ? 'web' : route;
  const nav = Object.entries(sections).map(([id, label]) =>
    link(id, icons[id] + text(label), '', section === id));
  return `<!DOCTYPE html>
<!-- Generated by scripts/build.mjs. Edit the source in scripts/ and regenerate. -->
<html lang="nb" data-lang="no" data-start="${start}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${head(route)}
  <link rel="preload" as="font" type="font/woff2" href="fonts/montserrat-latin-${section === 'home' ? 400 : 300}-normal.woff2" crossorigin>
  <link rel="stylesheet" href="css/palette.css">
  <link rel="stylesheet" href="css/style.css?v=46">
  <link rel="stylesheet" href="css/cookie-consent.css?v=12">
  <script id="routes" type="application/json">${JSON.stringify(targets)}</script>
  <script src="js/main.js?v=23"></script>
  ${section === 'home' ? '<script type="module" src="js/greetings.js?v=1"></script>' : ''}
</head>
<body>
  ${header(section === 'home')}
  <main id="main" tabindex="-1">
    ${pageBody(section)}
  </main>
  <nav class="dock" aria-label="3D Fractal">
    ${nav.join('\n    ')}
  </nav>
  ${chooser(section)}
  ${section === 'privacy' ? '' : viewer}
  ${consent}
  <script src="js/cookie-consent.js?v=6"></script>
</body>
</html>`.replace(/^ +$/gm, '').replace(/\n\n+/g, '\n') + '\n';
}

function write(name, content) {
  const url = new URL(name, root);
  if (process.argv.includes('--check')) {
    if (readFileSync(url, 'utf8').replaceAll('\r\n', '\n') !== content) {
      throw Error(name + ' is out of date. Run node scripts/build.mjs');
    }
  } else {
    writeFileSync(url, content);
  }
}

for (const route of [...Object.keys(sections), 'digital-web', 'privacy']) {
  write(file(route), page(route));
}
write('sitemap.xml', sitemap());
