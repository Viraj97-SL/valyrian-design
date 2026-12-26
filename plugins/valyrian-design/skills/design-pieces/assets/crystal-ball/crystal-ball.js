/**
 * Crystal ball: ask it, and the answer gathers out of the mist in the glass.
 *
 * The trick: the sphere is solved, not modelled. Each pixel's ray is bent into the glass by
 * Snell's law, walked along its chord through mist, and bent out again into a path-traced
 * panorama of the room, so the window and the shelf hang upside down as they would.
 * The mist is a small real fluid (velocity, pressure, dye) seen through a volume of noise,
 * which is why a finger can draw in it. The answer is a sheet of light through the middle
 * of the ball, magnified by the same glass.
 */
const url = f => new URL(f, import.meta.url).href;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; precision mediump sampler3D; out vec4 o;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;

/* ---- the fluid: xy velocity, z mist, on a square that holds the middle slice of the ball */
const ADVECT = HEAD + `uniform sampler2D tF; uniform vec4 uHand, uPush; uniform float uDt, uTime, uSpin, uPart, uCalm, uIdle;
void main(){ vec2 uv = gl_FragCoord.xy/SIZE, p = uv*2.-1.; float r = length(p); vec3 f = texture(tF,uv).xyz;
  vec3 a = texture(tF,uv-f.xy*uDt*.5).xyz; a.xy *= exp(-uDt*.55); a.z *= exp(-uDt*(.10+.25*uPart*smoothstep(.75,.1,r)));
  // slow weather of its own, a gathering whirl when asked, a parting push when the answer comes
  float t = uTime*.13; vec2 e = vec2(.05,0.); float n0 = vn(p*2.1+t), nx = vn((p+e)*2.1+t), ny = vn((p+e.yx)*2.1+t);
  a.xy += vec2(ny-n0,n0-nx)*uDt*5.*uCalm*(1.-uSpin*.6);
  a.xy += (vec2(-p.y,p.x)*2.6-p*.55)*uSpin*uDt*1.7*smoothstep(1.,.6,r);
  a.xy += p/(r+.15)*uPart*uDt*1.1*smoothstep(.9,.2,r);
  a.z += uDt*(uSpin*.42*smoothstep(1.,.3,r)*smoothstep(.25,.7,vn(p*3.+t*9.))+uIdle*.10*smoothstep(.45,.75,vn(p*3.+t*3.)));
  // a hand: a stroke from where it was to where it is
  vec2 d = uHand.zw-uHand.xy, k = p-uHand.xy; float l = clamp(dot(k,d)/max(dot(d,d),1e-6),0.,1.); float g = exp(-dot(k-d*l,k-d*l)/(uPush.w*uPush.w));
  a.xy += (uPush.xy-a.xy)*g*min(1.,uPush.z*uDt*14.); a.z += g*uPush.z*uDt*4.2;
  float wall = smoothstep(1.,.86,r); o = vec4(a.xy*mix(.6,1.,wall),min(a.z,1.6)*mix(.9,1.,wall),1.); }`;
const PRESS = HEAD + `uniform sampler2D tF, tP; void main(){ vec2 e = vec2(1./SIZE,0.), uv = gl_FragCoord.xy*e.x;
  float div = .5*(texture(tF,uv+e).x-texture(tF,uv-e).x+texture(tF,uv+e.yx).y-texture(tF,uv-e.yx).y);
  o = vec4((texture(tP,uv+e).x+texture(tP,uv-e).x+texture(tP,uv+e.yx).x+texture(tP,uv-e.yx).x-div)*.25,0.,0.,1.); }`;
const FREE = HEAD + `uniform sampler2D tF, tP; void main(){ vec2 e = vec2(1./SIZE,0.), uv = gl_FragCoord.xy*e.x; vec3 f = texture(tF,uv).xyz;
  f.xy -= .5*vec2(texture(tP,uv+e).x-texture(tP,uv-e).x,texture(tP,uv+e.yx).x-texture(tP,uv-e.yx).x); o = vec4(f,1.); }`;

