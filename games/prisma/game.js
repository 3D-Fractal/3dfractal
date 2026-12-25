import { Prisma } from './rules.js';
import { PrismBoard } from './board.js';
import { $, text, init, save, read, audio, rendererError } from '../shared/interface.js';
import { t } from '../3d-fractal/language.js';

const words = {
  rules: text('Så spelar du', 'Slik spiller du', 'How to play'),
  board: text('Spelplan', 'Spillebrett', 'Playing field'),
  objective: text(
    'Fyll rader eller bilda kvadrater med 2 × 2 kristaller i samma färg.',
    'Fyll rader eller lag kvadrater med 2 × 2 krystaller i samme farge.',
    'Fill rows or make 2 × 2 squares of crystals in the same colour.'
  ),
  keys: text(
    '← → Flytta · ↑ Rotera · ↓ Sänk · Mellanslag Släpp · Esc Paus',
    '← → Flytt · ↑ Roter · ↓ Senk · Mellomrom Slipp · Esc Pause',
    '← → Move · ↑ Rotate · ↓ Lower · Space Drop · Esc Pause'
  ),
  score: text('Poäng', 'Poeng', 'Score'),
  level: text('Nivå', 'Nivå', 'Level'),
  lines: text('Rader', 'Rader', 'Rows'),
  prisms: text('Kvadrater', 'Kvadrater', 'Squares'),
  next: text('Nästa', 'Neste', 'Next'),
  left: text('Flytta åt vänster', 'Flytt til venstre', 'Move left'),
  right: text('Flytta åt höger', 'Flytt til høyre', 'Move right'),
  rotate: text('Rotera', 'Roter', 'Rotate'),
  down: text('Sänk ett steg', 'Senk ett trinn', 'Move down one step'),
  drop: text('Släpp direkt', 'Slipp med én gang', 'Drop instantly'),
  over: text('Spelet är slut', 'Spillet er over', 'Game over'),
};
const help = init(words, [
  words.objective,
  text(
    'En hel rad ger 100 poäng och en kvadrat ger 75. När de försvinner faller kristallerna ovanför. Fler träffar i samma kedja ger dubbel, tredubbel eller ännu högre poäng.',
    'En hel rad gir 100 poeng og et kvadrat gir 75. Når de forsvinner, faller krystallene over. Flere treff i samme kjede gir doble, tredoble eller enda flere poeng.',
    'A full row earns 100 points and a square earns 75. When they disappear, the crystals above fall. Further matches in the same chain score double, triple or more.'
  ),
  text(
    'Sex rader och kvadrater sammanlagt tar dig till nästa nivå med högre fart och fler poäng. Spelet tar slut när nästa bit inte får plats.',
    'Seks rader og kvadrater til sammen tar deg til neste nivå med høyere fart og flere poeng. Spillet er over når neste brikke ikke får plass.',
    'Every six rows and squares combined, the level, speed and score multiplier increase. The game ends when the next piece no longer fits.'
  ),
  text(
    'Styr med piltangenterna eller WASD. Tryck uppåt för att rotera, nedåt för att sänka, mellanslag för att släppa och Esc för paus.',
    'Styr med piltastene eller WASD. Trykk opp for å rotere, ned for å senke, mellomrom for å slippe og Esc for pause.',
    'Use the arrows or WASD. Press up to rotate, down to lower, Space to drop and Esc to pause.'
  ),
  text(
    'På skärmen kan du dra i sidled för att flytta, trycka för att rotera och svepa nedåt för att släppa.',
    'På skjermen kan du dra sidelengs for å flytte, trykke for å rotere og sveipe ned for å slippe.',
    'Drag sideways to move, tap to rotate and swipe down to drop.'
  ),
]);

const storage = '3df-prisma-v1';
const saved = read(storage);
let game = Prisma.fromJSON(saved?.game);
let best = Math.max(game?.score ?? 0, Number.isSafeInteger(saved?.best) ? saved.best : 0);
const canvas = $('view'), panel = $('state');
const held = new Map();
let view, frameId, previous, gesture, mode = 'menu';

function persist() {
  save(storage, { best, game: game.over ? null : game });
}

function menu() {
  mode = 'menu';
  panel.close();
  document.body.classList.remove('playing', 'paused');
  $('start').hidden = false;
  $('match').hidden = true;
  $('resume').hidden = !game || game.over;
  $('best').textContent = best;
  view.show(new Prisma(), true);
}

function play(fresh) {
  if (mode === 'playing') return;
  if (fresh) game = new Prisma();
  if (!game || game.over) return;
  mode = 'playing';
  panel.close();
  $('start').hidden = true;
  $('match').hidden = false;
  document.body.classList.remove('paused');
  document.body.classList.add('playing');
  canvas.focus({ preventScroll: true });
  audio.setActive(true);
  if (fresh) audio.cue('start');
  draw();
  persist();
  previous = performance.now();
  frameId = requestAnimationFrame(frame);
}

