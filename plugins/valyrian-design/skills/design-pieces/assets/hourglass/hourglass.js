/**
 * Hourglass: a duration slider you tilt.
 *
 * The trick: the sand is not a particle system and not a mesh. Each bulb stores a
 * surface (a plane that rides with the glass until it is steeper than sand can
 * stand, plus a cone where the stream lands or drains). A volume solver keeps the
 * amount exact, and a fragment shader on the inner wall walks through the hollow
 * bulb until it meets that surface. Glass is a second pass that bends the first.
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
/* ---------- the glass and the sand ---------- */

// Interior profile of the blown glass: radius at height |y| (0 = neck, 1 = cap).
// The same formula lives in GLSL and in JS, so the solver and the picture agree.
const PROFILE_GLSL = /* glsl */`
float inner(float y){ float t = min(abs(y),1.), u = t<.6 ? (.6-t)/.6 : (t-.6)/.44;
  return .021+.48*pow(max(1.-pow(u,2.2),0.), t<.6 ? 1.5 : .5); }`;
const inner = y => { const t = Math.min(Math.abs(y), 1), u = t < .6 ? (.6 - t) / .6 : (t - .6) / .44; return .021 + .48 * Math.pow(Math.max(1 - u ** 2.2, 0), t < .6 ? 1.5 : .5); };
const REPOSE = .56;                       // angle of repose of dry sand, about 32 degrees
const SLOPE = Math.tan(REPOSE);

const ENV = /* glsl */`
float lightBox(vec3 d, vec3 c, vec2 half_, float edge){
  vec3 f = normalize(c), r = normalize(cross(vec3(0,1,0),f)), u = cross(f,r); float k = dot(d,f); if(k<=.01) return 0.;
  vec3 q = d*(dot(c,c)/ (k*length(c))); vec2 a = half_-abs(vec2(dot(q,r),dot(q,u)));
  return smoothstep(0.,edge,a.x)*smoothstep(0.,edge,a.y); }
vec3 envLight(vec3 d){
  vec3 c = mix(vec3(.010,.013,.013), vec3(.030,.040,.041), smoothstep(-.4,.9,d.y));
  float key = lightBox(d, vec3(-3.,2.2,2.5), vec2(1.25,1.9), .22);
  c += key*vec3(7.4,6.9,6.1);
  c += lightBox(d, vec3(3.4,1.,-1.5), vec2(.42,2.6), .16)*vec3(6.2,7.6,8.6);          // cool strip, back right
  c += lightBox(d, vec3(-3.2,.7,-2.4), vec2(.3,2.2), .16)*vec3(3.2,3.4,3.6);          // thin strip, back left
  c += lightBox(d, vec3(2.7,-.3,3.), vec2(.42,.55), .4)*vec3(5.6,2.7,.95);            // warm practical, low right
  c += lightBox(d, vec3(0.,4.,.4), vec2(1.5,.8), .8)*vec3(1.1,1.05,1.);               // overhead bounce
  return c; }`;

const SAND_VERT = /* glsl */`varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

// Drawn on the inner wall of the glass. Every pixel walks a ray through the hollow
// interior until it meets sand or leaves through the far wall.
const SAND_FRAG = /* glsl */`
varying vec3 vP;
uniform vec3 uEye, uDown, uKey, uRim, uWarm;
uniform vec3 uNorm[2];      // surface plane normal per bulb (0 = local top bulb)
uniform vec4 uFill[2];      // plane offset, crater(-)/heap(+) slope, cone radius, amount
uniform float uTime, uStreamW, uStreamL, uFlowT, uSlide[2];
${PROFILE_GLSL}
${NOISE_GLSL}
float sand(vec3 p){           // < 0 inside the sand
  int b = p.y>0. ? 0 : 1; vec4 f = uFill[b]; if(f.w<=0.) return 1.;
  float along = dot(p,uDown); float rho = length(p-uDown*along);
  float k = .035, x = f.z-rho; float cone = .5*(x+sqrt(x*x+k*k));     // smooth max(0, radius - rho)
  return dot(p,uNorm[b]) - f.x - f.y*cone; }
vec3 sandN(vec3 p){ vec2 e = vec2(.006,-.006);
  return normalize(e.xyy*sand(p+e.xyy)+e.yyx*sand(p+e.yyx)+e.yxy*sand(p+e.yxy)+e.xxx*sand(p+e.xxx)); }
// nearest grain: a rounded pebble per cell. xyz = which way its surface faces, w = its identity
vec4 grain(vec3 x, float roll){ vec3 b = floor(x-.5); float best = 9.; vec4 o = vec4(0.);
  for(int i=0;i<8;i++){ vec3 c = b+vec3(i&1,(i>>1)&1,i>>2); float h = h31(c+.31); c += floor(roll*16.+h)*17.*step(.001,roll); vec3 k = c-floor(roll*16.+h)*17.*step(.001,roll);
    vec3 d = x-(k+.5+(vec3(h31(c+1.),h31(c+2.),h31(c+3.))-.5)*.8); float l = dot(d,d)*(.8+.5*h); if(l<best){ best = l; o = vec4(d,h31(c+4.)); } }
  o.xyz = normalize(o.xyz+1e-4); return o; }
