/**
 * Potion: a progress indicator you can swirl.
 *
 * The trick: the liquid is traced, not modelled. A shader on the inner wall of the
 * flask follows each view ray through air, bends it at the liquid, reflects it off
 * the underside of the surface when the angle is steep enough, gathers glow on the
 * way and leaves through the far wall into the light setup. The surface itself is
 * two damped springs plus ripples, so it lags, overshoots and settles like water.
 */
// stage: any CSS colour; the dark set gives way to a plain sweep of it, with the live shadow. edge: 'fade' melts it into the page.
import * as THREE from '../_shared/three.module.min.js';
import { colour, unfilmAces, hex, ink, fade } from './stage-option.js';

/* ---------- studio: renderer, light, two-pass glass pipeline, lifecycle ---------- */

const FULLSCREEN_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

// Final grade: bloom from truly bright pixels, ACES (Hill fit), vignette, grain.
const GRADE_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tScene, tBloom;
uniform float uTime, uBloom, uExposure, uVignette;
vec3 aces(vec3 v){
  v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * v;
  vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.4329510)+.238081;
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);
}
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 soft(float l){ vec2 d = exp2(l)/vec2(textureSize(tBloom,0))*.75;
  return .25*(textureLod(tBloom,vUv+d,l).rgb+textureLod(tBloom,vUv-d,l).rgb
            +textureLod(tBloom,vUv+vec2(d.x,-d.y),l).rgb+textureLod(tBloom,vUv+vec2(-d.x,d.y),l).rgb); }
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  c += uBloom*(soft(0.)*.3+soft(1.)*.26+soft(2.)*.2+soft(3.)*.14+soft(4.)*.1);
  vec2 q = vUv-.5; c *= 1.-uVignette*smoothstep(.12,.62,dot(q,q)*1.6);
  c = aces(c*uExposure);
  c = mix(c*12.92, 1.055*pow(c,vec3(1./2.4))-.055, step(.0031308,c));
  c += (hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.022;
  gl_FragColor = vec4(c,1.);
}`;

const BRIGHT_FRAG = /* glsl */`
varying vec2 vUv; uniform sampler2D tScene; uniform float uThreshold;
void main(){
  vec2 d = 1.5/vec2(textureSize(tScene,0)); vec3 s = vec3(0.);
  for(int i=0;i<4;i++){ vec2 o = vec2(i&1,i>>1)*2.-1.; vec3 c = min(texture2D(tScene,vUv+o*d).rgb, vec3(12.));
    float l = max(c.r,max(c.g,c.b)); s += c*smoothstep(uThreshold,uThreshold*2.2,l); }
  gl_FragColor = vec4(s*.25,1.);
}`;

/**
 * Two scenes share one camera. `scene` holds everything solid; it is drawn to a
 * texture first. `glass` is then drawn on top and may read that texture (tBehind)
 * with a bent lookup: that is what makes thin glass refract what is behind it.
 */
function createStudio(host, { envGLSL, camera, lost, exposure = 1, bloom = .5, threshold = 1.4, vignette = .5 }) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
  host.prepend(canvas);

  const scene = new THREE.Scene(), glass = new THREE.Scene();

  // The light setup is one GLSL function. It feeds both the blurred environment for
  // solid materials (PMREM) and the razor-sharp reflections computed in the glass.
  const envScene = new THREE.Scene();
  const envMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; ${envGLSL} void main(){ gl_FragColor = vec4(envLight(normalize(vD)),1.); }`,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), envMat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = pmrem.fromScene(envScene, 0, .1, 100);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const rtOpts = { type: THREE.HalfFloatType, samples: 4 };
  const behind = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const full = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, depthBuffer: false });
  const bright = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });

  const shared = { tBehind: { value: behind.texture }, tDepth: { value: behind.depthTexture }, uRes: { value: new THREE.Vector2(4, 4) }, uTime: { value: 0 } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const quadCam = new THREE.Camera();
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FULLSCREEN_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  const copyMat = pass('varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t,vUv); }', { t: { value: behind.texture } });
  const brightMat = pass(BRIGHT_FRAG, { tScene: { value: full.texture }, uThreshold: { value: threshold } });
  const gradeMat = pass(GRADE_FRAG, {
    tScene: { value: full.texture }, tBloom: { value: bright.texture }, uTime: shared.uTime,
    uBloom: { value: bloom }, uExposure: { value: exposure }, uVignette: { value: vignette },
  });
  const blit = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quad, quadCam); };

  let onResize = () => {}, busy = () => true; const pace = pacer();
  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    const dpr = pace.ratio(w, h);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    const W = Math.max(1, Math.floor(w * dpr)), H = Math.max(1, Math.floor(h * dpr));
    behind.setSize(W, H); full.setSize(W, H); bright.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2));
    shared.uRes.value.set(W, H);
    camera.aspect = w / h; onResize(w, h); camera.updateProjectionMatrix();
  }

  function render() {
    renderer.setRenderTarget(behind); renderer.clear(); renderer.render(scene, camera);
    blit(copyMat, full);
    renderer.render(glass, camera);
    blit(brightMat, bright);
    blit(gradeMat, null);
  }

  // Loop: runs only while on screen and visible, and trades resolution for frame rate until things rest.
  let raf = 0, last = 0, seen = true, dead = false, step = () => {};
  function frame(now) {
    raf = requestAnimationFrame(frame); const moving = busy(now); if (!moving && !pace.due(now)) return;
    const raw = last ? (now - last) / 1000 : 1 / 60; last = now;
    const dt = Math.min(raw, 1 / 20);
    if (pace.tick(raw, moving)) resize();
    shared.uTime.value += dt; step(dt, raw); render();
  }
  function wake() { const on = seen && !document.hidden && !dead && !gone;
    if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
  const ro = new ResizeObserver(() => { resize(); if (!raf) render(); });
  const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); });
  const onVis = () => wake();
  let gone = false; // while the graphics card is away, the still stands in; what was drawn once is drawn again when it returns
  const onLost = e => { e.preventDefault(); if (!canvas.isConnected) return; gone = true; wake(); canvas.style.visibility = 'hidden'; lost?.(true); };
  const onBack = () => { gone = false; const p = new THREE.PMREMGenerator(renderer); envRT = p.fromScene(envScene, 0, .1, 100); scene.environment = envRT.texture; p.dispose(); canvas.style.visibility = ''; lost?.(false); wake(); };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);

  return {
    renderer, scene, glass, camera, canvas, shared, grade: gradeMat.uniforms,
    start(fn, fit, active) { step = fn; onResize = fit || onResize; busy = active || busy; resize(); ro.observe(host); io.observe(host); document.addEventListener('visibilitychange', onVis); wake(); },
    /** Freeze the clock and step it by hand: for tests and frame-exact recording. */
    advance(seconds) { dead = true; wake(); const n = Math.max(1, Math.round(seconds * 60)); for (let i = 0; i < n; i++) { shared.uTime.value += 1 / 60; step(seconds / n, seconds / n); } render(); },
    resume() { dead = false; wake(); },
    destroy() {
      dead = true; cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis);
      for (const s of [scene, glass, envScene]) s.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); });
      quad.geometry.dispose(); [copyMat, brightMat, gradeMat].forEach(m => m.dispose());
      behind.depthTexture.dispose(); [behind, full, bright, envRT].forEach(t => t.dispose());
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}

