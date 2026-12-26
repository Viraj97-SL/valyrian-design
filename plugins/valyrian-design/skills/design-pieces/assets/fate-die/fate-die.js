/**
 * Fate die: twenty sides of smoked glass, gold in the numerals, something
 * turning slowly inside. Drag and let go to throw it; tap or press Enter to toss it.
 *
 *   const die = mount(element);
 *   element.addEventListener('throw', () => {});
 *   element.addEventListener('settle', e => e.detail.value); // 1..20
 *   die.throw(); die.value; die.destroy();
 *
 * Fair by construction: the number is drawn first from crypto.getRandomValues,
 * then throws with slightly different spin are simulated ahead of time until one
 * truly lands on it. That throw is the one you see. Nothing is swapped or nudged.
 */
import * as THREE from '../_shared/three.module.min.js';

const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp;
const ROUND = .06, FLOOR = 0, TRAY = 2.75; // edge radius, table height, inner radius of the tray

/* ---- the solid ---- */
const G = (1 + Math.sqrt(5)) / 2, VERTS = [];
for (const a of [-1, 1]) for (const b of [-G, G]) VERTS.push([0, a, b], [a, b, 0], [b, 0, a]);
VERTS.forEach((v, i) => { const l = Math.hypot(...v); VERTS[i] = new THREE.Vector3(v[0] / l, v[1] / l, v[2] / l); });
const EDGE = 1.0514622, IN = .7946545;
const FACES = []; // vertex triples, wound outwards
for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) {
  const [p, q, r] = [VERTS[a], VERTS[b], VERTS[c]]; if ([p.distanceTo(q), q.distanceTo(r), p.distanceTo(r)].some(d => Math.abs(d - EDGE) > .01)) continue;
  FACES.push(q.clone().sub(p).cross(r.clone().sub(p)).dot(p) > 0 ? [a, b, c] : [a, c, b]);
}
const NORMAL = FACES.map(f => VERTS[f[0]].clone().add(VERTS[f[1]]).add(VERTS[f[2]]).normalize());
const UP = FACES.map((f, i) => { const c = NORMAL[i].clone().multiplyScalar(IN); return VERTS[f[0]].clone().sub(c).normalize(); });
// Which number sits on which face: opposite faces add to 21, and big numbers sit next to small ones.
const NUMBER = [3, 4, 11, 16, 20, 15, 14, 12, 8, 19, 13, 5, 10, 7, 1, 17, 9, 2, 6, 18];

/* ------------------------------------------------------------------ *
 * Rigid body. Twelve rounded corners against a felt floor and a round
 * wall. Same numbers in, same throw out: that is what lets us look ahead.
 * State: x y z | qx qy qz qw | vx vy vz | wx wy wz
 * ------------------------------------------------------------------ */
const STEP = 1 / 240, GRAV = 27, BOUNCE = .52, GRIP = .32, INV_I = 1 / .29, CORNER = (IN - ROUND) / IN;
const C = new Float64Array(36); VERTS.forEach((v, i) => { C[i * 3] = v.x * CORNER; C[i * 3 + 1] = v.y * CORNER; C[i * 3 + 2] = v.z * CORNER; });
function step(s) { // returns how many corners are touching the floor
  s[8] -= GRAV * STEP;
  const [qx, qy, qz, qw] = [s[3], s[4], s[5], s[6]];
  const a = 1 - 2 * (qy * qy + qz * qz), b = 2 * (qx * qy - qz * qw), c = 2 * (qx * qz + qy * qw), d = 2 * (qx * qy + qz * qw), e = 1 - 2 * (qx * qx + qz * qz), f = 2 * (qy * qz - qx * qw), g = 2 * (qx * qz - qy * qw), h = 2 * (qy * qz + qx * qw), k = 1 - 2 * (qx * qx + qy * qy);
  let floor = 0, lift = 0, inX = 0, inZ = 0;
  for (let i = 0; i < 36; i += 3) {
    const lx = C[i], ly = C[i + 1], lz = C[i + 2]; let rx = a * lx + b * ly + c * lz, ry = d * lx + e * ly + f * lz, rz = g * lx + h * ly + k * lz;
    const px = s[0] + rx, py = s[1] + ry, pz = s[2] + rz, deep = FLOOR + ROUND - py;
    if (deep > -.004) { floor++; if (deep > lift) lift = deep; hit(s, rx, ry - ROUND, rz, 0, 1, 0); }
    const far = Math.hypot(px, pz), out = far - (TRAY - ROUND);
    if (out > 0) { const nx = -px / far, nz = -pz / far; if (py < 1.1) { hit(s, rx - nx * ROUND, ry, rz - nz * ROUND, nx, 0, nz); inX += nx * out * .25; inZ += nz * out * .25; } else { s[7] += nx * out * .8; s[9] += nz * out * .8; } }
  }
  if (lift > .001) s[1] += (lift - .001) * .3; s[0] += inX; s[2] += inZ;
  const air = floor ? 1 - 1.1 * STEP : 1 - .05 * STEP, roll = floor ? 1 - (floor > 2 ? 9 : 1.5) * STEP : 1; // felt eats rolling
  s[7] *= air; s[9] *= air; s[10] *= roll; s[11] *= roll; s[12] *= roll;
  s[0] += s[7] * STEP; s[1] += s[8] * STEP; s[2] += s[9] * STEP;
  const wx = s[10] * STEP / 2, wy = s[11] * STEP / 2, wz = s[12] * STEP / 2;
  const x = qx + wx * qw + wy * qz - wz * qy, y = qy + wy * qw + wz * qx - wx * qz, z = qz + wz * qw + wx * qy - wy * qx, w = qw - wx * qx - wy * qy - wz * qz, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  s[3] = x * l; s[4] = y * l; s[5] = z * l; s[6] = w * l; return floor;
}
function hit(s, rx, ry, rz, nx, ny, nz) {
  const vx = s[7] + s[11] * rz - s[12] * ry, vy = s[8] + s[12] * rx - s[10] * rz, vz = s[9] + s[10] * ry - s[11] * rx, vn = vx * nx + vy * ny + vz * nz;
  if (vn >= 0) return;
  const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx, j = -(1 + (vn < -1.1 ? BOUNCE : 0)) * vn / (1 + (cx * cx + cy * cy + cz * cz) * INV_I);
  push(s, rx, ry, rz, nx * j, ny * j, nz * j);
  let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz; const t = Math.hypot(tx, ty, tz); if (t < 1e-6) return; tx /= t; ty /= t; tz /= t;
  const dx = ry * tz - rz * ty, dy = rz * tx - rx * tz, dz = rx * ty - ry * tx, m = Math.min(GRIP * j, t / (1 + (dx * dx + dy * dy + dz * dz) * INV_I));
  push(s, rx, ry, rz, -tx * m, -ty * m, -tz * m);
}
function push(s, rx, ry, rz, x, y, z) { s[7] += x; s[8] += y; s[9] += z; s[10] += (ry * z - rz * y) * INV_I; s[11] += (rz * x - rx * z) * INV_I; s[12] += (rx * y - ry * x) * INV_I; }
const energy = s => s[7] ** 2 + s[8] ** 2 + s[9] ** 2 + .29 * (s[10] ** 2 + s[11] ** 2 + s[12] ** 2);
function topFace(s) { let best = -2, at = 0; for (let i = 0; i < 20; i++) { const n = NORMAL[i], y = 2 * (s[3] * s[4] + s[5] * s[6]) * n.x + (1 - 2 * (s[3] ** 2 + s[5] ** 2)) * n.y + 2 * (s[4] * s[5] - s[3] * s[6]) * n.z; if (y > best) { best = y; at = i; } } return [at, best]; }
function settleRun(s) { let calm = 0; for (let n = 1; n < 1700; n++) { step(s); calm = energy(s) < .02 ? calm + 1 : 0; if (calm > 24) { const [at, up] = topFace(s); if (up > .998) return { at, n }; } } return null; }

