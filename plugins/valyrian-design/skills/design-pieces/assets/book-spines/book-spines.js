/**
 * Book spines: a shelf of cloth-bound books with foil-stamped spines, used as tabs or links. Choose one and
 * it tips out towards you on its bottom edge, as if a finger had hooked the top of the spine.
 *
 *   const shelf = mount(element, { items: ['Journal', 'Recipes', 'Travel'], label: 'Sections', selected: 0 });
 *   element.addEventListener('book-spines:change', e => e.detail);     // { index, label, id }
 *   shelf.select(2); shelf.index; shelf.destroy();
 *   items may be { label, id, panel, href, cloth: '#rrggbb', foil: '#rrggbb' }. Give every item an href for links.
 *
 * How it works, the parts that matter:
 *  1. Each book is built like a book: a rounded spine with two hinge grooves, two boards that overhang the
 *     pages, a block of pages and a striped headband.
 *  2. The cloth is a weave of real threads rendered in Blender. Your label is drawn on a canvas and becomes
 *     gold in three ways at once: metal, smooth, and pressed below the weave.
 *  3. The room that the foil reflects is built here: a soft window, a strip and a warm lamp.
 *  4. The words are real buttons or links laid over the spines, and they follow the books as they move.
 */
import * as THREE from '../_shared/three.module.min.js';

const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const MAX = 8, DEPTH = 1.45, TIP = .27, PX = 430;    // texture pixels per unit; a unit is about 10 cm
/* cloth, foil, thickness, height */
const BINDINGS = [['#7a2e25', '#f2cf83', .46, 2.36], ['#d9cdb4', '#5b2a1e', .36, 2.18], ['#2e4a55', '#f4f6f7', .52, 2.48], ['#b9862f', '#2b1c10', .40, 2.26], ['#545c47', '#eecf8a', .44, 2.40], ['#2b2a2b', '#eeae7c', .34, 2.12], ['#9a5a44', '#f0e3c4', .48, 2.32], ['#6d7f8c', '#14181c', .38, 2.22]];

const CSS = `@font-face{font-family:"Spine Serif";src:url("${url('besley.woff2')}") format("woff2");font-weight:400 900;font-display:swap}
.bk{position:relative;overflow:hidden;background:#cdc3b4;color:#221a12;font-family:"Spine Serif",Georgia,serif}
.bk>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.bk-bar{position:absolute;inset:0;pointer-events:none}
.bk-bar>*{position:absolute;box-sizing:border-box;margin:0;padding:0;border:0;background:none;color:transparent;font:600 15px/1.2 "Spine Serif",Georgia,serif;cursor:pointer;pointer-events:auto;outline:0;border-radius:6px;overflow:hidden;-webkit-tap-highlight-color:transparent;touch-action:manipulation;-webkit-user-select:none;user-select:none}
.bk-bar>:focus-visible{outline:3px solid #211710;outline-offset:3px;box-shadow:0 0 0 7px #fff8ea}
.bk.flat .bk-bar{display:flex;align-items:flex-end;justify-content:center;gap:4px;inset:auto 4% 22%;height:62%;border-bottom:14px solid #8a6238;pointer-events:auto}
.bk.flat .bk-bar>*{position:static;flex:0 1 64px;height:100%;min-width:0;border-radius:6px 6px 2px 2px;background:var(--c);color:var(--f);writing-mode:vertical-rl;padding:14px 0;text-align:center;box-shadow:inset 6px 0 9px #0004,inset -6px 0 9px #0004;border-top:6px double var(--f);border-bottom:6px double var(--f);transition:transform .2s}
.bk.flat .bk-bar>[data-on]{transform:translateY(-18px)}
@media (prefers-reduced-motion:reduce){.bk.flat .bk-bar>*{transition:none}}
@media (forced-colors:active){.bk-bar>[data-on]{outline:3px solid Highlight}}`;

