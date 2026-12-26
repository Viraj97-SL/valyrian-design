/**
 * Sunlit steps: a step indicator cut as a shallow staircase in pale limestone. A bar of sunlight lies on the
 * step you are on and slides to the next; steps behind you keep a small brass stud.
 *
 *   const stairs = mount(element, { steps: ['Basket', 'Address', 'Payment', 'Done'], current: 1, label: 'Order' });
 *   element.addEventListener('sunlit-steps:change', e => e.detail);     // { index, label }
 *   stairs.next(); stairs.back(); stairs.go(2); stairs.index; stairs.destroy();
 *
 * How it works, the parts that matter:
 *  1. The daylight is path traced in Blender on the flight itself, once for each number of steps from two
 *     to six, on plain clay: contact shadows, joints and the room's bounce.
 *  2. Each pixel sends its own ray to the blocks, whose arrises are worn round and chipped, and lays the
 *     limestone (fossils and pores, baked in Blender) over what it hits.
 *  3. The sun comes through one narrow opening and is worked out live, so its edge is soft and true as it
 *     slides, and the lit stone throws warm light back on its neighbours.
 *  4. The names are shallow engravings; the buttons over them are real.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const MAX = 6, DEPTH = 1.15, BASE = .46, RISE = .25, YAW = .36, PITCH = .42;
const DIR = [Math.sin(YAW) * Math.cos(PITCH), -Math.sin(PITCH), -Math.cos(YAW) * Math.cos(PITCH)];
const RIGHT = [Math.cos(YAW), 0, Math.sin(YAW)];
const UP = [RIGHT[1] * DIR[2] - RIGHT[2] * DIR[1], RIGHT[2] * DIR[0] - RIGHT[0] * DIR[2], RIGHT[0] * DIR[1] - RIGHT[1] * DIR[0]];
const SUN = (() => { const v = [-.42, .74, .52], l = Math.hypot(...v); return v.map(x => x / l); })();
const KY = -.34, KX = (SUN[0] - KY * SUN[1]) / SUN[2];     // the shaft: x - KX z - KY y is the same all along a ray of sun
const v3 = v => `vec3(${v.map(x => x.toFixed(5)).join(',')})`;
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D tLime,tPits,tName,tSky; uniform vec2 uRes,uMid,uPlate,uLit; uniform float uScale,uShaft,uFocus; uniform int uN,uFocusAt; uniform float uDone[${MAX}];
const vec3 DIR=${v3(DIR)}, RIGHT=${v3(RIGHT)}, UP=${v3(UP)}, L=${v3(SUN)};
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
float top(int i){ return ${BASE.toFixed(2)}+float(i)*${RISE.toFixed(2)}; }
void block(int i,out vec3 lo,out vec3 hi){ lo=vec3(float(i)+.006,0.,-${DEPTH.toFixed(2)}); hi=vec3(float(i)+.994,top(i),0.); }
/* a sawn block that has been walked on: arrises rubbed round, the nosing most, and small spalls knocked out */
float stone(vec3 p,vec3 lo,vec3 hi){
  vec3 c=(lo+hi)*.5, q=abs(p-c)-(hi-lo)*.5;
  float nose=smoothstep(.12,.0,hi.y-p.y)*smoothstep(.12,.0,hi.z-p.z); float r=.010+.022*nose*(.5+n3(p*5.));
  vec3 a=q+r; float d=length(max(a,0.))+min(max(a.x,max(a.y,a.z)),0.)-r;
  float second=q.x+q.y+q.z-max(q.x,max(q.y,q.z))-min(q.x,min(q.y,q.z));           // near an arris when two faces are close
  if(second>-.07){ float k=n3(p*11.+3.)*.62+n3(p*31.)*.38; d+=(smoothstep(.60,.80,k)*.022*(.5+.5*nose)+(n3(p*70.)-.5)*.004)*smoothstep(-.06,0.,second); }
  return d; }
