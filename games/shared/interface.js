import { lang, t } from '../3d-fractal/language.js';
import { GameAudio } from '../3d-fractal/audio.js';

export const $ = id => document.getElementById(id);
export const text = (sv, no, en) => ({sv, no, en})[lang];
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const audio = new GameAudio();

export function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
export function save(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {} // A private browser can still play the current round.
}

const paths = {
  back: 'M20 12H4m7-7-7 7 7 7',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  moon: 'M20.9 14.1A9.2 9.2 0 0 1 9.8 3a9.2 9.2 0 0 0 11.1 11.1Z',
  sound: 'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  help: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M9 9c0-4.6 7-4.2 6.2 0-.4 2-3.2 1.8-3.2 5m0 3h.01',
  close: 'M5 5l14 14M5 19 19 5',
  play: 'M6 4.2a1 1 0 011.5-.9l13 7.8a1 1 0 010 1.8l-13 7.8a1 1 0 01-1.5-.9z',
  undo: 'M3 10h11a6 6 0 1 1 0 12h-3M9 4l-6 6 6 6',
  pass: 'M5 5l11 7L5 19zM19 5v14',
  menu: 'M4 6h16M4 12h16M4 18h16',
  pause: 'M8 5v14m8-14v14',
  right: 'M4 12h16m-7-7 7 7-7 7',
  down: 'M5 9l7 7 7-7',
  drop: 'M12 3v13M6 10l6 6 6-6M4 21h16',
  rotate: 'M20 4v6h-6M20 10A8.3 8.3 0 1 0 20 15',
  restart: 'M4 4v6h6M4 10A8.3 8.3 0 1 1 4 15',
  tick: 'M4 12l5 5L20 6',
  trophy: 'M7 3h10v5c0 9-10 9-10 0zM7 5H3q0 6 5 6m9-6h4q0 6-5 6M12 15v5m-5 1h10',
};
export function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}" fill="${name === 'play' ? 'currentColor' : 'none'}" stroke-width="${name === 'pause' ? 3 : 1.75}"/></svg>`;
}

// Keep manual previews in the URL and regular preferences in the site's storage.
export function linkTheme(links) {
  const root = document.documentElement;
  let preview = ['light','dark'].includes(new URLSearchParams(location.search).get('theme'));
  function theme() {
    const dark = root.dataset.theme === 'dark';
    const button = $('theme');
    button.innerHTML = icon(dark ? 'sun' : 'moon');
    button.title = t(dark ? 'light' : 'dark');
    button.setAttribute('aria-label', button.title);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#020914' : '#f5f6f7';
    for (const link of links) {
      const target = new URL(link.href);
      target.searchParams.set('lang', lang);
      if (preview) target.searchParams.set('theme',root.dataset.theme);
      link.href = target;
    }
  }
  $('theme').onclick = () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    if (!preview) {
      try { localStorage.setItem('3df-theme', next); } catch { preview = true; }
    }
    if (preview) {
      const current = new URL(location.href);
      current.searchParams.set('theme', next);
      history.replaceState(null, '', current);
    }
    root.dataset.theme = next;
    theme();
  };
  theme();
  addEventListener('pageshow', event => {
    if (!event.persisted || preview) return;
    try {
      const saved = localStorage.getItem('3df-theme');
      if (['light','dark'].includes(saved)) root.dataset.theme = saved;
    } catch {}
    theme();
  });
}

export function init(words, instructions) {
  const word = key => words[key] || t(key);
  const root = document.documentElement;
  root.lang = lang === 'no' ? 'nb' : lang;
  const home = $('home');
  document.querySelector('header').insertAdjacentHTML('beforeend', `
    <div class="brand">
      <img src="../../icons/wordmark.svg" alt="3D Fractal">
      <svg viewBox="0 0 360 80" aria-hidden="true"><use href="../../icons/wordmark.svg#letters"/></svg>
    </div>
    <nav><button id="theme"></button><button id="sound"></button><button id="help" data-icon="help" data-label="rules"></button></nav>`);
  home.innerHTML = icon('back') + '<span>' + t('home') + '</span>';
  home.setAttribute('aria-label', t('home'));
  const panel = document.createElement('dialog');
  panel.id = 'rules';
  panel.setAttribute('aria-labelledby', 'ruleTitle');
  panel.innerHTML = `<div><h2 id="ruleTitle">${words.rules}</h2><button data-icon="close" data-label="close"></button></div>`
    + instructions.map(line => '<p>' + line + '</p>').join('');
  document.body.append(panel);
  panel.querySelector('button').onclick = () => panel.close();
  $('help').onclick = () => panel.showModal();
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = word(el.dataset.t);
  for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
  for (const el of document.querySelectorAll('[data-label]')) {
    el.title = word(el.dataset.label);
    el.setAttribute('aria-label', el.title);
  }
  linkTheme([home]);
  const sound = $('sound');
  function volume(on) {
    audio.setEnabled(on);
    sound.innerHTML = icon(on ? 'sound' : 'mute');
    sound.title = t('sound');
    sound.setAttribute('aria-label', sound.title);
    sound.setAttribute('aria-pressed', String(on));
  }
  volume(read('3df-board-sound') !== false);
  sound.onclick = () => {
    volume(!audio.enabled);
    save('3df-board-sound', audio.enabled);
    audio.unlock();
    audio.cue('click');
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.setActive(false);
  });
  return panel;
}

export function rendererError() {
  $('view').hidden = true;
  $('stage').textContent = t('unsupported');
  document.querySelectorAll('main button').forEach(el => el.disabled = true);
}
