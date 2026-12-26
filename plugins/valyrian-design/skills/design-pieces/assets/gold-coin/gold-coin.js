/**
 * Gold coin: a two-way choice you flick into the air. One face is the sun, the other the moon.
 * It climbs, tumbles, lands on its rim, wobbles faster and faster and rings down flat.
 *
 *   const coin = mount(element, { value: 'sun', labels: { sun: 'Light', moon: 'Dark' }, label: 'Dark theme' });
 *   element.addEventListener('gold-coin:change', e => e.detail.value);   // at once, when it leaves the stone
 *   element.addEventListener('gold-coin:settle', e => e.detail.value);   // when it lies still
 *   coin.set('moon'); coin.toss(); coin.destroy();
 *
 * How it works, the parts that matter:
 *  1. Relief is a height field, sculpted in three dimensions and pressed flat, stored as a normal
 *     map with its hollows in the blue channel. Hollows hold dirt, high places are rubbed bright.
 *  2. Struck metal flows outwards under the die. The metal here is anisotropic along those lines,
 *     which makes the bow-tie of light that turns when a real coin is tilted.
 *  3. Landing is Euler's disc: the rim rolls, tilt dies away, and the wobble speeds up as one over
 *     the square root of the tilt. That is why it whirrs before it stops.
 *  4. The stone works out, per pixel, both the coin's shadow and the sunlight thrown off its face.
 */
import * as THREE from '../_shared/three.module.min.js';

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const url = f => new URL(f, import.meta.url).href;
const HALF = .085, SUN = new THREE.Vector3(-.70, .66, -.47).normalize(), PITCH = 57 * Math.PI / 180, DIST = 11.5, G = 17;

const NOISE = /* glsl */`
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float f2(vec2 p){ return .53*n2(p)+.27*n2(p*2.03+7.1)+.13*n2(p*4.1+3.7)+.07*n2(p*8.3+1.9); }`;

/* The courtyard the metal looks at: open sky behind, a white wall, dark leaves, warm stone below. */
const SKY = /* glsl */`
vec3 around(vec3 d){
  float up=d.y; vec3 c=mix(vec3(.62,.50,.37)*.62,vec3(.42,.47,.56)*.55,smoothstep(-.05,.22,up));
  c=mix(c,vec3(.24,.29,.40)*.62,smoothstep(.35,1.,up));
  float a=atan(d.x,-d.z);                                                  // 0 looks away from the viewer
  float wall=smoothstep(.62,.50,abs(a+.10))*smoothstep(.28,.42,up)*smoothstep(.985,.90,up);
  c+=vec3(1.,.93,.80)*wall*(2.5+1.4*smoothstep(.45,.9,up));
  float edge=smoothstep(.05,.0,abs(abs(a+.10)-.86))*step(.2,up); c*=1.-.6*edge;
  c+=vec3(1.,.90,.72)*1.6*smoothstep(.16,.08,abs(a-2.35))*smoothstep(.0,.2,up)*smoothstep(.95,.7,up);
  float leaf=smoothstep(.50,.62,f2(vec2(a*3.4+4.,up*6.)))*smoothstep(1.2,1.9,abs(a))*smoothstep(.0,.15,up)*smoothstep(.9,.6,up); c*=1.-.82*leaf;
  c+=vec3(1.,.90,.70)*26.*smoothstep(.988,.996,dot(d,normalize(vec3(-.70,.66,-.47))));
  return c;
}`;

