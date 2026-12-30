/* Writes the Arabic pages of onebutlr.com: ar/index.html, ar/app.html, ...
 *
 * Why (2026-12-31): the /ar/ addresses used to serve the English file and turn
 * Arabic only in the browser. Google read the English text twice and filed
 * /ar/app.html as a copy of /app.html ("Duplicate, Google chose different
 * canonical than user"). Each Arabic page is now a real file with the Arabic
 * already in it: <html lang="ar" dir="rtl">, Arabic title, description and text.
 *
 * How: each English page is loaded in jsdom at its /ar/ address and the site's
 * own assets/i18n.js runs with its dictionaries, stopping (window.__butlrPrerender)
 * before the parts that must stay live in the browser (mirroring, fonts, the
 * language switch, label sizes). Whatever that script added to <head> is taken
 * out again, so the browser adds it once, as before.
 *
 *   cd tools/arabic && npm ci && node build.mjs          write ar/*.html
 *   cd tools/arabic && node build.mjs --check            fail if ar/ is out of date
 *
 * Run it after changing an English page, assets/i18n.js or an Arabic dictionary.
 */
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// English file -> its Arabic address. Keep in step with PAGE_RE in assets/i18n.js,
// the hreflang headers in vercel.json and sitemap.xml.
const PAGES = ['index.html', 'app.html', 'venues.html', 'idea.html', 'contact.html', 'privacy.html',
  'terms.html', 'security.html', 'subprocessors.html', 'delete-account.html'];
const BANNER = '<!-- Arabic page, written by tools/arabic/build.mjs from ../NAME. Do not edit by hand: change the English page or assets/i18n-ar*.js and run the build. -->';

const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const i18n = read('assets/i18n.js');
const dictAr = read('assets/i18n-ar.js');
const dictLegal = read('assets/i18n-ar-legal.js');

async function render(name) {
  const html = read(name);
  const path = name === 'index.html' ? '/ar/' : '/ar/' + name;
  const vc = new VirtualConsole();
  const errors = [];
  vc.on('jsdomError', (e) => errors.push(e.message));
  const dom = new JSDOM(html, { url: 'https://onebutlr.com' + path, runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  const doc = window.document;
  const tag = doc.querySelector('script[src^="/assets/i18n.js"]');
  if (!tag) throw new Error(name + ': no assets/i18n.js script tag');
  const legal = tag.getAttribute('data-ar') === 'legal';
  const before = new Set(Array.from(doc.head.childNodes));
  window.__butlrPrerender = true;
  Object.defineProperty(doc, 'currentScript', { configurable: true, get: () => tag });
  window.eval(i18n);
  delete doc.currentScript;
  window.eval(dictAr);
  if (legal) window.eval(dictLegal);
  // The script finishes on DOMContentLoaded; it reveals the page (drops i18n-pending) when done.
  const root = doc.documentElement;
  for (let i = 0; i < 200 && root.classList.contains('i18n-pending'); i++) await new Promise((r) => setTimeout(r, 10));
  if (root.classList.contains('i18n-pending')) throw new Error(name + ': the Arabic pass did not finish');
  if (errors.length) throw new Error(name + ': ' + errors.join('; '));
  if (root.getAttribute('lang') !== 'ar') throw new Error(name + ': the Arabic pass did not run');
  // What i18n.js put in <head> (its styles, the Arabic fonts, the dictionaries) goes:
  // the browser adds it again when it runs the script on the Arabic page.
  for (const n of Array.from(doc.head.childNodes)) if (!before.has(n)) n.remove();
  // Link previews (WhatsApp, X, ...) read the Arabic title and description too.
  const meta = (sel) => doc.querySelector(sel);
  const desc = meta('meta[name=description]');
  for (const sel of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) if (meta(sel)) meta(sel).setAttribute('content', doc.title);
  for (const sel of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) if (meta(sel) && desc) meta(sel).setAttribute('content', desc.getAttribute('content'));
  if (meta('meta[property="og:url"]')) meta('meta[property="og:url"]').setAttribute('content', 'https://onebutlr.com' + path);
  root.classList.remove('i18n-pending');
  if (!root.classList.length) root.removeAttribute('class');
  root.removeAttribute('data-device');
  const out = dom.serialize().replace(/^(<!DOCTYPE html>)\n?/i, '$1\n' + BANNER.replace('NAME', name) + '\n');
  window.close();
  return out;
}

const check = process.argv.includes('--check');
let stale = 0;
mkdirSync(join(ROOT, 'ar'), { recursive: true });
for (const name of PAGES) {
  const file = join(ROOT, 'ar', name);
  const out = await render(name);
  const arabic = (out.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').match(/[؀-ۿ]/g) || []).length;
  if (check) {
    const same = existsSync(file) && readFileSync(file, 'utf8') === out;
    if (!same) { stale++; console.log('OUT OF DATE  ar/' + name); } else console.log('ok           ar/' + name + '  (' + arabic + ' Arabic letters)');
  } else {
    writeFileSync(file, out);
    console.log('wrote ar/' + name + '  (' + arabic + ' Arabic letters)');
  }
}
if (stale) { console.error(stale + ' Arabic page(s) out of date: cd tools/arabic && node build.mjs'); process.exit(1); }