const fateNumber = () => { const b = new Uint32Array(1), lim = 4294967296 - 4294967296 % 20; do crypto.getRandomValues(b); while (b[0] >= lim); return b[0] % 20 + 1; };
/** Look ahead until a throw lands on the number fate chose. */
function foresee(start) {
  const want = fateNumber(), r = () => { const b = crypto.getRandomValues(new Uint32Array(2)); return Math.sqrt(-2 * Math.log((b[0] + 1) / 4294967297)) * Math.cos(b[1] / 4294967296 * TAU); };
  const until = performance.now() + 260, spare = []; let tries = 0;
  while (tries < 400 && (tries < 40 || performance.now() < until)) {
    const s = Float64Array.from(start); for (let i = 10; i < 13; i++) s[i] += r() * 3.2; for (let i = 7; i < 10; i++) s[i] += r() * .35;
    const first = Float64Array.from(s), end = settleRun(s); tries++;
    if (end && Math.hypot(s[0], s[2]) < 1.35) { if (NUMBER[end.at] === want) return { first, steps: end.n, at: end.at, value: want, tries }; spare.push({ first, at: end.at }); }
  }
  // Rare: turn the die by one of its own symmetries before it leaves the hand. Rounding can still
  // send a tumbling die another way, so each such throw is run again and kept only if it is right.
  const to = NUMBER.indexOf(want), A = f => new THREE.Matrix4().makeBasis(UP[f].clone().cross(NORMAL[f]), UP[f], NORMAL[f]);
  for (const { first, at } of spare) {
    const q = new THREE.Quaternion(first[3], first[4], first[5], first[6]).multiply(new THREE.Quaternion().setFromRotationMatrix(A(at).multiply(A(to).invert())));
    first.set([q.x, q.y, q.z, q.w], 3); const end = settleRun(Float64Array.from(first)); if (end && end.at === to) return { first, steps: end.n, at: to, value: want, tries };
  }
  const f = Float64Array.from(start); f.set([0, 1.2, 0], 0); f.set([1, 9, 1, 8, 3, -5], 7); return foresee(f); // nothing usable from there: lob it from the middle
}

/* ------------------------------------------------------------------ *
 * The glass. Each pixel follows its ray: reflect off the skin, bend in,
 * travel through smoke, bounce between the twenty planes, bend out.
 * ------------------------------------------------------------------ */
const GLASS_VS = `attribute float face;varying vec3 vP,vN;varying float vF;void main(){vP=position;vN=normal;vF=face;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const GLASS_FS = `precision highp float;precision highp sampler3D;
varying vec3 vP,vN;varying float vF;
uniform vec3 uN[20],uU[20],uCam,uPos;uniform float uNum[20];uniform mat3 uToWorld,uFluid;uniform samplerCube uEnv;uniform sampler2D uGlyph;uniform sampler3D uNoise;
uniform float uTime,uStir,uWin,uGlow,uWarm;
const float IN=${IN.toFixed(6)},IOR=1.52;
vec3 tray(vec2 p){float r=length(p);float pool=exp(-dot(p-vec2(-.3,.2),p-vec2(-.3,.2))*.16);return vec3(.17,.022,.018)*(.10+.9*pool)*smoothstep(3.3,2.2,r)+vec3(.02,.008,.005);}
// what a ray leaving the die will see, in world space
vec3 world(vec3 o,vec3 d,float lod){
  vec3 e=textureLod(uEnv,d,lod).rgb;if(d.y>-.001)return e;
  float t=-o.y/d.y;vec2 p=(o+d*t).xz;float under=smoothstep(.15,1.35,length(p-uPos.xz)+max(uPos.y-.8,0.));
  return tray(p)*mix(.22,1.,under)*2.2;}
vec2 cell(float n){n-=1.;return vec2(mod(n,5.),floor(n/5.));}
// numeral at a point on face i: x = ink, y = soft slope for the bevel
vec2 ink(int i,vec3 p,float lod){vec3 u=uU[i],n=uN[i],r=cross(u,n),q=p-n*IN;vec2 k=vec2(dot(q,r),dot(q,u))/.66+vec2(.5,.5);
  if(k.x<.02||k.y<.02||k.x>.98||k.y>.98)return vec2(0.);return textureLod(uGlyph,(cell(uNum[i])+vec2(k.x,1.-k.y))/vec2(5.,4.),lod).rg;}
