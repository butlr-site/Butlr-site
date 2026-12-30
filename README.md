# onebutlr.com — the Butlr public website

Static HTML, deployed by Vercel from `main` (`vercel.json` holds the rewrites, redirects and
security headers). No build step: every page is a complete file.

The Content-Security-Policy in `vercel.json` lists every outside host the pages use (Google Fonts,
the portal API, Cloudflare Turnstile). A page that starts loading a script, font, frame or
API from a new host needs that host added there, or the browser blocks it.

**No inline script.** The policy has no `'unsafe-inline'` for scripts (2026-11-03): every page loads
`assets/site.js` (menu, hero film, legal mail copy) and page code lives in files (`assets/contact.js`,
`assets/hotels.js`, `assets/hotel.js`). Never add an inline `<script>` or an `onclick=`-style
attribute; the browser refuses it. JSON-LD (`type="application/ld+json"`) is data and is fine.

| File | What it is |
|---|---|
| `index.html`, `idea.html`, `app.html`, `venues.html`, `contact.html` | The marketing pages (English). |
| `privacy.html`, `terms.html` | The legal pages the App Store and the portal link to. |
| `hotels.html` → `/hotels`, `hotel.html` → `/hotels/{venue}` | Web booking: both read the portal's public API (`portal.onebutlr.com/api/web-booking/*`). |
| `open.html` | Served at `/r/*`, `/o/*`, `/v/*` (the app's stay, order and venue-code links): the iPhone app opens these itself; a browser without the app gets "This link opens in the Butlr app" and the App Store button. Never shows the code in the address; noindex. |
| `assets/site.js` | Shared behaviour for every page (see the CSP note). |
| `404.html` | Vercel's not-found page (served at the missing address, so it carries `<base href="/">`). |
| `.well-known/apple-app-site-association` | Universal links for the iOS app (`applinks:onebutlr.com`). |
| `sitemap.xml`, `robots.txt` | Search engines. |
| `butlr-sw.js` | A retired service worker kept as a kill switch: an old page registered it for the whole site (cache first); this version clears its caches and unregisters itself. Never delete it. |
| `preview-web-booking.sh` | Serves `/hotels` locally against a portal on `localhost:3000` (see its header). |

Where the pages send people: **List your venue** → `portal.onebutlr.com/list-your-venue` (the
reviewed application in the portal), **the app** → the App Store, **Contact** → the form posts to
the portal (`portal.onebutlr.com/api/leads/contact`, or `window.BUTLR_API` when set), which saves
the message in God view (Enquiries) and e-mails it to the team; a Turnstile check is drawn when
the portal returns a site key (the same as the booking form). `/portal/*` redirects to the
portal; the legacy single-file portal under `portal/` is kept only as history and is never served.

House style: titles use a pipe (`Page | Butlr`), copy uses commas (no middle dots, no em dashes).

## Arabic (English / العربية)

Every page loads `assets/i18n.js` in its `<head>` (legal pages with `data-ar="legal"`).
Arabic is chosen by an `/ar/` address (below), then `?lang=ar` (shareable link), then the visitor's saved choice
(`localStorage` key `butlr.lang`), then a browser whose first language is Arabic.
The switch (English / العربية) is added to the menu and the footer of every page and
remembers the choice.

In Arabic the page gets `<html lang="ar" dir="rtl">`, each block of text whose English
matches a line in `assets/i18n-ar.js` is replaced (legal pages also load
`assets/i18n-ar-legal.js`, a full translation with a note that the English governs),
and the page's own left/right CSS is mirrored at run time, so there is no second
stylesheet to keep in step. Arabic type is Amiri (headings) and Markazi Text (body) from
Google Fonts, scaled up and limited to Arabic letters, so Latin words keep the site's fonts.
**When you change English copy on a page, change the same key in the Arabic file**, or
that block shows in English on the Arabic page. After changing either file, bump
`DICT_V` in `assets/i18n.js` and the `?v=` on its script tag in every page.

**The Arabic pages are files (2026-12-31).** `ar/index.html`, `ar/app.html`, ... are written by
`tools/arabic/build.mjs` from the English pages and the dictionaries, so search engines read Arabic
(before, `/ar/` served the English file and Google filed `/ar/app.html` as a copy of `/app.html`).
Never edit `ar/*.html` by hand. After changing an English page, `assets/i18n.js` or an Arabic
dictionary, run:

```
cd tools/arabic && npm ci && node build.mjs
```

and commit the changed `ar/` files. `node build.mjs --check` fails if any is out of date.
The browser still finishes each Arabic page (mirroring, fonts, the switch). `tools/` is not served.

## Caching and page addresses

Browsers keep every file in `assets/` ending in `.css` or `.js` for a year without
asking again (`vercel.json`, 2026-12-04). Each page loads them with a `?v=` tag, so
**any change to a CSS or JS file must bump its `?v=` in every page that loads it**
(and `DICT_V` for the Arabic dictionaries), or returning visitors keep the old file.
Pages themselves are never kept, so a new `?v=` reaches everyone at once.

Each page has one address: the `.html` one that the links, canonical tags and
sitemap use (`/hotels` and `/download` are the exceptions, without `.html`). The
short forms (`/contact`, `/venues`, …) redirect to it permanently, and
`/hotels.html`, `/hotel.html` and `/download.html` redirect to the short form.

## Arabic addresses (for search engines)

The home page and the nine content pages each have an Arabic address: `/ar/`,
`/ar/venues.html`, `/ar/app.html`, `/ar/idea.html`, `/ar/contact.html`, `/ar/privacy.html`,
`/ar/terms.html`, `/ar/security.html`, `/ar/subprocessors.html`, `/ar/delete-account.html`
(2026-12-04). Vercel serves each one from the English file (`vercel.json` rewrites),
and `assets/i18n.js` turns it Arabic because of the `/ar/` path. Relative links such
as `venues.html` stay inside `/ar/`, so **asset paths in these pages must start with
`/`** (`/assets/...`), or they break under `/ar/`.

The canonical and hreflang links of these pages are sent as an HTTP `Link` header
(`vercel.json` headers), not written in the HTML, because one HTML file serves both
addresses. **Do not add a `<link rel="canonical">` to these pages.** A new page that
gets an Arabic address needs its rewrite, its two header rules, its entry in
`PAGE_RE` in `assets/i18n.js`, and its two sitemap entries.

The language switch moves between the two addresses. Pages without an Arabic
address (the booking pages, download) still switch with `?lang=`.
