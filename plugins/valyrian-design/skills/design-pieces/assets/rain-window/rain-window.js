/**
 * Rain window: rain on a misted pane, with an evening out of focus behind it. Made to lie behind real content.
 *
 *   const rain = mount(element, { image: 'garden.jpg', rain: .6, mist: .8 });   // any picture; leave it out for the street
 *   rain.pause(); rain.play(); rain.quiet = 1; rain.setImage(url); rain.wipe(); rain.destroy();
 *   element.addEventListener('rain-window:pause', e => e.detail.paused);
 *
 * Children of the element stay on top of the glass. How it works, the parts that matter:
 *  1. The same picture is there twice: sharp, and once blurred like a lens would. Mist shows only the blur, turned pale and
 *     milky; wiped glass shows the sharp one. It is read as light, with whites unfolded, so lamps open into clean discs.
 *  2. Every drop adds a soft hill to a height map. Where hills overlap they become one surface, so drops join and neck
 *     like water. The final pass takes the slope and looks through it: a drop is a lens, so the street hangs upside down in it.
 *  3. Big drops are simulated: they stick until they are too heavy, then run in fits and starts, swallow what they meet,
 *     leave beads behind and wipe the mist. Two or three run at any time. The tiny beads are drawn by the shader and regrow with the mist.
 *  4. A finger clears the mist and pushes the water to the lower edge of its stroke, where it gathers and runs down.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), MANY = 640;

const VERT = `#version 300 es
out vec2 u; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); u=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 u; out vec4 o;
float h1(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float n2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
`;
// print to light: x/(1+x) undone, so that the brightest parts of any picture become lamps
const LIGHT = `vec3 light(vec3 c){ c=pow(c,vec3(2.2))/1.06; return c/(1.012-c); }\n`;
const BLUR = HEAD + LIGHT + `uniform sampler2D tView; uniform vec2 uR;
void main(){ vec3 s=vec3(0.); float w=0.; float spin=h1(gl_FragCoord.xy)*.12; for(int i=0;i<190;i++){ float k=(float(i)+.5)/190., a=float(i)*2.39996323+spin, r=sqrt(k); float g=1.+.45*smoothstep(.80,.97,r); s+=light(textureLod(tView,u+vec2(cos(a),sin(a))*r*uR,1.2).rgb)*g; w+=g; } o=vec4(s/w,1.); }`;   // a lens draws its discs a little brighter at the rim
const DROP_V = `#version 300 es
layout(location=0) in vec4 aD; layout(location=1) in vec2 aS; uniform vec2 uSize; out vec2 p; flat out vec4 vD; flat out float vR;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float R=aD.z, up=c.y>0.?1.+aD.w:1.; p=c*1.6*vec2(1.,up); vD=vec4(aD.w,aS,0.); vR=R; vec2 q=(aD.xy+p*R)/uSize*2.-1.; gl_Position=vec4(q,0.,1.); }`;
const DROP_F = `#version 300 es
precision highp float; in vec2 p; flat in vec4 vD; flat in float vR; out vec4 o;
void main(){ vec2 q=p; float st=vD.x, up=max(0.,q.y); q.y=q.y>0.?q.y/(1.+st):q.y; q.x*=1.+up*st/(1.+st)*.36; float a=atan(q.y,q.x), s=vD.y*6.283; float wob=1.+vD.z*min(1.,dot(q,q)*1.1)*(.11*sin(2.*a+s)+.07*sin(3.*a+s*2.7)+.035*sin(5.*a+s*4.1)); float d=length(q)/wob/1.5; float f=max(0.,1.-d*d); f*=f; o=vec4(f,f*vR/64.,0.,0.); }`;
const LINE_V = `#version 300 es
layout(location=0) in vec4 aL; layout(location=1) in vec2 aS; uniform vec2 uSize; out vec2 p; flat out float vH,vR,vK;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec2 d=aL.zw-aL.xy; float l=length(d); d=l>1e-3?d/l:vec2(1,0); float R=aS.x*1.35; vH=l*.5; vR=aS.x; vK=aS.y; p=vec2(c.x*(vH+R),c.y*R); vec2 q=(aL.xy+aL.zw)*.5+d*p.x+vec2(-d.y,d.x)*p.y; gl_Position=vec4(q/uSize*2.-1.,0.,1.); }`;
const LINE_F = `#version 300 es
precision highp float; in vec2 p; flat in float vH,vR,vK; out vec4 o; void main(){ float d=length(vec2(max(abs(p.x)-vH,0.),p.y))/vR; o=vec4(vK*smoothstep(1.3,.72,d)); }`;
const FADE = HEAD + `uniform float uK; void main(){ o=vec4(uK); }`;
const GLASS = HEAD + LIGHT + `uniform sampler2D tView,tSoft,tDrops,tWipe; uniform vec2 uSize,uPx,uCrop,uMid; uniform float uK,uMist,uQuiet,uTime,uLod,uSharp,uMilk,uBright;
const float T=.309;
vec2 at(vec2 v){ return (v-.5)*uCrop+uMid; }
vec2 fold(vec2 v){ return 1.-abs(1.-mod(v,2.)); }
float hill(vec2 v){ vec2 f=textureLod(tDrops,v,0.).rg; float x=(f.x-T)/(1.-T); if(x<=0.) return 0.; return f.y/f.x*64.*.98*(sqrt(x+.045)-.2121); }
// tiny beads on a grid: one to a cell, away from the walls of it, so a single look is enough. returns slope and height
vec3 beads(vec2 p,float cell,float seed,float fill,float mn,float mx){ float an=seed*.37+.4; mat2 M=mat2(cos(an),sin(an),-sin(an),cos(an)); vec2 g=M*p/cell, i=floor(g), f=g-i; vec2 r=h2(i+seed); float s=h1(i*1.7+seed+9.); if(s>fill) return vec3(0.); float w=textureLod(tWipe,((i+.5)*M)*cell/uSize,0.).r; float R=mix(mn,mx,pow(h1(i+seed*2.3),2.2))*(1.-smoothstep(.08,.75,w)); if(R<.045) return vec3(0.); vec2 c=mix(vec2(R*1.25),vec2(1.-R*1.25),r), d=f-c; float a=atan(d.y,d.x); float q=length(d)/(R*(1.+.12*sin(a*2.+r.x*40.)+.06*sin(a*3.+r.y*40.))); if(q>=1.) return vec3(0.); float h=sqrt(1.-q*q*.86)-.374; return vec3((d/max(length(d),1e-4)*q*1.16/sqrt(1.-q*q*.86))*M,h*R*cell); }
void main(){
  vec2 p=u*uSize; vec4 w4=textureLod(tWipe,u,0.); float clear=w4.r; 
  // a hill of water, or a bead, or bare glass
  vec2 e=uPx*.75; float h=hill(u); vec2 g=vec2(hill(u+vec2(e.x,0.))-hill(u-vec2(e.x,0.)),hill(u+vec2(0.,e.y))-hill(u-vec2(0.,e.y)))/(2.*e*uSize);
  float big=smoothstep(0.,.9,h), wet=big; 
  if(big<1.){ vec3 b=beads(p,9.*uK,3.,.42,.09,.30); vec3 c=beads(p+7.3,23.*uK,11.,.30,.10,.34); if(c.z>b.z) b=c; float m=smoothstep(0.,.55,b.z); g=mix(-b.xy,g,big); h=mix(b.z,h,big); wet=max(m*(1.-big),big); }
  vec3 n=normalize(vec3(-g,1.));
  // what is behind: the street out of focus, and in front of it the mist, which only passes light on, not shapes
  vec2 v=at(u); clear*=1.-.72*uQuiet; float open=smoothstep(.40,.80,clear), thick=uMist*(1.-smoothstep(.08,.66,clear));
  // wiped glass still carries a film: the picture is sharp, but it swims a little along the way the finger went
  vec2 film=(vec2(n2(p/uK*vec2(.035,.11)),n2(p/uK*vec2(.11,.035)+9.))-.5)*.0005; vec3 sharp=light(textureLod(tView,v+film,uSharp).rgb), soft=textureLod(tSoft,v,0.).rgb;
  vec3 fog=vec3(0.); if(thick>.001) for(int i=0;i<8;i++){ float a=float(i)*.785+.4; fog+=textureLod(tSoft,v+vec2(cos(a),sin(a))*(i%2==0?.030:.070)*vec2(1.,uSize.x/uSize.y),3.6).rgb; } fog/=8.;
  // condensation: millions of beads too small to see, each sending the light of the street in all directions, so it goes pale and even
  float grain=n2(p/uK*1.1)*.5+n2(p/uK*2.6)*.5, cloud=n2(p/uK*.011)*.6+n2(p/uK*.031+4.)*.4; vec3 milk=fog*.92+vec3(.062,.060,.070)*uMilk; milk=mix(milk,vec3(dot(milk,vec3(.3,.6,.1))),.14)*(.90+.20*grain)*(.90+.22*cloud);
  vec3 c=mix(mix(soft,sharp,open),milk,clamp(thick*(.86+.22*cloud),0.,1.));
  c*=1.+.16*(smoothstep(.10,.45,clear)-smoothstep(.45,.85,clear))*(1.-uQuiet);                                                // a wet lip where the finger stopped pushing
  // round a drop the pane is a shade darker: the drop keeps that light for itself
  float hug=smoothstep(.02,T,textureLod(tDrops,u+vec2(0.,uPx.y*1.5),0.).r)*(1.-big); c*=1.-.30*hug;
  if(wet>.002){ // a drop is a strong short lens: the whole view, small and upside down
    vec2 bend=n.xy/(n.z+.35); vec2 q=fold(mix(v,uMid,.5)-bend*vec2(.46*uCrop.x*min(1.,uSize.y/uSize.x*1.4),.62*uCrop.y)); vec2 fr=textureLod(tDrops,u,0.).rg; float R=big>.5?fr.y/max(fr.x,.001)*64.:5.*uK; vec3 s=light(textureLod(tView,q,max(0.,uLod-log2(max(R,1.)))).rgb); s=min(s,vec3(9.)/uBright);
    float tilt=1.-n.z; float pass=1.-smoothstep(.20,.66,tilt)*.80; s*=pass*1.45;                                              // steep edges send the light elsewhere
    s+=vec3(.10,.095,.12)*pow(max(0.,dot(n,normalize(vec3(-.45,.62,.42)))),7.)*1.1;                                            // the lamp in this room, faint, upper left
    c=mix(c,s,wet); }
  // quiet: less light and less contrast, for words on top
  c*=mix(1.02,.52,uQuiet)*uBright; c=mix(c,c/(1.+c*7.),uQuiet);
  vec2 q=u-.5; c*=1.-.40*smoothstep(.30,.86,length(q)); c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); c=pow(c,vec3(1./2.2)); c+=(h1(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.016; o=vec4(c,1.); }`;

const CSS = `
.rw{position:relative;overflow:hidden;background:#2c2330 center/cover no-repeat;isolation:isolate}
.rw>canvas{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:-1}
.rw-hold{position:absolute;right:18px;bottom:18px;z-index:2;min-width:44px;min-height:44px;padding:0 18px;border:0;border-radius:22px;background:#f4eee8;color:#2a2029;font:600 15px/1 inherit;font-family:inherit;cursor:pointer;opacity:0}
.rw-hold:focus-visible{opacity:1;outline:3px solid #2a2029;outline-offset:-6px}`;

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
 * options: { image, focus=[.5, .5] (what to keep in view when the picture is cut, shares from the upper left), rain=.55 (0 to 1), mist=.9 (0 to 1), quiet=0 (0 to 1), speed=1, wipe=true, holdLabel='Pause the rain', playLabel='Start the rain' }
 * holdLabel names a real button that appears on keyboard focus; pass '' to leave it out and use pause() from your own.
 * events: rain-window:pause { paused }
 */
