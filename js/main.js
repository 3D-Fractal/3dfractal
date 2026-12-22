(() => {
  const root = document.documentElement;
  const languages = ['no', 'sv', 'en'];
  const locales = {no: 'nb_NO', sv: 'sv_SE', en: 'en_GB'};
  const browser = navigator.language.split('-')[0].toLowerCase();
  const fallback = ['nb', 'nn', 'no'].includes(browser) ? 'no' : browser === 'sv' ? 'sv' : 'en';

  function readLanguage() {
    const requested = new URLSearchParams(location.search).get('lang');
    if (languages.includes(requested)) return requested;
    let saved;
    try { saved = localStorage.getItem('3df-lang'); } catch {}
    return languages.includes(saved) ? saved : fallback;
  }

  // Run before the first paint so only the requested language is visible.
  function setLanguage(lang) {
    root.dataset.lang = root.lang = lang;
    const title = document.querySelector('title').dataset[lang];
    const description = document.querySelector('meta[name="description"]').dataset[lang];
    const canonical = document.querySelector('link[hreflang="' + lang + '"]').href;
    document.title = title;
    document.querySelector('link[rel="canonical"]').href = canonical;
    document.querySelector('meta[property="og:url"]').content = canonical;
    document.querySelector('meta[property="og:locale"]').content = locales[lang];
    const otherLanguages = languages.filter(code => code !== lang);
    document.querySelectorAll('meta[property="og:locale:alternate"]').forEach((el, i) => {
      el.content = locales[otherLanguages[i]];
    });
    const imageAlt = document.querySelector('meta[property="og:image:alt"]');
    imageAlt.content = imageAlt.dataset[lang];
    document.querySelector('meta[name="twitter:image:alt"]').content = imageAlt.content;
    document.querySelectorAll('meta[property="og:title"], meta[name="twitter:title"]').forEach(el => el.content = title);
    document.querySelectorAll('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]')
      .forEach(el => el.content = description);
  }

  setLanguage(readLanguage());

  // Use the visible headings for translated entity names. Keep IDs stable across languages.
  function syncStructuredData(lang) {
    const node = document.querySelector('script[type="application/ld+json"]');
    if (!node) return;
    const page = JSON.parse(node.textContent);
    page.name = document.title;
    page.description = document.querySelector('meta[name="description"]').content;
    page.url = document.querySelector('link[rel="canonical"]').href;
    page.inLanguage = lang;
    for (const entity of [...(page.mentions || []), page.mainEntity]) {
      if (!entity?.['@id']) continue;
      const id = entity['@id'].split('#')[1];
      const panel = id === 'service' ? 'web' : id;
      const label = document.getElementById(panel + '-title')?.querySelector('.lang-' + lang);
      if (label) entity.name = label.textContent;
      if (id === 'service') {
        entity.url = new URL('digital-web.html', page.url).href + new URL(page.url).search;
        if (entity === page.mainEntity) entity.description = page.description;
      }
      if (id === 'advisory') {
        entity.serviceType = {no: 'Virksomhetsarkitektur', sv: 'Verksamhetsarkitektur', en: 'Enterprise architecture'}[lang];
      }
    }
    node.textContent = JSON.stringify(page);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const language = document.querySelector('.language');
    const display = document.querySelector('.display');
    const panels = [...display.querySelectorAll('.panel')];
    const links = [...document.querySelectorAll('.dock a')];
    const ids = links.map(link => link.hash.slice(1));
    const single = panels.length === 1;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const wings = [];
    let current;
    let position;
    let drag;

    // Detail pages use the same icon as their parent in the navigation.
    for (const panel of panels) {
      if (panel.id === 'home') continue;
      const section = panel.dataset.parent || panel.id;
      const icon = links[ids.indexOf(section)]?.querySelector('.icon');
      const heading = document.getElementById(panel.getAttribute('aria-labelledby'));
      if (icon && heading) heading.prepend(icon.cloneNode(true));
    }

    function syncWings() {
      for (const [i, wing] of wings.entries()) {
        const source = links[(position + (i ? 1 : -1) + links.length) % links.length];
        wing.href = source.hash;
        wing.title = source.querySelector('.lang-' + root.lang).textContent;
        wing.setAttribute('aria-label', wing.title);
      }
    }

    function syncLinks() {
      const lang = root.lang;
      language.querySelectorAll('button').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
      });
      // Keep an explicit language when following internal links, even without storage.
      document.querySelectorAll('a[href*=".html"]').forEach(link => {
        const url = new URL(link.href);
        if (url.origin !== location.origin) return;
        url.searchParams.set('lang', lang);
        link.href = url;
      });
      syncWings();
      syncStructuredData(lang);
    }
    function restoreLanguage() {
      const lang = readLanguage();
      if (lang === root.lang) return;
      setLanguage(lang);
      syncLinks();
    }

    syncLinks();
    language.querySelectorAll('button').forEach(button => {
      button.addEventListener('click', () => {
        const lang = button.dataset.lang;
        setLanguage(lang);
        syncLinks();
        language.open = false;
        language.querySelector('summary').focus({ preventScroll: true });
        try { localStorage.setItem('3df-lang', lang); } catch {}
        const url = new URL(location.href);
        url.searchParams.set('lang', lang);
        history.replaceState(history.state, '', url);
      });
    });

    // Keep the navigation above the banner as it wraps, expands or closes.
    const banner = document.getElementById('cookieBanner');
    if (banner && 'ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        root.style.setProperty('--cookie-banner-height', banner.offsetHeight + 'px');
      });
      observer.observe(banner, { box: 'border-box' });
    }

    document.addEventListener('click', event => {
      if (!language.contains(event.target)) language.open = false;
    });
    document.addEventListener('focusin', event => {
      if (!language.contains(event.target)) language.open = false;
    });

    function routeId(hash) {
      const id = hash.replace(/-detail$/, '');
      return id === 'portfolio' ? 'products' : id;
    }

    // The privacy page may have been opened from any main or detail panel.
    if (single) {
      const panel = panels[0];
      const from = routeId(new URLSearchParams(location.search).get('from') || '');
      const back = panel.querySelector('.back');
      const details = ['guides', 'audio', 'family', 'web', 'advisory', 'challenges', 'partners', 'program'];
      if (panel.id === 'privacy' && back && (ids.includes(from) || details.includes(from))) {
        back.hash = from;
      }
    } else {
      for (const side of ['previous', 'next']) {
        const wing = document.createElement('a');
        wing.className = 'wing ' + side;
        display.parentElement.append(wing);
        wings.push(wing);
      }
    }

    function show(focus = false) {
      const id = routeId(location.hash.slice(1));
      const panel = panels.find(el => el.id === id) || panels[0];
      const section = panel.dataset.parent || panel.id;
      const back = panel.querySelector('.back');
      if (!single && back && panel.dataset.parent) {
        // Follow the visitor's route through related panels. Direct links start
        // without a history entry, so their back link leads to the overview.
        const origin = panels.find(el => el.id === history.state?.from && el !== panel);
        back.href = '#' + (origin?.id || section);
      }
      if (current === panel) {
        if (focus) panel.querySelector('.scroll').focus({preventScroll: true});
        return;
      }
      const last = position;
      position = ids.indexOf(section);
      const previous = current;
      current = panel;
      for (const el of panels) el.hidden = el !== current;
      for (const link of links) {
        if (link.hash === '#' + section) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      syncWings();
      const scroller = panel.querySelector('.scroll');
      scroller.scrollTop = 0;
      if (focus) scroller.focus({preventScroll: true});
      if (panel.id !== 'privacy') {
        for (const anchor of document.querySelectorAll('a[href*="privacy.html"]')) {
          const url = new URL(anchor.href);
          url.searchParams.set('from', panel.id);
          anchor.href = url;
        }
      }
      if (previous && !reduced.matches) {
        const delta = (position - last + ids.length) % ids.length;
        const dir = delta === 0 ? (ids.includes(panel.id) ? -1 : 1) : delta <= ids.length / 2 ? 1 : -1;
        display.getAnimations().forEach(animation => animation.cancel());
        display.animate([
          {transform: 'perspective(1150px) translateX(' + dir*6 + '%) rotateY(' + dir*12 + 'deg) scale(.96)'},
          {transform: 'none'}
        ], {duration: 480, easing: 'cubic-bezier(.17,.78,.2,1)'});
        panel.animate([{opacity: .22}, {opacity: 1}], {duration: 280});
      }
    }

    function go(hash, focus = true) {
      if (location.hash !== hash) {
        const url = new URL(location.href);
        url.searchParams.delete('view');
        url.hash = hash;
        history.pushState({from: current.id}, '', url);
      }
      show(focus);
    }

    function step(delta) {
      const link = links[(position + delta + links.length) % links.length];
      go(link.hash);
    }

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && language.open) {
        language.open = false;
        language.querySelector('summary').focus();
        return;
      }
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || event.target.closest('.language, #cookieBanner, input, textarea, select, .table-wrap')) return;
      if (event.key === 'Escape') {
        if (current.querySelector('.back')) current.querySelector('.back').click();
        else document.querySelector('.brand').click();
      }
      if (!single && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        step(event.key === 'ArrowRight' ? 1 : -1);
      }
    });

    // Back and Forward can restore a different language as well as a different panel.
    window.addEventListener('popstate', () => {
      restoreLanguage();
      if (!single) show(true);
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) restoreLanguage();
    });

    if (!single) {
      // WebKit may report different modifier keys on a tap's synthetic click.
      // Honour the original touch and keep modified mouse and keyboard clicks native.
      const panelLink = 'a[href^="#"], a[data-panel]';
      const modified = event => event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
      let tappedLink;
      document.addEventListener('pointerdown', event => {
        tappedLink = event.pointerType === 'touch' && !modified(event)
          ? event.target.closest(panelLink) : null;
      });
      document.addEventListener('pointercancel', () => { tappedLink = null; });
      document.addEventListener('click', event => {
        const link = event.target.closest(panelLink);
        const tap = event.detail > 0 && link === tappedLink;
        tappedLink = null;
        if (!link || (!tap && modified(event))) return;
        event.preventDefault();
        if (link.hash === '#main') current.querySelector('.scroll').focus();
        else if (link.matches('.back') && history.state?.from === link.hash.slice(1)) history.back();
        else go(link.dataset.panel ? '#' + link.dataset.panel : link.hash, event.detail === 0 || current.contains(link));
      });
      window.addEventListener('hashchange', () => show(true));
      enableSwipe();
    }

    // Keep expanded text visible on the standalone web page as well.
    display.addEventListener('toggle', event => {
      const item = event.target;
      if (!item.open || !item.matches('.folds details')) return;
      const scroller = item.closest('.scroll');
      const cutoff = item.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom + 22;
      if (cutoff > 0) scroller.scrollBy({
        top: Math.min(cutoff, item.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 16),
        behavior: reduced.matches ? 'instant' : 'smooth'
      });
    }, true);
    show();
    root.classList.add('interactive');

    // Fade the lower edge only when the pane has more text to scroll to.
    if ('ResizeObserver' in window) {
      for (const scroller of display.querySelectorAll('.scroll')) {
        const update = () => scroller.classList.toggle('more',
          scroller.scrollHeight > scroller.scrollTop + scroller.clientHeight + 3);
        const observer = new ResizeObserver(update);
        observer.observe(scroller);
        observer.observe(scroller.firstElementChild);
        scroller.addEventListener('scroll', update, {passive: true});
      }
    }

    // Keep native vertical scrolling and pinch zoom on the sheet.
    function enableSwipe() {
      let dragged = false;
      display.addEventListener('dragstart', event => {
        if (drag) event.preventDefault();
      });
      display.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        dragged = false;
        if (event.target.closest('input, textarea, select, .table-wrap')) return;
        // Keep mouse selection native, including drags that start beside the email.
        if (event.pointerType === 'mouse' &&
            !event.target.matches('.display, .panel, .scroll, .content:not(.contact), img')) return;
        event.target.setPointerCapture(event.pointerId);
        drag = {pointer: event.pointerId, x: event.clientX, y: event.clientY};
      });
      display.addEventListener('pointermove', event => {
        if (drag?.pointer !== event.pointerId) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!dragged) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
          if (Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
          dragged = true;
          display.setAttribute('data-dragging', '');
        }
        if (!reduced.matches) {
          const tilt = Math.max(-1, Math.min(1, dx / display.offsetWidth));
          display.style.transform = 'perspective(1150px) translateX(' + tilt*15 + '%) rotateY(' + tilt*24 + 'deg)';
        }
      });
      // A native fling can swallow the next tap after a horizontal panel swipe.
      // Leave vertical scrolling and multi-touch zoom to the browser.
      display.addEventListener('touchmove', event => {
        if (drag && dragged && event.touches.length === 1 && event.cancelable) event.preventDefault();
      }, {passive: false});
      function end(event) {
        if (drag?.pointer !== event.pointerId) return;
        const dx = event.clientX - drag.x;
        drag = null;
        display.removeAttribute('data-dragging');
        display.style.transform = '';
        if (dragged && event.type === 'pointerup' && Math.abs(dx) > Math.min(65, display.offsetWidth * .14)) {
          step(dx < 0 ? 1 : -1);
        }
      }
      display.addEventListener('pointerup', end);
      display.addEventListener('pointercancel', end);
      display.addEventListener('lostpointercapture', end);
      display.addEventListener('click', event => {
        if (dragged && event.detail) {
          event.preventDefault();
          event.stopPropagation();
        }
      }, true);
    }
  });
})();
