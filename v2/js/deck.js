/* Present mode. The case study becomes a 16:9 deck: each slide's own content moves onto a 1600 x 900 stage that
   scales to the screen, so every slide keeps the same margins, type and frame on any display, and nothing is cut.
   P or the Present button opens it. Arrows, space, Page Up/Down, Home and End move. F full screen, N notes,
   S presenter view in a second window, Esc leaves. ?present opens the page straight into the deck.
   Speaker notes are encrypted (AES-GCM with a key from a passphrase through PBKDF2) and only open with the passphrase. */
(function () {
  var d = document, root = d.documentElement, W = window;
  var slides = [].slice.call(d.querySelectorAll('.slide'));
  if (!slides.length) return;
  var presenterMode = /[?&]presenter\b/.test(location.search);
  var page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
  var title = ((d.querySelector('.phead h1') || {}).textContent || d.title).trim();
  var reduce = !!(W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var chan = 'BroadcastChannel' in W ? new BroadcastChannel('deck:' + page) : null;
  var VW = 1600, VH = 900, PASS_KEY = 'deck-pass';
  var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
  var mk = function (tag, cls, html) { var e = d.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ICON = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'
  };

  // ---------------------------------------------------------------- what each slide is: kind, colour, chapter, headline
  function bgOf(s) {
    for (var e = s; e && e !== root; e = e.parentElement) {
      var c = getComputedStyle(e).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(c)) return c;
    }
    return getComputedStyle(d.body).backgroundColor || '#fff';
  }
  function lum(c) { var m = (c.match(/[\d.]+/g) || [255, 255, 255]).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; }
  var lastCh = null;
  var info = slides.map(function (s) {
    var k = s.classList.contains('phead') ? 'title' : s.classList.contains('pcover') ? 'cover'
      : s.classList.contains('pcontent') ? 'summary' : s.classList.contains('next') ? 'end' : 'slide';
    if (s.hasAttribute('data-ch')) lastCh = { n: +s.getAttribute('data-ch'), name: s.getAttribute('data-chn') };
    var bg = bgOf(s), h = s.querySelector('.s-h, h1, .big-link');
    var visual = !!s.querySelector('img, .ba, .sysmap, .iters, .flow, .sflow');
    return { s: s, k: k, bg: bg, dark: lum(bg) < 0.5, ch: k === 'slide' ? lastCh : null, head: h ? h.textContent.trim() : '',
             visual: visual, nodes: [].slice.call(s.childNodes) };
  });
  var N = info.length;

  // the words a slide carries on the page but drops on stage, so the speaker still has them
  function hiddenText(i) {
    var it = info[i], out = '', q = function (sel) { var r = []; it.nodes.forEach(function (n) { if (n.querySelectorAll) r = r.concat([].slice.call(n.querySelectorAll(sel))); }); return r; };
    if (it.visual) {
      q('.s-p').forEach(function (p) { out += '<p>' + esc(p.textContent.trim()) + '</p>'; });
      q('.story li').forEach(function (li) {
        var k = li.querySelector('span'), v = li.querySelector('p');
        out += '<p><b>' + esc(k ? k.textContent.trim() : '') + '.</b> ' + esc(v ? v.textContent.trim() : '') + '</p>';
      });
    }
    q('.note:not(.keep)').forEach(function (p) { out += '<p class="src">' + esc(p.textContent.trim()) + '</p>'; });
    return out;
  }

  // ---------------------------------------------------------------- the stage: one 1600 x 900 frame, used by the deck and by the previews
  function stageHTML() {
    return '<div class="dk-eyebrow t-h2"></div><div class="dk-slot"><div class="dk-fit"></div></div>' +
      '<div class="dk-foot"><span class="dk-name"></span><span class="dk-count"></span></div><div class="dk-bar"><i></i></div>';
  }
  // put slide i on a stage: its own nodes (the deck) or a copy of them (a preview)
  function fill(stage, i, copy) {
    var it = info[i], fit = stage.querySelector('.dk-fit'), slot = stage.querySelector('.dk-slot');
    var s = mk('div', 'dk-s ' + it.s.className + (it.visual ? ' vis' : ''));
    it.nodes.forEach(function (n) {
      var c = copy ? n.cloneNode(true) : n;
      if (copy && c.querySelectorAll) [].forEach.call(c.querySelectorAll('img[loading]'), function (im) { im.loading = 'eager'; });
      s.appendChild(c);
    });
    fit.innerHTML = ''; fit.appendChild(s);
    ['k-title', 'k-cover', 'k-summary', 'k-end', 'k-slide', 'is-dark'].forEach(function (c) { stage.classList.remove(c); });
    stage.classList.add('k-' + it.k); if (it.dark) stage.classList.add('is-dark');
    stage.style.background = it.bg;
    var eb = stage.querySelector('.dk-eyebrow');
    eb.innerHTML = it.ch ? '<span>' + pad(it.ch.n) + '</span><i></i><span>' + esc(it.ch.name) + '</span>' : (it.k === 'summary' ? '<span>Overview</span>' : '');
    stage.querySelector('.dk-name').textContent = title;
    stage.querySelector('.dk-count').textContent = pad(i + 1) + ' / ' + pad(N);
    stage.querySelector('.dk-bar').style.setProperty('--p', (N > 1 ? (i / (N - 1)) * 100 : 100).toFixed(2) + '%');
    refit(stage);
    [].forEach.call(s.querySelectorAll('img'), function (im) { if (!im.complete) im.addEventListener('load', function () { refit(stage); }, { once: true }); });
    return s;
  }
  // shrink a slide that would run past the frame, never grow it
  function refit(stage) {
    var fit = stage.querySelector('.dk-fit'), slot = stage.querySelector('.dk-slot');
    if (!fit || !slot) return;
    fit.style.setProperty('--f', 1); slot.classList.remove('top');
    var avail = slot.clientHeight, h = fit.scrollHeight;
    if (h > avail + 1) { fit.style.setProperty('--f', Math.max(0.5, avail / h).toFixed(4)); slot.classList.add('top'); }
  }
  function scaleTo(stage, w, h) { stage.style.setProperty('--s', Math.min(w / VW, h / VH).toFixed(5)); }

  // ---------------------------------------------------------------- notes: fetched encrypted, opened with the passphrase
  var NOTES = null, notesFile = null, notesWait = [];
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function getFile() {
    if (notesFile) return Promise.resolve(notesFile);
    var v = (d.querySelector('script[src*="deck.js"]') || {}).src || '', m = v.match(/[?&]v=([^&]+)/);
    return fetch('../notes/' + page + '.json' + (m ? '?v=' + m[1] : ''), { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { notesFile = j; return j; });
  }
  function unlock(pass) {
    if (!(W.crypto && crypto.subtle)) return Promise.reject(new Error('nocrypto'));
    return getFile().then(function (f) {
      if (!f) throw new Error('nofile');
      var te = new TextEncoder();
      return crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (km) {
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(f.salt), iterations: f.it, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      }).then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(f.iv) }, key, b64(f.ct)); });
    }).then(function (buf) {
      NOTES = JSON.parse(new TextDecoder().decode(buf));
      notesWait.splice(0).forEach(function (f) { f(); });
      return NOTES;
    });
  }
  function remembered() { try { return localStorage.getItem(PASS_KEY); } catch (e) { return null; } }
  function remember(p) { try { localStorage.setItem(PASS_KEY, p); } catch (e) {} }
  function tryRemembered() { var p = remembered(); return p ? unlock(p).catch(function () { return null; }) : Promise.resolve(null); }

  function notesHTML(i) {
    var n = NOTES && NOTES.slides && NOTES.slides[i], out = '';
    if (n) {
      if (n.say) out += '<section class="nt-say"><h4>Say</h4>' + n.say.split('\n').map(function (p) { return '<p>' + p + '</p>'; }).join('') + '</section>';
      if (n.deep && n.deep.length) out += '<section class="nt-deep"><h4>Go deeper</h4><ul>' + n.deep.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></section>';
      if (n.ask && n.ask.length) out += '<section class="nt-ask"><h4>If they ask</h4>' + n.ask.map(function (qa) { return '<p class="q">' + qa[0] + '</p><p class="a">' + qa[1] + '</p>'; }).join('') + '</section>';
      if (n.next) out += '<section class="nt-next"><h4>Into the next slide</h4><p>' + n.next + '</p></section>';
    }
    var hid = hiddenText(i);
    if (hid) out += '<section class="nt-hid"><h4>On the page, not on the slide</h4>' + hid + '</section>';
    return out || '<p class="nt-none">No notes for this slide.</p>';
  }
  function lockHTML(msg) {
    return '<form class="nt-lock"><h4>Speaker notes are locked</h4><p>' + (msg || 'Type the passphrase to open them.') + '</p>' +
      '<input type="password" autocomplete="current-password" aria-label="Passphrase" required>' +
      '<label><input type="checkbox" checked> Remember on this computer</label><button type="submit">Open notes</button></form>';
  }
  // fill a box with the notes for slide i, or with the lock form
  function renderNotes(box, i, onOpen) {
    if (NOTES) { box.innerHTML = notesHTML(i); return; }
    box.innerHTML = lockHTML();
    var f = box.querySelector('form'), inp = f.querySelector('input[type=password]'), keep = f.querySelector('input[type=checkbox]');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var p = inp.value; f.classList.add('busy');
      unlock(p).then(function () {
        if (keep.checked) remember(p);
        if (chan) chan.postMessage({ t: 'pass', p: p });
        onOpen && onOpen();
      }).catch(function (err) {
        f.classList.remove('busy');
        var m = f.querySelector('p');
        m.textContent = err && err.message === 'nofile' ? 'There are no notes for this page yet.' : 'That passphrase didn’t open the notes.';
        inp.select();
      });
    });
    setTimeout(function () { inp.focus(); }, 30);
  }

  // ================================================================= the presenter window
  if (presenterMode) {
    root.classList.add('pv-mode');
    var pv = mk('div', 'pv');
    pv.innerHTML =
      '<header class="pv-top"><b class="pv-title"></b><span class="pv-count"></span><span class="pv-sp"></span>' +
      '<span class="pv-time" title="Time since you started"></span><button type="button" class="pv-reset">Reset</button><span class="pv-clock"></span></header>' +
      '<div class="pv-main"><div class="pv-left"><div class="pv-cur"><div class="pv-frame"><div class="dk-stage">' + stageHTML() + '</div></div></div>' +
      '<div class="pv-nextw"><span class="pv-lab">Next</span><div class="pv-frame sm"><div class="dk-stage">' + stageHTML() + '</div></div></div>' +
      '<div class="pv-status"></div></div><div class="pv-notes" tabindex="-1"></div></div>' +
      '<footer class="pv-nav"><button type="button" data-a="prev">' + ICON.prev + 'Previous</button><button type="button" data-a="start">Start the deck</button>' +
      '<button type="button" data-a="next">Next' + ICON.next + '</button></footer>';
    d.body.appendChild(pv);
    d.title = title + ', presenter view';
    pv.querySelector('.pv-title').textContent = title;
    var at = 0, t0 = Date.now(), live = false;
    var curStage = pv.querySelector('.pv-cur .dk-stage'), nextStage = pv.querySelector('.pv-nextw .dk-stage');
    var notesBox = pv.querySelector('.pv-notes'), status = pv.querySelector('.pv-status');
    var sizeFrames = function () {
      [].forEach.call(pv.querySelectorAll('.pv-frame'), function (f) { var st = f.querySelector('.dk-stage'); scaleTo(st, f.clientWidth, f.clientHeight); refit(st); });
    };
    var show = function (i) {
      at = Math.max(0, Math.min(N - 1, i));
      fill(curStage, at, true);
      if (at + 1 < N) { fill(nextStage, at + 1, true); nextStage.parentNode.parentNode.classList.remove('done'); }
      else nextStage.parentNode.parentNode.classList.add('done');
      pv.querySelector('.pv-count').textContent = pad(at + 1) + ' / ' + pad(N);
      renderNotes(notesBox, at, function () { show(at); });
      notesBox.scrollTop = 0;
      sizeFrames();
    };
    var send = function (i) { show(i); if (chan) chan.postMessage({ t: 'go', i: at }); };
    var setLive = function (on) {
      live = on;
      status.textContent = on ? 'The deck is open and follows this window.' : 'The deck isn’t open. Start it in the other window, or press Start the deck.';
      pv.classList.toggle('is-live', on);
    };
    pv.querySelector('[data-a=prev]').addEventListener('click', function () { send(at - 1); });
    pv.querySelector('[data-a=next]').addEventListener('click', function () { send(at + 1); });
    pv.querySelector('[data-a=start]').addEventListener('click', function () { if (chan) chan.postMessage({ t: 'start', i: at }); });
    pv.querySelector('.pv-reset').addEventListener('click', function () { t0 = Date.now(); tickClock(); });
    d.addEventListener('keydown', function (e) {
      var t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(ArrowRight|ArrowDown|PageDown| )$/.test(e.key)) { e.preventDefault(); send(at + 1); }
      else if (/^(ArrowLeft|ArrowUp|PageUp)$/.test(e.key)) { e.preventDefault(); send(at - 1); }
      else if (e.key === 'Home') { e.preventDefault(); send(0); }
      else if (e.key === 'End') { e.preventDefault(); send(N - 1); }
    });
    var tickClock = function () {
      var s = Math.floor((Date.now() - t0) / 1000);
      pv.querySelector('.pv-time').textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
      pv.querySelector('.pv-clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    };
    setInterval(tickClock, 1000); tickClock();
    W.addEventListener('resize', sizeFrames);
    if (chan) {
      chan.onmessage = function (m) {
        var x = m.data || {};
        if (x.t === 'at') { setLive(x.i != null); if (x.i != null && x.i !== at) show(x.i); }
        else if (x.t === 'off') setLive(false);
      };
      chan.postMessage({ t: 'hello' });
    }
    setLive(false);
    show(0);
    tryRemembered().then(function (ok) { if (ok) show(at); });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(sizeFrames);
    W.addEventListener('load', sizeFrames);
    return;
  }

  // ================================================================= the deck, in this window
  var deck = mk('div', 'deck');
  deck.hidden = true;
  deck.setAttribute('role', 'dialog'); deck.setAttribute('aria-modal', 'true'); deck.setAttribute('aria-label', title + ', presentation');
  deck.setAttribute('data-lenis-prevent', '');
  deck.innerHTML = '<div class="dk-stage">' + stageHTML() + '</div>' +
    '<aside class="dk-notes" hidden aria-label="Speaker notes"><div class="dk-notes-in"></div></aside>' +
    '<div class="dk-ctl" aria-label="Presentation controls">' +
    '<button type="button" data-a="prev" aria-label="Previous slide">' + ICON.prev + '</button>' +
    '<button type="button" data-a="next" aria-label="Next slide">' + ICON.next + '</button><i></i>' +
    '<button type="button" data-a="notes" aria-keyshortcuts="N">Notes</button>' +
    '<button type="button" data-a="pv" aria-keyshortcuts="S">Presenter view</button>' +
    '<button type="button" data-a="full" aria-keyshortcuts="F">Full screen</button>' +
    '<button type="button" data-a="exit" aria-keyshortcuts="Escape">Exit</button></div>' +
    '<p class="dk-live" aria-live="polite"></p>';
  d.body.appendChild(deck);
  var stage = deck.querySelector('.dk-stage'), ctl = deck.querySelector('.dk-ctl'), notesPane = deck.querySelector('.dk-notes');
  var live = deck.querySelector('.dk-live');
  var on = false, cur = -1, mounted = null;

  function unmount() {
    if (cur < 0 || !mounted) return;
    var it = info[cur];
    it.nodes.forEach(function (n) { it.s.appendChild(n); });
    mounted = null;
  }
  function go(i, quiet) {
    i = Math.max(0, Math.min(N - 1, i));
    if (on && i === cur && mounted) return;
    unmount();
    cur = i;
    mounted = fill(stage, i, false);
    deck.style.background = info[i].bg;
    deck.classList.toggle('is-dark', info[i].dark);
    if (!reduce) { mounted.classList.add('dk-enter'); requestAnimationFrame(function () { requestAnimationFrame(function () { mounted && mounted.classList.remove('dk-enter'); }); }); }
    live.textContent = 'Slide ' + (i + 1) + ' of ' + N + (info[i].head ? ': ' + info[i].head : '');
    if (!notesPane.hidden) renderNotes(notesPane.firstChild, cur, function () { go(cur); });
    if (chan) chan.postMessage({ t: 'at', i: cur });
    setTimeout(function () { refit(stage); }, 350);
  }
  function scale() { scaleTo(stage, W.innerWidth, W.innerHeight); refit(stage); }
  function nearest() {
    var mid = W.innerHeight * 0.4, best = 0;
    info.forEach(function (it, i) { if (it.s.getBoundingClientRect().top <= mid) best = i; });
    return best;
  }
  function start(full, at) {
    if (on) { if (at != null) go(at); return; }
    on = true;
    var i = at != null ? at : nearest();
    root.classList.add('decking');
    deck.hidden = false;
    scale();
    go(i);
    if (full && root.requestFullscreen && !d.fullscreenElement) root.requestFullscreen().catch(function () {});
    wake();
    deck.focus && deck.setAttribute('tabindex', '-1'); deck.focus({ preventScroll: true });
  }
  function stop() {
    if (!on) return;
    var i = cur;
    unmount(); cur = -1; on = false;
    deck.hidden = true;
    root.classList.remove('decking');
    if (d.fullscreenElement && d.exitFullscreen) d.exitFullscreen().catch(function () {});
    info[i].s.scrollIntoView({ block: 'start' });
    if (/[?&]present\b/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
    if (chan) chan.postMessage({ t: 'off' });
  }
  function toggleNotes() {
    notesPane.hidden = !notesPane.hidden;
    deck.classList.toggle('with-notes', !notesPane.hidden);
    if (!notesPane.hidden) {
      var box = notesPane.firstChild;
      var paint = function () { renderNotes(box, cur, function () { paint(); }); };
      if (!NOTES) tryRemembered().then(paint); else paint();
    }
  }
  function openPresenter() {
    var w = W.open(location.pathname + '?presenter', 'deck-presenter-' + page, 'width=1280,height=800');
    if (!w) { live.textContent = 'Your browser blocked the presenter window. Allow pop-ups for this site and press S again.'; deck.classList.add('show-live'); setTimeout(function () { deck.classList.remove('show-live'); }, 4000); }
  }
  function full() { if (!d.fullscreenElement && root.requestFullscreen) root.requestFullscreen().catch(function () {}); else if (d.exitFullscreen) d.exitFullscreen().catch(function () {}); }

  // the controls fade in when the pointer moves, and out again after a moment
  var idle;
  function wake() { deck.classList.add('awake'); clearTimeout(idle); idle = setTimeout(function () { if (!ctl.matches(':hover')) deck.classList.remove('awake'); }, 2200); }
  deck.addEventListener('mousemove', wake);
  ctl.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'prev') go(cur - 1); else if (a === 'next') go(cur + 1);
    else if (a === 'notes') toggleNotes(); else if (a === 'pv') openPresenter();
    else if (a === 'full') full(); else if (a === 'exit') stop();
  });

  // trackpads and wheels move one slide per gesture; a swipe does the same on touch screens
  var wAcc = 0, wLock = 0;
  deck.addEventListener('wheel', function (e) {
    if (e.target.closest('.dk-notes')) return;
    e.preventDefault();
    var t = Date.now(); if (t < wLock) return;
    wAcc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(wAcc) > 40) { go(cur + (wAcc > 0 ? 1 : -1)); wAcc = 0; wLock = t + 650; }
  }, { passive: false });
  var tx = null, ty = null;
  deck.addEventListener('touchstart', function (e) { if (e.target.closest('.ba, .dk-notes, .dk-ctl')) { tx = null; return; } tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  deck.addEventListener('touchend', function (e) {
    if (tx == null) return;
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1));
  });

  d.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!on) { if (e.key === 'p' || e.key === 'P') { e.preventDefault(); start(true); } return; }
    if (t && t.closest && t.closest('.ba') && /^Arrow(Left|Right)$/.test(e.key)) return;   // the before/after slider keeps its own arrows
    switch (e.key) {
      case 'ArrowDown': case 'ArrowRight': case 'PageDown': case ' ': e.preventDefault(); go(cur + 1); break;
      case 'ArrowUp': case 'ArrowLeft': case 'PageUp': e.preventDefault(); go(cur - 1); break;
      case 'Home': e.preventDefault(); go(0); break;
      case 'End': e.preventDefault(); go(N - 1); break;
      case 'Escape': case 'p': case 'P': e.preventDefault(); stop(); break;
      case 'f': case 'F': full(); break;
      case 'n': case 'N': toggleNotes(); break;
      case 's': case 'S': openPresenter(); break;
    }
  });
  d.addEventListener('fullscreenchange', function () { setTimeout(scale, 60); });
  W.addEventListener('resize', function () { if (on) scale(); });
  [].forEach.call(d.querySelectorAll('[data-present]'), function (b) {
    b.addEventListener('click', function (e) { e.preventDefault(); start(true); });
  });
  if (chan) {
    chan.onmessage = function (m) {
      var x = m.data || {};
      if (x.t === 'go') { if (on) go(x.i); else start(false, x.i); }
      else if (x.t === 'start') start(false, x.i);
      else if (x.t === 'hello') chan.postMessage({ t: 'at', i: on ? cur : null });
      else if (x.t === 'pass' && !NOTES) unlock(x.p).then(function () { if (!notesPane.hidden) renderNotes(notesPane.firstChild, cur); }).catch(function () {});
    };
  }
  if (/[?&]present\b/.test(location.search)) {
    var go0 = function () { start(false, 0); };
    if (d.readyState === 'complete') go0(); else W.addEventListener('load', go0);
  }
  W.KPDeck = { start: start, stop: stop, go: go };
})();
