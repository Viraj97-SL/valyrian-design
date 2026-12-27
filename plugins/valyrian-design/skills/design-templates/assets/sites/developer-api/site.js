/* The page: the request, the machine pictures that follow it, and the live parts further down. */
(function () {
  'use strict';
  var S = window.Sortwell, F = window.FRAMES;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var money = function (p) { return '£' + (p / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var num = function (n) { return n.toLocaleString('en-GB'); };

  /* ------------------------------------------------------------ the label, drawn flat */
  var SAMPLE = $('addr').value;
  var tex = document.createElement('canvas'); tex.width = 650; tex.height = 425;
  var label = { kind: 'hand', raw: SAMPLE, reply: null };

  function fitText(g, text, x, y, max, size, font) {
    do { g.font = font.replace('#', size); size -= 2; } while (g.measureText(text).width > max && size > 14);
    g.fillText(text, x, y);
  }
  function drawTexture() {
    var g = tex.getContext('2d'), W = tex.width, H = tex.height, i;
    g.clearRect(0, 0, W, H); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    if (label.kind === 'hand') {
      g.fillStyle = '#eee7d6'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#96463a'; g.lineWidth = 3; g.strokeRect(20, 20, W - 40, H - 40);
      g.fillStyle = '#782a1e'; g.font = '800 30px Archivo, sans-serif'; g.fillText('TO', 38, 58);
      g.strokeStyle = '#b0a28c'; g.lineWidth = 2;
      for (i = 0; i < 4; i++) { g.beginPath(); g.moveTo(34, 146 + i * 72); g.lineTo(W - 34, 146 + i * 72); g.stroke(); }
      var lines = [];
      label.raw.split('\n').forEach(function (l) {
        var words = l.trim().split(/\s+/), cur = '';
        words.forEach(function (w) { if ((cur + ' ' + w).length > 26 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); });
        if (cur) lines.push(cur);
      });
      g.fillStyle = '#1b244e';
      lines.slice(0, 4).forEach(function (l, n) {
        g.save(); g.translate(48 + (n % 2) * 16, 138 + n * 72); g.rotate((n % 2 ? 1 : -1) * 0.022);
        fitText(g, l, 0, 0, W - 110, 66, '700 #px Caveat, cursive'); g.restore();
      });
    } else {
      var a = label.reply.address, route = label.reply.route;
      g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#111'; g.fillRect(0, 0, W, 70);
      g.fillStyle = '#ffd23f'; g.font = '900 36px Archivo, sans-serif'; g.fillText('SORTWELL', 26, 49);
      g.fillStyle = '#fff'; g.font = '700 24px "JB Mono", monospace'; g.textAlign = 'right'; g.fillText('SAMPLE', W - 26, 45); g.textAlign = 'left';
      g.fillStyle = '#111';
      [a.line1, a.town, a.postcode].forEach(function (t, n) { fitText(g, t.toUpperCase(), 28, 128 + n * 56, 430, n === 2 ? 46 : 36, (n === 2 ? '800' : '600') + ' #px "JB Mono", monospace'); });
      g.fillRect(480, 94, 144, 156); g.fillStyle = '#fff'; g.font = '900 122px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText(String(route), 552, 216); g.textAlign = 'left';
      g.fillStyle = '#111';
      var x = 28, seed = route * 97 + a.line1.length;
      while (x < 410) { seed = (seed * 137 + 29) % 251; var w = 3 + (seed % 4) * 2; g.fillRect(x, 300, w, 92); x += w + 4 + (seed % 3) * 2; }
      g.save(); g.translate(510, 334); g.rotate(-0.15);
      g.strokeStyle = g.fillStyle = 'rgba(45,91,255,.92)'; g.lineWidth = 7; g.strokeRect(-106, -52, 212, 104);
      g.textAlign = 'center'; g.font = '900 38px Archivo, sans-serif'; g.fillText('CHECKED', 0, 4);
      g.font = '700 20px "JB Mono", monospace'; g.fillText('ROUTE ' + route, 0, 34); g.restore();
    }
    var t = $('tag').getContext('2d'); t.drawImage(tex, 0, 0, 520, 340);
  }

  /* ------------------------------------------------------------ the machine */
  var canvas = $('machine'), ctx = canvas.getContext('2d'), base = $('still');
  var layer = document.createElement('canvas'); layer.width = F.w; layer.height = F.h;
  var images = {}, shown = 'f00';
  function load(name) {
    if (!images[name]) images[name] = new Promise(function (ok, no) {
      var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { delete images[name]; no(new Error(name)); };
      im.src = 'images/' + name + '.webp'; images[name + ':el'] = im;
    });
    return images[name];
  }
  function namesFor(reply) {
    var n = ['clear'], i;
    for (i = 0; i < 15; i++) n.push('f' + (i < 10 ? '0' : '') + i);
    n.push('down', 'up', 'end', 'held', 'jam0', 'jam1', 'jam2', 'stop0', 'stop1', 'stop2');
    if (reply && reply.route) n.push('r' + reply.route + 'a', 'r' + reply.route + 'b');
    return n;
  }

  // Map the flat label onto the paper in the picture, one triangle at a time.
  function drawPaper(f) {
    var g = layer.getContext('2d'), G = f.grid, w = tex.width / 8, h = tex.height / 6, i, j;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, F.w, F.h);
    function tri(s, d) {
      var cx = (d[0][0] + d[1][0] + d[2][0]) / 3, cy = (d[0][1] + d[1][1] + d[2][1]) / 3;
      g.save(); g.beginPath();
      d.forEach(function (p, k) { var dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; g[k ? 'lineTo' : 'moveTo'](p[0] + dx / l, p[1] + dy / l); });
      g.clip();
      var x0 = s[0][0], y0 = s[0][1], x1 = s[1][0] - x0, y1 = s[1][1] - y0, x2 = s[2][0] - x0, y2 = s[2][1] - y0;
      var u1 = d[1][0] - d[0][0], v1 = d[1][1] - d[0][1], u2 = d[2][0] - d[0][0], v2 = d[2][1] - d[0][1], det = x1 * y2 - x2 * y1;
      var a = (u1 * y2 - u2 * y1) / det, b = (v1 * y2 - v2 * y1) / det, c = (u2 * x1 - u1 * x2) / det, e = (v2 * x1 - v1 * x2) / det;
      g.setTransform(a, b, c, e, d[0][0] - a * x0 - c * y0, d[0][1] - b * x0 - e * y0);
      g.drawImage(tex, 0, 0); g.restore();
    }
    // grid rows run from the near edge of the paper to the far edge; the texture's top is the far edge
    for (j = 0; j < 6; j++) for (i = 0; i < 8; i++) {
      var p = G[j * 9 + i], q = G[j * 9 + i + 1], r = G[(j + 1) * 9 + i + 1], s = G[(j + 1) * 9 + i];
      var yb = tex.height - j * h, yt = tex.height - (j + 1) * h, xl = i * w, xr = (i + 1) * w;
      tri([[xl, yb], [xr, yb], [xr, yt]], [p, q, r]);
      tri([[xl, yb], [xr, yt], [xl, yt]], [p, r, s]);
    }
    // wipe the cells that rollers, the reader or the stamp stand in front of
    g.globalCompositeOperation = 'destination-out';
    var at = function (u, v) {
      var x = Math.min(7, Math.floor(u * 8)), y = Math.min(5, Math.floor(v * 6)), du = u * 8 - x, dv = v * 6 - y;
      var a = G[y * 9 + x], b = G[y * 9 + x + 1], c = G[(y + 1) * 9 + x + 1], d = G[(y + 1) * 9 + x];
      return [0, 1].map(function (k) { return a[k] * (1 - du) * (1 - dv) + b[k] * du * (1 - dv) + c[k] * du * dv + d[k] * (1 - du) * dv; });
    };
    g.beginPath();
    for (j = 0; j < 16; j++) for (i = 0; i < 24; i++) if (f.see[j * 24 + i] === '0') {
      [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].forEach(function (c, k) { var pt = at(c[0] / 24, c[1] / 16); g[k ? 'lineTo' : 'moveTo'](pt[0], pt[1]); });
      g.closePath();
    }
    g.fill(); g.globalCompositeOperation = 'source-over';
  }

  function follow(f) {
    var view = $('view'), w = canvas.clientWidth, room = view.clientWidth;
    if (w <= room + 1) { canvas.style.transform = base.style.transform = ''; return; }
    var cx = F.w * 0.2;
    if (f && f.grid) cx = (f.grid[0][0] + f.grid[62][0]) / 2;
    if (shown.slice(0, 4) === 'stop') cx = F.w * 0.2;
    var x = Math.max(room - w, Math.min(0, room * 0.42 - cx * w / F.w));
    canvas.style.transform = base.style.transform = 'translateX(' + x + 'px)';
  }

  function paint(name) {
    shown = name;
    var f = F.frames[name];
    return Promise.all([load('clear'), load(name)]).then(function (im) {
      if (shown !== name) return;
      ctx.drawImage(base, 0, 0, F.w, F.h);
      var c = F.frames.clear.box; ctx.drawImage(im[0], c[0], c[1]);
      ctx.drawImage(im[1], f.box[0], f.box[1]);
      if (f.grid) { drawPaper(f); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(layer, 0, 0); ctx.globalCompositeOperation = 'source-over'; }
      canvas.hidden = false; follow(f);
    }).catch(function () { canvas.hidden = true; });
  }

  /* ------------------------------------------------------------ the reply */
  var take = S.limiter(5, 10000), timer = [], running = false, finishNow = null, lockUntil = 0, jsonText = '';
  var WHERE = { f: 'Label: on the belt', in: 'Label: waiting', press: 'At 1: press', read: 'At 2: read', stamp: 'At 3: stamp', route: 'At 4: route' };
  var STATUS = { 200: '200 OK', 400: '400 Bad Request', 429: '429 Too Many Requests' };

  function replyLines(http, body) {
    var out = [['{', 0]], keys = Object.keys(body);
    keys.forEach(function (k, n) {
      var v = body[k], comma = n < keys.length - 1 ? ',' : '', stage = { status: 1, address: 2, candidates: 2, reason: 2, fixed: 3, courier_note: 3, route: 4 }[k] || 1;
      if (k === 'address') {
        out.push(['  "address": {"line1": ' + JSON.stringify(v.line1) + ',', 2], ['    "town": ' + JSON.stringify(v.town) + ', "postcode": ' + JSON.stringify(v.postcode) + '}' + comma, 2]);
      } else if (k === 'candidates') {
        out.push(['  "candidates": [', 2]);
        v.forEach(function (c, i) { out.push(['    ' + JSON.stringify(c.line1 + ', ' + c.town + ' ' + c.postcode) + (i < v.length - 1 ? ',' : ''), 2]); });
        out.push(['  ]' + comma, 2]);
      } else out.push(['  "' + k + '": ' + JSON.stringify(v) + comma, stage]);
    });
    out.push(['}', 4]);
    return out;
  }
  function showReply(http, body, upto) {
    var lines = replyLines(http, body);
    jsonText = JSON.stringify(body, null, 2);
    var pre = $('json'); pre.textContent = '';
    var last = null;
    lines.forEach(function (l) {
      var s = document.createElement('span'); s.textContent = l[0];
      if (l[1] > upto) s.className = 'wait'; else last = s;
      pre.appendChild(s);
    });
    pre.scrollTop = upto >= 4 ? 0 : Math.max(0, (last ? last.offsetTop - pre.offsetTop : 0) - pre.clientHeight + 30);
    $('http').textContent = STATUS[http];
  }

  function button(state, text) {
    var b = $('send'); b.className = 'btn blue send' + (state ? ' ' + state : ''); b.textContent = text || 'Send';
    b.disabled = state === 'busy' || state === 'wait';
    if (!state && !$('addr').value.trim()) b.disabled = true;
  }

  // Each step: [frame, milliseconds, stage reached, label kind, where]
  function plan(http, body) {
    var p = [], i, f = function (i) { return 'f' + (i < 10 ? '0' : '') + i; };
    if (http === 429) return [['stop0', 130, 1, 'hand', 'in'], ['stop1', 130, 1, 'hand', 'in'], ['stop2', 0, 4, 'hand', 'in']];
    if (http === 400) {
      for (i = 0; i <= 3; i++) p.push([f(i), 130, 0, 'hand', 'press']);
      p.push(['jam0', 150, 1, 'hand', 'press'], ['jam1', 150, 2, 'hand', 'press'], ['jam2', 0, 4, 'hand', 'press']);
      return p;
    }
    for (i = 0; i <= 14; i++) {
      if (body.status === 'held' && i > 10) break;
      p.push([f(i), i === 10 ? 260 : 90, i >= 10 ? 2 : i >= 5 ? 1 : 0, 'hand', i >= 9 && i <= 11 ? 'read' : i >= 12 ? 'stamp' : i >= 2 ? 'press' : 'in']);
    }
    if (body.status === 'held') {
      p.push(['held', 500, 4, 'hand', 'read']);
      for (i = 8; i >= 0; i -= 2) p.push([f(i), 90, 4, 'hand', 'in']);
      return p;
    }
    p.push(['down', 260, 2, 'hand', 'stamp'], ['up', 260, 3, 'clean', 'stamp'], ['end', 110, 3, 'clean', 'route'],
      ['r' + body.route + 'a', 260, 3, 'clean', 'route'], ['r' + body.route + 'b', 0, 4, 'clean', 'route']);
    return p;
  }

  function send() {
    var input = $('addr').value;
    if (!input.trim() || running) return;
    var now = performance.now(), slot = take(now), res;
    if (slot.ok) res = S.clean(input);
    else { res = { http: 429, body: { error: 'rate_limited', retry_after: slot.retryAfter } }; lockUntil = now + slot.retryAfter * 1000; }
    var steps = plan(res.http, res.body), i = 0;
    running = true; button('busy', 'Sorting…');
    label = { kind: 'hand', raw: input, reply: res.body }; drawTexture();
    $('live').textContent = 'Sending.';
    showReply(res.http, res.body, 0);
    $('skip').hidden = calm.matches;

    function step(s) {
      if (label.kind !== s[3]) { label.kind = s[3]; drawTexture(); }
      $('where').textContent = WHERE[s[4]];
      showReply(res.http, res.body, s[2]);
      return paint(s[0]);
    }
    function done() {
      timer.forEach(clearTimeout); timer = []; running = false; finishNow = null;
      step(steps[steps.length - 1]);
      $('skip').hidden = true;
      var b = res.body;
      var say = res.http === 429 ? 'Rate limited.' : res.http === 400 ? 'Rejected: ' + b.message : b.status === 'held' ? 'Held: ' + b.reason.replace(/_/g, ' ') + '.' : 'Clean. Route ' + b.route + '.';
      $('live').textContent = say;
      $('where').textContent = res.http === 429 ? 'Stopped: wait' : res.http === 400 ? 'Jammed at 1: press' : b.status === 'held' ? 'Held at 2: read' : 'In hole ' + b.route;
      if (res.http === 429) countdown(); else { button('done', res.http === 400 ? 'Jammed' : b.status === 'held' ? 'Held' : 'Sorted'); timer.push(setTimeout(function () { button(); }, 1600)); }
    }
    finishNow = done;
    Promise.all(namesFor(res.body).map(load)).then(function () {
      if (finishNow !== done) return;
      if (calm.matches) { done(); return; }
      (function next() {
        if (finishNow !== done) return;
        var s = steps[i++];
        step(s).then(function () {
          if (finishNow !== done) return;
          if (i >= steps.length) done(); else timer.push(setTimeout(next, s[1]));
        });
      })();
    }, done);
  }

  function countdown() {
    var left = Math.ceil((lockUntil - performance.now()) / 1000);
    if (left <= 0) { button(); $('live').textContent = 'You can send again.'; return; }
    button('wait', 'Wait ' + left + ' s');
    timer.push(setTimeout(countdown, 250));
  }

  function rest() {
    timer.forEach(clearTimeout); timer = []; running = false; finishNow = null;
    label = { kind: 'hand', raw: $('addr').value, reply: null }; drawTexture();
    $('where').textContent = 'Label: waiting'; $('skip').hidden = true;
    paint('f00');
    if (performance.now() < lockUntil) countdown(); else button();
  }

  $('form').addEventListener('submit', function (e) { e.preventDefault(); send(); });
  $('skip').addEventListener('click', function () { if (finishNow) { finishNow(); $('send').focus(); } });
  $('addr').addEventListener('input', function () {
    all('.try button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    rest(); code();
  });
  $('addr').addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });

  var EXAMPLES = { ok: SAMPLE, unknown: '9 nowhere lane\nbrindlemoor qx7 4tb', bad: '14 harbour rd, <<no postcode', rate: SAMPLE };
  all('.try button').forEach(function (b) {
    b.addEventListener('click', function () {
      var kind = b.dataset.ex;
      $('addr').value = EXAMPLES[kind]; code(); rest();
      all('.try button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      // the rate limit example uses up the allowance first, so the next send is one too many
      if (kind === 'rate') { var now = performance.now(); for (var i = 0; i < 5; i++) take(now); }
      send();
    });
  });

  /* ------------------------------------------------------------ copy and code */
  var lang = 'curl';
  function code() { $('code').textContent = S.snippet(lang, $('addr').value); }
  var tabs = all('[role=tab]');
  function select(t) {
    tabs.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
    lang = t.dataset.lang; $('code').setAttribute('aria-labelledby', t.id); code();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
      if (j === null) return;
      e.preventDefault(); var n = tabs[(j + tabs.length) % tabs.length]; select(n); n.focus();
    });
  });

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var a = document.createElement('textarea'); a.value = text; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select();
    var ok = document.execCommand('copy'); a.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error('copy'));
  }
  all('[data-copy]').forEach(function (b) {
    var name = b.textContent;
    b.addEventListener('click', function () {
      var what = b.dataset.copy, text = what === 'json' ? jsonText : what === 'curl' ? S.snippet('curl', $('addr').value) : $('code').textContent;
      var say = function (t) { b.textContent = t; setTimeout(function () { b.textContent = name; }, 1500); };
      copy(text).then(function () { say('Copied'); }, function () { say('Select it'); });
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key.toLowerCase() !== 'q' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault(); $('quickstart').scrollIntoView(); $('quickstart').focus({ preventScroll: true });
  });

  /* ------------------------------------------------------------ belt */
  $('pause').addEventListener('click', function () {
    var on = $('marquee').classList.toggle('stop');
    this.setAttribute('aria-pressed', String(on)); this.textContent = on ? 'Run belt' : 'Pause belt';
  });

  /* ------------------------------------------------------------ bento */
  S.DIRECTORY.forEach(function (e) {
    var b = document.createElement('button'), n = e.postcode[2];
    b.type = 'button'; b.textContent = n; b.setAttribute('aria-label', 'Hole ' + n); b.setAttribute('aria-pressed', String(n === '7'));
    b.addEventListener('click', function () {
      all('#pick button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); hole(e);
    });
    $('pick').appendChild(b);
  });
  function hole(e) {
    var line = [e.name, (e.number + ' ' + e.street).trim(), e.town, e.postcode].filter(Boolean).join(', ').toLowerCase();
    $('holeout').textContent = '"' + line + '" → "route": ' + S.clean(line).body.route;
  }
  hole(S.DIRECTORY[6]);

  // Words the reply changed are marked, so the correction can be seen.
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function spell() {
    var input = $('spell').value, r = S.clean(input).body;
    if (r.status !== 'clean') { $('spellout').textContent = r.status === 'held' ? 'held: ' + r.reason.replace(/_/g, ' ') : r.message; return; }
    var typed = input.toLowerCase().split(/[^a-z0-9']+/);
    var mark = function (t) { return t.split(' ').map(function (w) { var k = w.toLowerCase().replace(/[^a-z0-9']/g, ''); return typed.indexOf(k) >= 0 ? esc(w) : '<ins>' + esc(w) + '</ins>'; }).join(' '); };
    $('spellout').innerHTML = mark(r.address.line1) + ', ' + mark(r.address.town) + ', ' + esc(r.address.postcode) + '<br>"fixed": ' + esc(JSON.stringify(r.fixed)) + ', "route": ' + r.route;
  }
  $('spell').addEventListener('input', spell); spell();

  function note(on) {
    var base_ = '8 Tannery Street, Wrenford QX6 4PR';
    var r = S.clean(base_ + ' (leave with no. 10, the bell is broken)').body;
    $('notetile').classList.toggle('peeled', on);
    $('peel').setAttribute('aria-pressed', String(on)); $('peel').textContent = on ? 'Stick it back' : 'Peel the note off';
    $('noteout').textContent = on ? '"courier_note": ' + JSON.stringify(r.courier_note) : 'in: "' + base_.toLowerCase() + ' (leave with no. 10…)"';
  }
  $('peel').addEventListener('click', function () { note(this.getAttribute('aria-pressed') !== 'true'); }); note(false);

  function held() {
    var r = S.clean($('held').value), b = r.body, o = $('heldout');
    if (r.http !== 200) { o.textContent = r.http + ' ' + b.error + ': ' + b.message; return; }
    o.textContent = b.status === 'clean' ? '"status": "clean", "route": ' + b.route
      : '"status": "held", "reason": "' + b.reason + '", closest: "' + b.candidates.map(function (c) { return c.line1 + ', ' + c.postcode; }).join('; ') + '". No route.';
  }
  $('held').addEventListener('input', held); held();

  function batch() {
    var rows = $('batch').value.split('\n').filter(function (l) { return l.trim(); }).slice(0, 6);
    $('batchout').textContent = '';
    rows.forEach(function (l) {
      var r = S.clean(l), b = r.body, tr = document.createElement('tr');
      [b.route || '–', b.status === 'clean' ? b.address.line1 + ', ' + b.address.town : b.status === 'held' ? 'held: ' + b.reason.replace(/_/g, ' ') : r.http + ' ' + b.error]
        .forEach(function (v) { var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      $('batchout').appendChild(tr);
    });
  }
  $('batch').addEventListener('input', batch); batch();

  /* ------------------------------------------------------------ latency */
  (function () {
    var L = S.LATENCY, NS = 'http://www.w3.org/2000/svg', narrow = matchMedia('(max-width:560px)').matches;
    var W = narrow ? 360 : 640, H = 330, floor = 282, bw = W / L.counts.length, unit = 7.4;
    var el = function (n, a, parent, text) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (text) e.textContent = text; parent.appendChild(e); return e; };
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'hist', role: 'group', 'aria-label': 'Requests by response time, in stacks 20 milliseconds wide' }, $('hist'));
    var P = [50, 95, 99].map(function (p) { return [p, S.percentile(L, p)]; });
    var bins = L.counts.map(function (c, i) {
      var from = i * L.width, to = from + L.width;
      var g = el('g', { 'class': 'bin', tabindex: i === 2 ? 0 : -1, role: 'img', 'aria-label': from + ' to ' + to + ' milliseconds: ' + c + ' requests' }, svg);
      el('rect', { 'class': 'hit', x: i * bw, y: 40, width: bw, height: floor - 40 }, g);
      var slips = c / 10, y = floor;
      for (var s = 0; s < Math.ceil(slips); s++) {
        var h = unit * Math.min(1, slips - s), x = i * bw + 2 + ((s * 7 + i * 3) % 3) - 1; y -= h;
        el('rect', { x: x, y: y + .8, width: bw - 5, height: Math.max(.8, h - 1), fill: from >= P[1][1] - 20 && to > P[1][1] ? '#2D5BFF' : '#fff', stroke: '#111', 'stroke-width': 1 }, g);
        if (h > 5) el('rect', { x: x + 3, y: y + 2.4, width: Math.max(4, bw * .3), height: 2.6, fill: '#111' }, g);
      }
      var read = function () { $('binread').textContent = from + '–' + to + ' ms: ' + c + ' of 1,000 requests (' + (c / 10).toFixed(1) + '%).'; };
      g.addEventListener('focus', read); g.addEventListener('pointerenter', read);
      var tr = document.createElement('tr');
      [from + '–' + to + ' ms', String(c)].forEach(function (v) { var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      $('bins').appendChild(tr);
      return g;
    });
    $('bins').insertAdjacentHTML('afterbegin', '<thead><tr><th scope="col">Time</th><th scope="col">Requests</th></tr></thead>');
    bins.forEach(function (g, i) {
      g.addEventListener('keydown', function (e) {
        var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? bins.length - 1 : null;
        if (j === null || !bins[j]) return;
        e.preventDefault(); g.setAttribute('tabindex', -1); bins[j].setAttribute('tabindex', 0); bins[j].focus();
      });
    });
    el('rect', { x: 0, y: floor, width: W, height: 8, fill: '#111' }, svg);
    for (var t = 0; t <= 300; t += 60) el('text', { x: t / (L.width * L.counts.length) * W, y: floor + 28, 'text-anchor': t === 0 ? 'start' : t === 300 ? 'end' : 'middle' }, svg, t + (t === 300 ? ' ms' : ''));
    P.forEach(function (p, n) {
      var x = p[1] / (L.width * L.counts.length) * W, top = [18, 74, 128][n];
      el('line', { x1: x, x2: x, y1: top, y2: floor, stroke: '#111', 'stroke-width': 2.5, 'stroke-dasharray': '6 4' }, svg);
      el('rect', { x: x, y: top - 14, width: narrow ? 98 : 112, height: 26, fill: '#FFD23F', stroke: '#111', 'stroke-width': 2.5 }, svg);
      el('text', { x: x + 8, y: top + 4 }, svg, 'p' + p[0] + ' ' + p[1] + ' ms');
    });
    $('p95head').textContent = '19 in 20 are back within ' + P[1][1] + ' ms';
  })();

  /* ------------------------------------------------------------ price */
  var STEPS = [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000];
  function price() {
    var n = STEPS[+$('vol').value], p = S.price(n);
    $('volout').textContent = num(n) + ' requests';
    $('vol').setAttribute('aria-valuetext', num(n) + ' requests, ' + money(p.total) + ' a month');
    $('total').textContent = money(p.total);
    var rows = p.lines.map(function (l) { return [num(l.count) + (l.pence ? ' at ' + money(l.pence) + ' per 1,000' : ' free'), money(l.cost)]; });
    while (rows.length < 3) rows.push([' ', ' ']);
    var body = $('bill').tBodies[0]; body.textContent = '';
    rows.forEach(function (r) { var tr = body.insertRow(); r.forEach(function (v) { tr.insertCell().textContent = v; }); });
  }
  $('vol').addEventListener('input', price); price();

  $('getkey').addEventListener('click', function () {
    var b = this; b.disabled = true; b.className = 'btn busy'; b.textContent = 'Making a key…';
    setTimeout(function () {
      b.className = 'btn done'; b.textContent = 'This is a sample';
      $('keymsg').textContent = 'No key is made: Sortwell is invented. On a real service the key would be shown here once, with a button to copy it.';
    }, calm.matches ? 0 : 900);
  });

  /* ------------------------------------------------------------ status */
  (function () {
    var days = S.history('2026-12-27'), b = S.budget(days, 99.9);
    $('statline').textContent = 'Sample data: ' + b.success.toFixed(2) + '% of requests succeeded against a target of 99.9%, so ' + Math.round(b.used) + '% of the error budget is used.';
    $('budget').textContent = num(b.bad) + ' requests failed. The target allows ' + num(b.allowed) + ' in these 90 days.';
    $('meter').setAttribute('aria-label', 'Error budget used: ' + Math.round(b.used) + ' percent');
    $('meter').firstElementChild.style.width = Math.min(100, b.used) + '%';
    var bars = days.map(function (d, i) {
      var e = document.createElement('button');
      var words = d.date + ': ' + (d.note ? d.note + ' ' : 'No trouble. ') + num(d.failed) + ' of ' + num(d.requests) + ' requests failed.';
      e.type = 'button'; e.tabIndex = i === 89 ? 0 : -1; e.setAttribute('aria-label', words); e.title = words;
      if (d.note) {
        e.className = 'bad';
        var li = document.createElement('li'), t = document.createElement('time'), sp = document.createElement('span');
        t.textContent = t.dateTime = d.date; sp.textContent = d.note; li.append(t, sp); $('incidents').appendChild(li);
      }
      var say = function () { $('day').textContent = words; };
      e.addEventListener('focus', say); e.addEventListener('pointerenter', say); e.addEventListener('click', say);
      $('days').appendChild(e); return e;
    });
    bars.forEach(function (e, i) {
      e.addEventListener('keydown', function (ev) {
        var j = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? 89 : null;
        if (j === null || !bars[j]) return;
        ev.preventDefault(); e.tabIndex = -1; bars[j].tabIndex = 0; bars[j].focus();
      });
    });
  })();

  /* ------------------------------------------------------------ start */
  code();
  showReply(200, S.clean(SAMPLE).body, 4);
  var ready = base.complete ? Promise.resolve() : new Promise(function (ok) { base.addEventListener('load', ok, { once: true }); });
  Promise.all([ready, document.fonts.load('700 40px Caveat'), document.fonts.load('600 30px "JB Mono"'), document.fonts.load('900 30px Archivo')]).then(function () {
    $('tagbox').hidden = false;
    drawTexture(); paint('f00');
  });
  addEventListener('resize', function () { follow(F.frames[shown]); });
})();
