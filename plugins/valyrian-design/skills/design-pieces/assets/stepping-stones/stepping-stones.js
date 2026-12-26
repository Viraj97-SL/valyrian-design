/**
 * Stepping stones: a step indicator made of flat river stones across shallow, clear water. The current step is
 * a dry stone in the sun, finished ones are damp and carry wet footprints, and the ones still ahead lie just
 * under the surface. Move on and the next stone rises while rings spread from it.
 *
 *   const path = mount(element, { steps: ['Account', 'Address', 'Payment', 'Done'], current: 1, label: 'Checkout' });
 *   element.addEventListener('stepping-stones:change', e => e.detail);     // { index, label }
 *   path.next(); path.back(); path.go(2); path.index; path.destroy();
 *
 * How it works, the parts that matter:
 *  1. The pebble bed and six stones are made in Blender: each stone as its colour and, apart, the way every
 *     point of it faces, so that it can be lit here, dry, damp or wet.
 *  2. Water is only its effects: it bends what lies under it, gathers light into moving nets on the bed,
 *     throws each stone's shadow below it and draws a bright line where a stone breaks the surface.
 *  3. A footprint is a wet shape with a raised rim, so it shines like water standing on stone.
 *  4. Every step is a real button with its name and state; the list is a navigation.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const MAX = 6;
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D tBed,tStone,tRelief; uniform vec2 uRes; uniform float uCss,uTime; uniform int uN;
uniform vec4 uStone[${MAX}], uState[${MAX}], uRing[${MAX}];   // stone: centre, half width, turn. state: out of the water, walked over, footprint heading, which of the six
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 g2(vec2 p){ float a=h2(p)*6.2831; return vec2(cos(a),sin(a)); }
float gn(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 w=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(g2(i),f),dot(g2(i+vec2(1,0)),f-vec2(1,0)),w.x),mix(dot(g2(i+vec2(0,1)),f-vec2(0,1)),dot(g2(i+vec2(1,1)),f-vec2(1,1)),w.x),w.y); }
/* the surface: a slow ripple, and rings where someone has stepped */
float water(vec2 p){ vec2 q=p/150.; float t=uTime; float h=gn(q+vec2(t*.21,t*.13))*1.5+gn(mat2(.8,.6,-.6,.8)*q*2.2+vec2(-t*.33,t*.18))*.7+gn(q*4.6+vec2(t*.5,-t*.4))*.20;
  for(int i=0;i<uN;i++){ vec4 r=uRing[i]; if(r.w<=0.||r.z>3.5) continue; float d=length(p-r.xy), x=d-(uStone[i].z*.9+r.z*120.); h+=r.w*3.2*exp(-r.z*1.25)*exp(-x*x/(1100.+r.z*1400.))*sin(x*.17); }
  return h; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
const vec3 L=normalize(vec3(-.48,-.55,.68));          // the sun, from the upper left (y runs down the screen)
/* cell coordinates of stone i at point p */
vec2 local(int i,vec2 p){ vec4 s=uStone[i]; float c=cos(s.w),n=sin(s.w); vec2 d=p-s.xy; return mat2(c,-n,n,c)*d/s.z; }
vec4 stoneTex(int i,vec2 l){ if(abs(l.x)>1.15||abs(l.y)>1.15) return vec4(0.); vec2 uv=clamp(.5+l/2.32,.004,.996); float k=uState[i].w; return textureLod(tStone,(uv+vec2(mod(k,3.),floor(k/3.)))/vec2(3.,2.),log2(max(1.,155./(uStone[i].z*uCss)))); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
/* one bare foot, pointing along +x; side is +1 or -1 */
float foot(vec2 p,float side){ p.y*=side; float d=length(p-vec2(-.135,.004))-.074; d=smin(d,(length((p-vec2(.085,.008))/vec2(1.1,1.))-.088),.085);
  vec2 pa=p-vec2(-.13,.026), ba=vec2(.20,.022); d=smin(d,length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-.046,.05); float t=length((p-vec2(.222,-.058))/vec2(1.25,1.))-.034; 
  t=min(t,length(p-vec2(.226,.002))-.022); t=min(t,length(p-vec2(.214,.043))-.020); t=min(t,length(p-vec2(.194,.076))-.018); t=min(t,length(p-vec2(.166,.101))-.016); return min(d,t); }
float prints(vec2 l,float heading){ float c=cos(heading),s=sin(heading); vec2 q=mat2(c,-s,s,c)*l; q/=1.75; q+=vec2(gn(q*19.),gn(q*19.+7.))*.012; return min(foot(q-vec2(-.16,.115),1.),foot(q-vec2(.15,-.125),-1.))*1.75; }
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uCss;
  float e=2.2; float h=water(p); vec2 slope=vec2(water(p+vec2(e,0.))-h,water(p+vec2(0.,e))-h)/e;
  vec2 bend=slope*26.;
  // ---- under the water: the bed, the shadows, and the stones not yet reached ----
  vec2 b=p+bend; vec3 bed=lin(texture(tBed,b/430.,.6).rgb); bed=mix(vec3(dot(bed,vec3(.3,.6,.1))),bed,.88); bed=mix(vec3(.36,.31,.21),bed,.52)*(.86+.28*gn(b/240.+3.));
  // nets of light: ridges where two drifting fields cross
  vec2 cq=(b+vec2(gn(b/61.+uTime*.12),gn(b/61.-uTime*.1))*34.)/74.; float n1=gn(cq+uTime*vec2(.09,.06)), n2_=gn(cq*1.31+7.-uTime*vec2(.07,.10));
  float caustic=pow(1.-clamp(abs(n1)*2.6,0.,1.),5.)+pow(1.-clamp(abs(n2_)*2.6,0.,1.),5.);
  float shadow=0.; for(int i=0;i<uN;i++){ vec4 s=uStone[i]; float a=0.; for(int k=0;k<3;k++){ vec2 off=vec2(13.,16.)+vec2(float(k)-1.,1.-float(k))*4.+vec2(6.)*uState[i].x; a+=stoneTex(i,local(i,b-off)).a; } shadow=max(shadow,a/3.*(.45+.55*uState[i].x)); }
  vec3 col=bed*(vec3(.46,.55,.66)+vec3(1.0,.93,.76)*(1.-.72*shadow)*(.56+.62*caustic*(1.-shadow)));
  for(int i=0;i<uN;i++){ float up=uState[i].x; vec2 l=local(i,b); vec4 t=stoneTex(i,l/(1.+.05*up)); if(t.a<.01) continue;                       // the skirt of a raised stone, or all of a sunken one
    vec3 alb=lin(t.rgb)*.62; col=mix(col,alb*(vec3(.50,.60,.70)+vec3(1.,.94,.8)*(.62+.55*caustic)),t.a*(1.-.25*up)); }
  col*=vec3(.74,.93,.90); col+=vec3(.008,.040,.038);                                                             // a hand's depth of clear water
  // ---- the surface ----
  vec3 N=normalize(vec3(-slope*5.5,1.)); vec3 R=reflect(vec3(0.,0.,-1.),N); float sheen=smoothstep(.02,.5,R.x*-.6+R.y*-.7+gn(p/190.+uTime*.05)*.5);
  col+=vec3(.55,.68,.82)*sheen*.065; col+=vec3(1.,.97,.9)*pow(max(0.,dot(R,normalize(vec3(-.14,-.17,1.)))),260.)*.55;
  // ---- the stones that stand out of it ----
  for(int i=0;i<uN;i++){ float up=uState[i].x; if(up<=.01) continue; float rise=clamp(up,0.,1.15);
    vec2 l=local(i,p+vec2(0.,(rise-1.)*5.)); float size=.93+.07*rise; vec4 t=stoneTex(i,l/size);
    // the meniscus: a bright thread and a dark one hugging the wet edge
    float near=0.; for(int k=0;k<8;k++){ float a=float(k)*.785; near=max(near,stoneTex(i,(l+vec2(cos(a),sin(a))*(.030+.006*sin(uTime*1.7+a*3.)))/size).a); }
    float edge=clamp(near-t.a,0.,1.)*clamp(up,0.,1.); col*=1.-.30*edge; col+=vec3(.75,.88,.92)*edge*.34*smoothstep(-.2,.9,dot(normalize(l+1e-4),vec2(.55,.75)));
    if(t.a<.01) continue;
    float k=uState[i].w; vec2 cuv=(clamp(.5+l/size/2.32,.004,.996)+vec2(mod(k,3.),floor(k/3.)))/vec2(3.,2.);
    vec3 nm=textureLod(tRelief,cuv,0.).rgb*2.-1.; nm.y=-nm.y; float c=cos(uStone[i].w),s=sin(uStone[i].w); nm.xy=mat2(c,s,-s,c)*nm.xy; vec3 M=normalize(nm+vec3(gn(p*.21)*.22,gn(p*.21+5.)*.22,0.));
    float done=uState[i].y; vec3 alb=lin(t.rgb)*1.04; alb=mix(vec3(dot(alb,vec3(.3,.6,.1))),alb,.9);
    // wet round the foot, where the water laps; a walked stone is damp all over, with prints standing on it
    float rim=smoothstep(.30,.82,1.-nm.z);
    float pd=prints(l,uState[i].z), print_=smoothstep(.014,-.010,pd)*done;
    float wet=max(rim,max(done*(.10+.14*smoothstep(-.1,.3,gn(l*3.1+float(i)))),print_)); wet=max(wet,1.-clamp(up,0.,1.));
    vec3 dry=alb*(vec3(.45,.52,.66)*(.55+.45*M.z)+vec3(1.42,1.22,.95)*max(0.,dot(M,L)));
    vec3 damp=alb*alb*1.05*(vec3(.45,.52,.66)+vec3(1.42,1.22,.95)*max(0.,dot(M,L)));
    vec3 c3=mix(dry,damp,wet);
    // the current stone catches a warmer shaft of sun
    c3*=1.+(1.-done)*.30*clamp(up,0.,1.)*vec3(1.2,1.,.7); c3*=1.-.12*done;
    // water standing on the stone: flat in the middle, curved at its edge
    if(print_>0.){ float ex=prints(l+vec2(.008,0.),uState[i].z)-pd, ey=prints(l+vec2(0.,.008),uState[i].z)-pd; vec2 g=normalize(vec2(ex,ey)+1e-6); float lip=smoothstep(-.045,0.,pd); vec3 W=normalize(vec3(g*lip*.8+M.xy*.25,1.));
      c3*=mix(1.,.54,print_); c3+=print_*(vec3(1.,.96,.88)*pow(max(0.,dot(W,normalize(L+vec3(0.,0.,1.)))),40.)*.40+vec3(.50,.66,.85)*(.04+.12*smoothstep(.1,.9,dot(W.xy,vec2(.6,.75))))); }
    c3+=vec3(.55,.68,.85)*wet*(1.-print_)*pow(1.-M.z,1.5)*.25+vec3(1.,.95,.85)*wet*pow(max(0.,dot(M,normalize(L+vec3(0.,0.,1.)))),30.)*.14;
    col=mix(col,c3,t.a*smoothstep(0.,.35,up)); }
  vec2 v=gl_FragCoord.xy/uRes-.5; col*=1.-.30*dot(v,v); col=col/(1.+max(col-.75,0.)*.7); col=pow(clamp(col,0.,1.),vec3(1./2.2)); col+=(h2(gl_FragCoord.xy+fract(uTime)*31.)-.5)*.010; o=vec4(col,1.);
}`;

const CSS = `@font-face{font-family:"Stone Path";src:url("${url('figtree.woff2')}") format("woff2");font-weight:300 900;font-display:swap}
.st{position:relative;overflow:hidden;background:#a79c83;color:#1d170f;font-family:"Stone Path",ui-sans-serif,system-ui,sans-serif;-webkit-user-select:none;user-select:none}
.st>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.st ol{list-style:none;margin:0;padding:0}
.st-step{position:absolute;margin:0;padding:0;border:0;background:none;font:inherit;color:inherit;cursor:pointer;border-radius:50%;outline:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.st-step:disabled{cursor:default}
.st-step span{position:absolute;left:50%;top:calc(100% + 6px);transform:translateX(-50%);white-space:nowrap;background:#fbf5e8f0;border-radius:999px;padding:.42em .95em .46em;font-size:var(--st-f,15px);font-weight:560;line-height:1.1;box-shadow:0 2px 8px #2b1f0a55}
.st-step[aria-current] span{background:#22190f;color:#fdf6e6}
.st.tall .st-step span{left:calc(100% + 10px);top:50%;transform:translateY(-50%)}
.st-step:focus-visible{outline:3px solid #fdf6e6;outline-offset:4px;box-shadow:0 0 0 10px #22190fcc}
.st-nav{position:absolute;left:0;right:0;bottom:max(14px,3vh);display:flex;justify-content:center;gap:10px}
.st-nav button{font:560 15px/1 "Stone Path",ui-sans-serif,sans-serif;min-height:44px;padding:0 22px;border-radius:999px;border:0;background:#fbf5e8;color:#22190f;box-shadow:0 2px 10px #2b1f0a66;cursor:pointer}
.st-nav button+button{background:#22190f;color:#fdf6e6}.st-nav button:disabled{opacity:.55;cursor:default}.st-nav button:focus-visible{outline:3px solid #fdf6e6;outline-offset:3px;box-shadow:0 0 0 8px #22190fcc}
.st-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.st.flat .st-step{background:#a9a294;box-shadow:0 8px 14px #2b1f0a55,inset 0 2px 3px #fff8}.st.flat .st-step[data-done]{background:#6d675c}.st.flat .st-step[data-ahead]{opacity:.55}`;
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
 * options: { steps, current=0, label='Progress', controls=false, onlyVisited=false, words={ done, current, ahead, back, next } }
 * events:  stepping-stones:change {index, label}
 */
export function mount(element, options = {}) {
  const o = { steps: ['Basket', 'Address', 'Payment', 'Done'], current: 0, label: 'Progress', controls: false, onlyVisited: false, words: {}, ...options }, T = { done: 'done', current: 'current step', ahead: 'not started', back: 'Back', next: 'Next step', ...o.words };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const steps = o.steps.slice(0, MAX).map(String), N = steps.length; let pick = clamp(o.current | 0, 0, N - 1), far = pick, dead = false, stage = null;
  element.classList.add('st'); const css = make('style'); css.textContent = CSS; const nav = make('nav'); nav.setAttribute('aria-label', o.label); const ol = make('ol'), live = make('div', 'st-sr'); live.setAttribute('role', 'status'); nav.append(ol); element.append(css, nav, live);
  const stones = steps.map((label, i) => { const li = make('li'), b = make('button', 'st-step'), s = make('span', '', label); b.type = 'button'; b.append(s); li.append(b); ol.append(li); on(b, 'click', () => go(i)); return b; });
  let back = null, next = null; if (o.controls) { const bar = make('div', 'st-nav'); back = make('button', '', T.back); next = make('button', '', T.next); back.type = next.type = 'button'; bar.append(back, next); element.append(bar); on(back, 'click', () => go(pick - 1)); on(next, 'click', () => go(pick + 1)); }
  function mark() {
    stones.forEach((b, i) => { const state = i === pick ? 'current' : i < pick ? 'done' : 'ahead'; b.setAttribute('aria-label', `Step ${i + 1} of ${N}, ${steps[i]}, ${T[state]}`); if (i === pick) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.toggleAttribute('data-done', i < pick); b.toggleAttribute('data-ahead', i > pick); b.disabled = o.onlyVisited && i > far + 1; });
    if (back) { back.disabled = pick === 0; next.disabled = pick === N - 1; }
  }
  function go(i) {
    if (!(i >= 0 && i < N) || i === pick || (o.onlyVisited && i > far + 1)) return; pick = i; far = Math.max(far, i); mark(); live.textContent = `Step ${i + 1} of ${N}: ${steps[i]}`; stage?.stepped(i);
    element.dispatchEvent(new CustomEvent('stepping-stones:change', { bubbles: true, detail: { index: i, label: steps[i] } }));
  }
  let where = [], vw = 1, vh = 1;
  /** Stones across the water, or down it in a narrow box. */
  function layout() {
    vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const tall = vw < 600, foot = o.controls ? 70 : 0; element.classList.toggle('tall', tall);
    where = steps.map((_, i) => { const zig = i % 2 ? 1 : -1;
      if (tall) { const room = vh - foot - 24, r = Math.min(vw * .19, room / N * .46); return { x: vw * .34 + zig * vw * .075, y: 12 + room * (i + .5) / N, r }; }
      const span = vw * .92, r = Math.min(span / N * .41, vh * .21, 150); return { x: vw * .04 + span * (i + .5) / N, y: (vh - foot) * .47 + zig * Math.min(vh * .11, r * .62), r }; });
    element.style.setProperty('--st-f', `${clamp(vw * .012, 14, 17)}px`);
    where.forEach((s, i) => Object.assign(stones[i].style, { left: `${s.x - s.r}px`, top: `${s.y - s.r * .84}px`, width: `${s.r * 2}px`, height: `${s.r * 1.68}px` }));
  }
  const flat = () => { element.classList.add('flat'); element.dataset.ready = ''; };
  const api = { go, next: () => go(pick + 1), back: () => go(pick - 1), get index() { return pick; },
    destroy() { dead = true; ac.abort(); stage?.destroy(); ro.disconnect(); css.remove(); nav.remove(); live.remove(); element.querySelector(':scope>.st-nav')?.remove(); element.classList.remove('st', 'tall', 'flat'); element.style.removeProperty('--st-f'); delete element.dataset.ready; } };
  layout(); mark();
  const ro = new ResizeObserver(() => { if (dead) return; layout(); stage?.resize(); });
  try { stage = build(); } catch (e) { console.warn('stepping-stones: no WebGL, drawing it flat', e); flat(); }
  ro.observe(element); return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2');
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    const U = Object.fromEntries(['tBed', 'tStone', 'tRelief', 'uRes', 'uCss', 'uTime', 'uN', 'uStone', 'uState', 'uRing'].map(n => [n, gl.getUniformLocation(p, n)]));
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const textures = [['bed', 'tBed'], ['stones', 'tStone'], ['relief', 'tRelief']].map(([file, name], i) => { const t = gl.createTexture(); gl.uniform1i(U[name], i); return { t, file, i }; });

    const pace = pacer(20); let raf = 0, last = 0, seen = true, manual = false, ready = false, live_ = true, time = 7.3, stirred = 0;
    const up = steps.map((_, i) => i <= pick ? 1 : 0), v = steps.map(() => 0), walked = steps.map((_, i) => i < pick ? 1 : 0), ring = steps.map(() => ({ age: 9, power: 0 }));
    const stoneData = new Float32Array(MAX * 4), stateData = new Float32Array(MAX * 4), ringData = new Float32Array(MAX * 4);
    function size() { const r = Math.min(pace.ratio(vw, vh), 1.5 * pace.scale); canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r)); }
    function render() {
      where.forEach((s, i) => { const a = where[Math.max(0, i - 1)], b = where[Math.min(N - 1, i + 1)], heading = Math.atan2(b.y - a.y, b.x - a.x);
        stoneData.set([s.x, s.y, s.r, ((i * 2.3) % 1 - .5) * .5], i * 4); stateData.set([up[i], walked[i], heading, (i * 5) % 6], i * 4); ringData.set([s.x, s.y, ring[i].age, ring[i].power], i * 4); });
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uCss, canvas.width / vw); gl.uniform1f(U.uTime, time); gl.uniform1i(U.uN, N); gl.uniform4fv(U.uStone, stoneData); gl.uniform4fv(U.uState, stateData); gl.uniform4fv(U.uRing, ringData); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function step(dt) {
      const quiet = calm.matches; if (!quiet) time += dt; let busy = !quiet && stirred > 0; stirred -= dt;
      for (let i = 0; i < N; i++) {
        const want = i <= pick ? 1 : 0, mark = i < pick ? 1 : 0;
        if (quiet) { up[i] = want; walked[i] = mark; ring[i].age = 9; continue; }
        v[i] += ((want - up[i]) * 60 - v[i] * 9) * dt; up[i] += v[i] * dt; if (Math.abs(want - up[i]) < .004 && Math.abs(v[i]) < .02) { up[i] = want; v[i] = 0; } else busy = true;
        walked[i] += (mark - walked[i]) * Math.min(1, dt * 3.5); if (Math.abs(mark - walked[i]) > .01) busy = true;
        ring[i].age += dt; if (ring[i].power && ring[i].age < 2.6) busy = true;
      }
      return busy;
    }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; if (!live_ && !pace.due(now)) { loop(); return; } last = now; if (pace.tick(raw, live_)) size(); let left = Math.min(raw, .08); while (left > 1e-4) { const d = Math.min(left, 1 / 60); live_ = step(d); left -= d; } render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual;
    function loop() { if (!raf && able() && (live_ || !calm.matches || !pace.calm)) raf = requestAnimationFrame(frame); }
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const poke = () => { live_ = true; wake(); };
    const splash = (i, power) => { if (calm.matches) return; ring[i] = { age: 0, power }; poke(); };
    // a touch on the water makes a small ring at the nearest stone
    stones.forEach((b, i) => on(b, 'pointerenter', e => { if (e.pointerType !== 'touch' && ring[i].age > 1.2) splash(i, .28); }));
    // while a pointer moves over the water it runs at full rate, and the pacer can judge the machine
    on(element, 'pointermove', () => { stirred = .25; poke(); }, { passive: true });
    const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); io.observe(element);
    on(document, 'visibilitychange', wake); on(calm, 'change', poke);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    element.prepend(canvas); size();
    const images = [];
    Promise.all(textures.map(({ t, file, i }) => new Promise((ok, no) => { const img = new Image(); images.push(img); img.onload = () => { if (!dead && stage) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); const wrap = file === 'bed' ? gl.REPEAT : gl.CLAMP_TO_EDGE; for (const [k, val] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val); gl.generateMipmap(gl.TEXTURE_2D); } ok(); }; img.onerror = no; img.src = url(`${file}.webp`); })))
      .then(() => { if (dead || !stage) return; ready = true; splash(pick, .8); render(); element.dataset.ready = ''; poke(); })
      .catch(e => { console.warn('stepping-stones: a picture did not load', e); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; poke(); };
    return { poke, stepped(i) { splash(i, 1); poke(); }, resize() { size(); if (ready) render(); poke(); },
      destroy() { cancelAnimationFrame(raf); raf = 0; io.disconnect(); images.forEach(i => { i.onload = i.onerror = null; }); textures.forEach(x => gl.deleteTexture(x.t)); gl.deleteBuffer(quad); gl.deleteProgram(p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
