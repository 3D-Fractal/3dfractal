import { $, text, init, save, read, audio, icon, rendererError } from '../shared/interface.js';
import { levels, preview, trace, hint } from './rules.js';
import { Optics } from './board.js';

const words = {
  board: text('Optiskt spelbräde', 'Optisk spillebrett', 'Optical bench'),
  rules: text('Så spelar du', 'Slik spiller du', 'How to play'),
  objective: text(
    'Vrid speglar och prismor så att ljuset når alla gyllene kristaller samtidigt.',
    'Vri speil og prismer slik at lyset treffer alle de gylne krystallene samtidig.',
    'Turn mirrors and prisms to light up all the golden crystals at once.'
  ),
  progress: text('Klara banor', 'Fullførte baner', 'Levels solved'),
  levels: text('Välj bana', 'Velg bane', 'Choose level'),
  level: text('Bana', 'Bane', 'Level'),
  moves: text('Drag', 'Trekk', 'Moves'),
  targets: text('Tända', 'Tent', 'Lit'),
  undo: text('Ångra', 'Angre', 'Undo'),
  hint: text('Ledtråd', 'Hint', 'Hint'),
  next: text('Nästa bana', 'Neste bane', 'Next level'),
  complete: text('Alla banor klara!', 'Alle baner fullført!', 'All levels complete!'),
  rotate: text('Tryck på en spegel för att vrida den. Ljuset svänger 90°.',
    'Trykk på et speil for å vri det. Lyset svinger 90°.',
    'Tap a mirror to rotate it. The beam turns 90°.'),
  split: text('Ett prisma delar ljuset. En stråle fortsätter rakt fram, den andra svänger.',
    'Et prisme deler lyset. Én stråle fortsetter rett frem, den andre svinger.',
    'A prism splits the light. One beam continues straight and the other turns.'),
};
const names = [
  text('Första ljuset', 'Første lys', 'First light'),
  text('Omvägen', 'Omveien', 'Detour'),
  text('Tvillingstrålar', 'Tvillingstråler', 'Twin rays'),
  text('Eko', 'Ekko', 'Echo'),
  text('Spektrum', 'Spektrum', 'Spectrum'),
  text('Norrsken', 'Nordlys', 'Northern lights'),
  text('Återkast', 'Gjenskinn', 'Double reflection'),
  text('Korsande ljus', 'Kryssende lys', 'Crossed beams'),
  text('Ljusväven', 'Lysveven', 'Woven light'),
  text('Solkronan', 'Solkronen', 'Solar corona'),
];
const help = init(words, [
  words.objective, words.rotate, words.split,
  text('Alla färger fungerar. Strålar kan korsa varandra och stannar i en kristall.',
    'Alle farger virker. Strålene kan krysse hverandre og stopper i en krystall.',
    'Any colour works. Beams can cross and stop at the first crystal they reach.'),
  text('Välj med piltangenterna och vrid med mellanslag. U ångrar, R börjar om och Esc öppnar menyn.',
    'Velg med piltastene og vri med mellomrom. U angrer, R starter på nytt og Esc åpner menyen.',
    'Select with the arrow keys and rotate with Space. U undoes a turn, R resets and Esc opens the menu.'),
]);

const storage = '3df-refraction-v1';
const saved = read(storage);
const best = levels.map((_, i) => {
  const count = saved?.best?.[i];
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
});
let index = saved?.index;
let turns = saved?.turns;
if (!Number.isInteger(index) || !levels[index] || !Array.isArray(turns) ||
    !turns.every(i => Number.isInteger(i) && levels[index].optics[i])) {
  index = -1;
  turns = [];
}
const progress = () => best.filter(Boolean).length;
const number = i => String(i+1).padStart(2,'0');
const savedMask = () => turns.reduce((state,i) => state ^ (1 << i),0);
const canvas = $('view'), chooser = $('chooser');
let view, layout, path, mask, selected, suggested;

function menu() {
  layout = null;
  audio.setActive(false);
  document.body.classList.remove('playing','won');
  $('start').hidden = false;
  $('match').hidden = true;
  $('progress').textContent = progress() + ' / ' + levels.length;
  $('resume').hidden = index < 0 || trace(levels[index],savedMask()).won;
  canvas.style.cursor = 'default';
  view.select(-1);
  view.show(preview,0,trace(preview),true);
}

function start(next, resume = false) {
  chooser.close();
  index = next;
  layout = levels[index];
  if (!resume) turns = [];
  mask = savedMask();
  selected = 0;
  $('start').hidden = true;
  $('match').hidden = false;
  $('chapter').textContent = words.level + ' ' + number(index) + ' / ' + levels.length;
  $('name').textContent = names[index];
  document.body.classList.add('playing');
  audio.setActive(true);
  audio.cue('start');
  canvas.focus({ preventScroll:true });
  draw(true);
}