float box(vec3 ro,vec3 rd,vec3 lo,vec3 hi,out float t1){ vec3 inv=1./rd, a=(lo-ro)*inv, b=(hi-ro)*inv, mn=min(a,b), mx=max(a,b); float t0=max(max(mn.x,mn.y),mn.z); t1=min(min(mx.x,mx.y),mx.z); return (t0>t1||t1<0.)?1e9:t0; }
/* how much sun reaches p: inside the shaft, and nothing in the way */
float sunAt(vec3 p,vec3 n){
  float u=p.x-(${KX.toFixed(5)})*p.z-(${KY.toFixed(5)})*p.y; float w=.010+.014*clamp(3.4-p.y,0.,4.);
  float shaft=smoothstep(.47+w,.47-w,abs(u-uShaft)); if(shaft<=0.) return 0.;
  float lit=0.; for(int s=0;s<5;s++){ vec3 d=normalize(L+vec3(float(s)-2.,0.,(float(s)-2.)*-.6+mod(float(s),2.)-.4)*.006); float free=1.; for(int i=0;i<uN;i++){ vec3 lo,hi; block(i,lo,hi); float t1; float t=box(p+n*.02,d,lo,hi,t1); if(t>0.&&t<1e8){ free=0.; break; } } lit+=free; }
  return shaft*lit/5.; }