// the thing inside
vec4 smoke(vec3 p){
  vec3 q=uFluid*p;float r=length(q);float a=2.6*(1.-r)+uTime*.12;float c=cos(a),s=sin(a);q.xz=mat2(c,-s,s,c)*q.xz;q.y+=.25*sin(q.x*3.+uTime*.3);
  vec3 w=texture(uNoise,q*.42+vec3(0.,uTime*.013,0.)).rgb-.5;float n=texture(uNoise,q*vec3(.62,.95,.62)+w*(.42+uStir*.25)).r;float m=texture(uNoise,q*2.1+w*.8).g;
  float body=smoothstep(.80,.30,r);float d=smoothstep(.54,.70,n*.78+m*.22)*body;
  float vein=pow(1.-abs(n*2.-1.),14.)*body;
  vec3 col=mix(vec3(.02,.50,.62),vec3(.34,.10,.95),smoothstep(.38,.62,w.y+.5))*d*(.5+m*1.6)*1.7+vec3(.5,.95,1.)*vein*.8;
  float dust=smoothstep(.80,.88,texture(uNoise,q*5.3+uTime*.01).b)*body;col+=vec3(1.,.62,.18)*dust*1.2;
  return vec4(col*(1.+uStir*1.1),d*1.2+vein*.4);}
vec3 gold(vec3 p,vec3 d,vec3 n,float k){vec3 r=reflect(d,n);vec3 e=world(uToWorld*p+uPos,uToWorld*r,3.2);vec3 e2=world(uToWorld*p+uPos,uToWorld*r,5.5);
  return (e*.7+e2*.9+vec3(.17,.16,.15))*vec3(1.,.66,.25)*k;}