function instruction() {
  return index < 2 ? words.rotate : index === 2 ? words.split : words.objective;
}
function draw(snap = false) {
  const before = path?.hit.size || 0;
  path = trace(layout,mask);
  suggested = -1;
  if (path.won && (!best[index] || turns.length < best[index])) best[index] = turns.length;
  save(storage,{ best,index,turns });
  document.body.classList.toggle('won',path.won);
  $('moves').textContent = turns.length;
  $('lit').textContent = path.hit.size + ' / ' + layout.targets.length;
  $('reset').disabled = $('undo').disabled = !turns.length;
  $('undo').hidden = $('hint').hidden = path.won;
  $('next').hidden = !path.won;
  if (path.won) {
    $('notice').textContent = progress() === levels.length ? words.complete : text(
      'Alla kristaller lyser!', 'Alle krystallene lyser!', 'All crystals lit!');
    $('next').textContent = progress() === levels.length ? words.levels : words.next;
    canvas.style.cursor = 'default';
    if (!snap) audio.cue('portal');
  } else {
    $('notice').textContent = instruction();
    if (!snap) audio.cue(path.hit.size > before ? 'collect' : 'click');
  }
  view.show(layout,mask,path,false,snap);
  view.select(path.won ? -1 : selected);
}

function turn(i) {
  if (!layout || path.won || i < 0) return;
  selected = i;
  mask ^= 1 << i;
  turns.push(i);
  draw();
}
function undo() {
  if (!turns.length || path.won) return;
  selected = turns.pop();
  mask ^= 1 << selected;
  draw();
}
function choose() {
  $('list').replaceChildren();
  names.forEach((name,i) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.innerHTML = '<small>' + number(i) + '</small>' + name;
    if (best[i]) button.innerHTML += '<span>' + best[i] + icon('tick') + '</span>';
    button.onclick = () => start(i);
    item.append(button);
    $('list').append(item);
  });
  chooser.showModal();
}

$('levels').onclick = choose;
$('close').onclick = () => chooser.close();
$('play').onclick = () => start(Math.max(0,best.indexOf(0)));
$('resume').onclick = () => start(index,true);
$('menu').onclick = menu;
$('undo').onclick = undo;
$('reset').onclick = () => start(index);
$('next').onclick = () => {
  if (progress() === levels.length) choose();
  else start(index+1 < levels.length ? index+1 : best.indexOf(0));
};
$('hint').onclick = () => {
  selected = suggested = hint(layout,mask);
  view.select(selected,true);
  $('notice').textContent = text('Vrid delen med guldringen.', 'Vri delen med gullringen.', 'Turn the piece marked in gold.');
  canvas.focus({ preventScroll:true });
};
canvas.onclick = event => {
  if (layout && !path.won) turn(view.pick(event));
};
canvas.onpointermove = event => {
  if (!layout || path.won || event.pointerType === 'touch') return;
  const hover = view.pick(event);
  canvas.style.cursor = hover < 0 ? 'default' : 'pointer';
  if (suggested === -1 && hover >= 0 && selected !== hover) {
    selected = hover;
    view.select(selected);
  }
};
canvas.onpointerleave = () => {
  if (layout && !path.won) view.select(selected,suggested !== -1);
};
addEventListener('keydown', event => {
  if (!layout || chooser.open || help.open || event.ctrlKey || event.altKey || event.metaKey) return;
  const key = event.code;
  if (event.target.closest('button') && (key === 'Space' || key === 'Enter')) return;
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Enter','KeyR','KeyU','Escape'].includes(key)) return;
  event.preventDefault();
  if (event.repeat) return;
  if (key === 'Escape') return menu();
  if (key === 'KeyR') return start(index);
  if (path.won) {
    if (key === 'Space' || key === 'Enter') $('next').click();
    return;
  }
  if (key === 'KeyU') return undo();
  if (key === 'Space' || key === 'Enter') return turn(selected);
  const count = layout.optics.length;
  selected = (selected + (key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1) + count) % count;
  if (suggested !== -1) $('notice').textContent = instruction();
  suggested = -1;
  canvas.focus({ preventScroll:true });
  view.select(selected);
});
document.addEventListener('visibilitychange', () => audio.setActive(!!layout && !document.hidden));

try {
  view = new Optics();
} catch (error) {
  console.error(error);
  rendererError();
}
if (view) menu();
