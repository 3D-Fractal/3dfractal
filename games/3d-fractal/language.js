// Keep the column order consistent with the language codes below.
const languages = ['sv', 'no', 'en'];

function selectedLanguage() {
  const requested = new URLSearchParams(globalThis.location?.search).get('lang');
  if (languages.includes(requested)) return requested;
  try {
    const saved = localStorage.getItem('3df-lang');
    if (languages.includes(saved)) return saved;
  } catch {}
  return 'sv';
}

export const lang = selectedLanguage();
const column = languages.indexOf(lang);
export const worlds = [
  ['Isvalvet', 'Safirdjupet', 'Guldspiralen', 'Kristallabyrinten', 'Oändligheten'],
  ['Ishvelvet', 'Safirdypet', 'Gullspiralen', 'Krystallabyrinten', 'Uendeligheten'],
  ['Ice Vault', 'Sapphire Depths', 'Golden Spiral', 'Crystal Maze', 'Infinity'],
][column];

const words = {
  home: ['Till spel', 'Til spill', 'Back to games'],
  products: ['Till produkter', 'Til produkter', 'Back to products'],
  play: ['Spela', 'Spill', 'Play'],
  explore: ['Utforska', 'Utforsk', 'Explore'],
  choose: ['Välj värld', 'Velg verden', 'Choose world'],
  settings: ['Inställningar', 'Innstillinger', 'Settings'],
  controls: ['Kontroller', 'Kontroller', 'Controls'],
  world: ['Värld', 'Verden', 'World'],
  sound: ['Ljud', 'Lyd', 'Sound'],
  theme: ['Tema', 'Tema', 'Theme'],
  light: ['Ljust', 'Lyst', 'Light'],
  dark: ['Mörkt', 'Mørkt', 'Dark'],
  full: ['Helskärm', 'Fullskjerm', 'Full screen'],
  close: ['Stäng', 'Lukk', 'Close'],
  pause: ['Paus', 'Pause', 'Pause'],
  resume: ['Fortsätt', 'Fortsett', 'Resume'],
  restart: ['Börja om', 'Start på nytt', 'Restart'],
  menu: ['Huvudmeny', 'Hovedmeny', 'Main menu'],
  modes: ['Spelläge', 'Spillmodus', 'Game mode'],
  adventure: ['Äventyr', 'Eventyr', 'Adventure'],
  time: ['Tidtagning', 'Tidsløp', 'Time trial'],
  endless: ['Endless', 'Endless', 'Endless'],
  fly: ['Utforskning', 'Utforskning', 'Exploration'],
  adventureHelp: ['Lås upp nya världar.', 'Lås opp nye verdener.', 'Unlock new worlds.'],
  timeHelp: ['Slå din bästa tid.', 'Slå din beste tid.', 'Beat your best time.'],
  endlessHelp: ['Rulla så långt du kan.', 'Rull så langt du kan.', 'Roll as far as you can.'],
  flyHelp: ['Flyg fritt i din egen takt.', 'Fly fritt i ditt eget tempo.', 'Fly at your own pace.'],
  graphics: ['Grafik', 'Grafikk', 'Graphics'],
  auto: ['Automatisk', 'Automatisk', 'Automatic'],
  low: ['Energisparläge', 'Strømsparing', 'Power saver'],
  high: ['Hög', 'Høy', 'High'],
  on: ['På', 'På', 'On'],
  off: ['Av', 'Av', 'Off'],
  motion: ['Minskad rörelse', 'Redusert bevegelse', 'Reduced motion'],
  sensitivity: ['Kamerakänslighet', 'Kamerafølsomhet', 'Camera sensitivity'],
  normal: ['Normal', 'Normal', 'Normal'],
  slow: ['Långsam', 'Langsom', 'Slow'],
  fast: ['Snabb', 'Rask', 'Fast'],
  record: ['Personbästa', 'Personlig rekord', 'Personal best'],
  checkpoint: ['Kontrollpunkt', 'Kontrollpunkt', 'Checkpoint'],
  fall: ['Tillbaka på banan', 'Tilbake på banen', 'Back on track'],
  goal: ['Banan klar', 'Banen er fullført', 'Level complete'],
  next: ['Nästa värld', 'Neste verden', 'Next world'],
  again: ['Spela igen', 'Spill igjen', 'Play again'],
  points: ['Energi', 'Energi', 'Energy'],
  complete: ['Alla världar avklarade', 'Alle verdener fullført', 'All worlds complete'],
  locked: ['Låst', 'Låst', 'Locked'],
  unlocked: ['Ny värld upplåst', 'Ny verden låst opp', 'New world unlocked'],
  jump: ['Hoppa', 'Hopp', 'Jump'],
  rise: ['Flyg upp', 'Fly opp', 'Fly up'],
  descend: ['Flyg ner', 'Fly ned', 'Fly down'],
  resetCam: ['Återställ kamera', 'Tilbakestill kamera', 'Reset camera'],
  retry: ['Försök igen', 'Prøv igjen', 'Try again'],
  unsupported: [
    'Spelet kräver WebGL 2. Aktivera maskinvaruacceleration i webbläsaren eller prova en annan webbläsare.',
    'Spillet krever WebGL 2. Slå på maskinvareakselerasjon i nettleseren eller prøv en annen nettleser.',
    'This game needs WebGL 2. Enable hardware acceleration in your browser or try another browser.',
  ],
  objective: [
    'Rulla genom den gyllene portalen. Samla guldkulor, väj för hinder och hoppa över glapp i vägen. Faller du börjar du om vid senaste kontrollpunkten.',
    'Rull gjennom den gylne portalen. Samle gullkuler, styr unna hindringer og hopp over hull i veien. Faller du, starter du ved siste kontrollpunkt.',
    'Roll through the golden portal. Collect gold orbs, dodge obstacles and jump over gaps. If you fall, you return to the last checkpoint.',
  ],
  keys: [
    'WASD eller piltangenterna för att styra · Mellanslag för att hoppa · Dra för att vrida kameran · Esc för paus',
    'Styr med WASD eller piltastene · Hopp med mellomrom · Dra for å snu kameraet · Esc for pause',
    'WASD or arrows to steer · Space to jump · Drag to rotate the camera · Esc to pause',
  ],
  touch: [
    'Styr med spaken till vänster. Hoppa med knappen till höger. Dra på skärmen för att vrida kameran.',
    'Styr med spaken til venstre. Hopp med knappen til høyre. Dra på skjermen for å snu kameraet.',
    'Steer with the joystick on the left. Tap the button on the right to jump. Drag to rotate the camera.',
  ],
  flyKeys: [
    'Flyg med WASD eller piltangenterna · Dra för att styra · Mellanslag upp · Skift ner · Esc för paus',
    'Fly med WASD eller piltastene · Dra for å styre · Mellomrom opp · Skift ned · Esc for pause',
    'WASD or arrows to fly · Drag to steer · Space to rise · Shift to descend · Esc to pause',
  ],
  flyTouch: [
    'Flyg med spaken och dra på skärmen för att styra. Använd pilarna till höger för att stiga och sjunka.',
    'Fly med spaken og dra på skjermen for å styre. Bruk pilene til høyre for å fly opp og ned.',
    'Fly with the joystick and drag to steer. Use the arrows on the right to fly up and down.',
  ],
  jumpHint: ['Hoppa över glappet!', 'Hopp over hullet!', 'Jump the gap!'],
  saved: ['Fortsätt från kontrollpunkten', 'Fortsett fra kontrollpunktet', 'Resume from checkpoint'],
};

export function t(key) {
  return words[key]?.[column] ?? key;
}
