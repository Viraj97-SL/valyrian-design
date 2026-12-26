/**
 * Citrus slice: an add to basket button. Half a blood orange on wet slate. Press it and it is squeezed:
 * juice beads on the cut face, a fine spray catches the sun, one drop runs down over the stone and the
 * count goes up when it gets there.
 *
 *   const slice = mount(element, { label: 'Add to basket', count: 0 });
 *   element.addEventListener('citrus-slice:add', e => e.detail.count);    // at once, on every press
 *   slice.count = 3; slice.press(); slice.destroy();
 *
 * How it works, the parts that matter:
 *  1. The orange was modelled cell by cell and path traced twice: at rest and squeezed. A small map says
 *     where every point of the first picture went in the second.
 *  2. A press slides both pictures along that map until they meet, so the pulp really bulges and never
 *     ghosts, and the squeeze can ride a spring and overshoot.
 *  3. Beads, spray and the running drop are lenses: each one shows the picture behind it upside down,
 *     stained by juice, with the sun as a point on one side and a warm crescent on the other.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), RAD = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* Shared with the bake. z is up, the orange has radius 1. */
const EL = 47 * RAD, EYE = [0, -13 * Math.cos(EL), .55 + 13 * Math.sin(EL)], AT = [0, -.40, .55], FOV = 13.6 * RAD, ASPECT = 4 / 3, CROP = [.18, .10, .84, 1.0], MAX = 3.0, REACH = .06, SUN = (() => { const v = [-.58, .62, .60], l = Math.hypot(...v); return v.map(x => x / l); })();
const sub = (a, b) => a.map((x, i) => x - b[i]), nrm = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const F = nrm(sub(AT, EYE)), R = nrm(cross(F, [0, 0, 1])), U = cross(R, F), TAN = Math.tan(FOV / 2);
/** World to picture, 0 to 1. The third number is the size of one unit there, as a share of the height. */
const project = P => { const v = sub(P, EYE), z = dot(v, F); return [dot(v, R) / z / TAN / ASPECT * .5 + .5, dot(v, U) / z / TAN * .5 + .5, .5 / z / TAN]; };
/** A point of the orange, squeezed by k, in the world. */
const onFruit = (x, y, z, k) => {
  const X = x * (1 - .17 * k * (1 + .25 * z)), Y = y * (1 + .075 * k), Z = z + (z > -.02 ? .10 * k * (1 - x * x - y * y) * (1 - .6 * x * x) : -.02 * k), [a, b, c] = [16 * RAD, -4 * RAD, 24 * RAD];
  let p = [X, Y * Math.cos(a) - Z * Math.sin(a), Y * Math.sin(a) + Z * Math.cos(a)]; p = [p[0] * Math.cos(b) + p[2] * Math.sin(b), p[1], -p[0] * Math.sin(b) + p[2] * Math.cos(b)]; p = [p[0] * Math.cos(c) - p[1] * Math.sin(c), p[0] * Math.sin(c) + p[1] * Math.cos(c), p[2]]; return [p[0], p[1] + .1, p[2] + .885]; };

