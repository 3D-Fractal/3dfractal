const base = 'https://3dfractal.no/';
const languages = ['no', 'sv', 'en'];
const copy = (no, sv, en) => ({ no, sv, en });

const pages = {
  home: {
    title: copy(
      '3D Fractal – Bedriftscoaching og produktutvikling',
      '3D Fractal – Företagscoachning och produktutveckling',
      '3D Fractal – Business coaching and product development'
    ),
    description: copy(
      'Vi hjelper deg som leder med å ta bedre beslutninger, drive endring og utvikle morgendagens produkter. Utforsk våre tjenester, produkter og investeringer.',
      'Vi hjälper dig som företagsledare att fatta bättre beslut, driva förändring och utveckla morgondagens produkter. Se våra tjänster, produkter och investeringar.',
      'We help you make better decisions for your business, lead change and develop tomorrow’s products. Explore our services, products and investments.'
    )
  },
  products: {
    title: copy(
      'Produkter og konsepter – 3D Fractal',
      'Produkter och koncept – 3D Fractal',
      'Products and concepts – 3D Fractal'
    ),
    description: copy(
      'Spill Fractal Explorer, Crystal Chess og seks andre spill i nettleseren. Utforsk reiseguidene fra OneSliders og ideene bak Custom HiFi og Familiens hverdag.',
      'Spela Fractal Explorer, Crystal Chess och sex andra spel i webbläsaren. Upptäck reseguiderna från OneSliders och idéerna bakom Custom HiFi och Familjens vardag.',
      'Play Fractal Explorer, Crystal Chess and six more games in your browser. Explore OneSliders travel guides, Custom HiFi and our family planner.'
    )
  },
  services: {
    title: copy(
      'Strategisk bedriftscoaching og KI-rådgivning – 3D Fractal',
      'Strategisk företagscoachning och AI-rådgivning – 3D Fractal',
      'Strategic business coaching and AI advisory – 3D Fractal'
    ),
    description: copy(
      'Hvilke tiltak skal dere prioritere? Vi hjelper ledere med å vurdere alternativer, lede endring, teste produktideer og finne ut hvor KI kan være nyttig.',
      'Vilka initiativ ska ni prioritera? Vi hjälper ledare att väga alternativ, leda förändring, testa produktidéer och se var AI kan göra nytta.',
      'What should you prioritise? We help leaders weigh their options, lead change, test product ideas and identify where AI could improve decisions.'
    )
  },
  'digital-web': {
    title: copy(
      'Nettsider og digitale verktøy – 3D Fractal',
      'Webbplatser och digitala verktyg – 3D Fractal',
      'Websites and digital tools – 3D Fractal'
    ),
    description: copy(
      'Hvor stopper det opp for kundene? Vi forbedrer eksisterende nettsider og lager nye sider og digitale verktøy som passer måten dere jobber på.',
      'Var fastnar era kunder? Vi förbättrar befintliga webbplatser och tar fram nya sidor och digitala verktyg som passar ert sätt att arbeta.',
      'Where do your customers get stuck? We improve existing websites and build new sites and digital tools around the way you work.'
    )
  },
  investments: {
    title: copy(
      'Langsiktige investeringer – 3D Fractal',
      'Långsiktiga investeringar – 3D Fractal',
      'Long-term investments – 3D Fractal'
    ),
    description: copy(
      'Vi investerer i selskaper der vi kan bidra til å utvikle nye produkter. Les om investeringen vår i Accelerate Strategy AS i Norge.',
      'Vi investerar i bolag där vi kan bidra till att utveckla nya produkter. Läs om vår investering i Accelerate Strategy AS i Norge.',
      'We invest in companies where we can help develop new products. Learn about our investment in Accelerate Strategy AS in Norway.'
    )
  },
  about: {
    title: copy('Om Anders Eriksson – 3D Fractal', 'Om Anders Eriksson – 3D Fractal', 'About Anders Eriksson – 3D Fractal'),
    description: copy(
      'Møt Anders Eriksson, personen bak 3D Fractal. Han har over 20 års erfaring med produktutvikling, virksomhetsutvikling og ledelse av IT-endringer.',
      'Möt Anders Eriksson, personen bakom 3D Fractal. Han har över 20 års erfarenhet av produktutveckling, verksamhetsutveckling och att leda IT-förändringar.',
      'Meet Anders Eriksson, the person behind 3D Fractal. He has over 20 years of experience in product development, organisational change and IT leadership.'
    )
  },
  contact: {
    title: copy('Kontakt 3D Fractal – Foreslå et tidspunkt', 'Kontakta 3D Fractal – Föreslå en tid', 'Contact 3D Fractal – Suggest a time to talk'),
    description: copy(
      'Hva står dere overfor? Send en e-post til info@3dfractal.no og foreslå et tidspunkt for en prat om mulighetene og neste steg.',
      'Vad står ni inför? Mejla info@3dfractal.no och föreslå en tid för ett samtal om era möjligheter och nästa steg.',
      'What decision are you facing? Email info@3dfractal.no and suggest a time for a conversation about your options and next steps.'
    )
  },
  privacy: {
    title: copy('Personvern og informasjonskapsler – 3D Fractal', 'Integritetspolicy och cookies – 3D Fractal', 'Privacy and cookies – 3D Fractal'),
    description: copy(
      'Les hvordan 3D Fractal behandler personopplysninger og bruker informasjonskapsler og Google Analytics. Se rettighetene dine og endre samtykket ditt.',
      'Läs hur 3D Fractal behandlar personuppgifter och använder cookies och Google Analytics. Se vilka rättigheter du har och ändra ditt samtycke.',
      'Learn how 3D Fractal handles personal data and uses cookies and Google Analytics. Review your rights and change your consent settings.'
    )
  }
};

