/**
 * Astrolabe: four engraved brass rings hung one inside another, and a star
 * that points at the seconds. Turn any ring; the others follow by friction.
 *
 *   const a = mount(element, { ring: 'hours' });
 *   element.addEventListener('turn',   e => e.detail); // { ring, angle, speed }
 *   element.addEventListener('settle', e => e.detail); // { angles }
 *   a.flick('heaven', 6); a.angles(); a.destroy();
 */
import * as THREE from '../_shared/three.module.min.js';

const TAU = Math.PI * 2;
// r: middle radius, w: radial width, h: height along the axis, inertia ~ r cubed.
const RINGS = [
  { id: 'meridian', label: 'Meridian ring', r: 1.42, w: .185, h: .062, inertia: 1, rest: .035, start: -.42, cut: 'degrees' },
  { id: 'heaven', label: 'Ring of signs', r: 1.205, w: .042, h: .25, inertia: .6, rest: -.055, start: .72, cut: 'signs' },
  { id: 'hours', label: 'Hour ring', r: .975, w: .155, h: .05, inertia: .33, rest: .075, start: .52, cut: 'hours' },
  { id: 'moon', label: 'Moon ring', r: .755, w: .13, h: .044, inertia: .17, rest: -.1, start: -.95, cut: 'moons' },
];
const DRAG = .34, COULOMB = .05, COUPLE = .85, CENTRE = 2.02; // friction numbers; height of the pivot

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
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const off = []; const on = (t, n, f, o) => { t.addEventListener(n, f, o); off.push(() => t.removeEventListener(n, f, o)); };
  const emit = (n, detail) => element.dispatchEvent(new CustomEvent(n, { detail, bubbles: true }));

  // ---- the real controls: one slider per ring, sitting over the canvas ----
  const ui = document.createElement('div');
  ui.setAttribute('role', 'group'); ui.setAttribute('aria-label', options.label || 'Astrolabe');
  ui.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  const sliders = RINGS.map(r => {
    const s = document.createElement('div'); s.tabIndex = 0;
    for (const [k, v] of Object.entries({ role: 'slider', 'aria-label': r.label, 'aria-valuemin': 0, 'aria-valuemax': 359, 'aria-valuenow': 0 })) s.setAttribute(k, v);
    s.style.cssText = 'position:absolute;left:50%;top:44%;width:2px;height:2px;outline:none;opacity:0';
    ui.append(s); return s;
  });
  if (getComputedStyle(element).position === 'static') element.style.position = 'relative';

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
  catch { return fallback(element, ui, sliders, off, emit); }
  const canvas = renderer.domElement;
  canvas.style.cssText = `display:block;width:100%;height:100%;touch-action:${options.touchAction || 'pan-y'};cursor:grab`;
  canvas.setAttribute('aria-hidden', 'true');
  element.append(canvas, ui);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 60);
  const lens = new Lens(renderer, { range: 5.5, blur: 6, bloom: .55, threshold: 1.9, vignette: .55, grain: .025 });

  // ---- light: one tall softbox left, a thin cold strip behind right, a lamp low right ----
  let env; const light = () => studio(renderer, [
    { at: [-7, 4.5, 4.5], size: [4.2, 6.5], color: [1, .95, .87], power: 7 },
    { at: [6.5, 3, -4.5], size: [.9, 8], color: [.72, .86, 1], power: 15 },
    { at: [5.5, -1.2, 5], size: [2.2, 1.6], color: [1, .55, .22], power: 5 },
    { at: [0, 8, -1], size: [6, 1.1], color: [1, .93, .82], power: 5 },
    { at: [2.5, 5, 9], size: [9, 6], color: [1, .9, .76], power: 1.05 },
    { at: [-9, .5, -1], size: [4, 5], color: [1, .8, .58], power: 1.5 },
    { at: [-3, 1, -8], size: [1.2, 5], color: [1, .7, .42], power: 3 },
  ], 0x090807);
  env = light(); scene.environment = env.texture; scene.environmentIntensity = 1;
  const key = new THREE.SpotLight(0xffe9cc, 330, 0, .34, .8, 2);
  key.position.set(-5.2, 8.2, 5.4); key.target.position.set(.1, 1.3, 0); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 5; key.shadow.camera.far = 18; key.shadow.radius = 5; key.shadow.bias = -.0004; key.shadow.normalBias = .012;
  const wall = new THREE.SpotLight(0x7fd6c4, 150, 0, .95, 1, 2); wall.position.set(1.5, 6.5, -.5); wall.target.position.set(.4, 1.6, -8);
  const glint = new THREE.PointLight(0xffd7a0, 0, 6, 2); glint.position.set(0, 2, 3); // follows the pointer
  scene.add(key, key.target, wall, wall.target, glint);

  // ---- materials ----
  const bin = [], keep = x => (bin.push(x), x);
  const turned = brass(renderer, 1024, 512, null, keep);
  const plain = keep(new THREE.MeshPhysicalMaterial({ ...turned, metalness: 1, roughness: 1, normalScale: new THREE.Vector2(.5, .5) }));
  const steel = keep(new THREE.MeshPhysicalMaterial({ color: 0x5c6f8c, metalness: 1, roughness: .2 })); // blued steel screws
  const cast = m => { m.castShadow = m.receiveShadow = true; return m; };
  const mesh = (g, m, p) => { const o = cast(new THREE.Mesh(keep(g), m)); if (p) p.add(o); return o; };

  // ---- the stage: a floor that curves up into a wall ----
  const stage = floorTexture(keep);
  const cyc = new THREE.Mesh(keep(sweep()), keep(new THREE.MeshStandardMaterial({ color: 0x2c5a53, roughness: .55, metalness: 0, envMapIntensity: .3, ...stage })));
  cyc.receiveShadow = true; scene.add(cyc);

  // ---- the stand ----
  const stand = new THREE.Group(); scene.add(stand);
  const prof = [[0, 0], [.93, 0], [.95, .015], [.95, .05], [.925, .07], [.88, .075], [.875, .1], [.86, .115], [.74, .135], [.6, .175], [.47, .235], [.40, .262], [.385, .275], [.385, .3], [.36, .312], [.2, .325], [.135, .345], [.105, .385], [.1, .42], [.125, .445], [.17, .462], [.185, .49], [.17, .518], [.12, .535], [.092, .56], [.09, .58], [.12, .59], [.125, .605], [.0, .625]];
  mesh(turn(prof), plain, stand);
  // blackened foot pad under the base, so brass never touches the table directly
  mesh(turn([[0, -.002], [.965, -.002], [.965, .014], [0, .014]]), keep(new THREE.MeshStandardMaterial({ color: 0x080706, roughness: .8 })), stand);
  const cradle = mesh(band(1.66, .07, .15, .018, Math.PI, TAU, 160), plain, stand); cradle.position.y = CENTRE;
  for (const s of [-1, 1]) { // bearings that hold the outer ring
    const b = mesh(turn([[0, -.12], [.045, -.12], [.05, -.112], [.05, .0], [.085, .008], [.095, .02], [.095, .075], [.085, .088], [.05, .092], [.045, .12], [.062, .15], [.07, .18], [.058, .212], [.03, .23], [0, .234]]), plain, stand);
    b.position.set(s * 1.655, CENTRE, 0); b.rotation.z = -s * Math.PI / 2;
  }

  // ---- the rings: each hangs from two pivots in the one outside it ----
  let parent = new THREE.Group(); parent.position.y = CENTRE; scene.add(parent);
  const heart = parent, ray = new THREE.Raycaster();
  const rings = RINGS.map((d, i) => {
    const group = new THREE.Group(); parent.add(group); parent = group;
    const axis = i % 2 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const g = keep(band(d.r, d.w, d.h, Math.min(d.w, d.h) * .2, 0, TAU, 288));
    const maps = brass(renderer, Math.round(Math.min(4096, 3200 * d.r) / 64) * 64, 352, engraver(d), keep, d);
    const glow = { value: 0 };
    const m = keep(new THREE.MeshPhysicalMaterial({ ...maps, metalness: 1, roughness: 1, normalScale: new THREE.Vector2(1, 1) }));
    m.onBeforeCompile = s => { // keyboard focus warms the metal in the cuts of that ring
      s.uniforms.uGlow = glow;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.42,.1)*uGlow*texelRoughness.r;');
    };
    group.add(cast(new THREE.Mesh(g, m)));
    // pivots reach outwards to the parent ring
    const reach = i ? (RINGS[i - 1].r - RINGS[i - 1].w / 2) - (d.r + d.w / 2) : 0;
    if (i) for (const s of [-1, 1]) {
      const pin = mesh(new THREE.CylinderGeometry(.02, .02, reach + .05, 20), steel, group), mid = d.r + d.w / 2 + reach / 2;
      const nut = mesh(turn([[0, -.026], [.04, -.026], [.05, -.018], [.05, .018], [.04, .026], [0, .026]]), plain, group);
      for (const [o, at] of [[pin, mid], [nut, d.r + d.w / 2 + .024]]) { o.position.copy(axis).multiplyScalar(s * at); if (axis.x) o.rotation.z = Math.PI / 2; }
    }
    // a fat unseen ring makes a comfortable target for fingers
    const pick = new THREE.Mesh(keep(new THREE.TorusGeometry(d.r, .13, 6, 48))); pick.userData.i = i; pick.layers.set(1); group.add(pick);
    return { ...d, group, axis, pick, glow, angle: d.start, speed: calm.matches ? 0 : d.rest, warm: 0 };
  });
  ray.layers.set(1);

  // ---- the star ----
  const star = new THREE.Group(); parent.add(star);
  const bar = mesh(new THREE.CylinderGeometry(.013, .013, 1.4, 16), plain, parent); bar.position.z = -.012;
  const starM = keep(new THREE.MeshPhysicalMaterial({ map: turned.map, color: 0xfff1d6, metalness: 1, roughness: .4 }));
  mesh(starShape(), starM, star);
  mesh(turn([[0, -.075], [.1, -.075], [.118, -.06], [.122, .035], [.112, .06], [.1, .066], [.094, .05], [0, .05]]), plain, star).rotation.x = Math.PI / 2;
  const gem = mesh(new THREE.SphereGeometry(.096, 40, 24, 0, TAU, 0, Math.PI / 2), keep(new THREE.MeshPhysicalMaterial({ color: 0x07185a, roughness: .28, clearcoat: 1, clearcoatRoughness: .02, map: lapis(keep), emissive: 0x05103a, emissiveIntensity: .35 })), star);
  gem.rotation.x = Math.PI / 2; gem.position.z = .05; gem.scale.y = .62;

  // ---- hand on brass ----
  const ptr = new THREE.Vector2(9, 9), v = new THREE.Vector3(), v2 = new THREE.Vector3(), ax = new THREE.Vector3();
  let grab = null, hover = -1, moved = [0, 0], brush = [0, 0], over = false, size = [1, 1], last = null;
  const at = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top, b]; };
  const pickRing = () => { ray.setFromCamera(ptr, camera); return ray.intersectObjects(rings.map(r => r.pick), false)[0]; };
  const track = e => {
    const [x, y, b] = at(e); const d = last ? [x - last[0], y - last[1]] : [0, 0]; last = [x, y];
    ptr.set(x / b.width * 2 - 1, 1 - y / b.height * 2); over = true; return d;
  };
  // a finger that starts on a ring turns it; anywhere else the page scrolls
  on(canvas, 'touchstart', e => { last = null; track(e.touches[0]); scene.updateMatrixWorld(); if (e.cancelable && pickRing()) e.preventDefault(); }, { passive: false });
  on(canvas, 'pointerdown', e => {
    if (e.button) return; last = null; track(e); scene.updateMatrixWorld();
    const h = pickRing(), i = h ? h.object.userData.i : 0;
    const p = h ? h.point.clone() : camera.position.clone().sub(heart.position).setLength(1.4).add(heart.position);
    grab = { i, local: rings[i].group.worldToLocal(p), want: 0 }; moved = [0, 0];
    try { canvas.setPointerCapture(e.pointerId); } catch {} canvas.style.cursor = 'grabbing'; wake();
  });
  on(canvas, 'pointermove', e => { const d = track(e), t = grab ? moved : brush; t[0] += d[0]; t[1] += d[1]; wake(); });
  const drop = () => { if (!grab) return; grab = null; canvas.style.cursor = 'grab'; };
  on(canvas, 'pointerup', drop); on(canvas, 'pointercancel', drop); on(canvas, 'lostpointercapture', drop);
  on(canvas, 'pointerleave', () => { over = false; last = null; });

  // How far, in pixels, does this point travel on screen per radian of the ring?
  function lever(ring, local) {
    ring.group.updateWorldMatrix(true, false);
    v.copy(local).applyMatrix4(ring.group.matrixWorld);
    ax.copy(ring.axis).transformDirection(ring.group.matrixWorld);
    v2.copy(v).sub(heart.position).cross(ax).multiplyScalar(-.01).add(v);
    v.project(camera); v2.project(camera);
    return [(v2.x - v.x) * 50 * size[0], -(v2.y - v.y) * 50 * size[1]];
  }
  const toAngle = (d, j) => { const n = j[0] * j[0] + j[1] * j[1], e = size[1] * .09; return (d[0] * j[0] + d[1] * j[1]) / (n + e * e); };

  let quiet = 0, moving = false, said = 0;
  function flick(id, speed) { const r = rings.find(r => r.id === id) || rings[id] || rings[0]; if (calm.matches) { r.angle += speed * .12; } else r.speed += speed; moving = true; quiet = 0; wake(); }

  function physics(dt) {
    if (grab) { const r = rings[grab.i]; grab.want += toAngle(moved, lever(r, grab.local)); moved[0] = moved[1] = 0; grab.want = THREE.MathUtils.clamp(grab.want, -1.6, 1.6); moving = true; quiet = 0; }
    else if (hover >= 0 && !calm.matches && (brush[0] || brush[1])) { // a passing finger brushes the metal and leaves a little of its speed
      const r = rings[hover]; const s = toAngle(brush, lever(r, r.brushAt)) / dt; r.speed += THREE.MathUtils.clamp(s - r.speed, -9, 9) * .055 * Math.min(1, Math.abs(s));
      if (Math.abs(s) > .4) { moving = true; quiet = 0; }
    }
    brush[0] = brush[1] = 0;
    const n = 4, h = dt / n;
    for (let k = 0; k < n; k++) {
      const s = rings.map(r => r.speed);
      rings.forEach((r, i) => {
        const rest = calm.matches ? 0 : r.rest; let torque = 0;
        for (const j of [i - 1, i + 1]) if (rings[j]) { const d = s[j] - rings[j].rest - (s[i] - rest); torque += COUPLE * Math.min(r.inertia, rings[j].inertia) * d; } // oil in the pivots
        const slip = s[i] - rest; torque -= (DRAG * slip + COULOMB * Math.tanh(slip * 6)) * r.inertia; // air, and dry metal
        if (grab && grab.i === i) torque += (grab.want * 420 - s[i] * 27) * r.inertia; // the hand is a stiff spring
        r.speed += torque / r.inertia * h;
        const step = r.speed * h; r.angle += step; if (grab && grab.i === i) grab.want -= step;
      });
      if (calm.matches && !grab) rings.forEach(r => { r.speed *= Math.exp(-h * 9); });
    }
  }
  // The star steps once a second and shivers as it lands, like a clock hand.
  let hand = 0, handV = 0;
  function tick(dt) {
    const goal = -Math.floor(Date.now() / 1000 % 60) / 60 * TAU; let e = goal - hand; e -= Math.round(e / TAU) * TAU;
    if (calm.matches) { hand += e; return; }
    for (let k = 0; k < 4; k++) { handV += (e * 900 - handV * 20 + rings[3].speed * 1.6) * dt / 4; hand += handV * dt / 4; e -= handV * dt / 4; }
  }

  const deg = r => ((Math.round(r.angle / TAU * 360) % 360) + 360) % 360;
  const describe = () => rings.forEach((r, i) => { sliders[i].setAttribute('aria-valuenow', deg(r)); sliders[i].setAttribute('aria-valuetext', `${deg(r)} degrees`); });
  sliders.forEach((s, i) => {
    on(s, 'keydown', e => {
      const p = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 4, PageDown: -4 }[e.key];
      if (e.key === 'Home') { rings[i].angle = Math.round(rings[i].angle / TAU) * TAU; rings[i].speed = 0; moving = true; quiet = 0; wake(); } else if (!p) return; else flick(i, p * (e.shiftKey ? 3.4 : 1.5));
      e.preventDefault();
    });
    on(s, 'focus', () => { rings[i].focus = s.matches(':focus-visible') ? 1 : 0; wake(); }); on(s, 'blur', () => { rings[i].focus = 0; wake(); });
  });

  // ---- frame ----
  let raf = 0, before = 0, visible = true, clock = 0;
  function pose(dt) {
    rings.forEach(r => { r.group.rotation.set(r.axis.x * r.angle, r.axis.y * r.angle, 0); r.warm += ((r.focus || 0) - r.warm) * Math.min(1, dt * 9); r.glow.value = r.warm * (1.5 + .25 * Math.sin(clock * 3)); });
    star.rotation.z = hand;
    if (over) { v.set(ptr.x, ptr.y, .5).unproject(camera).sub(camera.position).normalize(); v.multiplyScalar((2.1 - camera.position.z) / v.z).add(camera.position); glint.position.lerp(v, Math.min(1, dt * 10)); }
    glint.intensity += ((over ? 9 : 0) - glint.intensity) * Math.min(1, dt * 5);
  }
  const pace = pacer(); let gone = false; const lively = () => grab || moving || moved.some(x => x) || brush.some(x => x) || rings.some(r => Math.abs(r.speed - (calm.matches ? 0 : r.rest)) > .06);
  function frame(now) {
    raf = 0; const go = lively(now); if (!go && !pace.due(now)) { wake(); return; }
    const raw = Math.max(.001, (now - before) / 1000), dt = Math.min(1 / 30, raw); before = now; if (pace.tick(raw, go)) resize(); clock += dt;
    if (over && !grab) { const h = pickRing(); hover = h ? h.object.userData.i : -1; if (h) rings[hover].brushAt = rings[hover].group.worldToLocal(h.point); } else hover = -1;
    physics(dt); tick(dt); pose(dt);
    lens.render(scene, camera, calm.matches ? 0 : clock);
    if (moving) {
      const lead = rings[grab ? grab.i : rings.reduce((a, r, i) => Math.abs(r.speed - r.rest) > Math.abs(rings[a].speed - rings[a].rest) ? i : a, 0)];
      if (clock - said > .1) { said = clock; describe(); emit('turn', { ring: lead.id, angle: deg(lead), speed: +lead.speed.toFixed(3) }); }
      quiet = !grab && rings.every(r => Math.abs(r.speed - (calm.matches ? 0 : r.rest)) < .06) ? quiet + dt : 0;
      if (quiet > .25) { moving = false; describe(); emit('settle', { angles: angles() }); }
    }
    wake();
  }
  function wake() { if (!raf && visible && !gone && !document.hidden) raf = requestAnimationFrame(frame); }
  const angles = () => Object.fromEntries(rings.map(r => [r.id, deg(r)]));
  function resize() {
    const w = element.clientWidth || 1, h = element.clientHeight || 1; size = [w, h];
    renderer.setPixelRatio(pace.ratio(w, h)); renderer.setSize(w, h, false);
    const b = renderer.getDrawingBufferSize(new THREE.Vector2()); lens.resize(b.x, b.y);
    camera.aspect = w / h; // stand further back on narrow stages so the object always fits
    const dist = Math.max(12.6, 4.0 / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect) * 1.12);
    camera.position.set(0, 1.8 + dist * .235, dist * .972); camera.lookAt(0, 1.68, 0); camera.updateProjectionMatrix();
    lens.look.focus = camera.position.distanceTo(heart.position) - .9; wake();
  }
  const ro = new ResizeObserver(resize); ro.observe(element); resize();
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; before = performance.now(); wake(); }); io.observe(element);
  on(document, 'visibilitychange', () => { before = performance.now(); wake(); });
  on(canvas, 'webglcontextlost', e => { e.preventDefault(); gone = true; canvas.style.visibility = 'hidden'; element.style.background = `center/cover url("${new URL('./still.webp', import.meta.url)}")`; });
  on(canvas, 'webglcontextrestored', () => { gone = false; env = light(); scene.environment = env.texture; canvas.style.visibility = ''; element.style.background = ''; before = performance.now(); wake(); });
  describe(); before = performance.now(); wake();

  return {
    flick, angles,
    destroy() { cancelAnimationFrame(raf); visible = false; ro.disconnect(); io.disconnect(); off.forEach(f => f()); bin.forEach(b => b.dispose()); env.dispose(); lens.dispose(); renderer.dispose(); canvas.remove(); ui.remove(); },
  };
}