vec3 shade(vec3 p, vec3 n, vec3 v, float wall, float px){
  int b = p.y>0. ? 0 : 1;
  vec3 q = p; float roll = wall<.5 ? uSlide[b] : 0.;                    // rolling surface: grains trade places one by one
  vec4 G = grain(q*150., roll), H = grain(q*112.+5., roll);
  // Two sizes of grain, faded out where a grain is smaller than a pixel.
  float g1 = G.w, g2 = H.w, g3 = vnoise(q*38.);
  float s1 = clamp(1.25-px*110.,.25,1.), s2 = clamp(1.4-px*70.,.35,1.);
  vec3 jit = G.xyz*.62;
  n = normalize(n + jit*mix(.85,.42,wall)*s1 + (vec3(vnoise(q*30.),vnoise(q*30.+9.),vnoise(q*30.+17.))-.5)*.35);
  vec3 col = mix(vec3(.50,.315,.150), vec3(.72,.52,.30), g1*s1+.5*(1.-s1));
  col = mix(col, vec3(.25,.12,.055), smoothstep(.86,.97,g2)*.75*s2);      // dark garnet grains
  col = mix(col, vec3(.95,.88,.76), smoothstep(.90,.98,1.-g2)*.7*s2);      // quartz
  col *= .84+.3*g3;
  float occ = 1.; if(wall<.5){ for(int i=1;i<6;i++){ float t = float(i)*.035; occ -= max(0.,t*.35-sand(p+uKey*t))*2.2; } occ = clamp(occ,.18,1.); }
  float rim = inner(p.y)-length(p.xz); float corner = wall>.5 ? 1. : mix(.55,1.,smoothstep(0.,.07,rim));
  float cap = smoothstep(1.,.86,abs(p.y))*.6+.4;
  float kd = max(dot(n,uKey)*.8+.2,0.)*occ, rd = max(dot(n,uRim)*.85+.15,0.), wd = max(dot(n,uWarm),0.);
  vec3 li = vec3(2.15,1.98,1.72)*kd + vec3(.50,.62,.70)*rd + vec3(.62,.29,.10)*wd + vec3(.055,.062,.062);
  vec3 c = col*li*corner*cap; if(wall>.5) c *= .80;
  // A few flat quartz faces flash as mirrors.
  vec3 fn = normalize(jit+.2*n); float fl = pow(max(dot(reflect(-v,fn),uKey),0.),40.);
  c += fl*vec3(2.2,2.,1.7)*step(.93,g1)*s1*occ*.5;
  return c; }
