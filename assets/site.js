/* onebutlr.com, shared page behaviour (2026-11-03).
 *
 * Every page loads this file at the end of <body>. It replaces the small
 * inline scripts and the burger's inline onclick, so the Content-Security-Policy
 * in vercel.json can refuse inline script (script-src without 'unsafe-inline').
 * A page that needs its own script loads it as a file too (assets/contact.js,
 * assets/hotels.js, assets/hotel.js); never add an inline <script> or an on*=
 * attribute, the browser blocks it.
 */
(function () {
  var pn = document.getElementById('pn');

  // Menu (phone and iPad portrait): the burger opens and closes it; a link closes it.
  if (pn) {
    var burger = pn.querySelector('.burger');
    var setOpen = function (open) {
      pn.classList.toggle('open', open);
      if (burger) burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.style.overflow = open ? 'hidden' : '';
    };
    if (burger) burger.addEventListener('click', function () { setOpen(!pn.classList.contains('open')); });
    pn.querySelectorAll('#pn-links a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && pn.classList.contains('open')) { setOpen(false); if (burger) burger.focus(); }
    });
  }

  // Home: the hero film plays muted (some browsers wait for a first touch),
  // and the bar stays dark while it is over the film.
  var v = document.getElementById('heroVid');
  if (v) {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    v.muted = true;
    var play = function () { if (reduce) return; var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    if (reduce) { v.removeAttribute('autoplay'); try { v.pause(); } catch (e) {} }
    play();
    ['touchstart', 'click', 'scroll', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, play, { once: true, passive: true });
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) play(); });
    if (pn) {
      var dark = function () { pn.classList.toggle('dark', window.scrollY < window.innerHeight - 80); };
      dark();
      window.addEventListener('scroll', dark, { passive: true });
    }
  }

  // /download: the server already sends iPhone and Android to their store
  // (vercel.json). An iPad (Mac user agent) reaches the page, so send it here.
  if (document.documentElement.getAttribute('data-device') === 'ios' && document.body.hasAttribute('data-autostore')) {
    location.replace('https://apps.apple.com/app/butlr/id6769944247');
  }

  // Legal pages: pressing the contact address also copies it, so it always
  // does something on a device with no mail app (the mailto: still opens).
  if (document.querySelector('.legal')) {
    var toast = function (msg) {
      var t = document.createElement('div');
      t.setAttribute('role', 'status');
      t.textContent = msg;
      t.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:rgba(11,19,32,.96);color:#fff;padding:11px 18px;border-radius:10px;font:14px/1.2 -apple-system,system-ui,sans-serif;z-index:9999;opacity:0;transition:opacity .2s;box-shadow:0 8px 28px rgba(0,0,0,.35);';
      document.body.appendChild(t);
      requestAnimationFrame(function () { t.style.opacity = '1'; });
      setTimeout(function () { t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 250); }, 1700);
    };
    document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) {
      a.addEventListener('click', function () {
        var email = (a.getAttribute('href') || '').replace(/^mailto:/, '').split('?')[0];
        if (email && navigator.clipboard && navigator.clipboard.writeText) {
          // English here; assets/i18n.js translates the toast on an Arabic page.
          navigator.clipboard.writeText(email).then(function () { toast('Email copied: ' + email); }).catch(function () {});
        }
      });
    });
  }
})();

/* No word alone on the last line (2026-12-31). The last two words of every
 * paragraph, list item, caption and heading are joined by a no-break space,
 * so a line never ends a block with one word on its own, at any screen size,
 * in English or Arabic. Runs after the page is translated (on load); skipped
 * when the two words together are long enough to crowd a narrow screen
 * (over 30 letters), or wider than the block. */
(function () {
  var SEL = 'p,li,figcaption,blockquote,dd,h1,h2,h3,h4,.lede,.lead,.sub';
  /** The width on screen of the last `len` characters of the text nodes. */
  function widthOfEnd(nodes, len) {
    var r = document.createRange(), left = len, i = nodes.length - 1, end = nodes[i], endOff = end.nodeValue.replace(/\s+$/, '').length;
    var off = endOff;
    while (i >= 0) { var v = nodes[i].nodeValue.slice(0, i === nodes.length - 1 ? endOff : undefined); if (v.length >= left) { off = v.length - left; break; } left -= v.length; i--; }
    if (i < 0) return 0;
    r.setStart(nodes[i], off); r.setEnd(end, endOff);
    // One line (a link inside the pair gives more than one box on that line).
    var rects = r.getClientRects(), lo = Infinity, hi = -Infinity, top = null;
    for (var k = 0; k < rects.length; k++) {
      if (!rects[k].width) continue;
      if (top === null) top = rects[k].top; else if (Math.abs(rects[k].top - top) > 4) return Infinity;
      lo = Math.min(lo, rects[k].left); hi = Math.max(hi, rects[k].right);
    }
    return hi > lo ? hi - lo : 0;
  }
  function keepLastWordsTogether() {
    document.querySelectorAll(SEL).forEach(function (el) {
      if (el.querySelector('p,li,div') || (el.closest && el.closest('svg,[data-no-i18n]'))) return;
      if (el.textContent.trim().split(/\s+/).length < 4) return;
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, nodes = [];
      while ((n = w.nextNode())) nodes.push(n);
      // The space between the last two words, even when one of them is a link.
      var full = nodes.map(function (x) { return x.nodeValue; }).join('');
      var m = /(\S+)(\s+)(\S+)\s*$/.exec(full);
      if (!m || m[2] === '\u00A0' || m[1].length + m[3].length > 30) return;
      var from = m.index + m[1].length, to = from + m[2].length, at = 0;
      var room = el.clientWidth, was = nodes.map(function (x) { return x.nodeValue; });
      nodes.forEach(function (x) {
        var v = x.nodeValue, a = Math.max(from - at, 0), b = Math.min(to - at, v.length);
        if (a < b) x.nodeValue = v.slice(0, a) + (at + a === from ? '\u00A0' : '') + v.slice(b);
        at += v.length;
      });
      // The joined pair must fit the block as it was.
      // If not, put the space back and even out the lines instead.
      if (room && widthOfEnd(nodes, m[1].length + 1 + m[3].length) > room) {
        nodes.forEach(function (x, i) { x.nodeValue = was[i]; });
        el.style.textWrap = 'balance';
      }
    });
  }
  if (document.readyState === 'complete') keepLastWordsTogether();
  else window.addEventListener('load', keepLastWordsTogether);
})();