/* Without WebGL: the photograph, with the sliders still working as numbers. */
function fallback(element, ui, sliders, off, emit) {
  const img = new Image(); img.alt = ''; img.src = new URL('./still.webp', import.meta.url).href;
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block'; element.append(img, ui);
  const a = RINGS.map(r => Math.round(r.start / TAU * 360 + 360) % 360);
  const set = i => { sliders[i].setAttribute('aria-valuenow', a[i]); sliders[i].setAttribute('aria-valuetext', `${a[i]} degrees`); };
  const angles = () => Object.fromEntries(RINGS.map((r, i) => [r.id, a[i]]));
  const flick = (id, s) => { const i = Math.max(0, RINGS.findIndex((r, k) => r.id === id || k === id)); a[i] = ((a[i] + Math.round(s * 10)) % 360 + 360) % 360; set(i); emit('turn', { ring: RINGS[i].id, angle: a[i], speed: 0 }); emit('settle', { angles: angles() }); };
  sliders.forEach((s, i) => {
    set(i); s.style.cssText = 'position:absolute;inset:4%;border-radius:12px';
    const key = e => { const p = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (p) { flick(i, p); e.preventDefault(); } };
    s.addEventListener('keydown', key); off.push(() => s.removeEventListener('keydown', key));
  });
  return { flick, angles, destroy() { off.forEach(f => f()); img.remove(); ui.remove(); } };
}

