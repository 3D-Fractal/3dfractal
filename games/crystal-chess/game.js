import { $, audio, init, read, rendererError, save, text } from '../shared/interface.js';
import { Chess, notation, name } from './rules.js';
import { chooseMove } from './opponent.js';
import { ChessBoard } from './board.js';

const w = text({
  board:'Schackbräde', ai:'Mot datorn', local:'Två spelare', colour:'Din färg', white:'Vit', blue:'Blå',
  undo:'Ångra', flip:'Vänd', menu:'Meny', last:'Senaste drag', promote:'Välj en pjäs',
  pieces:['Tom ruta','Bonde','Springare','Löpare','Torn','Dam','Kung'],
  turn:n=>n+' vid draget', win:n=>n+' vinner', thinking:'Datorn tänker…', check:'Schack!',
  pick:'Välj en pjäs och sedan en markerad ruta.', target:'Välj en markerad ruta.', draw:'Remi',
  blocked:'Pjäsen har inga lagliga drag.', mate:'Schackmatt.', stalemate:'Patt. Inga lagliga drag.',
  repetition:'Samma ställning tre gånger.', fifty:'50 drag utan bondedrag eller slag.',
  material:'Ingen kan sätta matt.', rules:'Så spelar du Crystal Chess',
  instructions:[
    'Vit börjar. Safirblå pjäser spelar som svart. Spela mot datorn eller turas om på samma skärm.',
    'Välj en pjäs och en markerad ruta, eller dra pjäsen. Använd piltangenterna och Enter med tangentbordet. Esc öppnar menyn. Partiet sparas på den här enheten.',
    'Kungen går ett steg. Damen går rakt eller diagonalt, tornet rakt och löparen diagonalt. Springaren hoppar två steg åt ett håll och ett åt sidan.',
    'Bonden går ett steg framåt, eller två från startrutan. Den slår snett framåt. En passant är möjligt direkt efter ett dubbelt steg. Välj en ny pjäs när bonden når sista raden.',
    'För rockad flyttar du kungen två rutor mot tornet. Kungen och tornet måste stå orörda med fria rutor emellan. Kungen får inte vara i schack, passera eller landa på en hotad ruta.',
    'Schackmatt vinner. Spelet dömer automatiskt remi vid patt, otillräckligt material, trefaldig upprepning eller 50 drag per sida utan bondedrag eller slag.',
  ],
},{
  board:'Sjakkbrett', ai:'Mot maskinen', local:'To spillere', colour:'Din farge', white:'Hvit', blue:'Blå',
  undo:'Angre', flip:'Snu', menu:'Meny', last:'Siste trekk', promote:'Velg en brikke',
  pieces:['Tomt felt','Bonde','Springer','Løper','Tårn','Dronning','Konge'],
  turn:n=>n+' i trekket', win:n=>n+' vinner', thinking:'Maskinen tenker…', check:'Sjakk!',
  pick:'Velg en brikke og så et markert felt.', target:'Velg et markert felt.', draw:'Remis',
  blocked:'Brikken har ingen lovlige trekk.', mate:'Sjakkmatt.', stalemate:'Patt. Ingen lovlige trekk.',
  repetition:'Samme stilling tre ganger.', fifty:'50 trekk uten bondetrekk eller slag.',
  material:'Ingen kan sette matt.', rules:'Slik spiller du Crystal Chess',
  instructions:[
    'Hvit begynner. Safirblå brikker spiller som svart. Spill mot maskinen eller bytt på å spille på samme skjerm.',
    'Velg en brikke og et markert felt, eller dra brikken. Bruk piltastene og Enter på tastaturet. Esc åpner menyen. Partiet lagres på denne enheten.',
    'Kongen går ett felt. Dronningen går rett eller på skrå, tårnet rett og løperen på skrå. Springeren hopper to felt i én retning og ett til siden.',
    'Bonden går ett felt fremover, eller to fra startfeltet. Den slår på skrå fremover. En passant er mulig rett etter et dobbeltsteg. Velg en ny brikke når bonden når siste rad.',
    'For rokade flytter du kongen to felt mot tårnet. Ingen av dem kan ha flyttet før, og feltene imellom må være tomme. Kongen kan ikke stå i sjakk, gå over eller lande på et truet felt.',
    'Sjakkmatt vinner. Det blir automatisk remis ved patt, utilstrekkelig materiell, tre gjentakelser av samme stilling eller 50 trekk per side uten bondetrekk eller slag.',
  ],
},{
  board:'Chessboard', ai:'Vs computer', local:'Two players', colour:'Your colour', white:'White', blue:'Blue',
  undo:'Undo', flip:'Flip', menu:'Menu', last:'Last move', promote:'Promote pawn',
  pieces:['Empty','Pawn','Knight','Bishop','Rook','Queen','King'],
  turn:n=>n+' to move', win:n=>n+' wins', thinking:'Thinking…', check:'Check!',
  pick:'Select a piece, then a highlighted square.', target:'Choose a highlighted square.', draw:'Draw',
  blocked:'This piece has no legal moves.', mate:'Checkmate.', stalemate:'Stalemate. No legal moves.',
  repetition:'Threefold repetition.', fifty:'50 moves without pawn moves or captures.',
  material:'Insufficient material.', rules:'How to play Crystal Chess',
  instructions:[
    'White moves first. Sapphire blue pieces play as Black. Take on the computer or play a friend on the same screen.',
    'Tap a piece and a highlighted square, or drag the piece. Use the arrow keys and Enter on a keyboard. Esc opens the menu. The match is saved on this device.',
    'Kings move one square. Queens move straight or diagonally, rooks straight and bishops diagonally. Knights jump two squares in one direction and one to the side.',
    'Pawns advance one square, or two from their starting square, and capture diagonally forward. En passant is available immediately after a double step. Choose a new piece on reaching the last rank.',
    'To castle, move your king two squares towards the rook. Neither piece may have moved and the path must be clear. The king cannot castle out of, through or into check.',
    'Checkmate wins. Draws are automatic for stalemate, insufficient material, threefold repetition or 50 moves per player without a pawn move or capture.',
  ],
});

