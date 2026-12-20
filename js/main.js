(() => {
  const root = document.documentElement;
  const languages = ['no', 'sv', 'en'];
  const requested = new URLSearchParams(location.search).get('lang');
  const browser = navigator.language.split('-')[0].toLowerCase();
  const fallback = ['nb', 'nn', 'no'].includes(browser) ? 'no' : browser === 'sv' ? 'sv' : 'en';
  let saved;
  try { saved = localStorage.getItem('3df-lang'); } catch {}

  // Run before the first paint so only the requested language is visible.
  function setLanguage(lang) {
    root.dataset.lang = root.lang = lang;
    const title = document.querySelector('title').dataset[lang];
    const description = document.querySelector('meta[name="description"]').dataset[lang];
    const canonical = document.querySelector('link[hreflang="' + lang + '"]').href;
    document.title = title;
    document.querySelector('link[rel="canonical"]').href = canonical;
    document.querySelector('meta[property="og:url"]').content = canonical;
    document.querySelector('meta[property="og:locale"]').content = {no: 'nb_NO', sv: 'sv_SE', en: 'en_GB'}[lang];
    document.querySelectorAll('meta[property="og:title"], meta[name="twitter:title"]').forEach(el => el.content = title);
    document.querySelectorAll('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]')
      .forEach(el => el.content = description);
  }

  setLanguage([requested, saved, fallback].find(value => languages.includes(value)));

  document.addEventListener('DOMContentLoaded', () => {
    const nav = document.querySelector('.nav');
    const toggle = nav.querySelector('.nav-toggle');
    const language = nav.querySelector('.language');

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
        history.replaceState(null, '', url);
      });
    });

    // Keep the scrollable menu above the banner as it wraps, expands or closes.
    const banner = document.getElementById('cookieBanner');
    if (banner && 'ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        root.style.setProperty('--cookie-banner-height', banner.offsetHeight + 'px');
      });
      observer.observe(banner, { box: 'border-box' });
    }

    const closeMenu = () => toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
    });
    matchMedia('(max-width: 960px)').addEventListener('change', closeMenu);
    document.addEventListener('click', event => {
      if (!language.contains(event.target)) language.open = false;
      if (!toggle.contains(event.target)) closeMenu();
    });
    document.addEventListener('focusin', event => {
      if (!nav.contains(event.target)) closeMenu();
      if (!language.contains(event.target)) language.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (language.open) {
        language.open = false;
        language.querySelector('summary').focus();
      } else if (toggle.getAttribute('aria-expanded') === 'true') {
        closeMenu();
        toggle.focus();
      }
    });

    const sections = [...document.querySelectorAll('.nav-links a[href^="#"]')];
    let current;
    function markSection() {
      const active = sections.find(link => {
        const { top, bottom } = document.querySelector(link.hash).getBoundingClientRect();
        return top <= 130 && bottom > 130;
      });
      if (active === current) return;
      current?.removeAttribute('aria-current');
      active?.setAttribute('aria-current', 'location');
      current = active;
    }
    if (sections.length) {
      markSection();
      addEventListener('scroll', markSection, { passive: true });
    }

    document.querySelectorAll('[data-project]').forEach(button => {
      const dialog = document.getElementById(button.dataset.project);
      button.addEventListener('click', () => dialog.showModal());
      dialog.querySelector('.close').addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
      });
    });
  });
})();