const HEAD = `#version 300 es
precision highp float; uniform sampler2D tRest,tSqueezed,tMove,tText,tWide; uniform float uK,uTime;
const vec4 CROP=vec4(${CROP.map(x => x.toFixed(3))});
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec3 light(sampler2D t,vec2 u,float l){ return pow(textureLod(t,u,l).rgb,vec3(2.2))*${MAX.toFixed(2)}; }
vec3 tone(vec3 c,vec2 u){ vec2 q=(u-vec2(.50,.52))*vec2(1.1,1.); c*=1.-.55*smoothstep(.30,.95,length(q)); c*=1.18; c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); c=pow(c,vec3(1./2.2)); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.08); return c+(h2(gl_FragCoord.xy+fract(uTime)*71.)-.5)*.018; }
/* the sharp photograph, and round it a wider one from the same place */
vec3 rest(vec2 u,float l){ vec2 e=smoothstep(vec2(0.),vec2(.05),u)*smoothstep(vec2(0.),vec2(.05),1.-u); vec3 a=e.x*e.y>0.?light(tRest,u,l):vec3(0.); return e.x*e.y<1.?mix(light(tWide,(u-.5)/1.5+.5,l),a,e.x*e.y):a; }
/* the two photographs, brought together */
vec3 fruit(vec2 u,float l,out float mask){ vec2 k=(u-CROP.xy)/(CROP.zw-CROP.xy); mask=0.; vec3 a=rest(u,l); if(k.x<=0.||k.y<=0.||k.x>=1.||k.y>=1.) return a; vec3 m=texture(tMove,k).rgb; mask=m.b; vec2 v=(m.rg-.5)*${(REACH * 2).toFixed(3)}; for(int i=0;i<3;i++){ m=texture(tMove,k-v*uK/(CROP.zw-CROP.xy)).rgb; v=(m.rg-.5)*${(REACH * 2).toFixed(3)}; } mask=m.b;
  a=rest(u-v*uK,l); vec2 e=smoothstep(vec2(0.),vec2(.07),k)*smoothstep(vec2(0.),vec2(.07,.03),1.-k); float w=clamp(uK,0.,1.)*e.x*e.y; if(w<=0.) return a; vec2 s=(u+v*(1.-uK)-CROP.xy)/(CROP.zw-CROP.xy); return mix(a,light(tSqueezed,s,l),w); }`;