const board = {
  url: base + 'images/glass-chess.webp', width: 1254, height: 1254,
  alt: copy(
    'Et sjakkbrett i glass med blå og hvite brikker på tre nivåer.',
    'Ett schackbräde i glas med blå och vita pjäser på tre nivåer.',
    'A three-tier glass chessboard with blue and white pieces.'
  )
};
const prototype = {
  url: base + 'images/prototype-session.webp', width: 1200, height: 800,
  alt: copy(
    'To personer planlegger en nettside med skisser på papir.',
    'Två personer planerar en webbplats med skisser på papper.',
    'Two people planning a website with paper sketches.'
  )
};

function urls(route) {
  if (!Object.hasOwn(pages, route)) throw new Error(`Unknown SEO route: ${route}`);
  const url = route === 'home' ? base : base + route + '.html';
  return { no: url, sv: url + '?lang=sv', en: url + '?lang=en', 'x-default': url };
}

const publisher = {
  '@type': 'Organization', '@id': base + '#organization',
  name: '3D Fractal', legalName: '3D Fractal AS', url: base,
  logo: base + 'icons/icon-512.png?v=5', email: 'info@3dfractal.no',
  address: { '@type': 'PostalAddress', addressCountry: 'NO' }
};
const org = { '@id': publisher['@id'] };
const site = {
  '@type': 'WebSite', '@id': base + '#website', name: '3D Fractal',
  url: base, inLanguage: languages, publisher: org
};

function names(no, sv, en) {
  const labels = copy(no, sv, en);
  return languages.map(lang => ({ '@language': lang, '@value': labels[lang] }));
}