float schlick(float c,float f0){return f0+(1.-f0)*pow(clamp(1.-c,0.,1.),5.);}
void main(){
  vec3 N=normalize(vN),P=vP,D=normalize(P-uCam);
  vec3 g=texture(uNoise,P*3.1).rgb-.5,sc=texture(uNoise,P*vec3(1.3,9.,1.3)).rgb-.5; // hand-polish: long faint waves
  vec3 M=normalize(N+g*.010+sc*.006);
  vec3 W=uToWorld*P+uPos;
  float F=schlick(-dot(M,D),.055);
  vec3 skin=world(W,uToWorld*reflect(D,M),.6);
  vec3 col=vec3(0.),T=vec3(1.);
  int f=int(vF+.5);float inkOut=0.;vec3 inlay=vec3(0.);
  if(vF>-.5){ // gold poured into the cut, level with the glass, with a hard lip
    float lod=max(0.,log2(length(fwidth(P))/.66*256.));vec2 k=ink(f,P,lod);inkOut=smoothstep(.42,.58,k.x);
    vec3 r=cross(uU[f],uN[f]);float e=.012;vec2 gr=vec2(ink(f,P+r*e,lod+1.).y-ink(f,P-r*e,lod+1.).y,ink(f,P+uU[f]*e,lod+1.).y-ink(f,P-uU[f]*e,lod+1.).y);
    vec3 gn=normalize(uN[f]+(r*gr.x+uU[f]*gr.y)*.85+g*.22);float win=step(abs(uWin-vF),.5);
    inlay=gold(P,D,gn,1.05)*(.75+.5*g.x)*(1.+win*uGlow*.5)+vec3(1.,.40,.05)*(win*uGlow*1.5);
    T*=1.-.75*smoothstep(.08,.45,k.x)*(1.-inkOut); // dark line of the cut
  }
  vec3 o=P-M*.002,d=refract(D,M,1./IOR);
  float jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  for(int b=0;b<5;b++){
    float t=9.,t2=9.;int h=0,h2=0;
    for(int i=0;i<20;i++){float c=dot(uN[i],d);if(c>1e-4){float q=(IN-dot(uN[i],o))/c;if(q<t){t2=t;h2=h;t=q;h=i;}else if(q<t2){t2=q;h2=i;}}}
    t=max(t,0.);
    int S=b==0?20:b==1?7:3;float ds=t/float(S);
    for(int i=0;i<S;i++){vec4 m=smoke(o+d*ds*(float(i)+jit));col+=T*m.rgb*ds*1.35;T*=exp(-(m.a*vec3(1.5,1.2,1.05)+vec3(.86,.92,.98))*ds);} // smoked glass drinks light
    vec3 p=o+d*t;vec3 n=uN[h];
    vec2 k=ink(h,p,b==0?1.5:2.5);float on=smoothstep(.4,.6,k.x);
    if(on>.01){col+=T*on*(gold(p,d,-n,.95)+vec3(1.,.5,.12)*step(abs(uWin-float(h)),.5)*uGlow*.7);T*=1.-on;}
    float near=smoothstep(.055,0.,(t2-t)*dot(uN[h2],d));n=normalize(mix(n,uN[h2],near*.5)); // the rounded edge, seen from inside
    float c=dot(n,d);vec3 x=refract(d,-n,IOR);
    float R=dot(x,x)<.01?1.:schlick(sqrt(max(0.,1.-IOR*IOR*(1.-c*c))),.045);
    if(R<1.){vec3 wd=uToWorld*x;col+=T*(1.-R)*world(uToWorld*p+uPos,wd,b==0?1.2:2.2);}
    T*=max(R,.0);if(max(T.r,max(T.g,T.b))<.02)break;
    d=reflect(d,-n);o=p-n*.002;
  }
  col+=T*vec3(.012,.016,.022);
  col=mix(col,inlay,inkOut);
  float Fr=mix(F,F*.35,inkOut);
  col=col*(1.-Fr)+skin*Fr;
  col+=vec3(1.,.6,.22)*uWarm*pow(clamp(1.+dot(N,D),0.,1.),4.)*.14;
  gl_FragColor=vec4(min(col,vec3(30.)),1.);
}`;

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
  if (getComputedStyle(element).position === 'static') element.style.position = 'relative';

  // ---- the real control: a button that rides on the die ----
  const button = document.createElement('button'), live = document.createElement('span');
  button.type = 'button'; button.setAttribute('aria-label', options.label || 'Throw the twenty-sided die');
  button.style.cssText = `position:absolute;left:0;top:0;width:120px;height:120px;border:0;padding:0;background:none;border-radius:50%;cursor:grab;outline:none;touch-action:${options.touchAction || 'none'};-webkit-tap-highlight-color:transparent;user-select:none`;
  live.setAttribute('role', 'status'); live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  let value = null, busy = false;
  const announce = v => { value = v; busy = false; live.textContent = v === 20 ? 'Twenty. Fate smiles.' : v === 1 ? 'One. Fate looks away.' : `Fate says ${v}`; emit('settle', { value: v }); };

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); } catch { renderer = null; }
  if (!renderer) { // no WebGL: the photograph, with the number written on a brass plate
    const img = new Image(), plate = document.createElement('div'); img.alt = ''; img.src = new URL('./still.webp', import.meta.url).href;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block'; plate.setAttribute('aria-hidden', 'true');
    plate.style.cssText = 'position:absolute;left:50%;bottom:7%;transform:translateX(-50%);min-width:2ch;text-align:center;padding:.1em .5em;font:600 40px Georgia,serif;color:#2a1605;background:#c9974b;border-radius:4px;visibility:hidden';
    element.append(img, plate, button, live); button.style.cssText += ';left:50%;top:50%;width:46%;height:62%;transform:translate(-50%,-50%);outline:revert';
    const go = () => { if (busy) return; busy = true; emit('throw', {}); const v = fateNumber(); setTimeout(() => { plate.textContent = v; plate.style.visibility = 'visible'; announce(v); }, 500); };
    on(button, 'click', go);
    return { throw: go, get value() { return value; }, destroy() { off.forEach(f => f()); for (const n of [img, plate, button, live]) n.remove(); } };
  }

  const canvas = renderer.domElement; canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'display:block;width:100%;height:100%';
  element.append(canvas, button, live);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 1, 60);
  const lens = new Lens(renderer, { range: 3.6, blur: 7, bloom: .4, threshold: 1.5, vignette: .6, grain: .026 });
  const bin = [], keep = x => (bin.push(x), x);

  // ---- light: one wide window behind-left so the glass is lit from its far side, a warm strip right ----
  const cube = keep(new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  let env; const light = () => studio(renderer, [
    { at: [-3.4, 7, -5], size: [6.5, 3.6], color: [.86, .94, 1], power: 10 },
    { at: [6.8, 4, -1.5], size: [1.1, 7], color: [1, .74, .44], power: 9 },
    { at: [-7, 3, 4], size: [1, 6], color: [.75, .88, 1], power: 7 },
    { at: [1.5, 9, 3.2], size: [3, 1.2], color: [1, .96, .9], power: 5 },
  ], 0x0a0808, s => { const c = new THREE.CubeCamera(.1, 100, cube); c.update(renderer, s); });
  env = light(); scene.environment = env.texture;
  const key = new THREE.SpotLight(0xffe6cf, 330, 0, .42, .9, 2); key.position.set(-4.4, 9.4, -3.6); key.target.position.set(0, 0, 0); key.castShadow = true; key.shadow.intensity = .82;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 5; key.shadow.camera.far = 16; key.shadow.radius = 7; key.shadow.bias = -.0006;
  const lamp = new THREE.PointLight(0xffb070, 42, 16, 2); lamp.position.set(4.5, 3.4, 3);
  scene.add(key, key.target, lamp);

  // ---- the table and the tray; the tray turns like a dish on a bearing ----
  const wood = keep(new THREE.MeshPhysicalMaterial({ ...grain(keep), roughness: 1, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: .8 }));
  const table = new THREE.Mesh(keep(new THREE.CircleGeometry(16, 48)), keep(new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: .7, envMapIntensity: .35 }))); table.rotation.x = -Math.PI / 2; table.position.y = -.22; table.receiveShadow = true;
  const dish = new THREE.Group(); scene.add(table, dish);
  const U = { uDie: { value: new THREE.Vector3(0, 1, 0) }, uFocus: { value: 0 }, uLit: { value: 0 }, uSun: { value: new THREE.Vector2() } };
  const leather = keep(new THREE.MeshPhysicalMaterial({ ...hide(keep), roughness: 1, sheen: .5, sheenColor: 0x7a1c14, sheenRoughness: .5, envMapIntensity: .55, normalScale: new THREE.Vector2(.7, .7) }));
  leather.onBeforeCompile = s => { // under the die: contact shade, light focused by the glass, and the focus ring
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform vec3 uDie;uniform vec2 uSun;uniform float uFocus,uLit;')
      .replace('#include <opaque_fragment>', `vec2 q=vW.xz-uDie.xz;float hgt=max(uDie.y-.79,0.),r=length(q);
        outgoingLight*=1.-.8*exp(-pow(r/(.72+hgt*.6),4.))/(1.+hgt*2.5);
        vec2 l=uSun,c=q-l*(.98+hgt*.55);float al=dot(c,l),ac=dot(c,vec2(-l.y,l.x)),sp=1.+hgt*1.4;
        float w=sin(ac*13./sp+sin(al*7.)*1.5)*.5+.5;float ca=exp(-(ac*ac*9.+al*al*3.2)/(sp*sp))*(.35+w*w*1.1)+exp(-(ac*ac*90.+al*al*7.)/(sp*sp))*1.1;
        outgoingLight+=diffuseColor.rgb*vec3(1.,.93,1.05)*ca*2.6/(sp*sp)*vec3(1.,1.5,2.);
        outgoingLight+=vec3(1.,.55,.16)*(uFocus*.42*exp(-pow((r-1.22)/.02,2.))+uLit*.10*exp(-r*r*.8));
        #include <opaque_fragment>`);
  };
  const floor = new THREE.Mesh(keep(felt()), leather); floor.receiveShadow = true;
  const rim = new THREE.Mesh(keep(turn([[TRAY + .02, -.05], [TRAY + .02, .34], [TRAY + .07, .43], [TRAY + .16, .47], [TRAY + .27, .45], [TRAY + .36, .37], [TRAY + .4, .2], [TRAY + .4, -.1], [TRAY + .34, -.2], [0, -.21]])), wood); rim.castShadow = rim.receiveShadow = true;
  const brassM = keep(new THREE.MeshPhysicalMaterial({ color: 0xc79243, metalness: 1, roughness: .3 }));
  const ringG = keep(new THREE.TorusGeometry(TRAY + .165, .022, 12, 160)); const ring = new THREE.Mesh(ringG, brassM); ring.rotation.x = Math.PI / 2; ring.position.y = .468;
  dish.add(floor, rim, ring);

  // ---- the die ----
  const glass = keep(new THREE.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: GLASS_FS, uniforms: {
    uN: { value: NORMAL }, uU: { value: UP }, uNum: { value: NUMBER }, uCam: { value: new THREE.Vector3() }, uPos: { value: new THREE.Vector3() }, uToWorld: { value: new THREE.Matrix3() }, uFluid: { value: new THREE.Matrix3() },
    uEnv: { value: cube.texture }, uGlyph: { value: numerals(keep) }, uNoise: { value: cloud(keep) }, uTime: { value: 0 }, uStir: { value: 0 }, uWin: { value: -1 }, uGlow: { value: 0 }, uWarm: { value: 0 } } }));
  const die = new THREE.Mesh(keep(rounded()), glass); die.castShadow = true; dish.add(die); const u = glass.uniforms;

  // ---- state ----
  const s = new Float64Array(13); { // start resting on a face, twenty up and square to the viewer
    const f = NUMBER.indexOf(20), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(UP[f].clone().cross(NORMAL[f]), UP[f], NORMAL[f]).invert()).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), .16));
    s.set([0, IN, 0, q.x, q.y, q.z, q.w]);
  }
  let mode = 'rest', plan = null, count = 0, owed = 0, hand = null, yaw = 0, yawV = 0, yawTo = 0, win = -1, glow = 0, reveal = 1, focus = 0, warm = 0, stir = 0;
  const fluid = new THREE.Quaternion(), fluidW = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), qa = new THREE.Quaternion();
  const eye = { x: 0, z: 0, back: 0, pitch: 1.02, vx: 0, vz: 0 }, AY = new THREE.Vector3(0, 1, 0);

  function launch(from) {
    plan = foresee(from); s.set(plan.first); count = 0; owed = 0; mode = 'fly'; busy = true; value = null; win = -1; live.textContent = 'Thrown'; emit('throw', {});
    if (calm.matches) { for (let i = 0; i < plan.steps; i++) step(s); land(); }
    wake();
  }
  function toss() { // from a tap or a key: up, over, and down somewhere near the middle
    if (mode === 'fly') return; const a = crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 * TAU, r = Math.hypot(s[0], s[2]);
    const f = Float64Array.from(s); f.set([-s[0] * .9 + Math.cos(a) * 1.5, 10.5, -s[2] * .9 + Math.sin(a) * 1.5, Math.sin(a) * 9, 3, -Math.cos(a) * 9 - r], 7); f[1] = Math.max(f[1], IN + .02); launch(f);
  }
  function land() {
    mode = 'rest'; win = topFace(s)[0]; s.fill(0, 7);
    // square the resting face to the felt, then turn the dish until the number stands upright
    q.set(s[3], s[4], s[5], s[6]); v.copy(NORMAL[win]).applyQuaternion(q); q.premultiply(qa.setFromUnitVectors(v, AY)).normalize(); s.set([q.x, q.y, q.z, q.w], 3); s[1] = IN;
    v.copy(UP[win]).applyQuaternion(q); const now = Math.atan2(v.x, v.z); yawTo = Math.PI - now; yawTo = yaw + (((yawTo - yaw) % TAU + TAU * 1.5) % TAU - Math.PI);
    reveal = 0; if (calm.matches) { yaw = yawTo; reveal = 1; } announce(NUMBER[win]);
  }

  // ---- hand ----
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ptr = new THREE.Vector2();
  const place = (e, h) => { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(ptr, camera); plane.constant = -h; const p = ray.ray.intersectPlane(plane, new THREE.Vector3()); return p && p.applyAxisAngle(AY, -yaw); };
  on(button, 'pointerdown', e => {
    if (e.button || mode === 'fly') return; const p = place(e, s[1]); if (!p) return; try { button.setPointerCapture(e.pointerId); } catch {}
    hand = { dx: s[0] - p.x, dz: s[2] - p.z, x: s[0], z: s[2], far: 0, sx: e.clientX, sy: e.clientY, trail: [] }; mode = 'held'; win = -1; button.style.cursor = 'grabbing'; wake();
  });
  on(button, 'pointermove', e => { if (!hand) return; const p = place(e, 1.5); if (!p) return; hand.far = Math.max(hand.far, Math.hypot(e.clientX - hand.sx, e.clientY - hand.sy)); hand.x = p.x + hand.dx; hand.z = p.z + hand.dz; const r = Math.hypot(hand.x, hand.z), m = TRAY - 1.02; if (r > m) { hand.x *= m / r; hand.z *= m / r; } });
  const letGo = e => {
    if (!hand) return; const h = hand; hand = null; button.style.cursor = 'grab'; if (e.type === 'pointercancel') { mode = 'rest'; s[1] = Math.max(s[1], IN); return launch(Float64Array.from(s)); }
    if (h.far < 6) return (mode = 'rest', skip = performance.now(), toss());
    const f = Float64Array.from(s), sp = Math.hypot(f[7], f[9]), cap = Math.min(1, 15 / (sp || 1)) * 1.1; f[7] *= cap; f[9] *= cap; f[8] = Math.min(4, 1 + sp * .22); f[10] = f[9] * 1.15; f[12] = -f[7] * 1.15; f[11] = (f[7] - f[9]) * .2; skip = performance.now(); launch(f);
  };
  let skip = -1e9; on(button, 'pointerup', letGo); on(button, 'pointercancel', letGo);
  on(button, 'click', () => { if (performance.now() - skip > 400) toss(); }); // keys and assistive tech arrive here
  on(button, 'focus', () => { focus = button.matches(':focus-visible') ? 1 : 0; wake(); }); on(button, 'blur', () => { focus = 0; wake(); });

  // ---- frame ----
  let raf = 0, before = 0, visible = true, clock = 0, size = [1, 1], base = 11;
  const pace = pacer(); let gone = false; const lively = () => mode !== 'rest' || reveal < 1 || Math.abs(yawV) > .01 || Math.abs(focus - warm) > .02 || Math.abs(eye.back) > .02;
  function frame(now) {
    raf = 0; const go = lively(now); if (!go && !pace.due(now)) { wake(); return; }
    const raw = Math.max(.001, (now - before) / 1000), dt = Math.min(1 / 30, raw); before = now; if (pace.tick(raw, go)) resize(); clock += dt;
    if (mode === 'held') { // a heavy thing on a short spring: it lags, swings and tips as the hand moves
      const k = 210, c = 19; s[7] += ((hand.x - s[0]) * k - s[7] * c) * dt; s[9] += ((hand.z - s[2]) * k - s[9] * c) * dt; s[8] += ((1.5 - s[1]) * k - s[8] * c) * dt;
      for (const i of [0, 1, 2]) s[i] += s[7 + i] * dt; s[10] += (s[9] * .55 - s[10] * 1.6) * dt * 5; s[12] += (-s[7] * .55 - s[12] * 1.6) * dt * 5; s[11] += (.35 - s[11]) * dt * 2;
      q.set(s[3], s[4], s[5], s[6]); v.set(s[10], s[11], s[12]); const a = v.length() * dt; if (a > 1e-6) q.premultiply(qa.setFromAxisAngle(v.normalize(), a)).normalize(); s.set([q.x, q.y, q.z, q.w], 3);
    } else if (mode === 'fly') { owed += dt; while (owed >= STEP && count < plan.steps) { step(s); owed -= STEP; count++; } if (count >= plan.steps) land(); }
    // the smoke has its own momentum: it is dragged round by the glass and keeps going when the glass stops
    w.set(s[10], s[11], s[12]); fluidW.lerp(v.copy(w).multiplyScalar(.75).add(v2.set(.02, .16, .05)), Math.min(1, dt * (mode === 'rest' ? .55 : 2.6)));
    const spin = fluidW.length() * dt; if (spin > 1e-7) fluid.premultiply(qa.setFromAxisAngle(v.copy(fluidW).normalize(), spin)).normalize();
    stir += (clamp(fluidW.length() / 9, 0, 1) * (calm.matches ? .2 : 1) - stir) * Math.min(1, dt * 4);
    if (mode === 'rest') { reveal = Math.min(1, reveal + dt / 1.5); yawV += ((yawTo - yaw) * 34 - yawV * 8.5) * dt; yaw += yawV * dt; } else yawTo = yaw;
    glow += ((mode === 'rest' && win >= 0 ? .62 + .38 * Math.exp(-Math.max(0, reveal - .35) * 5) + .06 * Math.sin(clock * 1.7) : 0) - glow) * Math.min(1, dt * 4); warm += (focus - warm) * Math.min(1, dt * 9);

    dish.rotation.y = yaw; die.position.set(s[0], s[1], s[2]); die.quaternion.set(s[3], s[4], s[5], s[6]); dish.updateMatrixWorld(true);
    // the camera leans after the die, steps back while it flies, and rises to read the answer
    v.copy(die.position).applyAxisAngle(AY, yaw); const sp = Math.min(1, Math.hypot(s[7], s[8], s[9]) / 9), soft = calm.matches ? 1 : Math.min(1, dt * 3.6);
    eye.x += (v.x * (mode === 'rest' ? 1 : .72) - eye.x) * soft; eye.z += (v.z * (mode === 'rest' ? 1 : .72) - eye.z) * soft; eye.back += ((mode === 'rest' ? 0 : .9 + sp * 1.6) - eye.back) * soft * .8; eye.pitch += ((mode === 'rest' ? win >= 0 ? 1.16 : 1.02 : .9) - eye.pitch) * soft * .7;
    const d = base + eye.back; camera.position.set(eye.x, .72 + Math.sin(eye.pitch) * d, eye.z + Math.cos(eye.pitch) * d); camera.lookAt(eye.x, .72 + s[1] * .06, eye.z); camera.updateMatrixWorld();
    // uniforms
    u.uPos.value.copy(v); const m = u.uToWorld.value.setFromMatrix4(die.matrixWorld); u.uCam.value.copy(camera.position); die.worldToLocal(u.uCam.value);
    q.copy(fluid).invert().multiply(die.quaternion); u.uFluid.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)); u.uTime.value = calm.matches ? 0 : clock; u.uStir.value = stir; u.uWin.value = win; u.uGlow.value = glow; u.uWarm.value = warm;
    U.uDie.value.set(s[0], s[1], s[2]); U.uFocus.value = warm * (1 - clamp((s[1] - .8) * 2, 0, 1)); U.uLit.value = glow; v2.set(.774, 0, .633).applyAxisAngle(AY, -yaw); U.uSun.value.set(v2.x, v2.z);
    lens.look.focus = camera.position.distanceTo(v) - .55; lens.render(scene, camera, calm.matches ? 0 : clock);
    // keep the button on the die
    v2.copy(v).project(camera); const px = size[1] / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(v)) * 1.0; button.style.width = button.style.height = px * 2 + 'px'; button.style.transform = `translate(${(v2.x + 1) / 2 * size[0] - px}px,${(1 - v2.y) / 2 * size[1] - px}px)`;
    wake();
  }
  function wake() { if (!raf && visible && !gone && !document.hidden) raf = requestAnimationFrame(frame); }
  function resize() {
    const W = element.clientWidth || 1, H = element.clientHeight || 1; size = [W, H];
    renderer.setPixelRatio(pace.ratio(W, H)); renderer.setSize(W, H, false); const b = renderer.getDrawingBufferSize(new THREE.Vector2()); lens.resize(b.x, b.y);
    camera.aspect = W / H; camera.updateProjectionMatrix(); base = Math.max(7.9, 2.7 / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect)); wake();
  }
  const ro = new ResizeObserver(resize); ro.observe(element); resize();
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; before = performance.now(); wake(); }); io.observe(element);
  on(document, 'visibilitychange', () => { before = performance.now(); wake(); });
  on(canvas, 'webglcontextlost', e => { e.preventDefault(); gone = true; canvas.style.visibility = 'hidden'; element.style.background = `center/cover url("${new URL('./still.webp', import.meta.url)}")`; });
  on(canvas, 'webglcontextrestored', () => { gone = false; env = light(); scene.environment = env.texture; canvas.style.visibility = ''; element.style.background = ''; before = performance.now(); wake(); });
  before = performance.now(); wake();
  return {
    throw: toss, get value() { return value; },
    destroy() { cancelAnimationFrame(raf); visible = false; ro.disconnect(); io.disconnect(); off.forEach(f => f()); bin.forEach(b => b.dispose()); env.dispose(); lens.dispose(); renderer.dispose(); for (const n of [canvas, button, live]) n.remove(); },
  };
}
/** For tests: draw n throws without a picture. */
export const sample = n => Array.from({ length: n }, () => { const f = new Float64Array(13); f.set([0, IN + .02, 0, 0, 0, 0, 1, 1, 10.5, 1, 9, 3, -4]); const p = foresee(f); const s = Float64Array.from(p.first), e = settleRun(s); return { value: p.value, shown: NUMBER[e.at], tries: p.tries, steps: p.steps }; });

