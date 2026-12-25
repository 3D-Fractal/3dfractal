import * as T from './vendor/three.module.min.js';
import { Title } from './title.js';
import { World } from './world.js';
import { uniforms, syncPalette } from './ice.js';
import { GameAudio } from './audio.js';
import { Run, STEP, MAX_SPEED } from './simulation.js';
import { Controls } from './input.js';
import { lang, t, worlds } from './language.js';
import { juliaTexture } from './julia.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const mobile = matchMedia('(any-pointer:coarse)');
const deviceTheme = matchMedia('(prefers-color-scheme: dark)');
const key = '3df-game-v1';
const audio = new GameAudio();
const controls = new Controls($('scene'), pause);
const panel = $('panel');
const data = readGame();
const settings = data.settings;
const modes = ['adventure', 'time', 'endless'];
let preview = ['light', 'dark'].includes(query.get('theme'));
let world = data.selected,
  mode = data.mode;
let run, game, renderer, title;
let state = 'menu',
  afterClose,
  transition = 0,
  accumulator = 0,
  elapsed = 0;
let level = mobile.matches ? 0.72 : 1,
  frameTotal = 0,
  frameCount = 0,
  previous = 0;
let messageUntil = 0,
  hintUntil = 0,
  redraw = true;
let targetFrame = 0;

function readGame() {
  let raw = {};
  try {
    raw = JSON.parse(localStorage.getItem(key)) || {};
  } catch {}
  const bounded = (v, n) => (Number.isInteger(v) && v >= 0 && v <= n ? v : 0);
  const unlocked = bounded(raw.unlocked, 4);
  const pref = raw.settings || {};
  return {
    selected: bounded(raw.selected, unlocked),
    unlocked,
    mode: ['time', 'endless'].includes(raw.mode) ? raw.mode : 'adventure',
    saves: Array.isArray(raw.saves) ? raw.saves : [],
    best: Array.isArray(raw.best) ? raw.best : [],
    distance: Number.isFinite(raw.distance) ? raw.distance : 0,
    settings: {
      sound: pref.sound !== false,
      motion: pref.motion ?? matchMedia('(prefers-reduced-motion: reduce)').matches,
      graphics: ['low', 'high'].includes(pref.graphics) ? pref.graphics : 'auto',
      sensitivity: ['slow', 'fast'].includes(pref.sensitivity) ? pref.sensitivity : 'normal',
    },
  };
}

function persist() {
  data.selected = world;
  data.mode = mode;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {}
}
function saveRun() {
  if (!run || run.finish) return;
  if (run.mode === 'adventure') data.saves[run.world] = run.save();
  if (run.endless) data.distance = Math.max(data.distance, Math.floor(run.offset + run.s));
  persist();
}
const pad = (n) => String(n).padStart(2, '0');
const timeString = (time) =>
  pad(Math.floor(time / 60)) +
  ':' +
  pad(Math.floor(time % 60)) +
  '.' +
  pad(Math.floor(time * 100) % 100);
const stageNumber = (n) => t('world') + ' ' + pad(n + 1);

