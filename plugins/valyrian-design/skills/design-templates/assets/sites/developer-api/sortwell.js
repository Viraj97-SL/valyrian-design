/* The demonstration's logic: a small honest address parser, a rate limiter, prices and sample figures.
   No network and no DOM, so it can be tested in Node. Every address and figure here is invented. */
(function (root) {
  'use strict';

  // The made-up directory. The digit after QX is the route, which is also the pigeon-hole.
  var DIRECTORY = [
    { flat: true, number: '3', street: 'Kiln Yard', town: 'Ashcombe Fen', postcode: 'QX1 2LD' },
    { number: '41', street: 'Orchard Way', town: 'Penny Cross', postcode: 'QX2 9HA' },
    { number: '5', street: 'Foundry Lane', town: 'Marlstead', postcode: 'QX3 8KD' },
    { number: '22', street: 'Station Approach', town: 'Cobbleford', postcode: 'QX4 6BN' },
    { number: '', street: 'Mill Lane', town: 'Hollowby', postcode: 'QX5 1NE', name: 'The Old Dairy' },
    { number: '8', street: 'Tannery Street', town: 'Wrenford', postcode: 'QX6 4PR' },
    { number: '14', street: 'Harbour Road', town: 'Brindlemoor', postcode: 'QX7 4TB' },
    { number: '27', street: 'Beacon Hill', town: 'Saltergate', postcode: 'QX8 3JU' },
    { number: '60', street: 'Canal Side', town: 'Ostley', postcode: 'QX9 6MW' }
  ];

  var SHORT = { rd: 'road', st: 'street', ln: 'lane', ave: 'avenue', av: 'avenue', yd: 'yard', apt: 'flat', apartment: 'flat', fl: 'flat', stn: 'station', appr: 'approach', sq: 'square' };
  var MAX = 200;

  // Edit distance where two neighbouring letters swapped count once, not twice.
  function distance(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) {
      d[i] = [i];
      for (j = 1; j <= b.length; j++) {
        if (i === 0) { d[i][j] = j; continue; }
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[a.length][b.length];
  }

  function full(e, flat) {
    var first = [flat, e.name, (e.number + ' ' + e.street).trim()].filter(Boolean).join(', ');
    return { line1: first, town: e.town, postcode: e.postcode };
  }

  function fail(code, message) { return { http: 400, body: { error: code, message: message } }; }

  /** Clean one address. Returns { http, body }. */
  function clean(input) {
    if (typeof input !== 'string' || !input.trim()) return fail('empty_address', 'Send an address as a string.');
    if (input.length > MAX) return fail('address_too_long', 'At most ' + MAX + ' characters.');
    if (/[<>{}\[\]\u0000-\u0008\u000b-\u001f]/.test(input)) return fail('bad_characters', 'Remove brackets such as < > { } [ ].');

    var notes = [];
    var rest = input.replace(/\(([^()]*)\)/g, function (_, n) { if (n.trim()) notes.push(n.trim()); return ' '; })
      .replace(/\bnote\s*:\s*([^\n]*)/i, function (_, n) { if (n.trim()) notes.push(n.trim()); return ' '; });

    var codes = rest.match(/\bq\s*x\s*[1-9]\s*\d\s*[a-z]{2}\b/ig);
    if (!codes) return fail('no_postcode', 'No postcode found. This demonstration knows postcodes like QX7 4TB.');
    if (codes.length > 1) return fail('two_postcodes', 'One address holds one postcode.');
    var c = codes[0].replace(/\s+/g, '').toUpperCase();
    var postcode = c.slice(0, 3) + ' ' + c.slice(3);

    var expanded = false;
    var words = rest.replace(codes[0], ' ').toLowerCase().replace(/[^a-z0-9']+/g, ' ').trim().split(' ').filter(Boolean)
      .map(function (w) { if (Object.prototype.hasOwnProperty.call(SHORT, w)) { expanded = true; return SHORT[w]; } return w; });

    var flat = '';
    for (var i = 0; i < words.length - 1; i++) {
      if (/^(flat|unit|shop)$/.test(words[i]) && /^\d+[a-z]?$/.test(words[i + 1])) {
        flat = words[i][0].toUpperCase() + words[i].slice(1) + ' ' + words[i + 1].toUpperCase();
        words.splice(i, 2); break;
      }
    }

    var entry = DIRECTORY.filter(function (e) { return e.postcode === postcode; })[0];
    function held(reason, candidates) {
      var body = { status: 'held', reason: reason, candidates: candidates };
      if (notes.length) body.courier_note = notes.join('; ');
      return { http: 200, body: body };
    }
    if (!entry) {
      return held('postcode_not_found', DIRECTORY.filter(function (e) { return e.postcode.slice(0, 3) === postcode.slice(0, 3); }).map(function (e) { return full(e); }));
    }

    var named = false;
    if (entry.name) {
      var nm = entry.name.toLowerCase().split(' ');
      var at = words.join(' ').indexOf(nm.join(' '));
      if (at >= 0) { words = words.join(' ').replace(nm.join(' '), ' ').split(' ').filter(Boolean); named = true; }
    }
    if (entry.number) {
      var k = words.indexOf(entry.number);
      if (k < 0) return held('house_number_not_found', [full(entry, flat)]);
      words.splice(k, 1);
    }

    var street = entry.street.toLowerCase(), n = street.split(' ').length, best = null;
    for (i = 0; i + n <= words.length; i++) {
      var d = distance(words.slice(i, i + n).join(' '), street);
      if (!best || d < best.d) best = { i: i, d: d };
    }
    var streetOk = best && best.d <= 2;
    if (!streetOk && !named) return held('street_not_found', [full(entry, flat)]);
    if (streetOk) words.splice(best.i, n);

    var town = words.join(' '), townD = town ? distance(town, entry.town.toLowerCase()) : -1;
    if (townD > 3) return held('unrecognised_words', [full(entry, flat)]);

    var fixed = [];
    if (expanded) fixed.push('abbreviation');
    if (streetOk && best.d > 0) fixed.push('street spelling');
    if (!streetOk) fixed.push('street added');
    if (townD > 0) fixed.push('town spelling');
    if (townD < 0) fixed.push('town added');
    if (input.indexOf(postcode) < 0) fixed.push('postcode format');
    if (notes.length) fixed.push('note moved');

    var body = { status: 'clean', address: full(entry, flat), route: Number(postcode[2]) };
    if (notes.length) body.courier_note = notes.join('; ');
    body.fixed = fixed;
    return { http: 200, body: body };
  }

  /** A sliding window: at most `limit` requests in any `windowMs`. */
  function limiter(limit, windowMs) {
    var seen = [];
    return function (now) {
      while (seen.length && now - seen[0] >= windowMs) seen.shift();
      if (seen.length >= limit) return { ok: false, remaining: 0, retryAfter: Math.ceil((seen[0] + windowMs - now) / 1000) };
      seen.push(now);
      return { ok: true, remaining: limit - seen.length, retryAfter: 0 };
    };
  }

  // Sample prices, in pence per thousand requests. The first thousand each month are free.
  var FREE = 1000, BANDS = [{ upTo: 100000, pence: 60 }, { upTo: Infinity, pence: 40 }];
  function price(requests) {
    var n = Math.max(0, Math.floor(requests)), from = FREE, total = 0, lines = [];
    lines.push({ count: Math.min(n, FREE), pence: 0, cost: 0 });
    BANDS.forEach(function (b) {
      var count = Math.max(0, Math.min(n, b.upTo) - from);
      if (count) { var cost = Math.round(count * b.pence / 1000); lines.push({ count: count, pence: b.pence, cost: cost }); total += cost; }
      from = b.upTo;
    });
    return { total: total, lines: lines };
  }

  // Sample latency: 1,000 requests in buckets 20 ms wide.
  var LATENCY = { width: 20, counts: [60, 240, 300, 180, 90, 50, 30, 18, 12, 8, 5, 3, 2, 1, 1] };
  function percentile(data, p) {
    var total = data.counts.reduce(function (a, b) { return a + b; }, 0), want = total * p / 100, run = 0;
    for (var i = 0; i < data.counts.length; i++) {
      if (run + data.counts[i] >= want && data.counts[i]) return Math.round((i + (want - run) / data.counts[i]) * data.width);
      run += data.counts[i];
    }
    return data.counts.length * data.width;
  }

  // Sample status: 90 days ending on `end`, two of them with trouble.
  var TROUBLE = { 23: { failed: 4100, note: 'Slow replies for 31 minutes. A directory update was rolled back.' },
                  58: { failed: 2500, note: 'Some requests failed for 12 minutes while a server was replaced.' } };
  function history(end) {
    var days = [], last = Date.parse(end + 'T00:00:00Z');
    for (var i = 0; i < 90; i++) {
      var t = TROUBLE[i];
      days.push({ date: new Date(last - (89 - i) * 864e5).toISOString().slice(0, 10), requests: 200000, failed: t ? t.failed : 40, note: t ? t.note : '' });
    }
    return days;
  }
  function budget(days, target) {
    var req = 0, bad = 0;
    days.forEach(function (d) { req += d.requests; bad += d.failed; });
    return { success: 100 * (1 - bad / req), used: 100 * (bad / req) / (1 - target / 100), bad: bad, allowed: Math.round(req * (1 - target / 100)) };
  }

  var URL_ = 'https://api.sortwell.example/v1/clean';
  function snippet(lang, address) {
    var body = JSON.stringify({ address: address });
    if (lang === 'curl') {
      return ['curl ' + URL_ + ' \\', '  -H "Authorization: Bearer $SORTWELL_KEY" \\', '  -H "Content-Type: application/json" \\',
        "  -d '" + body.replace(/'/g, "'\\''") + "'"].join('\n');
    }
    if (lang === 'javascript') {
      return ['// Node 18 or later, on your server: never put the key in a web page.',
        "const res = await fetch('" + URL_ + "', {", "  method: 'POST',", '  headers: {',
        '    Authorization: `Bearer ${process.env.SORTWELL_KEY}`,', "    'Content-Type': 'application/json',", '  },',
        '  body: JSON.stringify({ address: ' + JSON.stringify(address) + ' }),', '});',
        'if (res.status === 429) throw new Error(`wait ${res.headers.get("Retry-After")} s`);', 'const reply = await res.json();'].join('\n');
    }
    return ['import os, requests', '', 'res = requests.post(', '    "' + URL_ + '",',
      "    headers={\"Authorization\": f\"Bearer {os.environ['SORTWELL_KEY']}\"},", '    json={"address": ' + JSON.stringify(address) + '},',
      '    timeout=5,', ')', 'res.raise_for_status()', 'reply = res.json()'].join('\n');
  }

  var api = { DIRECTORY: DIRECTORY, clean: clean, distance: distance, limiter: limiter, price: price, FREE: FREE, BANDS: BANDS,
    LATENCY: LATENCY, percentile: percentile, history: history, budget: budget, snippet: snippet };
  root.Sortwell = api;
})(globalThis);