/* ---- shapes ---- */
/* Flat faces, rolled edges, ball corners: the exact shape a rounded die has. */
function rounded() {
  const pos = [], nor = [], face = [], K = 5;
  const put = (c, n, f) => { const p = c.clone().multiplyScalar(CORNER).addScaledVector(n, ROUND); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); face.push(f); };
  const slerp = (a, b, t) => a.clone().lerp(b, t).normalize();
  const tri = (a, b, c, f) => { const p = [a, b, c].map(([x, n]) => x.clone().multiplyScalar(CORNER).addScaledVector(n, ROUND)), flip = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).dot(a[1]) < 0; for (const [x, n] of flip ? [a, c, b] : [a, b, c]) put(x, n, f); };
  FACES.forEach((f, i) => tri(...f.map(k => [VERTS[k], NORMAL[i]]), i));
  for (let i = 0; i < 20; i++) for (let j = i + 1; j < 20; j++) { const e = FACES[i].filter(k => FACES[j].includes(k)); if (e.length < 2) continue; const [a, b] = e.map(k => VERTS[k]);
    for (let k = 0; k < K; k++) { const m = slerp(NORMAL[i], NORMAL[j], k / K), n = slerp(NORMAL[i], NORMAL[j], (k + 1) / K); tri([a, m], [b, m], [a, n], -1); tri([b, m], [b, n], [a, n], -1); } }
  VERTS.forEach((v, k) => { const around = FACES.map((f, i) => i).filter(i => FACES[i].includes(k)), x = NORMAL[around[0]].clone().addScaledVector(v, -NORMAL[around[0]].dot(v)).normalize(), y = v.clone().cross(x); around.sort((a, b) => Math.atan2(NORMAL[a].dot(y), NORMAL[a].dot(x)) - Math.atan2(NORMAL[b].dot(y), NORMAL[b].dot(x)));
    around.forEach((i, n) => { const j = around[(n + 1) % 5]; for (let a = 0; a < K; a++) for (let r = 0; r < 3; r++) { const at = (t, q) => slerp(v, slerp(NORMAL[i], NORMAL[j], t), q / 3), A = [v, at(a / K, r)], B = [v, at((a + 1) / K, r)], Cc = [v, at(a / K, r + 1)], Dd = [v, at((a + 1) / K, r + 1)]; if (r) tri(A, B, Cc, -1); tri(B, Dd, Cc, -1); } }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('face', new THREE.Float32BufferAttribute(face, 1)); return g;
}
function turn(pts) {
  const p = []; pts.forEach((q, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return p.push(new THREE.Vector2(...q)); for (const n of [a, b]) { const d = Math.hypot(n[0] - q[0], n[1] - q[1]), k = Math.min(.03, d * .35) / d; p.push(new THREE.Vector2(q[0] + (n[0] - q[0]) * k, q[1] + (n[1] - q[1]) * k)); } });
  const g = new THREE.LatheGeometry(p, 160), uv = g.attributes.uv; let l = 0; const len = p.map((q, i) => (l += i ? q.distanceTo(p[i - 1]) : 0)); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, len[i % p.length] / 1.4); return g;
}
function felt() { const g = new THREE.CircleGeometry(TRAY + .03, 96); g.rotateX(-Math.PI / 2); return g; }

/* ---- textures ---- */
const NOISE = (() => { let s = 23; const r = () => (s = s * 16807 % 2147483647) / 2147483647, n = new Float32Array(65536).map(r);
  return (x, y, w = 256) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = (p, q) => n[(((q % w) + w) % w & 255) << 8 | (((p % w) + w) % w & 255)]; return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; }; })();
