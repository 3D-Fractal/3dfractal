import { occasionOn } from './calendar.js?v=1';

const messages = {
  christmas: {
    no: ['God jul!', 'En varm julehilsen fra oss i 3D Fractal.'],
    sv: ['God jul!', 'Varma hälsningar från oss på 3D Fractal.'],
    en: ['Merry Christmas!', 'Warm wishes from all of us at 3D Fractal.']
  },
  holidays: {
    no: ['God romjul!', 'Vi håper du får noen rolige dager.'],
    sv: ['God fortsättning!', 'Vi önskar dig några lugna mellandagar.'],
    en: ['Season’s greetings!', 'We hope you have time to unwind.']
  },
  newyear: {
    no: ['Godt nytt år!', 'Vi ønsker deg alt godt i {year}.'],
    sv: ['Gott nytt år!', 'Vi önskar dig ett riktigt fint {year}.'],
    en: ['Happy New Year!', 'Wishing you all the best for {year}.']
  },
  easter: {
    no: ['God påske!', 'Vi ønsker deg fine dager i vårsola.'],
    sv: ['Glad påsk!', 'Vi önskar dig fina dagar i vårsolen.'],
    en: ['Happy Easter!', 'Wishing you a peaceful Easter break.']
  },
  valborg: {
    sv: ['Glad valborg!', 'I kväll sjunger vi in våren.']
  },
  norway: {
    no: ['Gratulerer med dagen!', 'Vi ønsker deg en strålende 17. mai.']
  },
  sweden: {
    sv: ['Glad nationaldag!', 'Vi önskar dig en fin 6 juni.']
  },
  midsummer: {
    sv: ['Glad midsommar!', 'Njut av sommaren och de ljusa nätterna.']
  },
  sankthans: {
    no: ['God sankthans!', 'Vi ønsker deg en fin midtsommerkveld.']
  },
  halloween: {
    no: ['God halloween!', 'Vi ønsker deg en passe skummel kveld.'],
    sv: ['Glad halloween!', 'Vi önskar dig en lagom läskig kväll.'],
    en: ['Happy Halloween!', 'Wishing you a delightfully spooky evening.']
  },
  lucia: {
    no: ['God luciadag!', 'Vi sender litt lys i desembermørket.'],
    sv: ['Glad lucia!', 'Vi skickar lite ljus i decembermörkret.']
  }
};

const root = document.documentElement;
const greeting = document.querySelector('.greeting');
// Load the SVG as an image so WebKit resolves gradients inside the same document.
const illustration = new Image(96, 80);
illustration.alt = '';
greeting.prepend(illustration);
let midnight;
let current;

function refresh() {
  clearTimeout(midnight);
  const now = new Date();
  const lang = root.dataset.lang;
  const id = occasionOn(now, lang);
  const message = messages[id]?.[lang];
  const year = now.getFullYear() + (now.getMonth() === 11 ? 1 : 0);
  const key = message && lang + id + year;
  if (current !== key) {
    current = key;
    if (message) {
      greeting.querySelector('strong').textContent = message[0];
      greeting.querySelector('span').textContent = message[1].replace('{year}', year);
      illustration.src = 'icons/occasions.svg?v=1#' + id;
    }
    greeting.hidden = !message;
  }

  // The next local midnight may be 23 or 25 hours away on clock-change days.
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  midnight = setTimeout(refresh, tomorrow - now);
}

new MutationObserver(refresh).observe(root, { attributeFilter: ['data-lang'] });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
refresh();
