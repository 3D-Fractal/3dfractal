import { $, audio, init, read, rendererError, save, text } from '../shared/interface.js';
import { Go, chooseMove } from './rules.js';
import { GoBoard } from './board.js';

const words = text({
  rules: 'Så spelar du Go', board: 'Go-bräde', size: 'Brädstorlek', ai: 'Mot datorn',
  local: 'Två spelare', blue: 'Blå', white: 'Vit', pass: 'Passa', undo: 'Ångra',
  finish: 'Godkänn', continue: 'Spela vidare', menu: 'Meny', captures: 'Fångar', points: 'Poäng',
  human: 'Din tur', thinking: 'Datorn tänker', turn: name => name + ' spelar',
  hint: 'Välj en ledig korsning.', passed: name => name + ' passar.',
  caught: (name, n) => name + ' tog ' + n + (n === 1 ? ' sten.' : ' stenar.'),
  occupied: 'Här ligger redan en sten.', suicide: 'Gruppen skulle sakna friheter.',
  ko: 'Draget skulle upprepa en tidigare ställning.',
  scoring: 'Poängräkning', mark: 'Markera döda grupper och godkänn.',
  wins: name => name + ' vinner', margin: n => 'Segermarginal ' + n + ' poäng.',
  instructions: [
    'Försök omringa så mycket av brädet som möjligt. Blå börjar. Mot datorn spelar du blått.',
    'Lägg en sten på en ledig korsning. Stenar av samma färg som sitter ihop vågrätt eller lodrätt bildar en grupp.',
    'Tomma korsningar intill gruppen är dess friheter. Fyll motståndarens sista frihet för att fånga hela gruppen. Efter en eventuell fångst måste din egen grupp ha en frihet kvar.',
    'Ett drag får inte återskapa en tidigare ställning. Du kan i stället passa.',
    'Efter två pass i rad markerar ni döda grupper. Tryck på gruppen igen för att ångra. Om ni inte är överens kan ni spela vidare.',
    'Varje levande sten och varje tom korsning som bara din färg omger ger en poäng. Vit får 6,5 extra poäng i komi. Fångar ger inga extra poäng.',
    'Tryck på brädet eller använd piltangenterna och Enter. Esc öppnar menyn. Partiet sparas på enheten.',
  ],
}, {
  rules: 'Slik spiller du Go', board: 'Go-brett', size: 'Brettstørrelse', ai: 'Mot maskinen',
  local: 'To spillere', blue: 'Blå', white: 'Hvit', pass: 'Pass', undo: 'Angre',
  finish: 'Godkjenn', continue: 'Spill videre', menu: 'Meny', captures: 'Fanger', points: 'Poeng',
  human: 'Din tur', thinking: 'Maskinen tenker', turn: name => name + ' spiller',
  hint: 'Velg et ledig kryss.', passed: name => name + ' passer.',
  caught: (name, n) => name + ' tok ' + n + (n === 1 ? ' stein.' : ' steiner.'),
  occupied: 'Her ligger det allerede en stein.', suicide: 'Gruppen ville mistet alle frihetene.',
  ko: 'Trekket ville gjenskapt en tidligere stilling.',
  scoring: 'Opptelling', mark: 'Marker døde grupper og godkjenn.',
  wins: name => name + ' vinner', margin: n => 'Seiersmargin på ' + n + ' poeng.',
  instructions: [
    'Prøv å omringe så mye av brettet som mulig. Blå begynner. Mot maskinen spiller du blått.',
    'Legg en stein på et ledig kryss. Steiner av samme farge som henger sammen vannrett eller loddrett, danner en gruppe.',
    'Tomme kryss inntil gruppen er dens friheter. Fyll motstanderens siste frihet for å fange hele gruppen. Etter en eventuell fangst må din egen gruppe ha en frihet igjen.',
    'Et trekk kan ikke gjenskape en tidligere stilling. Du kan i stedet melde pass.',
    'Etter to pass på rad markerer dere døde grupper. Trykk på gruppen igjen for å angre. Er dere uenige, kan dere spille videre.',
    'Hver levende stein og hvert tomme kryss som bare din farge omringer, gir ett poeng. Hvit får 6,5 ekstra poeng i komi. Fanger gir ingen ekstra poeng.',
    'Trykk på brettet eller bruk piltastene og Enter. Esc åpner menyen. Partiet lagres på enheten.',
  ],
}, {
  rules: 'How to play Go', board: 'Go board', size: 'Board size', ai: 'Vs computer',
  local: 'Two players', blue: 'Blue', white: 'White', pass: 'Pass', undo: 'Undo',
  finish: 'Confirm', continue: 'Keep playing', menu: 'Menu', captures: 'Captures', points: 'Points',
  human: 'Your turn', thinking: 'Thinking…', turn: name => name + ' to play',
  hint: 'Choose an empty intersection.', passed: name => name + ' passed.',
  caught: (name, n) => name + ' captured ' + n + (n === 1 ? ' stone.' : ' stones.'),
  occupied: 'That intersection is occupied.', suicide: 'The group would have no liberties.',
  ko: 'That move would repeat an earlier position.',
  scoring: 'Scoring', mark: 'Mark dead groups, then confirm.',
  wins: name => name + ' wins', margin: n => 'Winning margin of ' + n + ' points.',
  instructions: [
    'Try to surround as much of the board as possible. Blue starts. You play Blue against the computer.',
    'Place a stone on an empty intersection. Stones of the same colour connected horizontally or vertically form a group.',
    'Empty intersections next to a group are its liberties. Fill its last liberty to capture the whole group. Your own group must have a liberty after any captures.',
    'A move cannot recreate an earlier position. You can pass instead.',
    'After two consecutive passes, select dead groups. Select a group again to unmark it. If you disagree, keep playing.',
    'Each living stone and each empty intersection surrounded only by your colour is worth one point. White gets 6.5 extra points as komi. Captures give no extra points.',
    'Tap the board or use the arrow keys and Enter. Esc opens the menu. The game is saved on this device.',
  ],
});