function numerals(keep) { // red: the number; green: the same, blurred, for the slope of the cut
  const S = 256, c = document.createElement('canvas'); c.width = S * 5; c.height = S * 4; const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (let i = 0; i < 20; i++) { const n = i + 1, x = (i % 5 + .5) * S, y = ((i / 5 | 0) + .5) * S; g.save(); g.translate(x, y + 46); g.scale(n > 9 ? .84 : 1, 1); g.font = '700 142px "Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif'; g.fillText(String(n), 0, 0); if (n === 6 || n === 9) { g.beginPath(); g.moveTo(0, 14); g.lineTo(9, 23); g.lineTo(0, 32); g.lineTo(-9, 23); g.fill(); } g.restore(); }
  const W = c.width, H = c.height, src = g.getImageData(0, 0, W, H).data; let a = new Float32Array(W * H).map((_, i) => src[i * 4]), b = new Float32Array(W * H);
  for (let k = 0; k < 4; k++) { const R = 3, st = k % 2 ? W : 1; for (let i = 0; i < a.length; i++) { let t = 0; for (let j = -R; j <= R; j++) t += a[i + j * st] || 0; b[i] = t / 7; } [a, b] = [b, a]; }
  const d = new Uint8Array(W * H * 4); for (let i = 0; i < a.length; i++) { d[i * 4] = src[i * 4]; d[i * 4 + 1] = a[i]; d[i * 4 + 3] = 255; }
  const t = keep(new THREE.DataTexture(d, W, H)); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function cloud(keep) { // three tiling fractal noises in one small volume
  const N = 48, d = new Uint8Array(N * N * N * 4); let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let ch = 0; ch < 3; ch++) { const f = new Float32Array(N * N * N); for (const [P, amp] of [[4, .5], [8, .28], [16, .15], [24, .07]]) { const L = new Float32Array(P * P * P).map(r), at = (x, y, z) => L[(z % P) * P * P + (y % P) * P + x % P];
    const ax = Array.from({ length: N }, (_, i) => { const x = i / N * P, k = Math.floor(x), t = x - k; return [k, t * t * (3 - 2 * t)]; });
    for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const [a, u] = ax[x], [b, v] = ax[y], [c, w] = ax[z], l = (p, q, t) => p + (q - p) * t; f[i] += amp * l(l(l(at(a, b, c), at(a + 1, b, c), u), l(at(a, b + 1, c), at(a + 1, b + 1, c), u), v), l(l(at(a, b, c + 1), at(a + 1, b, c + 1), u), l(at(a, b + 1, c + 1), at(a + 1, b + 1, c + 1), u), v), w); } }
    let lo = 9, hi = -9; for (const q of f) { if (q < lo) lo = q; if (q > hi) hi = q; } for (let i = 0; i < f.length; i++) d[i * 4 + ch] = (f[i] - lo) / (hi - lo) * 255; }
  const t = keep(new THREE.Data3DTexture(d, N, N, N)); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 4; t.needsUpdate = true; return t;
}
function relief(N, height, strength, colour, rough, keep, repeat) {
  const h = new Float32Array(N * N), a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4), c = new Uint8Array(N * N * 4);
  for (let i = 0; i < h.length; i++) h[i] = height(i % N, i / N | 0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * strength, dy = (h[(y + 1) % N * N + x] - h[(y + N - 1) % N * N + x]) * strength, n = 127.5 / Math.hypot(dx, dy, 1), r = rough(h[i], x, y) * 255;
    a.set([...colour(h[i], x, y).map(k => clamp(k, 0, 255)), 255], i * 4); b.set([r, r, r, 255], i * 4); c.set([127.5 - dx * n, 127.5 - dy * n, 127.5 + n, 255], i * 4);
  }
  const t = (d, s) => { const m = keep(new THREE.DataTexture(d, N, N)); m.wrapS = m.wrapT = THREE.RepeatWrapping; m.repeat.set(repeat, repeat); m.magFilter = THREE.LinearFilter; m.minFilter = THREE.LinearMipmapLinearFilter; m.generateMipmaps = true; m.anisotropy = 8; if (s) m.colorSpace = THREE.SRGBColorSpace; m.needsUpdate = true; return m; };
  return { map: t(a, 1), roughnessMap: t(b), normalMap: t(c) };
}
/* Oxblood leather, pebbled, with a gilt border tooled into it. One texture for the whole disc. */
const hide = keep => { const N = 1024, cellD = (x, y, P) => { let a = 9, b = 9; const i = Math.floor(x), j = Math.floor(y); for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const p = i + n, q = j + m, d = (p + .15 + .7 * NOISE(p, q, P) - x) ** 2 + (q + .15 + .7 * NOISE(p + 71, q + 31, P) - y) ** 2; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.sqrt(b) - Math.sqrt(a); };
  const R = (x, y) => Math.hypot(x - N / 2, y - N / 2) / (N / 2) * (TRAY + .03);
  const tool = (x, y) => { const r = R(x, y), a = Math.atan2(y - N / 2, x - N / 2); const line = q => Math.exp(-(((r - q) / .009) ** 2)); let t = Math.max(line(2.3), line(2.34), line(2.6)); const k = 40, p = ((a / TAU * k) % 1 + 1) % 1 - .5, u = p * TAU / k * 2.47, w = r - 2.47, d = Math.abs(u) * 1.15 + Math.abs(w); t = Math.max(t, Math.exp(-(((d - .085) / .011) ** 2)), d < .026 ? 1 : 0); return Math.min(1, t); };
  return relief(N, (x, y) => Math.min(.5, cellD(x / 8, y / 8, 128)) * 1.5 + NOISE(x / 3, y / 3) * .3 - tool(x, y) * 1.6, .8, (h, x, y) => { const t = tool(x, y), n = NOISE(x / 60, y / 60) * .5 + NOISE(x / 17, y / 17) * .3, k = .62 + h * .16 + n * .28, wear = NOISE(x / 5, y / 5) > .3 ? 1 : .55; return [112 * k * (1 - t) + 205 * t * wear, 26 * k * (1 - t) + 146 * t * wear, 22 * k * (1 - t) + 66 * t * wear]; }, (h, x, y) => clamp(.72 - h * .14 + NOISE(x / 40, y / 40) * .12 - tool(x, y) * .2, .25, 1), keep, 1); };
const grain = keep => relief(512, (x, y) => NOISE(x / 16, y / 2, 256) * .7 + NOISE(x / 64, y / 8, 64) + (NOISE(x / 8, y / 1, 256) > .86 ? -.9 : 0), .35, (h, x, y) => { const k = .45 + .5 * NOISE(x / 64, y / 8, 64) + .25 * NOISE(x / 16, y / 2, 256); return [150 * k, 78 * k, 42 * k]; }, h => clamp(.5 - h * .06, .3, .8), keep, 1);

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
