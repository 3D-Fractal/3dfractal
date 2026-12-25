import { lang, t } from './3d-fractal/language.js';
import { $, text, icon, linkTheme } from './shared/interface.js';

document.documentElement.lang = lang === 'no' ? 'nb' : lang;
const heading = text('Spel','Spill','Games');
document.querySelector('h1').textContent = heading;
document.title = heading + ' · 3D Fractal';
document.querySelector('meta[name=description]').content = text(
  'Spela Fractal Explorer, Crystal Chess, Refraction, Infinity Pinball, Lumen, Go, Prisma och Crystal Solitaire direkt i webbläsaren.',
  'Spill Fractal Explorer, Crystal Chess, Refraction, Infinity Pinball, Lumen, Go, Prisma og Crystal Solitaire rett i nettleseren.',
  'Play Fractal Explorer, Crystal Chess, Refraction, Infinity Pinball, Lumen, Go, Prisma and Crystal Solitaire in your browser.'
);
$('home').innerHTML = icon('back') + '<span>' + t('products') + '</span>';
$('home').setAttribute('aria-label',t('products'));
const genres = {
  '3d-fractal': t('adventure'),
  'crystal-chess': text('Schack','Sjakk','Chess'),
  refraction: text('Ljuspussel','Lyspuslespill','Light puzzle'),
  'infinity-pinball': text('Flipper','Flipperspill','Pinball'),
  lumen: text('Labyrint','Labyrint','Maze'),
  go: text('Strategi','Strategi','Strategy'),
  prisma: text('Pussel','Puslespill','Puzzle'),
  'crystal-solitaire': text('Harpan','Kabal','Klondike'),
};
for (const card of document.querySelectorAll('.tile')) {
  card.querySelector('small').textContent = genres[card.id];
  card.querySelector('i').innerHTML = icon('play');
}
linkTheme(document.querySelectorAll('a'));
const menu = $('language');
menu.value = lang;
menu.setAttribute('aria-label', text('Språk','Språk','Language'));
menu.after(document.createRange().createContextualFragment(icon('down')));
menu.onchange = () => {
  const url = new URL(location.href);
  url.searchParams.set('lang', menu.value);
  try { localStorage.setItem('3df-lang', menu.value); } catch {}
  location.assign(url);
};