/* light thrown back by one sunlit patch at s, facing ns, of this area */
float back(vec3 p,vec3 n,vec3 s,vec3 ns,float area){ vec3 d=s-p; float l2=dot(d,d); d*=inversesqrt(l2+1e-4); return area*max(0.,dot(n,d)+.08)*max(0.,dot(ns,-d))*max(0.,dot(ns,L))/(3.14*l2+area); }
void main(){
  vec2 px=(gl_FragCoord.xy-uMid)/uScale; vec3 ro=RIGHT*px.x+UP*px.y-DIR*20., rd=DIR;
  float t=(0.-ro.y)/rd.y; vec3 n=vec3(0,1,0); int hit=-2; float tw=(-${(DEPTH + .55).toFixed(2)}-ro.z)/rd.z; if(tw<t){ t=tw; n=vec3(0,0,1); hit=-1; }
  for(int i=0;i<uN;i++){ vec3 lo,hi; block(i,lo,hi); float t1; float t0=box(ro,rd,lo,hi,t1); if(t0>=t) continue;
    float s=t0; for(int k=0;k<40;k++){ float d=stone(ro+rd*s,lo,hi); if(d<.0012){ if(s<t){ t=s; hit=i; } break; } s+=max(d*.8,.0015); if(s>t1) break; } }
  vec3 p=ro+rd*t;
  if(hit>=0){ vec3 lo,hi; block(hit,lo,hi); const vec2 k=vec2(1.,-1.); float e=.0035; n=normalize(k.xyy*stone(p+k.xyy*e,lo,hi)+k.yyx*stone(p+k.yyx*e,lo,hi)+k.yxy*stone(p+k.yxy*e,lo,hi)+k.xxx*stone(p+k.xxx*e,lo,hi)); }
  vec3 an=abs(n); vec3 axis=an.y>an.x&&an.y>an.z?vec3(0,1,0):an.x>an.z?vec3(1,0,0):vec3(0,0,1);
  vec2 uv=axis.y>.5?p.xz:axis.x>.5?p.zy:p.xy; uv+=float(hit+3)*vec2(.371,.593);
  vec2 g=uv/2.; vec3 alb=lin(texture(tLime,g).rgb); float e=1.3/768.;
  vec2 bump=vec2(texture(tPits,g+vec2(e,0.)).r-texture(tPits,g-vec2(e,0.)).r,texture(tPits,g+vec2(0.,e)).r-texture(tPits,g-vec2(0.,e)).r);
  vec3 tu=axis.x>.5?vec3(0,0,1):vec3(1,0,0), tv=axis.y>.5?vec3(0,0,1):vec3(0,1,0);
  vec3 N=normalize(n-(tu*bump.x+tv*bump.y)*(hit>=0?1.5:.8));
  if(hit==-2) alb=mix(alb,lin(vec3(.76,.70,.60)),.45)*.92; else if(hit==-1) alb=mix(alb,lin(vec3(.88,.83,.74)),.82);
  float metal=0.; vec3 brass=lin(vec3(.80,.62,.33)); float ao=1.;
  // ---- the names, cut shallow into the front of each block: a V cut, stained, catching light on its lower edge ----
  if(hit>=0&&axis.z>.5){ vec2 q=vec2(p.x-float(hit),(top(hit)-.045-p.y)/.25); if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ vec2 c=vec2(q.x,(q.y+float(hit))/float(uN)); vec2 ts=vec2(1./512.,1./(128.*float(uN)));
      float m=texture(tName,c).r; vec2 gr=vec2(0.); for(int k=1;k<=3;k++){ float r=float(k)*1.3; gr+=vec2(texture(tName,c+vec2(ts.x*r,0.)).r-texture(tName,c-vec2(ts.x*r,0.)).r, texture(tName,c+vec2(0.,ts.y*r)).r-texture(tName,c-vec2(0.,ts.y*r)).r); }
      float lip=texture(tName,c-vec2(ts.x*2.2,ts.y*3.2)).r;                                        // the far wall of the cut faces the sun
      alb=mix(alb,alb*mix(.095,.03,clamp(m-texture(tName,c-vec2(0.,ts.y*4.)).r,0.,1.)),smoothstep(.25,.75,m));
      alb*=1.+.42*clamp(lip-m,0.,1.); N=normalize(N+vec3(gr.x,-gr.y,0.)*.55); ao*=1.-.20*clamp(m-texture(tName,c+vec2(ts.x*2.,ts.y*3.)).r,0.,1.); } }
  // ---- a brass stud in the tread of every step behind you ----
  if(hit>=0&&axis.y>.5){ vec2 q=p.xz-vec2(float(hit)+.5,-${(DEPTH * .5).toFixed(3)}); float d=length(q), in_=uDone[hit]; float r=.095*in_;
    if(in_>.01){ float disc=smoothstep(r+.004,r-.004,d); ao*=1.-.45*smoothstep(.022,0.,abs(d-r-.006))*in_; if(disc>0.){ vec2 k=q/max(r,.001); N=normalize(mix(N,vec3(k.x*.55,1.,k.y*.55),disc)); metal=disc; } } }
  float mark=0.; if(uFocus>0.&&uFocusAt==hit&&hit>=0&&axis.x<.5){ vec3 lo,hi; block(hit,lo,hi); vec3 in_=min(p-lo,hi-p); float d=axis.y>.5?min(in_.x,in_.z):min(in_.x,min(hi.y-p.y,p.y-lo.y)); mark=uFocus*smoothstep(.052,.040,d)*smoothstep(.018,.028,d); }
  // ---- light ----
  // daylight as it was path traced on this very flight: contact shadows, joints and the room's own bounce
  vec3 plate=lin(texture(tSky,vec2((px.x-uPlate.x)/11.+.5,.5-(px.y-uPlate.y)/8.25)).rgb)/vec3(.343,.279,.190);
  vec3 sky=plate*(.93+.07*max(0.,dot(N,vec3(-.5,.6,.62)))/.8)*.70*vec3(1.07,1.0,.90)*mix(vec3(1.),vec3(.95,.99,1.06),max(0.,N.y));
  float sun=sunAt(p,n); float nl=max(0.,dot(N,L));
  // what the sunlit tread, riser and floor throw on to their neighbours, moving with the light
  float bx=uLit.x, ht=uLit.y; vec3 warm=vec3(1.30,1.00,.62);
  float b=back(p,N,vec3(bx,ht,-.6),vec3(0,1,0),.75)+back(p,N,vec3(bx,ht*.55,.02),vec3(0,0,1),ht*.8)+back(p,N,vec3(bx+(${KX.toFixed(5)})*.5,0.,.55),vec3(0,1,0),.9);
  vec3 light=sky*ao+vec3(1.40,1.12,.79)*nl*sun*1.10+warm*b*1.6*ao;
  vec3 col=alb*light;
  if(metal>0.){ vec3 r=reflect(rd,N); float sh=smoothstep(-.1,.8,r.y*.6-r.x*.3+r.z*.4); vec3 m=brass*(.16+.75*sh*ao+1.4*pow(max(0.,dot(r,L)),24.)*sun+.5*pow(max(0.,dot(r,normalize(vec3(-.5,.6,.6)))),18.)); col=mix(col,m,metal); }
  col=mix(col,vec3(.015,.008,.003),mark);
  vec2 v=gl_FragCoord.xy/uRes-.5; col*=1.-.18*dot(v,v); col=col/(1.+max(col-.72,0.)*.75); col=pow(clamp(col,0.,1.),vec3(1./2.2)); col+=(h2(gl_FragCoord.xy)-.5)*.010; o=vec4(col,1.);
}`;

const CSS = `@font-face{font-family:"Step Sans";src:url("${url('instrumentsans.woff2')}") format("woff2");font-weight:400 700;font-display:block}
.su{position:relative;overflow:hidden;background:#cfc6b6;color:#21170d;font-family:"Step Sans",ui-sans-serif,system-ui,sans-serif;-webkit-user-select:none;user-select:none}
.su>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.su ol{list-style:none;margin:0;padding:0}
.su-step{position:absolute;margin:0;padding:0;border:0;background:none;color:transparent;font-size:1px;overflow:hidden;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.su-step:disabled{cursor:default}
.su-step:focus-visible{outline:2px solid transparent}
@media (forced-colors:active){.su-step:focus-visible{outline-color:Highlight}}
.su-now{position:absolute;left:0;right:0;top:max(18px,6vh);margin:0;text-align:center;font-size:20px;font-weight:600}
.su.flat .su-step:focus-visible{outline:2px solid #21170d;outline-offset:2px;box-shadow:0 0 0 5px #fff6e4}
.su.flat .su-now{display:none}
.su-nav{position:absolute;left:0;right:0;bottom:max(14px,3.5vh);display:flex;justify-content:center;gap:10px}
.su-nav button{font:600 15px/1 "Step Sans",ui-sans-serif,sans-serif;min-height:44px;padding:0 22px;border-radius:4px;border:0;background:#f3ede0;color:#21170d;box-shadow:0 1px 2px #3b2a1466,0 8px 18px -10px #3b2a1499;cursor:pointer}
.su-nav button+button{background:#2b1f12;color:#fbf5e8}.su-nav button:disabled{opacity:.5;cursor:default}.su-nav button:focus-visible{outline:2px solid #21170d;outline-offset:3px;box-shadow:0 0 0 6px #fff6e4}
.su-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.su.flat ol{position:absolute;inset:14% 6% 24%;display:flex;align-items:flex-end;gap:3px}.su.flat li{flex:1;display:flex;align-items:flex-end;height:100%}
.su.flat .su-step{position:static;width:100%;height:var(--h);background:#e7e0d1;color:#21170d;font-size:clamp(12px,2.6vw,16px);font-weight:600;display:flex;align-items:flex-start;justify-content:center;padding-top:14px;box-shadow:0 10px 18px -12px #3b2a14aa}
.su.flat .su-step[aria-current]{background:linear-gradient(105deg,#fff3cf,#f6dfa6)}.su.flat .su-step[data-done]::after{content:"";position:absolute;margin-top:28px;width:12px;height:12px;border-radius:50%;background:#a9803f}.su.flat li{position:relative}`;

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
 * events:  sunlit-steps:change {index, label}
 */
export function mount(element, options = {}) {
  const o = { steps: ['Basket', 'Address', 'Payment', 'Done'], current: 0, label: 'Progress', controls: false, onlyVisited: false, words: {}, ...options }, T = { done: 'done', current: 'current step', ahead: 'not started', back: 'Back', next: 'Next step', ...o.words };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const steps = o.steps.slice(0, MAX).map(String); while (steps.length < 2) steps.push(''); const N = steps.length; let pick = clamp(o.current | 0, 0, N - 1), far = pick, dead = false, stage = null;
  element.classList.add('su'); const css = make('style'); css.textContent = CSS; const nav = make('nav'); nav.setAttribute('aria-label', o.label); const ol = make('ol'), live = make('div', 'su-sr'); live.setAttribute('role', 'status'); nav.append(ol); const now = make('p', 'su-now'); now.setAttribute('aria-hidden', 'true'); now.hidden = true; element.append(css, now, nav, live);
  const buttons = steps.map((label, i) => { const li = make('li'), b = make('button', 'su-step', label); b.type = 'button'; b.style.setProperty('--h', `${40 + 60 * i / Math.max(1, N - 1)}%`); li.append(b); ol.append(li); on(b, 'click', () => go(i)); on(b, 'focus', () => stage?.poke()); on(b, 'blur', () => stage?.poke()); return b; });
  let back = null, next = null, bar = null; if (o.controls) { bar = make('div', 'su-nav'); back = make('button', '', T.back); next = make('button', '', T.next); back.type = next.type = 'button'; bar.append(back, next); element.append(bar); on(back, 'click', () => go(pick - 1)); on(next, 'click', () => go(pick + 1)); }
  function mark() {
    buttons.forEach((b, i) => { const state = i === pick ? 'current' : i < pick ? 'done' : 'ahead'; b.setAttribute('aria-label', `Step ${i + 1} of ${N}, ${steps[i]}, ${T[state]}`); if (i === pick) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.toggleAttribute('data-done', i < pick); b.disabled = o.onlyVisited && i > far + 1; });
    now.textContent = steps[pick];
    if (back) { back.disabled = pick === 0; next.disabled = pick === N - 1; }
  }
  function go(i) {
    if (!(i >= 0 && i < N) || i === pick || (o.onlyVisited && i > far + 1)) return; pick = i; far = Math.max(far, i); mark(); live.textContent = `Step ${i + 1} of ${N}: ${steps[i]}`; stage?.poke();
    element.dispatchEvent(new CustomEvent('sunlit-steps:change', { bubbles: true, detail: { index: i, label: steps[i] } }));
  }
  const flat = () => { element.classList.add('flat'); buttons.forEach(b => { b.style.left = b.style.top = b.style.width = b.style.height = ''; }); element.dataset.ready = ''; };
  const api = { go, next: () => go(pick + 1), back: () => go(pick - 1), get index() { return pick; },
    destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); now.remove(); nav.remove(); live.remove(); bar?.remove(); element.classList.remove('su', 'flat'); delete element.dataset.ready; } };
  mark();
  try { stage = build(); } catch (e) { console.warn('sunlit-steps: no WebGL, drawing it flat', e); flat(); }
  return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2');
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    const U = Object.fromEntries(['tLime', 'tPits', 'tName', 'tSky', 'uPlate', 'uLit', 'uRes', 'uMid', 'uScale', 'uShaft', 'uFocus', 'uFocusAt', 'uN', 'uDone'].map(n => [n, gl.getUniformLocation(p, n)]));
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = (i, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t; };
    const tex = [texture(0, gl.REPEAT), texture(1, gl.REPEAT), texture(2, gl.CLAMP_TO_EDGE), texture(3, gl.CLAMP_TO_EDGE)]; ['tLime', 'tPits', 'tName', 'tSky'].forEach((n, i) => gl.uniform1i(U[n], i));

    const pace = pacer(20); let raf = 0, last = 0, seen = true, manual = false, ready = false, live_ = true, vw = 1, vh = 1, unit = 100, mid = [0, 0], W = 1, ring = 0, at = 0;
    const centre = i => (i + .5) * W - KX * (-DEPTH / 2) - KY * (BASE + i * RISE);
    let shaft = null, speed = 0; const done = steps.map((_, i) => i < pick ? 1 : 0), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

    /** Fit the flight into the box. Its own size is fixed: the daylight was traced on it. */
    function layout() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; 
      for (let i = 0; i < N; i++) for (const x of [i * W, (i + 1) * W]) for (const y of [0, BASE + i * RISE]) for (const z of [0, -DEPTH]) { const sx = dot([x, y, z], RIGHT), sy = dot([x, y, z], UP); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
      const foot = o.controls ? 76 : 0; unit = Math.min(vw * (vw < 600 ? .94 : .80) / (x1 - x0), (vh - foot) * .72 / (y1 - y0)); mid = [vw / 2 - (x0 + x1) / 2 * unit, (vh - foot) / 2 - (y0 + y1) / 2 * unit + foot];
      // lay each button over the front of its block and its tread
      const to = (x, y, z) => [mid[0] + dot([x, y, z], RIGHT) * unit, vh - (mid[1] + dot([x, y, z], UP) * unit)];
      buttons.forEach((b, i) => { const t = BASE + i * RISE, pts = [to(i * W, t, 0), to((i + 1) * W, t, 0), to(i * W, t - W * .25 - .08, 0), to((i + 1) * W, t - W * .25 - .08, 0), to(i * W, t, -DEPTH), to((i + 1) * W, t, -DEPTH)], ys = pts.map(q => q[1]);
        const front = to(i * W, t, 0)[0], wide = W * unit * Math.cos(YAW); Object.assign(b.style, { left: `${front}px`, top: `${Math.min(...ys)}px`, width: `${wide}px`, height: `${Math.max(...ys) - Math.min(...ys)}px` }); });
    }
    /** The names, one row each, white on black. */
    function names() {
      const c = make('canvas'); c.width = 512; c.height = 128 * N; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      // small enough for the longest name to fit its block, the same for all
      let fs = 76; const face = s => `600 ${s}px "Step Sans", system-ui, sans-serif`; g.font = face(fs); fs = Math.min(fs, fs * 440 / Math.max(1, ...steps.map(s => g.measureText(s).width)));
      const onScreen = fs * W * unit / 512; const short = onScreen < 10.5; now.hidden = !short;
      g.font = face(short ? 92 : fs); steps.forEach((s, i) => g.fillText(short ? String(i + 1) : s, 256, 128 * i + 66, 470));
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex[2]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    function size() { const r = Math.min(pace.ratio(vw, vh, 1.5), 1.75 * pace.scale);      
      canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r)); }
    function render() {
      if (!ready) return; const k = canvas.width / vw; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform2f(U.uMid, mid[0] * k, mid[1] * k); gl.uniform1f(U.uScale, unit * k); gl.uniform1f(U.uShaft, shaft); const c = [N / 2, (BASE + (N - 1) * RISE) / 2, -DEPTH / 2]; gl.uniform2f(U.uPlate, dot(c, RIGHT), dot(c, UP)); const f = clamp((shaft - centre(0)) / (centre(1) - centre(0)), 0, N - 1); gl.uniform2f(U.uLit, f + .5, BASE + f * RISE); gl.uniform1i(U.uN, N); gl.uniform1fv(U.uDone, Float32Array.from({ length: MAX }, (_, i) => done[i] || 0)); gl.uniform1f(U.uFocus, ring); gl.uniform1i(U.uFocusAt, at); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function step(dt) {
      let busy = false; const f = buttons.findIndex(b => b.matches(':focus-visible')); if (f >= 0) at = f; const see = f >= 0 ? 1 : 0; ring += (see - ring) * Math.min(1, dt * 16); if (Math.abs(see - ring) > .02) busy = true; else ring = see;
      const want = centre(pick);
      if (calm.matches) { shaft = want; speed = 0; done.forEach((_, i) => done[i] = i < pick ? 1 : 0); return busy; }
      // the shaft has no weight: it eases out, and never passes the mark
      speed += ((want - shaft) * 34 - speed * 11.8) * dt; shaft += speed * dt; if (Math.abs(want - shaft) < .002 && Math.abs(speed) < .01) { shaft = want; speed = 0; } else busy = true;
      done.forEach((v, i) => { const to = i < pick && (shaft > centre(i) + W * .55 || i < pick - 1) ? 1 : i < pick ? v : 0; done[i] = v + (to - v) * Math.min(1, dt * 9); if (Math.abs((i < pick ? 1 : 0) - done[i]) > .01) busy = true; else done[i] = i < pick ? 1 : 0; });
      return busy;
    }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, live_)) size(); let left = Math.min(raw, .08); while (left > 1e-4) { const d = Math.min(left, 1 / 120); live_ = step(d); left -= d; } render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual;
    function loop() { if (!raf && able() && (live_ || !pace.calm)) raf = requestAnimationFrame(frame); }   // at rest nothing is drawn
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const poke = () => { live_ = true; wake(); };
    const ro = new ResizeObserver(() => { if (dead) return; layout(); size(); if (ready) { names(); render(); } poke(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); });
    on(document, 'visibilitychange', wake); on(calm, 'change', poke);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    element.prepend(canvas); layout(); size();
    const images = [], load = (file, i) => new Promise((ok, no) => { const img = new Image(); images.push(img); img.onload = () => { if (!dead && stage) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } ok(); }; img.onerror = no; img.src = url(file); });
    const font = new FontFace('Step Sans', `url("${url('instrumentsans.woff2')}")`, { weight: '400 700' }); document.fonts.add(font);
    Promise.all([load('lime.webp', 0), load('pits.webp', 1), load(`sky${N}.webp`, 3), font.load().catch(() => {})]).then(() => { if (dead || !stage) return; ready = true; names(); shaft = calm.matches ? centre(pick) : centre(Math.max(0, pick - 1)); render(); element.dataset.ready = ''; ro.observe(element); io.observe(element); poke(); })
      .catch(e => { console.warn('sunlit-steps: a picture did not load', e); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 120)); n--;) step(1 / 120); render(); }; api.resume = () => { manual = false; poke(); };
    return { poke, destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); images.forEach(i => { i.onload = i.onerror = null; }); document.fonts.delete(font); tex.forEach(t => gl.deleteTexture(t)); gl.deleteBuffer(quad); gl.deleteProgram(p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
