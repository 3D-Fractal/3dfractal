# 3D Fractal

The site runs as static HTML, CSS and JavaScript on GitHub Pages. Preview the
repository root with a local HTTP server. No packages are required.

## Editing the presentations

- `scripts/slides.json` holds the slides in display order. Each heading, body
  and action uses `no` (Bokmål), `sv` and `en`. A single string is shared
  across languages. A tilde in a title starts the ice-blue accent.
- `scripts/build.mjs` renders the shared layout, navigation and actions.
  Short interface labels use the order `no|sv|en`. Keep slide IDs stable for
  bookmarks. The digital web page opens the web slide in Services.
- `scripts/fragments.mjs` contains the navigation icons, privacy copy and
  consent banner. `scripts/seo.mjs` supplies metadata and the sitemap.
- `css/style.css` and `js/main.js` control layout and interactions. The
  consent manager loads analytics only after opt-in on the public domain.

Run `node scripts/build.mjs` with Node 20 or newer and commit the generated
HTML and sitemap alongside the sources. Run `node scripts/build.mjs --check`
to check that the files are up to date. Run
`node --test scripts/site.test.mjs scripts/calendar.test.mjs scripts/game.test.mjs`
with Node 22.7+ to verify the site, calendar and game. The deployed site does
not need Node.

For a quick review, open `/?lang=sv`, `/products.html?lang=no#audio` and
`/services.html?lang=en#ai`. Check the arrow keys, swipe, slide chooser,
language selector, browser history and cookie preferences before publishing.
Check both device colour schemes and the header theme switch. Manual choices
persist locally in `3df-theme`. Use Contact to resume following the device.
Open `/?lang=sv&theme=light` and `/?lang=sv&theme=dark` in separate tabs to
compare themes. In these previews the switch updates the URL only.
Open the chessboard on a detail slide and check that closing it with a tap
or Escape keeps the same slide selected.

## 3D FRACTAL game

Open Products and select 3D FRACTAL (`products.html?lang=sv#game`) to launch
the game, or open `games/3d-fractal/?lang=sv` through the same static HTTP
server. Keep `game/index.html` as a redirect for existing bookmarks.
The back link returns to the game slide in Products. Both links preserve
the selected language and any theme preview. The site and game share
`css/palette.css`. The renderer reads these colours when the theme changes.
The two `images/ice-vault-*.webp` sizes per theme are captures from Isvalvet.

For GitHub Pages publish the repository root, including `games/`, `game/`,
`css/`, `fonts/`, `icons/` and `.nojekyll`. All game URLs are relative. Opening
the HTML directly from disk may block ES modules and audio loading.

Place each additional game in its own `games/<slug>/` directory alongside
`games/3d-fractal/`. Add a slide under `products` in `scripts/slides.json`
with `destination` set to `games/<slug>/`, then run `node scripts/build.mjs`.

- Play starts the selected adventure or continues from a checkpoint.
  Reach the golden portal to unlock the next world. The lower-left gamepad
  switches between adventure, time trial, endless play and exploration.
- Use WASD or the arrow keys to roll, Space to jump and Escape to pause.
  Drag to turn the camera. Touch players use the joystick and jump button.
  In flight, Space and Shift change altitude, as do the two touch arrows.
- Progress, records and settings are stored under `3df-game-v1` in
  localStorage. The game also reads the site's `3df-lang` and `3df-theme`.
  Storage is per browser and origin. If storage is blocked, play can continue
  for the session.
- `games/3d-fractal/simulation.js` runs the course, collisions and marble physics at
  120 fixed steps per second. The separate Three.js renderer uses WebGL 2.
  Auto quality scales resolution, visible scenery and effects with frame
  time. WebGPU can optionally precompute the Julia pattern on the ice.
- The menu and Isvalvet share a procedural alpine landscape. In
  `games/3d-fractal/frost.js` scaled glass fins trace logarithmic spirals and hexagonal
  branches divide into smaller branches. `games/3d-fractal/valley.js` mirrors the
  mountains, banks and ice sculptures in a second, lower-resolution pass.
  The sky, snow, glass and reflections all follow the site's theme.
- The other worlds use recursive glass frames in `games/3d-fractal/landscape.js`.
  Terrain is generated in 48 m sections around the player. The bridge
  and obstacles govern collisions independently of the level of detail.
- Three.js r180 and its MIT license are in `games/3d-fractal/vendor/`.
  The original ambient loop and crystal sample in `games/3d-fractal/audio/`
  load locally on interaction. No CDN or game server is required.

## Seasonal greetings

The home page uses the visitor's local date and the selected site language.
It checks again at local midnight, when the language changes and when a
visitor returns to the tab. All dates are inclusive.

| Languages | Display dates |
| --- | --- |
| All | Maundy Thursday through Easter Monday, 31 October, 20–26 December (Christmas), 27–29 December and 30 December–3 January (New Year) |
| Swedish and Norwegian | 13 December (Lucia) |
| Swedish | 30 April, 6 June and [Midsummer Eve](https://www.nordiskamuseet.se/utforska/hogtider/midsommar/) plus the following Saturday |
| Norwegian | 17 May and 23 June ([Sankthans](https://snl.no/sankthans)) |

Keep the event IDs in `js/calendar.js`, the translations in `js/greetings.js`
and the artwork in `icons/occasions.svg` in sync. Test off-season dates by
setting the browser test clock before loading the home page.