// Entity IDs are independent of the language and of the currently visible slide.
function structuredData(route, url, image) {
  const name = pages[route].title.no;
  const description = pages[route].description.no;
  const details = {
    home: { mainEntity: org },
    products: {
      '@type': 'CollectionPage',
      mentions: [
        { '@type': 'WebSite', name: 'OneSliders', url: 'https://one-sliders.com/' },
        { '@type': 'CollectionPage', name: names('Spill', 'Spel', 'Games'), url: base + 'games/' },
        { '@type': 'Thing', name: 'Custom HiFi' },
        { '@type': 'Thing', name: names('Familiens hverdag', 'Familjens vardag', 'Family planner') }
      ]
    },
    services: {
      '@type': 'CollectionPage',
      mentions: [
        { '@type': 'Service', provider: org, name: names('Strategisk bedriftscoaching', 'Strategisk företagscoachning', 'Strategic business coaching') },
        { '@type': 'Service', provider: org, name: names('KI-rådgivning', 'AI-rådgivning', 'AI advisory') },
        { '@id': base + 'digital-web.html#service' }
      ]
    },
    'digital-web': { mainEntity: { '@type': 'Service', '@id': url + '#service', name, description, url, provider: org } },
    investments: { mentions: [{ '@type': 'Organization', name: 'Accelerate Strategy AS', url: 'https://accelerate-iver.com/no/' }] },
    about: { '@type': 'AboutPage', mainEntity: { '@type': 'Person', name: 'Anders Eriksson' } },
    contact: { '@type': 'ContactPage', mainEntity: org }
  };
  return {
    '@context': 'https://schema.org', '@type': 'WebPage', url, name, description,
    inLanguage: 'no', image, isPartOf: site, publisher, ...details[route]
  };
}

const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const data = text => languages.map(lang => `data-${lang}="${escape(text[lang])}"`).join(' ');

export function head(route) {
  const links = urls(route);
  const { title, description } = pages[route];
  const image = route === 'digital-web' ? prototype : board;
  const json = JSON.stringify(structuredData(route, links.no, image.url), null, 2).replaceAll('<', '\\u003c');
  return `  <title ${data(title)}>${escape(title.no)}</title>
  <meta name="description" content="${escape(description.no)}" ${data(description)}>
  <link rel="canonical" href="${links.no}">
${Object.entries(links).map(([lang, url]) => `  <link rel="alternate" hreflang="${lang}" href="${url}">`).join('\n')}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="nb_NO">
  <meta property="og:locale:alternate" content="sv_SE">
  <meta property="og:locale:alternate" content="en_GB">
  <meta property="og:site_name" content="3D Fractal">
  <meta property="og:url" content="${links.no}">
  <meta property="og:title" content="${escape(title.no)}">
  <meta property="og:description" content="${escape(description.no)}">
  <meta property="og:image" content="${image.url}">
  <meta property="og:image:type" content="image/webp">
  <meta property="og:image:width" content="${image.width}">
  <meta property="og:image:height" content="${image.height}">
  <meta property="og:image:alt" content="${escape(image.alt.no)}" ${data(image.alt)}>
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escape(title.no)}">
  <meta name="twitter:description" content="${escape(description.no)}">
  <meta name="twitter:image" content="${image.url}">
  <meta name="twitter:image:alt" content="${escape(image.alt.no)}" ${data(image.alt)}>
  <link rel="icon" href="icons/favicon.ico?v=5" sizes="16x16 32x32 48x48">
  <link rel="icon" href="icons/favicon.svg?v=5" sizes="any" type="image/svg+xml">
  <link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png?v=5">
  <link rel="manifest" href="icons/site.webmanifest?v=6">
  <meta name="theme-color" content="#020e1f">
  <script type="application/ld+json">
  ${json.replaceAll('\n', '\n  ')}
  </script>`;
}

export function sitemap() {
  const entries = Object.keys(pages).flatMap(route => {
    const links = urls(route);
    const alternates = Object.entries(links).map(([lang, url]) =>
      `    <xhtml:link rel="alternate" hreflang="${lang}" href="${url}"/>`).join('\n');
    return languages.map(lang => `  <url>
    <loc>${links[lang]}</loc>
${alternates}
  </url>`);
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;
}