/* ------------------------------------------------------------------ *
 * Shapes
 * ------------------------------------------------------------------ */
/* A ring of rounded-rectangle section lying in the XY plane. v runs around the
 * section by true length: outer wall, front face, inner wall, back face. */
function section(w, h, b) {
  const p = [], c = [[w / 2 - b, h / 2 - b], [-w / 2 + b, h / 2 - b], [-w / 2 + b, -h / 2 + b], [w / 2 - b, -h / 2 + b]];
  p.push([w / 2, -h / 2 + b, 1, 0]);
  c.forEach(([x, y], q) => { for (let k = 0; k <= 4; k++) { const a = (q + k / 4) * Math.PI / 2; p.push([x + Math.cos(a) * b, y + Math.sin(a) * b, Math.cos(a), Math.sin(a)]); } });
  let l = 0; return p.map((q, i) => { if (i) l += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return [...q, l]; });
}
function band(r, w, h, b, from, to, seg) {
  const s = section(w, h, b), L = s.at(-1)[4], pos = [], nor = [], uv = [], ix = [], n = s.length;
  for (let i = 0; i <= seg; i++) {
    const t = from + (to - from) * i / seg, c = Math.cos(t), d = Math.sin(t);
    for (const [x, y, nx, ny, l] of s) { pos.push((r + x) * c, (r + x) * d, y); nor.push(nx * c, nx * d, ny); uv.push(i / seg, l / L); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, e = a + n; ix.push(a, e, a + 1, e, e + 1, a + 1); }
  return geo(pos, nor, uv, ix);
}
function geo(pos, nor, uv, ix) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (ix) g.setIndex(ix); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g;
}
/* Lathe work: a turned profile with every corner slightly broken. */
function turn(pts) {
  const p = []; pts.forEach((q, i) => {
    const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return p.push(new THREE.Vector2(...q));
    for (const n of [a, b]) { const d = Math.hypot(n[0] - q[0], n[1] - q[1]) || 1, k = Math.min(.007, d * .3) / d; p.push(new THREE.Vector2(q[0] + (n[0] - q[0]) * k, q[1] + (n[1] - q[1]) * k)); }
  });
  const g = new THREE.LatheGeometry(p, 96), uv = g.attributes.uv; let l = 0; const len = p.map((q, i) => (l += i ? q.distanceTo(p[i - 1]) : 0));
  for (let i = 0; i < uv.count; i++) uv.setY(i, len[i % p.length] / 2.4); // texture by true length, so the grain never stretches
  return g;
}
function starShape() { // eight ground points; the long one is the hand
  const pos = [], uv = [], L = [.64, .2, .36, .2, .42, .2, .36, .2], N = 16, z = .085;
  const at = k => { k = (k + N) % N; const a = Math.PI / 2 - k / N * TAU, r = k % 2 ? .108 : L[k / 2]; return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
  for (let k = 0; k < N; k++) for (const s of [1, -1]) {
    const a = at(k), b = at(k + 1), t = [[0, 0, z * s], s > 0 ? b : a, s > 0 ? a : b];
    for (const q of t) { pos.push(...q); uv.push(q[0] * .3 + .5, q[1] * .3 + .5); }
  }
  return geo(pos, null, uv, null);
}
function sweep() {
  const p = [], pos = [], uv = [], ix = []; for (let z = 9; z > -4; z -= .5) p.push([z, 0]);
  for (let a = 0; a <= 24; a++) { const t = a / 24 * Math.PI / 2; p.push([-4 - Math.sin(t) * 4, 4 - Math.cos(t) * 4]); } p.push([-8, 14]);
  let l = 0; p.forEach(([z, y], i) => { if (i) l += Math.hypot(z - p[i - 1][0], y - p[i - 1][1]); for (const x of [-16, 16]) { pos.push(x, y, z); uv.push(x / 5, l / 5); } });
  for (let i = 0; i < p.length - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return geo(pos, null, uv, ix);
}

/* ------------------------------------------------------------------ *
 * Metal. A height map is engraved on a canvas; colour, roughness and
 * normals all come from it, so tarnish really sits in the cuts and the
 * high edges really are polished by hands.
 * ------------------------------------------------------------------ */
const NOISE = (() => { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, n = new Float32Array(65536).map(r);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = (p, q) => n[((q & 255) << 8) | (p & 255)]; return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; }; })();
const fbm = (x, y) => NOISE(x, y) * .5 + NOISE(x * 2.1 + 9, y * 2.1) * .27 + NOISE(x * 4.3, y * 4.3 + 5) * .15 + NOISE(x * 9, y * 9) * .08;

function brass(renderer, W, H, draw, keep, ring) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); if (draw) draw(g, W, H);
  const src = g.getImageData(0, 0, W, H).data, cut = new Float32Array(W * H), hgt = new Float32Array(W * H);
  for (let i = 0; i < cut.length; i++) cut[i] = 1 - src[i * 4] / 255;
  // where the corners are, so they can be worn bright
  const wear = new Float32Array(H); if (ring) { const s = section(ring.w, ring.h, Math.min(ring.w, ring.h) * .2), L = s.at(-1)[4]; s.forEach((q, i) => { const m = i % 5; if (m === 3) { const y = q[4] / L * H; for (let k = 0; k < H; k++) wear[k] = Math.max(wear[k], Math.exp(-(((k - y) / (H * .014)) ** 2))); } }); }
  const col = new Uint8Array(W * H * 4), orm = new Uint8Array(W * H * 4), nor = new Uint8Array(W * H * 4);
  // noise cells are square on the metal, and a whole number of them goes round the ring
  const nx = ring ? Math.round(TAU * ring.r * 26) : 90, per = nx / W, ny = ring ? (2 * (ring.w + ring.h) * 26) / H : 45 / H, WRAP = nx;
  for (let y = 0; y < H; y++) { const lines = NOISE(y * .9, 3) * .6 + NOISE(y * .31, 77) * .4; for (let x = 0; x < W; x++) {
    const i = y * W + x, q = i * 4, groove = cut[i];
    const join = Math.min(1, x / W * 12); // blend the seam away
    const mix = f => join === 1 ? f(x * per) : f(x * per) * join + f(x * per + WRAP) * (1 - join);
    const blot = mix(q => fbm(q * .16, y * ny * .16 + 40)) * .6 + mix(q => fbm(q, y * ny)) * .4, fine = NOISE(x * .9, y * .9), brush = mix(q => NOISE(q * .35, y * 1.7));
    const pit = Math.max(0, mix(q => NOISE(q * 2.7, y * ny * 2.7)) - .8) * 3;
    const tarnish = Math.min(1, Math.max(0, (blot - .4) * 2.4) + pit * .7) * (1 - wear[y]), dark = Math.min(1, groove * 1.5);
    hgt[i] = -groove * 2.2 + brush * .16 + lines * .16 + fine * .02 - tarnish * .05;
    // sRGB: polished brass -> brown tarnish -> near-black dirt in the cuts
    const P = [232, 184, 108], T = [150, 98, 50], D = [26, 15, 9];
    for (let k = 0; k < 3; k++) { let a = P[k] + (T[k] - P[k]) * tarnish * .55; a += (D[k] - a) * dark; col[q + k] = a; }
    col[q + 3] = 255; orm[q] = 255 * groove; orm[q + 1] = 255 * Math.min(1, Math.max(.1, .2 + blot * .16 + tarnish * .2 + (brush - .5) * .1 + dark * .32 - wear[y] * .08)); orm[q + 2] = 255 * (1 - dark * .55); orm[q + 3] = 255;
  } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, dx = hgt[y * W + (x + 1) % W] - hgt[y * W + (x + W - 1) % W], dy = hgt[((y + 1) % H) * W + x] - hgt[((y + H - 1) % H) * W + x], n = 1 / Math.hypot(dx * .8, dy * .8, 1);
    nor[i * 4] = (-dx * .8 * n * .5 + .5) * 255; nor[i * 4 + 1] = (-dy * .8 * n * .5 + .5) * 255; nor[i * 4 + 2] = (n * .5 + .5) * 255; nor[i * 4 + 3] = 255;
  }
  const tex = (d, s) => { const t = keep(new THREE.DataTexture(d, W, H)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (s) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const o = tex(orm); return { map: tex(col, 1), roughnessMap: o, metalnessMap: o, normalMap: tex(nor) };
}

/* What is cut into each ring. The signs are our own. */
const SIGNS = ['M-8 8L0-9L8 8M-5 2H5', 'M-8-6Q0 10 8-6M0-9V9', 'M-7-8V8M7-8V8M-7 0Q0-7 7 0', 'M0-9A9 9 0 1 0 9 0M0 0L8-8M3-8H8V-3', 'M-9 0Q-4-9 0 0T9 0M-9 6Q-4-3 0 6T9 6', 'M0-9L9 0L0 9L-9 0ZM0-4V4', 'M-8 8Q-8-8 0-8T8 8M-4 8Q-4-2 0-2T4 8', 'M0 9V-9M-7-3L0-9L7-3M-7 4L0-2L7 4', 'M-8-8L8 8M8-8L-8 8M0-9V-3', 'M-6 0A6 6 0 1 0 6 0A6 6 0 1 0-6 0M0-6V-10M0 6V10M-6 0H-10M6 0H10', 'M-8-8H8L-8 8H8M-3 0H3', 'M-5-9V5A5 5 0 0 0 5 5V-9M-9-4H-1M1-4H9'];
function engraver(d) {
  const b = Math.min(d.w, d.h) * .2, L = 2 * (d.w + d.h) - 8 * b + TAU * b, arc = Math.PI / 2 * b;
  const flat = [d.h - 2 * b, d.w - 2 * b, d.h - 2 * b, d.w - 2 * b]; let v = 0;
  const faces = flat.map((f, i) => { const o = { i, a: v / L, b: (v + f) / L, size: f }; v += f + arc; return o; });
  const wide = d.cut === 'signs' ? [faces[0], faces[2]] : [faces[1], faces[3]];
  return (g, W, H) => wide.forEach(f => {
    const top = f.a * H, tall = (f.b - f.a) * H, mirror = f.i === 1 || f.i === 2; // mirror so that marks read correctly from their own side
    const aspect = (W / (TAU * d.r)) / (H / L); // texels are not square on the metal; undo it
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    // draw in units where 1 = the height of the face, y down, outward side up
    const put = (u, fn) => { for (const o of [-1, 0, 1]) { const x = (((u % 1) + 1) % 1 + o) * W; if (x < -W * .06 || x > W * 1.06) continue; g.save(); g.translate(x, top + tall / 2); g.scale((mirror ? -1 : 1) * tall * aspect, (mirror ? 1 : -1) * tall); fn(); g.restore(); } };
    const groove = (path, w) => { for (const [k, s] of [[1, '#777'], [.55, '#222'], [.25, '#000']]) { g.strokeStyle = s; g.lineWidth = w * k; g.stroke(path); } };
    const line = (y, w = .028) => { const Y = top + tall / 2 + (mirror ? 1 : -1) * y * tall; for (const [k, s] of [[1, '#777'], [.5, '#000']]) { g.fillStyle = s; g.fillRect(0, Y - w * k * tall / 2, W, w * k * tall); } };
    const tick = (u, y0, y1, w) => put(u, () => { const p = new Path2D(); p.moveTo(0, y0); p.lineTo(0, y1); groove(p, w); });
    const text = (u, s, y, px) => put(u, () => { g.translate(0, y); g.scale(px / 100, px / 100); g.font = '600 100px "Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(s, 0, 4); g.strokeStyle = '#777'; g.lineWidth = 3; g.strokeText(s, 0, 4); });
    const sign = (u, s, y, k, w = 2.1) => put(u, () => { g.translate(0, y); g.scale(k / 20, k / 20); groove(new Path2D(s), w); });
    if (d.cut === 'degrees') {
      line(-.44); line(-.16, .02); line(.45);
      for (let i = 0; i < 360; i++) tick(i / 360, -.43, i % 10 ? i % 5 ? -.29 : -.23 : -.16, i % 5 ? .017 : .026);
      for (let i = 0; i < 36; i++) text(i / 36, String(i * 10), .155, .44);
    } else if (d.cut === 'signs') {
      line(-.43); line(-.33, .016); line(.33, .016); line(.43);
      for (let i = 0; i < 180; i++) tick(i / 180, .335, .42, .014);
      for (let i = 0; i < 12; i++) { tick(i / 12, -.33, .33, .03); sign((i + .5) / 12, SIGNS[i], 0, .44); for (const o of [-.3, .3]) sign((i + .5 + o) / 12, 'M0-9L2-2L9 0L2 2L0 9L-2 2L-9 0L-2-2Z', 0, .13, 3); }
    } else if (d.cut === 'hours') {
      line(-.45); line(-.2, .02); line(.45);
      for (let i = 0; i < 96; i++) tick(i / 96, -.44, i % 4 ? -.3 : -.2, i % 4 ? .018 : .03);
      ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { for (const h of [0, .5]) text((mirror ? -1 : 1) * i / 24 + h, s, .15, .43); });
      for (let i = 0; i < 24; i++) sign((i + .5) / 24, 'M0-7L7 0L0 7L-7 0Z', .13, .13, 3);
    } else {
      line(-.45); line(.45); line(.3, .016); for (let i = 0; i < 60; i++) tick(i / 60, .3, .44, i % 5 ? .02 : .045);
      for (let i = 0; i < 12; i++) put(i / 12, () => { // the moon, waxing and waning
        const r = .25, f = Math.cos(i / 12 * TAU), s = i <= 6 ? 1 : -1, p = new Path2D(); g.translate(0, -.08); p.arc(0, 0, r, 0, TAU); groove(p, .035);
        const q = new Path2D(); q.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, s > 0); q.ellipse(0, 0, Math.abs(f) * r, r, 0, Math.PI / 2, -Math.PI / 2, s > 0 ? f > 0 : f < 0); g.fillStyle = '#111'; g.fill(q);
      });
      for (let i = 0; i < 12; i++) sign((i + .5) / 12, 'M0-9L2-2L9 0L2 2L0 9L-2 2L-9 0L-2-2Z', -.08, .2, 2.6);
    }
    g.restore();
  });
}
function lapis(keep) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) { const x = i % 256, y = i >> 8, n = fbm(x / 26, y / 26), f = NOISE(x / 2.2, y / 2.2) > .955 ? 1 : 0, w = Math.max(0, n - .6) * 2.4; im.data.set([40 + n * 60 + w * 150 + f * 210, 70 + n * 80 + w * 150 + f * 150, 190 + n * 65 + w * 40 - f * 60, 255], i * 4); }
  g.putImageData(im, 0, 0); const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function floorTexture(keep) { // honed stone: cloudy, faintly scratched
  const N = 512, c = new Uint8Array(N * N * 4), r = new Uint8Array(N * N * 4), k = 256 / N;
  for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0, n = NOISE(x * k / 8, y * k / 8) * .0 + fbm(x * k * 1, y * k * 1), f = NOISE(x * k * 8, y * k * 8), v = 175 + n * 50 + f * 8; c.set([v, v, v, 255], i * 4); const q = 255 * Math.min(1, .72 + n * .4 - (f > .97 ? .3 : 0)); r.set([q, q, q, 255], i * 4); }
  const t = (d, s) => { const m = keep(new THREE.DataTexture(d, N, N)); m.wrapS = m.wrapT = THREE.RepeatWrapping; m.magFilter = THREE.LinearFilter; m.minFilter = THREE.LinearMipmapLinearFilter; m.generateMipmaps = true; m.anisotropy = 4; if (s) m.colorSpace = THREE.SRGBColorSpace; m.needsUpdate = true; return m; };
  return { map: t(c, 1), roughnessMap: t(r) };
}

