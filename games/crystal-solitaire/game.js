import { $, audio, init, read, rendererError, save, text } from '../shared/interface.js';
import { SolitaireBoard } from './board.js';
import { Solitaire, suit, rank } from './rules.js';

const w = text({
  board:'Harpan', rules:'Så spelar du Harpan', draw:'Kort i taget', one:'Ett kort', three:'Tre kort',
  time:'Tid', moves:'Drag', best:'Bästa', fewest:'Minst antal drag', newBest:'Nytt personbästa!',
  undo:'Ångra', hint:'Tips', finish:'Slutför', pause:'Paus', menu:'Meny', won:'Patiensen gick ut!',
  ready:'Välj ett kort och sedan en plats.', finishing:'Lägger upp de sista korten…',
  available:'Alla kort kan läggas upp.', none:'Inga tips kvar. Prova att ångra ett drag.',
  recycle:'Vänd högen och börja om.', stock:'Dra kort ur talongen.',
  cards:['spader','hjärter','klöver','ruter'], ranks:{1:'ess',11:'knekt',12:'dam',13:'kung'},
  target:(card,to)=>'Flytta '+card+(to<6 ? ' till grundhögen.' : ' till kolumn '+(to-5)+'.'),
  total:n=>n+' drag',
  instructions:[
    'I Harpan ska du få upp alla kort i de fyra grundhögarna. Börja med ess och bygg uppåt till kung i samma svit.',
    'I de sju kolumnerna lägger du kort i fallande ordning. Växla mellan blått och guld. Du kan flytta en hel följd. Bara en kung, ensam eller med sin följd, får läggas i en tom kolumn.',
    'Tryck på talongen för att vända ett eller tre kort. Du kan spela det översta öppna kortet. När talongen är tom kan du vända högen igen.',
    'Välj ett kort och sedan dess plats. Tryck på samma kort två gånger för ett snabbdrag. När alla kort i kolumnerna är öppna och talongen är slut kan du slutföra automatiskt.',
    'Byt hög med vänster och höger pil. Välj ett kort i kolumnen med uppåt och nedåt. Bekräfta med Enter eller mellanslag. Esc pausar spelet.',
    'Spelet sparas på enheten. Ditt bästa resultat är det lägsta antalet drag i en vunnen omgång. Ett och tre kort har separata rekord.',
  ],
},{
  board:'Kabalbrett', rules:'Slik spiller du kabal', draw:'Kort om gangen', one:'Ett kort', three:'Tre kort',
  time:'Tid', moves:'Trekk', best:'Beste', fewest:'Færrest trekk', newBest:'Ny personlig rekord!',
  undo:'Angre', hint:'Hint', finish:'Fullfør', pause:'Pause', menu:'Meny', won:'Kabalen gikk opp!',
  ready:'Velg et kort og så en plass.', finishing:'Legger opp de siste kortene…',
  available:'Alle kortene kan legges opp.', none:'Ingen flere hint. Prøv å angre et trekk.',
  recycle:'Snu bunken og begynn på nytt.', stock:'Trekk kort fra bunken.',
  cards:['spar','hjerter','kløver','ruter'], ranks:{1:'ess',11:'knekt',12:'dame',13:'konge'},
  target:(card,to)=>'Flytt '+card+(to<6 ? ' til grunnbunken.' : ' til kolonne '+(to-5)+'.'),
  total:n=>n+' trekk',
  instructions:[
    'Få alle kortene opp i de fire grunnbunkene. Start med ess og bygg oppover til konge i samme sort.',
    'I de sju kolonnene legger du kort i synkende rekkefølge. Veksle mellom blått og gull. Du kan flytte en hel rekke. Bare en konge, alene eller med rekken sin, kan legges i en tom kolonne.',
    'Trykk på trekkbunken for å snu ett eller tre kort. Du kan spille det øverste åpne kortet. Når trekkbunken er tom, kan du snu bunken igjen.',
    'Velg et kort og så plassen det skal til. Trykk to ganger på samme kort for et raskt trekk. Når alle kortene i kolonnene er åpne og trekkbunken er tom, kan du fullføre automatisk.',
    'Bytt bunke med venstre og høyre pil. Velg kort i kolonnen med opp og ned. Bekreft med Enter eller mellomrom. Esc setter spillet på pause.',
    'Spillet lagres på enheten. Din personlige rekord er færrest trekk i en vunnet runde. Ett og tre kort har hver sin rekord.',
  ],
},{
  board:'Klondike board', rules:'How to play Klondike', draw:'Cards per draw', one:'One card', three:'Three cards',
  time:'Time', moves:'Moves', best:'Best', fewest:'Fewest moves', newBest:'New personal best!',
  undo:'Undo', hint:'Hint', finish:'Finish', pause:'Pause', menu:'Menu', won:'You won!',
  ready:'Choose a card, then its destination.', finishing:'Moving the last cards…',
  available:'All cards can move to the foundations.', none:'No hints left. Try undoing a move.',
  recycle:'Turn the pile over to start again.', stock:'Draw from the stock.',
  cards:['spades','hearts','clubs','diamonds'], ranks:{1:'ace',11:'jack',12:'queen',13:'king'},
  target:(card,to)=>'Move the '+card+(to<6 ? ' to its foundation.' : ' to column '+(to-5)+'.'),
  total:n=>n+' moves',
  instructions:[
    'Move all the cards to the four foundations. Start each suit with its ace and build up to the king.',
    'Build down across the seven columns, alternating blue and gold. You can move an entire sequence. Only a king, alone or with its sequence, can fill an empty column.',
    'Tap the stock to turn over one or three cards. You can play the top face-up card. When the stock runs out, tap it again to turn the pile over.',
    'Choose a card and its destination. Tap the same card twice for a quick move. When the stock and waste are empty and all cards are face up, you can finish automatically.',
    'Use left and right to change piles and up and down to select a card in a column. Confirm with Enter or Space. Esc pauses the game.',
    'The game is saved on this device. Your best is the fewest moves in a win. Draw one and draw three have separate records.',
  ],
});

