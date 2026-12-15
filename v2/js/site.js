/* Motion rebuilt from the Framer project with the same values: three-column splash, hero and tagline entrances,
   scroll transforms (scroll-linked, mapped the way Framer's runtime does), cursor variants, project image cursor, process track,
   photo zoom, footer curtain, case-study nav and cover parallax, Lenis smooth scroll (Framer Smooth Scroll, intensity 11).
   Added on top of Framer: page transitions with the splash columns, and a slow drift on the hero name.
   Also the local clock. Present mode is in deck.js. */
(function () {
  var d = document, root = d.documentElement, W = window;
  var mq = function (q) { return !!(W.matchMedia && W.matchMedia(q).matches); };
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var motion = root.classList.contains('motion') && !reduce;
  var fine = mq('(hover: hover) and (pointer: fine)');
  var presentURL = /[?&]present\b/.test(location.search);
  var now = function () { return (W.performance && performance.now()) || Date.now(); };
  var t0 = now();
  var $ = function (s, c) { return [].slice.call((c || d).querySelectorAll(s)); };
  var raf2 = function (f) { requestAnimationFrame(function () { requestAnimationFrame(f); }); };
  var bp = function () { var w = W.innerWidth; return w >= 1600 ? 'XL' : w >= 1200 ? 'L' : w >= 810 ? 'M' : 'S'; };

  // ---------------------------------------------------------------- springs -> CSS linear()
  function springCurve(k, c, m) {
    var x = 0, v = 0, dt = 1 / 1000, trace = [], end = 1;
    for (var i = 0; i < 4000; i++) {
      var a = (-k * (x - 1) - c * v) / m; v += a * dt; x += v * dt; trace.push(x);
      if (Math.abs(x - 1) > 0.002 || Math.abs(v) > 0.02) end = i + 1;
    }
    var n = 56, pts = ['0'];
    for (var j = 1; j < n; j++) pts.push(+trace[Math.max(0, Math.round(j / n * end) - 1)].toFixed(4));
    pts.push('1');
    return { e: 'linear(' + pts.join(', ') + ')', t: (end / 1000).toFixed(3) + 's' };
  }
  var SPRINGS = { reveal: [300, 60, 0.1], hero: [350, 50, 4], photo: [400, 60, 1], variant: [500, 60, 1], appear: [350, 60, 6], email: [400, 50, 1] };
  if (W.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)')) {
    Object.keys(SPRINGS).forEach(function (n) {
      var c = springCurve.apply(null, SPRINGS[n]);
      root.style.setProperty('--sp-' + n + '-e', c.e);
      root.style.setProperty('--sp-' + n + '-t', c.t);
    });
  }
  function Spring(k, c, m) { this.k = k; this.c = c; this.m = m; this.x = 0; this.v = 0; this.to = 0; }
  Spring.prototype.snap = function (x) { this.x = this.to = x; this.v = 0; };
  Spring.prototype.step = function (dt) {
    var n = Math.max(1, Math.ceil(dt / 0.002)), h = dt / n;
    for (var i = 0; i < n; i++) { var a = (-this.k * (this.x - this.to) - this.c * this.v) / this.m; this.v += a * h; this.x += this.v * h; }
    if (Math.abs(this.x - this.to) < 0.05 && Math.abs(this.v) < 0.05) { this.x = this.to; this.v = 0; return false; }
    return true;
  };
  var tasks = [], rafId = 0, last = 0;
  function tick(t) {
    var dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t;
    tasks = tasks.filter(function (f) { return f(dt); });
    rafId = tasks.length ? requestAnimationFrame(tick) : 0;
  }
  function run(f) { if (tasks.indexOf(f) < 0) tasks.push(f); if (!rafId) { last = now(); rafId = requestAnimationFrame(tick); } }

  // ---------------------------------------------------------------- smooth scroll
  var lenis = null;
  function lenisOn() { if (!reduce && !lenis && W.Lenis) lenis = new W.Lenis({ duration: 1.1, autoRaf: true, anchors: true }); }
  function lenisOff() { if (lenis) { lenis.destroy(); lenis = null; } }
  if (!presentURL) lenisOn();

  // ---------------------------------------------------------------- splash: after 1s the columns fold up (CSS: 1s each, 0.2s apart)
  // arriving from another page of the site (page transition), the curtain opens at once and without the name
  var splash = d.getElementById('splash');
  var fromNav = root.classList.contains('pt-in');
  try { sessionStorage.removeItem('pt'); } catch (e) {}
  var withSplash = !!splash && motion && !presentURL;
  var lead = withSplash ? (fromNav ? -1.45 : 0) : -1.6;
  if (splash && !withSplash) splash.parentNode.removeChild(splash);
  if (withSplash) {
    setTimeout(function () { splash.classList.add('go'); }, Math.max(0, (fromNav ? 120 : 1000) - (now() - t0)));
    setTimeout(function () { if (splash.parentNode) splash.parentNode.removeChild(splash); }, fromNav ? 1300 : 2600);
  }

  // ---------------------------------------------------------------- page transitions: the same white columns close over the page, then it changes
  if (motion) {
    var leaving = false;
    d.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      if (root.classList.contains('decking') || leaving) return;
      var url; try { url = new URL(a.getAttribute('href'), location.href); } catch (err) { return; }
      if (url.origin !== location.origin || !/(\.html|\/)$/.test(url.pathname)) return;
      if (url.pathname === location.pathname) return;               // same page, anchors scroll as usual
      e.preventDefault(); leaving = true;
      var c = d.createElement('div'); c.className = 'pt'; c.setAttribute('aria-hidden', 'true');
      c.innerHTML = '<i></i><i></i><i></i>'; d.body.appendChild(c);
      void c.offsetWidth; c.classList.add('on');
      try { sessionStorage.setItem('pt', '1'); } catch (err) {}
      setTimeout(function () { location.href = url.href; }, 780);
    });
    W.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;                                       // back/forward cache: lift the curtain again
      leaving = false;
      $('.pt').forEach(function (c) { c.parentNode.removeChild(c); });
    });
  }

  // ---------------------------------------------------------------- hero depth: the name drifts down at 30% of the scroll while Work slides over it
  var heroW = d.querySelector('.hero-w');
  if (heroW && motion) {
    var heroDrift = function () {
      var y = W.scrollY;
      if (y > W.innerHeight * 1.5) return;
      heroW.style.transform = y > 0 ? 'translate3d(0,' + (y * 0.3).toFixed(1) + 'px,0)' : '';
    };
    W.addEventListener('scroll', heroDrift, { passive: true }); heroDrift();
  }

  // hero name sizes come from CSS (Framer's runtime auto-fit, measured as a share of the title width)

  // ---------------------------------------------------------------- navbar: visitor's time zone and local time, like the Framer Time component
  var tz = d.querySelector('[data-tz]'), clk = d.querySelector('[data-clock]');
  if (W.Intl) {
    try { if (tz) tz.textContent = Intl.DateTimeFormat().resolvedOptions().timeZone || tz.textContent; } catch (e) {}
    if (clk) {
      var fmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      var tock = function () { clk.textContent = fmt.format(new Date()); };
      tock(); setInterval(tock, 10000);
    }
  }

  // ---------------------------------------------------------------- appear effects
  var pending = [];
  function show(el) { if (!el.classList.contains('in')) el.classList.add('in'); }
  function hide(el) { el.classList.remove('in'); }
  function showIn(scope) { if (scope.hasAttribute('data-m')) show(scope); $('[data-m], .ph', scope).forEach(show); }

  if (motion) {
    root.classList.add('m-prep');
    var timed = function (el, kind, sec) {
      el.setAttribute('data-m', kind);
      el.style.transitionDelay = Math.max(0, sec + lead - (now() - t0) / 1000).toFixed(3) + 's';
      pending.push(el);
    };
    $('.hero-t .n1').forEach(function (el) { timed(el, 'h70', 1.8); });
    $('.hero-t .n2').forEach(function (el) { timed(el, 'h70', 1.9); });
    $('.phead h1').forEach(function (el) { timed(el, 'h70', 2.0); });
    $('[data-cover]').forEach(function (el) { timed(el, 'h200', 1.8); });

    var small = bp() === 'S';
    // Framer Scroll Transforms ("Layer in View"): scroll-linked, not triggered. Framer's runtime maps progress with
    // offset ["start end", "end end"]: 0 when the layer's top meets the bottom of the screen, 1 when its bottom does.
    // Values are clamped, then smoothed by the effect's spring when it has one (the footer has none, so it tracks the scroll exactly).
    var SCRUB = [
      ['.about-lab h2, .about-r > p, .about-r > .btn', 'r3'],
      ['.plist .prow-in', 'r6'],
      ['.mlist .mrow, .mlist .mimg', 'r6'],
      ['.exp .top p, .exp .bottom > .btn, .svc-t, .svc-p, .clock .rcol p', 'r3'],
      ['.xpc p, .xpd', small ? 'r20' : 'r3'],
      ['[data-row]', 'r3'],
      ['.slide .s-p, .slide .note, .card, .nums > div, .steps li, .quotes blockquote, .ins li, .callout, .next .row2', 'r3'],
      ['.ph', 'ph'],
      ['.foot', 'foot']
    ];
    if (small) SCRUB.push(['.lsec .lab h2', 'r3'], ['.pi-n, .pi-h, .pi-p', 'r20']);
    // from-states (to-state is always identity); spring = the effect's transition
    var FROM = {
      r3: { o: 0, y: 40, sk: 3, sp: [300, 60, 0.1] }, r6: { o: 0, y: 40, sk: 6, sp: [300, 60, 0.1] },
      r20: { o: 0, y: 20, sk: 3, sp: [300, 60, 0.1] }, ph: { s: 1.25, sp: [400, 60, 1] }, foot: { o: 0, y: -280 }
    };
    // Framer Appear effects ("Layer in View", play once): the case-study titles
    var ONCE = [['.slide .s-label', 't20'], ['.slide .s-h, .next .big-link', 't40']];

    var scrubs = [];
    SCRUB.forEach(function (r) {
      $(r[0]).forEach(function (el) {
        if (el.hasAttribute('data-s') || el.hasAttribute('data-m')) return;
        el.setAttribute('data-s', r[1]);
        var f = FROM[r[1]];
        scrubs.push({ el: el, tg: r[1] === 'ph' ? el.querySelector('img') : el, f: f, sp: f.sp ? new Spring(f.sp[0], f.sp[1], f.sp[2]) : null, top: 0, h: 1, out: '' });
      });
    });
    var docTop = function (el) { var t = 0; while (el) { t += el.offsetTop; el = el.offsetParent; } return t; };
    var measureScrubs = function () { scrubs.forEach(function (o) { o.top = docTop(o.el); o.h = Math.max(1, o.el.offsetHeight); }); };
    var paint = function (o, p) {
      var f = o.f, q = 1 - p, css;
      if (f.s) css = 'scale(' + (1 + (f.s - 1) * q).toFixed(4) + ')';
      else css = 'translate3d(0,' + (f.y * q).toFixed(2) + 'px,0)' + (f.sk ? ' skewY(' + (f.sk * q).toFixed(3) + 'deg)' : '');
      var op = f.o === 0 ? p.toFixed(3) : '';
      var key = css + op;
      if (key === o.out) return;
      o.out = key;
      if (o.tg) { o.tg.style.transform = (p >= 0.9995 && !f.s) ? 'none' : css; if (op) o.tg.style.opacity = op; }
    };
    var progress = function (o, y, vh) { return Math.min(1, Math.max(0, (y + vh - o.top + 1.5) / o.h)); };   // 1.5px slack: the page end rounds
    var scrubStep = function (dt) {
      var y = W.scrollY, vh = W.innerHeight, moving = false;
      for (var i = 0; i < scrubs.length; i++) {
        var o = scrubs[i], p = progress(o, y, vh);
        if (o.sp) { o.sp.to = p; if (o.sp.x !== p || o.sp.v) { if (o.sp.step(dt)) moving = true; } paint(o, o.sp.x); }
        else paint(o, p);
      }
      return moving;
    };
    // finer settle threshold than the cursor springs: these run on 0..1
    scrubs.forEach(function (o) { if (o.sp) o.sp.step = function (dt) {
      var n = Math.max(1, Math.ceil(dt / 0.001)), h = dt / n;
      for (var i = 0; i < n; i++) { var a = (-this.k * (this.x - this.to) - this.c * this.v) / this.m; this.v += a * h; this.x += this.v * h; }
      if (Math.abs(this.x - this.to) < 0.0005 && Math.abs(this.v) < 0.005) { this.x = this.to; this.v = 0; return false; }
      return true;
    }; });
    var settle = function () { var y = W.scrollY, vh = W.innerHeight; scrubs.forEach(function (o) { var p = progress(o, y, vh); if (o.sp) o.sp.snap(p); paint(o, p); }); };
    measureScrubs(); settle();
    var kick = function () { run(scrubStep); };
    W.addEventListener('scroll', kick, { passive: true });
    var remeasure = function () { measureScrubs(); kick(); };
    W.addEventListener('resize', remeasure);
    W.addEventListener('load', remeasure);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(remeasure);
    if (W.ResizeObserver) new ResizeObserver(function () { remeasure(); }).observe(d.body);

    var onces = [];
    ONCE.forEach(function (r) { $(r[0]).forEach(function (el) { if (!el.hasAttribute('data-m') && !el.hasAttribute('data-s')) { el.setAttribute('data-m', r[1]); onces.push(el); } }); });

    void root.offsetWidth;
    root.classList.remove('m-prep');
    raf2(function () { pending.forEach(show); });

    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting || e.boundingClientRect.top < 0) { show(e.target); io.unobserve(e.target); } });
      }, { threshold: 0 });
      onces.forEach(function (el) { io.observe(el); });
    } else {
      onces.forEach(show);
    }

    // hero tagline: Framer text effect, one line at a time from 2s, 0.05s apart
    $('.hero-tag .tag').forEach(function (tag) {
      var original = tag.innerHTML, done = false;
      var split = function () {
        if (done) return; done = true;
        var words = tag.textContent.trim().split(/\s+/), spans = [];
        tag.textContent = '';
        words.forEach(function (w, i) { var s = d.createElement('span'); s.textContent = w; tag.appendChild(s); if (i < words.length - 1) tag.appendChild(d.createTextNode(' ')); spans.push(s); });
        var lines = [], top = null;
        spans.forEach(function (s) { if (top === null || Math.abs(s.offsetTop - top) > 2) { lines.push([]); top = s.offsetTop; } lines[lines.length - 1].push(s.textContent); });
        tag.textContent = '';
        var els = lines.map(function (l, i) {
          var s = d.createElement('span'); s.className = 'tl'; s.textContent = l.join(' ');
          s.setAttribute('data-m', 'h20');
          s.style.transitionDelay = Math.max(0, 2 + i * 0.05 + lead - (now() - t0) / 1000).toFixed(3) + 's';
          tag.appendChild(s); return s;
        });
        tag.classList.add('lined');
        void tag.offsetWidth;
        raf2(function () { els.forEach(show); });
        setTimeout(function () { tag.innerHTML = original; }, Math.max(0, (2 + lines.length * 0.05 + lead) * 1000 - (now() - t0)) + 1600);
      };
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(split); else split();
      setTimeout(split, 1500);
    });
  }

  // ---------------------------------------------------------------- cursors
  if (fine && motion) {
    root.classList.add('cur-on');
    var cur = d.createElement('div'); cur.className = 'cursor'; cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<span class="cd"><b>Email</b></span>';
    d.body.appendChild(cur);
    var cx = new Spring(400, 30, 0.1), cy = new Spring(400, 30, 0.1);        // Cursor (Default), follow spring
    var list = d.querySelector('.plist'), pv = null, pimg = null, px, py;
    if (list) {
      pv = d.createElement('div'); pv.className = 'preview'; pv.setAttribute('aria-hidden', 'true');
      pv.innerHTML = '<div class="pi"><img alt=""></div>'; pimg = pv.querySelector('img'); d.body.appendChild(pv);
      px = new Spring(500, 40, 1); py = new Spring(500, 40, 1);               // Cursor (Project), follow spring
      $('.plist .prow').forEach(function (r) { var i = new Image(); i.src = r.getAttribute('data-img'); });
    }
    var seen = false, mode = '', curLi = null;
    var dy = { '': -2, link: 2, mail: -2, img: -2, drag: -2 };
    var curB = cur.querySelector('b');                         // placement bottom + Framer offsets (-10, -18, -96)
    var follow = function (dt) {
      var a = cx.step(dt), b = cy.step(dt);
      cur.style.transform = 'translate3d(' + cx.x + 'px,' + (cy.x + dy[mode]) + 'px,0)';
      var c = false;
      if (pv) { c = px.step(dt) | py.step(dt); pv.style.transform = 'translate3d(' + (px.x - 400) + 'px,' + (py.x - 270) + 'px,0)'; }
      return a || b || c;
    };
    var setMode = function (m, row) {
      if (pv) {
        if (m === 'img') {
          var src = row.getAttribute('data-img');
          if (pimg.getAttribute('src') !== src) pimg.src = src;
          if (!pv.classList.contains('on')) { px.snap(cx.to); py.snap(cy.to); }
          pv.classList.add('on');
          var li = row.parentNode;
          if (curLi !== li) { if (curLi) curLi.classList.remove('on'); li.classList.add('on'); curLi = li; }
          list.classList.add('hov');
        } else {
          pv.classList.remove('on'); list.classList.remove('hov');
          if (curLi) { curLi.classList.remove('on'); curLi = null; }
        }
      }
      if (m === mode) return;
      cur.classList.remove('link', 'mail', 'img', 'drag'); if (m) cur.classList.add(m); mode = m;
      curB.textContent = m === 'drag' ? 'Drag' : 'Email';
    };
    d.addEventListener('mousemove', function (e) {
      cx.to = e.clientX; cy.to = e.clientY;
      if (pv) { px.to = e.clientX; py.to = e.clientY; }
      if (!seen) { seen = true; cx.snap(e.clientX); cy.snap(e.clientY); cur.classList.add('on'); }
      run(follow);
    }, { passive: true });
    d.addEventListener('mouseover', function (e) {
      var t = e.target && e.target.closest ? e.target : (e.target && e.target.parentElement);
      if (!t || !t.closest) return;
      var row = t.closest('.plist .prow');
      setMode(row ? 'img' : t.closest('.foot-t') ? 'mail' : t.closest('.ba-range') ? 'drag' : t.closest('a, button, [role="button"]') ? 'link' : '', row);
    });
    d.addEventListener('mouseout', function (e) { if (!e.relatedTarget) { cur.classList.remove('on'); seen = false; setMode(''); } });
  }

  // ---------------------------------------------------------------- before / after frames
  $('[data-ba]').forEach(function (fig) {
    var st = fig.querySelector('.ba-stage'), r = fig.querySelector('.ba-range'), touched = false, base = +r.value || 50;   // some frames start off-centre, where the new design has its content
    var set = function (v) { st.style.setProperty('--p', v + '%'); };
    r.addEventListener('input', function () { touched = true; set(r.value); });
    r.addEventListener('pointerdown', function () { touched = true; st.classList.add('drag'); });
    var up = function () { st.classList.remove('drag'); if (root.classList.contains('decking')) r.blur(); };   // arrows go back to the slides
    r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
    // the first time it comes into view, the line sweeps across once so it reads as something to drag
    if (motion && 'IntersectionObserver' in W) {
      var seenBa = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        seenBa.disconnect();
        var t0b = 0;
        run(function () {
          if (touched) return false;
          if (!t0b) t0b = now();
          var t = Math.min(1, (now() - t0b) / 1600);
          var v = base + Math.min(28, 92 - base) * Math.sin(t * Math.PI) * (1 - t * 0.35);      // out to the right and back
          set(v.toFixed(2)); r.value = v;
          if (t >= 1) { set(base); r.value = base; return false; }
          return true;
        });
      }, { threshold: 0.6 });
      seenBa.observe(st);
    }
  });

  // ---------------------------------------------------------------- process: scroll target transform, x 0 -> end, spring 400/50/0.1
  var proc = d.querySelector('.process'), track = proc && proc.querySelector('.track'), pin = proc && proc.querySelector('.proc-pin');
  if (proc && track && !reduce) {
    var END = { XL: -2000, L: -2050, M: -1420 };
    var tx = new Spring(400, 50, 0.1), geo = null;
    var trackStep = function (dt) { var on = tx.step(dt); track.style.transform = 'translate3d(' + tx.x.toFixed(2) + 'px,0,0)'; return on; };
    var measure = function () {
      var top = proc.getBoundingClientRect().top + W.scrollY;
      var pinTop = pin.getBoundingClientRect().top + W.scrollY;
      var off = track.getBoundingClientRect().bottom - pin.getBoundingClientRect().top;   // track bottom inside the pinned wrapper
      geo = { s0: top + off - W.innerHeight, s1: top + proc.offsetHeight - W.innerHeight };
      if (pinTop < top) geo.s0 = top + off - W.innerHeight;
    };
    var aim = function () {
      var b = bp(); if (b === 'S' || b === 'M') return;   // phones and tablets: the steps stack, no sideways track
      if (!geo) measure();
      var p = Math.min(1, Math.max(0, (W.scrollY - geo.s0) / Math.max(1, geo.s1 - geo.s0)));
      tx.to = p * END[b]; run(trackStep);
    };
    var size = function () { geo = null; var b = bp(); if (b === 'S' || b === 'M') { track.style.transform = ''; tx.snap(0); return; } measure(); aim(); };
    W.addEventListener('scroll', aim, { passive: true });
    W.addEventListener('resize', size);
    W.addEventListener('load', size);
    size();
  }

  // ---------------------------------------------------------------- case studies: nav hides on scroll down (y -108, fade), cover parallax speed 85
  var nav = d.querySelector('.pnav'), lastY = W.scrollY;
  var cover = d.querySelector('[data-cover] img');
  var onScroll = function () {
    var y = W.scrollY;
    if (nav && !root.classList.contains('decking')) {
      if (y > lastY + 2 && y > 40) nav.classList.add('away');
      else if (y < lastY - 2 || y <= 40) nav.classList.remove('away');
      root.classList.toggle('pnav-away', nav.classList.contains('away'));
      nav.classList.toggle('solid', y > 40);
    }
    lastY = y;
    if (cover && motion && bp() !== 'S' && !root.classList.contains('decking')) cover.style.transform = 'translate3d(0,' + (y * 0.15).toFixed(1) + 'px,0)';
  };
  if (nav || cover) { W.addEventListener('scroll', onScroll, { passive: true }); onScroll(); }

  // present mode lives in deck.js
  var pad = function (n) { return n < 10 ? '0' + n : '' + n; };

  // ---------------------------------------------------------------- read more: one line per part first, the full text on request
  // [GLANCE] Without this script everything shows in full; with it, the glance is the default and a button opens the rest.
  root.classList.add('mo-on');
  $('[data-more]').forEach(function (b) {
    b.addEventListener('click', function () {
      var sc = b.closest('[data-more-scope]'); if (!sc) return;
      var open = sc.classList.toggle('open');
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (lenis && lenis.resize) lenis.resize();
    });
  });
  $('details').forEach(function (dt) { dt.addEventListener('toggle', function () { if (lenis && lenis.resize) lenis.resize(); }); });

  // ---------------------------------------------------------------- screen flows: Back/Next step one frame; hidden when every frame fits
  $('[data-sflow]').forEach(function (fl) {
    var row = fl.querySelector('.sf-s'), prev = fl.querySelector('.sf-prev'), next = fl.querySelector('.sf-next');
    var step = function () { var it = row.querySelector('.sf-i'); return it ? it.getBoundingClientRect().width + parseFloat(getComputedStyle(row).columnGap || 32) : 300; };
    var sync = function () {
      var max = row.scrollWidth - row.clientWidth - 2;
      fl.classList.toggle('fits', max <= 0);
      prev.disabled = row.scrollLeft <= 2; next.disabled = row.scrollLeft >= max;
    };
    prev.addEventListener('click', function () { row.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }); });
    next.addEventListener('click', function () { row.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }); });
    row.addEventListener('scroll', sync, { passive: true }); W.addEventListener('resize', sync); W.addEventListener('load', sync); sync();
  });

  // ---------------------------------------------------------------- story chapters: a rail that fills as you move through each chapter
  var chs = $('[data-ch]');
  if (chs.length) {
    var order = [], byN = {};
    chs.forEach(function (s) {
      var n = +s.getAttribute('data-ch');
      if (!byN[n]) { byN[n] = { n: n, name: s.getAttribute('data-chn'), els: [] }; order.push(byN[n]); }
      byN[n].els.push(s);
    });
    var rail = d.createElement('nav');
    rail.className = 'chrail'; rail.setAttribute('aria-label', 'Chapters');
    rail.innerHTML = '<div class="chrail-s">' + order.map(function (c) {
      return '<button type="button" aria-label="Chapter ' + c.n + ': ' + c.name + '"><i></i></button>';
    }).join('') + '</div><span class="chrail-t" aria-hidden="true"><b></b><span></span></span>';
    d.body.appendChild(rail);
    var bars = rail.querySelectorAll('.chrail-s i'), tB = rail.querySelector('.chrail-t b'), tS = rail.querySelector('.chrail-t span'), shown = -1;
    // [SECBAR 2026-12-01] Aman: "The jump to the section should be always visible." A bar of every chapter, by name,
    // pinned under the header. When the header slides away on the way down, the bar moves up and stays.
    // It replaces the side rail, so its progress lines carry over: each chapter's line fills as you read it.
    var sec = null, secItems = [], secLines = [];
    if (nav) {
      sec = d.createElement('nav');
      sec.className = 'secbar'; sec.setAttribute('aria-label', 'Sections');
      sec.innerHTML = '<ol class="secbar-s">' + order.map(function (c, i) {
        return '<li><button type="button" data-i="' + i + '"><b>' + pad(c.n) + '</b><span>' + c.name + '</span><i aria-hidden="true"></i></button></li>';
      }).join('') + '</ol>';
      nav.parentNode.insertBefore(sec, nav.nextSibling);
      root.classList.add('has-secbar');
      secItems = Array.prototype.slice.call(sec.querySelectorAll('button'));
      secLines = sec.querySelectorAll('i');
      var phSet = function () { root.style.setProperty('--ph', Math.round(nav.getBoundingClientRect().height) + 'px'); };
      if (W.ResizeObserver) new ResizeObserver(phSet).observe(nav);
      phSet();
    }
    // land a chapter just under whatever is pinned at the top, not behind it
    // going up brings the header back too, so leave room for both; going down, only the bar stays
    var goCh = function (i, again) {
      var el = order[i].els[0], to = el.getBoundingClientRect().top + W.scrollY;
      var gap = (sec ? sec.offsetHeight : 0) + 24 + (to < W.scrollY && nav ? nav.offsetHeight : 0);
      // pictures load on the way and can shift the page, so check the landing once and correct it
      var fix = function () {
        if (again) return;
        var want = (sec ? sec.getBoundingClientRect().bottom : 0) + 24, now = el.getBoundingClientRect().top;
        if (Math.abs(now - want) > 8) goCh(i, true);
      };
      if (lenis) lenis.scrollTo(to - gap, { onComplete: fix, immediate: !!again });
      else { W.scrollTo({ top: to - gap, behavior: (reduce || again) ? 'auto' : 'smooth' }); setTimeout(fix, reduce ? 50 : 900); }
    };
    secItems.forEach(function (btn, i) { btn.addEventListener('click', function () { goCh(i); }); });
    // the summary's list of sections lands the same way
    $('.ptoc a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href').slice(1), idx = -1;
        order.forEach(function (c, i) { if (c.els[0].id === id) idx = i; });
        if (idx < 0) return;
        e.preventDefault(); e.stopPropagation(); goCh(idx);
      });
    });
    Array.prototype.forEach.call(rail.querySelectorAll('button'), function (btn, i) { btn.addEventListener('click', function () { goCh(i); }); });
    // [GLANCE] point at the rail and every chapter shows by name, on its own card (the rail blends with the page; the card must not)
    var peek = d.createElement('div');
    peek.className = 'chrail-p t-b6'; peek.setAttribute('aria-hidden', 'true');
    peek.innerHTML = order.map(function (c, i) { return '<button type="button" tabindex="-1" data-i="' + i + '"><b>' + pad(c.n) + '</b>' + c.name + '</button>'; }).join('');
    d.body.appendChild(peek);
    var peekT, peekOn = function () { clearTimeout(peekT); if (rail.classList.contains('on')) peek.classList.add('on'); },
        peekOff = function () { clearTimeout(peekT); peekT = setTimeout(function () { peek.classList.remove('on'); }, 220); };
    [rail, peek].forEach(function (el) { el.addEventListener('mouseenter', peekOn); el.addEventListener('mouseleave', peekOff); });
    rail.addEventListener('focusin', peekOn); rail.addEventListener('focusout', peekOff);
    Array.prototype.forEach.call(peek.querySelectorAll('button'), function (btn) {
      btn.addEventListener('click', function () { goCh(+btn.getAttribute('data-i')); peek.classList.remove('on'); });
    });
    var railTick = function () {
      var vh = W.innerHeight, mid = vh * 0.5, cur = 0;
      var top0 = order[0].els[0].getBoundingClientRect().top;
      var lastC = order[order.length - 1], bot = lastC.els[lastC.els.length - 1].getBoundingClientRect().bottom;
      rail.classList.toggle('on', top0 < vh * 0.6 && bot > vh * 0.4);
      order.forEach(function (c, i) {
        var t = c.els[0].getBoundingClientRect().top, b = c.els[c.els.length - 1].getBoundingClientRect().bottom;
        var fr = Math.min(1, Math.max(0, (mid - t) / Math.max(1, b - t))).toFixed(3);
        bars[i].style.setProperty('--f', fr);
        if (secLines[i]) secLines[i].style.setProperty('--f', fr);
        if (t <= mid) cur = i;
      });
      if (cur !== shown) {
        shown = cur; tB.textContent = pad(order[cur].n); tS.textContent = order[cur].name;
        Array.prototype.forEach.call(peek.querySelectorAll('button'), function (b, i) { b.classList.toggle('cur', i === cur); });
        secItems.forEach(function (b, i) {
          b.classList.toggle('cur', i === cur);
          if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        });
        // on a phone the bar scrolls sideways: keep the current chapter in view without moving the page
        if (sec && secItems[cur]) {
          var ol = sec.firstChild, it = secItems[cur].parentNode;
          if (ol.scrollWidth > ol.clientWidth) ol.scrollTo({ left: Math.max(0, it.offsetLeft - 16), behavior: reduce ? 'auto' : 'smooth' });
        }
      }
      if (!rail.classList.contains('on')) peek.classList.remove('on');
    };
    W.addEventListener('scroll', railTick, { passive: true });
    W.addEventListener('resize', railTick);
    W.addEventListener('load', railTick);
    railTick();
  }
})();