/* ------------------------------------------------------------------ *
 * The camera's lens. The scene is drawn once in linear light with real
 * depth; this pass adds depth of field, bloom from truly bright pixels,
 * vignette, film tone and grain.
 * ------------------------------------------------------------------ */
class Lens {
  constructor(renderer, look = {}) {
    this.r = renderer;
    this.look = { focus: 8, range: 3, blur: 5, bloom: .5, threshold: 1.6, vignette: .5, grain: .035, ...look };
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.chain = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, half));
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const mk = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    this.down = mk(`varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float th;
      vec3 s(vec2 o){vec3 c=min(texture2D(t,u+o*px).rgb,vec3(24.));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.6,th*1.6,l);}return c;}
      void main(){gl_FragColor=vec4((s(vec2(0))*4.+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))/8.,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.up = mk(`varying vec2 u;uniform sampler2D t;uniform vec2 px;vec3 s(float x,float y){return texture2D(t,u+vec2(x,y)*px).rgb;}
      void main(){gl_FragColor=vec4((s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.)+2.*(s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.)))/12.,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.out = mk(`varying vec2 u;uniform sampler2D t,d,b;uniform vec2 px;uniform float focus,range,blur,bloom,vig,grain,time,near,far;
      float depth(vec2 p){float z=texture2D(d,p).r*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
      float coc(vec2 p){return clamp((abs(depth(p)-focus)-range*.35)/range,0.,1.);}
      float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){
        vec3 c=texture2D(t,u).rgb;float r0=coc(u);
        float z0=depth(u),a=hash(gl_FragCoord.xy)*6.2831,w=1.;vec3 sum=min(c,vec3(12.));
        if(blur>0.)for(int i=1;i<22;i++){float r=sqrt(float(i)/22.);a+=2.39996;vec2 q=u+vec2(cos(a),sin(a))*r*blur*px;
          float k=coc(q);if(depth(q)>z0-.15)k=min(k,r0);float m=smoothstep(r-.28,r+.05,k);sum+=min(texture2D(t,q).rgb,vec3(12.))*m;w+=m;}
        c=mix(c,sum/w,step(1.001,w));
        c+=texture2D(b,u).rgb*bloom;
        vec2 v=(u-.5)*vec2(1.,.92);c*=1.-vig*smoothstep(.12,.72,length(v));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float l=dot(gl_FragColor.rgb,vec3(.333));
        gl_FragColor.rgb+=(hash(gl_FragCoord.xy+time*61.)-.5)*grain*(1.-.6*l);
      }`, { t: { value: this.rt.texture }, d: { value: this.rt.depthTexture }, b: { value: this.chain[0].texture }, px: { value: new THREE.Vector2() },
      focus: { value: 0 }, range: { value: 0 }, blur: { value: 0 }, bloom: { value: 0 }, vig: { value: 0 }, grain: { value: 0 }, time: { value: 0 }, near: { value: 0 }, far: { value: 0 } }, { toneMapped: true });
  }
  resize(w, h) {
    this.rt.setSize(w, h); this.w = w; this.h = h;
    this.chain.forEach((c, i) => c.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, time) {
    const { r, look, down, up, out, chain } = this, auto = r.autoClear;
    r.setRenderTarget(this.rt); r.render(scene, camera);
    let src = this.rt;
    chain.forEach((c, i) => {
      down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.th.value = i ? 0 : look.threshold;
      this.pass(down, c); src = c;
    });
    r.autoClear = false;
    for (let i = chain.length - 1; i > 0; i--) {
      up.uniforms.t.value = chain[i].texture; up.uniforms.px.value.set(1 / chain[i].width, 1 / chain[i].height);
      this.pass(up, chain[i - 1]);
    }
    r.autoClear = auto;
    const o = out.uniforms;
    o.px.value.set(1 / this.w, 1 / this.h); o.focus.value = look.focus; o.range.value = look.range; o.blur.value = look.blur * this.h / 640;
    o.bloom.value = look.bloom * .2; o.vig.value = look.vignette; o.grain.value = look.grain; o.time.value = time % 10; o.near.value = camera.near; o.far.value = camera.far;
    this.pass(out, null);
  }
  dispose() { this.rt.depthTexture.dispose(); this.rt.dispose(); this.chain.forEach(c => c.dispose()); this.down.dispose(); this.up.dispose(); this.out.dispose(); this.quad.geometry.dispose(); }
}

