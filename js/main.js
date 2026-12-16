/* =========================================================
   مجموعة المتحدون الأوائل القابضة — interactions (v2)
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const body = document.body;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  /* ---------------------------------------------------------
     Layout cache: element positions are measured once (on
     resize / content change) instead of on every scroll frame,
     so the loop never forces the browser to re-layout.
     --------------------------------------------------------- */
  const G = new Map();
  let VH = innerHeight;
  let docMax = 0;
  const absTop = (el) => { let t = 0; for (let n = el; n; n = n.offsetParent) t += n.offsetTop; return t; };
  const track = (el) => { if (el && !G.has(el)) G.set(el, { top: 0, h: 0 }); return el; };
  function measureGeo() {
    VH = innerHeight;
    docMax = document.documentElement.scrollHeight - VH;
    G.forEach((g, el) => { g.top = absTop(el); g.h = el.offsetHeight; });
  }
  const box = (el, y) => { const g = G.get(el); return { top: g.top - y, bottom: g.top + g.h - y, height: g.h }; };
  const setStyle = (el, prop, val) => { if (el._s === undefined) el._s = {}; if (el._s[prop] !== val) { el._s[prop] = val; el.style[prop] = val; } };
  // the intro always opens at the top; a #section in the address is visited after entering
  const deepLink = location.hash && location.hash.length > 1 ? location.hash : '';
  if (deepLink) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);

  /* ---------------------------------------------------------
     Headings: split into words that slide up from a mask
     --------------------------------------------------------- */
  function splitWords(el) {
    let wi = 0;
    const frag = document.createDocumentFragment();
    const wrap = (node) => {
      const outer = document.createElement('span');
      outer.className = 'sw';
      const inner = document.createElement('span');
      inner.style.setProperty('--wi', wi++);
      inner.appendChild(node);
      outer.appendChild(inner);
      return outer;
    };
    Array.from(el.childNodes).forEach((n) => {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(' '));
          else frag.appendChild(wrap(document.createTextNode(part)));
        });
      } else {
        frag.appendChild(wrap(n.cloneNode(true)));
      }
    });
    el.textContent = '';
    el.appendChild(frag);
  }

  /* statement: words light up with scroll */
  let words = [];
  let statement = null;
  function prepareStatement() {
    statement = $('[data-words]');
    if (!statement) return;
    const parts = statement.textContent.trim().split(/\s+/);
    statement.textContent = '';
    parts.forEach((w, i) => {
      const s = document.createElement('span');
      s.className = 'w';
      s.textContent = w;
      statement.appendChild(s);
      if (i < parts.length - 1) statement.appendChild(document.createTextNode(' '));
    });
    words = $$('.w', statement);
    if (reduce) words.forEach((w) => { w.style.opacity = 1; });
  }
  const aboutPin = track($('#aboutPin'));
  const aboutGhost = $('#aboutGhost');
  const ghostSoft = aboutGhost && $('.g-soft', aboutGhost);
  const ghostSharp = aboutGhost && $('.g-sharp', aboutGhost);
  function updateWords(y) {
    if (!words.length || reduce) return;
    const vh = VH;
    let p;
    if (aboutPin) {
      // pinned scene: words light up while the statement holds still
      const r = box(aboutPin, y);
      if (r.bottom < -100 || r.top > vh + 100) return;
      const span = Math.max(1, r.height - vh);
      p = clamp((-r.top / span - 0.04) / 0.8, 0, 1);
      if (aboutGhost) {
        // focus pull: cross-fade a pre-blurred and a sharp layer (no per-frame blur)
        const g = clamp((vh - r.top) / r.height, 0, 1);
        setStyle(aboutGhost, 'transform', `scale(${(1.3 - 0.3 * g).toFixed(4)})`);
        setStyle(ghostSharp, 'opacity', g.toFixed(3));
        setStyle(ghostSoft, 'opacity', (1 - g).toFixed(3));
      }
    } else {
      const r = statement.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.3), 0, 1);
    }
    const lit = p * (words.length + 1);
    words.forEach((w, i) => setStyle(w, 'opacity', clamp(lit - i, 0.14, 1).toFixed(3)));
  }

  /* ---------------------------------------------------------
     Reveal on scroll + counters
     --------------------------------------------------------- */
  function initReveal() {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        el.classList.add('in');
        io.unobserve(el);
        if (el.hasAttribute('data-reveal')) {
          const d = parseFloat(getComputedStyle(el).getPropertyValue('--d')) || 0;
          setTimeout(() => el.classList.add('revealed'), 1300 + d * 1000);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    $$('[data-reveal], [data-split], .footer-giant').forEach((el) => io.observe(el));

    const cio = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        cio.unobserve(e.target);
        // hero counters wait for the intro
        const delay = e.target.closest('.hero') && body.classList.contains('is-loading') ? 2600 : 0;
        setTimeout(() => animateCount(e.target), delay);
      });
    }, { threshold: 0.6 });
    $$('.count').forEach((el) => cio.observe(el));
  }
  function animateCount(el) {
    const to = +el.dataset.to;
    const pad = +(el.dataset.pad || 0);
    const dur = reduce ? 0 : 2200;
    const t0 = performance.now();
    const f = (now) => {
      const t = dur ? clamp((now - t0) / dur, 0, 1) : 1;
      const e = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      el.textContent = String(Math.round(to * e)).padStart(pad, '0');
      if (t < 1) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }

  /* ---------------------------------------------------------
     Header: hide on scroll down, adapt to dark/light sections
     --------------------------------------------------------- */
  const header = $('#header');
  const links = $$('.nav a');
  // dark areas the header / HUD sit on (the sectors frame is inset 12px inside its section)
  const darkZones = [
    [$('.hero-frame'), 0], [$('.sectors'), 12], [$('.vision-panel'), 0], [$('.cta'), 0], [$('.footer-card'), 0],
  ].filter(([el]) => el).map(([el, inset]) => ({ el: track(el), inset }));
  let heroScale = 1;
  function isDarkAt(probe, y) {
    return darkZones.some((z) => {
      const r = box(z.el, y);
      const bottom = z.el === heroFrame ? r.top + r.height * heroScale : r.bottom;
      return r.top + z.inset <= probe && bottom - z.inset >= probe;
    });
  }
  let lastHeaderY = 0;
  function updateHeader(y) {
    header.classList.toggle('is-scrolled', y > 40);
    const delta = y - lastHeaderY;
    if (Math.abs(delta) > 6) {
      const hide = delta > 0 && y > innerHeight * 0.9 && !body.classList.contains('menu-open');
      header.classList.toggle('is-hidden', hide);
      lastHeaderY = y;
    }
    if (y < 10) header.classList.remove('is-hidden');
    body.classList.toggle('hdr-hidden', header.classList.contains('is-hidden'));
    header.classList.toggle('on-light', !isDarkAt(46, y));
  }

  const spySecs = ['home', 'about', 'sectors', 'partners', 'values', 'contact'].map((id) => track(document.getElementById(id))).filter(Boolean);
  let currentSpy = null;
  function updateSpy(y) {
    let cur = spySecs[0];
    for (const s of spySecs) if (box(s, y).top <= VH * 0.4) cur = s;
    if (cur && cur !== currentSpy) {
      currentSpy = cur;
      links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + cur.id));
    }
  }

  /* mobile menu */
  const burger = $('#burger');
  const mm = $('#mobileMenu');
  function closeMenu() {
    body.classList.remove('menu-open');
    burger.setAttribute('aria-expanded', 'false');
    mm.setAttribute('aria-hidden', 'true');
    body.style.overflow = '';
  }
  if (burger) {
    burger.addEventListener('click', () => {
      const open = body.classList.toggle('menu-open');
      burger.setAttribute('aria-expanded', String(open));
      mm.setAttribute('aria-hidden', String(!open));
      body.style.overflow = open ? 'hidden' : '';
      header.classList.remove('is-hidden');
    });
    $$('#mobileMenu a').forEach((a) => a.addEventListener('click', closeMenu));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  }

  /* ---------------------------------------------------------
     Hero: scroll parallax
     --------------------------------------------------------- */
  const heroFrame = track($('.hero-frame'));
  const heroContent = $('.hero-content');
  const orbitEl = $('#heroVisual');
  function updateHero(y) {
    if (reduce || !heroFrame) return;
    const h = G.get(heroFrame).h;
    if (y > h * 1.1) return;
    const p = clamp(y / h, 0, 1);
    if (innerWidth > 1080) {
      setStyle(heroContent, 'transform', `translate3d(0, ${(y * 0.18).toFixed(1)}px, 0)`);
      setStyle(heroContent, 'opacity', (1 - p * 1.2).toFixed(3));
      setStyle(orbitEl, 'transform', `translate3d(0, ${(y * 0.08).toFixed(1)}px, 0) scale(${(1 + p * 0.08).toFixed(4)})`);
    } else {
      setStyle(heroContent, 'transform', ''); setStyle(heroContent, 'opacity', ''); setStyle(orbitEl, 'transform', '');
    }
  }

  /* ---------------------------------------------------------
     Hero city scene: lit windows, crane lattice, mouse parallax
     --------------------------------------------------------- */
  const SVGNS = 'http://www.w3.org/2000/svg';
  function buildScene() {
    const wg = $('#windows');
    if (wg) {
      $$('.scene .bld').forEach((b) => {
        const x = +b.getAttribute('x'), y = +b.getAttribute('y');
        const w = +b.getAttribute('width'), h = +b.getAttribute('height');
        const cols = Math.max(2, Math.floor((w - 12) / 14));
        const rows = Math.floor((h - 26) / 18);
        const gap = (w - cols * 8) / (cols + 1);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const rect = document.createElementNS(SVGNS, 'rect');
            rect.setAttribute('x', (x + gap + c * (8 + gap)).toFixed(1));
            rect.setAttribute('y', y + 14 + r * 18);
            rect.setAttribute('width', 8);
            rect.setAttribute('height', 9);
            rect.setAttribute('rx', 1);
            rect.setAttribute('class', 'win');
            if (Math.random() < 0.42) {
              rect.classList.add('lit');
              rect.style.setProperty('--t', (4 + Math.random() * 9).toFixed(1) + 's');
              rect.style.setProperty('--dl', (-Math.random() * 12).toFixed(1) + 's');
            }
            wg.appendChild(rect);
          }
        }
      });
    }
    const setPts = (id, pts) => { const el = document.getElementById(id); if (el) el.setAttribute('points', pts.map((p) => p.join(',')).join(' ')); };
    const mast = [];
    for (let y = 468, i = 0; y >= 210; y -= 14, i++) mast.push([i % 2 ? 180 : 168, y]);
    setPts('mastZig', mast);
    const jib = [];
    for (let x = 110, i = 0; x <= 360; x += 12, i++) jib.push([x, i % 2 ? 210 : 200]);
    setPts('jibZig', jib);
  }
  function initParallax() {
    if (!finePointer || reduce) return;
    const layers = $$('.scene .plx');
    const hero = $('.hero');
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width - 0.5;
      const my = (e.clientY - r.top) / r.height - 0.5;
      layers.forEach((g) => {
        const d = +g.dataset.depth;
        g.style.transform = `translate(${(-mx * d * 1.5).toFixed(2)}px, ${(-my * d).toFixed(2)}px)`;
      });
    });
    hero.addEventListener('pointerleave', () => layers.forEach((g) => { g.style.transform = ''; }));
  }

  /* ---------------------------------------------------------
     Sectors: pinned horizontal scroll
     --------------------------------------------------------- */
  const sec = track($('.sectors'));
  const sTrack = $('#sTrack');
  const vp = $('.sectors-viewport');
  const sBar = $('#sBar');
  const sIdx = $('#sIndex');
  let hActive = false;
  let hDist = 0;
  function setupH() {
    if (!sec) return;
    hActive = innerWidth > 900;
    if (!hActive) { sec.style.height = ''; sTrack.style.transform = ''; if (sTrack._s) sTrack._s.transform = ''; return; }
    hDist = Math.max(0, sTrack.scrollWidth - vp.clientWidth);
    sec.style.height = (innerHeight + hDist) + 'px';
  }
  const sN = sTrack ? sTrack.children.length : 0;
  function updateH(y) {
    if (!hActive) return;
    const r = box(sec, y);
    const total = r.height - VH;
    if (r.bottom < -VH || r.top > VH * 2) return;
    const p = total > 0 ? clamp(-r.top / total, 0, 1) : 0;
    setStyle(sTrack, 'transform', `translate3d(${(p * hDist).toFixed(1)}px, 0, 0)`);
    setStyle(sBar, 'transform', `scaleX(${p.toFixed(4)})`);
    const idx = String(Math.min(sN, Math.floor(p * (sN - 0.001)) + 1)).padStart(2, '0');
    if (sIdx.textContent !== idx) sIdx.textContent = idx;
  }
  function initSpotlights() {
    $$('.sector-card').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        el.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    });
  }

  /* ---------------------------------------------------------
     Ribbons: text slides along curved bands
     --------------------------------------------------------- */
  let vel = 0;
  let scrollDir = 1;
  const ribbonSec = track($('.ribbons'));
  const ribbons = $$('.ribbons textPath').map((tp) => ({ tp, dir: +tp.dataset.dir || 1, off: 0, period: 0 }));
  const rbA = ribbonSec && $('.rb-a', ribbonSec);
  const rbB = ribbonSec && $('.rb-b', ribbonSec);
  let rbScale = 1;
  let ribbonsVisible = false;
  function measureRibbons() {
    if (ribbonSec) {
      // the bands are HTML layers now: tilt them around the SVG's own origin, in its own units,
      // exactly as when the transform was applied inside the SVG
      const w = ribbonSec.clientWidth, h = ribbonSec.clientHeight;
      rbScale = Math.max(w / 1440, h / 520);
      const origin = `${((w - 1440 * rbScale) / 2).toFixed(1)}px ${((h - 520 * rbScale) / 2).toFixed(1)}px`;
      [rbA, rbB].forEach((el) => { if (el) el.style.transformOrigin = origin; });
    }
    ribbons.forEach((r) => {
      try { r.period = r.tp.parentNode.getComputedTextLength() / 3; } catch (e) { r.period = 0; }
      if (r.dir < 0) r.off = -r.period;
    });
    buildRibbonCanvas();
  }

  /* The moving ribbon text is drawn on a canvas from pre-rendered pieces.
     Redrawing ~380 letters along a curve every frame was the page's biggest cost;
     placing ready-made images along the curve is a fraction of that. Arabic is cut
     only after letters that never join to the next one, so every piece keeps its
     exact shape. Pieces sit on the curve the way SVG places glyphs: midpoint on the
     path, turned to its direction, baseline shifted by the text's dy. */
  const NON_JOINING = new Set('اأإآٱدذرزوؤةءى'.split(''));
  let rbCanvasOn = false;
  function splitPieces(text, rtl) {
    const out = [];
    let cur = '';
    const push = () => { if (cur) { out.push(cur); cur = ''; } };
    for (const ch of text) {
      if (!rtl || /[\s·.,\-–—]/.test(ch)) { push(); out.push(ch); continue; }
      cur += ch;
      if (NON_JOINING.has(ch)) push();
    }
    push();
    return rtl ? out.reverse() : out;          // RTL runs are laid along the path in reverse
  }
  function buildRibbonCanvas() {
    if (!ribbonSec || reduce || !window.CanvasRenderingContext2D) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = ribbonSec.clientWidth, h = ribbonSec.clientHeight;
    let ok = true;
    ribbons.forEach((r) => {
      const textEl = r.tp.parentNode;
      const cs = getComputedStyle(textEl);
      const size = parseFloat(cs.fontSize);
      const font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`;
      if (document.fonts && !document.fonts.check(font)) { ok = false; return; }
      const ls = parseFloat(cs.letterSpacing) || 0;
      const text = r.tp.textContent;
      const rtl = /[؀-ۿ]/.test(text);
      if (!r.cv) {
        r.cv = document.createElement('canvas');
        r.cv.className = 'rb-cv';
        r.cv.setAttribute('aria-hidden', 'true');
        r.svg = r.tp.closest('svg');
        r.svg.after(r.cv);
        r.ctx = r.cv.getContext('2d');
        r.path = document.getElementById(r.tp.getAttribute('href').slice(1));
      }
      r.cv.width = Math.round(w * dpr); r.cv.height = Math.round(h * dpr);
      r.S = rbScale * dpr;
      r.ox = (w - 1440 * rbScale) / 2 * dpr; r.oy = (h - 520 * rbScale) / 2 * dpr;
      r.dy = parseFloat(textEl.getAttribute('dy')) || 0;
      // path table (user units): position + direction every few units
      const L = r.path.getTotalLength();
      const N = Math.ceil(L / 3);
      r.L = L; r.step = L / N; r.px = new Float32Array(N + 1); r.py = new Float32Array(N + 1);
      for (let i = 0; i <= N; i++) { const q = r.path.getPointAtLength(i * r.step); r.px[i] = q.x; r.py[i] = q.y; }
      // sprites, rendered once at device resolution
      const m = document.createElement('canvas').getContext('2d');
      m.font = font; m.direction = rtl ? 'rtl' : 'ltr';
      const ascent = size * 1.15, H = size * 1.7, pad = 4;
      const cache = new Map();
      r.seq = splitPieces(text, rtl).map((piece) => {
        let sp = cache.get(piece);
        if (!sp) {
          const adv = m.measureText(piece).width + ls * [...piece].length;
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.ceil((adv + pad * 2) * r.S)); c.height = Math.ceil(H * r.S);
          const g = c.getContext('2d');
          g.scale(r.S, r.S); g.font = font; g.fillStyle = cs.fill; g.textBaseline = 'alphabetic';
          g.direction = rtl ? 'rtl' : 'ltr';
          // a piece's letter-spacing sits after its glyphs (LTR pieces are single letters)
          if (rtl) { g.textAlign = 'right'; if (/\S/.test(piece)) g.fillText(piece, pad + adv, ascent); }
          else { g.textAlign = 'left'; if (/\S/.test(piece)) g.fillText(piece, pad, ascent); }
          sp = { c, adv, w: adv + pad * 2, pad, ascent, H };
          cache.set(piece, sp);
        }
        return sp;
      });
      const total = r.seq.reduce((s, p) => s + p.adv, 0);
      r.period = total / 3;
      if (r.dir < 0 && !rbCanvasOn) r.off = -r.period;
    });
    rbCanvasOn = ok && ribbons.every((r) => r.seq);
    ribbons.forEach((r) => {
      if (!r.cv) return;
      r.cv.style.display = rbCanvasOn ? '' : 'none';
      r.svg.style.visibility = rbCanvasOn ? 'hidden' : '';
      if (rbCanvasOn) drawRibbon(r);
    });
  }
  function drawRibbon(r) {
    const g = r.ctx, S = r.S;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, r.cv.width, r.cv.height);
    let s = r.off;
    for (const sp of r.seq) {
      const mid = s + sp.adv / 2;
      s += sp.adv;
      if (mid < 0) continue;
      if (mid > r.L) break;
      const f = mid / r.step, i = Math.min(r.px.length - 2, f | 0), t = f - i;
      const x = r.px[i] + (r.px[i + 1] - r.px[i]) * t, y = r.py[i] + (r.py[i + 1] - r.py[i]) * t;
      const a = Math.atan2(r.py[i + 1] - r.py[i], r.px[i + 1] - r.px[i]);
      const c = Math.cos(a) * S, sn = Math.sin(a) * S;
      g.setTransform(c, sn, -sn, c, r.ox + x * S, r.oy + y * S);
      g.drawImage(sp.c, -sp.w / 2, r.dy - sp.ascent, sp.w, sp.H);
    }
  }
  function updateRibbons(dt) {
    ribbons.forEach((r) => {
      if (!r.period) return;
      const speed = (0.9 + Math.min(Math.abs(vel) * 0.35, 16)) * scrollDir * r.dir;
      r.off -= speed * dt;
      while (r.off <= -r.period) r.off += r.period;
      while (r.off > 0) r.off -= r.period;
      if (rbCanvasOn) { drawRibbon(r); return; }
      const v = r.off.toFixed(1);
      if (r.last !== v) { r.last = v; r.tp.setAttribute('startOffset', v); }
    });
  }
  function updateRibbonTilt(y) {
    if (!ribbonSec || reduce) return;
    const r = box(ribbonSec, y);
    if (r.bottom < 0 || r.top > VH) return;
    const p = (r.top + r.height / 2 - VH / 2) / VH;
    setStyle(rbA, 'transform', `translateY(${(p * 60 * rbScale).toFixed(1)}px) rotate(${(p * -3).toFixed(2)}deg)`);
    setStyle(rbB, 'transform', `translateY(${(p * -50 * rbScale).toFixed(1)}px) rotate(${(p * 2.5).toFixed(2)}deg)`);
  }
  if (ribbonSec) new IntersectionObserver(([e]) => { ribbonsVisible = e.isIntersecting; }).observe(ribbonSec);

  /* ---------------------------------------------------------
     Journey: winding path drawn with scroll
     --------------------------------------------------------- */
  const journey = track($('#journey'));
  const jDraw = $('#jDraw');
  const jHead = $('#jHead');
  const jSteps = $$('.jstep');
  let jLen = 0;
  let jPts = [];
  let jCum = [];
  function measureJourney() {
    if (!jDraw || !journey) return;
    const total = jDraw.getTotalLength();
    const w = journey.clientWidth / 1000;
    const h = journey.clientHeight / 1600;
    jPts = []; jCum = [];
    let acc = 0, prev = null;
    for (let i = 0; i <= 600; i++) {
      const q = jDraw.getPointAtLength(total * i / 600);
      const pt = { x: q.x * w, y: q.y * h };
      if (prev) acc += Math.hypot(pt.x - prev.x, pt.y - prev.y);
      jPts.push(pt); jCum.push(acc); prev = pt;
    }
    jLen = acc;
    jDraw.style.strokeDasharray = jLen.toFixed(1);
    jDraw._s = {};
    jDraw.style.strokeDashoffset = jLen.toFixed(1);
  }
  function jPointAt(len) {
    let lo = 0, hi = jCum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (jCum[m] < len) lo = m + 1; else hi = m; }
    return jPts[lo];
  }
  function updateJourney(y) {
    if (!journey || !jLen) return;
    const r = box(journey, y);
    const vh = VH;
    if (r.bottom < -vh || r.top > vh * 2) return;
    const p = reduce ? 1 : clamp((vh * 0.62 - r.top) / r.height, 0, 1);
    setStyle(jDraw, 'strokeDashoffset', (jLen * (1 - p)).toFixed(1));
    const pt = jPointAt(jLen * p);
    setStyle(jHead, 'transform', `translate(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px)`);
    setStyle(jHead, 'opacity', p > 0.002 && p < 0.998 ? '1' : '0');
    jSteps.forEach((s) => s.classList.toggle('on', p >= +s.dataset.at - 0.03));
  }

  /* ---------------------------------------------------------
     Progress + back to top
     --------------------------------------------------------- */
  const prog = $('.scroll-progress i');
  const toTop = $('#toTop');
  const ttProg = $('.tt-prog');
  function updateProgress(y) {
    const p = docMax > 0 ? clamp(y / docMax, 0, 1) : 0;
    setStyle(prog, 'transform', `scaleX(${p.toFixed(4)})`);
    setStyle(ttProg, 'strokeDashoffset', (157.08 * (1 - p)).toFixed(2));
    toTop.classList.toggle('show', y > VH * 0.8);
  }

  /* ---------------------------------------------------------
     Cursor + magnetic buttons
     --------------------------------------------------------- */
  let cursorTick = null;
  function initCursor() {
    if (!finePointer || reduce) return;
    const dot = $('.cursor-dot');
    const ring = $('.cursor-ring');
    let mx = -100, my = -100, rx = -100, ry = -100, shown = false;
    const hoverSel = 'a, button, [data-cursor], input, select, textarea, label';
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate(${mx}px, ${my}px)`;
      if (!shown) { shown = true; rx = mx; ry = my; body.classList.add('has-cursor'); }
    }, { passive: true });
    document.addEventListener('pointerover', (e) => { ring.classList.toggle('hover', !!(e.target.closest && e.target.closest(hoverSel))); });
    document.documentElement.addEventListener('mouseleave', () => { body.classList.remove('has-cursor'); shown = false; });
    addEventListener('pointerdown', () => ring.classList.add('down'));
    addEventListener('pointerup', () => ring.classList.remove('down'));
    cursorTick = () => {
      rx = lerp(rx, mx, 0.18); ry = lerp(ry, my, 0.18);
      ring.style.transform = `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px)`;
    };
  }
  function initMagnetic() {
    if (!finePointer || reduce) return;
    $$('.magnetic').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${(x * 0.18).toFixed(1)}px, ${(y * 0.3).toFixed(1)}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------------------------------------------------------
     Contact form (front-end only)
     --------------------------------------------------------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg, isError) {
    toastEl.textContent = msg;
    toastEl.classList.toggle('err', !!isError);
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 4000);
  }
  function initForm() {
    const form = $('#contactForm');
    if (!form) return;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      $$('[required]', form).forEach((f) => {
        const valid = f.checkValidity() && f.value.trim() !== '';
        f.closest('.field').classList.toggle('invalid', !valid);
        if (!valid) ok = false;
      });
      if (!ok) { toast('يرجى تعبئة الحقول المطلوبة بشكل صحيح', true); return; }
      toast('شكراً لتواصلك! تم استلام رسالتك وسيعود إليك فريقنا قريباً.');
      form.reset();
    });
    const clear = (e) => { const f = e.target.closest('.field'); if (f) f.classList.remove('invalid'); };
    form.addEventListener('input', clear);
    form.addEventListener('change', clear);
  }

  /* ---------------------------------------------------------
     Rolling digits (odometer)
     --------------------------------------------------------- */
  function buildOdo(el, digits, loops) {
    el.textContent = '';
    const strips = [];
    for (let i = 0; i < digits; i++) {
      const col = document.createElement('span');
      col.className = 'odo-col';
      const strip = document.createElement('span');
      strip.className = 'odo-strip';
      for (let l = 0; l < loops; l++) {
        for (let d = 0; d < 10; d++) {
          const s = document.createElement('span');
          s.textContent = d;
          strip.appendChild(s);
        }
      }
      col.appendChild(strip);
      el.appendChild(col);
      strips.push(strip);
    }
    return strips;
  }
  function setOdo(strips, value, loopIdx) {
    String(value).padStart(strips.length, '0').split('').forEach((ch, i) => {
      const idx = (loopIdx ? loopIdx[i] : 0) * 10 + +ch;
      strips[i].style.transform = `translate3d(0, ${-idx}em, 0)`;
    });
  }

  /* ---------------------------------------------------------
     Intro: rolling "07", mark comes into focus, then Enter
     --------------------------------------------------------- */
  function intro(onDone) {
    const el = $('#intro');
    if (!el) { onDone(); return; }
    const finish = () => { onDone(); };
    // only reduced motion skips the intro; a deep link (#contact…) plays it, then glides there
    if (reduce) { el.remove(); finish(); return; }

    // focus pull without animating a blur: a blurred and a sharp copy of the W cross-fade
    const markSvg = $('.intro-mark svg', el);
    if (markSvg) {
      markSvg.classList.add('im-soft');
      const sharp = markSvg.cloneNode(true);
      sharp.classList.remove('im-soft');
      sharp.classList.add('im-sharp');
      markSvg.after(sharp);
    }

    const strips = buildOdo($('#introOdo'), 2, 6);
    const bar = $('#introBar');
    const btn = $('#introEnter');
    strips[0].style.setProperty('--dur', '3.1s');
    strips[1].style.setProperty('--dur', '3.9s');

    let loaded = document.readyState === 'complete';
    addEventListener('load', () => { loaded = true; });
    setTimeout(() => { loaded = true; }, 6000);
    const t0 = performance.now();
    const ROLL = 4300;
    let ready = false;
    let leaving = false;

    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.classList.add('is-on');
      setOdo(strips, '07', [3, 5]);
    }));

    const tick = (now) => {
      const t = clamp((now - t0) / ROLL, 0, 1);
      const p = loaded ? t : Math.min(t, 0.85);
      bar.style.transform = `scaleX(${p.toFixed(3)})`;
      if (t >= 1 && loaded) { becomeReady(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    function becomeReady() {
      if (ready) return;
      ready = true;
      el.classList.add('is-ready');
      setTimeout(() => { try { btn.focus({ preventScroll: true }); } catch (e) { /* old browsers */ } }, 900);
    }

    function leave() {
      if (leaving) return;
      if (!ready) { becomeReady(); return; } // first nudge finishes the intro, second enters
      leaving = true;
      el.classList.add('is-leaving');
      removeEventListener('wheel', onWheel);
      removeEventListener('keydown', onKey);
      setTimeout(finish, 950);
      setTimeout(() => el.classList.add('is-gone'), 1250);
      setTimeout(() => el.remove(), 2300);
    }
    const onWheel = (e) => { if (e.deltaY > 8 && ready) leave(); };
    const onKey = (e) => { if (['Enter', ' ', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); leave(); } };
    let touchY = null;
    btn.addEventListener('click', leave);
    addEventListener('wheel', onWheel, { passive: true });
    addEventListener('keydown', onKey);
    el.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', (e) => {
      if (touchY !== null && touchY - e.changedTouches[0].clientY > 40 && ready) leave();
      touchY = null;
    });
  }

  /* ---------------------------------------------------------
     Smooth, weighted wheel scrolling (desktop mice/trackpads)
     --------------------------------------------------------- */
  const smooth = { on: finePointer && !reduce, cur: scrollY, target: scrollY, active: false, tween: null };
  const maxScroll = () => docMax;
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function scrollToY(y) {
    y = clamp(y, 0, maxScroll());
    if (!smooth.on) { window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); return; }
    const dist = Math.abs(y - scrollY);
    smooth.tween = { from: scrollY, to: y, t0: performance.now(), dur: clamp(600 + dist * 0.25, 700, 2200) };
    smooth.active = true;
  }
  function initSmooth() {
    if (!smooth.on) return;
    document.documentElement.style.scrollBehavior = 'auto';
    addEventListener('wheel', (e) => {
      if (e.ctrlKey || body.classList.contains('is-loading') || body.classList.contains('menu-open')) return;
      if (e.target.closest && e.target.closest('textarea, select, [data-native-scroll]')) return;
      e.preventDefault();
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 40; else if (e.deltaMode === 2) d *= innerHeight;
      if (!smooth.active || smooth.tween) { smooth.cur = scrollY; smooth.target = scrollY; smooth.tween = null; }
      smooth.target = clamp(smooth.target + d, 0, maxScroll());
      smooth.active = true;
    }, { passive: false });
    // keyboard, scrollbar drags and find-in-page take over natively
    const release = () => { smooth.active = false; smooth.tween = null; };
    addEventListener('keydown', (e) => { if (!/^(Shift|Control|Alt|Meta|Tab)$/.test(e.key)) release(); });
    addEventListener('pointerdown', (e) => { if (e.clientX > document.documentElement.clientWidth - 2 || e.clientX < 2) release(); });
  }
  function tickSmooth(dt) {
    if (!smooth.active) return;
    if (smooth.tween) {
      const tw = smooth.tween;
      const t = clamp((performance.now() - tw.t0) / tw.dur, 0, 1);
      smooth.cur = lerp(tw.from, tw.to, easeIO(t));
      smooth.target = smooth.cur;
      if (t >= 1) { smooth.active = false; smooth.tween = null; }
    } else {
      smooth.cur = lerp(smooth.cur, smooth.target, 1 - Math.pow(1 - 0.075, dt));
      if (Math.abs(smooth.target - smooth.cur) < 0.4) { smooth.cur = smooth.target; smooth.active = false; }
    }
    window.scrollTo(0, smooth.cur);
  }
  // in-page links glide instead of jumping
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    const id = a.getAttribute('href');
    const target = id === '#' ? null : document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    scrollToY(id === '#home' ? 0 : target.getBoundingClientRect().top + scrollY - 10);
    // the address stays clean, so a reload always starts with the intro
  });

  /* ---------------------------------------------------------
     Scroll HUD: rolling chapter number + chapter label
     --------------------------------------------------------- */
  const hud = $('#hud');
  const hudStrips = hud ? buildOdo($('#hudOdo'), 2, 1) : [];
  const hudName = $('#hudName');
  const hudRoman = $('#hudRoman');
  const hudBar = $('#hudBar');
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const chapters = [
    ['about', 'من نحن'], ['sectors', 'قطاعاتنا'], ['partners', 'شركاؤنا'],
    ['values', 'رؤيتنا وقيمنا'], ['process', 'منهجيتنا'], ['contact', 'تواصل معنا'],
  ].map(([id, name], i) => ({ el: track(document.getElementById(id)), name, i })).filter((c) => c.el);
  let hudCur = -1;
  function updateHud(y) {
    if (!hud) return;
    const mid = VH * 0.5;
    let cur = null;
    for (const c of chapters) {
      const r = box(c.el, y);
      if (r.top <= mid && r.bottom > mid) { cur = c; cur.p = clamp((mid - r.top) / r.height, 0, 1); }
    }
    const show = !!cur && !body.classList.contains('is-loading');
    hud.classList.toggle('show', show);
    if (!cur) return;
    if (cur.i !== hudCur) {
      hudCur = cur.i;
      setOdo(hudStrips, cur.i + 1);
      hudName.textContent = cur.name;
      hudRoman.textContent = ROMAN[cur.i];
    }
    setStyle(hudBar, 'transform', `scaleX(${cur.p.toFixed(4)})`);
    // the big number announces each chapter, then steps aside for the content
    hud.classList.toggle('num-off', cur.el.id === 'sectors' || cur.p > 0.2);
    // colour follows what is under the chapter label (bottom) and the number (top) separately
    hud.classList.toggle('on-dark', isDarkAt(VH - 32, y));
    hud.classList.toggle('num-dark', isDarkAt(140, y));
  }

  /* ---------------------------------------------------------
     Scene transitions: hero pulls back, sectors grow in
     --------------------------------------------------------- */
  const sectorsSticky = $('.sectors-sticky');
  // the dimming veil is its own layer: fading it never restyles the hero's SVG scene
  const heroDim = heroFrame ? heroFrame.appendChild(Object.assign(document.createElement('div'), { className: 'hero-dim' })) : null;
  function updateScenes(y) {
    if (reduce) return;
    if (heroFrame) {
      const h = G.get(heroFrame).h;
      if (y <= h * 1.2) {
        const p = clamp(y / h, 0, 1);
        heroScale = 1 - p * 0.08;
        setStyle(heroFrame, 'transform', p > 0 ? `scale(${heroScale.toFixed(4)})` : '');
        setStyle(heroDim, 'opacity', (p * 0.75).toFixed(3));
      }
    }
    if (sectorsSticky && hActive) {
      const r = box(sec, y);
      if (r.top > 0 && r.top < VH) {
        const q = 1 - r.top / VH;
        setStyle(sectorsSticky, 'transform', `scale(${(0.86 + 0.14 * easeIO(q)).toFixed(4)})`);
      } else setStyle(sectorsSticky, 'transform', '');
    }
  }

  /* ---------------------------------------------------------
     Pause looping animations in sections that are off-screen
     (and behind the intro), so only what you see is drawn
     --------------------------------------------------------- */
  const animSecs = $$('.hero, .trust, .sectors, .values, .process, .cta-wrap, .footer');
  const animVisible = new Set();
  const smilSvgs = new Map(animSecs.map((s) => [s, $$('svg', s).filter((v) => v.querySelector('animate, animateTransform, animateMotion'))]));
  function applyAnimPause() {
    const loading = body.classList.contains('is-loading');
    animSecs.forEach((s) => {
      const off = loading || !animVisible.has(s);
      if (s._off === off) return;
      s._off = off;
      s.classList.toggle('anim-off', off);
      smilSvgs.get(s).forEach((v) => { try { off ? v.pauseAnimations() : v.unpauseAnimations(); } catch (e) { /* no SMIL */ } });
    });
  }
  function initAnimPause() {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) animVisible.add(e.target); else animVisible.delete(e.target); });
      applyAnimPause();
    }, { rootMargin: '120px 0px' });
    animSecs.forEach((s) => io.observe(s));
  }

  /* ---------------------------------------------------------
     Main loop
     --------------------------------------------------------- */
  let needsUpdate = true;
  let lastScroll = -1;
  let prevY = scrollY;
  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(3, (now - lastT) / 16.67);
    lastT = now;
    tickSmooth(dt);
    const y = scrollY;
    const dy = y - prevY;
    prevY = y;
    if (dy !== 0) scrollDir = dy > 0 ? 1 : -1;
    vel = lerp(vel, dy, 0.15);

    if (y !== lastScroll || needsUpdate) {
      lastScroll = y;
      needsUpdate = false;
      // every update below reads only cached positions, so nothing forces a re-layout
      updateScenes(y);
      updateHud(y);
      updateHeader(y);
      updateProgress(y);
      updateHero(y);
      updateWords(y);
      updateH(y);
      updateJourney(y);
      updateRibbonTilt(y);
      updateSpy(y);
    }
    if (ribbonsVisible && !reduce) updateRibbons(dt);
    if (cursorTick) cursorTick();
    requestAnimationFrame(loop);
  }

  function onResize() {
    setupH();
    measureRibbons();
    measureJourney();
    measureGeo();
    needsUpdate = true;
  }
  // re-measure (once per frame at most) whenever the page height changes: images, fonts, reveals
  let resizeQueued = false;
  const queueResize = () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; onResize(); });
  };

  /* ---------------------------------------------------------
     Init
     --------------------------------------------------------- */
  $$('[data-split]').forEach(splitWords);
  prepareStatement();
  initReveal();
  buildScene();
  initParallax();
  initSpotlights();
  initCursor();
  initMagnetic();
  initForm();
  setupH();
  measureRibbons();
  measureJourney();
  measureGeo();
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  addEventListener('resize', queueResize);
  addEventListener('load', queueResize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueResize);
  if ('ResizeObserver' in window) {
    let lastH = 0;
    new ResizeObserver(() => {
      const h = document.documentElement.scrollHeight;
      if (h !== lastH) { lastH = h; queueResize(); }
    }).observe(body);
  }

  initSmooth();
  initAnimPause();
  applyAnimPause();
  intro(() => {
    body.classList.remove('is-loading');
    body.classList.add('is-loaded');
    applyAnimPause();
    onResize();
    // opened with a #section link: glide there once the hero has come in
    let target = null;
    try { target = deepLink && document.querySelector(deepLink); } catch (e) { /* not a valid id */ }
    if (target) setTimeout(() => scrollToY(deepLink === '#home' ? 0 : target.getBoundingClientRect().top + scrollY - 10), 700);
  });
  requestAnimationFrame(loop);
})();