const NOISE_GLSL = /* glsl */`
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+7.1; a*=.5; } return s; }
`;

/** Solid (carved, not wrapped) material: GLSL works on object position `p` and edits albedo, rough, metal, bump. */
function solid(params, body, offset = [0, 0, 0]) {
  const m = new THREE.MeshPhysicalMaterial(params);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSolid;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSolid = position + vec3(${offset.map(n => n.toFixed(3)).join(',')});`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSolid;\n${NOISE_GLSL}
        float gAlpha = 1.;
        void solidAt(vec3 p, inout vec3 albedo, inout float rough, inout float metal, out float bump){ bump = 0.; ${body} }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sRough = roughness, sMetal = metalness, sBump; vec3 sAlbedo = diffuseColor.rgb; solidAt(vSolid, sAlbedo, sRough, sMetal, sBump); diffuseColor.rgb = sAlbedo; diffuseColor.a *= gAlpha;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sRough,.03,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float bx = dFdx(sBump), by = dFdy(sBump);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
          normal = normalize(abs(det)*normal - sign(det)*(bx*r1 + by*r2)); }`);
  };
  m.customProgramCacheKey = () => body + offset.join();
  return m;
}
/* ---------- glass, liquid ---------- */

// Inner profile of the flask: a sphere of radius .76 blended into a neck.
const R = .76, TOP = 1.27;
const PROFILE_GLSL = /* glsl */`
float inner(float y){ if(y<.6) return sqrt(max(.5776-y*y,0.));
  if(y<.95){ float t = (y-.6)/.35, u = 1.-t; return .4665*u*u*(1.+2.*t)-.4502*t*u*u+.150*t*t*(3.-2.*t); }
  return .150+.012*smoothstep(1.05,1.3,y); }`;
const inner = y => { if (y < .6) return Math.sqrt(Math.max(R * R - y * y, 0));
  if (y < .95) { const t = (y - .6) / .35, u = 1 - t; return .4665 * u * u * (1 + 2 * t) - .4502 * t * u * u + .150 * t * t * (3 - 2 * t); }
  const q = Math.min(1, Math.max(0, (y - 1.05) / .25)); return .150 + .012 * q * q * (3 - 2 * q); };

const ENV = /* glsl */`
float lightBox(vec3 d, vec3 c, vec2 half_, float edge){
  vec3 f = normalize(c), r = normalize(cross(vec3(0,1,0),f)), u = cross(f,r); float k = dot(d,f); if(k<=.01) return 0.;
  vec3 q = d*(dot(c,c)/(k*length(c))); vec2 a = half_-abs(vec2(dot(q,r),dot(q,u)));
  return smoothstep(0.,edge,a.x)*smoothstep(0.,edge,a.y); }
vec3 envLight(vec3 d){
  vec3 c = mix(vec3(.012,.008,.012), vec3(.040,.030,.040), smoothstep(-.4,.9,d.y));
  c += lightBox(d, vec3(-3.,2.4,2.), vec2(1.15,1.7), .3)*vec3(7.0,6.7,6.4);           // softbox, upper left
  c += lightBox(d, vec3(3.4,.9,-1.2), vec2(.36,2.6), .16)*vec3(7.4,6.6,7.8);           // strip, back right
  c += lightBox(d, vec3(-3.3,.4,-2.2), vec2(.24,2.2), .16)*vec3(3.2,3.2,3.8);          // strip, back left
  c += lightBox(d, vec3(2.6,.1,3.), vec2(.26,.42), .3)*vec3(7.,3.2,1.);                // candle, right
  c += lightBox(d, vec3(0.,4.,.3), vec2(1.6,.7), .8)*vec3(1.1,1.,1.05);
  return c; }`;

const LIQUID_VERT = /* glsl */`varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

const LIQUID_FRAG = /* glsl */`
varying vec3 vP;
uniform vec3 uEye, uUp, uN, uColA, uColB; uniform mat3 uRot;
uniform float uTime, uLevel, uRipple, uVortex, uSpin, uTurn, uGlow, uHeat;
uniform vec4 uBub[BUBBLES]; uniform highp sampler3D tFog;
${ENV}
${PROFILE_GLSL}
${NOISE_GLSL}
// height of a point above the liquid surface
float surf(vec3 p){
  float h = dot(p,uN)-uLevel; vec3 q = p-uUp*dot(p,uUp); float r2 = dot(q,q), r = sqrt(r2);
  h -= uVortex*(r2*1.25-.20-.16*exp(-r2*40.));                                         // stirred: a dish with a dimple
  if(uRipple>.0005){ float t = uTime; h -= uRipple*(sin(q.x*13.+t*8.1)*.4+sin(q.z*15.-t*7.3+q.x*4.)*.35+sin(r*24.-t*10.)*.45); }
  h -= .030*exp(-max(inner(p.y)-length(p.xz),0.)*26.);                                 // meniscus climbs the glass
  return h; }
vec3 surfN(vec3 p){ vec2 e = vec2(.018,-.018);
  return normalize(e.xyy*surf(p+e.xyy)+e.yyx*surf(p+e.yyx)+e.yxy*surf(p+e.yxy)+e.xxx*surf(p+e.xxx)); }
