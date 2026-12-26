/**
 * A photographer's stage for one object.
 *
 * What does not move was rendered once, slowly and properly, and is kept as a photograph in scene light
 * (the "plate"). What moves is drawn live with the same camera and lit by a panorama taken from the same
 * room, so both sit in one picture. Three details make it hold together:
 *  1. The plate keeps highlights above white: stored as (c / (1 + c)) ^ (1 / 2.2), opened again in the shader.
 *  2. A small depth picture lets the plate shift with the camera, so the whole view has parallax.
 *     The camera slides sideways while the plane of focus stays put (a lens shift), which is exact for both.
 *  3. Everything is graded together at the end: bloom, vignette, film curve, grain.
 * It draws only when something changes, and gives up resolution before frames, but only until it comes to rest.
 */
import * as THREE from '../_shared/three.module.min.js';

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export const DECODE = /* glsl */`vec3 open(vec3 e){ e=min(pow(e,vec3(2.2)),vec3(.985)); return e/(1.-e); }`;
export const NOISE = /* glsl */`
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;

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

/**
 * o.view   { pos, look, fov (degrees, vertical), aspect, focus (distance that does not shift) }, z is up
 * o.plate  { src, wide, wideFov, feather (width of the seam between the two), depth, near, far, extra (more textures by name), uniforms, glsl (vec3 shade(vec3 c, vec2 uv)) }
 * o.frame  (aspect) => ({ zoom, x, y }): how much of the plate to show; zoom 1 is its full height
 * o.step   (dt) => 2 moving, 1 only breathing, 0 nothing left to do
 */
export function createStage(element, o) {
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .45s';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;
  element.prepend(canvas);
  const bin = [], keep = x => (bin.push(x), x), scene = new THREE.Scene(), loader = new THREE.TextureLoader(); let waiting = 1, up = false, dead = false;
  const load = (src, set) => { waiting++; const t = keep(loader.load(src, () => { waiting--; ready(); }, undefined, () => { waiting--; o.onLost?.(); })); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; set?.(t); return t; };

  /* the camera: fixed to the plate, sliding a little in its own plane */
  const v = o.view, cam = new THREE.PerspectiveCamera(v.fov, 1, .5, 60); cam.up.set(0, 0, 1); cam.position.fromArray(v.pos); cam.lookAt(...v.look); cam.updateMatrixWorld();
  const home = cam.position.clone(), right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), above = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), H0 = Math.tan(v.fov * Math.PI / 360);
  const shift = { x: 0, y: 0 }, frame = { zoom: 1, x: 0, y: 0 };

  const P = o.plate, U = { uTime: { value: 0 }, tPlate: { value: load(P.src) }, tWide: { value: load(P.wide || P.src) }, tDepth: { value: load(P.depth) }, uView: { value: new THREE.Vector4() }, uShift: { value: new THREE.Vector2() }, uInv: { value: new THREE.Vector3(P.near, P.far - P.near, 1 / v.focus) }, uWideK: { value: new THREE.Vector2(H0, P.wideFov ? H0 / Math.tan(P.wideFov * Math.PI / 360) : 0) }, ...P.uniforms };
  for (const [k, src] of Object.entries(P.extra || {})) U[k] = { value: load(src) };
  const plate = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), keep(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: VERT, fragmentShader: /* glsl */`
    uniform sampler2D tPlate,tWide,tDepth; uniform vec4 uView; uniform vec2 uShift,uWideK; uniform vec3 uInv; uniform float uTime; varying vec2 vUv; ${DECODE} ${NOISE}
    const float ASP=${v.aspect.toFixed(4)};
    vec2 uvOf(vec2 p){ return p/uWideK.x*vec2(.5/ASP,.5)+.5; }
    vec3 both(sampler2D t, vec2 u, vec2 p){ vec2 e=smoothstep(vec2(0.),vec2(${(P.feather || .045).toFixed(3)}),u)*smoothstep(vec2(0.),vec2(${(P.feather || .045).toFixed(3)}),1.-u); float k=e.x*e.y; vec3 c=open(texture2D(t,clamp(u,0.,1.)).rgb); if(uWideK.y>0.&&k<1.) c=mix(open(texture2D(tWide,p/uWideK.x*uWideK.y*.5+.5).rgb),c,k); return c; }
    ${P.glsl || 'vec3 shade(vec3 c, vec2 uv){ return c; }'}
    void main(){ vec2 p=uView.xy+(vUv*2.-1.)*uView.zw, q=p;                      // p is the slope of the ray through this pixel
      for(int i=0;i<4;i++) q=p+uShift*(uInv.x+uInv.y*texture2D(tDepth,clamp(uvOf(q),0.,1.)).r-uInv.z);
      vec2 u=uvOf(q); gl_FragColor=vec4(shade(both(tPlate,u,q),u),1.); }` }))); plate.frustumCulled = false; plate.renderOrder = -10; scene.add(plate);

  /* the room as the object sees it: a panorama, opened to linear light and blurred for rough materials.
     flags: GLSL that may darken c by direction d, the way a photographer sets black card beside chrome */
  const pano = (src, flags = '') => { const rt = keep(new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping })), out = { room: rt.texture, env: null };
    const t = load(src); later.push(() => { const q = new THREE.Mesh(plate.geometry, new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: t } }, vertexShader: VERT, fragmentShader: `uniform sampler2D t; varying vec2 vUv; ${DECODE} void main(){ gl_FragColor=vec4(open(texture2D(t,vUv).rgb),1.); }` })); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); renderer.setRenderTarget(rt); renderer.render(s, cam); q.material.dispose();
      const es = new THREE.Scene(), em = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D t; varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=textureLod(t,vec2(.5+atan(d.x,d.y)/6.2831853,.5+asin(clamp(d.z,-1.,1.))/3.14159265),0.).rgb; ' + flags + ' gl_FragColor=vec4(c,1.); }' }), eb = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), em); es.add(eb);
      const pg = new THREE.PMREMGenerator(renderer), env = keep(pg.fromScene(es, 0, .1, 40)); pg.dispose(); em.dispose(); eb.geometry.dispose(); out.env = env.texture; if (!scene.environment) scene.environment = env.texture; }); return out; }, later = [];

  /* after the shot */
  const G = { exposure: 1, bloom: .3, knee: [1.6, 4], vignette: .35, grain: .014, center: [.5, .55], ...o.grade }, RT = { type: THREE.HalfFloatType };
  const full = keep(new THREE.WebGLRenderTarget(4, 4, { ...RT, samples: 4 })), glow = keep(new THREE.WebGLRenderTarget(4, 4, { ...RT, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })), quad = new THREE.Mesh(plate.geometry), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
  const bright = keep(new THREE.ShaderMaterial({ depthTest: false, vertexShader: VERT, uniforms: { t: { value: full.texture } }, fragmentShader: `varying vec2 vUv; uniform sampler2D t; void main(){ vec3 c=min(texture2D(t,vUv).rgb,vec3(8.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(${G.knee[0].toFixed(2)},${G.knee[1].toFixed(2)},l),1.); }` }));
  const grade = keep(new THREE.ShaderMaterial({ depthTest: false, vertexShader: VERT, uniforms: { t: { value: full.texture }, b: { value: glow.texture }, uTime: U.uTime, uAsp: { value: 1 }, uK: { value: new THREE.Vector4(G.bloom, G.vignette, G.grain, 0) }, uC: { value: new THREE.Vector2(...G.center) }, toneMappingExposure: { value: G.exposure } }, fragmentShader: /* glsl */`
    uniform sampler2D t,b; uniform float uTime,uAsp; uniform vec4 uK; uniform vec2 uC; varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    void main(){ vec3 c=texture2D(t,vUv).rgb, g=textureLod(b,vUv,1.).rgb*.45+textureLod(b,vUv,2.6).rgb*.33+textureLod(b,vUv,4.2).rgb*.22; c+=g*uK.x;
      vec2 q=(vUv-uC)*vec2(min(1.5,max(uAsp,.75)),1.); c*=1.-uK.y*smoothstep(.25,1.05,length(q)); c=ACESFilmicToneMapping(c); c=sRGBTransferOETF(vec4(c,1.)).rgb;
      float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(c+(n-.5)*uK.z,1.); }` }));

  const pace = pacer(o.fps || 20, false); let vw = 1, vh = 1, raf = 0, last = 0, seen = true, manual = false, busy = 2;
  function aim() { const z = H0 * frame.zoom, a = vw / vh, x = frame.x * H0, y = frame.y * H0; U.uView.value.set(x, y, z * a, z); U.uShift.value.set(shift.x, shift.y);
    cam.position.copy(home).addScaledVector(right, shift.x).addScaledVector(above, shift.y); cam.updateMatrixWorld(); const n = v.focus * .4, sx = shift.x / v.focus, sy = shift.y / v.focus; cam.projectionMatrix.makePerspective((x - z * a - sx) * n, (x + z * a - sx) * n, (y + z - sy) * n, (y - z - sy) * n, n, v.focus * 3, cam.coordinateSystem, cam.reversedDepth); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
  function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); const W = Math.max(1, vw * dpr | 0), H = Math.max(1, vh * dpr | 0); full.setSize(W, H); glow.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2)); grade.uniforms.uAsp.value = vw / vh; Object.assign(frame, o.frame(vw / vh, vw, vh)); aim(); api.pixels = H; o.onResize?.(vw, vh); }
  const blit = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, cam); };
  function render() { aim(); renderer.setRenderTarget(full); renderer.clear(); renderer.render(scene, cam); blit(bright, glow); blit(grade, null); }
  function tick(dt) { U.uTime.value += dt; busy = o.step(dt); }
  function loop(now) { raf = requestAnimationFrame(loop); const raw = last ? (now - last) / 1000 : 1 / 60; if (busy !== 2 && !pace.due(now)) return; last = now;
    if (pace.tick(raw, busy === 2)) resize();
    // fixed small steps: springs behave the same on slow and fast screens
    let left = Math.min(raw, .06); while (left > 1e-4) { const d = Math.min(left, 1 / 120); tick(d); left -= d; } render(); if (busy === 0 && pace.calm) { cancelAnimationFrame(raf); raf = 0; } }
  function wake() { const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; busy = 2; raf = requestAnimationFrame(loop); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
  function ready() { if (dead || up || waiting > 0) return; up = true; later.forEach(f => f()); resize(); tick(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; o.onReady?.(); wake(); }
  const ro = new ResizeObserver(() => { if (up) { resize(); if (!raf) render(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', e => { if (dead) return; e.preventDefault(); canvas.style.opacity = 0; cancelAnimationFrame(raf); raf = 0; up = false; o.onLost?.(); }); canvas.addEventListener('webglcontextrestored', () => { ready(); o.onFound?.(); });
  const rc = new THREE.Raycaster(), pv = new THREE.Vector3();
  const api = { THREE, scene, cam, renderer, U, shift, keep, load, pano, wake, render, pixels: 1,
    begin() { waiting--; ready(); },
    ray(e) { const r = element.getBoundingClientRect(); rc.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, cam); rc.ray.origin.copy(cam.position); return rc.ray; },
    project(p) { pv.copy(p).project(cam); return { x: (pv.x * .5 + .5) * vw, y: (.5 - pv.y * .5) * vh }; },
    advance(s) { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 120)); n--;) tick(1 / 120); render(); }, resume() { manual = false; wake(); },
    destroy() { dead = true; cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', wake); bin.forEach(b => b.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); delete element.dataset.ready; } };
  return api;
}
