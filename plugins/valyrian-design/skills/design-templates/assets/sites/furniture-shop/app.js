/* The page's behaviour. The geometry itself is in fit.js. */
(function () {
  'use strict';
  const { PIECES } = Fit;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  document.documentElement.classList.add('js');

  function svg(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function html(tag, attrs, parent, text) {
    const e = document.createElement(tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  const WOODS = { oak: 'Oak', ash: 'Ash', walnut: 'Walnut' };
  const FABRICS = { rust: 'Tomato', forest: 'Forest', oat: 'Oat' };
  const choice = { wood: 'oak', fabric: 'rust' };
  const chairPrice = wood => PIECES.chair.price + (wood === 'walnut' ? 120 : 0);
  const chairTop = () => choice.wood === 'oak' && choice.fabric === 'rust' ? 'images/chair-top.webp' : `images/top-${choice.wood}-${choice.fabric}.webp`;

  /* ---------------------------------------------------------------- state */
  let unit = 'cm';
  const room = { w: 360, l: 300 }, door = { w: 76, h: 198 };
  const placed = {
    chair: { on: true, x: 250, y: 120, turn: 90 },
    table: { on: true, x: 110, y: 90, turn: 0 },
    shelf: { on: true, x: 30, y: 0, turn: 0 }
  };
  let shown = 'chair';
  let results = [];
  const fmt = cm => Fit.format(cm, unit);
  const lower = id => PIECES[id].name.toLowerCase();

  /* ----------------------------------------------------------------- plan */
  const plan = $('#plan');
  const defs = svg('defs', {}, plan);
  const hatch = svg('pattern', { id: 'hatch', patternUnits: 'userSpaceOnUse', width: 9, height: 9, patternTransform: 'rotate(45)' }, defs);
  svg('rect', { width: 4, height: 9, fill: '#ff5a2a', 'fill-opacity': .55 }, hatch);
  const chalk = svg('filter', { id: 'chalk', filterUnits: 'userSpaceOnUse', x: -500, y: -500, width: 2000, height: 2000 }, defs);
  svg('feTurbulence', { type: 'fractalNoise', baseFrequency: .16, numOctaves: 2, seed: 3, result: 'n' }, chalk);
  svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 1.7, xChannelSelector: 'R', yChannelSelector: 'G' }, chalk);
  const ground = svg('g', {}, plan);
  const layer = svg('g', {}, plan);
  const nodes = {};

  for (const id in PIECES) {
    const g = svg('g', { class: 'piece', tabindex: 0, role: 'button', 'data-id': id }, layer);
    const art = svg('g', {}, g);
    const image = svg('image', { preserveAspectRatio: 'none', style: 'filter:drop-shadow(5px 7px 5px rgba(8,22,16,.55))' }, art);
    const edge = svg('rect', { class: 'edge', rx: 2 }, g);
    nodes[id] = { g, image, edge };
  }

  function drawGround() {
    ground.textContent = '';
    const { w, l } = room;
    const vbw = w + 70;
    plan.setAttribute('viewBox', `-44 -30 ${vbw} ${l + 58}`);
    // text stays about 14 px however big the room is
    const size = 14 * vbw / Math.max(280, plan.clientWidth || 700);
    svg('image', { href: 'images/floor.webp', width: w, height: l, preserveAspectRatio: 'xMidYMid slice' }, ground);
    svg('rect', { width: w, height: l, fill: '#173128', 'fill-opacity': .5 }, ground);
    const lines = svg('g', { stroke: '#f4f6f2', fill: 'none', filter: 'url(#chalk)' }, ground);
    const step = unit === 'in' ? 20 * Fit.CM_PER_IN : 50;
    const label = i => unit === 'in' ? i * 20 : i * 50;
    for (let i = 1; i * step < w - 1; i++) svg('path', { d: `M${i * step} 0V${l}`, 'stroke-width': 1, 'stroke-opacity': .45, 'stroke-dasharray': '23 2 9 1 31 3' }, lines);
    for (let i = 1; i * step < l - 1; i++) svg('path', { d: `M0 ${i * step}H${w}`, 'stroke-width': 1, 'stroke-opacity': .45, 'stroke-dasharray': '27 2 11 1 19 2' }, lines);
    for (let t = 10; t < w; t += 10) svg('path', { d: `M${t} 0v5`, 'stroke-width': .9 }, lines);
    for (let t = 10; t < l; t += 10) svg('path', { d: `M0 ${t}h5`, 'stroke-width': .9 }, lines);
    const zone = Fit.doorZone(room, door);
    const { hx, r } = zone;
    // walls, with the gap for the door
    svg('path', { d: `M${hx} ${l}H0V0H${w}V${l}H${hx + r}`, 'stroke-width': 4 }, lines);
    svg('path', { d: `M${hx} ${l}V${l - r}A${r} ${r} 0 0 1 ${hx + r} ${l}`, 'stroke-width': 1.8, 'stroke-dasharray': '7 5' }, lines);
    // fewer numbers when they would run into each other
    const every = step / size < 3 ? 2 : 1;
    for (let i = 0; i * step <= w + 1; i += every) svg('text', { x: i * step, y: -9, 'font-size': size, 'text-anchor': 'middle' }, ground).textContent = label(i);
    for (let i = every; i * step <= l + 1; i += every) svg('text', { x: -8, y: i * step + size * .35, 'font-size': size, 'text-anchor': 'end' }, ground).textContent = label(i);
    svg('text', { x: hx + r / 2, y: l + size * 1.25, 'font-size': size, 'text-anchor': 'middle' }, ground).textContent = `door ${fmt(door.w)}`;
    svg('text', { x: w, y: l + size * 1.25, 'font-size': size, 'text-anchor': 'end' }, ground).textContent = `${fmt(w)} × ${fmt(l)}`;
  }

  function drawPiece(id) {
    const s = placed[id], p = PIECES[id], n = nodes[id];
    n.g.style.display = s.on ? '' : 'none';
    if (!s.on) return;
    const f = Fit.footprint({ id, ...s });
    const href = id === 'chair' ? chairTop() : `images/${id}-top.webp`;
    if (n.image.getAttribute('href') !== href) n.image.setAttribute('href', href);
    const cx = f.x + f.w / 2, cy = f.y + f.d / 2;
    n.image.setAttribute('width', p.w); n.image.setAttribute('height', p.d);
    n.image.setAttribute('transform', `translate(${cx} ${cy}) rotate(${s.turn}) translate(${-p.w / 2} ${-p.d / 2})`);
    for (const [k, v] of Object.entries({ x: f.x, y: f.y, width: f.w, height: f.d })) n.edge.setAttribute(k, v);
  }

  const REASON = {
    fits: r => r.through.tight ? `Fits, but only just: ${r.through.spare === 0 ? 'no room to spare' : 'about ' + fmt(r.through.spare) + ' to spare'} at the door.` : 'Fits. Goes through the door.',
    doorway: r => `Will not get through the doorway: ${fmt(r.through.missing)} too big.`,
    room: () => 'Too big for the room this way round.',
    door: () => 'Blocks the door.',
    overlap: r => `Overlaps the ${r.clashes.map(lower).join(' and the ')}.`
  };

  function verdictText() {
    const on = Object.keys(placed).filter(id => placed[id].on);
    const w = Fit.worst(results);
    if (!w) return ['Empty floor.', 'Tick a piece below to put it in the room.', false];
    if (w.state === 'doorway') {
      const t = w.through, side = t.overW >= t.overH ? `wide for your ${fmt(door.w)} door` : `tall for your ${fmt(door.h)} door`;
      return ['Will not get through the doorway.', `The ${lower(w.id)} is ${fmt(t.missing)} too ${side}, at the best angle we can find.`, true];
    }
    if (w.state === 'room') return ['Too big for the room.', `The ${lower(w.id)} is wider than the floor. Turn it, or check the room's size.`, true];
    if (w.state === 'door') return ['Blocks the door.', `The ${lower(w.id)} stands where the door swings. Move it out of the dashed curve.`, true];
    if (w.state === 'overlap') return ['Two pieces collide.', `The ${lower(w.id)} and the ${lower(w.clashes[0])} want the same floor.`, true];
    const tight = results.find(r => r.through.tight);
    const who = on.length === 1 ? `The ${lower(on[0])} goes` : on.length === 2 ? 'Both go' : 'All three go';
    return ['It fits.', who +
      ' through the door and leave it free to swing.' + (tight ? ` Mind the ${lower(tight.id)}: it is a squeeze.` : ''), false];
  }

  /* -------------------------------------------------------------- doorway */
  const doorSvg = $('#door');
  const VIEW = { front: ['w', 'h'], side: ['d', 'h'], top: ['w', 'd'] };
  const HOW = { front: 'front first', side: 'side first', top: 'end on, standing on its back' };

  let lean = null, swing = 0;   // an angle the visitor chose, and the running tip
  function drawDoorway() {
    const id = shown, p = PIECES[id];
    const best = Fit.doorway(p, door.w, door.h);
    const t = Object.assign({}, best);
    const poly = p[t.view];
    if (lean !== null) {
      t.deg = best.deg + lean;
      const e = Fit.extent(poly, t.deg);
      Object.assign(t, { w: e.w, h: e.h, overW: e.w - door.w, overH: e.h - door.h });
      t.over = Math.max(t.overW, t.overH);
      t.passes = t.over <= .2;
      t.missing = t.passes ? 0 : Math.max(1, Math.ceil(t.over - .2));
      t.spare = t.passes ? Math.max(0, Math.floor(-t.overW + .2)) : 0;
    }
    const [aw, ah] = VIEW[t.view].map(k => p[k]);
    const rad = t.deg * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad);
    const turned = poly.map(([u, v]) => [u * c - v * s, u * s + v * c]);
    const minU = Math.min(...turned.map(q => q[0])), minV = Math.min(...turned.map(q => q[1]));
    const W = door.w, H = door.h;
    // too wide: rest it on the left jamb so the whole shortfall shows on the right
    const left = t.overW > 0 ? 0 : (W - t.w) / 2;
    const tx = left - minU, ty = minV;
    const top = -Math.max(H, t.h) - 26;
    const right = Math.max(W, t.w) + 42;
    doorSvg.textContent = '';
    doorSvg.setAttribute('viewBox', `-22 ${top} ${right + 22} ${-top + 26}`);
    const size = Math.max(9, (right + 22) / 17);
    const lines = svg('g', { fill: 'none', stroke: '#f4f6f2', 'stroke-width': 2.6, filter: 'url(#chalk)' }, doorSvg);
    svg('rect', { x: 0, y: -H, width: W, height: H, fill: '#0c1b16', stroke: 'none' }, lines);
    svg('path', { d: `M0 0V${-H}H${W}V0` }, lines);
    svg('path', { d: `M-7 0V${-H - 7}H${W + 7}V0`, 'stroke-width': 1.2 }, lines);
    svg('path', { d: `M-20 0H${right - 6}` }, lines);
    const g = svg('g', { transform: `translate(${tx} ${ty}) rotate(${-t.deg})` }, doorSvg);
    svg('image', { href: id === 'chair' && t.view === 'top' ? chairTop() : `images/${id}-${t.view}.webp`, x: 0, y: -ah, width: aw, height: ah, preserveAspectRatio: 'none' }, g);
    svg('polygon', { points: poly.map(([u, v]) => `${u},${-v}`).join(' '), fill: 'none', stroke: t.passes ? '#f4f6f2' : '#ff7a50', 'stroke-width': 1.3, 'stroke-dasharray': '6 3' }, g);
    if (!t.passes) {
      const red = svg('g', { stroke: '#ff7a50', 'stroke-width': 2.2, fill: 'none' }, doorSvg);
      if (t.overW >= t.overH) {
        const x1 = t.w, y = -t.h - 9;
        svg('rect', { x: W, y: -Math.max(t.h, 30), width: x1 - W, height: Math.max(t.h, 30), fill: 'url(#hatch)', stroke: 'none' }, red);
        svg('path', { d: `M${W} ${y - 6}V0M${x1} ${y - 6}V0M${W} ${y}H${x1}` }, red);
        svg('text', { x: x1 + 3, y: y - 4, 'font-size': size * 1.5, style: 'fill:#ff8a66' }, doorSvg).textContent = fmt(t.missing);
      } else {
        const y1 = -t.h;
        svg('rect', { x: left, y: y1, width: t.w, height: -H - y1, fill: 'url(#hatch)', stroke: 'none' }, red);
        svg('path', { d: `M${left - 6} ${y1}H${left + t.w + 6}M${left + t.w + 4} ${y1}V${-H}` }, red);
        svg('text', { x: left + t.w + 8, y: (y1 - H) / 2, 'font-size': size * 1.5, style: 'fill:#ff8a66' }, doorSvg).textContent = fmt(t.missing);
      }
    }
    svg('text', { x: W / 2, y: size * 1.5, 'font-size': size, 'text-anchor': 'middle' }, doorSvg).textContent = `opening ${fmt(W)}`;
    svg('text', { x: -10, y: -H / 2, 'font-size': size, 'text-anchor': 'middle', transform: `rotate(-90 -10 ${-H / 2})` }, doorSvg).textContent = fmt(H);
    const turnedBy = ((Math.round(t.deg) % 180) + 180) % 180, tilt = Math.min(turnedBy, 180 - turnedBy);
    const pose = Math.abs(tilt - 90) <= 2 ? ', laid on its side' : tilt > 2 ? `, leaned ${tilt}°` : ', upright';
    const result = t.passes
      ? `goes through with ${t.spare ? fmt(t.spare) : 'nothing'} to spare across.`
      : lean === null || Math.abs(lean) < 1 ? `the best angle there is, and still ${fmt(t.missing)} short.` : `${fmt(t.missing)} short at this angle.`;
    $('#door-cap').textContent = `${p.name}, ${HOW[t.view]}${t.view === 'top' ? '' : pose}: ${result}`;
    if (!swing) {
      $('#lean').value = lean === null ? 0 : Math.round(lean);
      $('#lean').setAttribute('aria-valuetext', `${Math.round(lean || 0)} degrees from the best angle, ${result}`);
    }
    $$('#pick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === shown));
  }

  for (const id in PIECES) {
    const b = html('button', { type: 'button', 'data-id': id }, $('#pick'), PIECES[id].name);
    b.addEventListener('click', () => { shown = id; stopSwing(); lean = null; drawDoorway(); });
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function stopSwing() { cancelAnimationFrame(swing); swing = 0; }
  // on a refusal, tip the piece over and let it settle, so the visitor sees it was tried
  function tip() {
    stopSwing(); lean = null;
    if (still.matches) return drawDoorway();
    let start;
    const frame = now => {
      start = start || now;
      const k = (now - start) / 2200;
      if (k >= 1) { swing = 0; lean = null; drawDoorway(); return; }
      lean = 42 * Math.sin(k * Math.PI * 3) * (1 - k);
      swing = requestAnimationFrame(frame); drawDoorway();
    };
    swing = requestAnimationFrame(frame);
  }
  $('#lean').addEventListener('input', e => { stopSwing(); lean = +e.target.value; drawDoorway(); });

  /* -------------------------------------------------------- the list below */
  const list = $('#pieces'), rows = {};
  for (const id in PIECES) {
    const li = html('li', {}, list);
    const label = html('label', {}, li);
    const check = html('input', { type: 'checkbox' }, label); check.checked = true;
    html('span', {}, label, PIECES[id].name);
    const turn = html('button', { type: 'button', 'aria-label': `Turn the ${lower(id)}` }, li, 'Turn');
    const state = html('span', { class: 'state' }, li);
    rows[id] = { check, turn, state };
    check.addEventListener('change', () => { placed[id].on = check.checked; update(); });
    turn.addEventListener('click', () => rotate(id));
  }

  function rotate(id) {
    placed[id].turn = (placed[id].turn + 90) % 360;
    update();
  }

  let lastVerdict = '';
  function update() {
    for (const id in placed) { const c = Fit.clamp({ id, ...placed[id] }, room); placed[id].x = c.x; placed[id].y = c.y; }
    const items = Object.keys(placed).filter(id => placed[id].on).map(id => ({ id, ...placed[id] }));
    results = Fit.assess(room, door, items).map((r, i) => ({ ...r, id: items[i].id }));
    for (const id in PIECES) {
      drawPiece(id);
      const r = results.find(x => x.id === id), row = rows[id];
      const text = r ? REASON[r.state](r) : 'Not in the room.';
      row.state.textContent = text;
      row.state.classList.toggle('bad', !!r && r.state !== 'fits');
      row.turn.disabled = !r;
      nodes[id].g.classList.toggle('bad', !!r && r.state !== 'fits');
      nodes[id].g.setAttribute('aria-label', `${PIECES[id].name}. ${text} Arrow keys move it, R turns it.`);
    }
    const [head, more, bad] = verdictText();
    if (head + more !== lastVerdict) {
      lastVerdict = head + more;
      const v = $('#verdict');
      $('b', v).textContent = head; $('span', v).textContent = more;
      v.classList.toggle('bad', bad);
    }
    drawDoorway();
    drawDoorAnswers();
  }

  function drawDoorAnswers() {
    for (const id in PIECES) {
      const t = Fit.doorway(PIECES[id], door.w, door.h), cell = $(`[data-door="${id}"]`);
      cell.textContent = t.passes ? (t.tight ? `Just fits ${fmt(door.w)}` : `Fits ${fmt(door.w)}`) : `${fmt(t.missing)} too big`;
      cell.classList.toggle('bad', !t.passes);
    }
    const t = Fit.doorway(PIECES.chair, door.w, door.h), yours = $('#yours');
    yours.textContent = t.passes
      ? `Goes through your ${fmt(door.w)} door${t.tight ? ', only just' : ` with ${fmt(t.spare)} to spare`}.`
      : `Will not go through your ${fmt(door.w)} door: ${fmt(t.missing)} short.`;
    yours.classList.toggle('bad', !t.passes);
  }

  /* dragging and keys */
  const point = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(plan.getScreenCTM().inverse());
  let drag = null;
  plan.addEventListener('pointerdown', e => {
    const g = e.target.closest('.piece');
    if (!g) return;
    const id = g.dataset.id, q = point(e);
    drag = { id, g, dx: q.x - placed[id].x, dy: q.y - placed[id].y };
    g.classList.add('drag'); g.focus({ preventScroll: true }); plan.setPointerCapture(e.pointerId);
    if (shown !== id) { stopSwing(); lean = null; }
    shown = id; drawDoorway(); e.preventDefault();
  });
  plan.addEventListener('pointermove', e => {
    if (!drag) return;
    const q = point(e);
    placed[drag.id].x = Math.round(q.x - drag.dx); placed[drag.id].y = Math.round(q.y - drag.dy);
    update();
  });
  const drop = () => { if (drag) drag.g.classList.remove('drag'); drag = null; };
  plan.addEventListener('pointerup', drop);
  plan.addEventListener('pointercancel', drop);
  plan.addEventListener('keydown', e => {
    const g = e.target.closest('.piece');
    if (!g || e.ctrlKey || e.metaKey || e.altKey) return;
    const id = g.dataset.id, step = e.shiftKey ? 25 : 5;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (move) { placed[id].x += move[0]; placed[id].y += move[1]; shown = id; update(); }
    else if (e.key === 'r' || e.key === 'R') rotate(id);
    else return;
    e.preventDefault();
  });
  plan.addEventListener('focusin', e => { const g = e.target.closest('.piece'); if (g) { shown = g.dataset.id; drawDoorway(); } });

  /* typed sizes */
  const FIELDS = { rw: [room, 'w', 100, 1000, 'Room width'], rl: [room, 'l', 100, 1000, 'Room length'], dw: [door, 'w', 40, 200, 'Door width'], dh: [door, 'h', 100, 300, 'Door height'] };
  const show = cm => String(unit === 'in' ? Math.round(cm / Fit.CM_PER_IN * 10) / 10 : Math.round(cm * 10) / 10);
  function writeFields() {
    for (const id in FIELDS) { const [obj, key] = FIELDS[id], input = $('#' + id); input.value = show(obj[key]); input.removeAttribute('aria-invalid'); }
    $$('.u').forEach(e => { e.textContent = unit === 'in' ? 'in' : 'cm'; });
  }
  function readField(input) {
    const [obj, key, min, max, name] = FIELDS[input.id];
    const cm = Fit.parse(input.value, unit, min, max);
    if (cm === null) {
      input.setAttribute('aria-invalid', 'true');
      $('#error').textContent = `${name}: type a number from ${fmt(min)} to ${fmt(max)}.`;
      return;
    }
    input.removeAttribute('aria-invalid');
    if (!$('[aria-invalid]')) $('#error').textContent = '';
    obj[key] = cm;
    stopSwing(); lean = null;
    if (obj === door) shownWorstDoor();
    drawGround(); update();
  }
  // if something cannot get in, show that piece in the doorway
  function shownWorstDoor() {
    const stuck = Object.keys(PIECES).filter(id => placed[id].on && !Fit.doorway(PIECES[id], door.w, door.h).passes);
    if (stuck.length && !stuck.includes(shown)) shown = stuck[0];
  }
  $('#form').addEventListener('input', e => { if (e.target.id in FIELDS) readField(e.target); });
  $('#form').addEventListener('submit', e => e.preventDefault());
  $$('[name=unit]').forEach(r => r.addEventListener('change', () => {
    unit = r.value; $('#error').textContent = ''; writeFields(); drawGround(); update(); writeSizes(); drawBasket();
  }));
  $('#narrow').addEventListener('click', () => {
    door.w = 70; door.h = 198; shown = 'chair'; placed.chair.on = true; rows.chair.check.checked = true;
    $('#error').textContent = ''; writeFields(); drawGround(); update(); tip();
  });

  function writeSizes() {
    $$('[data-cm]').forEach(e => { e.textContent = (e.dataset.label ? e.dataset.label + ' ' : '') + fmt(+e.dataset.cm); });
  }

  /* -------------------------------------------------------------- product */
  const product = $('#product');
  let wanted = 0;
  $('#buy').addEventListener('change', e => {
    if (!(e.target.name in choice)) return;
    choice[e.target.name] = e.target.value;
    const base = `images/product-${choice.wood}-${choice.fabric}`;
    const ticket = ++wanted, next = new Image();
    next.sizes = product.sizes;
    next.srcset = `${base}-s.webp 480w, ${base}.webp 900w`;
    next.src = `${base}.webp`;
    const swap = () => {
      if (ticket !== wanted) return;
      product.srcset = next.srcset; product.src = next.src;
      product.alt = `The Wedge armchair in ${choice.wood} with ${FABRICS[choice.fabric].toLowerCase()} cushions`;
    };
    next.decode().then(swap, swap);
    $('#wood-name').textContent = WOODS[choice.wood];
    $('#fabric-name').textContent = FABRICS[choice.fabric];
    $('#price').textContent = '£' + chairPrice(choice.wood);
    drawPiece('chair'); drawDoorway();
  });

  /* --------------------------------------------------------------- basket */
  const basket = [];
  let removed = null;
  const money = n => '£' + n.toLocaleString('en-GB');

  function lineFor(piece) {
    if (piece !== 'chair') return { key: piece, piece, name: PIECES[piece].name, detail: 'Oak, hardwax oil', price: PIECES[piece].price, img: `images/${piece}-front.webp` };
    const { wood, fabric } = choice;
    return { key: `chair-${wood}-${fabric}`, piece, name: 'Wedge armchair', detail: `${WOODS[wood]}, ${FABRICS[fabric].toLowerCase()} wool`, price: chairPrice(wood), img: `images/product-${wood}-${fabric}-s.webp` };
  }

  function drawBasket() {
    const ul = $('#lines'); ul.textContent = '';
    basket.forEach((line, i) => {
      const li = html('li', {}, ul);
      html('img', { src: line.img, alt: '', loading: 'lazy' }, html('span', { class: 'pic' }, li));
      const text = html('span', {}, li);
      html('b', {}, text, line.name); html('span', {}, text, line.detail);
      html('span', { class: 'cost' }, li, money(line.price * line.qty));
      const qty = html('div', { class: 'qty' }, li);
      const step = (d, label, sign) => {
        const b = html('button', { type: 'button', 'aria-label': `${label}: ${line.name}`, 'data-key': line.key + d }, qty, sign);
        b.disabled = line.qty + d < 1 || line.qty + d > 9;
        b.addEventListener('click', () => {
          line.qty += d; $('#note').textContent = `${line.name}: now ${line.qty}.`; drawBasket();
          const again = $(`[data-key="${line.key + d}"]`);
          (again && !again.disabled ? again : $(`[data-key="${line.key + -d}"]`)).focus();
        });
      };
      step(-1, 'One fewer', '−'); html('output', {}, qty, line.qty); step(1, 'One more', '+');
      const rm = html('button', { type: 'button', 'aria-label': `Remove ${line.name}` }, qty, 'Remove');
      rm.addEventListener('click', () => {
        removed = { line, i }; basket.splice(i, 1); drawBasket();
        const note = $('#note'); note.textContent = `Removed: ${line.name}. `;
        const undo = html('button', { type: 'button' }, note, 'Undo');
        undo.addEventListener('click', () => {
          basket.splice(removed.i, 0, removed.line); removed = null; note.textContent = `${line.name} is back.`; drawBasket(); note.focus();
        });
        undo.focus();
      });
    });
    const count = basket.reduce((a, l) => a + l.qty, 0);
    $('#count').textContent = count;
    $('#empty').hidden = count > 0;
    $('#totals').hidden = count === 0;
    $('#total').textContent = money(basket.reduce((a, l) => a + l.price * l.qty, 45));
    const go = $('#checkout');
    go.disabled = count === 0; go.classList.remove('done'); go.textContent = 'Go to checkout';
  }

  function press(button, piece) {
    if (button.getAttribute('aria-busy') === 'true') return;
    const label = button.dataset.label || (button.dataset.label = button.innerHTML);
    const line = lineFor(piece);
    button.setAttribute('aria-busy', 'true'); button.classList.remove('done');
    button.textContent = 'Adding';
    setTimeout(() => {
      const have = basket.find(l => l.key === line.key);
      if (have) have.qty = Math.min(9, have.qty + 1); else basket.push({ ...line, qty: 1 });
      drawBasket();
      $('#note').textContent = `Added: ${line.name}, ${line.detail.toLowerCase()}.`;
      button.removeAttribute('aria-busy'); button.classList.add('done'); button.textContent = 'Added';
      clearTimeout(button.back);
      button.back = setTimeout(() => { button.classList.remove('done'); button.innerHTML = label; }, 1800);
    }, 550);
  }
  $('#buy').addEventListener('submit', e => { e.preventDefault(); press($('#add'), 'chair'); });
  $$('[data-add]').forEach(b => b.addEventListener('click', () => press(b, b.dataset.add)));
  $('#checkout').addEventListener('click', e => {
    const b = e.currentTarget;
    if (b.getAttribute('aria-busy') === 'true') return;
    b.setAttribute('aria-busy', 'true'); b.textContent = 'Checking';
    setTimeout(() => {
      b.removeAttribute('aria-busy'); b.classList.add('done'); b.textContent = 'Checked';
      $('#note').textContent = 'This is a sample shop, so no order was placed and nothing was sent.';
    }, 700);
  });

  /* ----------------------------------------------------------------- tape */
  // one "centimetre" is a CSS centimetre; the number band repeats every 150
  function tape() {
    const L = 150, cm = 96 / 2.54, W = L * cm;
    let ticks = '';
    for (let i = 0; i < L * 10; i++) {
      const x = (i * cm / 10 + .5).toFixed(1), h = i % 10 === 0 ? 24 : i % 5 === 0 ? 17 : 10;
      ticks += `M${x} 0v${h}`;
    }
    let s = `<svg width="${W}" height="88" viewBox="0 0 ${W} 88" font-family="Figtree,sans-serif" fill="#17170f"><defs><linearGradient id="yl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9b628"/><stop offset=".25" stop-color="#ffd84d"/><stop offset=".75" stop-color="#f7cc3b"/><stop offset="1" stop-color="#d9a41c"/></linearGradient></defs><rect width="${W}" height="88" fill="url(#yl)"/><path d="${ticks}" stroke="#17170f" stroke-width=".9"/>`;
    for (let i = 0; i < L; i++) s += `<text x="${(i * cm + 3).toFixed(1)}" y="38" font-size="${i % 10 === 0 ? 17 : 12}" font-weight="800"${i % 10 === 0 ? ' fill="#a12e0e"' : ''}>${i}</text>`;
    ['Solid oak, ash or walnut', 'Arrives in one piece', '30 days to send it back', 'Spare parts sold singly'].forEach((t, i) => {
      s += `<text x="${(i * 37.5 + 5) * cm}" y="72" font-family="Bricolage,sans-serif" font-weight="750" font-size="28" fill="#1f3d32">${t}</text>`;
    });
    return s + '</svg>';
  }
  $('#belt').innerHTML = tape() + tape();
  $('#pause').addEventListener('click', e => {
    const on = $('#tape').classList.toggle('paused');
    e.currentTarget.setAttribute('aria-pressed', on);
    e.currentTarget.textContent = on ? 'Run the tape' : 'Pause the tape';
  });

  /* the dimension lines are drawn when the drawing comes into view */
  const drawing = $('#drawing');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { drawing.classList.add('seen'); o.disconnect(); } }, { threshold: .25 }).observe(drawing);
  } else drawing.classList.add('seen');

  let timer;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(drawGround, 150); });
  writeFields(); drawGround(); update(); drawBasket();
})();