const key = '3df-crystal-solitaire-v1';
const rules = init(w,w.instructions);
const canvas = $('view'), dialog = $('state');
const best = {};
for (const n of [1,3]) {
  const score = read(key+'-best-'+n);
  if (Number.isSafeInteger(score) && score>0) best[n] = score;
}
let view, game, choice = 1, playing = false, elapsed = 0;
let since = null, clock, automatic = null;
try {
  const data = read(key);
  const restored = data && Solitaire.fromJSON(data.game);
  if (restored && !restored.won) {
    game = restored;
    choice = game.drawCount;
    if (Number.isFinite(data.elapsed) && data.elapsed>=0) elapsed = data.elapsed;
  }
} catch {} // A damaged save should still allow a new deal.

function format(ms) {
  const seconds = Math.floor(ms/1000);
  return [Math.floor(seconds/60),seconds%60].map(n => String(n).padStart(2,'0')).join(':');
}
const duration = () => elapsed+(since===null ? 0 : performance.now()-since);
function tick() { $('time').textContent = format(duration()); }
function store() {
  if (game && !game.won) save(key,{game,elapsed:duration()});
}
function freeze() {
  elapsed = duration();
  since = null;
  clearInterval(clock);
  clearTimeout(automatic);
  automatic = null;
  tick();
  store();
}
function running() {
  if (!playing || game.won || dialog.open || rules.open || document.hidden || since!==null) return;
  since = performance.now();
  clock = setInterval(tick,250);
  tick();
  refresh();
  canvas.focus({preventScroll:true});
}
function options() {
  for (const b of $('draw').children) b.setAttribute('aria-pressed',+b.dataset.draw===choice);
  $('record').textContent = best[choice] ?? '—';
}
function screen(active) {
  playing = active;
  $('start').hidden = active;
  $('match').hidden = !active;
  document.body.classList.toggle('playing',active);
  canvas.tabIndex = active ? 0 : -1;
}
function menu() {
  if (playing) freeze();
  dialog.close();
  screen(false);
  $('resume').hidden = !game || game.won;
  if (!$('resume').hidden) {
    $('savedMode').textContent = game.drawCount===1 ? w.one : w.three;
    $('resume').title = w.total(game.moves)+' · '+format(elapsed);
  }
  options();
  view.show(new Solitaire(),true);
}
function deal(resume) {
  dialog.close();
  if (resume) choice = game.drawCount;
  else {
    game = new Solitaire(choice);
    elapsed = 0;
  }
  audio.unlock();
  audio.cue('start');
  screen(true);
  $('best').textContent = best[choice] ?? '—';
  running();
  store();
}
function summary(won) {
  freeze();
  $('title').textContent = won ? w.won : w.pause;
  $('continue').hidden = won;
  $('again').hidden = !won;
  let details = format(elapsed)+' · '+w.total(game.moves);
  if (won) {
    save(key,null);
    if (!best[choice] || game.moves<best[choice]) {
      best[choice] = game.moves;
      $('best').textContent = game.moves;
      save(key+'-best-'+choice,game.moves);
      details += '\n'+w.newBest;
    }
    audio.cue('portal');
  }
  $('summary').textContent = details;
  dialog.showModal();
}
function pause() {
  if (playing && !game.won && !dialog.open && !rules.open) summary(false);
}
function refresh() {
  view.show(game,false);
  $('moves').textContent = game.moves;
  const canFinish = !game.won && !!game.auto();
  $('finish').hidden = !canFinish;
  $('finish').disabled = $('hint').disabled = automatic!==null;
  $('undo').disabled = !game.canUndo || automatic!==null;
  $('message').textContent = automatic!==null ? w.finishing : canFinish ? w.available : w.ready;
}