/* [HOME] Each company gets its own homepage (a folder like /v2/b7q4m2/). Remember which homepage the visitor came from,
   so "Back to home" and "All work" on a case study lead back to that same page, not the general one. */
(function () {
  try {
    var p = location.pathname;
    if (/\/work\/[^\/]+\.html$/.test(p)) {
      var h = localStorage.getItem('home');
      if (!h || !/^\/[\w\/-]*\/$/.test(h)) return;
      document.querySelectorAll('a[href^="../index.html"]').forEach(function (a) {
        var hash = a.getAttribute('href').split('#')[1];
        a.setAttribute('href', h + (hash ? '#' + hash : ''));
      });
    } else if (document.querySelector('.hero')) {
      localStorage.setItem('home', p.replace(/index\.html$/, ''));
    }
  } catch (e) {}
})();

/* [VIDCOVER] Looping cover videos: only the one on show plays, only while on screen, and none for people who ask for less motion. */
(function () {
  var vs = [].slice.call(document.querySelectorAll('video.pvid')); if (!vs.length) return;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) { vs.forEach(function (v) { v.controls = true; }); return; }
  if (!('IntersectionObserver' in window)) { vs.forEach(function (v) { if (v.offsetParent) v.play().catch(function () {}); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { var v = e.target;
      if (e.isIntersecting && v.offsetParent) { v.preload = 'auto'; var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); });
  }, { threshold: 0.2 });
  vs.forEach(function (v) { io.observe(v); });
})();
