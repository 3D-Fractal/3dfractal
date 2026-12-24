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
`node --test scripts/site.test.mjs scripts/calendar.test.mjs` with Node 22.7+
to verify the site and calendar. The deployed site does not need Node.

For a quick review, open `/?lang=sv`, `/products.html?lang=no#audio` and
`/services.html?lang=en#ai`. Check the arrow keys, swipe, slide chooser,
language selector, browser history and cookie preferences before publishing.
Check both device colour schemes and the header theme switch. Manual choices
persist locally in `3df-theme`. Use Contact to resume following the device.
Open `/?lang=sv&theme=light` and `/?lang=sv&theme=dark` in separate tabs to
compare themes. In these previews the switch updates the URL only.
Open the chessboard on a detail slide and check that closing it with a tap
or Escape keeps the same slide selected.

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