const VERT = `#version 300 es
in vec2 p; out vec2 vUv; uniform vec4 uView; void main(){ vUv=mix(uView.xy,uView.zw,p*.5+.5); gl_Position=vec4(p,0.,1.); }`;
const FRAG = HEAD + `
in vec2 vUv; out vec4 frag; uniform vec3 uEye,uR,uU,uF; uniform vec2 uTan; uniform vec4 uPool,uLabel; uniform float uFocus,uFlip,uGlow; uniform vec3 uPath[34]; uniform vec3 uTrail; uniform vec4 uStain[14]; const vec3 SUN=vec3(${SUN.map(x => x.toFixed(4))});
float textAt(vec2 k,vec4 box,float l){ if(k.x<0.||k.y<0.||k.x>1.||k.y>1.) return 0.; return textureLod(tText,box.xy+k*box.zw,l).r; }
vec3 sky(vec3 r){ float s=dot(r,SUN); return mix(vec3(.10,.11,.12),vec3(.75,.86,1.)*1.1,smoothstep(.2,.95,r.y*.7+r.z*.55))+vec3(1.,.9,.74)*(30.*smoothstep(.985,.997,s)+.8*smoothstep(.8,1.,s)); }
/* juice lying on slate: thin at the edge, deep in the middle, with a skin that bends the light */
vec3 juice(vec3 under,float deep,vec2 slope,vec3 d,float sun){ vec3 n=normalize(vec3(slope,1.)); float lit=.25+.75*sun; vec3 c=under*1.15*exp(-deep*vec3(.22,2.9,3.2))+vec3(.165,.0035,.002)*(1.-exp(-deep*1.5))*lit;
  c+=vec3(.80,.060,.014)*sun*.75*pow(max(0.,dot(slope,-normalize(SUN.xy))),1.5)*min(deep,1.); float f=.03+.97*pow(1.-clamp(-dot(d,n),0.,1.),5.); vec3 r=reflect(d,n); return c+f*sky(r)*(.25+.45*sun)+vec3(1.,.95,.86)*2.6*sun*smoothstep(.962,.990,dot(r,SUN)); }
void main(){
  float mask; vec3 col=fruit(vUv,0.,mask); vec2 f=(vUv*2.-1.)*uTan; vec3 d=normalize(uF+uR*f.x+uU*f.y); vec3 G=uEye+d*(-uEye.z/d.z); float free=1.-smoothstep(.15,.6,mask);
  vec3 c0=vec3(0.,.1,.885)-G; float along=dot(c0,SUN), miss=length(c0-SUN*along), sun=smoothstep(.90,1.06,miss);
  if(free>0.){
    // stains where the spray came down
    for(int i=0;i<14;i++){ if(uStain[i].w<=0.) continue; vec2 v=G.xy-uStain[i].xy; float a=atan(v.y,v.x), r=uStain[i].z*(1.+.07*sin(a*3.+float(i)*2.)+.05*sin(a*5.+float(i))); float l=length(v); if(l<r*1.1){ float e=smoothstep(r,r*.6,l); col=mix(col,juice(col,.7*e*uStain[i].w,v/r*smoothstep(.4,1.,l/r)*.5,d,sun),free*smoothstep(r,r*.86,l)*min(1.,uStain[i].w*2.)); } }
    // the label, painted on the slate
    { vec2 k=(G.xy-uLabel.xy)/uLabel.zw; float t=textAt(k,vec4(0.,.5,1.,.5),0.); t*=.90+.10*smoothstep(.30,.42,n2(G.xy*46.)); col=mix(col,vec3(.86,.83,.77)*(.50+.42*sun)+col*.12,t*free); }
    // the pool, and the number lying in it
    vec2 v=G.xy-uPool.xy; float an=atan(v.y,v.x), w=uPool.w, R=uPool.z*(1.+.035*sin(an*3.+1.)+.025*sin(an*5.+2.)+w*(.10*sin(an*2.+uTime*13.)+.05*sin(an*4.-uTime*17.))); float l=length(v);
    if(R>.01&&l<R*1.08){ float e=1.-l/R; float skin=smoothstep(.0,.34,e); vec2 sl=v/max(l,1e-3)*(1.-skin)*1.15+v/max(l,1e-3)*w*.7*sin(l*46.-uTime*26.)*skin; vec2 k=(v+sl*.012*min(1.,w*2.))/(vec2(1.,1.28)*.36)+.5; vec3 un=col; col=mix(col,juice(un,.45+1.5*skin,sl,d,sun),smoothstep(R*1.02,R*.97,l)*free);
      float t=mix(textAt(k,vec4(0.,0.,.25,.5),0.),textAt(k,vec4(.25,0.,.25,.5),0.),uFlip); col=mix(col,vec3(1.,.95,.88)*(.60+.45*sun)+col*.10,t*free); }
    if(uFocus>.001){ vec2 q=(G.xy-vec2(.02,.05))/vec2(1.,1.); float r=length(q); col=mix(col,vec3(1.,.93,.80)*.95,uFocus*free*smoothstep(.030,.016,abs(r-1.17))*(.75+.25*smoothstep(.25,.45,n2(q*30.)))); }
  }
  // the wet line the drop leaves, over rind and stone alike
  if(uTrail.y>.001){ vec2 q=vec2(vUv.x*${ASPECT.toFixed(4)},vUv.y); float best=9., at=0., wd=0.; vec2 dir=vec2(0.); for(int i=0;i<33;i++){ vec2 a=uPath[i].xy,b=uPath[i+1].xy-a; float h=clamp(dot(q-a,b)/dot(b,b),0.,1.); vec2 e=q-a-b*h; float l=length(e); if(l<best){ best=l; at=(float(i)+h)/33.; wd=mix(uPath[i].z,uPath[i+1].z,h); dir=e; } }
    float on=smoothstep(uTrail.x+.01,uTrail.x-.01,at)*smoothstep(uTrail.z-.05,uTrail.z+.05,at)*uTrail.y; { float bead=smoothstep(.35,.85,n2(vec2(at*30.,4.))); wd*=(.0046+.0100*bead)*(.45+.55*uTrail.y); } float e=smoothstep(wd,wd*.55,best)*smoothstep(uPool.z*.9,uPool.z*1.0,length(G.xy-uPool.xy)+mask*9.); if(e*on>.002){ float s=at<.42?1.:sun; vec2 sl=dir/max(wd,1e-4)*.8; col=mix(col,juice(col,.75*on,sl,d,s),e*min(1.,on*1.6)); } }
  col+=uGlow*mask*col*vec3(.16,.05,.03);
  frag=vec4(tone(col,vUv),1.);
}`;
/* every bead, speck and running drop is one of these */
const DROP_VERT = `#version 300 es
in vec2 p; in vec4 iA; in vec4 iB; uniform vec4 uView; out vec2 vQ; out vec4 vA,vB;
void main(){ vA=iA; vB=iB; vec2 ax=vec2(cos(iB.y),sin(iB.y)); float grow=iB.w>.5?1.7:1.15; vQ=p*grow; vec2 o=(ax*p.x*iB.x+vec2(-ax.y,ax.x)*p.y)*iA.z*grow; vec2 u=iA.xy+vec2(o.x/${ASPECT.toFixed(4)},o.y); if(iB.w>.5) u+=vec2(.45,-.42)*iA.z*vec2(${(1 / ASPECT).toFixed(4)},1.); gl_Position=vec4((u-uView.xy)/(uView.zw-uView.xy)*2.-1.,0.,1.); }`;
const DROP_FRAG = HEAD + `
in vec2 vQ; in vec4 vA,vB; out vec4 frag;
void main(){ float l=length(vQ), aa=fwidth(l)*1.2; if(vB.w>.5){ float s=smoothstep(1.5,.35,l); frag=vec4(0.,0.,0.,s*.62*vA.w); return; }
  float a=smoothstep(1.,1.-aa,l)*vA.w; if(a<=.003) discard; vec2 q=vQ/max(l,1.); vec2 ax=vec2(cos(vB.y),sin(vB.y)); vec2 s=ax*q.x+vec2(-ax.y,ax.x)*q.y; float nz=sqrt(max(0.,1.-dot(s,s)));
  float m; vec2 u=vA.xy-s*vA.z*1.7*vec2(${(1 / ASPECT).toFixed(4)},1.); vec3 c=fruit(u,1.,m)*1.15; float deep=vB.z*(.25+nz); c*=exp(-deep*vec3(.12,1.5,1.7)); vec2 L=normalize(vec2(-.62,.72));
  float far=smoothstep(.15,.95,dot(s,-L)); c+=mix(vec3(1.),vec3(1.05,.16,.05),min(1.,deep*1.3))*far*(1.-smoothstep(.86,1.,l))*.95; c*=1.-.45*smoothstep(.62,1.,l)*(1.-far);
  if(vB.z<.6){ c=mix(c,vec3(.95,.13,.035)*(.55+.75*far),.72); }                                     // a speck in the air is lit right through
  c+=vec3(.42,.012,.006)*step(.79,vB.z)*(.35+.65*nz);
  float hot=smoothstep(.26,.10,length(s-L*.52)); c+=vec3(1.,.95,.86)*3.2*hot; c+=vec3(.7,.8,.95)*.22*smoothstep(.55,.95,dot(s,vec2(0.,1.)))*smoothstep(1.,.85,l); frag=vec4(tone(c,vA.xy),a); }`;

