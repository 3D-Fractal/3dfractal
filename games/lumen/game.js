import { Lumen, FREEZE, COOLDOWN } from './rules.js';
import { MazeBoard } from './board.js';
import { $, text, init, save, read, audio, rendererError } from '../shared/interface.js';
import { t } from '../3d-fractal/language.js';

const words = {
  rules: text('Så spelar du', 'Slik spiller du', 'How to play'),
  board: text('Glaslabyrint', 'Glasslabyrint', 'Glass maze'),
  objective: text(
    'Samla alla ljus, undvik vakterna och nå portalen.',
    'Samle alle lysene, unngå vaktene og nå portalen.',
    'Collect every light, dodge the guards and reach the portal.'
  ),
  level: text('Bana', 'Bane', 'Level'),
  score: text('Poäng', 'Poeng', 'Score'),
  lives: text('Liv', 'Liv', 'Lives'),
  lights: text('Ljus kvar', 'Lys igjen', 'Lights left'),
  freeze: text('Frys', 'Frys', 'Freeze'),
  left: text('Vänster', 'Venstre', 'Left'),
  right: text('Höger', 'Høyre', 'Right'),
  up: text('Upp', 'Opp', 'Up'),
  down: text('Ner', 'Ned', 'Down'),
  won: text('Alla banor klara', 'Alle banene er fullført', 'All levels complete'),
  over: text('Spelet är slut', 'Spillet er over', 'Game over'),
};
const help = init(words, [
  text(
    'Led safiren genom tre glaslabyrinter. Varje ljus ger 10 poäng. När alla ljus är samlade öppnas portalen. Passera den för 100 poäng.',
    'Led safiren gjennom tre glasslabyrinter. Hvert lys gir 10 poeng. Når du har samlet alle lysene, åpnes portalen. Gå gjennom den for å få 100 poeng.',
    'Guide the sapphire through three glass mazes. Each light earns 10 points. Collect them all to open the portal, then pass through for 100 points.'
  ),
  text(
    'Svep eller styr med piltangenterna eller WASD. Safiren glider tills den når en vägg. Välj riktning strax före en korsning för att svänga.',
    'Sveip eller styr med piltastene eller WASD. Safiren glir til den treffer en vegg. Velg retning like før et kryss for å svinge.',
    'Swipe or steer with the arrows or WASD. The sapphire glides until it hits a wall. Choose a direction just before a junction to turn.'
  ),
  text(
    `Du förlorar ett liv om en vakt når dig. Tryck på Frys eller mellanslag för att passera vakterna säkert i ${FREEZE} sekunder. Efter ${COOLDOWN} sekunder kan du frysa dem igen.`,
    `Du mister et liv hvis en vakt når deg. Trykk på Frys eller mellomrom for å passere vaktene trygt i ${FREEZE} sekunder. Etter ${COOLDOWN} sekunder kan du fryse dem igjen.`,
    `You lose a life if a guard catches you. Press Freeze or Space to pass safely for ${FREEZE} seconds. Freeze recharges ${COOLDOWN} seconds after activation.`
  ),
  text('Pausa med Esc. Spelet sparas automatiskt.', 'Ta pause med Esc. Spillet lagres automatisk.', 'Press Esc to pause. Progress saves automatically.'),
]);

const storage = '3df-lumen-v1';
const saved = read(storage);
let game = Lumen.fromJSON(saved?.game);
let best = Math.max(game?.score ?? 0, Number.isSafeInteger(saved?.best) ? saved.best : 0);
const canvas = $('view'), panel = $('state');
const touch = matchMedia('(pointer:coarse), (max-width:850px)');
let board, animation, previous, swipe, mode = 'menu', lostLife = false;

function finished() {
  return game.state === 'won' || game.state === 'over';
}

function persist() {
  save(storage, { best, game: finished() ? null : game });
}

function menu() {
  mode = 'menu';
  panel.close();
  document.body.classList.remove('playing', 'paused');
  $('start').hidden = false;
  $('match').hidden = true;
  $('resume').hidden = !game || finished();
  $('best').textContent = best;
  board.show(new Lumen(), true);
}

function play(fresh) {
  if (mode === 'playing') return;
  if (fresh) {
    game = new Lumen();
    lostLife = false;
  }
  if (!game || finished()) return;
  mode = 'playing';
  panel.close();
  $('start').hidden = true;
  $('match').hidden = false;
  document.body.classList.remove('paused');
  document.body.classList.add('playing');
  canvas.focus({ preventScroll: true });
  audio.setActive(true);
  if (fresh) audio.cue('start');
  render();
  persist();
  previous = performance.now();
  animation = requestAnimationFrame(frame);
}