const COIN = /* glsl */`
uniform vec3 uCc, uCn; uniform vec3 uSun;
/* the disc, seen from P towards the sun: x = how covered, y = height of the thing covering */
float coinShade(vec3 P){
  float dn=dot(uSun,uCn); vec3 c=uCc-P; float s=0.;
  float t=dot(c,uCn)/(abs(dn)<.02?.02:dn); vec3 q=P+uSun*t-uCc; float r=length(q), pen=.012+.055*max(t,0.);
  if(t>0.) s=smoothstep(1.+pen,1.-pen,r);
  // its thickness: the shadow of the rim
  vec3 ax=normalize(uCn-uSun*dn+1e-4); float side=length(cross(uSun,uCn));
  for(int i=0;i<2;i++){ float o=(float(i)*2.-1.)*${HALF.toFixed(3)}; t=dot(c+uCn*o,uCn)/(abs(dn)<.02?.02:dn); q=P+uSun*t-uCc-uCn*o; if(t>0.) s=max(s,smoothstep(1.+pen,1.-pen,length(q))); }
  return s;
}
float coinNear(vec3 P){ vec3 v=P-uCc; float h=dot(v,uCn), r=length(v-uCn*h); float d=length(vec2(max(r-1.,0.),max(abs(h)-${HALF.toFixed(3)},0.))); return d; }`;

const STONE_FRAG = /* glsl */`
uniform sampler2D tStone, tLeaf; uniform float uTime, uFocus, uWind; varying vec3 vP; ${NOISE} ${COIN}
void main(){
  vec2 u=vP.xz/5.*vec2(1.,-1.)+.5; vec3 a=pow(texture2D(tStone,u).rgb,vec3(2.2))*1.1;
  // olive branches move between the sun and the stone, near ones more than far ones
  vec2 w=vec2(sin(uTime*.61)+.5*sin(uTime*1.37+1.),cos(uTime*.47)+.4*sin(uTime*1.71))*uWind; vec2 l=vP.xz/vec2(8.6,-8.6)+vec2(.60,.62);
  float leaf=texture2D(tLeaf,l+w*.006+vec2(n2(vP.xz*.8+uTime*.35),0.)*.012*uWind).r*mix(1.,texture2D(tLeaf,l*.92+.05+w*.012).g,.72);
  float s=coinShade(vP), near=coinNear(vP), sun=leaf*(1.-s);
  float ao=1.-.72*exp(-near*4.2)-.20*exp(-near*1.3);
  vec3 c=a*(vec3(1.,.905,.745)*1.62*sun+vec3(.40,.50,.66)*.52*ao+vec3(.9,.72,.5)*.10);
  // sunlight off the face of the coin
  for(int i=0;i<2;i++){ vec3 n=uCn*(float(i)*2.-1.); float k=dot(uSun,n); if(k<=.02) continue; vec3 r=reflect(-uSun,n); if(r.y>=-.01) continue;
    float t=(vP.y-uCc.y)/r.y; vec3 q=vP-r*t-uCc; if(t<0.) continue; float e=length(q-n*dot(q,n)); vec2 m=q.xz*3.2; float web=.55+.9*pow(n2(m+n2(m*1.7)*1.3),2.2);
    c+=a*vec3(1.,.66,.24)*2.3*k*smoothstep(1.02+.10*t,.92-.16*t,e)*web*leaf/(1.+t*.30); }
  c+=a*vec3(1.,.60,.18)*.34*exp(-near*5.5)*(1.-s*.6);                        // gold colours the stone it touches
  float r=length(vP.xz); c=mix(c,c*vec3(.26,.14,.05)+vec3(.03,.012,0.),uFocus*(smoothstep(.030,.018,abs(r-1.24))));
  gl_FragColor=vec4(c,1.);
}`;

const GRADE = /* glsl */`
uniform sampler2D tScene, tBloom; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
#include <tonemapping_pars_fragment>
void main(){
  vec3 c=texture2D(tScene,vUv).rgb, b=textureLod(tBloom,vUv,1.).rgb*.45+textureLod(tBloom,vUv,2.6).rgb*.33+textureLod(tBloom,vUv,4.).rgb*.22;
  c+=b*.34; vec2 q=(vUv-vec2(.60,.62))*vec2(min(1.4,uRes.x/uRes.y),1.); c*=1.-.50*smoothstep(.34,1.05,length(q));
  c=ACESFilmicToneMapping(c); c=sRGBTransferOETF(vec4(c,1.)).rgb;
  float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.016; gl_FragColor=vec4(c,1.);
}`;