vec3 wallN(vec3 p){ float e = .01, d = (inner(p.y+e)-inner(p.y-e))/(2.*e); if(p.y<.3) return normalize(p); return normalize(vec3(p.x,-d*length(p.xz),p.z)); }
bool out_(vec3 p){ return p.y>1.262 || length(p.xz)>inner(p.y); }

// glow of the brew at a point: slow curls of brighter liquor, warmer from below as it finishes
vec4 brew(vec3 p){
  float a = uTurn+sin(uTurn*.22)*2.2*(.5-length(p.xz)); mat2 m = mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 q = p; q.xz = m*q.xz;
  // two reads of a tiling noise volume: one bends the space, the next is the curl of light in it
  vec3 w = q*.21+vec3(0.,-uTime*.012,0.); w += .105*(vec3(texture(tFog,w+.13).g,texture(tFog,w+vec3(.47,.2,uTime*.006)).g,texture(tFog,w+.71).g)-.5);
  float n = texture(tFog,w*1.35).r, curl = pow(1.-abs(2.*n-1.),7.), fine = pow(1.-abs(2.*texture(tFog,w*3.1+.3).r-1.),6.);
  float turn = smoothstep(-.18,.18,uHeat*1.5-.25-(p.y+.76)*.42-n*.35);
  vec3 c = mix(uColA,uColB,turn)+turn*(1.-turn)*(uColA+uColB)*.9;                        // keep the crossover bright, not muddy
  float deep = smoothstep(-.80,.75,p.y); c = mix(c*c*.75, c, .15+.85*curl);
  float d = (.10+.20*n)*(.35+1.1*deep)+curl*.95+fine*curl*.9;
  return vec4(c*d, .75+1.2*curl); }