function stop(reason) {
  if (mode !== 'playing') return;
  mode = reason;
  cancelAnimationFrame(animation);
  swipe = null;
  audio.setActive(false);
  persist();
  document.body.classList.toggle('paused', !finished());
  if (mode === 'help') return;
  $('status').textContent = finished() ? words[game.state] : t('pause');
  $('summary').textContent = words.score + ' ' + game.score + ' · ' + t('record') + ' ' + best;
  $('continue').hidden = finished();
  panel.showModal();
}

function hint() {
  if (game.state === 'ready') {
    if (lostLife) return text('Ett liv förlorat · Välj riktning', 'Ett liv tapt · Velg retning', 'Life lost · Choose a direction');
    return touch.matches
      ? text('Svep för att starta', 'Sveip for å starte', 'Swipe to start')
      : text('Styr med piltangenterna eller WASD', 'Styr med piltastene eller WASD', 'Steer with the arrows or WASD');
  }
  if (!game.lights.size) return text('Portalen är öppen!', 'Portalen er åpen!', 'The portal is open!');
  if (game.freezeLeft > 0) return text('Vakterna är frusna', 'Vaktene står stille', 'Guards frozen');
  if (game.cooldown > 0) return text('Undvik vakterna medan Frys laddas', 'Unngå vaktene mens Frys lades', 'Avoid guards while Freeze recharges');
  return touch.matches
    ? text('Frys vakterna för att passera', 'Frys vaktene for å passere', 'Freeze guards to slip past')
    : text('Mellanslag fryser vakterna · Esc paus', 'Mellomrom fryser vaktene · Esc pause', 'Space to freeze guards · Esc to pause');
}

function update(id, value) {
  const node = $(id);
  if (node.textContent !== String(value)) node.textContent = value;
}

const cues = { light: 'collect', freeze: 'checkpoint', hit: 'fall', open: 'checkpoint', level: 'portal', won: 'portal', over: 'fall' };
function render() {
  const events = game.events.splice(0);
  board.show(game, false, events);
  if (events.includes('hit')) lostLife = true;
  if (game.state !== 'ready') lostLife = false;
  best = Math.max(best, game.score);
  update('level', game.level);
  update('score', game.score);
  update('lives', game.lives);
  update('lights', game.lights.size);
  update('notice', hint());
  const remaining = Math.ceil(game.cooldown);
  update('counter', remaining > 0 ? remaining + ' s' : words.freeze);
  const disabled = remaining > 0 || game.state !== 'running';
  if ($('freeze').disabled !== disabled) $('freeze').disabled = disabled;
  if (!events.length) return;
  audio.cue(cues[events.at(-1)]);
  audio.update(game.freezeLeft ? 0 : 1 - game.lights.size / game.totalLights, game.level - 1);
  if (finished()) stop('result');
  else persist();
}

function frame(now) {
  if (mode !== 'playing') return;
  game.tick(Math.max(0, Math.min(0.15, (now - previous) / 1000)));
  previous = now;
  render();
  if (mode === 'playing') animation = requestAnimationFrame(frame);
}

$('play').onclick = $('restart').onclick = () => play(true);
$('resume').onclick = $('continue').onclick = () => play(false);
$('pause').onclick = () => stop('pause');
$('menu').onclick = menu;
panel.oncancel = event => {
  event.preventDefault();
  if (finished()) menu();
  else play(false);
};
$('help').addEventListener('click', () => stop('help'));
help.addEventListener('close', () => {
  if (mode === 'help') play(false);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stop('pause'); });
addEventListener('pagehide', () => stop('pause'));
addEventListener('blur', () => stop('pause'));

const directions = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const keys = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'freeze',
};
function act(action) {
  if (mode !== 'playing') return;
  if (action === 'freeze') game.freeze();
  else game.steer(...directions[action]);
  render();
}
// Use pointerdown for Freeze as well as steering. A second touch can
// activate it while the first finger is still steering the sapphire.
$('freeze').dataset.act = 'freeze';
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
  if (!event.repeat) act(keys[event.code]);
});

for (const button of document.querySelectorAll('button[data-act]')) {
  button.onpointerdown = event => {
    if (event.button !== 0) return;
    event.preventDefault();
    act(button.dataset.act);
  };
  button.onclick = event => { if (event.detail === 0) act(button.dataset.act); };
}

// Reset the origin after each turn so one continuous swipe can steer through a junction.
canvas.onpointerdown = event => {
  if (mode !== 'playing' || swipe || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
};
canvas.onpointermove = event => {
  if (event.pointerId !== swipe?.id) return;
  const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
  swipe.x = event.clientX;
  swipe.y = event.clientY;
  if (Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? 'right' : 'left');
  else act(dy > 0 ? 'down' : 'up');
};
canvas.onpointerup = event => {
  if (event.pointerId !== swipe?.id) return;
  canvas.onpointermove(event);
  swipe = null;
};
canvas.onlostpointercapture = event => {
  if (event.pointerId === swipe?.id) swipe = null;
};

try {
  board = new MazeBoard();
} catch (error) {
  console.error(error);
  rendererError();
}
if (board) menu();
