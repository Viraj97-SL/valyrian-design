/**
 * Safe dial: the door of a small safe, as a PIN entry. Turn the dial to a digit and press its hub; after the last
 * digit the handle swings, the bolts draw back and the door comes ajar. A wrong code and the handle only jerks.
 *
 *   const safe = mount(element, { length: 4, verify: pin => fetch('/pin', { method: 'POST', body: pin }).then(r => r.ok) });
 *   element.addEventListener('safe-dial:unlock', () => showTheSection());
 *   safe.enter(5); safe.clear(); safe.lock(); safe.open; safe.destroy();
 *
 * A PIN checked in the page protects nothing: anyone can read the page. Give `verify` and ask your server.
 * `code` is for demonstrations only.
 *
 * How it works, the parts that matter:
 *  1. Door plate, dial, handle and bolt are path-traced photographs taken straight on, each with its own
 *     shadow, so they can turn and slide and stay true. The handle is photographed at twelve angles.
 *  2. The numbers are engraved live on the turning face; the knurled rim is four pictures of one tooth, crossed over.
 *  3. The dial has ten notches: the finger pulls through a spring and each notch holds, then lets go.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
/* Centimetres, y up. The dial picture is 12 across, the handle 11.4, the bolt 7. */
const STEP = TAU / 10, TOOTH = TAU / 100;
const WIDE = { mode: 0, dial: [-4.6, -.3], handle: [5.5, -2.0], plate: [5.5, 4.75], half: [11.3, 8.1], view: [23.8, 17.4] };
const TALL = { mode: 1, dial: [0, 1.7], handle: [0, -8.0], plate: [0, 9.4], half: [6.4, 13.4], view: [13.4, 27.6] };

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; void main(){ vUv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag;
uniform sampler2D tDoor,tDial,tKnurl,tHandle,tBolt,tFace,tPlate;
uniform vec4 uView,uLay; uniform vec2 uPlate,uHalf; uniform float uAngle,uHandle,uBolt,uOpen,uFocus,uFocusH,uPress,uTime,uPx;
/* uLay: where the dial is, where the handle is */
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float box(vec2 p,vec2 h,float r){ vec2 q=abs(p)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
vec4 layer(sampler2D t,vec2 u){ if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec4(0.); return textureLod(t,u,0.); }
void over(inout vec3 c,vec4 s){ c=mix(c,s.rgb,s.a); }
vec3 enamel(vec2 p){ vec3 c=texture(tDoor,p/24.+.5).rgb;
  // a long soft window lies across the paint
  float a=p.x*.55+p.y*.83, s=sin(uTime*.23)*1.3+sin(uTime*.11)*.8; float band=exp(-pow((a-5.5-s)/3.6,2.)); float thin=exp(-pow((a+4.-s*1.4)/.9,2.)); c+=vec3(.085,.095,.11)*band+vec3(.035,.030,.022)*thin; return c; }
/* gold leaf line: a rounded bar that catches the lamp */
void gold(inout vec3 c,float d,float w,float a,vec2 p){ float k=smoothstep(w+uPx,w-uPx,abs(d)); float l=.55+.55*exp(-pow((p.x*.55+p.y*.83-4.)/6.,2.)); c=mix(c,vec3(.74,.54,.22)*l*(.9+.2*n2(p*9.)),k*a); }
vec3 door(vec2 p){
  vec3 c=enamel(p);
  float d=box(p,uHalf-.85,.55); gold(c,d,.055,.95,p); gold(c,box(p,uHalf-1.15,.3),.018,.85,p);
  // ---- the dial and its index ----
  vec2 q=p-uLay.xy; float r=length(q);
  if(max(abs(q.x),abs(q.y))<6.){
    vec4 s=layer(tDial,q/12.+.5); over(c,s);
    float ring=smoothstep(3.56,3.62,r)*smoothstep(4.08,4.0,r);
    if(ring>0.){ float ph=fract(uAngle/${TOOTH.toFixed(7)})*4.,i=floor(ph); vec3 f[4]; f[0]=s.rgb; vec2 u=q/12.+.5; for(int j=1;j<4;j++){ vec4 k=layer(tKnurl,vec2(u.x,(u.y+float(3-j))/3.)); f[j]=mix(s.rgb,k.rgb,k.a); }
      int n=int(i)%4; c=mix(c,mix(f[n],f[(n+1)%4],smoothstep(.15,.85,ph-i)),ring); }
    // engraving: the wall that faces the lamp is in shade, the far one catches it
    if(r<3.34&&r>1.7){ vec2 t=rot(-uAngle)*q; vec2 l=vec2(-.6,.6)*.016; vec4 m=texture(tFace,t/7.+.5), a=texture(tFace,rot(-uAngle)*(q+l)/7.+.5), b=texture(tFace,rot(-uAngle)*(q-l)/7.+.5);
      float lum=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(.022,.020,.020)*(.6+1.6*lum),m.r); float wall=a.r-b.r; c=c*(1.-.45*max(-wall,0.))+vec3(.95,.90,.80)*max(wall,0.)*(.20+.55*lum); }
    // the hub goes in when pressed
    c*=1.-uPress*.28*smoothstep(1.40,1.20,r);
    // the index: a red arrowhead on the bezel
    vec2 v=q-vec2(0.,4.34); float tri=max(v.y-.34,max(abs(v.x)*1.0+(-v.y)*.62-.23,-v.y-.36)); float sh=max(v.y-.30,max(abs(v.x-.05)+(-v.y-.08)*.62-.23,-v.y-.44)); c=mix(c,c*.45,smoothstep(.04,-.04,sh)); c=mix(c,vec3(.72,.07,.04)*(.75+.5*smoothstep(-.1,.3,v.y-v.x)),smoothstep(uPx,-uPx,tri));
    if(uFocus>.001){ float f=abs(r-5.22); c=mix(c,vec3(.02,.03,.05),uFocus*smoothstep(.13,.09,f)); c=mix(c,vec3(1.,.78,.36),uFocus*smoothstep(.06,.035,f)); }
  }
  // ---- the handle: twelve pictures make a third of a turn ----
  vec2 h=p-uLay.zw;
  if(max(abs(h.x),abs(h.y))<5.7){ float x=mod(uHandle,12.), i=floor(x), k=x-i; vec2 u=h/11.4+.5;
    vec4 a=layer(tHandle,(u+vec2(mod(i,4.),2.-floor(i/4.)))/vec2(4.,3.)); if(k>.001){ float j=mod(i+1.,12.); vec4 b=layer(tHandle,(u+vec2(mod(j,4.),2.-floor(j/4.)))/vec2(4.,3.)); a=mix(a,b,k); } over(c,a); }
  if(uFocusH>.001){ float f=abs(length(h)-5.25); c=mix(c,vec3(.02,.03,.05),uFocusH*smoothstep(.13,.09,f)); c=mix(c,vec3(1.,.78,.36),uFocusH*smoothstep(.06,.035,f)); }
  // ---- the brass plate ----
  vec2 b=p-uPlate; float bd=box(b,vec2(3.9,1.55),.22);
  c*=1.-.45*smoothstep(.55,-.05,box(b-vec2(.16,-.22),vec2(3.9,1.55),.3))*step(0.,bd);
  if(bd<uPx){ vec2 u=b/vec2(7.8,3.1)+.5; vec4 t=texture(tPlate,u), a=texture(tPlate,u+vec2(-.0016,.004)), bb=texture(tPlate,u-vec2(-.0016,.004));
    float brush=n2(vec2(p.x*1.4,p.y*60.)); vec3 m=mix(vec3(.50,.36,.14),vec3(.86,.68,.33),clamp(.45+b.y*.13-b.x*.035+exp(-pow((p.x*.55+p.y*.83-6.)/2.6,2.))*.4,0.,1.))*(.93+.12*brush);
    float bevel=smoothstep(-.14,0.,bd); vec2 g=vec2(box(b+vec2(.01,0.),vec2(3.9,1.55),.22)-bd,box(b+vec2(0.,.01),vec2(3.9,1.55),.22)-bd)*100.; m*=1.+bevel*dot(g,vec2(-.6,.6))*.55;
    m=mix(m,vec3(.085,.055,.022),t.r); float wall=a.r-bb.r; m=m*(1.-.4*max(-wall,0.))+vec3(1.,.92,.7)*max(wall,0.)*.45;
    m=mix(m,vec3(1.,.83,.45)+.1,t.g); m=mix(m,vec3(.72,.06,.03),t.b);
    for(int sx=-1;sx<2;sx+=2){ vec2 s=b-vec2(float(sx)*3.55,0.); float sr=length(s); m=mix(m,vec3(.45,.32,.13)*(1.+2.2*dot(s,vec2(-.6,.6))),smoothstep(.17,.15,sr)); m*=1.-.6*smoothstep(.035,.02,abs(s.x*.8+s.y*.6))*step(sr,.15); }
    c=mix(c,m,smoothstep(uPx,-uPx,bd)); }
  return c; }
void main(){
  vec2 p=mix(uView.xy,uView.zw,vUv);
  // ---- the steel surround and what is behind the door ----
  vec2 H=uHalf; float outer=box(p,H,.5);
  // the door turns on its left edge: find the speck of door under this pixel
  vec2 u=p; float th=uOpen*.50; if(th>0.){ float F=190., co=cos(th), si=sin(th); float x=(F*(p.x+H.x))/(F*co+p.x*si); u=vec2(x-H.x, p.y*(F-x*si)/F); }
  float dd=box(u,H,.5); vec3 col;
  float frame=smoothstep(.0,.06,outer);
  vec3 steel=enamel(p*.7+3.)*.55; steel*=1.-.6*smoothstep(1.,0.,outer); steel+=vec3(.14,.13,.11)*smoothstep(.10,.0,abs(outer-.06))*clamp(.6+(-p.x+p.y)*.05,0.,1.);
  if(outer>0.) col=steel; else {
    // inside: lamplight on a velvet lining, a shelf
    vec2 v=p/H; vec3 in_=vec3(.20,.035,.030)*(.75+.35*n2(p*14.)*n2(p*31.)); float lamp=exp(-dot((v-vec2(.85,.55)),(v-vec2(.85,.55)))*1.3); in_=in_*(.35+2.6*lamp)+vec3(1.,.72,.38)*lamp*lamp*.35; float shelf=smoothstep(.10,.0,abs(p.y+H.y*.18)); in_=mix(in_,vec3(.45,.30,.12)*(.3+1.6*lamp),shelf); in_*=1.-.55*smoothstep(-.9,0.,outer);
    col=in_; }
  // bolts: fixed to the door, showing between it and the jamb until they are drawn in
  for(int i=-1;i<2;i++){ vec2 c=vec2(H.x-1.55+(1.-uBolt)*2.0, float(i)*H.y*.52); if(uOpen<.001){ vec2 v=(p-c)/7.+.5; vec4 s=layer(tBolt,v); if(p.x>H.x-.02) over(col,s); } }
  if(dd<uPx){ vec3 c=door(u); c*=1.-uOpen*.16*smoothstep(-H.x,H.x,u.x); c+=vec3(.20,.17,.12)*smoothstep(.09,0.,abs(dd+.08))*clamp(.55+(-u.x+u.y)*.05,0.,1.); col=mix(col,c,smoothstep(uPx,-uPx,dd)); }
  else if(uOpen>0.){ // the edge of the door's thickness, and light spilling on the jamb
    vec2 e=u-vec2(uOpen*1.0,-.05); float ed=box(e,H,.5); col=mix(col,vec3(.19,.18,.17)*(.6+.6*smoothstep(-H.y,H.y,e.y)),smoothstep(uPx,-uPx,ed)*step(0.,u.x));
    col+=vec3(.5,.30,.12)*uOpen*.35*exp(-max(ed,0.)*2.2)*step(H.x-1.,p.x)*step(0.,outer); }
  if(dd<uPx&&uOpen<.001&&p.x>H.x-.3){ }
  vec2 v=vUv-vec2(.44,.58); col*=1.-.30*smoothstep(.25,.80,length(v));
  col+=(h2(gl_FragCoord.xy)-.5)*.014; frag=vec4(col,1.);
}`;

const CSS = `
@font-face{font-family:"Safe Dial";src:url("${url('archivo.woff2')}") format("woff2");font-weight:100 900;font-stretch:62% 125%;font-display:block}
.sd{position:relative;overflow:hidden;background:#161c26;-webkit-user-select:none;user-select:none}
.sd canvas,.sd>img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.sd-dial,.sd-hub,.sd-handle{position:absolute;margin:0;padding:0;border:0;border-radius:50%;background:none;outline:0;cursor:pointer;-webkit-tap-highlight-color:transparent;color:transparent;font-size:0}
.sd-dial{cursor:grab;touch-action:none}.sd-dial:active{cursor:grabbing}
.sd-hub:focus-visible{box-shadow:0 0 0 2px #05080d,0 0 0 4px #ffc75c,0 0 0 6px #05080d}
.sd-handle[aria-disabled=true]{cursor:default}
.sd.flat .sd-dial,.sd.flat .sd-hub,.sd.flat .sd-handle{position:static;display:block;width:auto;min-width:12em;margin:8px auto;padding:10px 18px;border-radius:8px;background:#f1e7d2;color:#1c1508;font:650 18px/1.4 "Safe Dial",system-ui,sans-serif}.sd.flat .sd-form{position:absolute;left:0;right:0;bottom:6%;text-align:center}.sd.flat button:focus-visible,.sd.flat .sd-dial:focus-visible{outline:3px solid #ffc75c;outline-offset:2px}
.sd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

function pacer(fps = 30) {
  let age = 0, still = 0, low = 1, n = 0, sum = 0, shown = 0;
  const P = {
    scale: 1,
    due(now) { if (now - shown < 1000 / fps - 4) return false; shown = now; return true; },
    ratio(w, h) { return Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))) * P.scale; },
    tick(raw, moving) {
      raw = Math.min(raw, .5); age += raw; still = moving ? 0 : still + raw;
      if (moving && age > 1) { n++; sum += raw; if (n === 30 || sum > .9) { const m = sum / n; if (m > 1 / 42 && low > .55) low = Math.max(.55, low * Math.max(.6, Math.sqrt(1 / 55 / m))); n = sum = 0; } } else n = sum = 0;
      const want = moving ? low : 1; if (want === P.scale) return false; P.scale = want; return true;
    } };
  return P;
}

/**
 * options: { length=4, verify(pin) => boolean | Promise<boolean>, code (demonstration only), label='Enter the code', sound=false }
 * events:  safe-dial:input {length} after each digit, safe-dial:unlock, safe-dial:reject, safe-dial:lock
 */
export function mount(element, options = {}) {
  const o = { length: 4, verify: null, code: null, label: 'Enter the code', note: '', sound: false, ...options };
  const LEN = clamp(Math.round(o.length) || 4, 1, 8);
  let digits = '', open = false, busy = false, message = '', dead = false, stage = null, value = 0, aim = 0, ticket = 0, timer = 0;
  let spinTo = () => {}, moved = () => {}, jerk = () => {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  element.classList.add('sd');
  const css = make('style', ''); css.textContent = CSS;
  const dial = make('div', 'sd-dial'), hub = make('button', 'sd-hub'), handle = make('button', 'sd-handle'), help = make('div', 'sd-sr'), live = make('div', 'sd-sr'), form = make('div', 'sd-form');
  help.id = `sd-${Math.random().toString(36).slice(2, 8)}`; help.textContent = `${o.label}: ${LEN} digits. Turn the dial with the arrow keys and press Enter for each digit, or type the digits. Backspace takes one back. ${o.note}`;
  Object.entries({ role: 'slider', tabindex: '0', 'aria-label': 'Combination dial', 'aria-valuemin': '0', 'aria-valuemax': '9', 'aria-describedby': help.id }).forEach(a => dial.setAttribute(...a));
  hub.type = handle.type = 'button'; live.setAttribute('role', 'status');
  form.append(dial, hub, handle); element.append(css, form, help, live);
  const emit = (n, detail = {}) => element.dispatchEvent(new CustomEvent(`safe-dial:${n}`, { detail, bubbles: true }));
  function words() {
    dial.setAttribute('aria-valuenow', value); dial.setAttribute('aria-valuetext', `digit ${value}`);
    hub.textContent = `Set digit ${value}`; hub.setAttribute('aria-label', `Set digit ${value}`);
    handle.textContent = open ? 'Lock the safe' : 'Locked'; handle.setAttribute('aria-label', open ? 'Lock the safe' : 'Handle, locked'); handle.setAttribute('aria-disabled', !open);
  }
  const say = t => { live.textContent = t; };
  let audio = null;
  function click(low) { if (!o.sound) return; try { audio ??= new AudioContext(); audio.resume(); const n = audio.createBuffer(1, 900, audio.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (low ? 220 : 60)); const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = n; f.type = 'bandpass'; f.frequency.value = low ? 700 : 2800; g.gain.value = low ? .5 : .2; s.connect(f).connect(g).connect(audio.destination); s.start(); } catch { /* no sound is fine */ } }

  async function submit() {
    const pin = digits, mine = ++ticket; busy = true; message = 'Checking'; moved(); say('Checking the code');
    let ok = false, failed = false;
    try { ok = o.verify ? !!(await o.verify(pin)) : o.code !== null && pin === String(o.code); } catch { failed = true; }
    if (dead || mine !== ticket) return;
    busy = false; digits = '';
    if (ok) { open = true; message = 'Open'; words(); say('Unlocked. The safe is open.'); click(true); moved(); emit('unlock'); }
    else { message = failed ? 'Try again' : 'Wrong code'; jerk(); say(failed ? 'The code could not be checked. Try again.' : 'Wrong code. The safe stays locked.'); moved(); emit('reject'); clearTimeout(timer); timer = setTimeout(() => { if (!dead && !digits && !open) { message = ''; moved(); } }, 2500); }
  }
  function put(d) {
    if (dead || busy || open || digits.length >= LEN) return;
    clearTimeout(timer); message = ''; digits += d; click(true); say(`Digit ${digits.length} of ${LEN} set`); moved(); emit('input', { length: digits.length });
    if (digits.length === LEN) submit();
  }
  function enter(d) { const n = Math.round(+d); if (!(n >= 0 && n <= 9) || busy || open) return; spinTo(n); put(n); }
  function back() { if (busy || open || !digits) return; digits = digits.slice(0, -1); say(`${digits.length} of ${LEN} digits set`); moved(); emit('input', { length: digits.length }); }
  function lock() { if (dead || !open) return; open = false; digits = ''; message = ''; words(); say('Locked'); click(true); moved(); emit('lock'); }
  function passed(n) { if (n === value) return; value = n; words(); click(false); }
  words();
  const api = {
    enter, back, lock, clear() { if (busy || open) return; digits = ''; message = ''; moved(); }, get open() { return open; }, get entered() { return digits.length; },
    destroy() { if (dead) return; dead = true; clearTimeout(timer); ac.abort(); stage?.destroy(); audio?.close().catch(() => {}); [css, form, help, live].forEach(n => n.remove()); element.classList.remove('sd', 'flat'); delete element.dataset.ready; },
  };
  on(element, 'keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); enter(e.key); } else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); back(); }
  });
  on(dial, 'keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[e.key];
    if (d !== undefined) { e.preventDefault(); spinTo((aim + d + 10) % 10, Math.sign(d)); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); spinTo(e.key === 'Home' ? 0 : 9); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) put(aim); }
  });
  on(hub, 'click', () => put(aim));
  on(handle, 'click', () => lock());

  /** No WebGL: the photograph, and the three controls as plain buttons. */
  function flat() {
    element.classList.add('flat'); const img = make('img', ''); img.src = url('still.webp'); img.alt = ''; element.insertBefore(img, form);
    spinTo = n => { aim = n; passed(n); }; jerk = () => {}; moved = () => { dial.textContent = message || `${'●'.repeat(digits.length)}${'○'.repeat(LEN - digits.length)}  dial at ${value}`; };
    on(dial, 'keydown', () => moved()); on(dial, 'click', () => { spinTo((aim + 1) % 10); moved(); }); moved();
    return { destroy() { img.remove(); } };
  }
  try { stage = build(); } catch (e) { console.warn('safe-dial: no WebGL, showing the photograph', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s';
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    element.insertBefore(canvas, form);
    let prog, loc = {}, up = false, raf = 0, lastT = 0, seen = true, manual = false, loaded = 0, L = WIDE, waiting = 6;
    const FILES = ['door.webp', 'dial.webp', 'knurl.webp', 'handle.webp', 'bolt.webp'], imgs = [], texs = [];
    const at = n => loc[n] ??= gl.getUniformLocation(prog, n), U = (n, ...v) => { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); };

    /* ---- the engraving on the dial, and the face of the brass plate ---- */
    const font = (px, w = 750) => `${w} semi-condensed ${px}px "Safe Dial",system-ui,sans-serif`;
    function engraving() {
      const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), S = 1024 / 7; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = '#f00';
      for (let i = 0; i < 50; i++) { g.save(); g.rotate(i * TAU / 50); const major = i % 5 === 0; g.fillRect(-(major ? .032 : .016) * S, -3.22 * S, (major ? .064 : .032) * S, (major ? .34 : .2) * S); g.restore(); }
      g.font = font(.62 * S); for (let k = 0; k < 10; k++) { g.save(); g.rotate(-k * STEP); g.fillText(String(k), 0, -2.42 * S); g.restore(); }         // nought at the index, then anticlockwise
      return c;
    }
    const plate = document.createElement('canvas'); plate.width = 1170; plate.height = 465;
    function engravePlate() {
      const g = plate.getContext('2d'), w = plate.width; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, w, plate.height); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      const type = (t, y, px, wt, max) => { g.font = font(px, wt); const m = g.measureText(t).width; if (m > max) g.font = font(px * max / m, wt); g.fillText(t, w / 2, y); };
      g.fillStyle = '#f00'; if ('letterSpacing' in g) g.letterSpacing = '5px'; type((message || o.label).toUpperCase(), 140, 74, 750, 880);
      const gap = Math.min(150, 820 / LEN), x0 = w / 2 - gap * (LEN - 1) / 2;
      for (let i = 0; i < LEN; i++) { g.fillStyle = '#f00'; g.beginPath(); g.arc(x0 + i * gap, 252, 44, 0, 7); g.fill(); if (i < digits.length || busy || open) { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#0f0'; g.beginPath(); g.arc(x0 + i * gap, 252, 27, 0, 7); g.fill(); g.globalCompositeOperation = 'lighter'; } }
      if (message === 'Wrong code') { g.fillStyle = '#00f'; g.fillRect(w / 2 - 260, 176, 520, 9); }
      g.fillStyle = '#f00'; if ('letterSpacing' in g) g.letterSpacing = '2px'; type(open ? 'Turn the handle to lock' : o.note || 'Press the hub to set each digit', 396, 50, 600, 900);
    }
    const tex = (i, src, mip = true) => { if (texs[i]) gl.deleteTexture(texs[i]); const t = texs[i] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); const wrap = i === 0 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); };
    const upload = () => { imgs.forEach((m, i) => tex(i, m, i === 0)); tex(5, engraving()); engravePlate(); tex(6, plate); };
    function setup() {
      prog = gl.createProgram(); loc = {}; texs.length = 0;
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); }
      gl.linkProgram(prog); gl.useProgram(prog); ['tDoor', 'tDial', 'tKnurl', 'tHandle', 'tBolt', 'tFace', 'tPlate'].forEach((n, i) => gl.uniform1i(at(n), i));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      if (!waiting) upload();
    }
    setup();
    const done = () => { if (--waiting || dead) return; upload(); up = true; resize(); draw(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); };
    FILES.forEach((f, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; done(); }; m.onerror = () => { if (!dead) { stage.destroy(); stage = flat(); } }; m.src = url(f); });
    Promise.all(['600', '750'].map(w => document.fonts.load(`${w} 40px "Safe Dial"`))).then(done, done);

    const pace = pacer(); let view = [-11, -7, 11, 7], vw = 1, vh = 1;
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const k = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * k | 0); canvas.height = Math.max(1, vh * k | 0); gl.viewport(0, 0, canvas.width, canvas.height);
      const a = vw / vh; L = a < .95 ? TALL : WIDE; const w = Math.max(L.view[0], L.view[1] * a), h = w / a; view = [-w / 2, -h / 2, w / 2, h / 2]; U('uPx', w / canvas.width);
      const place = (el, c, r) => Object.assign(el.style, { left: `${(c[0] - r - view[0]) / w * vw}px`, top: `${(view[3] - c[1] - r) / h * vh}px`, width: `${2 * r / w * vw}px`, height: `${2 * r / h * vh}px` });
      place(dial, L.dial, 4.9); place(hub, L.dial, 1.45); place(handle, L.handle, 4.9);
    }

    /* ---- the movement. pos is in notches; the face turns by -pos tenths ---- */
    let pos = value, vel = 0, goal = value, hold = null, turn = 0, tv = 0, bolt = 1, swing = 0, sv = 0, press = 0, focus = 0, focusH = 0, shake = 0, shakeT = 9;
    spinTo = (n, dir) => { let d = n - ((Math.round(goal) % 10) + 10) % 10; if (dir > 0 && d < 0) d += 10; else if (dir < 0 && d > 0) d -= 10; else if (!dir) d -= 10 * Math.round(d / 10); goal = Math.round(goal) + d; aim = n; if (calm.matches) { pos = goal; vel = 0; passed(n); } wake(); };
    moved = () => { press = 1; if (up) { engravePlate(); tex(6, plate); } if (calm.matches) { turn = open ? 10 : 0; bolt = open ? 0 : 1; swing = open ? 1 : 0; tv = sv = 0; } wake(); if (up) draw(); };
    jerk = () => { if (!calm.matches) { shakeT = 0; wake(); } };
    function step(dt) {
      const n = 8, d = dt / n;
      for (let s = 0; s < n; s++) {
        let f;
        if (hold?.moved) f = 520 * (hold.want - pos) - 34 * vel - 124 * Math.sin((pos - Math.round(pos)) * TAU);
        else f = 330 * (goal - pos) - (calm.matches ? 50 : 24) * vel;
        vel = clamp(vel + f * d, -70, 70); pos += vel * d;
        // the lock is a sequence: handle first, then the bolts, then the door; closing runs backwards
        tv += (70 * ((open ? 10 : 0) - turn) - 13 * tv) * d; if (open || swing < .12) turn += tv * d; else tv = 0;
        const bg = open ? (turn > 6 ? 0 : 1) : (swing < .06 ? 1 : 0); bolt += clamp(bg - bolt, -d * 4, d * 4);
        const sg = open && bolt < .08 ? 1 : 0; sv += (46 * (sg - swing) - 10 * sv) * d; swing += sv * d; if (swing < 0) { swing = 0; sv = 0; }
      }
      passed(((Math.round(pos) % 10) + 10) % 10);
      if (!hold && Math.abs(pos - goal) < .002 && Math.abs(vel) < .03) { pos = goal; vel = 0; }
      const tg = open ? 10 : 0; if (Math.abs(turn - tg) < .02 && Math.abs(tv) < .15) { turn = tg; tv = 0; } const sg = open ? 1 : 0; if (Math.abs(swing - sg) < .003 && Math.abs(sv) < .02 && bolt === (open ? 0 : 1)) { swing = sg; sv = 0; }
      shakeT += dt; shake = shakeT < .55 ? Math.sin(shakeT * 34) * Math.exp(-shakeT * 6) * 1.8 : 0;
      press = Math.max(0, press - dt * 6);
      for (const [el, key] of [[dial, 0], [handle, 1]]) { const w = el.matches(':focus-visible') ? 1 : 0; let v = key ? focusH : focus; v += (w - v) * Math.min(1, dt * 14); if (Math.abs(w - v) < .01) v = w; if (key) focusH = v; else focus = v; }
    }
    function draw() {
      U('uView', ...view); U('uLay', L.dial[0], L.dial[1], L.handle[0], L.handle[1]); U('uPlate', ...L.plate); U('uHalf', ...L.half);
      U('uAngle', -pos * STEP); U('uHandle', ((turn + shake) % 12 + 12) % 12); U('uBolt', bolt); U('uOpen', clamp(swing, 0, 1.06)); U('uFocus', focus); U('uFocusH', focusH); U('uPress', press); U('uTime', calm.matches ? 0 : time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const settled = () => !hold && vel === 0 && pos === goal && tv === 0 && turn === (open ? 10 : 0) && bolt === (open ? 0 : 1) && swing === (open ? 1 : 0) && sv === 0 && press === 0 && shakeT > .55 && focus === (dial.matches(':focus-visible') ? 1 : 0) && focusH === (handle.matches(':focus-visible') ? 1 : 0);

    /* ---- hands ---- */
    const angle = e => { const r = dial.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = r.top + r.height / 2 - e.clientY; return [Math.atan2(y, x), Math.hypot(x, y) / r.width]; };
    on(dial, 'pointerdown', e => { if (e.button || hold) return; const [a, r] = angle(e); hold = { id: e.pointerId, a, r, want: pos, x: e.clientX, y: e.clientY, moved: false }; try { dial.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ } wake(); });
    on(dial, 'pointermove', e => { if (!hold || e.pointerId !== hold.id) return; const [a, r] = angle(e); let da = a - hold.a; da -= TAU * Math.round(da / TAU); hold.a = a; if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 5) hold.moved = true; if (r > .05) hold.want -= da / STEP; });
    const drop = e => {
      if (!hold || e.pointerId !== hold.id) return; const h = hold; hold = null;
      if (h.moved) goal = Math.round(pos + clamp(vel * .09, -1.5, 1.5));
      else if (e.type === 'pointerup' && h.r > .17 && h.r < .40) { const k = Math.round(((h.a - Math.PI / 2) / STEP) + pos); spinTo(((k % 10) + 10) % 10); }      // a tap on a number brings it to the mark
      if (h.moved) aim = ((goal % 10) + 10) % 10;
      if (calm.matches) { pos = goal; vel = 0; passed(aim); } wake();
    };
    on(dial, 'pointerup', drop); on(dial, 'pointercancel', drop); on(dial, 'lostpointercapture', drop);
    on(element, 'focusin', () => wake()); on(element, 'focusout', () => wake());

    let time = 0;
    function frame(now) {
      raf = 0; const busy_ = !settled();
      if (busy_ || (!calm.matches && pace.due(now))) { const raw = lastT ? (now - lastT) / 1000 : 1 / 60; lastT = now; if (pace.tick(raw, busy_)) resize(); if (!calm.matches) time += Math.min(raw, 1 / 10); step(Math.min(raw, 1 / 20)); draw(); }
      if (!raf && (!settled() || !calm.matches || pace.scale < 1)) wake();
    }
    function wake() { const run = up && seen && !document.hidden && !dead && !manual; if (run && !raf) raf = requestAnimationFrame(frame); else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { if (up) { resize(); draw(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element);
    on(document, 'visibilitychange', () => { lastT = 0; wake(); }); on(calm, 'change', () => moved());
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.background = `url("${url('still.webp')}") center/cover`; wake(); });
    on(canvas, 'webglcontextrestored', () => { setup(); up = true; element.style.background = ''; resize(); draw(); canvas.style.opacity = 1; wake(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); draw(); }; api.resume = () => { manual = false; lastT = 0; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); [dial, hub, handle].forEach(n => n.removeAttribute('style')); } };
  }
}