void main(){
  vec3 V = normalize(vP-uEye), rd = V, p = vP; p.xz *= inner(p.y)/max(length(p.xz),1e-4); vec3 p0 = p, wn = wallN(p);   // snap facets to the true curve
  vec3 col = vec3(0.), thr = vec3(1.); float alpha = 0.;
  float s0 = uLevel<-.755 ? 1. : surf(p); bool wet = s0<0.;
  vec3 air = vec3(0.);
  if(!wet){
    if(uLevel<-.755) discard;
    float t = 0., prev = s0; bool hit = false; float ST = .01;
    for(int i=0;i<44;i++){ ST = clamp(prev*.6,.008,.06); t += ST; vec3 q = p+rd*t; if(out_(q)){ // leave: is the exit under the surface line?
        break; }
      float d = surf(q); if(d<0.){ float lo=t-ST, hi=t; for(int j=0;j<7;j++){ float m=.5*(lo+hi); if(surf(p+rd*m)<0.) hi=m; else lo=m; } t = hi; hit = true; break; } prev = d; }
    // light hanging in the air above the liquid
    float haze = 0.; for(int i=0;i<4;i++){ vec3 q = p+rd*t*(float(i)+.5)/4.; haze += exp(-max(surf(q),0.)*4.5); }
    air = mix(uColA,uColB,smoothstep(.75,1.,uHeat))*haze*t*.020*(1.+uGlow*2.5);
    if(!hit){ gl_FragColor = vec4(air,0.); return; }
    p += rd*t; vec3 n = surfN(p); if(dot(n,rd)>0.) n = -n; float nv = clamp(-dot(n,rd),0.,1.); float F = .02+.98*pow(1.-nv,5.);
    col += envLight(uRot*reflect(rd,n))*F; thr *= 1.-F; rd = refract(rd,n,1./1.34);
  } else {
    rd = refract(rd, normalize(mix(-V,wn,.80)), 1./1.34);
  }
  alpha = 1.;
  // ---- inside the liquid. One bounce off the underside of the surface is allowed.
  float jit = h31(vec3(gl_FragCoord.xy,fract(uTime)*91.))*.4; bool bounced = false; const float DS = .075;
  p += rd*.004; vec3 q = p; float seg = 0.; vec3 a0 = p; vec3 bub = vec3(0.); float bubT = 1.;
  for(int i=0;i<30;i++){
    vec3 nx = q+rd*DS;
    if(out_(nx)){ // last, partial step up to the far wall, so no rings show
      float lo=0., hi=DS; for(int j=0;j<4;j++){ float m=.5*(lo+hi); if(out_(q+rd*m)) hi=m; else lo=m; }
      vec4 b = brew(q+rd*lo*.5); col += thr*b.rgb*lo*(1.15+uGlow*1.3); q += rd*lo; break; }
    float d = surf(nx);
    if(d>0. && !bounced){ float lo=0., hi=DS; for(int j=0;j<5;j++){ float m=.5*(lo+hi); if(surf(q+rd*m)>0.) hi=m; else lo=m; }
      vec3 h = q+rd*lo, n = surfN(h); float c = abs(dot(n,rd)); float k = 1.-1.7956*(1.-c*c); float F = k<=0. ? 1. : mix(.03,1.,pow(1.-sqrt(k),4.));
      if(F>.35){ rd = reflect(rd,n); nx = h+rd*.01; bounced = true; }
      else { col += thr*envLight(uRot*rd)*.5; thr *= 0.; break; } }
    else if(d>.0 && bounced) break;
    vec4 b = brew(q+rd*DS*jit); vec3 ab = mix(vec3(1.9,.55,.75),vec3(.35,.95,2.3),smoothstep(.1,.8,uHeat))*b.w;
    col += thr*b.rgb*DS*(1.15+uGlow*1.3); thr *= exp(-ab*DS); q = nx; seg += DS;
  }
  // ---- bubbles: thin bright rims and a highlight, attenuated by the liquid in front of them
  vec3 rb = wet ? refract(V,normalize(mix(-V,wn,.80)),1./1.34) : rd;
  for(int i=0;i<BUBBLES;i++){ vec4 b = uBub[i]; if(b.w<=0.) continue; vec3 o = a0-b.xyz; float h = dot(o,rb), c = dot(o,o)-b.w*b.w, D = h*h-c;
    if(D>0.&&h<0.){ float t = -h-sqrt(D); vec3 n = (o+rb*t)/b.w; float e = 1.-abs(dot(n,rb));
      vec3 refl = envLight(uRot*reflect(rb,n)); float rim = smoothstep(.55,.98,e);
      float fade = exp(-t*1.1); col = mix(col, col*.55+mix(uColA,uColB,smoothstep(.7,1.,uHeat))*(.10+rim*.95)+refl*(.05+.5*e*e), fade); } }
  // ---- what is behind the flask, seen through a lens of liquid
  vec3 en = wallN(q); vec3 ro = refract(rd,-en,1.34); if(dot(ro,ro)<.01) ro = reflect(rd,-en);
  col += thr*(envLight(uRot*ro)*.8+vec3(.030,.016,.024));
  // meniscus: the wet line where liquid meets glass
  float line = exp(-pow(surf(p0)/.010,2.)); col += line*(mix(uColA,uColB,smoothstep(.8,1.,uHeat))*.45+vec3(.05));
  gl_FragColor = vec4(col+air,alpha);
}`;

const GLASS_VERT = /* glsl */`varying vec3 vW, vN, vO;
void main(){ vO = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*w; }`;

const GLASS_FRAG = /* glsl */`
varying vec3 vW, vN, vO;
uniform sampler2D tBehind, tDepth; uniform vec2 uRes; uniform float uBack; uniform vec3 uTint;
${ENV}
${NOISE_GLSL}
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  if(uBack<.5 && texture2D(tDepth,uv).r < gl_FragCoord.z-.00002) discard;
  vec3 V = normalize(cameraPosition-vW), N = normalize(vN); if(!gl_FrontFacing) N = -N;
  vec3 wob = vec3(vnoise(vO*3.7),vnoise(vO*3.7+11.),vnoise(vO*3.7+23.))-.5;
  N = normalize(N+wob*.07); float nv = clamp(dot(N,V),0.,1.), F = .04+.96*pow(1.-nv,5.);
  vec3 R1 = reflect(-V,N), R2 = reflect(-V,normalize(N+wob.yzx*.13));
  if(uBack>.5){ gl_FragColor = vec4(envLight(R1)*F*.32, .10*pow(1.-nv,2.)); return; }
  vec3 Nv = normalize(mat3(viewMatrix)*N); float neck = smoothstep(.72,.95,vO.y);
  float edge = pow(1.-nv,2.4);
  vec2 bend = -Nv.xy*edge*mix(.075,.06,neck)*vec2(uRes.y/uRes.x,1.);
  vec3 behind = vec3(texture2D(tBehind,uv+bend*.965).r,texture2D(tBehind,uv+bend).g,texture2D(tBehind,uv+bend*1.035).b);
  float path = .05/max(nv,.12);
  vec3 c = behind*exp(-path*vec3(1.3,.85,1.))*mix(1.,.40,smoothstep(.60,.97,1.-nv))*(1.-F);
  c += envLight(R1)*F + envLight(R2)*F*(1.-F)*.8;
  c += (vec3(.13,.12,.15)+uTint*.55)*pow(1.-nv,4.)*(.75+.5*abs(N.x)-.45*N.y);           // light piped along the wall
  vec3 cell = floor(vO*13.), fr = fract(vO*13.)-.5; float s = h31(cell);
  if(s>.988){ float r = length(fr-(vec3(h31(cell+3.),h31(cell+5.),h31(cell+7.))-.5)*.4); c += smoothstep(.10,.07,r)*smoothstep(.03,.08,r)*vec3(.3)+smoothstep(.05,.02,r)*.12; }
  gl_FragColor = vec4(c,1.);
}`;

const BRASS = /* glsl */`
  float cloud = fbm(p*3.1+2.), fine = vnoise(p*42.), tar = smoothstep(.48,.76,fbm(p*5.3+9.));
  float sc = smoothstep(.965,.99,vnoise(vec3(p.x*120.,p.y*7.,p.z*120.)));
  albedo = mix(vec3(.84,.56,.24), vec3(.66,.38,.14), cloud); albedo = mix(albedo, vec3(.20,.115,.06), tar*.72);
  rough = .17+.16*cloud+.09*fine+.28*tar+.12*sc; bump = .0007*fine-.0009*sc;`;
const CORK = /* glsl */`
  float n = fbm(p*9.), g = vnoise(p*58.), pit = smoothstep(.60,.72,fbm(p*vec3(23.,31.,23.)+4.)), lent = smoothstep(.62,.72,fbm(vec3(p.x*8.,p.y*26.,p.z*8.)+2.));
  albedo = mix(vec3(.36,.20,.095), vec3(.58,.37,.20), n)*(.82+.3*g); albedo *= 1.-.72*max(pit,lent*.8);
  rough = .82; bump = -.0035*max(pit,lent*.7)+.0014*g+.002*n;`;
const CORD = /* glsl */`
  float a = atan(p.y,p.x), tw = sin(a*52.+atan(p.z,length(p.xy)-.187)*2.), f = vnoise(vec3(a*26.,p.z*90.,length(p.xy)*90.));
  albedo = mix(vec3(.17,.085,.045), vec3(.44,.27,.15), .5+.5*tw)*(.65+.6*f); rough = .9; bump = .0028*tw+.0018*f;`;

const lathe = (pts, seg = 96) => {
  const out = [];
  pts.forEach((p, i) => {
    const [x, y, r = 0] = p; if (!r || i === 0 || i === pts.length - 1) return out.push(new THREE.Vector2(x, y));
    const P = new THREE.Vector2(x, y), A = new THREE.Vector2(pts[i - 1][0], pts[i - 1][1]), B = new THREE.Vector2(pts[i + 1][0], pts[i + 1][1]);
    const a = P.clone().add(A.sub(P).setLength(Math.min(r, A.length() * .49))), b = P.clone().add(B.sub(P).setLength(Math.min(r, B.length() * .49)));
    for (let k = 0; k <= 5; k++) { const t = k / 5; out.push(new THREE.Vector2((1 - t) ** 2 * a.x + 2 * t * (1 - t) * P.x + t * t * b.x, (1 - t) ** 2 * a.y + 2 * t * (1 - t) * P.y + t * t * b.y)); }
  });
  return new THREE.LatheGeometry(out, seg);
};

// Level for a share of the volume, so half full holds half the liquid. 100% stops at the foot of the neck.
const LEVELS = (() => { const n = 240, y0 = -R, y1 = .70, out = [0]; for (let i = 1; i <= n; i++) { const r = inner(y0 + (y1 - y0) * (i - .5) / n); out.push(out[i - 1] + r * r); } const all = out[n]; return out.map(v => v / all); })();
const levelFor = f => { let i = LEVELS.findIndex(v => v >= f); if (i <= 0) return -R + (f > 0 ? .001 : -.02); const a = LEVELS[i - 1], b = LEVELS[i]; return -R + (i - 1 + (f - a) / (b - a)) / 240 * (.70 + R); };

// Tiling 48^3 noise. Red: four-octave clouds. Green: one soft octave for bending.
function fogVolume(n = 48) {
  const oct = f => { const g = new Float32Array(f * f * f).map(() => Math.random()), w = i => ((i % f) + f) % f, s = t => t * t * (3 - 2 * t);
    return (x, y, z) => { x *= f / n; y *= f / n; z *= f / n; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = s(x - X), v = s(y - Y), q = s(z - Z); let r = 0;
      for (let k = 0; k < 8; k++) { const a = k & 1, b = k >> 1 & 1, c = k >> 2; r += g[w(X + a) + f * (w(Y + b) + f * w(Z + c))] * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? q : 1 - q); } return r; }; };
  const o = [oct(4), oct(8), oct(16), oct(24)], lo = oct(5), data = new Uint8Array(n * n * n * 2); let i = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = o[0](x, y, z) * .52 + o[1](x, y, z) * .27 + o[2](x, y, z) * .14 + o[3](x, y, z) * .07; data[i++] = Math.max(0, Math.min(255, ((v - .5) * 1.7 + .5) * 255)); data[i++] = lo(x, y, z) * 255; }
  const t = new THREE.Data3DTexture(data, n, n, n); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

/* ---------- the control ---------- */

const CSS = `
.pt{position:relative;overflow:hidden;touch-action:pan-y;-webkit-user-select:none;user-select:none;background:#0d070c center/cover no-repeat;color:#e9d6c4}
.pt-hit{position:absolute;left:50%;top:14%;width:min(70%,62vh);height:66%;transform:translateX(-50%);border-radius:50%;cursor:grab}
.pt-hit:active{cursor:grabbing}
.pt-num{position:absolute;left:0;right:0;bottom:clamp(16px,4.2%,38px);text-align:center;font-size:clamp(20px,3.2vh,30px);line-height:1.2;font-variant-numeric:tabular-nums lining-nums;pointer-events:none}
.pt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

const BUBBLES = 22;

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
 * Potion progress.
 * options: { value=0, max=100, indeterminate=false, label='Loading', color='#0fd6a0', doneColor='#ffab2e', showValue=true, busyText='Brewing', doneText='Ready', fallback='./still.webp' }
 * api:     set(value), indeterminate = true|false, value, stir(x, z), destroy()
 * events:  progress {value}, complete
 */
export function mount(element, options = {}) {
  const o = { value: 0, max: 100, indeterminate: false, label: 'Loading', color: '#0fd6a0', doneColor: '#ffab2e', showValue: true, busyText: 'Brewing', doneText: 'Ready', fallback: new URL('./still.webp', import.meta.url).href, ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const emit = (n, detail) => element.dispatchEvent(new CustomEvent(n, { detail, bubbles: true }));
  // a stage colour of the caller's own: the dark set gives way to a plain sweep of that colour, with the live shadow
  const own = colour(options.stage), before = [element.style.background, element.style.color]; let unfade = () => {};
  if (own) { element.style.background = hex(own); element.style.color = ink(own, '#e9d6c4'); }
  if (o.edge === 'fade') element.style.background = 'transparent';
  element.classList.add('pt');
  const css = document.createElement('style'); css.textContent = CSS;
  const hit = document.createElement('div'); hit.className = 'pt-hit'; hit.setAttribute('role', 'progressbar'); hit.setAttribute('aria-label', o.label); hit.setAttribute('aria-valuemin', '0'); hit.setAttribute('aria-valuemax', o.max);
  const num = document.createElement('div'); num.className = 'pt-num'; num.setAttribute('aria-hidden', 'true');
  const live = document.createElement('div'); live.className = 'pt-sr'; live.setAttribute('role', 'status');
  element.append(css, hit, num, live);

  let value = 0, busy = !!o.indeterminate, done = false;
  function describe() {
    const pct = Math.round(value / o.max * 100);
    if (busy) { hit.removeAttribute('aria-valuenow'); hit.setAttribute('aria-valuetext', o.busyText); } else { hit.setAttribute('aria-valuenow', Math.round(value)); hit.setAttribute('aria-valuetext', done ? o.doneText : `${pct}%`); }
    num.textContent = !o.showValue ? '' : busy ? o.busyText : done ? o.doneText : `${pct}%`;
  }
  let kick = () => {};
  function set(v) {
    v = Math.min(o.max, Math.max(0, +v || 0)); const was = done; const rise = v - value; value = v; busy = false; done = v >= o.max;
    if (rise) { kick(rise / o.max); emit('progress', { value }); }
    if (done && !was) { live.textContent = `${o.label}: ${o.doneText}`; emit('complete', { value }); } else if (!done && was) live.textContent = '';
    describe();
  }

  let studio = null, stir = () => {};
  const api = {
    set, get value() { return value; }, set value(v) { set(v); },
    get indeterminate() { return busy; }, set indeterminate(b) { busy = !!b; if (busy) done = false; describe(); },
    stir: (x, z = 0) => stir(x, z),
    destroy() { studio?.fog?.dispose(); studio?.destroy(); [css, hit, num, live].forEach(n => n.remove()); element.classList.remove('pt'); element.style.backgroundImage = ''; unfade(); [element.style.background, element.style.color] = before; },
  };
  value = Math.min(o.max, Math.max(0, o.value)); done = !busy && value >= o.max; describe();
  try { studio = build(); } catch (err) { console.warn('potion: no WebGL, showing the still', err); [element.style.background, element.style.color] = before; element.style.backgroundImage = `url("${o.fallback}")`; }
  return api;

  /* ---------- the object ---------- */
  function build() {
    const camera = new THREE.PerspectiveCamera(24, 1, .5, 40);
    const S = createStudio(element, { envGLSL: ENV, camera, lost: away => { element.style.backgroundImage = away ? `url("${o.fallback}")` : ''; }, exposure: 1.02, bloom: .55, threshold: own ? 8 : 1.0, vignette: own ? 0 : .6 });
    if (o.edge === 'fade') unfade = fade(S.canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .05, bottom: .035 } : { wide: true, x: .14, y: .1, bottom: .05 });
    const { scene, glass, shared, renderer } = S;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
    const CY = 1.10;                                                     // centre of the flask above the table

    const lamp = new THREE.DirectionalLight(0xfff2ea, 1.5); lamp.position.set(-3 * 1.7, 1.1 + 3.4 * 1.7, 2.3 * 1.7); lamp.target.position.set(0, .9, 0); lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024); Object.assign(lamp.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 1, far: 15 }); lamp.shadow.radius = 9; lamp.shadow.blurSamples = 14; lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .012; scene.add(lamp, lamp.target);
    // the brew is a lamp too: it lights the brass, the cork and the table
    const inner1 = new THREE.PointLight(0xffffff, 0, 5, 1.6), inner2 = new THREE.PointLight(0xffffff, 0, 3, 1.8); inner1.position.set(0, CY - .1, 0); inner2.position.set(0, CY + .55, 0); scene.add(inner1, inner2);

    const brass = solid({ roughness: .25, metalness: 1 }, BRASS), cork = solid({ roughness: .8 }, CORK), cord = solid({ roughness: .9 }, CORD);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

    // table: dark polished plum-brown stone, lit in a pool; it also receives the coloured caustic
    const pool = { uPool: { value: new THREE.Color() } };
    const floorMat = solid({ roughness: .5, metalness: 0, transparent: true }, `
      float r = length(p.xy-vec2(-.1,.1)); float n = fbm(vec3(p.xy*1.9,1.)), f = vnoise(vec3(p.xy*46.,2.)), v = pow(1.-abs(2.*fbm(vec3(p.xy*1.1+4.,3.))-1.),14.);
      albedo = mix(vec3(.085,.050,.066),vec3(.17,.12,.125),v*.12)*(.65+.7*n)*(.93+.14*f)*mix(.14,1.,exp(-r*r*.16)); rough = .30+.35*n; bump = .0007*f+.002*n;
      gAlpha = smoothstep(4.6,2.2,p.y)*smoothstep(9.,4.,abs(p.x));`);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; if (own) floor.material = new THREE.ShadowMaterial({ color: 0x000000, opacity: .42, transparent: true }); if (own) floor.material.onBeforeCompile = s => { s.uniforms.uRes = shared.uRes; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec2 uRes;\nvoid main() {').replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.a *= smoothstep(0., .08, min(gl_FragCoord.x, uRes.x - gl_FragCoord.x) / uRes.x);'); }; scene.add(floor);    // on a plain sweep the shadow leaves before the edge does
    const caustic = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...pool, uTime: shared.uTime, uLift: { value: 0 }, uTight: { value: own ? 1 : 0 } },
      vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vQ; uniform vec3 uPool; uniform float uTime, uLift, uTight; ${NOISE_GLSL}
        void main(){ vec2 q = vQ; float r = length(q); vec3 w = vec3(q*2.6,uTime*.16); w.xy += 1.1*vec2(vnoise(w+5.),vnoise(w+19.));
          float web = pow(1.-abs(2.*vnoise(w*1.3)-1.),7.)+.6*pow(1.-abs(2.*vnoise(w*2.1+7.)-1.),8.);
          // light squeezed through the ball of liquid lands as a bright ring, falling off outside
          float ring = exp(-pow((r-.74)/.20,2.)), fall = 1./(1.+pow(r/.62,3.6)), edge = mix(smoothstep(3.,1.6,r), smoothstep(1.45,.8,r), uTight);
          vec3 c = uPool*(fall*.55+(web*.85+.15)*(ring*.55+fall*.55))*edge; gl_FragColor = vec4(c,1.); }` }));
    caustic.rotation.x = -Math.PI / 2; caustic.position.y = .003; scene.add(caustic);
    scene.background = own ? new THREE.Color(...unfilmAces(own, 1.02)) : new THREE.Color(0x030203);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { ...pool },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vUv; uniform vec3 uPool; ${NOISE_GLSL} void main(){ vec2 q = (vUv-vec2(.51,.40))*vec2(24.,12.); float g = exp(-dot(q*vec2(.30,.42),q*vec2(.30,.42)));
        vec3 c = mix(vec3(.0050,.0028,.0045), vec3(.092,.044,.066), g)+uPool*g*.012; c *= .9+.2*fbm(vec3(q*.8,3.)); gl_FragColor = vec4(c,1.); }` }));
    back.position.set(0, 4.2, -5.4); if (!own) scene.add(back);

    // cradle: a brass ring on three bowed legs
    const ringY = CY - .50; const ring = add(scene, new THREE.TorusGeometry(.655, .036, 24, 140), brass, 0, ringY); ring.rotation.x = Math.PI / 2;
    const bead = add(scene, new THREE.TorusGeometry(.655, .013, 12, 140), brass, 0, ringY - .045); bead.rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const leg = new THREE.Group(); leg.rotation.y = i * Math.PI * 2 / 3 + Math.PI / 2; scene.add(leg);
      const curve = new THREE.CatmullRomCurve3([[.66, ringY + .02], [.735, ringY - .06], [.70, ringY - .22], [.62, .20], [.66, .085], [.78, .046]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
      add(leg, new THREE.TubeGeometry(curve, 60, .029, 18), brass); const foot = add(leg, new THREE.SphereGeometry(.058, 32, 20), brass, .80, .046); foot.scale.y = .8;
      add(leg, new THREE.SphereGeometry(.047, 28, 18), brass, .675, ringY + .02); }

    // the flask and what hangs on it
    const tilt = new THREE.Group(); tilt.position.y = CY; scene.add(tilt);
    add(tilt, lathe([[0, 1.10], [.140, 1.10, .015], [.158, 1.30, .02], [.188, 1.345, .02], [.194, 1.50, .035], [.165, 1.525, .02], [0, 1.528]], 96), cork);
    for (const [y, r] of [[.925, .187], [.957, .186], [.988, .186], [1.019, .187]]) { const c = add(tilt, new THREE.TorusGeometry(r, .0175, 14, 96), cord, 0, y); c.rotation.x = Math.PI / 2 + (y - .97) * .4; }

    const ys = []; for (let i = 0; i <= 70; i++) ys.push(-Math.cos(i / 70 * Math.PI * .62) * R); const yl = ys[ys.length - 1]; for (let i = 1; i <= 56; i++) ys.push(yl + (TOP - yl) * i / 56);
    const wall = off => ys.map(y => { const r = inner(y), d = Math.max(1e-4, r); if (y < .3) return new THREE.Vector2(Math.max(1e-4, r * (1 + off / R)), y * (1 + off / R));
      const g = (inner(y + .002) - inner(y - .002)) / .004, l = Math.hypot(1, g); return new THREE.Vector2(d + off / l, y - off * g / l); });
    const U = { uEye: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uN: { value: new THREE.Vector3(0, 1, 0) }, uRot: { value: new THREE.Matrix3() }, uColA: { value: new THREE.Color() }, uColB: { value: new THREE.Color() },
      uTime: shared.uTime, uLevel: { value: -1 }, uRipple: { value: 0 }, uVortex: { value: 0 }, uSpin: { value: 0 }, uTurn: { value: 0 }, uGlow: { value: 0 }, uHeat: { value: 0 }, tFog: { value: fogVolume() }, uBub: { value: Array.from({ length: BUBBLES }, () => new THREE.Vector4()) } };
    const liquid = new THREE.Mesh(new THREE.LatheGeometry(wall(0), 420), new THREE.ShaderMaterial({ defines: { BUBBLES }, uniforms: U, vertexShader: LIQUID_VERT, fragmentShader: LIQUID_FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); liquid.renderOrder = 3; tilt.add(liquid);
    const ghost = new THREE.Mesh(new THREE.LatheGeometry(wall(0), 48), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ghost.castShadow = true;
    ghost.customDepthMaterial = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ ivec2 p = ivec2(gl_FragCoord.xy); if(((p.x+p.y)&1)==0) discard; gl_FragColor = vec4(1.); }' }); tilt.add(ghost);

    const outerPts = wall(.028); const e = outerPts[outerPts.length - 1];
    // rolled lip
    for (let k = 0; k <= 16; k++) { const a = -Math.PI / 2 + k / 16 * Math.PI * 1.25; outerPts.push(new THREE.Vector2(e.x + .012 + Math.cos(a) * .030, e.y + .032 + Math.sin(a) * .030)); }
    const outer = new THREE.LatheGeometry(outerPts, 160); const uTint = { value: new THREE.Color() };
    const glassMat = back_ => new THREE.ShaderMaterial({ vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, side: back_ ? THREE.BackSide : THREE.FrontSide, transparent: true, depthWrite: false, depthTest: !!back_,
      blending: back_ ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { tBehind: back_ ? { value: null } : shared.tBehind, tDepth: back_ ? { value: null } : shared.tDepth, uRes: shared.uRes, uBack: { value: back_ }, uTint } });
    const far = new THREE.Mesh(outer, glassMat(1)); far.renderOrder = 1; tilt.add(far);
    const front = new THREE.Group(); front.position.y = CY; glass.add(front); front.add(new THREE.Mesh(outer, glassMat(0)));

    // ---- physics. Flask: heavy, rocks in its ring. Liquid: slope of the surface, a lazier spring that is flung by the flask.
    const A = new THREE.Color(o.color), B = new THREE.Color(o.doneColor), mixC = new THREE.Color();
    const boost = c => { const m = Math.max(c.r, c.g, c.b, .001); return c.multiplyScalar(1.25 / m); }; boost(A); boost(B); U.uColA.value.copy(A); U.uColB.value.copy(B);
    let fx = 0, fz = 0, vx = 0, vz = 0, tx = 0, tz = 0, sx = 0, sz = 0, wx = 0, wz = 0;
    let level = busy ? .52 : value / o.max, lv = 0, heat = level > .7 ? (level - .7) / .3 : 0, glow = done ? .35 : 0, ripple = 0, vortex = 0, spinA = 0, pulse = 0, pop = 0;
    kick = r => { ripple = Math.min(.02, ripple + Math.abs(r) * .05); };
    stir = (x, z) => { vx += x; vz += z; };
    const bubbles = Array.from({ length: BUBBLES }, () => ({ live: 0, x: 0, y: 0, z: 0, r: 0, p: Math.random() * 6 })); let nextBubble = 0;

    let drag = null, lastX = null, was = value, fed = 0;
    const down = ev => { drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }; try { hit.setPointerCapture(ev.pointerId); } catch {} };
    const move = ev => {
      if (drag && ev.pointerId === drag.id) { const s = hit.clientWidth * .5; tz = -Math.max(-1, Math.min(1, (ev.clientX - drag.x) / s)) * .5; tx = Math.max(-1, Math.min(1, (ev.clientY - drag.y) / s)) * .32; }
      else if (ev.pointerType === 'mouse' && lastX !== null) vz -= Math.max(-.12, Math.min(.12, (ev.clientX - lastX) * .0035));   // a passing hand nudges it
      lastX = ev.clientX;
    };
    const up = () => { drag = null; tx = tz = 0; };
    hit.addEventListener('pointerdown', down); hit.addEventListener('pointermove', move); hit.addEventListener('pointerup', up); hit.addEventListener('pointercancel', up); hit.addEventListener('lostpointercapture', up); hit.addEventListener('pointerleave', () => { lastX = null; });

    const up3 = new THREE.Vector3(), n3 = new THREE.Vector3(), inv = new THREE.Matrix4();
    function step(dt) {
      const t = shared.uTime.value, soft = calm.matches ? .25 : 1;
      const k = drag ? 150 : 95, c = drag ? 17 : 6.5;
      const ax = k * (tx - fx) - c * vx, az = k * (tz - fz) - c * vz; vx += ax * dt; vz += az * dt; fx += vx * dt; fz += vz * dt;
      // liquid: natural frequency falls as the flask fills less; damping is light, so it rocks four or five times
      const w2 = 62, cd = calm.matches ? 9 : 1.55;
      wx += (-w2 * sx - cd * wx - ax * .30 * soft) * dt; wz += (-w2 * sz - cd * wz - az * .30 * soft) * dt; sx += wx * dt; sz += wz * dt;
      const m = Math.hypot(sx, sz); if (m > .62) { sx *= .62 / m; sz *= .62 / m; wx *= .8; wz *= .8; ripple = Math.min(.02, ripple + dt * .2); }
      ripple = Math.min(.02, ripple + (Math.abs(wx) + Math.abs(wz)) * dt * .006 * soft); ripple *= Math.exp(-dt * 1.7);

      const goal = busy ? .52 : value / o.max; lv += (34 * (goal - level) - 11.5 * lv) * dt; level = Math.max(0, Math.min(1.01, level + lv * dt));
      const wantV = busy ? (calm.matches ? .10 : .55) : 0; vortex += (wantV - vortex) * Math.min(1, dt * 1.5); spinA += dt * (.12 + vortex * 15) * (calm.matches ? .4 : 1);
      const wantHeat = busy ? 0 : Math.max(0, Math.min(1, (level - .72) / .27)); heat += (wantHeat - heat) * Math.min(1, dt * 1.8);
      const wasGlow = glow, arriving = done && level > .985; if (arriving && !pulse) { pulse = 1; ripple = Math.min(.02, ripple + .008); } if (!done) pulse = 0;
      const breathe = calm.matches ? 0 : Math.sin(t * 1.1) * .06; if (pulse > 0) pulse = Math.max(.0001, pulse - dt * .55);
      const wantGlow = arriving ? .42 + breathe + 1.5 * Math.sin(Math.min(1, 1 - pulse) * Math.PI) * (pulse > .001 ? 1 : 0) : 0; glow = wasGlow + (wantGlow - wasGlow) * Math.min(1, dt * 4);

      const idle = calm.matches ? 0 : .0045; tilt.rotation.set(fx + Math.sin(t * .7) * idle, 0, fz + Math.sin(t * .9 + 1) * idle); front.rotation.copy(tilt.rotation); tilt.updateMatrixWorld(true);
      inv.copy(tilt.matrixWorld).invert(); U.uEye.value.copy(camera.position).applyMatrix4(inv); U.uRot.value.setFromMatrix4(tilt.matrixWorld);
      up3.set(0, 1, 0).transformDirection(inv); n3.set(-sz + (calm.matches ? 0 : Math.sin(t * 1.3) * .004), 1, sx).normalize().transformDirection(inv);
      U.uUp.value.copy(up3); U.uN.value.copy(n3); const Ly = levelFor(level); U.uLevel.value = Ly; U.uRipple.value = ripple + (level > .01 && !calm.matches ? .0007 : 0); U.uVortex.value = vortex; U.uTurn.value = spinA; U.uGlow.value = glow; U.uHeat.value = heat;

      // bubbles are born on the glass at the bottom, swell and wobble upward, and break at the surface
      nextBubble -= dt * (calm.matches ? .25 : 1) * (arriving ? .22 : busy ? 1.3 : .75 + heat * 1.6);
      if (nextBubble <= 0 && level > .04) { nextBubble = .10 + Math.random() * .24; const b = bubbles.find(q => !q.live); if (b) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * .46; Object.assign(b, { live: 1, x: Math.cos(a) * r, z: Math.sin(a) * r, r: .014 + Math.random() ** 2.4 * .044, p: Math.random() * 6, vy: 0 }); b.y = -Math.sqrt(R * R - r * r) + .03; } }
      bubbles.forEach((b, i) => { const u = U.uBub.value[i]; if (!b.live) { u.w = 0; return; }
        b.vy += ((.30 + b.r * 9) - b.vy) * Math.min(1, dt * 5); b.y += b.vy * dt; b.x += (Math.sin(t * 7 + b.p) * .05 - sz * .5 - (vortex * 5) * b.z) * dt; b.z += (Math.cos(t * 6 + b.p) * .05 + vortex * 5 * b.x) * dt;
        const lim = inner(Math.min(b.y, .69)) - b.r - .012, h = Math.hypot(b.x, b.z); if (h > lim && lim > 0) { b.x *= lim / h; b.z *= lim / h; }
        if (b.y > Ly + (b.x * sz - b.z * sx) + vortex * (h * h * 1.25 - .2) - b.r * .5) { b.live = 0; ripple = Math.min(.02, ripple + b.r * .035 * soft); }
        u.w = b.live ? b.r * Math.min(1, (b.y + .8) * 9) : 0; const q = v3.set(b.x, b.y, b.z).transformDirection(inv).multiplyScalar(Math.hypot(b.x, b.y, b.z)); u.x = q.x; u.y = q.y; u.z = q.z; });

      mixC.copy(A).lerp(B, Math.min(1, Math.max(0, heat * 1.25 - .1))); const power = Math.min(1, level * 1.6) * (1 + glow * 1.5);
      inner1.color.copy(mixC); inner2.color.copy(mixC); inner1.intensity = power * 1.15; inner2.intensity = power * .28 * level; inner1.position.y = CY - .55 + level * .5;
      pool.uPool.value.copy(mixC).multiplyScalar(power * .17); uTint.value.copy(mixC).multiplyScalar(power * .28);
    }
    const v3 = new THREE.Vector3();
    S.start(step, (w, h) => {
      const vf = 24 * Math.PI / 180, dist = Math.max(3.35 / 2 / Math.tan(vf / 2), 2.35 / 2 / (Math.tan(vf / 2) * (w / h)));
      camera.position.set(0, 1.17 + dist * .235, dist * .97); camera.lookAt(0, 1.12, 0);
    }, now => { // work in progress comes in steps, so it rests only a second after the last one
      if (value !== was) { was = value; fed = now; } return busy || drag || now - fed < 1300 || Math.abs(lv) > .004 || pulse > .01 || Math.hypot(vx, vz) > .03 || Math.hypot(wx, wz) > .12;
    });
    S.fog = U.tFog.value; api.advance = S.advance; api.resume = S.resume;
    return S;
  }
}