function nameButton(id, key) {
  const b = $(id);
  b.title = t(key);
  b.setAttribute('aria-label', t(key));
}
function theme() {
  if (preview) return query.get('theme');
  try {
    const value = localStorage.getItem('3df-theme');
    if (['light', 'dark'].includes(value)) return value;
  } catch {}
  return deviceTheme.matches ? 'dark' : 'light';
}
function setTheme(next) {
  if (!preview) {
    try {
      localStorage.setItem('3df-theme', next);
    } catch {
      // Keep the choice on the return link even if storage is unavailable.
      preview = true;
    }
  }
  if (preview) {
    query.set('theme', next);
    history.replaceState(history.state, '', '?' + query);
  }
  applyTheme();
}
function applyTheme() {
  const next = theme();
  const light = next === 'light';
  document.documentElement.dataset.theme = next;
  syncPalette();
  uniforms.day.value = Number(light);
  const selector = panel.querySelector('select[name="theme"]');
  if (selector) selector.value = next;
  $('home').href = '../../products.html?lang=' + lang + (preview ? '&theme=' + next : '') + '#game';
  $('theme')
    .querySelector('use')
    .setAttribute('href', light ? '#moon' : '#sun');
  nameButton('theme', light ? 'dark' : 'light');
  if (title) title.frame = 0;
  redraw = true;
}
function refresh() {
  $('sound')
    .querySelector('use')
    .setAttribute('href', settings.sound ? '#speaker' : '#mute');
  $('sound').setAttribute('aria-pressed', settings.sound);
  $('modeName').textContent = t(mode);
  $('modes').title = t('modes');
  $('levelName').textContent = mode === 'endless' ? t(mode) : stageNumber(world);
  $('worldName').textContent = worlds[world];
  $('playGame').querySelector('span').textContent = t(
    mode === 'adventure' && data.saves[world]?.checkpoint ? 'resume' : 'play'
  );
  controls.sensitivity = { slow: 0.65, normal: 1, fast: 1.55 }[settings.sensitivity];
  audio.setEnabled(settings.sound);
  if (title) title.frame = 0;
  redraw = true;
  persist();
}
function dialog(label, done) {
  $('heading').textContent = t(label);
  $('content').replaceChildren();
  $('exit').hidden = !done;
  afterClose = done;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
function close() {
  if (!afterClose) return;
  const back = afterClose;
  afterClose = null;
  panel.close();
  back();
}
function line(str) {
  const p = document.createElement('p');
  p.textContent = str;
  $('content').append(p);
}
function button(str, action, primary = false) {
  const b = document.createElement('button');
  b.className = 'glass' + (primary ? ' primary' : '');
  b.textContent = str;
  b.addEventListener('click', () => {
    audio.cue('click');
    panel.close();
    action();
  });
  $('content').append(b);
  return b;
}
function choice(title, sub, icon, action, locked = false) {
  const b = button('', action);
  b.classList.add('choice');
  b.disabled = locked;
  b.innerHTML =
    '<span></span>' + (icon ? '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>' : '');
  b.firstChild.textContent = title;
  if (sub) {
    const hint = document.createElement('small');
    hint.textContent = sub;
    b.firstChild.append(hint);
  }
  return b;
}
function select(label, values, current, onChange) {
  const row = document.createElement('label');
  row.textContent = t(label);
  const el = document.createElement('select');
  el.name = label;
  for (const value of values) el.add(new Option(t(value), value));
  el.value = current;
  el.onchange = () => {
    onChange(el.value);
    refresh();
  };
  row.append(el);
  $('content').append(row);
}
function options() {
  dialog('settings', state === 'pause' ? pauseMenu : () => {});
  select('sound', ['on', 'off'], settings.sound ? 'on' : 'off', (value) => {
    settings.sound = value === 'on';
    if (settings.sound) audio.unlock();
  });
  select('theme', ['dark', 'light'], document.documentElement.dataset.theme, setTheme);
  select('graphics', ['auto', 'low', 'high'], settings.graphics, (value) => {
    settings.graphics = value;
    quality();
  });
  select(
    'sensitivity',
    ['slow', 'normal', 'fast'],
    settings.sensitivity,
    (value) => (settings.sensitivity = value)
  );
  select(
    'motion',
    ['on', 'off'],
    settings.motion ? 'on' : 'off',
    (value) => (settings.motion = value === 'on')
  );
}
function instructions() {
  dialog('controls', state === 'pause' ? pauseMenu : () => {});
  line(t('objective'));
  line(t(mobile.matches ? 'touch' : 'keys'));
  line(t('fly') + ' · ' + t(mobile.matches ? 'flyTouch' : 'flyKeys'));
}
function selectWorld() {
  dialog('choose', () => {});
  worlds.forEach((name, i) => {
    const locked = i > data.unlocked;
    const best = data.best[i];
    const desc = locked
      ? t('locked')
      : data.saves[i]?.checkpoint
        ? t('saved') + ' ' + data.saves[i].checkpoint
        : best
          ? t('record') + ' ' + timeString(best)
          : '';
    choice(
      pad(i + 1) + '　' + name,
      desc,
      locked ? 'lock' : world === i ? 'check' : '',
      () => {
        world = i;
        refresh();
      },
      locked
    );
  });
}
function selectMode() {
  dialog('modes', () => {});
  for (const m of [...modes, 'fly']) {
    const result =
      m === 'time' && data.best[world]
        ? timeString(data.best[world])
        : m === 'endless' && data.distance
          ? data.distance + ' m'
          : '';
    choice(t(m), t(m + 'Help') + (result ? ' · ' + result : ''), m === mode ? 'check' : '', () => {
      if (m === 'fly') start(m);
      else {
        mode = m;
        refresh();
      }
    });
  }
}
function menu() {
  state = 'menu';
  audio.setActive(false);
  controls.active = false;
  controls.clear();
  game?.dispose();
  game = run = null;
  uniforms.realm.value = 0;
  $('flash').style.opacity = 0;
  $('hud').hidden = true;
  document.body.classList.remove('playing');
  refresh();
  resize();
}
function start(selectedMode, restore = true, throughLogo = true) {
  if (!renderer) return;
  audio.unlock();
  audio.setActive(true);
  audio.cue('start');
  game?.dispose();
  run = new Run(world, selectedMode, restore ? data.saves[world] : null);
  game = new World(run);
  controls.reset(selectedMode === 'fly');
  if (controls.fly) {
    run.y = 3.9;
    run.s = -3;
  }
  controls.aspect = innerWidth / innerHeight;
  controls.active = false;
  if (!controls.fly) controls.step(run, 0);
  transition = accumulator = 0;
  state = 'enter';
  document.activeElement?.blur();
  document.body.classList.add('playing');
  $('stageNum').textContent = controls.fly ? t('fly') : run.endless ? t('endless') : stageNumber(world);
  $('stageName').textContent = worlds[world];
  $('notice').textContent = '';
  $('timer').hidden = $('energy').hidden = controls.fly;
  $('descend').hidden = !controls.fly;
  nameButton('jump', controls.fly ? 'rise' : 'jump');
  $('hud').hidden = true;
  $('flash').style.opacity = 0;
  if (settings.motion || !throughLogo) ready();
}
function ready() {
  state = 'play';
  controls.active = true;
  $('hud').hidden = false;
  hintUntil = elapsed + 5;
  $('hint').textContent = t(
    controls.fly ? (mobile.matches ? 'flyTouch' : 'flyKeys') : mobile.matches ? 'touch' : 'keys'
  );
  if (run.checkpoint) message(t('checkpoint') + ' ' + run.checkpoint);
  else if (run.mode === 'time' && data.best[world])
    message(t('record') + ' ' + timeString(data.best[world]));
}
function pause() {
  if (state !== 'play') return;
  state = 'pause';
  saveRun();
  audio.setActive(false);
  controls.active = false;
  controls.clear();
  pauseMenu();
}
function pauseMenu() {
  dialog('pause', resume);
  button(t('resume'), resume, true);
  button(t('restart'), () => {
    if (run.mode === 'adventure') {
      data.saves[world] = null;
      persist();
    }
    start(run.mode, false, false);
  });
  button(t('controls'), instructions);
  button(t('settings'), options);
  button(t('menu'), menu);
}
function resume() {
  state = 'play';
  controls.active = true;
  audio.setActive(true);
  previous = performance.now();
}
function portal() {
  state = 'exit';
  controls.active = false;
  transition = 0;
  if (run.mode === 'adventure') {
    data.unlocked = Math.max(data.unlocked, Math.min(worlds.length - 1, world + 1));
    data.saves[world] = null;
  }
  if (run.mode === 'time') data.best[world] = Math.min(data.best[world] || Infinity, run.time);
  persist();
}
function results() {
  state = 'result';
  $('hud').hidden = true;
  $('flash').style.opacity = 0;
  audio.setActive(false);
  const adventure = run.mode === 'adventure',
    next = world + 1;
  dialog(adventure && next === worlds.length ? 'complete' : 'goal', menu);
  line(
    worlds[world] +
      ' · ' +
      timeString(run.time) +
      ' · ' +
      t('points') +
      ' ' +
      run.points +
      '/' +
      run.energy.length
  );
  if (adventure && next < worlds.length) {
    line(t('unlocked') + ' · ' + worlds[next]);
    button(
      t('next'),
      () => {
        world = next;
        persist();
        start(mode, true, false);
      },
      true
    );
  }
  if (!adventure) line(t('record') + ' · ' + timeString(data.best[world]));
  button(t('again'), () => start(mode, false, false), !adventure || next === worlds.length);
  button(t('menu'), menu);
}
function message(str) {
  messageUntil = elapsed + 2.1;
  $('notice').textContent = str;
}
function tick(dt) {
  // Keep time trials honest if a very slow frame exceeds the physics budget.
  if (run.mode === 'time') run.time += Math.max(0, dt - 0.15);
  dt = Math.min(dt, 0.15);
  accumulator = Math.min(0.2, accumulator + dt);
  while (accumulator >= STEP && state === 'play') {
    controls.step(run, STEP);
    accumulator -= STEP;
    for (const event of run.events) {
      audio.cue(event);
      if (event === 'shift') game.course.build();
      if (event === 'checkpoint') {
        message(t('checkpoint') + ' ' + run.checkpoint);
        saveRun();
      }
      if (event === 'fall') {
        controls.offset = 0;
        game.course.reset();
        message(t('fall'));
      }
      if (event === 'portal') portal();
    }
    run.events.length = 0;
  }
  const speed = Math.hypot(run.vs, run.vx);
  audio.update(speed / MAX_SPEED, world);
  if (!controls.fly) {
    $('timer').textContent = run.endless
      ? Math.max(0, Math.floor(run.s + run.offset)) + ' m'
      : timeString(run.time);
    if (run.endless) data.distance = Math.max(data.distance, Math.floor(run.offset + run.s));
    if ($('score').textContent !== String(run.points)) $('score').textContent = run.points;
    if (
      run.grounded &&
      run.vs > 1 &&
      run.gaps.some((g) => g.start > run.s && g.start - run.s < Math.min(4.5, run.vs * 0.49))
    ) {
      if ($('notice').textContent !== t('jumpHint')) $('notice').textContent = t('jumpHint');
      messageUntil = elapsed + 0.15;
    }
  }
  if (elapsed > hintUntil && $('hint').textContent) $('hint').textContent = '';
  if (elapsed > messageUntil && $('notice').textContent) $('notice').textContent = '';
}

function quality() {
  const detail = settings.graphics === 'auto' ? level : settings.graphics === 'low' ? 0.42 : 1;
  uniforms.detail.value = detail;
  const pixels = innerWidth * innerHeight;
  const limit = mobile.matches ? 1800000 : 3200000;
  const ratio = Math.min(devicePixelRatio, Math.sqrt(limit / pixels), 2);
  renderer.setPixelRatio(
    Math.min(ratio, Math.max(Math.min(0.87, Math.sqrt(570000 / pixels)), ratio * detail))
  );
  renderer.setSize(innerWidth, innerHeight, false);
  redraw = true;
}
function resize() {
  controls.aspect = innerWidth / innerHeight;
  quality();
  const compact = matchMedia('(max-height:585px) and (min-aspect-ratio:4/5)').matches;
  title.resize(innerWidth, innerHeight, compact);
}
function adapt(dt) {
  if (settings.graphics !== 'auto' || dt <= 0) return;
  frameTotal += Math.min(dt, 0.45);
  frameCount++;
  if (frameTotal < 1.55) return;
  const fps = frameCount / frameTotal;
  const goal = mobile.matches ? 30 : 60;
  const next =
    fps < goal * 0.85
      ? Math.max(0.45, level - 0.14)
      : fps > goal * 0.95
        ? Math.min(1, level + 0.055)
        : level;
  if (next !== level) {
    level = next;
    quality();
  }
  frameTotal = frameCount = 0;
}
function frame(ms) {
  requestAnimationFrame(frame);
  if (document.hidden || renderer.getContext().isContextLost()) return;
  if (!redraw && (panel.open || (state === 'menu' && settings.motion))) {
    previous = ms;
    return;
  }
  // Budget battery and GPU time on 120/144/240 Hz displays. Keep the
  // simulation on its independent 120 Hz clock even in power saver.
  const interval = 1000 / (settings.graphics === 'low' ? 30 : 60);
  if (ms < targetFrame - 0.8 && !redraw) return;
  targetFrame = Math.max(ms - interval * 0.5, targetFrame) + interval;
  const raw = previous ? (ms - previous) / 1000 : 0;
  previous = ms;
  redraw = false;
  const dt = Math.min(0.15, Math.max(0, raw));
  if (state === 'play' || state === 'menu') adapt(raw);
  if (!panel.open) elapsed += dt;
  const t = (uniforms.clock.value = settings.motion ? 0 : elapsed);
  if (state === 'menu') {
    title.draw(renderer, t);
    return;
  }
  if (state === 'enter') {
    transition += dt / 1.65;
    title.draw(renderer, t, transition, () => game.render(renderer, t, 0, controls));
    $('flash').style.opacity = 0.65 * Math.max(0, 1 - 12 * Math.abs(transition - 0.943));
    if (transition >= 1) {
      $('flash').style.opacity = 0;
      ready();
    }
    return;
  }
  if (state === 'play') tick(Math.max(0, raw));
  if (state === 'exit') {
    transition = Math.min(1, transition + dt / (settings.motion ? 0.1 : 1.36));
    $('flash').style.opacity = settings.motion ? 0 : T.MathUtils.smoothstep(transition, 0.55, 1);
    game.render(renderer, t, dt, controls, T.MathUtils.smoothstep(transition, 0, 1));
    if (transition === 1) results();
    return;
  }
  game.render(renderer, t, state === 'play' ? dt : 0, controls, state === 'result' ? 1 : 0);
}

document.documentElement.lang = lang === 'no' ? 'nb' : lang;
document.querySelectorAll('[data-word]').forEach((el) => (el.textContent = t(el.dataset.word)));
for (const [id, word] of Object.entries({
  exit: 'close',
  full: 'full',
  home: 'home',
  sound: 'sound',
  stop: 'pause',
  descend: 'descend',
}))
  nameButton(id, word);
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('full').hidden = true;
  }
};
$('theme').onclick = () =>
  setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