void main(){
  vec3 rd = normalize(vP-uEye), p = vP; float px = length(fwidth(vP))*.7;
  vec3 col = vec3(0.); float a = 0.; float dist = length(vP-uEye);
  // sand resting against the glass
  if(sand(p)<0.){ vec3 n = normalize(vec3(p.x,-.4*p.y,p.z)); col = shade(p,n,-rd,1.,px); a = 1.; }
  else {
    // chord length through the bulb, then a fixed march and a bisection
    float t = 0., hit = -1.; const float ST = .034;
    float d0 = sand(p);
    for(int i=0;i<34;i++){ t += ST; vec3 q = p+rd*t; float r = length(q.xz);
      if(abs(q.y)>1.||r>inner(q.y)+.004) break;
      float d = sand(q); if(d<0.){ float lo=t-ST, hi=t; for(int j=0;j<7;j++){ float m=.5*(lo+hi); if(sand(p+rd*m)<0.) hi=m; else lo=m; } hit = hi; break; } }
    float tEnd = hit>0. ? hit : t;
    if(hit>0.){ vec3 q = p+rd*hit; col = shade(q,sandN(q),-rd,0.,px); a = 1.; }
    // the falling thread of sand: closest approach of the ray to the line of fall
    if(uStreamW>0.){
      float b = dot(rd,uDown); vec3 w = p; float d = dot(rd,w), e = dot(uDown,w), den = 1.-b*b;
      float tr = (b*e-d)/max(den,1e-4), sl = (e-b*d)/max(den,1e-4);
      if(tr>0.&&tr<tEnd+.03&&sl>-.03&&sl<uStreamL){
        vec3 c = p+rd*tr-uDown*sl; float r = length(c);
        float fall = sqrt(sl+.03)*3.2 - uFlowT;                    // grains accelerate as they drop
        float w0 = uStreamW*(1.+.35*vnoise(vec3(fall*9.,0.,1.)))*mix(1.25,.82,smoothstep(0.,.25,sl));
        float side = dot(c,normalize(cross(uDown,rd)));
        float gr = h31(vec3(floor(side*170.),floor(fall*70.),3.)), gap = mix(1.,smoothstep(.12,.5,gr),smoothstep(.0,.5,sl)*.7);
        float cov = smoothstep(w0,w0*.35,r)*gap;
        float stray = step(.985,h31(vec3(floor(side*150.),floor(fall*42.),9.)))*smoothstep(w0*3.2,w0,r); 
        cov = max(cov,stray*.8);
        float lit = .55+.6*clamp(-side/w0*.8+.45,0.,1.);
        vec3 sc = mix(vec3(.62,.41,.21),vec3(.95,.76,.50),gr)*lit*1.35;
        col = mix(col*a,sc,cov); a = max(a,cov); if(a>0.) col /= mix(1.,a,step(a,.999)); } }
  }
  if(a<.01) discard;
  gl_FragColor = vec4(col,a);
}`;

const GLASS_VERT = /* glsl */`varying vec3 vW, vN, vO;
void main(){ vO = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*w; }`;

// Thin blown glass: nothing much happens face on; toward the edge the wall gets
// optically thick, so it bends what is behind, tints it, and turns into a mirror.
const GLASS_FRAG = /* glsl */`
varying vec3 vW, vN, vO;
uniform sampler2D tBehind, tDepth; uniform vec2 uRes; uniform float uBack;
${ENV}
${NOISE_GLSL}
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  if(texture2D(tDepth,uv).r < gl_FragCoord.z-.00002) discard;
  vec3 V = normalize(cameraPosition-vW), N = normalize(vN); if(!gl_FrontFacing) N = -N;
  vec3 wob = vec3(vnoise(vO*4.5),vnoise(vO*4.5+11.),vnoise(vO*4.5+23.))-.5;           // hand-blown waviness
  N = normalize(N+wob*.075);
  float nv = clamp(dot(N,V),0.,1.), F = .04+.96*pow(1.-nv,5.);
  vec3 R = reflect(-V,N); vec3 N2 = normalize(N+wob.yzx*.12); vec3 R2 = reflect(-V,N2);
  float neck = smoothstep(.22,.0,abs(vO.y));
  if(uBack>.5){ // far wall: faint reflections only
    gl_FragColor = vec4(envLight(R)*F*.75, .10*pow(1.-nv,2.)); return; }
  vec3 Nv = normalize(mat3(viewMatrix)*N);
  float edge = pow(1.-nv,2.6);
  vec2 bend = -Nv.xy*(edge*.085+neck*.02*(1.-nv))*vec2(uRes.y/uRes.x,1.);
  vec3 behind = vec3(texture2D(tBehind,uv+bend*.97).r,texture2D(tBehind,uv+bend).g,texture2D(tBehind,uv+bend*1.03).b);
  float path = .045/max(nv,.13);
  vec3 tint = exp(-path*vec3(1.7,.75,1.05));
  float dark = mix(1.,.42,smoothstep(.62,.97,1.-nv));                                 // total internal reflection band
  vec3 refl = envLight(R)*F + envLight(R2)*F*(1.-F)*.8;
  // light carried inside the wall, seen where it is thick
  vec3 carried = vec3(.13,.19,.18)*pow(1.-nv,4.)*(.7+.6*N.y+.5*abs(N.x));
  vec3 c = behind*tint*dark*(1.-F) + refl + carried;
  // seeds: tiny trapped air bubbles
  vec3 cell = floor(vO*17.), fr = fract(vO*17.)-.5; float s = h31(cell);
  if(s>.985){ float r = length(fr-(vec3(h31(cell+3.),h31(cell+5.),h31(cell+7.))-.5)*.4); c += smoothstep(.10,.07,r)*smoothstep(.03,.08,r)*vec3(.35)+smoothstep(.05,.02,r)*.12; }
  gl_FragColor = vec4(c,1.);
}`;

const WALNUT = /* glsl */`
  vec3 q = p*vec3(1.,3.2,1.); q.x += 5.; float wav = fbm(q*vec3(.9,1.6,1.6))*1.1;
  float ring = length(vec2(q.y*.9+.7,q.z+.45)+wav*.32)*8.5; float r = fract(ring); r = smoothstep(0.,.72,r)*smoothstep(1.,.86,r);
  float fib = vnoise(vec3(q.x*7.,q.y*70.,q.z*70.)), pore = smoothstep(.72,.9,vnoise(vec3(q.x*16.,q.y*190.,q.z*190.)));
  albedo = mix(vec3(.042,.016,.0075), vec3(.235,.098,.040), r*.62+fib*.38); albedo *= .72+.55*fbm(q*2.);
  albedo *= 1.-.45*pore; rough = .36+.22*fib+.25*pore; bump = -.0009*pore+.0005*fib;`;

const BRASS = /* glsl */`
  float cloud = fbm(p*3.7+2.), fine = vnoise(p*42.), tar = smoothstep(.50,.78,fbm(p*6.3+9.));
  float sc = smoothstep(.955,.985,vnoise(vec3(p.x*9.+p.y*3.,p.y*160.,p.z*9.)))+smoothstep(.965,.99,vnoise(vec3(p.x*120.,p.y*7.,p.z*120.)));
  albedo = mix(vec3(.86,.59,.255), vec3(.70,.42,.155), cloud); albedo = mix(albedo, vec3(.27,.155,.07), tar*.62);
  rough = .15+.16*cloud+.09*fine+.26*tar+.12*sc; bump = .0006*fine-.0009*sc;`;

const lathe = (pts, seg = 96) => {
  // round every corner: a hard profile edge never catches light
  const out = [];
  pts.forEach((p, i) => {
    const [x, y, r = 0] = p; if (!r || i === 0 || i === pts.length - 1) return out.push(new THREE.Vector2(x, y));
    const P = new THREE.Vector2(x, y), A = new THREE.Vector2(pts[i - 1][0], pts[i - 1][1]), B = new THREE.Vector2(pts[i + 1][0], pts[i + 1][1]);
    const a = P.clone().add(A.sub(P).setLength(Math.min(r, A.length() * .49))), b = P.clone().add(B.sub(P).setLength(Math.min(r, B.length() * .49)));
    for (let k = 0; k <= 5; k++) { const t = k / 5; out.push(new THREE.Vector2((1 - t) ** 2 * a.x + 2 * t * (1 - t) * P.x + t * t * b.x, (1 - t) ** 2 * a.y + 2 * t * (1 - t) * P.y + t * t * b.y)); }
  });
  return new THREE.LatheGeometry(out, seg);
};

/** Sand in one bulb. Keeps volume exactly by choosing the plane height that covers the right share of sample points. */
class Bed {
  constructor(sign) {
    this.sign = sign; this.lean = 0; this.cone = 0; this.dir = 0; this.slide = 0; this.offset = 0; this.nx = 0; this.ny = 1;
    const N = 2600, pts = []; let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    while (pts.length < N * 3) { const x = rnd() - .5, z = rnd() - .5, y = rnd(), r = inner(y) / .51 * .5; if (x * x + z * z < r * r) pts.push(x * 1.02, y * sign, z * 1.02); }
    this.pts = new Float32Array(pts); this.key = new Float32Array(N); this.N = N;
  }
  /** lean: angle of the surface away from level. It rides with the glass until it is too steep, then avalanches. */
  tilt(dAngle, dt) {
    this.lean += dAngle;
    const over = Math.abs(this.lean) - REPOSE;
    let moved = 0;
    if (over > 0) { moved = Math.min(over + .12, (over * 9 + 1.6) * dt); this.lean -= Math.sign(this.lean) * moved; this.slide += moved * .5; }
    if (dAngle) this.cone *= Math.exp(-Math.abs(dAngle) * 5);
    return moved;
  }
  solve(amount, dx, dy, theta) {
    // normal of the surface in the glass's own frame
    const a = this.lean - theta; this.nx = -Math.sin(a); this.ny = Math.cos(a);
    if (amount <= .0004) { this.empty = true; return; } this.empty = false;
    const slope = this.dir * Math.max(0, Math.tan(Math.max(0, REPOSE - Math.abs(this.lean) * .9)));
    this.slope = slope;
    const { pts, key, N } = this, k2 = .035 * .035; let lo = 9, hi = -9;
    for (let i = 0; i < N; i++) {
      const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2], al = x * dx + y * dy, rx = x - dx * al, ry = y - dy * al;
      const q = this.cone - Math.sqrt(rx * rx + ry * ry + z * z);
      const v = x * this.nx + y * this.ny - slope * .5 * (q + Math.sqrt(q * q + k2)); key[i] = v; if (v < lo) lo = v; if (v > hi) hi = v;
    }
    const want = amount * N; lo -= .02; hi += .001;
    for (let j = 0; j < 13; j++) { const m = (lo + hi) / 2; let n = 0; for (let i = 0; i < N; i++) if (key[i] < m) n++; if (n < want) lo = m; else hi = m; }
    this.offset = (lo + hi) / 2;
  }
  height(x, y, dx, dy) { const al = x * dx + y * dy, rx = x - dx * al, ry = y - dy * al, q = this.cone - Math.hypot(rx, ry);
    return this.empty ? 1 : x * this.nx + y * this.ny - this.offset - this.slope * .5 * (q + Math.sqrt(q * q + .001225)); }
}

/* ---------- the control ---------- */

const CSS = `
.hg{position:relative;overflow:hidden;touch-action:pan-y;-webkit-user-select:none;user-select:none;background:#0b100f center/cover no-repeat;color:#e6d3ac;font-family:inherit}
.hg-grab{position:absolute;left:50%;top:6%;width:min(74%,64vh);height:72%;transform:translateX(-50%);border-radius:50%;cursor:grab;outline:none;touch-action:none}
.hg-grab:active{cursor:grabbing}
.hg-bar{position:absolute;left:50%;bottom:clamp(14px,3.6%,34px);transform:translateX(-50%);display:flex;align-items:center;gap:18px}
.hg-time{min-width:5.2ch;text-align:right;font-size:clamp(22px,3.4vh,32px);line-height:1;font-variant-numeric:tabular-nums lining-nums;letter-spacing:.02em;text-shadow:0 1px 0 var(--hg-halo,#000)}
.hg-play{min-width:92px;min-height:44px;padding:0 20px;border:1px solid #c79a4c88;border-radius:3px;cursor:pointer;font:inherit;font-size:17px;color:#f0d9a6;background:#0a0f0ecc}
.hg-play:hover{background:#c79a4c;color:#1a1208}.hg-play:active{background:#e2bb70;color:#1a1208}
.hg-play:focus-visible{outline:2px solid #ffe2a0;outline-offset:4px}
.hg-grab:focus-visible~.hg-bar .hg-time{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:7px}
.hg-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

const minutesText = n => `${n} minute${n === 1 ? '' : 's'}`;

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
 * Hourglass duration slider.
 * options: { value=10, min=1, max=60, step=1, label='Duration', speed=1, autostart=true, fallback='./still.webp' }
 * events:  input {value}, change {value}, start, pause, tick {remaining}, complete
 */
export function mount(element, options = {}) {
  const o = { value: 10, min: 1, max: 60, step: 1, label: 'Duration', speed: 1, autostart: true, fallback: new URL('./still.webp', import.meta.url).href, ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clampV = v => Math.min(o.max, Math.max(o.min, Math.round(v / o.step) * o.step));
  const emit = (name, detail) => element.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));

  // a stage colour of the caller's own: the dark set gives way to a plain sweep of that colour, with the live shadow
  const own = colour(options.stage), before = [element.style.background, element.style.color]; let unfade = () => {};
  if (own) { element.style.background = hex(own); element.style.color = ink(own, '#e6d3ac'); element.style.setProperty('--hg-halo', 'transparent'); }
  if (o.edge === 'fade') element.style.background = 'transparent';
  element.classList.add('hg');
  const css = document.createElement('style'); css.textContent = CSS;
  const grab = document.createElement('div'); grab.className = 'hg-grab';
  const bar = document.createElement('div'); bar.className = 'hg-bar';
  bar.innerHTML = '<span class="hg-time" role="timer" aria-live="off"></span><button type="button" class="hg-play"></button>';
  const live = document.createElement('div'); live.className = 'hg-sr'; live.setAttribute('role', 'status');
  const [time, play] = bar.children;
  const at = (k, v) => grab.setAttribute(k, v);
  at('role', 'slider'); at('tabindex', '0'); at('aria-label', o.label); at('aria-valuemin', o.min); at('aria-valuemax', o.max);
  element.append(css, grab, bar, live);

  // ---- state. `sand` is the share of all sand in local bulb A (+y). Upright means A is on top.
  const angleOf = v => 2.62 * Math.pow(v / o.max, .45);               // fine control for short times
  const valueOf = a => o.max * Math.pow(Math.max(0, a) / 2.62, 1 / .45);
  let value = clampV(o.value), remaining = value * 60, mode = 'idle';    // idle | setting | running | paused | done
  let theta = 0, omega = 0, target = 0, side = 1, sand = value / o.max, sandGoal = sand, flow = 0;
  let settle = 0, focus = 0, focusGoal = 0, glint = 0, pointer = null, pendingRun = false, lastTick = -1;

  function describe() {
    const s = Math.ceil(remaining - 1e-6), shown = mode === 'setting' || mode === 'idle' ? value * 60 : s;
    const txt = `${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, '0')}`;
    if (time.textContent !== txt) time.textContent = txt;
    const label = mode === 'running' ? 'Pause' : 'Start'; if (play.textContent !== label) play.textContent = label;
    at('aria-valuenow', value);
    at('aria-valuetext', minutesText(value) + (mode === 'running' ? ', running' : mode === 'paused' ? ', paused' : ''));
  }
  function setValue(v, { silent } = {}) { v = clampV(v); if (v !== value) { value = v; if (!silent) emit('input', { value }); } remaining = value * 60; describe(); }

  function start() {
    if (mode === 'running') return;
    if (mode === 'done' || remaining <= 0) { remaining = value * 60; sandGoal = value / o.max; }
    mode = 'running'; target = 0; settle = 0; pendingRun = false; live.textContent = `${minutesText(Math.max(1, Math.ceil(remaining / 60)))}, running`; describe(); emit('start', { value, remaining });
  }
  // Pausing lays the glass on its side, which is how you really stop sand.
  function pause() { if (mode !== 'running') return; mode = 'paused'; target = side * Math.PI / 2; live.textContent = 'Paused'; describe(); emit('pause', { remaining }); }
  function finish() { mode = 'done'; remaining = 0; glint = 1; omega += calm.matches ? 0 : .55 * side; live.textContent = 'Time is up'; describe(); emit('complete', { value }); }

  // ---- input
  const centre = () => { const r = grab.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .5]; };
  const polar = e => { const [x, y] = centre(); return Math.atan2(e.clientX - x, -(e.clientY - y)); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function down(e) { if (e.button) return; grab.setPointerCapture(e.pointerId); pointer = { id: e.pointerId, last: polar(e), a: theta, moved: 0, x: e.clientX, y: e.clientY }; }
  function move(e) {
    if (!pointer || e.pointerId !== pointer.id) return;
    const now = polar(e), [cx, cy] = centre(), r = Math.hypot(e.clientX - cx, e.clientY - cy);
    // near the axis the angle is meaningless, so fall back to sideways travel
    const d = r > 46 ? wrap(now - pointer.last) : (e.clientX - pointer.x) * .012;
    pointer.last = now; pointer.x = e.clientX; pointer.y = e.clientY; pointer.a -= d; pointer.moved += Math.abs(d);
    if (pointer.moved < .03) return;
    const lim = 2.62, m = Math.abs(pointer.a); target = m > lim ? Math.sign(pointer.a) * (lim + .22 * (1 - Math.exp(-(m - lim) * 2))) : pointer.a;
    side = Math.sign(pointer.a) || side; mode = 'setting'; pendingRun = false;
    setValue(valueOf(Math.min(m, lim))); sandGoal = value / o.max;
  }
  function up(e) {
    if (!pointer || e.pointerId !== pointer.id) return; const moved = pointer.moved; pointer = null;
    if (moved < .03) return; emit('change', { value }); o.autostart ? start() : (mode = 'idle', target = 0, describe());
  }
  function key(e) {
    const big = Math.max(o.step, Math.round(o.max / 12)); let v = value;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') v += o.step; else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') v -= o.step;
    else if (e.key === 'PageUp') v += big; else if (e.key === 'PageDown') v -= big; else if (e.key === 'Home') v = o.min; else if (e.key === 'End') v = o.max;
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); mode === 'running' ? pause() : start(); return; } else return;
    e.preventDefault(); mode = 'setting'; setValue(v); sandGoal = value / o.max; target = side * angleOf(value); settle = 1.1; pendingRun = o.autostart; describe();
  }
  grab.addEventListener('pointerdown', down); grab.addEventListener('pointermove', move); grab.addEventListener('pointerup', up); grab.addEventListener('pointercancel', up); grab.addEventListener('keydown', key);
  grab.addEventListener('focus', () => { focusGoal = grab.matches(':focus-visible') ? 1 : 0; }); grab.addEventListener('blur', () => { focusGoal = 0; });
  play.addEventListener('click', () => (mode === 'running' ? pause() : start()));

  // ---- the clock runs on real time, so a hidden tab does not lose minutes
  let clockLast = performance.now(), manual = false;
  function clock(sec) {
    if (mode !== 'running') return;
    remaining = Math.max(0, remaining - sec * o.speed);
    const s = Math.ceil(remaining); if (s !== lastTick) { lastTick = s; describe(); emit('tick', { remaining }); if (s > 0 && s % 300 === 0) live.textContent = `${minutesText(s / 60)} left`; }
    if (remaining <= 0) finish();
  }
  const timer = setInterval(() => { const n = performance.now(); if (!manual) clock((n - clockLast) / 1000); clockLast = n; }, 100);
  describe();

  const api = {
    get value() { return value; }, set value(v) { setValue(v, { silent: true }); sandGoal = value / o.max; if (mode !== 'running') mode = 'idle'; },
    get remaining() { return remaining; }, get state() { return mode; }, start, pause,
    destroy() { clearInterval(timer); studio?.destroy(); [css, grab, bar, live].forEach(n => n.remove()); element.classList.remove('hg'); element.style.backgroundImage = ''; unfade(); [element.style.background, element.style.color] = before; element.style.removeProperty('--hg-halo'); },
  };

  let studio = null;
  try { studio = build(); } catch (err) { console.warn('hourglass: no WebGL, showing the still', err); [element.style.background, element.style.color] = before; element.style.backgroundImage = `url("${o.fallback}")`; }
  return api;

  /* ---------- the object ---------- */
  function build() {
    const camera = new THREE.PerspectiveCamera(24, 1, .5, 40);
    const S = createStudio(element, { envGLSL: ENV, camera, lost: away => { element.style.backgroundImage = away ? `url("${o.fallback}")` : ''; }, exposure: 1.02, bloom: .34, threshold: own ? 8 : 1.5, vignette: own ? 0 : .62 });
    if (o.edge === 'fade') unfade = fade(S.canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .05, bottom: .035 } : { wide: true, x: .14, y: .1, bottom: .05 });
    const { scene, glass, shared, renderer } = S;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
    const PIVOT = 1.66;

    // light: big softbox upper left (env + shadowing key), strip rim back right, warm practical low right
    const keyDir = new THREE.Vector3(-3, 3.5, 2.7).normalize(), rimDir = new THREE.Vector3(3.4, 1.2, -1.5).normalize(), warmDir = new THREE.Vector3(2.7, -.1, 3).normalize();
    const lamp = new THREE.DirectionalLight(0xfff0dc, 1.7); lamp.position.copy(keyDir).multiplyScalar(8).add(new THREE.Vector3(0, 1.2, 0)); lamp.target.position.set(0, 1.2, 0);
    lamp.castShadow = true; lamp.shadow.mapSize.set(1536, 1536); Object.assign(lamp.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 2, far: 16 }); lamp.shadow.radius = 11; lamp.shadow.blurSamples = 14; lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .015;
    scene.add(lamp, lamp.target); scene.environmentIntensity = .95;

    const walnut = solid({ roughness: .4, metalness: 0, clearcoat: .8, clearcoatRoughness: .12 }, WALNUT);
    const brass = solid({ roughness: .25, metalness: 1 }, BRASS);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };

    // ground: one sweep of dark plaster, lit in a pool, fading into the stage colour
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), solid({ roughness: .62, metalness: 0, transparent: true }, `
      float r = length(p.xy-vec2(-.1,.2)); float n = fbm(vec3(p.xy*2.2,1.)), f = vnoise(vec3(p.xy*46.,2.));
      albedo = vec3(.090,.118,.108)*(.7+.6*n)*(.92+.16*f)*mix(.16,1.,exp(-r*r*.16)); rough = .42+.35*n; bump = .0012*f+.003*n;
      gAlpha = smoothstep(4.6,2.2,p.y)*smoothstep(9.,4.,abs(p.x));`));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; if (own) floor.material = new THREE.ShadowMaterial({ color: 0x000000, opacity: .42, transparent: true }); if (own) floor.material.onBeforeCompile = s => { s.uniforms.uRes = shared.uRes; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec2 uRes;\nvoid main() {').replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.a *= smoothstep(0., .08, min(gl_FragCoord.x, uRes.x - gl_FragCoord.x) / uRes.x);'); }; scene.add(floor);    // on a plain sweep the shadow leaves before the edge does
    scene.background = own ? new THREE.Color(...unfilmAces(own, 1.02)) : new THREE.Color(0x040706);
    // backdrop glow behind the object, so the glass has something to bend
    const back = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), new THREE.ShaderMaterial({ depthWrite: false, fog: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vUv; ${NOISE_GLSL} void main(){ vec2 q = (vUv-vec2(.51,.40))*vec2(24.,12.); float g = exp(-dot(q*vec2(.30,.40),q*vec2(.30,.40)));
        vec3 c = mix(vec3(.0035,.0060,.0056), vec3(.050,.082,.076), g); c *= .92+.16*fbm(vec3(q*.8,3.)); gl_FragColor = vec4(c,1.); }` }));
    back.position.set(0, 4.2, -5.4); if (!own) scene.add(back);
    else { // on a plain sweep the foot needs its own shade where it touches
      const contact = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 vQ; void main(){ vQ = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vQ; void main(){ float r = length(vQ.xz); gl_FragColor = vec4(0.,0.,0., .55*exp(-max(r-.78,0.)/.09) + .12*exp(-max(r-.78,0.)/.4)); }' }));
      contact.position.set(0, .003, -.62); scene.add(contact); }

    // stand: walnut foot and column behind the glass, brass pivot
    const stand = new THREE.Group(); scene.add(stand);
    add(stand, lathe([[0, 0], [.80, 0, .02], [.80, .055, .025], [.74, .075, .02], [.70, .13, .04], [.20, .17, .06], [.13, .26, .05], [0, .26]], 128), walnut, 0, 0, -.62);
    add(stand, lathe([[.0, .16], [.155, .16, .015], [.155, .215, .02], [.10, .235, .02], [.10, .26, .01], [0, .26]]), brass, 0, .03, -.80);
    add(stand, lathe([[.075, .2], [.098, .42, .1], [.062, .72, .1], [.082, .80, .03], [.052, .86, .03], [.070, 1.1, .2], [.055, 1.42, .05], [.09, 1.47, .02], [.09, 1.52, .02], [0, 1.53]]), walnut, 0, 0, -.80);
    const boss = add(stand, lathe([[0, 0], [.135, 0, .02], [.135, .10, .025], [.085, .13, .02], [.085, .2, .01], [0, .2]]), brass, 0, PIVOT, -.88); boss.rotation.x = Math.PI / 2;

    // the turning part
    const spin = new THREE.Group(); spin.position.set(0, PIVOT, 0); scene.add(spin);
    const plate = [[0, 1.012], [.34, 1.012, .01], [.36, 1.035, .01], [.62, 1.035, .02], [.70, 1.06, .03], [.745, 1.10, .03], [.745, 1.135, .025], [.70, 1.155, .02], [.675, 1.195, .035], [.40, 1.215, .05], [.37, 1.20, .02], [0, 1.20]];
    const cap = [[0, 1.19], [.29, 1.19, .01], [.30, 1.222, .015], [.22, 1.238, .02], [.10, 1.246, .04], [.085, 1.272, .02], [0, 1.284]];
    const collar = [[.40, 1.018], [.41, .995, .01], [.385, .975, .015], [.378, .945, .012], [.352, .925, .012], [.325, .935]];
    const post = [[0, -1.05], [.066, -1.05, .012], [.066, -.985, .015], [.036, -.965, .015], [.032, -.90, .01], [.052, -.86, .03], [.030, -.80, .02], [.036, -.5, .2], [.030, -.12, .1], [.050, -.085, .02], [.050, .085, .02], [.030, .12, .1], [.036, .5, .2], [.030, .80, .02], [.052, .86, .03], [.032, .90, .01], [.036, .965, .015], [.066, .985, .015], [.066, 1.05, .012], [0, 1.05]];
    for (const f of [1, -1]) { const end = new THREE.Group(); end.rotation.x = f > 0 ? 0 : Math.PI; spin.add(end); add(end, lathe(plate, 160), walnut); add(end, lathe(cap, 128), brass); add(end, lathe(collar, 128), brass);
      for (const k of POSTS) { const n = add(end, new THREE.SphereGeometry(.034, 24, 16), brass, Math.cos(k) * .615, 1.196, Math.sin(k) * .615); n.scale.y = .8; } }
    const postGeo = lathe(post, 40); for (const k of POSTS) add(spin, postGeo, brass, Math.cos(k) * .615, 0, Math.sin(k) * .615);
    const arc = add(spin, new THREE.TorusGeometry(.615, .026, 20, 90, Math.PI + 1.0), brass); arc.rotation.x = -Math.PI / 2; arc.rotation.z = -.5;
    const hub = add(spin, lathe([[0, 0], [.10, 0, .02], [.10, .05, .02], [.06, .07, .01], [.06, .12], [0, .12]]), brass, 0, 0, -.60); hub.rotation.x = -Math.PI / 2;
    // brass thread bound round the neck, where the two bulbs are joined
    for (const y of [-.021, 0, .021]) add(spin, new THREE.TorusGeometry(.052, .0125, 14, 48), brass, 0, y).rotation.x = Math.PI / 2;

    // glass walls
    const wall = (off, seg = 128) => { const p = []; for (let i = 0; i <= 150; i++) { const y = -1 + i / 75; p.push(new THREE.Vector2(inner(y) + off * (1 + .5 * Math.exp(-y * y * 30)), y)); } return new THREE.LatheGeometry(p, seg); };
    const U = { uEye: { value: new THREE.Vector3() }, uDown: { value: new THREE.Vector3(0, -1, 0) }, uKey: { value: new THREE.Vector3() }, uRim: { value: new THREE.Vector3() }, uWarm: { value: new THREE.Vector3() },
      uNorm: { value: [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)] }, uFill: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uTime: shared.uTime, uStreamW: { value: 0 }, uStreamL: { value: 1 }, uFlowT: { value: 0 }, uSlide: { value: [0, 0] } };
    const inside = new THREE.Mesh(wall(0), new THREE.ShaderMaterial({ uniforms: U, vertexShader: SAND_VERT, fragmentShader: SAND_FRAG, transparent: true, depthWrite: false })); inside.renderOrder = 2; spin.add(inside);
    // sand and glass throw a softer shadow than wood: a screen-door proxy
    const ghost = new THREE.Mesh(wall(-.01, 48), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ghost.castShadow = true;
    ghost.customDepthMaterial = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ ivec2 p = ivec2(gl_FragCoord.xy); if(((p.x+p.y)&1)==0) discard; gl_FragColor = vec4(1.); }' }); spin.add(ghost);

    const spinGlass = new THREE.Group(); spinGlass.position.copy(spin.position); glass.add(spinGlass);
    const outer = wall(.02);
    const mk = (side_, back_) => new THREE.ShaderMaterial({ vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, side: side_, transparent: true, depthWrite: false, depthTest: false,
      blending: back_ ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...shared, uBack: { value: back_ } } });
    const far = new THREE.Mesh(outer, mk(THREE.BackSide, 1)), near = new THREE.Mesh(outer, mk(THREE.FrontSide, 0)); far.renderOrder = 1; near.renderOrder = 2; spinGlass.add(near);
    // the far wall belongs to what is seen *through* the near wall
    const farHolder = new THREE.Mesh(outer, new THREE.ShaderMaterial({ vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG.replace('if(texture2D(tDepth,uv).r < gl_FragCoord.z-.00002) discard;', ''), side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tBehind: { value: null }, tDepth: { value: null }, uRes: shared.uRes, uBack: { value: 1 } } })); farHolder.renderOrder = 1; spin.add(farHolder);

    // grains that jump where the stream lands
    const G = 150, gp = new Float32Array(G * 3).fill(99), gv = new Float32Array(G * 3), gl = new Float32Array(G); const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3));
    const grainMat = new THREE.PointsMaterial({ color: 0xe0b981, size: .0125, sizeAttenuation: true, transparent: true, opacity: .95, depthWrite: false }); const grains = new THREE.Points(gg, grainMat); grains.frustumCulled = false; grains.renderOrder = 3; scene.add(grains); let gi = 0;

    const beds = [new Bed(1), new Bed(-1)];
    beds[0].dir = -1; beds[1].dir = 1; beds[1].cone = .5;
    const inv = new THREE.Matrix4(), v3 = new THREE.Vector3(); let emitAcc = 0, prev = 0, wantFlow = 0;

    function step(dt) {
      // ---- body: a heavy pendulum on a spring; loose and slow while standing up, tight in the hand
      const held = !!pointer; const k = held ? 260 : calm.matches ? 90 : 46, c = held ? 27 : calm.matches ? 19 : 7.6;
      omega += (k * (target - theta) - c * omega) * dt; theta += omega * dt;
      if (settle > 0 && !held) { settle -= dt; if (settle <= 0) { emit('change', { value }); target = 0; if (pendingRun) start(); else { mode = 'idle'; describe(); } } }
      focus += (focusGoal - focus) * Math.min(1, dt * 9); glint *= Math.exp(-dt * .9);
      const idle = calm.matches ? 0 : Math.sin(shared.uTime.value * .8) * .0035; const th = theta + idle;
      const dTheta = theta - prev; prev = theta;

      // ---- sand: only so much fits through the neck
      if (mode === 'running' && Math.abs(theta) < .5) sandGoal = remaining / 60 / o.max;
      if (mode === 'done') sandGoal = 0;
      const gap = sandGoal - sand, fast = Math.abs(gap) > .004;
      const before = sand; sand += Math.sign(gap) * Math.min(Math.abs(gap), (fast ? .10 + Math.abs(gap) * 1.7 : 1) * dt);
      const rate = Math.abs(sand - before) / Math.max(dt, 1e-4);
      const running = mode === 'running' && remaining > 0 && Math.abs(theta) < .7;
      wantFlow = running ? .0125 : 0; if (fast && rate > .01) wantFlow = .014 + Math.min(.02, rate * .03);
      flow += (wantFlow - flow) * Math.min(1, dt * (wantFlow > flow ? 14 : 7));

      const dx = -Math.sin(th), dy = -Math.cos(th);                 // gravity in the glass's own frame
      const lower = dy < 0 ? 1 : 0, upper = 1 - lower;
      const amt = [sand, 1 - sand];
      beds[lower].dir = 1; beds[upper].dir = -1;
      const V = .335; // bulb volume, for how wide a heap of a given amount is
      beds.forEach((b, i) => { const moved = b.tilt(dTheta, dt);
        if (flow > .004) { const grown = Math.cbrt(3 * Math.max(amt[i], .002) * V / (Math.PI * SLOPE)); const goal = i === lower ? Math.max(.12, Math.min(.62, grown * 1.25)) : Math.min(.6, .10 + .55 * (1 - amt[i])); b.cone += (goal - b.cone) * Math.min(1, dt * (fast ? 5 : .7)); }
        if (flow > .004) b.lean *= Math.exp(-dt * .4);                       // the stream slowly evens a lopsided bed
        if (running && i === lower) b.slide += dt * .06;
        b.solve(amt[i] * FULL, dx, dy, th); U.uNorm.value[i].set(b.nx, b.ny, 0); U.uFill.value[i].set(b.offset, b.slope || 0, b.cone, b.empty ? 0 : 1); U.uSlide.value[i] = b.slide; });

      // where the thread lands
      let L = 1.05; for (let s = .02; s < 1.05; s += .012) if (beds[lower].height(dx * s, dy * s, dx, dy) < 0) { L = s; break; }
      U.uStreamW.value = flow > .003 ? flow : 0; U.uStreamL.value = L; U.uFlowT.value += dt * 5.2; U.uDown.value.set(dx, dy, 0);

      spin.rotation.z = spinGlass.rotation.z = th; spin.updateMatrixWorld(true);
      inv.copy(spin.matrixWorld).invert(); U.uEye.value.copy(camera.position).applyMatrix4(inv);
      U.uKey.value.copy(keyDir).transformDirection(inv); U.uRim.value.copy(rimDir).transformDirection(inv); U.uWarm.value.copy(warmDir).transformDirection(inv);

      // jumping grains, simulated in world space
      emitAcc += flow > .006 && !calm.matches ? dt * 90 : 0;
      while (emitAcc > 1) { emitAcc--; const j = gi = (gi + 1) % G; v3.set(dx * (L - .015), dy * (L - .015), 0).applyMatrix4(spin.matrixWorld); const a = Math.random() * 6.283, s = .12 + Math.random() * .26;
        gp[j * 3] = v3.x; gp[j * 3 + 1] = v3.y; gp[j * 3 + 2] = v3.z; gv[j * 3] = Math.cos(a) * s; gv[j * 3 + 1] = .25 + Math.random() * .5; gv[j * 3 + 2] = Math.sin(a) * s; gl[j] = .5; }
      for (let j = 0; j < G; j++) if (gl[j] > 0) { gl[j] -= dt; gv[j * 3 + 1] -= 4.2 * dt; for (let q = 0; q < 3; q++) gp[j * 3 + q] += gv[j * 3 + q] * dt;
        v3.set(gp[j * 3], gp[j * 3 + 1], gp[j * 3 + 2]).applyMatrix4(inv); const b = v3.y > 0 ? 0 : 1;
        if (gl[j] <= 0 || beds[b].height(v3.x, v3.y, dx, dy) < -.012 || Math.hypot(v3.x, v3.z) > inner(v3.y) - .01) { gl[j] = 0; gp[j * 3 + 1] = -99; } }
      gg.attributes.position.needsUpdate = true;

      // focus warms the brass; finishing gives it one slow gleam
      brass.emissive.setRGB(.55, .28, .07); brass.emissiveIntensity = focus * .2 + glint * .22;
    }
    S.start(step, (w, h) => {
      const a = w / h; const need = 3.35, wide = 2.95; const vf = 24 * Math.PI / 180; const dist = Math.max(need / 2 / Math.tan(vf / 2), wide / 2 / (Math.tan(vf / 2) * a));
      camera.position.set(.0, 2.05, dist + .4); camera.lookAt(0, 1.31, 0);
    }, () => pointer || settle > 0 || Math.abs(omega) > .02 || Math.abs(target - theta) > .01 || Math.abs(sandGoal - sand) > .004); // sand that runs by itself for minutes is at rest too
    const advance = S.advance; S.advance = s => { manual = true; const n = Math.max(1, Math.round(s * 60)); for (let i = 0; i < n; i++) { clock(s / n); } advance(s); };
    api.advance = S.advance; api.resume = () => { manual = false; clockLast = performance.now(); S.resume(); };
    for (let i = 0; i < 30; i++) step(1 / 60);
    return S;
  }
}
const POSTS = [.42, Math.PI - .42, Math.PI + .42, -.42];
const FULL = .80;   // all the sand fills four fifths of one bulb