const rules = init(words, words.instructions);
const canvas = $('view');
const number = new Intl.NumberFormat(document.documentElement.lang);
const aimHint = text(
  'Håll och dra för att sikta. Släpp för att lägga stenen.',
  'Hold og dra for å sikte. Slipp for å legge steinen.',
  'Hold and drag to aim. Release to place a stone.'
);
const names = ['', words.blue, words.white];
const key = '3df-go-v1';
const stored = read(key);
let board, game, mode = 'ai';
try {
  if (stored && ['ai', 'local'].includes(stored.mode)) {
    game = Go.fromJSON(stored.game);
    mode = stored.mode;
  }
} catch {} // A damaged save should not prevent a new game.
let size = game?.size ?? 9, choice = mode;
let playing = false, cursor = -1, timer;

function demo() {
  const sample = new Go(size);
  const inset = (size - 9) / 2;
  const pattern = ['...WB....', '..WWB.B..', '.BB.WW...', '..B..BW..', '..WBB.WW.', '..WW.BB..', '...B.....'];
  pattern.forEach((row, y) => {
    for (let x = 0; x < row.length; x++)
      sample.board[(inset + y + 1) * size + inset + x] = '.BW'.indexOf(row[x]);
  });
  if (size > 9) {
    for (const x of [3, size - 4]) for (const y of [3, size - 4])
      sample.board[y * size + x] = x === y ? 1 : 2;
  }
  board.show(sample, true);
}

function options() {
  for (const b of $('size').children) b.setAttribute('aria-pressed', +b.dataset.size === size);
  for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.mode === choice);
}

function screen(preview) {
  playing = !preview;
  document.body.classList.toggle('playing', playing);
  $('start').hidden = playing;
  $('match').hidden = preview;
  canvas.tabIndex = preview ? -1 : 0;
}

function menu() {
  clearTimeout(timer);
  screen(true);
  $('resume').hidden = !game?.moves || game.phase === 'end';
  if (!$('resume').hidden) $('resume').title = words[mode] + ' · ' + game.size + ' × ' + game.size;
  options();
  demo();
}

function start(resume) {
  if (resume) {
    choice = mode;
    size = game.size;
  } else {
    mode = choice;
    game = new Go(size);
  }
  audio.unlock();
  audio.cue('start');
  screen(false);
  update();
  canvas.focus({ preventScroll: true });
}

const thinking = () => playing && mode === 'ai' && game.phase === 'play' && game.turn === 2;
const interactive = () => playing && !thinking() && game.phase !== 'end' && !rules.open;

function schedule() {
  clearTimeout(timer);
  if (!thinking() || rules.open || document.hidden) return;
  timer = setTimeout(() => {
    if (thinking() && !rules.open && !document.hidden) move(chooseMove(game));
  }, 460);
}