/* A hammered flan: never quite round, thicker in the middle, rim rolled by the blow. */
function flan() {
  const A = 256, prof = [], pos = [], ix = [], out = a => 1 + .011 * Math.sin(a * 2 + .6) + .007 * Math.sin(a * 3 + 2) + .004 * Math.sin(a * 7 + 1) + .003 * Math.sin(a * 13);
  for (const r of [0, .25, .5, .7, .85, .93]) prof.push([r, HALF * (1 - .10 * r * r)]); const n = 14; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI, s = Math.sin(t) ** .72; prof.push([.955 + .045 * s, HALF * .90 * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** .72]); }
  for (const r of [.93, .85, .7, .5, .25, 0]) prof.push([r, -HALF * (1 - .10 * r * r)]);
  prof.forEach(([r, y], i) => { for (let j = 0; j <= A; j++) { const a = j / A * TAU, k = r > .9 ? out(a) : 1 + (out(a) - 1) * r; pos.push(Math.cos(a) * r * k, y + (r > .9 ? .004 * Math.sin(a * 5 + i * .1) : 0), Math.sin(a) * r * k); if (i < prof.length - 1 && j < A) { const q = i * (A + 1) + j; ix.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2).map((_, i) => pos[(i >> 1) * 3 + (i & 1 ? 2 : 0)]), 2)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < prof.length; i++) { const a = i * (A + 1), b = a + A, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); if (prof[i][0] === 0) for (let j = 0; j <= A; j++) N.setXYZ(a + j, 0, Math.sign(prof[i][1]), 0); }
  return g;
}