/* A dark studio, lit only by the panels you list. Reflections make the material.
 * `also` may photograph the same studio in another way before it is taken down. */
function studio(renderer, panels, ambient = 0x050607, also) {
  const s = new THREE.Scene(); s.background = new THREE.Color(ambient);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), im = g.createImageData(128, 128);
  for (let i = 0; i < 16384; i++) { // a softbox is brighter in the middle and has a soft lip
    const x = Math.abs((i % 128) / 63.5 - 1), y = Math.abs((i >> 7) / 63.5 - 1);
    const lip = Math.min(1, (1 - Math.max(x, y)) * 9), v = 255 * lip * (1 - .42 * Math.min(1, Math.hypot(x, y)));
    im.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(im, 0, 0);
  const soft = new THREE.CanvasTexture(c); const bin = [soft];
  for (const p of panels) {
    const m = new THREE.MeshBasicMaterial({ map: soft, color: new THREE.Color(...p.color).multiplyScalar(p.power), side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), m);
    q.position.set(...p.at); q.lookAt(...(p.to || [0, 0, 0])); if (p.roll) q.rotateZ(p.roll);
    s.add(q); bin.push(m, q.geometry);
  }
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, .012, .1, 100, { size: 512 });
  if (also) also(s);
  pm.dispose(); bin.forEach(b => b.dispose());
  return rt;
}