/**
 * Smooth in motion, sharp at rest. Slow frames lower the resolution, but only while something moves and never in the first
 * second, when shaders compile; 0.3 s after it comes to rest every pixel is back, and pictures at rest are rationed.
 */
function pacer(fps = 30, heavy = true) {
  let age = 0, still = 0, run = 0, low = 1, was = 1, n = 0, bad = 0, sum = 0, mean = 0, given = false, shown = 0, gap = 0, late = 0, back = 9;
  const P = {
    scale: 1, get calm() { return P.scale === 1; },
    /** Pixels per CSS pixel: 2 at most, 1.5 for heavy shaders on a phone, and 2.6 million in all. */
    ratio(w, h, least = 0) { const phone = heavy && Math.min(innerWidth, innerHeight) < 600 && matchMedia('(pointer:coarse)').matches; return Math.min(Math.max(devicePixelRatio || 1, least), phone ? 1.5 : 2, Math.sqrt(2.6e6 / (w * h))) * P.scale; },
    /** Is the next picture at rest due? Slow machines get fewer of them. */
    due(now, every = Math.max(gap, 1000 / fps / low)) { if (now - shown < every - 4) return false; shown = now; return true; },
    /** After each picture: seconds since the last one, and whether anything moves. True when the size has to change. */
    tick(raw, moving, limit = 1 / 42) {
      raw = Math.min(raw, .5); age += raw; still = moving ? 0 : still + raw; run = moving ? run + raw : 0; back += raw;
      if (!moving || given || age < 1) n = bad = sum = 0;
      else { n++; sum += raw; if (raw > limit) bad++;
        if (n === 24 || sum > .7) { const m = sum / n; if (bad > n * .6) { if (mean && m > mean * .9 && m < .036) { low = was; given = true; } // fewer pixels did not help: the screen itself is slow
          else if (low > .5) { was = low; mean = m; low = Math.max(.5, low * Math.min(.85, Math.sqrt(limit * .7 / m))); } } n = bad = sum = 0; } }
      if (still > .6) { late = raw > Math.max(gap / 1000, 1 / fps / low) * 1.3 ? Math.max(0, late) + 1 : Math.min(0, late) - 1; // even that is too much: leave the machine half its time, and ask again later
        if (late > 3) { gap = Math.min(160, raw * 2000); late = 0; } else if (late < -24) { gap *= .6; late = 0; } }
      const want = moving ? run > (back < 2 ? .4 : .1) ? low : P.scale : still > .28 ? 1 : P.scale; if (want === P.scale) return false; if (!moving) back = 0; P.scale = want; return true;
    } };
  return P;
}

