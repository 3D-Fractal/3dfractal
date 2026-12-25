import { Pinball } from './rules.js';
import { PinballBoard } from './board.js';
import { $, text, init, save, read, audio, rendererError } from '../shared/interface.js';
import { t } from '../3d-fractal/language.js';

const words = {
  rules: text('Så spelar du', 'Slik spiller du', 'How to play'),
  board: text('Flipperspel', 'Flipperspill', 'Pinball table'),
  objective: text(
    'Håll kulan i spel och tänd alla tre guldringarna för att få fler poäng per träff.',
    'Hold kulen i spill og tenn alle tre gullringene for å få flere poeng per treff.',
    'Keep the ball in play and light all three gold rings to earn more points per hit.'
  ),
  score: text('Poäng', 'Poeng', 'Score'),
  balls: text('Kulor', 'Kuler', 'Balls'),
  bonus: 'Bonus',
  launch: text('Skjut', 'Skyt', 'Launch'),
  left: text('Vänster flipper', 'Venstre flipper', 'Left flipper'),
  right: text('Höger flipper', 'Høyre flipper', 'Right flipper'),
  over: text('Spelet är slut', 'Spillet er over', 'Game over'),
  hold: text('Håll in Skjut och släpp.', 'Hold inne Skyt og slipp.', 'Hold Launch and release.'),
  space: text('Håll ner mellanslag och släpp.', 'Hold inne mellomrom og slipp.', 'Hold Space, then release.'),
  release: text('Släpp för att skjuta!', 'Slipp for å skyte!', 'Release to launch!'),
  touch: text('Tryck på spelets vänstra eller högra sida.', 'Trykk på venstre eller høyre side av spillet.', 'Tap the left or right side of the table.'),
  keys: text('← → Flipprar · Esc Paus', '← → Flippere · Esc Pause', '← → Flippers · Esc Pause'),
};

const help = init(words, [
  words.objective,
  text(
    'Du har tre kulor. Håll in Skjut eller mellanslag för att spänna fjädern. Släpp för att skjuta iväg kulan. Ju längre du håller, desto hårdare skjuter du.',
    'Du har tre kuler. Hold inne Skyt eller mellomrom for å spenne fjæren. Slipp for å skyte. Jo lenger du holder, desto hardere skyter du.',
    'You have three balls. Hold Launch or Space to pull the plunger. The longer you hold, the harder the shot. Release to launch.'
  ),
  text(
    'Styr flipprarna med vänster och höger piltangent eller med Skift-tangenterna. På skärmen kan du trycka på respektive sida av spelplanen. Håll kvar för att fånga kulan.',
    'Bruk venstre og høyre piltast eller Skift-tastene til å styre flipperne. På skjermen kan du trykke på hver sin side av brettet. Hold inne for å fange kulen.',
    'Use the left and right arrows or the two Shift keys to operate the flippers. You can also tap either side of the table. Hold a flipper up to catch the ball.'
  ),
  text(
    'Runda stötfångare ger 100 poäng, de trekantiga ger 50. Varje guldring ger 250 poäng. Tänd alla tre för 1 000 bonuspoäng och en högre multiplikator, upp till fem gånger poängen.',
    'Runde støtfangere gir 100 poeng, de trekantede gir 50. Hver gullring gir 250 poeng. Tenn alle tre for 1 000 bonuspoeng og en høyere multiplikator, opptil fem ganger poengene.',
    'Round bumpers give 100 points and triangular slingshots give 50. Each gold ring gives 250. Light all three to earn 1,000 bonus points and increase your multiplier up to fivefold.'
  ),
  text('Pausa med Esc. Spelet sparas automatiskt.', 'Ta pause med Esc. Spillet lagres automatisk.', 'Press Esc to pause. Progress saves automatically.'),
]);

const storage = '3df-infinity-pinball-v1';
const saved = read(storage);
let game = Pinball.fromJSON(saved?.game);
let best = Math.max(game?.score ?? 0, Number.isSafeInteger(saved?.best) ? saved.best : 0);
const canvas = $('view'), panel = $('state'), held = new Map();
const touch = matchMedia('(pointer:coarse), (max-width:850px)');
const number = new Intl.NumberFormat(document.documentElement.lang);
let view, animation, previous, mode = 'menu';

function persist() {
  save(storage, { best, game: game.state === 'over' ? null : game });
}

function menu() {
  mode = 'menu';
  panel.close();
  document.body.classList.remove('playing', 'paused');
  $('start').hidden = false;
  $('match').hidden = true;
  $('resume').hidden = !game || game.state === 'over';
  $('best').textContent = number.format(best);
  view.show(new Pinball(), true);
}

function play(fresh) {
  if (mode === 'playing') return;
  if (fresh) game = new Pinball();
  if (!game || game.state === 'over') return;
  game.release();
  mode = 'playing';
  panel.close();
  document.body.classList.remove('paused');
  document.body.classList.add('playing');
  $('start').hidden = true;
  $('match').hidden = false;
  canvas.focus({ preventScroll: true });
  audio.setActive(true);
  if (fresh) audio.cue('start');
  draw();
  persist();
  wake();
}