// The plates were rendered from 12 units away, looking a little down. All lengths are in ball radii.
const CAM = [0, -12, 1.55], AIM = [0, 0, -.28], DIST = Math.hypot(12, 1.83), FWD = [0, 12 / DIST, -1.83 / DIST], UP = [0, 1.83 / DIST, 12 / DIST];
const CENTRE = -(CAM[1] * UP[1] + CAM[2] * UP[2]);                        // how far the ball sits above the middle of the plate
const f3 = a => `vec3(${a.map(v => v.toFixed(6)).join(',')})`;

const VIEW = HEAD + `
uniform sampler2D tNear, tWide, tMask, tRoom, tF, tText; uniform sampler3D tFog; uniform vec2 uRes, uLook; uniform vec3 uGlowA, uGlowB;
uniform float uScale, uLift, uTime, uDim, uSpin, uShow, uGone, uFocus, uPress, uLit;
const vec3 C = ${f3(CAM)}, F = ${f3(FWD)}, U = ${f3(UP)}; const float D = ${DIST.toFixed(5)}, PI = 3.14159265;
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }
vec3 enc(vec3 c){ c = max(c,0.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
// room seen from point p in direction d; windows are far brighter than a picture can store
vec3 room(vec3 p, vec3 d, float l, float boost){
  float t = 8.; if(d.z<-.02) t = min(t,(-1.5-p.z)/d.z); vec3 k = normalize(p+d*max(t,.2));
  vec3 c = lin(textureLod(tRoom,vec2(.5+atan(k.x,k.y)/(2.*PI),.5+asin(clamp(k.z,-1.,1.))/PI),l).rgb);
  return c*(1.+boost*smoothstep(.42,.90,min(c.r,min(c.g,c.b)))); }
float fogAt(vec3 p, out float light){
  float r = length(p), a = uTime*.10+uSpin*0.; vec2 uv = p.xz*.5+.5; vec3 f = texture(tF,uv).xyz;
  float slab = exp(-p.y*p.y*3.2);
  vec3 w = p; w.xz -= f.xy*.10*slab; float c = cos(a+r*.8), s = sin(a+r*.8); w.xy = mat2(c,s,-s,c)*w.xy;
  vec3 q = w*.36+vec3(0.,0.,-uTime*.010); vec2 b = texture(tFog,q*.9+.31).rg-.5; q += vec3(b,b.x*b.y*2.)*.22;
  vec2 n = texture(tFog,q).rg; float n2 = texture(tFog,q*2.7+.17).r; float body = n.r*.68+n2*.32;
  float strand = pow(1.-abs(2.*body-1.),5.);
  float d = smoothstep(.47,.80,body)*.85 + strand*strand*.62;
  float dye = f.z*slab; d = d*(.40+1.5*dye)+dye*smoothstep(.22,.72,body)*1.45;
  d *= smoothstep(.84,.34,r); light = clamp(.42+(n.g-.5)*2.2+(n2-.5)*.8+p.z*.40-p.x*.30,0.,1.4)+dye*.22; return d; }
float glyph(vec2 p, float l){ vec2 uv = (p-vec2(0.,.20))*vec2(1.,2.)/1.09+.5; if(abs(uv.x-.5)>.5||abs(uv.y-.5)>.5) return 0.; return textureLod(tText,uv,l).r; }
vec3 roll(vec3 c){ vec3 h = max(c-.6,0.); return min(c,.6)+.4*(1.-exp(-h/.55)); }
void main(){
  vec2 q = (gl_FragCoord.xy-.5*uRes)/uScale; q.y -= uLift; float px = 1./uScale;
  vec2 nu = q/4.3+.5; float near = smoothstep(2.13,1.95,max(abs(q.x),abs(q.y)));
  vec3 col = near<1. ? lin(texture(tWide,q/8.6+.5).rgb) : vec3(0.); if(near>0.) col = mix(col,lin(texture(tNear,nu).rgb),near);
  float dim = mix(1.,.40,uDim); vec3 glow = mix(uGlowA*uSpin*.55,uGlowB,uShow*(1.-uGone));
  // light from the vision, on the cloth and the bronze
  vec2 qc = q-vec2(0.,${CENTRE.toFixed(5)}); float rr = length(qc); vec2 qt = q-vec2(0.,-1.05);
  col = col*dim + col*glow*uLit*(1.7*exp(-dot(qt*vec2(.62,1.25),qt*vec2(.62,1.25))*1.1)+.9*exp(-max(rr-.9,0.)*3.));
  float claw = near>0. ? texture(tMask,nu).r : 0.;
  vec3 rd = normalize(F*D+vec3(q.x,0.,0.)+U*q.y); float b = dot(C,rd), h2 = max(dot(C,C)-b*b,0.), h = sqrt(h2), edge = clamp((1.-h)*uScale+.5,0.,1.);
  col += (glow*uLit*.10+uFocus*vec3(1.,.76,.42)*.55*exp(-pow((rr-1.055)/.012,2.)))*exp(-max(rr-1.,0.)*5.)*(1.-claw);
  if(edge>0.){
    float hc = min(h2,.9985); vec3 P = C+rd*(-b-sqrt(1.-hc)); P = normalize(P); vec3 N = P; float nv = clamp(-dot(N,rd),0.,1.);
    float Fr = .040+.96*pow(1.-nv,5.);
    vec3 refl = reflect(rd,N); refl.xy += uLook*.035; vec3 R = room(P,normalize(refl),.5+5.5*pow(1.-nv,2.2),13.);
    vec3 T = refract(rd,N,1./1.52); float len = -2.*dot(P,T); vec3 Q = P+T*len, Nq = -normalize(Q);
    // out through the back, a little differently for each colour
    vec3 back = vec3(0.); for(int i=0;i<3;i++){ float ior = 1.505+float(i)*.016; vec3 t = refract(rd,N,1./ior); float l = -2.*dot(P,t); vec3 e = P+t*l, x = refract(t,-normalize(e),ior); if(dot(x,x)<.01) x = reflect(t,-normalize(e));
      vec3 s = room(e,normalize(x),.3,2.6); back[i] = s[i]; }
    // the far wall of the glass gives a second, fainter window, upside down
    vec3 r2 = reflect(T,Nq); float l2 = -2.*dot(Q,r2); vec3 Q2 = Q+r2*l2, x2 = refract(r2,-normalize(Q2),1.52); vec3 ghost = room(Q2,normalize(x2+1e-4),1.2,13.)*.042;
    back = back*back*.9+back*.95; back *= exp(-len*vec3(.07,.045,.06))*mix(1.,.26,uDim);
    // walk the chord through the mist
    // solid glass: the rim gathers a dark band, then a hair of light; the lamp comes to a point low on the far side
    const vec3 K = vec3(-.6461,.2625,.7168); float band = smoothstep(.74,.935,h)*(1.-smoothstep(.962,.988,h)); back *= 1.-.80*band;
    float spot = pow(max(dot(normalize(Q),-K),0.),70.)+.8*pow(max(dot(P,-K),0.),110.); back += vec3(1.,.86,.62)*spot*1.5*mix(1.,.6,uDim);
    float jit = .2+.6*fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime)*19.,vec2(.06711056,.00583715)))); vec3 mist = vec3(0.); float thr = 1.; const int STEPS = 22; float ds = len/float(STEPS);
    float tp = abs(T.y)>.05 ? -P.y/T.y : -1.; vec3 S = P+T*tp; float inside = tp>0.&&tp<len ? 1. : 0.;
    float halo = inside*uShow*(1.-uGone)*glyph(S.xz,5.);
    for(int i=0;i<STEPS;i++){ vec3 p = P+T*ds*(float(i)+jit); float li, d = fogAt(p,li); d *= 1.-.80*clamp(halo*3.,0.,1.)*exp(-p.y*p.y*4.); d *= 1.-.70*uShow*smoothstep(.80,.30,length(p.xz)); d *= 1.+.9*uShow*smoothstep(.45,.9,length(p)); float a = 1.-exp(-d*ds*(2.5+2.6*uSpin));
      vec3 c = mix(vec3(.050,.062,.115),vec3(.74,.79,.86),clamp(li*li*.95,0.,1.))*mix(1.,.62,uDim)*mix(1.,mix(.40,.85,smoothstep(.35,.85,length(p.xz))),uShow*(1.-uGone)); c += uGlowA*uSpin*1.5*exp(-dot(p,p)*3.2)*(.3+d);
      if(uShow>.01){ float lampy = glyph(p.xz,4.2)*exp(-p.y*p.y*9.); c += uGlowB*uShow*(1.-uGone*.6)*(.16*exp(-dot(p,p)*3.)+2.6*lampy); a = max(a,1.-exp(-lampy*ds*1.1*uShow)); } mist += thr*a*c; thr *= 1.-a; }
    vec3 body = back*thr+mist;
    // the answer: strokes of light with depth. Seven sheets, each seen along its own bent ray, so letters recede into the glass
    if(uShow>.002){ vec3 lum = vec3(0.); float shade = 0.;
      for(int i=6;i>=0;i--){ float y = -.13+float(i)*.036, k = float(i)/6., t = (y-P.y)/T.y; if(t<0.||t>len) continue; vec2 s = (P+T*t).xz;
        vec2 wob = vec2(vn(s*7.+uTime*.7+k*3.),vn(s*7.-uTime*.6+9.+k*3.))-.5; s += wob*(.008+.22*(1.-uShow)*(1.-uShow)+.24*uGone*uGone); s.y -= uGone*.10*vn(s*4.);
        float n = vn(s*13.+3.)*.55+vn(s*37.)*.25+(.5+s.x*.62)*.35, form = smoothstep(n-.10,n+.16,uShow*1.35-k*.10)*(1.-smoothstep(n-.15,n+.15,uGone*1.3));
        float ink = glyph(s,i==0?0.:.6+k*2.2), core = i==0 ? .95+.25*vn(s*9.+uTime*.9) : .23*(1.-k*.72);
        lum = lum*(1.-ink*form*(i==0?.55:.12))+mix(uGlowB,uGlowB*vec3(.95,.52,.26),k)*ink*form*core*1.35; if(i==0){ lum += vec3(1.,.93,.80)*pow(ink,3.)*form*.62; shade = glyph(s,3.2)*form; } }
      body = body*(1.-.55*shade)+lum; }
    R += vec3(1.,.95,.86)*26.*smoothstep(.9950,.9972,dot(normalize(refl),K)); vec3 c = (body+ghost)*(1.-Fr)+R*Fr*mix(1.,.72,uDim)*mix(1.,.45,uShow*(1.-uGone)*smoothstep(.93,.6,h));
    float hair = smoothstep(.966,.990,h); c += (vec3(.72,.82,1.)*(.10+.55*pow(max(dot(N.xz,normalize(vec2(-.8,.6))),0.),2.))+vec3(1.,.55,.22)*.34*pow(max(N.x,0.),3.)+glow*uLit*.8)*hair*dim;   // light piped round the rim
    c *= 1.-.55*(near>0. ? textureLod(tMask,nu+vec2(-.004,.004),4.).r : 0.);         // where bronze holds it
    c += uFocus*vec3(1.,.76,.42)*.35*pow(1.-nv,2.5);
    col = mix(col,c,edge*(1.-claw));
  }
  vec2 v = gl_FragCoord.xy/uRes-.5; col *= 1.-.50*smoothstep(.10,.62,dot(v,v)*1.5);
  col = enc(roll(col*1.04)); col += (h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.020; o = vec4(col,1.); }`;