export function mount(element, options = {}) {
  const o = { image: '', rain: .55, mist: .9, quiet: 0, speed: 1, wipe: true, holdLabel: 'Pause the rain', playLabel: 'Start the rain', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), view = () => o.image || url('view.webp');
  element.classList.add('rw'); const css = document.createElement('style'); css.textContent = CSS; element.prepend(css);
  let dead = false, stage = null, paused = calm.matches, wake = () => {}, swipe = () => {}, load = () => {};
  const btn = o.holdLabel ? document.createElement('button') : null; if (btn) { btn.type = 'button'; btn.className = 'rw-hold'; element.append(btn); on(btn, 'click', () => hold(!paused)); } const say = () => { if (btn) btn.textContent = paused ? o.playLabel : o.holdLabel; }; say();
  function hold(p) { if (p === paused || dead) return; paused = p; say(); wake(); element.dispatchEvent(new CustomEvent('rain-window:pause', { detail: { paused }, bubbles: true })); }
  const api = { pause: () => hold(true), play: () => hold(false), get paused() { return paused; }, get quiet() { return o.quiet; }, set quiet(v) { o.quiet = clamp(+v, 0, 1); wake(); }, get rain() { return o.rain; }, set rain(v) { o.rain = clamp(+v, 0, 1); }, get mist() { return o.mist; }, set mist(v) { o.mist = clamp(+v, 0, 1); wake(); }, setImage(s) { o.image = s; load(); }, wipe: (...p) => swipe(...p), destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); btn?.remove(); element.classList.remove('rw'); element.style.backgroundImage = ''; delete element.dataset.ready; } };
  const plain = () => { element.style.backgroundImage = `linear-gradient(#1a141d66,#1a141d66),url("${o.image || url('still.webp')}")`; btn?.remove(); }; 
  try { stage = build(); } catch (e) { console.warn('rain-window: no WebGL, showing a picture', e); plain(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .6s'; const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2'); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float targets'); element.prepend(canvas);
    let P = {}, up = false, img = null, tView, tSoft, tDrops, tWipe, fb = {}, blank, lineVao, dropVao, dropBuf, lineBuf, aspect = 4 / 3, bright = 1;
    const program = (v, f) => { const p = gl.createProgram(), loc = {}; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); return { use() { gl.useProgram(p); return this; }, U(n, ...v) { const k = loc[n] ??= gl.getUniformLocation(p, n); if (k) gl[`uniform${v.length}f`](k, ...v); return this; }, I(n, v) { const k = loc[n] ??= gl.getUniformLocation(p, n); if (k) gl.uniform1i(k, v); return this; } }; };
    const tex = (w, h, inner, fmt, type, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, inner, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return Object.assign(t, { w, h }); };
    const frameOf = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; }, bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }, into = (f, t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, t.w ?? canvas.width, t.h ?? canvas.height); };
    function setup() {
      P = { blur: program(VERT, BLUR), drop: program(DROP_V, DROP_F), line: program(LINE_V, LINE_F), fade: program(VERT, FADE), glass: program(VERT, GLASS) }; blank = gl.createVertexArray(); tView = tSoft = tDrops = tWipe = null;
      const vao = (n, bytes) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW); for (const [l, s, off] of [[0, 4, 0], [1, 2, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 24, off); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); return [v, b]; }; [dropVao, dropBuf] = vao(0, MANY * 24); [lineVao, lineBuf] = vao(0, 512 * 24);
    }
    /** The picture, and once and for all the same picture out of focus. */
    function develop() {
      if (tView) gl.deleteTexture(tView); if (tSoft) gl.deleteTexture(tSoft); const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(2, img.naturalWidth * k | 0), h = Math.max(2, img.naturalHeight * k | 0), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); aspect = w / h;
      const m = document.createElement('canvas'); m.width = m.height = 32; const mg = m.getContext('2d'); mg.drawImage(c, 0, 0, 32, 32); try { const d = mg.getImageData(0, 0, 32, 32).data; let s = 0; for (let i = 0; i < d.length; i += 4) { const l = Math.max(1e-4, ((d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1) / 255) ** 2.2 / 1.06); s += l / (1.012 - l) / 1024; } bright = clamp((.15 / s) ** .8, .06, 1.5); } catch { bright = 1; } // exposed like a camera would, so a white garden does not burn out
      tView = tex(w, h, gl.RGBA8, 0, 0, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
      const s = 640 / Math.max(w, h); tSoft = tex(Math.max(2, w * s | 0), Math.max(2, h * s | 0), gl.RGBA16F, 0, 0, true); const f = frameOf(tSoft); into(f, tSoft); gl.disable(gl.BLEND); bind(0, tView); P.blur.use().I('tView', 0).U('uR', .030 / Math.max(1, aspect), .030 * Math.min(1, aspect)); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3); bind(0, tSoft); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(f);
    }

    /* ---- the pane. Everything in CSS pixels, y up ---- */
    const pace = pacer(30, false); let vw = 1, vh = 1, K = 1, drops = [], lines = [], t = 0, owed = 0, rush = .6, fade = 0, hand = null, seed = 5;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    function resize() {
      const ow = vw, oh = vh; vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); K = clamp(Math.sqrt(vw * vh) / 950, .62, 1.5); const dpr = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * dpr | 0); canvas.height = Math.max(1, vh * dpr | 0);
      const w = Math.ceil(canvas.width * .7), h = Math.ceil(canvas.height * .7); if (!tDrops || tDrops.w !== w || tDrops.h !== h) { if (tDrops) { gl.deleteTexture(tDrops); gl.deleteFramebuffer(fb.drops); } bind(2, null); tDrops = tex(w, h, gl.RGBA16F); fb.drops = frameOf(tDrops); }
      if (!tWipe || vw !== ow || vh !== oh) { const W = Math.ceil(vw * .6), H = Math.ceil(vh * .6), old = tWipe, of = fb.wipe; bind(3, null); tWipe = tex(W, H, gl.RGBA8); fb.wipe = frameOf(tWipe); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (old) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, of); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb.wipe); gl.blitFramebuffer(0, 0, old.w, old.h, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.deleteTexture(old); gl.deleteFramebuffer(of); } for (const d of drops) { d.x *= vw / ow; d.y *= vh / oh; } }
    }
    const add = (x, y, r, v = 0) => { if (drops.length >= MANY) return null; const d = { x, y, r, v, vx: 0, st: 0, s: rnd(), wob: .7 + rnd() * .6, grip: (11 + rnd() * 11) * K, next: 0, stuck: 0, trail: 0, run: v > 0 }; drops.push(d); return d; };
    const clearLine = (x0, y0, x1, y1, r, k = 1) => { if (lines.length < 512) lines.push([x0, y0, x1, y1, r, k]); };
    /** Rain that has been falling for a while before anyone looked. */
    function season() { drops = []; const n = Math.round((80 + 120 * o.rain) * (vw * vh) / (950 * 950 * K * K) * (1 - .55 * o.quiet)); for (let i = 0; i < n; i++) { const q = rnd(); add(rnd() * vw, rnd() * vh, (q < .58 ? 1.8 + 3.4 * rnd() : q < .86 ? 5 + 5.5 * rnd() : 10.5 + 8.5 * rnd() ** 1.6) * K); } for (let i = 0; i < 4 + 4 * o.rain; i++) { let x = rnd() * vw, y = vh * (1.02), end = vh * rnd() * .9, r = (8 + rnd() * 5) * K, lx = x; const ph = rnd() * 9; while (y > end) { const ny = y - 9 * K; x += (rnd() - .5) * 3.2 * K + Math.sin(y * .012 / K + ph) * .8 * K; clearLine(lx, y, x, ny, r * (.42 + .22 * Math.sin(y * .021 / K + ph) ** 2) * Math.min(1, .35 + (vh * 1.02 - y) / (90 * K)), .50 + .5 * (1 - (y - end) / vh)); if (rnd() < .30) add(x + (rnd() - .5) * r * .6, y, r * (.14 + rnd() ** 2 * .34)); lx = x; y = ny; } const d = add(x, y, r * 1.15); if (d) { d.st = .35; d.grip *= 1.4; } } merge(true); }
    function merge(all) { // swallow what is near; sorted by height so only neighbours are asked
      drops.sort((a, b) => a.y - b.y); for (let i = 0; i < drops.length; i++) { const a = drops[i]; if (!a.r) continue; for (let j = i + 1; j < drops.length; j++) { const b = drops[j]; if (!b.r) continue; const dy = b.y - a.y; if (dy > 54 * K) break; const need = (a.r + b.r) * (a.run || b.run ? 1.02 : .86); if (Math.abs(b.x - a.x) > need || Math.hypot(b.x - a.x, dy) > need) continue; const [big, sm] = a.r >= b.r ? [a, b] : [b, a], m = big.r ** 3, q = sm.r ** 3, k = q / (m + q); big.x += (sm.x - big.x) * k; big.y += (sm.y - big.y) * k * (big.run ? .3 : 1); big.r = Math.min(27 * K, Math.cbrt(m + q)); big.st = Math.max(big.st, Math.abs(dy) / (a.r + b.r) * .6 * Math.cbrt(k * 2)); if (sm.run && !big.run) { big.run = true; big.v = sm.v * .5; big.stuck = 0; } sm.r = 0; } } drops = drops.filter(d => d.r > .5 * K);
    }
    function step(dt) {
      const go = !paused; t += dt; const d = dt * o.speed; owed += go ? d * (2 + 15 * o.rain) * (vw * vh) / (950 * 950 * K * K) * (1 - .6 * o.quiet) : 0;
      while (owed > 1) { owed--; const r = (rnd() < .07 ? 9 + 7 * rnd() : 1.8 + 7.5 * rnd() ** 3) * K, x = rnd() * vw, y = rnd() * vh, a = add(x, y, r); if (a) { a.st = -.12; if (r > 3.5 * K && rnd() < .7) for (let i = 0; i < 2 + rnd() * 3; i++) { const g = rnd() * 6.28, l = r * (1.6 + rnd() * 1.6); add(x + Math.cos(g) * l, y + Math.sin(g) * l, r * (.18 + rnd() * .22)); } } }
      if (drops.length > MANY * .8) { let n = drops.length - MANY * .8; for (const x of drops) if (n > 0 && !x.run && x.r < 2.4 * K) { x.r = 0; n--; } }
      // two or three run at any time: when fewer do, the rain feeds one high up until it is too heavy
      rush -= d; if (go && rush < 0 && drops.reduce((n, x) => n + (x.run && x.v > 25 * K || x.feed ? 1 : 0), 0) < 1.6 + 2.4 * o.rain * (1 - .6 * o.quiet)) { rush = .25 + rnd() * .7; const up = drops.filter(x => !x.run && !x.feed && x.r > 5.5 * K && x.y > vh * .45); const x = up[up.length * rnd() | 0]; if (x) { x.feed = true; x.grip = (11.5 + rnd() * 8) * K; } }
      for (const a of drops) { if (!a.r) continue; if (a.feed && !a.run) a.r += 13 * K * d; if (a.run) a.feed = false;
        if (!a.run) { a.st += (Math.min(.22, a.r / (60 * K)) - a.st) * Math.min(1, dt * 5); if (go) { if (a.r > 4 * K) a.r += dt * .012 * a.r * o.speed; else a.r -= dt * .09 * K * o.speed; } // the small ones dry up, the large ones draw them in
        if (a.r > a.grip) { a.run = true; a.v = 0; a.stuck = 0; } continue; }
        if (!go && !a.wiped) continue;
        // running: heavier is faster; the glass is not equally clean everywhere, so it goes in fits and starts
        a.stuck -= d; const want = a.stuck > 0 ? 4 * K : Math.min(430, (a.r / (11 * K)) ** 2 * 170) * K * (.6 + .7 * a.s); a.v += (want - a.v) * Math.min(1, d * (a.stuck > 0 ? 7 : 3.2)); if (a.stuck <= 0 && rnd() < d * (a.r < 12 * K ? 1.1 : .4)) a.stuck = .15 + rnd() * .9; a.vx += ((rnd() - .5) * 60 * K - a.vx * 3) * d * 3; const x0 = a.x, y0 = a.y, vel = a.v * d; a.y -= vel; a.x += a.vx * d * Math.min(1, a.v / (60 * K)); a.st += (clamp(a.v / (150 * K), .12, 1.0) - a.st) * Math.min(1, d * 6);
        if (vel > .01) { clearLine(x0, y0 + a.r * .2, a.x, a.y, a.r * (.52 + .16 * Math.sin(a.y * .03 / K + a.s * 9)), .95); a.trail += vel; if (a.trail > a.next) { a.trail = 0; a.next = a.r * (1.4 + rnd() * 5); const r = a.r * (.14 + rnd() * .30); add(a.x + (rnd() - .5) * a.r * .7, a.y + a.r * (1.5 + a.st), r); a.r = Math.cbrt(Math.max(1, a.r ** 3 - r ** 3 * 1.6)); } a.r -= vel * .0007 * a.r / K; }
        if (a.r < 6 * K) { a.run = false; a.grip = (10 + rnd() * 8) * K; } if (a.y < -a.r * 4) a.r = 0; }
      merge();
      fade += dt * (paused && !hand ? .4 : 1) / 26 * 255; // the mist comes back in about 25 seconds
    }
    /** A finger from one point to another: mist gone, water swept along and left at the lower edge. */
    function stroke(x0, y0, x1, y1, r) {
      clearLine(x0, y0, x1, y1, r, 1); const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, h = hand ?? { load: 0 }; for (const d of drops) { const k = clamp(((d.x - x0) * dx + (d.y - y0) * dy) / L, 0, 1), px = x0 + dx * k, py = y0 + dy * k; if (Math.hypot(d.x - px, d.y - py) < r + d.r * .4) { h.load += d.r ** 3; d.r = 0; } } drops = drops.filter(d => d.r); const len = Math.sqrt(L); h.load = Math.min(h.load + len * r * 1.1 * o.mist, (15 * K) ** 3 * 2); h.gone = (h.gone || 0) + len;
      if (h.gone > r * .34) { h.gone = 0; const nx = -dy / Math.sqrt(L), ny = dx / Math.sqrt(L), s = ny < 0 ? 1 : ny > 0 ? -1 : (rnd() < .5 ? 1 : -1), q = Math.min(h.load, ((2 + rnd() ** 2 * 8.5) * K) ** 3), z = Math.cbrt(q); if (z > 1.1 * K) { h.load -= q; const e = add(x1 + nx * s * (r + z * 1.15), y1 + ny * s * (r + z * 1.15), z); if (e) { e.wiped = true; e.grip = (9 + rnd() * 4) * K; e.feed = rnd() < .10; } } if (rnd() < .3) add(x1 + (rnd() - .5) * r * 1.5, y1 + (rnd() - .5) * r, (.7 + rnd()) * K); }
    }
    function render() {
      if (gl.isContextLost() || !tSoft) return; const buf = (b, list) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list.flat())); };
      gl.enable(gl.BLEND); gl.bindVertexArray(blank); into(fb.wipe, tWipe); if (fade >= 1) { const n = Math.floor(fade); fade -= n; gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); P.fade.use().U('uK', n / 255); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (lines.length) { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); buf(lineBuf, lines); P.line.use().U('uSize', vw, vh); gl.bindVertexArray(lineVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lines.length); lines = []; }
      gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); into(fb.drops, tDrops); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (drops.length) { buf(dropBuf, drops.map(d => [d.x, d.y, d.r, Math.max(0, d.st), d.s, d.wob])); P.drop.use().U('uSize', vw, vh); gl.bindVertexArray(dropVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, drops.length); } gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); [tView, tSoft, tDrops, tWipe].forEach((x, i) => bind(i, x)); const a = vw / vh / aspect, mid = o.focus ?? (o.image ? [.5, .5] : [.64, .5]); P.glass.use().I('tView', 0).I('tSoft', 1).I('tDrops', 2).I('tWipe', 3).U('uSize', vw, vh).U('uPx', 1 / tDrops.w, 1 / tDrops.h).U('uCrop', Math.min(1, a), Math.min(1, 1 / a)).U('uMid', ...[Math.min(1, a), Math.min(1, 1 / a)].map((s, i) => clamp(i ? 1 - mid[1] : mid[0], s / 2, 1 - s / 2))).U('uK', K).U('uMist', clamp(o.mist + o.quiet * .15, 0, 1)).U('uQuiet', o.quiet).U('uTime', paused ? 0 : t).U('uLod', Math.log2(tView.w * .62 * Math.min(1, a) / (canvas.width / vw))).U('uSharp', Math.max(0, Math.log2(tView.w * Math.min(1, a) / canvas.width) - .3)).U('uMilk', (.15 / bright) / .15 * .9 + .1).U('uBright', bright); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /* ---- hands. Words and links on top keep working: the element only listens ---- */
    const spot = e => { const r = element.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * vw, vh - (e.clientY - r.top) / r.height * vh]; }, finger = () => 36 * K; let left = 0;
    on(element, 'pointermove', e => { if (!o.wipe || !up) return; const [x, y] = spot(e), n = performance.now(); if (hand && n - hand.t < 250 && Math.hypot(x - hand.x, y - hand.y) < vw * .5) { const l = Math.hypot(x - hand.x, y - hand.y); if (l < 1.5) return; stroke(hand.x, hand.y, x, y, finger()); hand.x = x; hand.y = y; hand.t = n; } else hand = { x, y, t: n, load: 0, gone: 0 }; left = 2.5; wake(); }); on(element, 'pointerleave', () => { hand = null; });
    swipe = (x0 = .2, y0 = .5, x1 = .8, y1 = .5) => { hand = { x: 0, y: 0, t: 0, load: 0, gone: 0 }; const n = 40; let px, py; for (let i = 0; i <= n; i++) { const k = i / n, x = (x0 + (x1 - x0) * k) * vw, y = (1 - y0 - (y1 - y0) * k + Math.sin(k * 5) * .012) * vh; if (i) stroke(px, py, x, y, finger()); px = x; py = y; } hand = null; left = 2.5; wake(); };

    /* ---- clock: 60 a second while a hand is on the glass, 30 for the rain alone, none when paused ---- */
    let raf = 0, last = 0, seen = true, manual = false;
    function frame(now) { raf = requestAnimationFrame(frame); const busy = left > 0; if (!busy && !pace.due(now)) return; if (!busy && paused && pace.calm) { cancelAnimationFrame(raf); raf = 0; if (still) return; still = true; } else still = false; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; left -= raw; if (pace.tick(raw, busy)) resize(); step(Math.min(raw, 1 / 20)); render(); }
    let still = false; wake = () => { const go = up && seen && !document.hidden && !dead && !manual; still = false; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } };
    function ready() { up = true; resize(); develop(); if (!drops.length) season(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    load = () => { const m = new Image(); if (/^https?:/.test(view())) m.crossOrigin = 'anonymous'; m.onload = () => { if (dead) return; img = m; if (up) { develop(); render(); wake(); } else if (!gl.isContextLost()) ready(); }; m.onerror = () => { if (dead) return; if (o.image) { console.warn('rain-window: could not load', o.image); o.image = ''; load(); } }; m.src = view(); };
    setup(); load();
    const ro = new ResizeObserver(() => { if (up) { resize(); render(); wake(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake); on(calm, 'change', () => hold(calm.matches));
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; plain(); wake(); }); on(canvas, 'webglcontextrestored', () => { element.style.backgroundImage = ''; if (btn) element.append(btn); gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); setup(); ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) { step(1 / 60); if (lines.length > 300) render(); } render(); }; api.resume = () => { manual = false; wake(); }; api.drops = () => drops;
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