export function mount(element, options = {}) {
  const o = { items: ['Journal', 'Recipes', 'Field notes', 'Studio', 'Visit'], label: 'Sections', selected: 0, wall: '#cfc5b6', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
  const items = o.items.slice(0, MAX).map((x, i) => { const v = typeof x === 'string' ? { label: x } : x, b = BINDINGS[i % BINDINGS.length]; return { cloth: b[0], foil: b[1], t: b[2], h: b[3], ...v }; }), links = items.every(x => x.href);
  const css = make('style'); css.textContent = CSS; element.classList.add('bk'); element.style.backgroundColor = o.wall;
  const bar = make(links ? 'nav' : 'div', 'bk-bar'); bar.setAttribute('aria-label', o.label); if (!links) bar.setAttribute('role', 'tablist'); element.append(css, bar);
  let pick = clamp(o.selected | 0, 0, items.length - 1), dead = false, stage = null;
  const tabs = items.map((x, i) => {
    const b = make(links ? 'a' : 'button'); b.textContent = x.label; b.style.setProperty('--c', x.cloth); b.style.setProperty('--f', x.foil);
    if (links) b.href = x.href; else { b.type = 'button'; b.setAttribute('role', 'tab'); if (x.panel) b.setAttribute('aria-controls', x.panel); }
    bar.append(b);
    on(b, 'click', () => select(i, true)); on(b, 'focus', () => stage?.poke()); on(b, 'blur', () => stage?.poke()); on(b, 'pointerenter', e => { if (e.pointerType !== 'touch') stage?.hover(i); }); on(b, 'pointerleave', () => stage?.hover(-1));
    on(b, 'keydown', e => { const n = items.length, k = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key]; if (k == null) return; e.preventDefault(); tabs[k].focus(); if (!links) select(k, true); });
    return b;
  });
  function mark() { tabs.forEach((b, i) => { const y = i === pick; if (y) b.dataset.on = ''; else delete b.dataset.on; if (links) y ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); else { b.setAttribute('aria-selected', String(y)); b.tabIndex = y ? 0 : -1; const p = items[i].panel && document.getElementById(items[i].panel); if (p) p.hidden = !y; } }); }
  function select(i, tell = false) { if (i === pick || !items[i]) return; pick = i; mark(); stage?.poke(); if (tell) element.dispatchEvent(new CustomEvent('book-spines:change', { bubbles: true, detail: { index: i, label: items[i].label, id: items[i].id } })); }
  const flat = () => { element.classList.add('flat'); tabs.forEach(b => { b.style.left = b.style.top = b.style.width = b.style.height = ''; }); element.dataset.ready = ''; };
  const api = { select: i => select(i), get index() { return pick; }, destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); bar.remove(); element.classList.remove('bk', 'flat'); element.style.backgroundColor = ''; delete element.dataset.ready; } };
  mark(); try { stage = build(); } catch (e) { console.warn('book-spines: no WebGL, drawing it flat', e); flat(); } return api;

  function build() {
    const probe = make('canvas'), ctx = probe.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!ctx) throw Error('no WebGL2');
    const renderer = new THREE.WebGLRenderer({ canvas: probe, context: ctx }); const canvas = probe; canvas.setAttribute('aria-hidden', 'true');
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, .5, 200), own = [];
    const keep = x => (own.push(x), x);
    scene.background = new THREE.Color(o.wall);

    // ---- the room the foil reflects ----
    { const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), box = new THREE.BoxGeometry(1, 1, 1);
      const panel = (w, h, col, k, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
      const shell = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: '#5a5149', side: THREE.BackSide })); shell.scale.setScalar(20); room.add(shell);
      panel(7, 5, '#fff6e8', 2.6, -5, 4.5, 6); panel(1, 9, '#eaf1ff', 3.2, 8, 1, 3); panel(2.2, 2.2, '#ffb46a', 3, 5, -1, 6); panel(9, 6, '#fdf3e2', 1.5, -1.5, 2.5, 9); panel(1.4, 8, '#fff6e6', 2.2, 2.6, 1, 8); panel(9, 2.2, '#ffefdc', 1.8, -.5, -2.2, 8);   // and the light the floor sends back, which a tipped book sees panel(8, 8, '#fff', .7, 0, 9, 1);
      const env = pm.fromScene(room, .03); scene.environment = env.texture; scene.environmentIntensity = .68; keep(env); pm.dispose(); room.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); }

    const sun = new THREE.DirectionalLight('#ffedd6', 2.5); sun.position.set(-4.4, 6.2, 5.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4.5, near: 1, far: 22 }); scene.add(sun);
    scene.add(new THREE.HemisphereLight('#eef2f7', '#8a7256', .35));

    const tex = (c, srgb) => { const t = keep(new THREE.CanvasTexture(c)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const cv = (w, h) => { const c = make('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const std = opt => keep(new THREE.MeshPhysicalMaterial(opt)), geo = g => keep(g), mesh = (g, m, parent, cast = true) => { const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; parent.add(x); return x; };
    let weave = null, WT = 500;   // weave tile: height values, its side in texture pixels

    /** A cloth surface w by h units. `draw` stamps foil into it (white on black). */
    function binding(item, w, h, draw) {
      const W = Math.max(16, Math.round(w * PX)), H = Math.max(16, Math.round(h * PX)), [mc, m] = cv(W, H); m.fillStyle = '#000'; m.fillRect(0, 0, W, H); if (draw) { m.fillStyle = m.strokeStyle = '#fff'; draw(m, W, H); }
      const mask = m.getImageData(0, 0, W, H).data, [sc_, s] = cv(W, H); s.filter = 'blur(2px)'; s.drawImage(mc, 0, 0); const softm = s.getImageData(0, 0, W, H).data;
      const [ac_, a] = cv(W, H), [rc, r] = cv(W, H), [nc, n] = cv(W, H), [ec, e] = cv(W, H), E = e.createImageData(W, H), A = a.createImageData(W, H), R = r.createImageData(W, H), N = n.createImageData(W, H), hgt = new Float32Array(W * H);
      const rgb = c => { const v = parseInt(c.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255]; }, C = rgb(item.cloth), F = rgb(item.foil), dark = F[0] + F[1] + F[2] < 250;
      let seed = item.label.length * 97 + 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const mott = Array.from({ length: 64 }, rnd);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, wv = weave[((y * 1.0 | 0) % WT) * WT + (x % WT)] / 255, foil = mask[i * 4] / 255, gx = x / W * 3, gy = y / H * 12, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy, at = (p, q) => mott[(p + q * 5) & 63], cloud = (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
        hgt[i] = wv * 1.9 * (1 - foil * .78) - softm[i * 4] / 255 * 2.6;
        // worn where hands and shelf have been: the head, the foot and the two hinges
        const edge = Math.max(0, 1 - Math.min(y, H - 1 - y) / 16) * .7 + Math.max(0, 1 - Math.abs(Math.min(x, W - 1 - x) - W * .08) / 5) * .18, wear = clamp(edge * (.4 + wv));
        const shade = .85 + .25 * wv + .12 * (cloud - .5), lift = wear * 46;
        const gold = foil * (dark ? 1 : (wv > .16 || cloud > .3 ? 1 : .55));
        for (let k = 0; k < 3; k++) A.data[i * 4 + k] = (C[k] * shade + lift) * (1 - gold) + F[k] * (.93 + .12 * cloud) * gold; A.data[i * 4 + 3] = 255;
        for (let k = 0; k < 3; k++) E.data[i * 4 + k] = dark ? 0 : F[k] * gold; E.data[i * 4 + 3] = 255;
        R.data[i * 4] = 255; R.data[i * 4 + 1] = (.93 - .1 * wv) * 255 * (1 - gold) + (dark ? .42 : .34 + .12 * cloud) * 255 * gold; R.data[i * 4 + 2] = dark ? 0 : gold * 235; R.data[i * 4 + 3] = 255;
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, dx = hgt[y * W + Math.min(W - 1, x + 1)] - hgt[y * W + Math.max(0, x - 1)], dy = hgt[Math.min(H - 1, y + 1) * W + x] - hgt[Math.max(0, y - 1) * W + x], nx = -dx * .55, ny = dy * .55, l = Math.hypot(nx, ny, 1);
        N.data[i * 4] = (nx / l * .5 + .5) * 255; N.data[i * 4 + 1] = (ny / l * .5 + .5) * 255; N.data[i * 4 + 2] = (1 / l * .5 + .5) * 255; N.data[i * 4 + 3] = 255;
      }
      a.putImageData(A, 0, 0); r.putImageData(R, 0, 0); n.putImageData(N, 0, 0); e.putImageData(E, 0, 0);
      const rt = tex(rc); return std({ map: tex(ac_, true), normalMap: tex(nc), roughnessMap: rt, metalnessMap: rt, roughness: 1, metalness: 1, emissive: new THREE.Color('#ffffff'), emissiveMap: tex(ec, true), emissiveIntensity: .2, sheen: .25, sheenRoughness: .8, sheenColor: new THREE.Color(item.cloth).multiplyScalar(.9) });
    }

    /** Foil on a spine: bands at head and foot, the title running down, a small device and a number. */
    const stamp = (item, i) => (c, W, H) => {
      const rule = (y, t) => c.fillRect(W * .13, y, W * .74, t);
      for (const [y, t] of [[H * .050, 9], [H * .050 + 16, 3], [H * .800, 3], [H * .800 + 9, 9], [H * .950, 5]]) rule(y, t);
      const room = H * .60; let fs = W * .42; c.textAlign = 'center'; c.textBaseline = 'middle'; const face = s => `700 ${s}px "Spine Serif", Georgia, serif`; c.font = face(fs); const wide = c.measureText(item.label).width; if (wide > room) fs *= room / wide;
      c.save(); c.translate(W / 2, H * .43); c.rotate(Math.PI / 2); c.font = face(fs); c.fillText(item.label, 0, fs * .02); c.restore();
      const y = H * .875, q = W * .11; c.lineWidth = 3.5; c.beginPath();
      if (i % 3 === 0) { c.arc(W / 2, y, q, 0, 7); c.stroke(); c.beginPath(); c.arc(W / 2, y, q * .32, 0, 7); c.fill(); }
      else if (i % 3 === 1) { c.moveTo(W / 2, y - q * 1.15); c.lineTo(W / 2 + q, y); c.lineTo(W / 2, y + q * 1.15); c.lineTo(W / 2 - q, y); c.closePath(); c.stroke(); c.fillRect(W / 2 - 3, y - 3, 6, 6); }
      else { for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(W / 2 + (k - 1) * q * .95, y + (k === 1 ? -q * .5 : q * .25), q * .24, 0, 7); c.fill(); } }
    };

    /** The rounded back of a book: across u, z bulges out and dips into the two hinges. */
    const back = (t, u) => { const s = 2 * u - 1, groove = Math.exp(-(((Math.abs(s) - .84) / .05) ** 2)); return -.085 + .085 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(s), 2.6) * .82)) - .02 * groove; };
    function spine(t, h) {
      const N = 48, pos = [], uv = [], idx = [], rows = [0, .006, .022, h - .022, h - .006, h], inset = [.016, .006, 0, 0, .006, .016];
      rows.forEach((y, j) => { for (let i = 0; i <= N; i++) { const u = i / N, x = (u - .5) * t; pos.push(x, y, back(t, u) - inset[j]); uv.push(u, y / h); } });
      for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return geo(g);
    }
    /** The turned-in cloth at head and foot. */
    function cap(t, up) {
      const s = new THREE.Shape(), N = 24; s.moveTo(-t / 2, .11); for (let i = 0; i <= N; i++) { const u = i / N; s.lineTo((u - .5) * t, -(back(t, u) - .016)); } s.lineTo(t / 2, .11); s.closePath();
      const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); if (!up) { g.index.array.reverse(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setY(i, -nn.getY(i)); } const p = g.attributes.position, q = g.attributes.uv; for (let i = 0; i < p.count; i++) q.setXY(i, p.getX(i) / t + .5, p.getZ(i) * .25); return geo(g);
    }
    /** A board: a thin slab with soft edges, lying in the y-z plane. */
    function board(th, h, d, scale) {
      const s = new THREE.Shape(), r = .02; s.moveTo(r, 0); s.lineTo(d - r, 0); s.quadraticCurveTo(d, 0, d, r); s.lineTo(d, h - r); s.quadraticCurveTo(d, h, d - r, h); s.lineTo(r, h); s.quadraticCurveTo(0, h, 0, h - r); s.lineTo(0, r); s.quadraticCurveTo(0, 0, r, 0);
      const bv = .01, g = new THREE.ExtrudeGeometry(s, { depth: th - bv * 2, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 2 }); g.translate(0, 0, -(th - bv * 2) / 2); g.rotateY(Math.PI / 2);
      const p = g.attributes.position, q = g.attributes.uv; for (let i = 0; i < p.count; i++) q.setXY(i, -p.getZ(i) * scale, p.getY(i) * scale); return geo(g);
    }

    const shelfTop = 0, books = [];
    function buildBooks() {
      const [pc, p] = cv(256, 256); p.fillStyle = '#e9dfc8'; p.fillRect(0, 0, 256, 256); let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let x = 0; x < 256; x += 2) { p.fillStyle = `rgba(${90 + rnd() * 50},${66 + rnd() * 40},${34 + rnd() * 30},${.10 + rnd() * .28})`; p.fillRect(x + rnd(), 0, 1, 256); } for (let k = 0; k < 500; k++) { p.fillStyle = 'rgba(120,90,50,.12)'; p.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
      const pages = std({ map: tex(pc, true), roughness: .92 });
      const [hc, hg] = cv(64, 8); for (let x = 0; x < 64; x += 8) { hg.fillStyle = x % 16 ? '#e8dcc0' : '#8d3326'; hg.fillRect(x, 0, 8, 8); } const band = std({ map: tex(hc, true), roughness: .75 });
      const [sh, sg] = cv(64, 128); sg.filter = 'blur(9px)'; sg.fillStyle = '#000'; sg.fillRect(16, 18, 32, 92);
      const blot = keep(new THREE.MeshBasicMaterial({ map: tex(sh), transparent: true, opacity: .55, depthWrite: false }));
      items.forEach((item, i) => {
        const { t, h } = item, g = new THREE.Group(), cloth = binding(item, .9, h, null), face = binding(item, t + .03, h, stamp(item, i));
        mesh(spine(t, h), face, g); const top = mesh(cap(t, true), cloth, g); top.position.y = h - .016; const foot = mesh(cap(t, false), cloth, g); foot.position.y = .016;
        const bg = board(.042, h, DEPTH - .085, 1.0 / .9);                                  // both boards share one shape
        for (const side of [-1, 1]) { mesh(bg, cloth, g).position.set(side * (t / 2 - .021), 0, -.085); }
        const pg = geo(new THREE.BoxGeometry(t - .084, h - .09, DEPTH - .13)); { const q = pg.attributes.uv, pp = pg.attributes.position; for (let k = 0; k < q.count; k++) q.setXY(k, pp.getX(k) / t + .5 + pp.getY(k) * .02, pp.getZ(k) * .3); }
        const block = mesh(pg, pages, g); block.position.set(0, h / 2, -.10 - (DEPTH - .13) / 2);
        const hb = mesh(geo(new THREE.CylinderGeometry(.022, .022, t - .084, 12)), band, g); hb.rotation.z = Math.PI / 2; hb.position.set(0, h - .042, -.115);
        const under = mesh(geo(new THREE.PlaneGeometry(t * 1.7, DEPTH * 1.25)), blot, scene, false); under.rotation.x = -Math.PI / 2; under.receiveShadow = false; under.renderOrder = 1;
        scene.add(g); books.push({ g, under, t, h, tip: 0, v: 0, over: 0 });
      });
    }
    let width = 1, tall = 1;
    function shelf() {
      const gap = .016; width = books.reduce((a, b) => a + b.t + gap, -gap); tall = Math.max(...books.map(b => b.h));
      let x = -width / 2; for (const b of books) { b.x = x + b.t / 2; x += b.t + gap; b.under.position.set(b.x, .004, -DEPTH / 2 + .04); }
      // oak
      const oak = keep(new THREE.Texture(oakImg)); oak.colorSpace = THREE.SRGBColorSpace; oak.wrapS = oak.wrapT = THREE.RepeatWrapping; oak.anisotropy = 8; oak.needsUpdate = true;
      const wood = std({ map: oak, roughness: .48, clearcoat: .25, clearcoatRoughness: .4, color: '#e4cfae' }), L = 30;
      const slab = new THREE.BoxGeometry(L, .2, DEPTH + .36, 1, 1, 1); { const q = slab.attributes.uv, p = slab.attributes.position, nn = slab.attributes.normal; for (let k = 0; k < q.count; k++) q.setXY(k, p.getX(k) / 5, Math.abs(nn.getY(k)) > .5 ? p.getZ(k) / 1.4 : p.getY(k) / 1.4 + .3); }
      const s = mesh(geo(slab), wood, scene, true); s.position.set(0, shelfTop - .1, -DEPTH / 2 + .02);
      // limewashed wall
      const [wc, w] = cv(512, 512); const d = w.createImageData(512, 512); let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, G = 33, grid = Array.from({ length: G * G }, rnd);
      const n = (x, y, f) => { const gx = x * f, gy = y * f, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy, at = (p, q) => grid[((q % f) % G) * G + (p % f) % G]; return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy; };
      for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const v = 238 + (n(x / 512, y / 512, 6) - .5) * 26 + (n(x / 512, y / 512, 17) - .5) * 16 + (rnd() - .5) * 10, i = (y * 512 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
      w.putImageData(d, 0, 0); const wt = tex(wc, true); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(10, 10);
      const wall = mesh(geo(new THREE.PlaneGeometry(40, 40)), std({ map: wt, bumpMap: wt, bumpScale: 1.1, color: new THREE.Color(o.wall).multiplyScalar(1.04), roughness: .95, envMapIntensity: .5 }), scene, false); wall.position.z = -DEPTH - .17;
      // the window the sun comes through: never seen, only its shadow
      const hidden = keep(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), toSun = sun.position.clone().normalize(), across = new THREE.Vector3(0, 1, 0).cross(toSun).normalize(), upward = toSun.clone().cross(across), at = new THREE.Vector3(0, 1.3, -DEPTH - .17).addScaledVector(toSun, 8);
      for (const [x, y, w2, h2] of [[0, 3.3, 14, 2.2], [0, -2.9, 14, 1.4], [-4.6, 0, 2.6, 8], [4.2, 0, 1.8, 8], [.85, 0, .14, 8], [0, 1.55, 14, .12]]) { const bar2 = new THREE.Mesh(geo(new THREE.PlaneGeometry(w2, h2)), hidden); bar2.position.copy(at).addScaledVector(across, x).addScaledVector(upward, y); bar2.lookAt(bar2.position.clone().add(toSun)); bar2.material.side = THREE.DoubleSide; bar2.castShadow = true; scene.add(bar2); }
    }

    const pace = pacer(30, false); let vw = 1, vh = 1, raf = 0, last = 0, seen = true, manual = false, ready = false, live = true, over = -1;
    let px = 0, py = 0, cx = 0, cy = 0, dist = 20, aim = 1, el = .15;
    const v = new THREE.Vector3(), m4 = new THREE.Matrix4();
    function fit() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); camera.aspect = vw / vh;
      const tan = Math.tan(camera.fov * Math.PI / 360), narrow = vw / vh < .8, need = width + (narrow ? .35 : 1.7);
      const byWidth = need / (2 * tan * camera.aspect), byHeight = tall / (narrow ? .5 : .60) / (2 * tan); dist = Math.max(byWidth, byHeight); aim = tall * .47; el = .17;
      camera.updateProjectionMatrix(); size();
    }
    function size() { renderer.setPixelRatio(pace.ratio(vw, vh)); renderer.setSize(vw, vh, false); }
    function place() {
      const yaw = cx * .10 - .05, pitch = el + cy * .05; camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, aim + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); camera.lookAt(0, aim, -.3); camera.updateMatrixWorld();
      books.forEach(b => { const k = b.tip + b.over * .28; b.g.position.set(b.x, shelfTop + Math.max(0, k) * .004, k * .30); b.g.rotation.x = k * TIP; b.g.updateMatrixWorld(); b.under.position.z = -DEPTH / 2 + .04 + k * .3; });
    }
    /** Lay each button over its spine as the camera sees it. */
    function follow() {
      books.forEach((b, i) => {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; m4.copy(b.g.matrixWorld);
        for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { v.set(x * b.t / 2, y * b.h, -.02).applyMatrix4(m4).project(camera); const sx = (v.x + 1) / 2 * vw, sy = (1 - v.y) / 2 * vh; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        const s = tabs[i].style; s.left = `${x0.toFixed(1)}px`; s.top = `${y0.toFixed(1)}px`; s.width = `${(x1 - x0).toFixed(1)}px`; s.height = `${(y1 - y0).toFixed(1)}px`;
      });
    }
    function step(dt) {
      const quiet = calm.matches; let busy = false;
      books.forEach((b, i) => {
        const want = i === pick ? 1 : 0, hov = !quiet && i === over && i !== pick ? 1 : 0;
        if (quiet) { b.tip += (want - b.tip) * Math.min(1, dt * 14); b.v = 0; }
        else { b.v += ((want - b.tip) * 92 - b.v * 10.5) * dt; b.tip += b.v * dt; if (b.tip < 0) { b.tip = 0; b.v = -b.v * .22; } }   // a book going home knocks on the back of the shelf
        b.over += (hov - b.over) * Math.min(1, dt * 11);
        if (Math.abs(want - b.tip) > .002 || Math.abs(b.v) > .012 || Math.abs(hov - b.over) > .01) busy = true; else { b.tip = want; b.v = 0; b.over = hov; }
      });
      const m = quiet ? 0 : 1; cx += (px * m - cx) * Math.min(1, dt * 4); cy += (py * m - cy) * Math.min(1, dt * 4); if (Math.abs(px * m - cx) + Math.abs(py * m - cy) > .006) busy = true;
      return busy;
    }
    let moved = '';
    function render() { place(); const key = books.map(b => (b.tip * 400 | 0) + ':' + (b.over * 100 | 0)).join(); if (key !== moved) { renderer.shadowMap.needsUpdate = true; moved = key; } renderer.render(scene, camera); follow(); }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, live)) size(); let left = Math.min(raw, .08); while (left > 1e-4) { const d = Math.min(left, 1 / 120); live = step(d); left -= d; } render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual;
    // at rest nothing is drawn at all, after the one sharp picture
    function loop() { if (!raf && able() && (live || !pace.calm)) raf = requestAnimationFrame(frame); }
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const poke = () => { live = true; wake(); };

    on(element, 'pointermove', e => { if (e.pointerType === 'touch') return; const r = element.getBoundingClientRect(); px = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); py = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1); poke(); }, { passive: true });
    on(element, 'pointerleave', () => { px = py = 0; poke(); }); on(document, 'visibilitychange', wake); on(calm, 'change', poke);
    const ro = new ResizeObserver(() => { if (!ready) return; fit(); renderer.shadowMap.needsUpdate = true; if (!raf) render(); poke(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    element.prepend(canvas);

    const font = new FontFace('Spine Serif', `url("${url('besley.woff2')}")`, { weight: '400 900' }); document.fonts.add(font);
    const load = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url(f); });
    let oakImg = null;
    Promise.all([load('weave.webp'), load('oak.webp'), font.load().catch(() => {})]).then(([w, oak]) => {
      if (dead || !stage) return; oakImg = oak; const [, g] = cv(WT, WT); g.drawImage(w, 0, 0, WT, WT); const d = g.getImageData(0, 0, WT, WT).data; weave = new Uint8Array(WT * WT); for (let i = 0; i < weave.length; i++) weave[i] = d[i * 4];
      buildBooks(); shelf(); books[pick].tip = .35; ready = true; fit(); renderer.shadowMap.needsUpdate = true; render(); element.dataset.ready = ''; ro.observe(element); io.observe(element); poke();
    }).catch(e => { console.warn('book-spines: drawing it flat', e); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });

    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 120)); n--;) step(1 / 120); render(); }; api.resume = () => { manual = false; poke(); };
    return { poke, hover(i) { over = i; poke(); }, destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); document.fonts.delete(font); own.forEach(x => x.dispose()); sun.shadow.map?.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); } };
  }
}