const CSS = `
.cb{position:relative;overflow:hidden;background:#4a3423 center/cover no-repeat;color:#ffe2ac;-webkit-user-select:none;user-select:none}
.cb canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .6s}
.cb[data-ready] canvas{opacity:1}
.cb-ball{position:absolute;left:50%;top:50%;padding:0;border:0;background:none;border-radius:50%;transform:translate(-50%,-50%);cursor:pointer;touch-action:pan-y;outline:none;-webkit-tap-highlight-color:transparent;width:46%;aspect-ratio:1}
.cb-say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.cb[data-plain] .cb-ball:focus-visible{outline:3px solid #ffe2ac}
.cb[data-plain] .cb-say{width:auto;height:auto;clip-path:none;white-space:normal;left:50%;top:40%;transform:translate(-50%,-50%);max-width:15ch;text-align:center;font-size:clamp(18px,4vh,34px);line-height:1.15;text-shadow:0 0 12px #000,0 0 3px #000;pointer-events:none}`;

const ANSWERS = ['Yes, and soon', 'Not by this road', 'Ask again at dusk', 'It has already begun', 'Only if you go alone', 'The tide says yes', 'Someone already knows', 'Wait for the third sign', 'No. Be glad of it', 'What you lost is near'];
const SIZE = 144;
let face = null; const letters = () => face ??= new FontFace('Fraunces Vision', `url("${url('./fraunces-italic.woff2')}")`).load().then(f => document.fonts.add(f)).catch(() => {});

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
 * options: { answers=[...], answer=(question)=>string|Promise<string> (overrides the list), label='Ask the crystal ball',
 *            hold=6.5 (seconds an answer stays), glow='#ffbe5c', mist='#7fa4d8', font (CSS family for the answer), fallback }
 * api:     ask(question='') -> Promise<string>, answer (last one), busy, stir(x, y, dx, dy), destroy()
 * events:  ask {question}, answer {question, answer}, fade
 */