function apply({from,index,to}) {
  const success = from===0 ? game.draw() : game.move(from,index,to);
  if (!success) return false;
  // show() clears the suggestion and keeps the keyboard cursor on its pile.
  refresh();
  if (game.won) summary(true);
  else {
    store();
    audio.cue(from===0 ? 'click' : to<6 ? 'checkpoint' : 'collect');
  }
  return true;
}
function playerMove(move) {
  if (since===null || automatic!==null) return false;
  audio.unlock();
  return apply(move);
}
function finish() {
  if (since===null || automatic!==null || !game.auto()) return;
  audio.unlock();
  const step = () => {
    const move = game.auto();
    if (!move || !apply(move)) {
      automatic = null;
      refresh();
    } else if (!game.won) automatic = setTimeout(step,165);
  };
  automatic = setTimeout(step,120);
  refresh();
}
function describe(move) {
  if (!move) return w.none;
  if (move.from===0) return game.piles[0].length ? w.stock : w.recycle;
  const id = game.piles[move.from][move.index];
  const value = w.ranks[rank(id)] ?? rank(id);
  const family = w.cards[suit(id)];
  return w.target(text(family+' '+value,family+' '+value,value+' of '+family),move.to);
}

function bind() {
  for (const b of $('draw').children) b.onclick = () => {
    choice = +b.dataset.draw;
    options();
  };
  $('play').onclick = $('again').onclick = () => deal(false);
  $('resume').onclick = () => deal(true);
  $('menu').onclick = $('toMenu').onclick = menu;
  $('pause').onclick = pause;
  $('continue').onclick = () => { dialog.close(); running(); };
  $('finish').onclick = finish;
  $('hint').onclick = () => {
    const suggestion = game.hint();
    audio.unlock();
    audio.cue('click');
    view.hint(suggestion);
    $('message').textContent = describe(suggestion);
    canvas.focus({preventScroll:true});
  };
  $('undo').onclick = () => {
    if (!game.undo()) return;
    audio.unlock();
    audio.cue('click');
    refresh();
    store();
    canvas.focus({preventScroll:true});
  };
  $('help').addEventListener('click',() => { if (playing) freeze(); });
  rules.addEventListener('close',running);
  dialog.oncancel = event => {
    event.preventDefault();
    if (game.won) menu();
    else $('continue').click();
  };
  document.addEventListener('keydown',event => {
    if (event.key==='Escape' && !event.repeat && !rules.open && !dialog.open) {
      event.preventDefault();
      pause();
    }
  });
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) pause();
    else running();
  });
  addEventListener('pagehide',() => { if (playing) freeze(); });
  addEventListener('pageshow',running);
}

try { view = new SolitaireBoard(playerMove); } catch { rendererError(); }
if (view) { bind(); menu(); }