function stop(reason) {
  if (mode !== 'playing') return;
  mode = reason;
  cancelAnimationFrame(frameId);
  gesture = null;
  held.clear();
  audio.setActive(false);
  persist();
  document.body.classList.toggle('paused', !game.over);
  if (reason === 'help') return;
  $('status').textContent = game.over ? words.over : t('pause');
  $('summary').textContent = words.score + ' ' + game.score + ' · ' + t('record') + ' ' + best;
  $('continue').hidden = game.over;
  panel.showModal();
}

function draw() {
  const events = game.events.splice(0);
  view.show(game, false, events);
  best = Math.max(best, game.score);
  for (const key of ['score', 'level', 'lines', 'prisms']) {
    const node = $(key), value = String(game[key]);
    if (node.textContent !== value) node.textContent = value;
  }
  if (!events.length) return;
  gesture = null;
  const last = events.at(-1);
  if (game.over) {
    audio.cue('fall');
    stop('over');
    return;
  }
  audio.cue(last.chain > 1 ? 'portal' : last.chain ? 'collect' : 'click');
  audio.update((game.level - 1) / 10);
  persist();
}

const actions = {
  left: () => game.move(-1),
  right: () => game.move(1),
  down: () => game.softDrop(),
  rotate: () => game.rotate(),
  drop: () => game.drop(),
};
function act(action) {
  if (mode !== 'playing' || !actions[action]()) return;
  if (action === 'rotate') audio.cue('click');
  draw();
}

// Share repeat timing across touch buttons and keyboards with different OS settings.
function press(id, action) {
  if (mode !== 'playing') return;
  if (action === 'left' || action === 'right' || action === 'down') {
    held.set(id, { action, next: performance.now() + 170 });
  }
  act(action);
}

function frame(now) {
  if (mode !== 'playing') return;
  for (const input of held.values()) {
    if (now < input.next) continue;
    act(input.action);
    input.next = now + (input.action === 'down' ? 55 : 85);
  }
  game.tick(Math.min(0.25, (now - previous) / 1000));
  previous = now;
  draw();
  if (mode === 'playing') frameId = requestAnimationFrame(frame);
}

$('play').onclick = $('restart').onclick = () => play(true);
$('resume').onclick = $('continue').onclick = () => play(false);
$('pause').onclick = () => stop('pause');
$('menu').onclick = menu;
panel.oncancel = event => {
  event.preventDefault();
  if (game.over) menu();
  else play(false);
};
$('help').addEventListener('click', () => stop('help'));
help.addEventListener('close', () => {
  if (mode === 'help') play(false);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stop('pause'); });
addEventListener('pagehide', () => stop('pause'));
addEventListener('blur', () => stop('pause'));

const keys = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'rotate', KeyW: 'rotate', ArrowDown: 'down', KeyS: 'down', Space: 'drop',
};
addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented || help.open) return;
  if (event.code === 'Escape' && (mode === 'playing' || mode === 'pause')) {
    event.preventDefault();
    if (event.repeat) return;
    if (mode === 'playing') stop('pause');
    else play(false);
    return;
  }
  if (mode !== 'playing' || !keys[event.code]) return;
  if (event.code === 'Space' && event.target.closest('button')) return;
  event.preventDefault();
  if (!event.repeat) press(event.code, keys[event.code]);
});
addEventListener('keyup', event => held.delete(event.code));

for (const button of $('controls').querySelectorAll('[data-act]')) {
  const action = button.dataset.act;
  button.onpointerdown = event => {
    if (event.button !== 0 || mode !== 'playing') return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    press(event.pointerId, action);
  };
  button.onlostpointercapture = event => held.delete(event.pointerId);
  // Native keyboard and assistive clicks have no pointerdown.
  button.onclick = event => { if (event.detail === 0) act(action); };
}

canvas.style.touchAction = 'none';
canvas.onpointerdown = event => {
  if (event.button !== 0 || mode !== 'playing' || gesture) return;
  canvas.setPointerCapture(event.pointerId);
  const step = Math.max(14, Math.min(canvas.clientWidth / 8, canvas.clientHeight / 15));
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, step, moved: false };
};
canvas.onpointermove = event => {
  if (event.pointerId !== gesture?.id) return;
  const dx = event.clientX - gesture.x;
  const count = Math.trunc(dx / gesture.step);
  if (Math.hypot(dx, event.clientY - gesture.y) > 10) gesture.moved = true;
  if (!count) return;
  gesture.x += count * gesture.step;
  for (let i = 0; i < Math.abs(count); i++) act(count < 0 ? 'left' : 'right');
};
canvas.onpointerup = event => {
  if (event.pointerId !== gesture?.id) return;
  canvas.onpointermove(event);
  const { moved, step, y } = gesture;
  gesture = null;
  if (event.clientY - y > Math.max(35, step * 1.3)) act('drop');
  else if (!moved) act('rotate');
};
canvas.onlostpointercapture = event => {
  if (event.pointerId === gesture?.id) gesture = null;
};

try {
  view = new PrismBoard();
} catch (error) {
  console.error(error);
  rendererError();
}
if (view) menu();