export function mount(element, options = {}) {
  const o = { answers: ANSWERS, answer: null, label: 'Ask the crystal ball', hold: 6.5, glow: '#ffbe5c', mist: '#7fa4d8', font: '"Fraunces Vision",Georgia,serif', fallback: url('./quiet.webp'), ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const emit = (n, detail) => element.dispatchEvent(new CustomEvent(n, { detail, bubbles: true }));
  const css = document.createElement('style'); css.textContent = CSS;
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const ball = document.createElement('button'); ball.type = 'button'; ball.className = 'cb-ball'; ball.setAttribute('aria-label', o.label);
  const say = document.createElement('div'); say.className = 'cb-say'; say.setAttribute('role', 'status');
  element.classList.add('cb'); element.append(css, canvas, ball, say);

  // phases: idle -> gather (mist closes in; lasts at least 1.7 s and until the answer is known) -> show -> fade -> idle
  let phase = 'idle', age = 0, last = '', pending = null, turn = 0, deck = [], S = null, dead = false, timer = 0;
  const draw = () => { if (!deck.length) { deck = [...o.answers]; for (let i = deck.length; i > 1;) { const j = Math.floor(Math.random() * i--); [deck[i], deck[j]] = [deck[j], deck[i]]; } if (deck.length > 1 && deck.at(-1) === last) deck.unshift(deck.pop()); } return deck.pop() ?? ''; };
  const go = p => { phase = p; age = 0; ball.toggleAttribute('aria-busy', false); if (p === 'gather') ball.setAttribute('aria-busy', 'true'); if (p === 'fade') emit('fade', {}); S?.wake(); };
  function reveal() { last = pending.text; S?.write(last); say.textContent = last; emit('answer', { question: pending.question, answer: last }); pending.done(last); pending = null; go('show'); }
  function ask(question = '') {
    if (pending) return pending.promise; const mine = ++turn, p = pending = { question, text: null }; p.promise = new Promise(r => { p.done = r; });
    emit('ask', { question }); say.textContent = ''; go('gather');
    Promise.resolve().then(() => o.answer ? o.answer(question) : draw()).catch(() => 'The glass is silent').then(t => { if (mine === turn && !dead) { p.text = String(t); if (!S) timer = setTimeout(reveal, 700); } });
    return p.promise;
  }
  // called by the clock
  function advancePhase(dt) { age += dt; if (phase === 'gather' && pending?.text != null && age > (calm.matches ? .9 : 1.7)) reveal(); else if (phase === 'show' && age > o.hold) go('fade'); else if (phase === 'fade' && age > 2.2) go('idle'); }

  const undo = [], listen = (n, t, f) => { n.addEventListener(t, f); undo.push(() => n.removeEventListener(t, f)); };
  let moved = 0; listen(ball, 'click', e => { if (e.detail && moved > 10) return; ask(); });
  const api = { ask, get answer() { return last; }, get busy() { return phase === 'gather'; }, stir: (x, y, dx = 0, dy = 0) => S?.stir(x, y, dx, dy),
    destroy() { dead = true; clearTimeout(timer); pending?.done(''); undo.forEach(f => f()); S?.destroy(); [css, canvas, ball, say].forEach(n => n.remove()); element.classList.remove('cb'); element.removeAttribute('data-ready'); element.removeAttribute('data-plain'); element.style.backgroundImage = ''; } };
  const pics = ['./near.webp', './wide.webp', './mask.webp', './room.webp'].map(async f => { const i = new Image(); i.decoding = 'async'; i.src = url(f); await i.decode(); return i; });
  api.ready = Promise.all([...pics, letters()]).then(p => { if (!dead) { S = build(p); element.setAttribute('data-ready', ''); } }).catch(why => { console.warn('crystal-ball: showing the still.', why); if (!dead) { element.style.backgroundImage = `url("${o.fallback}")`; element.setAttribute('data-plain', ''); if (pending?.text != null) reveal(); } });
  return api;

  function build(pics) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('WebGL2 float targets missing');
    const program = frag => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag.replaceAll('SIZE', SIZE.toFixed(1))]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); gl.deleteShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); }
      gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    const pictures = (img, wrap = gl.MIRRORED_REPEAT) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const field = fmt => { const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, SIZE, SIZE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { tex, fbo }; };
    // tiling noise, 40 cubed: clouds in red, one soft octave in green
    const M = 40, fog = (() => { const oct = f => { const g = Float32Array.from({ length: f ** 3 }, Math.random), w = i => ((i % f) + f) % f, s = t => t * t * (3 - 2 * t); return (x, y, z) => { x *= f / M; y *= f / M; z *= f / M; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = s(x - X), v = s(y - Y), q = s(z - Z); let r = 0; for (let k = 0; k < 8; k++) { const a = k & 1, b = k >> 1 & 1, c = k >> 2; r += g[w(X + a) + f * (w(Y + b) + f * w(Z + c))] * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? q : 1 - q); } return r; }; };
      const n = [oct(4), oct(8), oct(20)], lo = oct(5), d = new Uint8Array(M ** 3 * 2); let i = 0; for (let z = 0; z < M; z++) for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const v = n[0](x, y, z) * .55 + n[1](x, y, z) * .30 + n[2](x, y, z) * .15; d[i++] = clamp(((v - .5) * 1.75 + .5) * 255, 0, 255); d[i++] = lo(x, y, z) * 255; } return d; })();
    const page = document.createElement('canvas'); page.width = 1024; page.height = 512; const pen = page.getContext('2d', { willReadFrequently: false });
    let G;
    function make() {
      G = { vao: gl.createVertexArray(), advect: program(ADVECT), press: program(PRESS), free: program(FREE), view: program(VIEW), near: pictures(pics[0]), wide: pictures(pics[1]), mask: pictures(pics[2]), room: pictures(pics[3], gl.REPEAT), text: pictures(page), f: [field(gl.RGBA16F), field(gl.RGBA16F)], p: [field(gl.RGBA16F), field(gl.RGBA16F)] };
      G.fog = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, G.fog); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, M, M, M, 0, gl.RG, gl.UNSIGNED_BYTE, fog); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
    }
    function write(text) {
      pen.fillStyle = '#000'; pen.fillRect(0, 0, 1024, 512); pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
      // weigh every way of breaking it into one to four lines: large letters win, lone words and lopsided lines lose
      const words = text.trim().split(/\s+/).slice(0, 32), W = l => pen.measureText(l).width; let best = { score: -1, size: 40, lines: [text] }; pen.font = `100px ${o.font}`;
      const weigh = lines => { let size = 190; lines.forEach((l, i) => { const y = Math.abs(i - (lines.length - 1) / 2) + .5; for (let k = 0; k < 40; k++) { const h = y * size * 1.02 / 252, room = 940 * Math.sqrt(Math.max(0, 1 - h * h)); if (W(l) * size / 100 <= room) break; size *= .95; } });
        const w = lines.map(W), wide = Math.max(...w), slack = w.reduce((a, v) => a + 1 - v / wide, 0) / lines.length; const alone = words.length > 2 ? lines.filter((l, i) => !l.includes(' ') && (i === 0 || i === lines.length - 1)).length : 0; const score = size * (1 - .55 * slack) * (alone ? .55 : 1); if (score > best.score) best = { score, size, lines }; };
      const split = (from, lines) => { if (from === words.length) return weigh(lines); if (lines.length === 4) return; for (let to = from + 1; to <= words.length; to++) split(to, [...lines, words.slice(from, to).join(' ')]); }; split(0, []);
      pen.font = `${best.size}px ${o.font}`; best.lines.forEach((l, i) => pen.fillText(l, 512, 256 + (i - (best.lines.length - 1) / 2) * best.size * 1.02 + best.size * .02));
      gl.bindTexture(gl.TEXTURE_2D, G.text); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page); gl.generateMipmap(gl.TEXTURE_2D);
    }
    make();

    let W = 1, H = 1, scale = 1, css_ = 1; const pace = pacer(); const lift = .02;
    function resize() { const w = Math.max(1, element.clientWidth), h = Math.max(1, element.clientHeight), dpr = pace.ratio(w, h); W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr); css_ = Math.min(h * .262, w * .40); scale = css_ * dpr;
      ball.style.width = ball.style.height = `${css_ * 2}px`; ball.style.aspectRatio = 'auto'; ball.style.top = `${h / 2 - (CENTRE + lift) * css_}px`; }
    const bind = (prog, list) => { gl.useProgram(prog.p); list.forEach(([n, t, three], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(three ? gl.TEXTURE_3D : gl.TEXTURE_2D, t); gl.uniform1i(prog.u[n], i); }); return prog.u; };
    const into = f => { gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); }, gA = hex(o.mist), gB = hex(o.glow);
    const hand = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, k: 0, on: false, down: false }, look = { x: 0, y: 0, tx: 0, ty: 0 };
    let time = Math.random() * 40, spin = 0, part = 0, show = 0, gone = 0, dim = 0, lit = 0, focus = 0;
    const near = (v, to, r, dt) => v + (to - v) * (1 - Math.exp(-r * dt));
    function tick(dt) {
      time += dt * (calm.matches ? .3 : 1); advancePhase(dt); const slow = calm.matches ? .35 : 1;
      spin = near(spin, phase === 'gather' ? slow : 0, phase === 'gather' ? 2.2 : 1.6, dt); part = near(part, phase === 'show' && age < 1.6 ? slow : 0, 3, dt);
      show = phase === 'show' ? ease(age / 1.5) : phase === 'fade' ? 1 : 0; gone = phase === 'fade' ? ease(age / 1.9) : 0;
      dim = near(dim, phase === 'gather' ? .75 : phase === 'show' ? 1 : 0, phase === 'idle' || phase === 'fade' ? 1.1 : 2.4, dt); lit = near(lit, phase === 'gather' ? .8 : phase === 'show' ? 1.05 + .06 * Math.sin(time * 1.7) : 0, 2.4, dt);
      focus = near(focus, ball.matches(':focus-visible') ? 1 : 0, 12, dt); look.x = near(look.x, look.tx, 5, dt); look.y = near(look.y, look.ty, 5, dt);
      const k = hand.on ? hand.k : 0; hand.k *= Math.exp(-dt * 9);
      gl.bindVertexArray(G.vao); gl.viewport(0, 0, SIZE, SIZE);
      let u = bind(G.advect, [['tF', G.f[0].tex]]); gl.uniform4f(u.uHand, hand.px, hand.py, hand.x, hand.y); gl.uniform4f(u.uPush, hand.vx, hand.vy, k, .12); gl.uniform1f(u.uDt, dt); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uSpin, spin); gl.uniform1f(u.uPart, part); gl.uniform1f(u.uCalm, slow); gl.uniform1f(u.uIdle, phase === 'show' ? 0 : 1); into(G.f[1]); G.f.reverse(); hand.px = hand.x; hand.py = hand.y;
      for (let i = 0; i < 8; i++) { bind(G.press, [['tF', G.f[0].tex], ['tP', G.p[0].tex]]); into(G.p[1]); G.p.reverse(); }
      bind(G.free, [['tF', G.f[0].tex], ['tP', G.p[0].tex]]); into(G.f[1]); G.f.reverse();
    }
    function view() {
      gl.bindVertexArray(G.vao); const u = bind(G.view, [['tNear', G.near], ['tWide', G.wide], ['tMask', G.mask], ['tRoom', G.room], ['tF', G.f[0].tex], ['tText', G.text], ['tFog', G.fog, true]]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uLook, look.x, look.y); gl.uniform3fv(u.uGlowA, gA); gl.uniform3fv(u.uGlowB, gB);
      for (const [k, v] of Object.entries({ uScale: scale, uLift: lift, uTime: time, uDim: dim, uSpin: spin, uShow: show, uGone: gone, uFocus: focus, uLit: lit })) gl.uniform1f(u[k], v); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /* ---- the hand. The glass magnifies about one and a half times, so the stroke is brought back to scale. */
    const stir = (x, y, dx, dy) => { hand.x = clamp(x / 1.45, -.8, .8); hand.y = clamp(y / 1.45, -.8, .8); if (!hand.on) { hand.px = hand.x; hand.py = hand.y; } hand.on = true; hand.vx = clamp(dx, -3, 3); hand.vy = clamp(dy, -3, 3); hand.k = Math.min(1, hand.k + Math.hypot(dx, dy) * (hand.down ? .8 : .42)); wake(); };
    let ox = 0, oy = 0, ot = 0;
    listen(element, 'pointermove', e => { const b = element.getBoundingClientRect(); look.tx = calm.matches ? 0 : (e.clientX - b.left) / b.width * 2 - 1; look.ty = calm.matches ? 0 : (e.clientY - b.top) / b.height * 2 - 1; });
    listen(ball, 'pointerdown', e => { moved = 0; hand.down = true; ox = e.clientX; oy = e.clientY; ot = e.timeStamp; try { ball.setPointerCapture(e.pointerId); } catch {} });
    listen(ball, 'pointermove', e => { const b = ball.getBoundingClientRect(), t = clamp((e.timeStamp - ot) / 1000, 1 / 240, .1), dx = e.clientX - ox, dy = e.clientY - oy; ox = e.clientX; oy = e.clientY; ot = e.timeStamp; if (hand.down) moved += Math.hypot(dx, dy); if (Math.abs(dx) > b.width * .6) return; stir((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2, dx / b.width / t * .7, -dy / b.height / t * .7); });
    for (const t of ['pointerup', 'pointercancel']) listen(ball, t, () => { hand.down = false; }); listen(ball, 'pointerleave', () => { hand.on = false; });

    let raf = 0, lastT = 0, seen = true, held = false; const moving = () => hand.down || hand.k > .05 || phase === 'gather' || phase === 'fade' || phase === 'show' && age < 1.7 || Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > .02;
    function frame(now) { raf = requestAnimationFrame(frame); const busy = moving(); if (!busy && !pace.due(now)) return; const raw = lastT ? (now - lastT) / 1000 : 1 / 60; lastT = now;
      if (pace.tick(raw, busy)) resize();
      let dt = Math.min(raw, .05); while (dt > .001) { tick(Math.min(dt, 1 / 50)); dt -= 1 / 50; } view(); }
    function wake() { const on = seen && !document.hidden && !dead && !held && !gl.isContextLost(); if (on && !raf) { lastT = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { resize(); if (!raf && !gl.isContextLost()) view(); }), io = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; wake(); });
    listen(document, 'visibilitychange', wake); listen(canvas, 'webglcontextlost', e => { e.preventDefault(); canvas.style.opacity = 0; element.style.backgroundImage = `url("${o.fallback}")`; wake(); }); listen(canvas, 'webglcontextrestored', () => { gl.getExtension('EXT_color_buffer_float'); make(); if (last && phase !== 'idle') write(last); resize(); canvas.style.opacity = ''; element.style.backgroundImage = ''; wake(); });
    resize(); ro.observe(element); io.observe(element); for (let i = 0; i < 30; i++) tick(1 / 30); wake();
    api.advance = t => { held = true; wake(); for (let i = Math.max(1, Math.round(t * 60)); i--;) tick(1 / 60); view(); }; api.resume = () => { held = false; wake(); };
    return { wake, write, stir, destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
  }
}