const CSS = `
@font-face{font-family:"Citrus Slice";src:url("${url('hostgrotesk.woff2')}") format("woff2");font-weight:300 800;font-display:block}
.cs{position:relative;overflow:hidden;background:#23282b center/cover no-repeat;-webkit-user-select:none;user-select:none}
.cs canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.cs-hit{position:absolute;padding:0;margin:0;border:0;background:none;cursor:pointer;outline:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent;color:#f6f0e6;font:600 20px/1.2 "Citrus Slice",system-ui,sans-serif}
.cs-hit span{display:none}.cs.flat .cs-hit{inset:8% 22% 5%}.cs.flat .cs-hit span{display:block;position:absolute;left:50%;bottom:0;transform:translateX(-50%);background:#14181a;border-radius:99px;padding:.5em 1em;white-space:nowrap}.cs.flat .cs-hit:focus-visible{outline:3px solid #ffd9a8}
.cs-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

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
 * options: { label='Add to basket', count=0, max=99, say=(n) => `${n} in your basket` }
 * events:  citrus-slice:add {count}, citrus-slice:settle {count} when the drop has arrived
 */
export function mount(element, options = {}) {
  const o = { label: 'Add to basket', count: 0, max: 99, say: n => `${n} in your basket`, ...options }, calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; }; element.classList.add('cs'); const css = make('style', ''); css.textContent = CSS; const btn = make('button', 'cs-hit'); btn.type = 'button'; btn.setAttribute('aria-label', o.label); const face = make('span', ''); btn.append(face); const live = make('div', 'cs-sr'); live.setAttribute('role', 'status'); element.append(css, btn, live);
  let count = clamp(o.count | 0, 0, o.max), dead = false, stage = null, shown = () => {}, squeeze = () => {}, held = () => {}; const emit = n => element.dispatchEvent(new CustomEvent(`citrus-slice:${n}`, { detail: { count }, bubbles: true })), words = () => { face.textContent = count ? `${o.label} (${count})` : o.label; }; words();
  function add() { if (dead) return; if (count >= o.max) { squeeze(false); return; } count++; words(); live.textContent = o.say(count); emit('add'); squeeze(true); }
  const api = { press: add, get count() { return count; }, set count(n) { count = clamp(n | 0, 0, o.max); words(); shown(); }, destroy() { dead = true; ac.abort(); stage?.destroy(); [css, btn, live].forEach(n => n.remove()); element.classList.remove('cs', 'flat'); element.style.backgroundImage = ''; delete element.dataset.ready; } };
  on(btn, 'click', add); on(btn, 'pointerdown', e => { if (!e.button) held(true); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) on(btn, n, () => held(false)); on(btn, 'keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) held(true); }); on(btn, 'keyup', () => held(false));
  const flat = () => { element.classList.add('flat'); element.style.backgroundImage = `url("${url('fallback.webp')}")`; squeeze = ok => ok && emit('settle'); return { destroy() {} }; };
  try { stage = build(); } catch (e) { console.warn('citrus-slice: no WebGL, showing a photograph', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s'; const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2'); element.insertBefore(canvas, btn);
    const NAMES = ['Rest', 'Squeezed', 'Move', 'Wide'], imgs = [], MAXD = 460, inst = new Float32Array(MAXD * 8); let A, B, vaoA, vaoB, ibuf, text, up = false, waiting = NAMES.length + 1;
    function program(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'iA'); gl.bindAttribLocation(p, 2, 'iB'); gl.linkProgram(p); gl.useProgram(p); NAMES.concat('Text').forEach((n, i) => gl.uniform1i(gl.getUniformLocation(p, 't' + n), i)); const c = {}, loc = n => c[n] ??= gl.getUniformLocation(p, n); return { p, loc, u(n, ...v) { const k = loc(n); if (k) gl[`uniform${v.length}f`](k, ...v); } }; }
    function upload(i, src, mip) { gl.activeTexture(gl.TEXTURE0 + i); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); const wrap = i === 3 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t; }   // the stone goes on for ever
    const page = document.createElement('canvas'); page.width = 1024; page.height = 512; const px = page.getContext('2d'); let was = count, now = count, wide = 1;
    function write() { px.fillStyle = '#000'; px.fillRect(0, 0, 1024, 512); px.fillStyle = '#fff'; px.textBaseline = 'middle'; px.textAlign = 'left'; let s = 128; do { px.font = `600 ${s -= 4}px "Citrus Slice",system-ui,sans-serif`; wide = px.measureText(o.label).width; } while (wide > 1000); px.fillText(o.label, 8, 136); wide = (wide + 16) / 1024; px.textAlign = 'center'; [was, now].forEach((n, i) => { const t = String(n); px.font = `650 ${t.length > 1 ? 150 : 178}px "Citrus Slice",system-ui,sans-serif`; px.fillText(t, 128 + i * 256, 396); });
      if (text) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, text); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page); gl.generateMipmap(gl.TEXTURE_2D); } }
    function setup() {
      A = program(VERT, FRAG.replace(/textureLod\(tText,([^;]+),l\)\.r/, 'texture(tText,$1,-.4).r')); A.u('uEye', ...EYE); A.u('uF', ...F); A.u('uR', ...R); A.u('uU', ...U); A.u('uTan', TAN * ASPECT, TAN); B = program(DROP_VERT, DROP_FRAG);
      vaoA = gl.createVertexArray(); gl.bindVertexArray(vaoA); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      vaoB = gl.createVertexArray(); gl.bindVertexArray(vaoB); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); ibuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ibuf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW); [1, 2].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); });
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); imgs.forEach((m, i) => upload(i, m, i !== 2)); text = upload(4, page, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    write(); setup(); const done = () => { if (!--waiting && !dead) { imgs.forEach((m, i) => upload(i, m, i !== 2)); write(); ready(); } };
    NAMES.forEach((n, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; done(); }; m.onerror = () => { if (!dead && stage) { stage.destroy(); stage = flat(); } }; m.src = url(n.toLowerCase() + '.webp'); }); document.fonts.load('600 40px "Citrus Slice"').then(done, done);

    /* ---- framing. On a wide stage the pool lies front left in the sun; on a tall one it moves under the orange ---- */
    const pace = pacer(); let vw = 1, vh = 1, view = [0, 0, 1, 1], pool = [-1.22, -1.30], label = [0, 0, 1, 1], tall = false;
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * dpr | 0); canvas.height = Math.max(1, vh * dpr | 0);
      const a = vw / vh / ASPECT; tall = a < .8; let h = tall ? Math.min(1.5, Math.max(1.12, .56 / a)) : 1.0, w = h * a; const cx = .492, cy = tall ? .40 : .505; view = [cx - w / 2, Math.max(-.25, cy - h / 2), cx + w / 2, Math.max(-.25, cy - h / 2) + h]; const lh = tall ? .42 : .36, lw = lh * 4 / 1.28 * 1.02;
      if (tall) { pool = [-.04, -1.50]; label = [pool[0] - lw * wide / 2, -2.18, lw, lh]; } else { const y = -1.40; pool = [-1.30, y]; label = [-1.07, y - lh * .53 + .012, lw, lh]; }
      const X = u => (u - view[0]) / w * vw, Y = v => (1 - (v - view[1]) / h) * vh; Object.assign(btn.style, { left: `${X(tall ? .25 : .19)}px`, top: `${Y(.98)}px`, width: `${X(.74) - X(tall ? .25 : .19)}px`, height: `${Y(tall ? -.10 : .03) - Y(.98)}px` });
    }

    /* ---- what the juice does ---- */
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const beads = [];
    for (let i = 0; i < 74; i++) { const a = rnd() * 6.283, r = .16 + .74 * Math.sqrt(rnd()); beads.push({ x0: Math.cos(a) * r, y0: Math.sin(a) * r, x: 0, y: 0, at: .10 + .85 * rnd(), max: .010 + .030 * rnd() ** 2.4, r: 0, v: 0, out: false }); } beads.forEach(b => { b.x = b.x0; b.y = b.y0; });
    const spray = [], stains = [], runners = []; let t = 0, k = 0, kv = 0, press = false, tapT = 0, want = 0, wet = 0, trail = 0, trailTo = 0, trailFrom = 0, poolR = count ? .155 : 0, poolV = 0, wob = 0, flip = 1, focus = 0, glow = 0, busy = 1; const down = -114 * RAD, runs = [Math.cos(down), Math.sin(down)];
    shown = () => { was = now = count; write(); flip = 1; busy = 1; wake(); }; held = v => { press = v; if (v) { tapT = .11; } busy = 1; wake(); };
    squeeze = ok => { tapT = Math.max(tapT, .13); busy = 1; if (ok) { runners.push({ s: calm.matches ? .97 : 0, n: count, wait: calm.matches ? 0 : .16 + .12 * runners.length }); burst(); } wake(); };
    function burst() { if (calm.matches) return; for (let i = 0; i < 210 && spray.length < 300; i++) { const a = rnd() * 6.283, r = .35 + .6 * rnd(), side = rnd() < .5 ? -1 : 1, p = onFruit(Math.cos(a) * r, Math.sin(a) * r, .02, .6), f = rnd() ** 2; spray.push({ p, v: [side * (.3 + 2.3 * rnd()) * (.45 + f) + p[0] * .5, (rnd() - .60) * 2.4, 1.2 + 3.3 * rnd() * (.5 + f)], r: .0035 + .019 * rnd() ** 4, wait: .03 + .10 * rnd(), age: 0 }); } }
    function pathNow() { // face, over the lip, down the rind, across the stone, into the pool
      const [c, s] = runs, P = [onFruit(c * .80, s * .80, .01, k), onFruit(c * .93, s * .93, .008, k), onFruit(c * 1.0, s * 1.0, -.05, k), onFruit(c * .955, s * .955, -.27, k), onFruit(c * .84, s * .84, -.50, k)], [x, y] = pool; const q = tall ? [[-.16, -.80, 0], [-.05, -.92, 0], [-.12, -1.04, 0], [0, -1.14, 0], [-.07, -1.32, 0], [x, y, 0]] : [[-.22, -.80, 0], [-.42, -.88, 0], [-.55, -1.03, 0], [-.82, -1.07, 0], [-1.0, -1.21, 0], [x, y, 0]];
      P.push([-.10, -.70, .0], ...q); const u = P.map(project), out = [], n = u.length - 1; // one smooth line through all of them
      for (let i = 0; i <= 33; i++) { const f = i / 33 * n, k = Math.min(n - 1, f | 0), t = f - k, a = u[Math.max(0, k - 1)], b = u[k], c = u[k + 1], d = u[Math.min(n, k + 2)]; out.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } return out; }
    function step(dt) {
      t += dt; const slow = calm.matches; tapT -= dt; want = press ? 1 : tapT > 0 ? 1.12 : 0; if (slow) k += (want * .6 - k) * Math.min(1, dt * 10); else for (let i = 0; i < 4; i++) { const d = dt / 4; kv += ((want > k ? 620 : 300) * (want - k) - (want ? 27 : 13.5) * kv) * d; k += kv * d; }
      wet += ((k > .3 ? 1 : 0) - wet) * Math.min(1, dt * (k > .3 ? 5.5 : .42)); glow = clamp(k); let alive = Math.abs(kv) + Math.abs(k - want) > .004 || wet > .01;
      for (const b of beads) { const r = b.max * smooth(b.at * .8, b.at * .8 + .3, wet); b.r = b.out ? 0 : r; if (!b.out && r > .021 && !slow) { b.v += (.55 - 1.6 * b.v) * dt; const g = Math.min(1, b.v); b.x += runs[0] * g * dt * .55 + Math.sin(t * 5 + b.at * 40) * .0006; b.y += runs[1] * g * dt * .55; if (Math.hypot(b.x, b.y) > .935) b.out = true; } if (wet < .04) { b.x = b.x0; b.y = b.y0; b.v = 0; b.out = false; } }
      for (let i = spray.length; i--;) { const s = spray[i]; if ((s.wait -= dt) > 0) continue; s.age += dt; const dr = Math.exp(-dt * (s.r < .009 ? 2.6 : .7)); s.v = s.v.map(v => v * dr); s.v[2] -= 7.2 * dt; s.p = s.p.map((x, j) => x + s.v[j] * dt); if (s.p[2] < .01 || s.age > 2.2) { const q = Math.hypot(s.p[0], s.p[1] - .1); if (s.p[2] < .02 && s.r > .008 && q > .95) { if (stains.length > 13) stains.shift(); stains.push({ x: s.p[0], y: s.p[1], r: s.r * 2.2, a: 1 }); } spray.splice(i, 1); } }
      for (let i = stains.length; i--;) { stains[i].a -= dt * .16; if (stains[i].a <= 0) stains.splice(i, 1); }
      for (let i = runners.length; i--;) { const r = runners[i]; if ((r.wait -= dt) > 0) continue; const slip = .55 + .75 * smooth(-.4, .8, Math.sin(r.s * 21 + 1)); r.s += dt * slip * mix(.62, 1.5, smooth(.1, .55, r.s)) * (slow ? 3 : 1); trailTo = Math.max(trailTo, r.s); trail = 1; trailFrom = 0; if (r.s >= 1) { runners.splice(i, 1); wob = Math.min(.9, wob + .75); poolV += .5; was = now; now = r.n; write(); flip = 0; emit('settle'); } }
      if (!runners.length) { trailFrom = Math.min(1, trailFrom + dt * .55); trail = Math.max(0, trail - dt * .28); if (trail === 0) trailTo = trailFrom = 0; } flip = Math.min(1, flip + dt * 5);
      const pr = now > 0 || flip < 1 ? .155 + .04 * Math.min(1, now / 10) : 0; poolV += (90 * (pr - poolR) - 9 * poolV) * dt; poolR += poolV * dt; wob *= Math.exp(-dt * 3.2); const f = btn.matches(':focus-visible') ? 1 : 0; focus += (f - focus) * Math.min(1, dt * 11); if (Math.abs(f - focus) < .003) focus = f;
      if (alive || spray.length || stains.length || runners.length || trail > 0 || wob > .003 || flip < 1 || Math.abs(poolV) > .002 || focus !== f) busy = 1; else busy -= dt;
    }
    function put(n, x, y, r, a, long, ang, tint, shadow) { if (n >= MAXD || r <= 0) return n; inst.set([x, y, r, a, long, ang, tint, shadow], n * 8); return n + 1; }
    function render() {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(A.p); A.u('uView', ...view); A.u('uK', k); A.u('uTime', t); A.u('uPool', ...pool, poolR, wob); A.u('uLabel', ...label); A.u('uFocus', focus); A.u('uFlip', smooth(0, 1, flip)); A.u('uGlow', glow); const P = pathNow(); gl.uniform3fv(A.loc('uPath'), P.flatMap(p => [p[0] * ASPECT, p[1], p[2] / .3226])); A.u('uTrail', trailTo, trail, trailFrom * .9 - .06);
      const st = new Float32Array(56); stains.forEach((s, i) => st.set([s.x, s.y, s.r, s.a], i * 4)); gl.uniform4fv(A.loc('uStain'), st); gl.bindVertexArray(vaoA); gl.drawArrays(gl.TRIANGLES, 0, 3);
      let n = 0; const list = [];
      for (const b of beads) if (b.r > .0015) { const u = project(onFruit(b.x, b.y, .004 + b.r * .4, k)); list.push([u[0], u[1], b.r * u[2], 1, 1 + b.v * .5, -1.45, .75]); }
      for (const r of runners) if (r.wait <= 0) { const s = clamp(r.s) * 33, i = Math.min(32, s | 0), f = s - i, a = P[i], b = P[i + 1]; list.push([mix(a[0], b[0], f), mix(a[1], b[1], f) + .004, (.046 + .012 * smooth(.05, .3, r.s)) * mix(a[2], b[2], f), 1, 1.25, Math.atan2(b[1] - a[1], (b[0] - a[0]) * ASPECT), .8]); }
      for (const l of list) n = put(n, l[0], l[1], l[2], smooth(.001, .006, l[2]), l[4], l[5], l[6], 1); for (const l of list) n = put(n, ...l, 0);
      for (const s of spray) if (s.wait <= 0) { const a = project(s.p), b = project(s.p.map((x, i) => x + s.v[i] * .012)), dx = (b[0] - a[0]) * ASPECT, dy = b[1] - a[1], r = s.r * a[2]; n = put(n, a[0], a[1], Math.max(r, .0011), clamp(s.r / .007, .35, 1) * smooth(2.2, 1.7, s.age), 1 + Math.min(5, Math.hypot(dx, dy) / r * .5), Math.atan2(dy, dx), .5, 0); }
      if (n) { gl.useProgram(B.p); B.u('uView', ...view); B.u('uK', k); B.u('uTime', t); gl.bindVertexArray(vaoB); gl.bindBuffer(gl.ARRAY_BUFFER, ibuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, n * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    }
    /* ---- clock: draws only while something moves; trades resolution for speed until it rests ---- */
    let raf = 0, last = 0, seen = true, manual = false;
    function frame(now_) { raf = requestAnimationFrame(frame); const go = press || Math.abs(kv) + Math.abs(k - want) > .004 || spray.length > 0 || runners.length > 0 || flip < 1 || Math.abs(poolV) > .01; if (!go && !pace.due(now_)) return; const raw = last ? (now_ - last) / 1000 : 1 / 60; last = now_; if (pace.tick(raw, go)) resize(); step(Math.min(raw, 1 / 20)); render(); if (busy < 0 && pace.calm) { cancelAnimationFrame(raf); raf = 0; } }
    function wake() { const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    function ready() { up = true; resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    const ro = new ResizeObserver(() => { if (up) { resize(); render(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake); on(btn, 'focus', () => { busy = 1; wake(); }); on(btn, 'blur', () => { busy = 1; wake(); });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.backgroundImage = `url("${url('fallback.webp')}")`; wake(); }); on(canvas, 'webglcontextrestored', () => { text = null; setup(); ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; busy = 1; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