$('sound').onclick = () => {
  settings.sound = !settings.sound;
  refresh();
  if (settings.sound) {
    audio.unlock();
    audio.cue('click');
  }
};
$('playGame').onclick = () => start(mode);
$('explore').onclick = () => start('fly');
$('worlds').onclick = selectWorld;
$('settings').onclick = options;
$('how').onclick = instructions;
$('modes').onclick = selectMode;
$('stop').onclick = pause;
$('exit').onclick = close;
panel.oncancel = (e) => {
  e.preventDefault();
  close();
};
panel.onclick = (e) => {
  const r = panel.getBoundingClientRect();
  if (
    e.target === panel &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    close();
};
deviceTheme.addEventListener('change', applyTheme);
addEventListener('storage', (event) => {
  if (event.key === '3df-theme' || event.key === null) applyTheme();
});
addEventListener('pageshow', (event) => {
  if (event.persisted) applyTheme();
});
addEventListener('pagehide', saveRun);
addEventListener('blur', () => {
  controls.clear();
  pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    audio.setActive(false);
  } else {
    previous = performance.now();
    if (state === 'enter') audio.setActive(true);
  }
});
applyTheme();
refresh();
document.body.classList.add('loaded');

function unavailable() {
  dialog('3D FRACTAL', null);
  line(t('unsupported'));
  button(t('retry'), () => location.reload(), true);
  button(t('home'), () => location.assign($('home').href));
}
try {
  renderer = new T.WebGLRenderer({
    canvas: $('scene'),
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
} catch {
  unavailable();
}
if (renderer) {
  if (settings.graphics !== 'low')
    juliaTexture().then((field) => {
      uniforms.julia.value = field;
    });
  renderer.autoClear = false;
  title = new Title();
  resize();
  addEventListener('resize', resize);
  $('scene').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    pause();
  });
  $('scene').addEventListener('webglcontextrestored', () => {
    game?.terrain.invalidate?.();
    resize();
    refresh();
  });
  requestAnimationFrame(frame);
}
