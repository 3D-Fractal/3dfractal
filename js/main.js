(() => {
  'use strict';
  const root = document.documentElement;
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const routes = JSON.parse($('#routes').textContent);
  const start = root.dataset.start;
  const locales = { no: 'nb_NO', sv: 'sv_SE', en: 'en_GB' };
  const languages = Object.keys(locales);
  const tr = (no, sv, en) => ({ no, sv, en })[root.dataset.lang];
  const deviceTheme = matchMedia('(prefers-color-scheme: dark)');
  const themeKey = '3df-theme';
  let previewTheme = themeFromUrl();
  let preference = readTheme();

  function themeFromUrl() {
    const value = new URLSearchParams(location.search).get('theme');
    return value === 'light' || value === 'dark' ? value : null;
  }

  function readTheme() {
    try {
      const saved = localStorage.getItem(themeKey);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {}
    return null;
  }

  // This script runs in the head. Set the palette before the first paint.
  function applyTheme() {
    const theme = previewTheme || preference || (deviceTheme.matches ? 'dark' : 'light');
    const light = theme === 'light';
    root.dataset.theme = theme;
    $('meta[name="theme-color"]').content = light ? '#f5f6f7' : '#020e1f';
    const toggle = $('.theme-toggle');
    if (!toggle) return;
    toggle.title = light
      ? tr('Bytt til mørkt tema', 'Byt till mörkt tema', 'Switch to dark mode')
      : tr('Bytt til lyst tema', 'Byt till ljust tema', 'Switch to light mode');
    toggle.setAttribute('aria-label', toggle.title);
    const reset = $('.theme-reset');
    if (reset) reset.hidden = !!previewTheme || !preference;
  }

  function chooseTheme(value) {
    try {
      if (value) localStorage.setItem(themeKey, value);
      else localStorage.removeItem(themeKey);
    } catch {
      // With storage blocked, carry a manual choice in the preview URL.
      if (value) return false;
    }
    preference = value;
    applyTheme();
    return true;
  }

  function readLanguage() {
    const requested = new URLSearchParams(location.search).get('lang');
    if (languages.includes(requested)) return requested;
    let saved;
    try { saved = localStorage.getItem('3df-lang'); } catch {}
    if (languages.includes(saved)) return saved;
    const browser = navigator.language.split('-')[0].toLowerCase();
    return ['nb', 'nn', 'no'].includes(browser) ? 'no' : browser === 'sv' ? 'sv' : 'en';
  }

  function language(lang) {
    root.dataset.lang = lang;
    root.lang = lang === 'no' ? 'nb' : lang;
    const title = $('title').dataset[lang];
    const description = $('meta[name="description"]').dataset[lang];
    const url = $('link[hreflang="' + lang + '"]').href;
    document.title = title;
    $('link[rel="canonical"]').href = url;
    $('meta[property="og:url"]').content = url;
    $('meta[property="og:locale"]').content = locales[lang];
    const others = languages.filter(key => key !== lang);
    all('meta[property="og:locale:alternate"]').forEach((el, i) => el.content = locales[others[i]]);
    all('meta[property="og:title"],meta[name="twitter:title"]').forEach(el => el.content = title);
    all('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]')
      .forEach(el => el.content = description);
    all('meta[property="og:image:alt"],meta[name="twitter:image:alt"]').forEach(el => el.content = el.dataset[lang]);
    const schema = $('script[type="application/ld+json"]');
    const page = JSON.parse(schema.textContent);
    Object.assign(page, { name: title, description, url, inLanguage: lang });
    if (page.mainEntity?.['@type'] === 'Service') Object.assign(page.mainEntity, { name: title, description, url });
    schema.textContent = JSON.stringify(page);
  }

  // Support bookmarks from the single-page site without treating user input as a URL.
  function routeId(hash) {
    const id = hash.replace(/-detail$/, '');
    const current = { portfolio: 'products', challenges: 'services', service: 'web' }[id] || id;
    return Object.hasOwn(routes, current) ? current : null;
  }

  function localizedUrl(path) {
    const url = new URL(path, location.href);
    url.searchParams.set('lang', root.dataset.lang);
    if (previewTheme) url.searchParams.set('theme', previewTheme);
    return url;
  }

  function address(id) {
    const route = routes[id];
    const url = localizedUrl((route === 'home' ? 'index' : route) + '.html');
    if (route !== id && id !== 'web') url.hash = id;
    return url;
  }

  function redirectLegacy() {
    const id = routeId(location.hash.slice(1));
    if (!id || routes[id] === routes[start]) return false;
    // Both entry points share the services presentation.
    if (['services', 'digital-web'].includes(routes[start]) &&
        ['services', 'digital-web'].includes(routes[id])) return false;
    const url = address(id);
    url.search = location.search;
    location.replace(url);
    return true;
  }

  language(readLanguage());
  if (redirectLegacy()) return;
  applyTheme();

  document.addEventListener('DOMContentLoaded', () => {
    const slides = all('.slide');
    const area = $('.slides');
    const sheet = $('.sheet');
    const pager = $('.pager');
    const chooser = $('#chooser');
    const viewer = $('#chess-viewer');
    const select = $('#lang');
    const banner = $('#cookieBanner');
    let index = -1;
    let lastWidth;
    const title = slide => slide.querySelector('h1,h2');
    const name = slide => title(slide).querySelector('.lang-' + root.dataset.lang).textContent;
    const current = () => slides[index] || $('#privacy');
    const step = delta => { if (slides[index + delta]) go(slides[index + delta].id); };

    function syncLinks() {
      const from = routeId(new URLSearchParams(location.search).get('from') || '');
      const back = $('[data-return]');
      if (back) back.href = address(from && from !== 'privacy' ? from : 'contact');
      for (const game of all('.game-link')) game.href = localizedUrl(game.pathname);
      for (const anchor of all('a[data-go]')) {
        const id = anchor.dataset.go;
        const url = address(id);
        if (id === 'privacy') {
          if (start === 'privacy') url.searchParams.set('from', from || 'contact');
          else url.searchParams.set('from', current().id);
        }
        anchor.href = url.href;
      }
    }

    function controls() {
      applyTheme();
      select.value = root.dataset.lang;
      $('.lang-code').textContent = select.value.toUpperCase();
      select.setAttribute('aria-label', tr('Språk', 'Språk', 'Language'));
      if (!pager) return;
      const section = $('.section-label .lang-' + select.value).textContent;
      pager.setAttribute('aria-label', tr('Bla i ', 'Bläddra inom ', 'Browse ') + section);
      const dots = slides.map((page, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'dot';
        dot.title = name(page);
        dot.setAttribute('aria-controls', page.id);
        dot.setAttribute('aria-label', (i + 1) + ' / ' + slides.length + ' · ' + dot.title);
        dot.addEventListener('click', () => go(page.id));
        return dot;
      });
      $('.dots').replaceChildren(...dots);
    }

    // Measure the tallest slide at the current width. The browser can still grow
    // the page for larger text, without introducing a second vertical scroller.
    function measure() {
      if (!pager) return;
      lastWidth = area.clientWidth;
      area.style.removeProperty('--content-height');
      area.classList.add('sizing');
      slides.forEach(el => el.classList.add('measure'));
      const height = area.scrollHeight;
      slides.forEach(el => el.classList.remove('measure'));
      area.classList.remove('sizing');
      area.style.setProperty('--content-height', height + 'px');
    }

    function show(refresh = false) {
      const previous = index;
      const requested = routeId(location.hash.slice(1)) || start;
      index = slides.findIndex(el => el.id === requested);
      if (index < 0 && slides.length) index = 0;
      if (previous === index && !refresh) return;
      const page = current();
      slides.forEach(el => el.hidden = el !== page);
      if (refresh) controls();
      syncLinks();
      if (!pager) return;

      $('.prev').disabled = index === 0;
      $('.next').disabled = index === slides.length - 1;
      for (const selector of ['.dots button', '.topic-list a']) {
        all(selector).forEach((el, i) => {
          if (i === index) el.setAttribute('aria-current', 'step');
          else el.removeAttribute('aria-current');
        });
      }
      const position = String(index + 1).padStart(2, '0');
      $('.count').innerHTML = '<b>' + position + '</b> / ' + String(slides.length).padStart(2, '0');
      if (refresh) measure();
      if (previous < 0 || previous === index) return;

      const active = document.activeElement;
      if (!active || active === document.body || active.closest('[hidden]') || active.disabled) {
        title(page).focus({ preventScroll: true });
      } else {
        $('#announce').textContent = name(page) + ' · ' + (index + 1) + ' / ' + slides.length;
      }
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && page.animate) {
        const dx = Math.sign(index - previous) * 18;
        page.getAnimations().forEach(animation => animation.cancel());
        page.animate([{ opacity: 0, transform: 'translateX(' + dx + 'px)' }, { opacity: 1, transform: 'none' }],
          { duration: 360, easing: 'cubic-bezier(.18,.68,.23,1)' });
      }
      if (sheet.getBoundingClientRect().top < 0) sheet.scrollIntoView({ block: 'start' });
    }

    function go(id) {
      if (chooser?.open) chooser.close();
      if (id === current().id) return;
      const url = new URL(location.href);
      url.hash = id === start ? '' : id;
      history.pushState(null, '', url);
      show();
    }

    function restore() {
      const previousTheme = previewTheme;
      previewTheme = themeFromUrl();
      if (redirectLegacy()) return;
      chooser?.close();
      viewer?.close();
      const code = readLanguage();
      const changed = code !== root.dataset.lang;
      if (changed) language(code);
      show(changed || previousTheme !== previewTheme);
    }

    select.addEventListener('change', () => {
      const code = select.value;
      const url = new URL(location.href);
      url.searchParams.set('lang', code);
      history.replaceState(history.state, '', url);
      try { localStorage.setItem('3df-lang', code); } catch {}
      language(code);
      if ($('output')) $('output').textContent = '';
      show(true);
    });
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);
    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        preference = readTheme();
        applyTheme();
        restore();
        measure();
      }
    });

    deviceTheme.addEventListener('change', () => { if (!preference) applyTheme(); });
    window.addEventListener('storage', event => {
      if (event.key !== themeKey && event.key !== null) return;
      preference = readTheme();
      applyTheme();
    });
    const toggle = $('.theme-toggle');
    toggle.addEventListener('click', () => {
      const next = root.dataset.theme === 'light' ? 'dark' : 'light';
      if (!previewTheme && chooseTheme(next)) return;
      // Each preview tab follows its own URL, independent of saved preferences.
      const url = new URL(location.href);
      url.searchParams.set('theme', next);
      history.replaceState(history.state, '', url);
      previewTheme = next;
      applyTheme();
      syncLinks();
    });
    $('.theme-reset')?.addEventListener('click', () => {
      chooseTheme(null);
      toggle.focus();
    });

    if (viewer) {
      // Native dialog focus restoration avoids forcing a focus ring after a tap.
      $('.zoom-chess').addEventListener('click', () => viewer.showModal());
      viewer.addEventListener('click', () => viewer.close());
    }

    $('.skip').addEventListener('click', event => {
      event.preventDefault();
      title(current()).focus();
    });
    document.addEventListener('click', event => {
      const link = event.target.closest('a[data-go]');
      if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const id = link.dataset.go;
      // Native links between sections, history entries within a presentation.
      if (slides.some(el => el.id === id) && !(start === 'web' && link.closest('.dock'))) {
        event.preventDefault();
        go(id);
      }
    });
    all('[data-settings]').forEach(button => {
      button.addEventListener('click', () => window.dfConsent.openPreferences());
    });
    $('.copy')?.addEventListener('click', copyAddress);

    function bannerHeight() {
      root.style.setProperty('--cookie-banner-height', banner.offsetHeight + 'px');
    }
    bannerHeight();
    if ('ResizeObserver' in window) new ResizeObserver(bannerHeight).observe(banner);

    root.classList.add('ready');
    show(true);
    if (!pager) return;
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => { if (area.clientWidth !== lastWidth) measure(); }).observe(sheet);
    }
    document.fonts.ready.then(measure);
    window.addEventListener('resize', measure);
    $('.prev').addEventListener('click', () => step(-1));
    $('.next').addEventListener('click', () => step(1));
    $('.index-button').addEventListener('click', () => {
      chooser.showModal();
      chooser.querySelector('[aria-current]').focus();
    });
    $('[data-close]').addEventListener('click', () => chooser.close());
    chooser.addEventListener('click', event => {
      if (event.target !== chooser) return;
      const r = chooser.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) chooser.close();
    });
    window.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || chooser.open || viewer?.open ||
          event.target.closest('select,input,textarea,#cookieBanner')) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        step(event.key === 'ArrowRight' ? 1 : -1);
      }
      if (event.key === 'Escape' && index > 0) go(slides[0].id);
    });
    gestures(sheet, step);
  });

  async function copyAddress() {
    const address = $('.email');
    const status = $('output');
    try {
      await navigator.clipboard.writeText(address.textContent);
      status.textContent = tr('E-postadressen er kopiert', 'E-postadressen är kopierad', 'Email address copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(address);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      status.textContent = tr('Adressen er merket. Velg Kopier.', 'Adressen är markerad. Välj Kopiera.', 'Address selected. Choose Copy.');
    }
  }

  function gestures(sheet, step) {
    let touch;
    let suppressClick = false;
    sheet.addEventListener('touchstart', event => {
      touch = event.touches.length === 1 ? event.touches[0] : null;
      suppressClick = false;
    }, { passive: true });
    sheet.addEventListener('touchcancel', () => { touch = null; });
    sheet.addEventListener('touchend', event => {
      if (!touch || event.touches.length) return;
      const dx = touch.clientX - event.changedTouches[0].clientX;
      const dy = touch.clientY - event.changedTouches[0].clientY;
      touch = null;
      if (Math.abs(dx) > Math.max(40, 1.45 * Math.abs(dy))) {
        suppressClick = true;
        step(Math.sign(dx));
      }
    }, { passive: true });
    sheet.addEventListener('click', event => {
      if (suppressClick && event.detail) {
        event.preventDefault();
        event.stopPropagation();
        suppressClick = false;
      }
    }, true);

    // Treat a trackpad swipe and its momentum events as a single step.
    let distance = 0;
    let latest = 0;
    let locked = false;
    sheet.addEventListener('wheel', event => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.3) return;
      event.preventDefault();
      if (event.timeStamp - latest > 195) {
        distance = 0;
        locked = false;
      }
      latest = event.timeStamp;
      if (locked) return;
      distance += event.deltaX * (event.deltaMode === 1 ? 16 : 1);
      if (Math.abs(distance) > 52) {
        step(Math.sign(distance));
        locked = true;
      }
    }, { passive: false });
  }
})();