function update(message = '') {
  const play = game.phase === 'play', end = game.phase === 'end';
  const { black, white } = play ? {} : game.score();
  const active = play ? game.turn : end ? (black > white ? 1 : 2) : 0;
  $('status').textContent = end ? words.wins(names[active]) : !play ? words.scoring
    : mode === 'local' ? words.turn(names[active]) : thinking() ? words.thinking : words.human;
  const hint = size > 9 && matchMedia('(pointer:coarse)').matches ? aimHint : words.hint;
  $('message').textContent = end ? words.margin(number.format(Math.abs(black - white)))
    : !play ? words.mark : message || (game.passes ? words.passed(names[3 - game.turn]) : hint);
  $('countLabel').textContent = play ? words.captures : words.points;
  const points = play ? game.captures : [0, black, white];
  for (const p of [1, 2]) {
    $('player' + p).classList.toggle('active', p === active);
    $('points' + p).textContent = number.format(points[p]);
  }
  $('pass').hidden = $('undo').hidden = !play;
  $('pass').disabled = thinking();
  $('undo').disabled = !game.canUndo;
  $('continue').hidden = $('finish').hidden = game.phase !== 'scoring';
  $('again').hidden = !end;
  cursor = -1;
  board.show(game, false);
  save(key, end || !game.moves ? null : { mode, game });
  schedule();
}

function move(i) {
  const player = game.turn, before = game.captures[player];
  if (!(i === -1 ? game.pass() : game.play(i))) {
    $('message').textContent = words[game.error];
    return;
  }
  const count = game.captures[player] - before;
  audio.cue(count ? 'checkpoint' : i === -1 ? 'click' : 'collect');
  update(count ? words.caught(names[player], count) : '');
}

function select(i) {
  if (!interactive() || i < 0) return;
  audio.unlock();
  if (game.phase === 'play') move(i);
  else if (game.toggleDead(i)) {
    audio.cue('click');
    update();
  }
}

function hover(i) {
  if (!interactive() || i === cursor) return;
  cursor = i;
  board.show(game, false, cursor);
}

function bind() {
  for (const b of $('size').children) b.onclick = () => {
    if (size === +b.dataset.size) return;
    size = +b.dataset.size;
    options();
    demo();
  };
  for (const b of $('mode').children) b.onclick = () => {
    choice = b.dataset.mode;
    options();
  };
  $('play').onclick = $('again').onclick = () => start(false);
  $('resume').onclick = () => start(true);
  $('menu').onclick = menu;
  $('pass').onclick = () => {
    if (!interactive()) return;
    audio.unlock();
    move(-1);
  };
  $('undo').onclick = () => {
    if (!game.undo()) return;
    // Undo the reply and the human move together unless the AI is still thinking.
    if (mode === 'ai' && game.turn === 2) game.undo();
    update();
  };
  $('continue').onclick = () => {
    if (game.resume()) update();
  };
  $('finish').onclick = () => {
    if (!game.finish()) return;
    audio.unlock();
    audio.cue('portal');
    update();
  };
  // On dense boards, keep the candidate intersection visible above
  // the fingertip. Releasing outside the board cancels the placement.
  let pointer, release = -Infinity;
  canvas.addEventListener('pointerdown', e => {
    if (!interactive() || size === 9 || e.pointerType !== 'touch' || !e.isPrimary) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    board.magnify(e);
    hover(board.pick(e));
  });
  canvas.addEventListener('pointerup', e => {
    if (pointer !== e.pointerId) return;
    release = performance.now();
    select(board.pick(e));
  });
  canvas.addEventListener('lostpointercapture', e => {
    if (pointer !== e.pointerId) return;
    pointer = undefined;
    board.magnify(null);
    hover(-1);
  });
  canvas.addEventListener('click', e => {
    if (interactive() && performance.now()-release > 350) select(board.pick(e));
  });
  canvas.addEventListener('pointermove', e => {
    if (!interactive() || (e.pointerType === 'touch' && pointer !== e.pointerId)) return;
    if (pointer === e.pointerId) board.magnify(e);
    hover(board.pick(e));
  });
  canvas.addEventListener('pointerleave', () => hover(-1));
  canvas.addEventListener('keydown', e => {
    if (!interactive() || e.altKey || e.ctrlKey || e.metaKey) return;
    const i = cursor < 0 ? Math.floor(game.board.length / 2) : cursor;
    const x = i % size, y = Math.floor(i / size);
    const next = {
      ArrowLeft: x ? i - 1 : i, ArrowRight: x < size - 1 ? i + 1 : i,
      ArrowUp: y ? i - size : i, ArrowDown: y < size - 1 ? i + size : i,
    };
    if (Object.hasOwn(next, e.key)) hover(next[e.key]);
    else if (e.key === 'Enter' || e.key === ' ') {
      if (!e.repeat) select(i);
    } else return;
    e.preventDefault();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && playing && !rules.open) menu();
  });
  document.addEventListener('visibilitychange', schedule);
  rules.addEventListener('close', schedule);
}

try {
  board = new GoBoard();
} catch {
  rendererError();
}
if (board) {
  bind();
  menu();
}