function stop(reason) {
  if (mode !== 'playing') return;
  mode = reason;
  cancelAnimationFrame(animation);
  animation = null;
  for (const action of held.values()) $(action).classList.remove('pressed');
  held.clear();
  game.release();
  $('launch').style.removeProperty('--power');
  audio.setActive(false);
  persist();
  const over = game.state === 'over';
  document.body.classList.toggle('paused', !over);
  if (mode === 'help') return;
  $('status').textContent = over ? words.over : t('pause');
  $('summary').textContent = words.score + ' ' + number.format(game.score) + ' · ' + t('record') + ' ' + number.format(best);
  $('continue').hidden = over;
  panel.showModal();
}

const cues = {
  flipper: 'click', launch: 'jump', hit: 'click', rubber: 'click',
  bumper: 'collect', target: 'checkpoint', bonus: 'portal', drain: 'fall', over: 'fall',
};

function update(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
}

function draw() {
  const events = game.events.splice(0);
  view.show(game, false, events);
  best = Math.max(best, game.score);
  update('score', number.format(game.score));
  update('balls', String(game.balls));
  update('multiplier', '×' + game.multiplier);
  const ready = game.state === 'ready';
  update('notice', game.pulling ? words.release : ready ? (touch.matches ? words.hold : words.space)
    : (touch.matches ? words.touch : words.keys));
  const launch = $('launch');
  if (launch.disabled !== !ready) launch.disabled = !ready;
  if (game.pulling || events.length) launch.style.setProperty('--power', game.charge);
  audio.update(Math.min(1, Math.hypot(game.ball.vx, game.ball.vy) / 28), game.multiplier - 1);
  if (!events.length) return;
  audio.cue(cues[events.at(-1).type]);
  if (game.state === 'over') stop('over');
  else if (events.some(e => e.points || e.type === 'drain' || e.type === 'launch')) persist();
}

// Let both the simulation and the renderer sleep when the launcher is idle.
function wake() {
  if (animation != null) return;
  previous = performance.now();
  animation = requestAnimationFrame(frame);
}

function frame(now) {
  animation = null;
  if (mode !== 'playing') return;
  game.tick(Math.min(.1, (now - previous) / 1000));
  previous = now;
  draw();
  const moving = game.state === 'live' || (game.pulling && game.charge < 1) ||
    game.flippers.some(f => f.stroke > 0 || f.lift !== Number(f.down));
  if (mode === 'playing' && moving) animation = requestAnimationFrame(frame);
}

$('play').onclick = $('restart').onclick = () => play(true);
$('resume').onclick = $('continue').onclick = () => play(false);
$('pause').onclick = () => stop('pause');
$('menu').onclick = menu;
panel.oncancel = e => {
  e.preventDefault();
  if (game.state === 'over') menu();
  else play(false);
};
$('help').addEventListener('click', () => stop('help'));
help.addEventListener('close', () => {
  if (mode === 'help') play(false);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stop('pause'); });
addEventListener('pagehide', () => stop('pause'));
addEventListener('blur', () => stop('pause'));

// Keep each finger or key independent. Lifting one shouldn't lower a
// flipper that's still being held with another finger.
function press(id, action) {
  if (mode !== 'playing' || held.has(id) || $(action).disabled) return;
  held.set(id, action);
  $(action).classList.add('pressed');
  if (action === 'launch') game.pull(true);
  else game.flip(action === 'left' ? 0 : 1, true);
  wake();
}

function release(id) {
  const action = held.get(id);
  if (!action) return;
  held.delete(id);
  if ([...held.values()].includes(action)) return;
  $(action).classList.remove('pressed');
  if (action === 'launch') game.pull(false);
  else game.flip(action === 'left' ? 0 : 1, false);
  wake();
}

const keys = {
  ArrowLeft: 'left', ShiftLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', ShiftRight: 'right', KeyD: 'right',
  Space: 'launch', ArrowDown: 'launch',
};
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || help.open) return;
  if (e.code === 'Escape' && (mode === 'playing' || mode === 'pause')) {
    e.preventDefault();
    if (e.repeat) return;
    if (mode === 'playing') stop('pause');
    else play(false);
    return;
  }
  if (mode !== 'playing' || !keys[e.code]) return;
  if (e.code === 'Space' && e.target.closest?.('button') && e.target !== $('launch')) return;
  e.preventDefault();
  if (!e.repeat) press(e.code, keys[e.code]);
});
addEventListener('keyup', e => release(e.code));

for (const el of [canvas, ...document.querySelectorAll('[data-act]')]) {
  el.onpointerdown = e => {
    if (mode !== 'playing' || e.button !== 0) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const bounds = canvas.getBoundingClientRect();
    press(e.pointerId, el.dataset.act || (e.clientX < bounds.left + bounds.width / 2 ? 'left' : 'right'));
  };
  el.onpointerup = el.onlostpointercapture = e => release(e.pointerId);
  el.onpointercancel = () => stop('pause');
  el.oncontextmenu = e => e.preventDefault();
  if (el !== canvas) el.onclick = e => {
    if (e.detail !== 0) return;
    press(el, el.dataset.act);
    release(el);
  };
}

try {
  view = new PinballBoard();
} catch (error) {
  console.error(error);
  rendererError();
}
if (view) menu();