const CSS = `
.gc{position:relative;overflow:hidden;background:#b9a488 center/cover no-repeat;-webkit-user-select:none;user-select:none}
.gc canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.gc-hit{position:absolute;padding:0;margin:0;border:0;background:none;cursor:pointer;touch-action:none;outline:0;border-radius:50%;-webkit-tap-highlight-color:transparent}
.gc.flat .gc-hit{left:50%;top:50%;width:min(56vw,52vh);aspect-ratio:1;transform:translate(-50%,-50%);background:none}.gc.flat .gc-hit:focus-visible{outline:3px solid #4a2c0c;outline-offset:10px}
.gc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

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
 * options: { value='sun'|'moon', label='Moon side up', labels={sun:'Sun',moon:'Moon'}, chance=false (let the toss decide), motion='toss'|'turn', sound=false, fallback }
 * It is a switch: off is the sun, on is the moon.
 */
export function mount(element, options = {}) {
  const o = { value: 'sun', label: 'Moon side up', chance: false, motion: 'toss', sound: false, fallback: { sun: url('rest-sun.webp'), moon: url('rest-moon.webp') }, ...options }, labels = { sun: 'Sun', moon: 'Moon', ...o.labels };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  element.classList.add('gc'); const photo = () => { element.style.backgroundImage = `url("${o.fallback[value] || o.fallback}")`; }; const css = document.createElement('style'); css.textContent = CSS;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'gc-hit'; btn.setAttribute('role', 'switch'); btn.setAttribute('aria-label', o.label); const live = document.createElement('div'); live.className = 'gc-sr'; live.setAttribute('role', 'status'); element.append(css, btn, live);
  let value = o.value === 'moon' ? 'moon' : 'sun', dead = false; const emit = n => element.dispatchEvent(new CustomEvent(`gold-coin:${n}`, { detail: { value }, bubbles: true })), mark = () => { btn.setAttribute('aria-checked', value === 'moon'); element.dataset.value = value; }; mark();
  let throwIt = null;
  function to(next, how = {}) { const change = next !== value; if (!change && !how.toss) return; if (throwIt && !throwIt(next, how)) return; value = next; mark(); live.textContent = ''; if (change) emit('change'); if (!throwIt) settled(); }
  function settled() { live.textContent = labels[value]; emit('settle'); }
  const other = () => o.chance ? (Math.random() < .5 ? 'sun' : 'moon') : value === 'sun' ? 'moon' : 'sun';
  const api = { get value() { return value; }, set: v => to(v === 'moon' ? 'moon' : 'sun'), toss: () => to(other(), { toss: true }), destroy() { dead = true; ac.abort(); stage?.destroy(); [css, btn, live].forEach(n => n.remove()); element.classList.remove('gc', 'flat'); element.style.backgroundImage = ''; delete element.dataset.value; } };
  let stage = null; try { stage = build(); } catch (e) { console.warn('gold-coin: no WebGL, showing photographs', e); element.classList.add('flat'); photo(); on(element, 'gold-coin:change', photo); on(btn, 'click', () => api.toss()); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;
    canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, btn);
    const bin = [], keep = x => (bin.push(x), x), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 40), loader = new THREE.TextureLoader(); let waiting = 0, up = false;
    const tex = (f, wrap) => { waiting++; const t = keep(loader.load(url(f), () => { waiting--; ready(); }, undefined, () => { waiting--; })); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; return t; };
    const U = { uTime: { value: 0 }, uFocus: { value: 0 }, uWind: { value: calm.matches ? 0 : 1 }, uCc: { value: new THREE.Vector3(0, HALF, 0) }, uCn: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: SUN }, tStone: { value: tex('stone.webp', true) }, tLeaf: { value: tex('leaves.webp', true) } };
    const slab = new THREE.Mesh(keep(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2)), keep(new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: STONE_FRAG }))); scene.add(slab);

    const relight = () => { const es = new THREE.Scene(), em = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vD; ${NOISE} ${SKY} void main(){ gl_FragColor=vec4(around(normalize(vD)),1.); }` }), eb = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 48), em); es.add(eb);
    const pg = new THREE.PMREMGenerator(renderer), env = keep(pg.fromScene(es, 0, .1, 40)); pg.dispose(); em.dispose(); eb.geometry.dispose(); scene.environment = env.texture; }; relight();

    const gold = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: .3, anisotropy: .55 })); gold.defines.USE_UV = '';
    gold.onBeforeCompile = s => { Object.assign(s.uniforms, { tSunF: { value: tex('sun.webp') }, tMoonF: { value: tex('moon.webp') }, tLeaf: U.tLeaf, uCc: U.uCc });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vOn, vW; varying mat3 vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vOn=normal; vNm=normalMatrix; vW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vOn, vW; varying mat3 vNm; uniform sampler2D tSunF, tMoonF, tLeaf; vec3 gT; float gC; ${NOISE}`)
        .replace('#include <color_fragment>', `
        float face=smoothstep(.55,.9,abs(vOn.y)); bool top=vOn.y>0.; vec2 q=vO.xz;                // the moon is struck head over heels, as old coins are
        vec2 t=vec2(q.x,-q.y); if(!top) t=vec2(q.x,q.y); vec2 u=t/2.12+.5;
        vec3 r=top?texture2D(tSunF,u).rgb:texture2D(tMoonF,u).rgb; vec2 nn=(r.rg*2.-1.)*face; gC=mix(.5,r.b,face);
        float a=f2(q*4.+(top?0.:9.)), b=n2(q*40.); float edge=1.-face; float ea=atan(vO.z,vO.x);
        float grime=smoothstep(.50,.24,gC)*(.55+.7*a)+.30*smoothstep(.55,.8,a)*smoothstep(.62,.45,gC)+edge*.13*smoothstep(.25,.95,f2(vec2(ea*30.,vO.y*22.))); grime=clamp(grime,0.,1.);
        float rub=smoothstep(.56,.80,gC);
        vec3 c=mix(vec3(.96,.57,.185),vec3(1.,.72,.33),rub); c=mix(c,vec3(.80,.42,.16),.45*smoothstep(.45,.75,a)*(1.-rub)); c=mix(c,vec3(.115,.050,.022),grime*.90); diffuseColor.rgb=c;
        gT=normalize(vec3(q.x,0.,q.y)+1e-4);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(.335-.10*rub+.42*grime+.13*(a-.5)+.045*(b-.5)+.05*edge,.14,.9);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=1.-.45*grime;')
        .replace('#include <normal_fragment_maps>', `{ float sgn=top?1.:-1.; vec3 on=vec3(nn.x,0.,(top?-1.:1.)*nn.y)*1.05; vec3 no=normalize(normalize(vOn)+on); vec2 e=vec2(.01,0.); float ph=ea*90.; float ham=edge*.05; no=normalize(no+ham*vec3(-sin(ea),0.,cos(ea))*(n2(vec2(ea*17.,3.))-.5)*2.+.018*vec3(n2(q*22.)-.5,0.,n2(q*22.+9.)-.5)); normal=normalize(vNm*no); if(!gl_FrontFacing) normal=normal; }`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        { vec3 T=normalize(vNm*gT); T=normalize(T-normal*dot(T,normal)); material.anisotropyT=T; material.anisotropyB=normalize(cross(normal,T)); }`)
        .replace('#include <opaque_fragment>', 'float hole=mix(1.,smoothstep(.08,.52,gC),.72); outgoingLight*=hole; vec2 lf=(vW.xz-vec2(-1.06,-.71)*(vW.y))/vec2(8.6,-8.6)+vec2(.60,.62); outgoingLight*=mix(.72,1.,texture2D(tLeaf,lf).r); outgoingLight=min(outgoingLight,vec3(9.));\n#include <opaque_fragment>'); };
    const coin = new THREE.Mesh(keep(flan()), gold); scene.add(coin); const sun = new THREE.DirectionalLight(new THREE.Color(1, .92, .78), 5.2); sun.position.copy(SUN).multiplyScalar(10); scene.add(sun);

    /* dust the coin kicks off the stone when it lands */
    const ND = 70, dust = Array.from({ length: ND }, () => ({ l: 0 })), dp = new Float32Array(ND * 3), da = new Float32Array(ND * 2), dg = keep(new THREE.BufferGeometry()); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('a', new THREE.BufferAttribute(da, 2)); let di = 0;
    const dm = keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: { value: 1 } }, vertexShader: 'attribute vec2 a; varying float vA; uniform float uPx; void main(){ vA=a.x; vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=max(1.,a.y*uPx/-m.z); }', fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(1.25,1.05,.78,vA*smoothstep(1.,.1,d)); }' })); const cloud = new THREE.Points(dg, dm); cloud.frustumCulled = false; scene.add(cloud);
    const puff = (x, z, k) => { if (calm.matches) return; for (let i = 0; i < 26 * k; i++) { const a = Math.random() * TAU, d = dust[di = (di + 1) % ND], v = (.3 + Math.random() * .9) * k, big = Math.random() < .4; Object.assign(d, { x: x + Math.cos(a) * .05, y: .02, z: z + Math.sin(a) * .05, vx: Math.cos(a) * v + x * .5, vy: Math.random() * 1.1 * k, vz: Math.sin(a) * v + z * .5, l: 1, sp: big ? .9 : .5 + Math.random() * .4, s: big ? .10 + Math.random() * .12 : .014 + Math.random() * .016, o: big ? .07 : .6 }); } };

    /* post */
    const full = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), glow = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })), VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2))), qc = new THREE.Camera(); quad.frustumCulled = false;
    const bright = keep(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main(){ vec3 c=min(texture2D(t,vUv).rgb,vec3(7.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(2.2,4.5,l),1.); }', uniforms: { t: { value: full.texture } }, depthTest: false })), grade = keep(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GRADE, uniforms: { tScene: { value: full.texture }, tBloom: { value: glow.texture }, uTime: U.uTime, uRes: { value: new THREE.Vector2() }, toneMappingExposure: { value: .74 } }, depthTest: false })), blit = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(quad, qc); };
    const pace = pacer(); let back = 0, vw = 1, vh = 1, px = 0, py = 0, cx = 0, cy = 0; const v = new THREE.Vector3(), LOOK = new THREE.Vector3(.04, .1, .04);
    const place = (a, b) => { cam.position.set(LOOK.x + Math.sin(a) * Math.cos(PITCH + b) * DIST, LOOK.y + Math.sin(PITCH + b) * DIST, LOOK.z + Math.cos(a) * Math.cos(PITCH + b) * DIST); cam.lookAt(LOOK); const z = 1 - .17 * smooth(0, 1, back); if (Math.abs(cam.zoom - z) > 1e-4) { cam.zoom = z; cam.updateProjectionMatrix(); } };
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); const W = Math.max(1, vw * dpr | 0), H = Math.max(1, vh * dpr | 0); full.setSize(W, H); glow.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2)); grade.uniforms.uRes.value.set(W, H);
      cam.aspect = vw / vh; cam.fov = 2 * Math.atan(Math.max(2.95, 2.65 / cam.aspect) / 2 / DIST) * 180 / Math.PI; cam.updateProjectionMatrix(); dm.uniforms.uPx.value = H / (2 * Math.tan(cam.fov * Math.PI / 360)); place(0, 0); cam.updateMatrixWorld();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 16; i++) { v.set(Math.cos(i / 16 * TAU), .1, Math.sin(i / 16 * TAU)).project(cam); const x = (v.x * .5 + .5) * vw, y = (.5 - v.y * .5) * vh; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } Object.assign(btn.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` }); }

    /* ---- the toss. rest pose = quaternion of the flat coin; everything else is a tilt laid over it ---- */
    const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ax = new THREE.Vector3(), rest = side => new THREE.Quaternion().setFromAxisAngle(X, side === 'moon' ? Math.PI : 0);
    let base = rest(value), act = null, press = null, tip = 0, tv = 0, tipA = 0, lie = 0, queued = null; base.premultiply(q1.setFromAxisAngle(Y, lie));
    throwIt = (side, how) => {
      if (act) { queued = act.phase === 'air' ? null : [side]; if (act.phase === 'air') return false; }
      const from = act ? act.side : value, flip = side !== from, swipe = how.swipe || { x: 0, y: -1, k: .75 }, plain = calm.matches || o.motion === 'turn' || how.plain, k = plain ? 0 : clamp(swipe.k, .45, 1);
      const height = plain ? .55 : .50 + .55 * k, air = plain ? .62 : 2 * Math.sqrt(2 * height / G); let turns = plain ? (flip ? 1 : 2) : 2 * Math.round(1.6 + k * 1.6) + (flip ? 1 : 0); if (plain && !flip) turns = 0;
      const dir = Math.atan2(swipe.x, -swipe.y) * .55, spin = dir;                                 // the axis lies across the swipe
      act = { phase: 'air', side, t: 0, air, height, turns, plain, axis: -spin, land: plain ? 0 : .42 + .16 * Math.random(), base: coin.quaternion.clone(), end: null, hop: 0, sx: swipe.x * .10 * k, phi: 0, back: 1 };
      if (act.turns === 0) act.turns = 2; coin.userData.y0 = coin.position.y; ping(.35, 1); return true; };
    const flatten = q => { ax.set(0, 1, 0).applyQuaternion(q); return ax; };

    function step(dt) {
      U.uTime.value += dt; U.uWind.value = calm.matches ? 0 : 1; const t = U.uTime.value; let h = HALF, x = 0, z = 0;
      if (act && act.phase === 'air') {
        act.t += dt; const u = Math.min(1, act.t / act.air), a = act.axis; ax.set(Math.cos(a), 0, Math.sin(a));
        // back spin about a level axis; it comes down a little short of flat, so the rim lands first
        const total = act.turns * Math.PI - act.land, e = act.plain ? smooth(0, 1, u) : u; coin.quaternion.copy(act.base).premultiply(q1.setFromAxisAngle(ax, -e * total));
        h = act.plain ? HALF + Math.sin(u * Math.PI) * act.height + Math.abs(Math.sin(e * Math.PI)) * .6 : HALF + 4 * act.height * u * (1 - u) + Math.sin(act.land) * 1 * smooth(.6, 1, u); h = Math.max(h, Math.abs(Math.sin(e * total)) * .985 + HALF * Math.abs(Math.cos(e * total))); x = act.sx * u; z = .22 * Math.sin(u * Math.PI);
        if (u >= 1) { // what flat pose did it come down nearest to?
          const n = act.axis; act.phase = 'ring'; act.t = 0; act.base = act.base.clone().premultiply(q1.setFromAxisAngle(ax, -act.turns * Math.PI)); act.phi = n; act.span = act.plain ? .28 : 1.75; act.x = x; act.spin = 0;
          // turn slowly while it rolls, so the face ends the right way up, give or take a finger
          const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q2.copy(act.base).multiply(rest(act.side).invert())); act.turn = -Math.atan2(-f.x, -f.z) + (Math.random() - .5) * .16; act.turn = Math.atan2(Math.sin(act.turn), Math.cos(act.turn));
          if (!act.plain) { const s = ax.clone().cross(Y); puff(-s.x * .95, -s.z * .95, 1); } ping(1, 1); }
      }
      if (act && act.phase === 'ring') {
        act.t += dt; const u = Math.min(1, act.t / act.span), tilt = act.land * (1 - u) ** .62 * (1 + .18 * Math.sin(Math.min(1, act.t / .30) * Math.PI)), rate = act.plain ? 0 : Math.min(62, 2.35 * Math.sqrt(G / Math.max(.004, Math.sin(tilt)))); act.phi += rate * dt * smooth(0, .12, act.t);
        const hop = act.plain ? 0 : Math.max(0, Math.sin(Math.min(1, act.t / .17) * Math.PI)) * .07; ax.set(Math.cos(act.phi), 0, Math.sin(act.phi)); q2.copy(act.base).premultiply(q1.setFromAxisAngle(Y, act.turn * smooth(0, 1, u)));
        coin.quaternion.copy(q2).premultiply(q1.setFromAxisAngle(ax, tilt)); h = HALF * Math.cos(tilt) + Math.sin(tilt) * .985 + hop; x = act.x * (1 - smooth(0, 1, u)); whirr(rate, tilt, act.plain ? 0 : 1);
        if (u >= 1) { base = q2.clone(); act = null; whirr(0, 0, 0); settled(); }
      } else if (!act) { // at rest: a finger on the rim tips it, and it springs back
        const want = press ? .085 : 0; tv += (420 * (want - tip) - (press ? 30 : 17) * tv) * dt; tip += tv * dt; if (tip < 0) { if (tv < -.25) ping(.12, 1.3); tip = 0; tv *= -.35; } if (press) tipA = press.a;
        ax.set(Math.cos(tipA), 0, Math.sin(tipA)); coin.quaternion.copy(base).premultiply(q1.setFromAxisAngle(ax, tip)); h = HALF + Math.sin(tip) * .97; }
      coin.position.set(x, h, z); const wantOut = act && !act.plain ? (act.phase === 'air' ? 1 : .45 * (1 - act.t / act.span)) : 0; back += (wantOut - back) * Math.min(1, dt * 5); U.uCc.value.copy(coin.position); U.uCn.value.set(0, 1, 0).applyQuaternion(coin.quaternion);
      dust.forEach((p, i) => { if (p.l > 0) { p.l -= dt / p.sp; const d = Math.exp(-dt * 3.2); p.vx *= d; p.vz *= d; p.vy = p.vy * d - (p.s > .05 ? .1 : 3) * dt; p.x += p.vx * dt; p.y = Math.max(.01, p.y + p.vy * dt); p.z += p.vz * dt; if (p.s > .05) p.s += dt * .25; dp.set([p.x, p.y, p.z], i * 3); } da[i * 2] = Math.max(0, p.l || 0) * (p.o || 0); da[i * 2 + 1] = p.s || 0; }); dg.attributes.position.needsUpdate = dg.attributes.a.needsUpdate = true;
      U.uFocus.value += ((btn.matches(':focus-visible') ? 1 : 0) - U.uFocus.value) * Math.min(1, dt * 12);
      cx += (px - cx) * Math.min(1, dt * 3); cy += (py - cy) * Math.min(1, dt * 3); const m = calm.matches ? 0 : 1; place(-cx * .055 * m, cy * .035 * m);
    }
    function render() { renderer.setRenderTarget(full); renderer.clear(); renderer.render(scene, cam); blit(bright, glow); blit(grade, null); }

    /* hands: press tips the rim, a swipe says which way and how hard */
    let swallow = false;
    on(btn, 'pointerdown', e => { if (e.button) return; const r = btn.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width * 2 - 1, dy = (e.clientY - r.top) / r.height * 2 - 1; press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), a: Math.atan2(dx, -dy) }; press.a = Math.atan2(dx, -dy) ; press.a = Math.atan2(-dx, dy); try { btn.setPointerCapture(e.pointerId); } catch {} });
    const lift = e => { if (!press || (e && e.pointerId !== press.id)) return; const p = press; press = null; if (!e || e.type !== 'pointerup') return; const dx = e.clientX - p.x, dy = e.clientY - p.y, l = Math.hypot(dx, dy); if (l > 14) { swallow = true; setTimeout(() => { swallow = false; }, 60); const s = l / Math.max(16, performance.now() - p.t); to(other(), { toss: true, swipe: { x: dx / l, y: Math.min(dy / l, .2), k: .5 + s * .30 } }); } };
    on(btn, 'pointerup', lift); on(btn, 'pointercancel', lift); on(btn, 'lostpointercapture', () => lift()); on(btn, 'click', () => { if (swallow) return; api.toss(); });
    on(element, 'pointermove', e => { const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; }); on(element, 'pointerleave', () => { px = py = 0; });

    /* gold rings high and long; the rim's roll is a whirr that climbs */
    let audio = null, roll = null; const ctx = () => audio ||= new AudioContext();
    function ping(g, f) { if (!o.sound) return; try { const c = ctx(), t = c.currentTime; for (const [hz, a, l] of [[2480, .10, .9], [3910, .07, .7], [5730, .05, .45], [7420, .03, .3]]) { const s = c.createOscillator(), e = c.createGain(); s.frequency.value = hz * f; e.gain.setValueAtTime(a * g, t); e.gain.exponentialRampToValueAtTime(.0002, t + l); s.connect(e).connect(c.destination); s.start(t); s.stop(t + l); } } catch {} }
    function whirr(rate, tilt, k) { if (!o.sound) return; try { const c = ctx(); if (!roll) { const s = c.createOscillator(), e = c.createGain(); s.type = 'triangle'; e.gain.value = 0; s.connect(e).connect(c.destination); s.start(); roll = { s, e }; } roll.s.frequency.setTargetAtTime(300 + rate * 26, c.currentTime, .01); roll.e.gain.setTargetAtTime(k * Math.min(.03, tilt * .12) * (.5 + .5 * Math.sin(c.currentTime * rate)), c.currentTime, .008); } catch {} }

    let raf = 0, last = 0, seen = true, manual = false;
    function frame(now) { raf = requestAnimationFrame(frame); const raw = last ? (now - last) / 1000 : 1 / 60; const quiet = !act && !press && tip < .0005 && Math.abs(px - cx) + Math.abs(py - cy) < .01 && U.uFocus.value % 1 < .01; if (quiet && !pace.due(now)) return;   // only leaves are moving: 30 pictures a second will do
      last = now; if (pace.tick(raw, !quiet)) resize(); step(Math.min(raw, 1 / 20)); render(); }
    function wake() { const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    function ready() { if (dead || up || waiting > 0) return; up = true; resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    // the two faces are requested when the gold is first compiled, so compile it now
    renderer.compile(scene, cam);
    const ro = new ResizeObserver(() => { resize(); if (up && !raf) render(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); canvas.style.opacity = 0; photo(); cancelAnimationFrame(raf); raf = 0; up = false; }); on(canvas, 'webglcontextrestored', () => { relight(); ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); bin.forEach(b => b.dispose()); audio?.close(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); delete element.dataset.ready; } };
  }
}