const rules = init(w,w.instructions);
const promotion = $('promotion'), canvas = $('view');
const key = '3df-crystal-chess-v1';
const colour = side => side===1 ? w.white : w.blue;
const demo = new Chess('2r2k2/p4p1p/3b2p1/1n2q3/3P1N2/1PQ3P1/P4B1P/R3K3 w - - 0 1');
let board, game, playing = false, selected = -1, cursor = -1;
let mode = 'ai', human = 1, side = 1, worker, timer, choices, drag;
try {
  const stored = read(key);
  if (stored && ['ai','local'].includes(stored.mode) && [1,-1].includes(stored.human)) {
    game = Chess.fromJSON(stored.moves);
    mode = stored.mode;
    human = stored.human;
    side = stored.side===-1 ? -1 : 1;
  }
} catch {} // Corrupt saves cannot block starting a fresh match.
let nextMode = mode, nextHuman = human;
const thinking = () => playing && !game.result && mode==='ai' && game.turn!==human;
const ready = () => playing && !game.result && !thinking() && !rules.open && !promotion.open;

function options() {
  for (const b of $('mode').children) b.setAttribute('aria-pressed',b.dataset.mode===nextMode);
  for (const b of $('side').children) b.setAttribute('aria-pressed',+b.dataset.side===nextHuman);
  $('colours').hidden = nextMode==='local';
}
function stop() {
  clearTimeout(timer);
  worker?.terminate();
  worker = null;
}
function schedule() {
  stop();
  if (!thinking() || rules.open || document.hidden) return;
  const position = game.position;
  function reply(code) {
    if (thinking() && !rules.open && !document.hidden && game.position===position) move(code);
  }
  timer = setTimeout(() => {
    const fallback = () => reply(chooseMove(position,115));
    try {
      worker = new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
      worker.onmessage = event => reply(event.data);
      worker.onerror = fallback;
      worker.postMessage(position);
    } catch { fallback(); }
  },260);
}
function display(active) {
  playing = active;
  $('start').hidden = active;
  $('match').hidden = !active;
  document.body.classList.toggle('playing',active);
  canvas.tabIndex = active ? 0 : -1;
}
function menu() {
  stop();
  display(false);
  $('resume').hidden = !game?.last || !!game.result;
  options();
  board.show(demo,true);
}
function start(resume) {
  if (!resume) {
    game = new Chess();
    mode = nextMode;
    human = mode==='ai' ? nextHuman : 1;
    side = human;
  } else {
    nextMode = mode;
    nextHuman = human;
  }
  display(true);
  audio.unlock();
  audio.cue('start');
  refresh();
  canvas.focus({preventScroll:true});
}
function store() {
  save(key,game.result || !game.last ? null : {moves:game,mode,human,side});
}
function announce() {
  $('status').textContent = game.result==='mate' ? w.win(colour(-game.turn))
    : game.result ? w.draw : thinking() ? w.thinking : w.turn(colour(game.turn));
  const hint = selected<0 ? w.pick : game.moves.some(m => m.from===selected) ? w.target : w.blocked;
  $('message').textContent = game.result ? w[game.result]
    : (game.check ? w.check+' ' : '') + (thinking() ? colour(game.turn) : hint);
}
function refresh() {
  cursor = selected = -1;
  drag = null;
  announce();
  const last = game.last;
  $('last').textContent = last ? name(last.from)+' → '+name(last.to) : '—';
  $('undo').disabled = !last || (mode==='ai' && human===-1 && game.stack.length===1);
  $('again').hidden = !game.result;
  $('flip').hidden = !!game.result;
  board.show(game,false,side);
  store();
  schedule();
}
function move(code) {
  if (!game.play(code)) return;
  audio.cue(game.result ? 'portal' : game.check ? 'checkpoint' : 'collect');
  refresh();
}
function select(i) {
  if (i<0 || !ready()) return;
  audio.unlock();
  choices = game.moves.filter(m => m.from===selected && m.to===i);
  if (choices.length>1) {
    promotion.returnValue = '';
    promotion.showModal();
    return;
  }
  if (choices.length===1) return move(notation(choices[0]));
  selected = i!==selected && game.board[i]*game.turn>0 ? i : -1;
  if (selected>=0) audio.cue('click');
  announce();
  board.show(game,false,side,selected,cursor);
}
function hover(i) {
  if (!ready() || i===cursor) return;
  cursor = i;
  const piece = game.board[i];
  $('focusCell').textContent = i<0 ? '' : name(i)+' '+(piece ? colour(Math.sign(piece))+' ' : '')+w.pieces[Math.abs(piece)];
  board.show(game,false,side,selected,cursor);
}

function bind() {
  for (const b of $('mode').children) b.onclick = () => { nextMode = b.dataset.mode; options(); };
  for (const b of $('side').children) b.onclick = () => { nextHuman = +b.dataset.side; options(); };
  $('play').onclick = $('again').onclick = () => start(false);
  $('resume').onclick = () => start(true);
  $('menu').onclick = menu;
  $('undo').onclick = () => {
    if (!game.undo()) return;
    if (mode==='ai' && game.turn!==human) game.undo();
    refresh();
    canvas.focus({preventScroll:true});
  };
  $('flip').onclick = () => {
    side = -side;
    board.show(game,false,side,selected);
    store();
    canvas.focus({preventScroll:true});
  };
  for (const b of promotion.querySelectorAll('form button')) b.textContent = w.pieces[+b.value];
  $('cancel').onclick = () => promotion.close('');
  promotion.onclose = () => {
    const pick = choices.find(m => m.promotion===+promotion.returnValue);
    if (pick) move(notation(pick));
  };
  canvas.onpointerdown = event => {
    if (!ready() || !event.isPrimary || event.button!==0) return;
    const from = board.pick(event,selected<0);
    if (from<0) return;
    canvas.setPointerCapture(event.pointerId);
    const own = game.board[from]*game.turn>0;
    drag = {id:event.pointerId,from,own,already:selected===from,x:event.clientX,y:event.clientY};
    if (own && !drag.already) select(from);
  };
  canvas.onpointermove = event => {
    if (ready() && event.isPrimary) hover(board.pick(event));
  };
  canvas.onpointerup = event => {
    if (drag?.id!==event.pointerId) return;
    const tap = Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<7;
    const to = tap ? drag.from : board.pick(event);
    if (!drag.own || drag.from!==to || drag.already) select(to);
    drag = null;
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onpointerleave = () => hover(-1);
  canvas.onkeydown = event => {
    if (!ready() || event.altKey || event.ctrlKey || event.metaKey) return;
    const i = cursor>=0 ? cursor : selected>=0 ? selected : game.turn>0 ? 12 : 52;
    const offset = {ArrowLeft:-1,ArrowRight:1,ArrowUp:8,ArrowDown:-8}[event.key];
    if (offset) {
      const next = i+offset*side;
      if (next>=0 && next<64 && Math.abs(next%8-i%8)<=1) hover(next);
    } else if (event.key==='Enter' || event.key===' ') {
      if (!event.repeat) { hover(i); select(i); }
    } else return;
    event.preventDefault();
  };
  document.addEventListener('keydown',event => {
    if (event.key==='Escape' && playing && !rules.open && !promotion.open) menu();
  });
  document.addEventListener('visibilitychange',schedule);
  rules.addEventListener('close',schedule);
}

try { board = new ChessBoard(); } catch { rendererError(); }
if (board) { bind(); menu(); }
