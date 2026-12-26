/**
 * Sand garden: raked pale sand and three stones in low sun, seen from above. Made to lie behind real content, or to play with.
 *
 *   const garden = mount(element, { rake: 'move', quiet: 0 });
 *   garden.rake([[.2, .3], [.5, .6], [.8, .4]]);          // points as shares of the width and height, from the upper left
 *   garden.reset(); garden.pause(); garden.play(); garden.quiet = 1; garden.destroy();
 *   element.addEventListener('sand-garden:rake', e => e.detail.length);    // a stroke has ended, length in rake widths
 *
 * Children of the element stay on top of the sand. How it works, the parts that matter:
 *  1. The sand is a height map on the graphics card. A stroke presses the profile of a rake into it, seven teeth wide, piles
 *     sand up along both edges and pushes a little heap ahead. Where a side is steeper than sand can stand, it slides.
 *  2. The light is one low sun. Each pixel walks towards it through the height map, so every ridge throws its own shadow.
 *     The long shadows of the stones come from a height map of the stones, walked once and kept.
 *  3. The stones were rendered in Blender under that same sun, so light, shadow and rock agree.
 *  4. Fresh sand is rough and loose; it settles in some seconds. Left alone, the garden slowly goes back to how it was raked.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), SEG = 12, GAP = .029, TEETH = 7, SIZE = .78;
/** On the sheet of stones: centre x, half width of its share, and how many rings are raked round it. */
const STONES = [[-.80, .46, 5], [.18, .36, 4], [.90, .27, 3]];

const VERT = `#version 300 es
out vec2 u; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); u=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const HEAD = /* glsl */`#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform vec2 uView; uniform vec4 uStone[3]; uniform sampler2D tForm; // view: size of the picture in units; stone: place, sheet centre, share
#define GAP ${GAP}
#define SIZE ${SIZE}
#define FAR ${.25 * SIZE}
const vec3 SUN=normalize(vec3(-.80,.42,.40));
float h1(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
/** The sheet of stones at a place in the garden: height, distance, cover. */
vec2 sheet(vec2 p,int i){ vec2 q=(p-uStone[i].xy)/SIZE; if(abs(q.x)>uStone[i].w||abs(q.y)>.498) return vec2(-1.); return vec2(q.x+uStone[i].z,q.y)*vec2(.384615,1.)+.5; }
vec3 form(vec2 p){ vec3 r=vec3(0.,1.,0.); for(int i=0;i<3;i++){ vec2 s=sheet(p,i); if(s.x<0.) continue; vec3 f=textureLod(tForm,s,0.).rgb; r=vec3(max(r.x,f.r*.34*SIZE),min(r.y,f.g>.99?1.:f.g*FAR),max(r.z,f.b)); } return r; }
/** One furrow and its ridge: round below, sharp above, as teeth leave it. */
float comb(float x){ float c=cos(3.14159*x); return .72-sqrt(c*c+.02); }
`;
const REST = HEAD + /* glsl */`uniform float uRing[3];
void main(){ vec2 p=(u-.5)*uView; float d=1.,w=0.; for(int i=0;i<3;i++){ vec2 s=sheet(p,i); if(s.x<0.) continue; float g=textureLod(tForm,s,0.).g; if(g<.99&&g*FAR<d){ d=g*FAR; w=uRing[i]*GAP; } }
  float wob=(n2(p*2.3)-.5)*.013+(n2(p*7.)-.5)*.0034+(n2(p*31.)-.5)*.0011, a=.0088*(.78+.40*n2(p*vec2(4.,17.)+3.)), line=comb((p.y+wob)/GAP+.5), ring=comb((d+wob*.7)/GAP), e=d-w; 
  float h=e<0.?ring*a:line*a*smoothstep(-.002,.010,e)+.0035*exp(-e*e/.00002); h+=.010*exp(-d/.012); o=vec4(h,.0,0.,1.); }`;   // rings round the stones, straight furrows between, and a soft bank at every foot
const RAKE = HEAD + /* glsl */`uniform sampler2D tSand; uniform vec4 uSeg[${SEG}]; uniform vec2 uDir[${SEG}]; uniform int uCount; uniform float uWide,uDeep; uniform vec2 uTip; 
void main(){ vec4 s=texture(tSand,u); vec2 p=(u-.5)*uView; float free=smoothstep(.006,.022,form(p).y); if(free<=0.){ o=s; return; } float h=s.r,f=s.g;
  for(int i=0;i<uCount;i++){ vec2 a=uSeg[i].xy,b=uSeg[i].zw,d=uDir[i]; float L=dot(b-a,d); vec2 q=p-a; float x=dot(q,d),n=dot(q,vec2(-d.y,d.x)),m=abs(n); if(m>uWide+.03||x<-GAP*.45||x>L+GAP*1.1) continue; float in_=smoothstep(uWide+.003,uWide-.003,m)*smoothstep(-GAP*.45,-GAP*.1,x)*smoothstep(L+.004,L-.002,x);
    float crumb=(n2(p*330.)-.5)*.0016+(n2(p*120.)-.5)*.0014; float t=comb(n/GAP+.5)*.0104*uDeep+crumb; h=mix(h,h*.10+t,in_*free); f=max(f,in_*free);
    float bank=exp(-pow((m-uWide-.0045)/.0052,2.))*smoothstep(-GAP*.4,0.,x)*smoothstep(L+.004,L,x); h=mix(h,max(h,.0112*uDeep+crumb*1.6),bank*.75*free); f=max(f,bank*free); }
  // the little heap that travels in front
  if(uCount>0){ vec2 d=uDir[uCount-1],q=p-uTip; float x=dot(q,d),n=dot(q,vec2(-d.y,d.x)); float heap=exp(-pow((x-.007)/.006,2.))*smoothstep(uWide+.004,uWide-.006,abs(n)); h+=heap*.0024*free*uDeep; f=max(f,heap*.7); }
  o=vec4(h,f,0.,1.); }`;
const SETTLE = HEAD + /* glsl */`uniform sampler2D tSand,tRest; uniform vec2 uPx; uniform float uBack;
void main(){ vec4 s=texture(tSand,u); float h=s.r,dx=uPx.x*uView.x,lim=dx*.70,add=0.; for(int i=0;i<8;i++){ vec2 e=vec2(i%3-1,i/3-1); if(i==4) e=vec2(1.,1.); float k=length(e); float d=textureLod(tSand,u+e*uPx,0.).r-h; add+=sign(d)*max(0.,abs(d)-lim*k)/k; } h+=add*.105;
  vec2 g=vec2(textureLod(tSand,u+vec2(uPx.x,0.),0.).r+textureLod(tSand,u-vec2(uPx.x,0.),0.).r,textureLod(tSand,u+vec2(0.,uPx.y),0.).r+textureLod(tSand,u-vec2(0.,uPx.y),0.).r); h=mix(h,(g.x+g.y)*.25,.035*s.g); // loose grains find their place
  float r=textureLod(tRest,u,0.).r; h+=(r-h)*uBack; o=vec4(h,max(0.,s.g*.985-.0006),0.,1.); }`;
/** Once for each size: shadow of the stones, how open the sky is, and cover. */
const CAST = HEAD + /* glsl */`void main(){ vec2 p=(u-.5)*uView; vec2 l=normalize(SUN.xy); float climb=SUN.z/length(SUN.xy),lit=1.,sky=0.; for(int i=1;i<72;i++){ float t=.010*float(i); float over=form(p+l*t).x-t*climb; lit=min(lit,1.-smoothstep(-.006-.045*t,.004+.02*t,over)); }
  for(int i=0;i<24;i++){ float a=float(i)*2.39996,r=.012+.17*sqrt((float(i)+.5)/24.); float h=form(p+vec2(cos(a),sin(a))*r).x; sky+=h/sqrt(h*h+r*r); } vec3 f=form(p); o=vec4(lit,1.-sky/24.*1.25,f.z,1.); }`;
const LOOK = HEAD + /* glsl */`uniform sampler2D tSand,tCast,tStones,tLeaves; uniform vec2 uPx; uniform float uQuiet,uTime,uGrain,uSharp; uniform vec3 uSand;
float H(vec2 v){ return textureLod(tSand,v,0.).r; }
float leaf(vec2 p,float lod){ vec2 q=(p-uView*.5)*vec2(-1.,-1.); float t=uTime; vec2 w=vec2(sin(t*.55)+.5*sin(t*1.27+1.),.6*sin(t*.71+2.))*.013; vec2 a=q*.86+w*(1.+q.y); vec2 b=q*.62+vec2(.33,-.05)+w.yx*1.4*(1.+q.x); float x=0.; if(a.x>0.&&a.y>0.&&a.x<1.&&a.y<1.) x=textureLod(tLeaves,a,lod).r; float y=0.; if(b.x>0.&&b.y>0.&&b.x<1.&&b.y<1.) y=textureLod(tLeaves,b,lod+1.6).r*.7; return (1.-x*.85)*(1.-y*.8); }
void main(){ vec2 p=(u-.5)*uView, e=uPx*.8, w=1./uView; vec4 s=texture(tSand,u); float h=s.r; vec4 k=texture(tCast,u);
  vec2 g=vec2(H(u+vec2(e.x,0.))-H(u-vec2(e.x,0.)),H(u+vec2(0.,e.y))-H(u-vec2(0.,e.y)))/(2.*e*uView);
  // grains: a few pixels each, some dark, some glassy; loose where freshly raked
  vec2 c=p*uGrain; float g1=h1(floor(c)),g2=h1(floor(c*.53+9.)),g3=n2(c*.22); vec2 tilt=vec2(h1(floor(c)+3.7),h1(floor(c)+8.1))-.5, tilt2=vec2(h1(floor(c*.53)+5.),h1(floor(c*.53)+17.))-.5; float loose=.17+.22*s.g; 
  vec3 n=normalize(vec3(-g*1.12+tilt*loose+tilt2*loose*.9,1.));
  float lit=1.; vec2 l=normalize(SUN.xy); float climb=SUN.z/length(SUN.xy); for(int i=1;i<=13;i++){ float t=.00055*float(i)*(1.+.22*float(i)); float over=H(u+l*t*w)-(h+t*climb); lit=min(lit,1.-smoothstep(-.0004,.0011+.03*t,over)); }
  float hollow=clamp(1.-max(0.,(H(u+vec2(.010,0.)*w)+H(u-vec2(.010,0.)*w)+H(u+vec2(0.,.010)*w)+H(u-vec2(0.,.010)*w))*.25-h)*62.,.35,1.);
  float shade=leaf(p,1.6); shade=mix(shade,1.,uQuiet*.75); lit*=k.r*shade; lit=mix(lit,.55+.45*lit,uQuiet*.80);
  float d=max(0.,dot(n,SUN)); d=mix(d,pow(d,.75),.6); vec3 a=uSand*(.80+.30*g1*g2+.16*g3); a=mix(a,a*vec3(.50,.44,.40),step(.965,g1)*.8); a=mix(a,vec3(.92,.88,.82),step(.972,g2)*.45);
  float relief=mix(1.,.45,uQuiet); d=mix(SUN.z*1.02,d,relief);
  vec3 col=a*(vec3(1.,.70,.42)*2.75*d*lit+vec3(.235,.30,.43)*k.g*mix(hollow,1.,uQuiet*.6)*(.62+.10*n.y)); col+=a*vec3(1.,.72,.45)*.16*(1.-lit)*hollow*k.g;
  float spark=step(.9972,h1(floor(c)+31.))*pow(max(0.,dot(reflect(-SUN,normalize(vec3(-g+tilt*1.7,1.))),vec3(0.,0.,1.))),18.); col+=spark*lit*3.*(1.-uQuiet);
  // stones: photographed in the same sun
  for(int i=0;i<3;i++){ vec2 q=sheet(p,i); if(q.x<0.) continue; vec4 t=textureLod(tStones,q,uSharp); if(t.a>.003){ vec3 v=pow(min(t.rgb/t.a,1.),vec3(2.2))/1.06; v=v/(1.012-v); float r=leaf(p+vec2(.10,-.05),2.); v*=vec3(1.28,1.16,1.02)*mix(vec3(.42,.47,.56),vec3(1.),mix(r,1.,.6+.3*uQuiet)); col=mix(col,v*1.05,t.a); } }
  vec2 q=u-.5; float pool=1.16-.62*smoothstep(-.6,.85,dot(q,vec2(.75,-.6))); col*=mix(pool,1.,uQuiet*.6)*mix(1.,1.12,uQuiet); col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.); col=pow(col,vec3(1./2.2)); o=vec4(col+(h1(gl_FragCoord.xy+fract(uTime)*31.)-.5)*.012,1.); }`;

const CSS = `
.sg{position:relative;overflow:hidden;background:#c9b18e center/cover no-repeat;isolation:isolate;touch-action:pan-y}
.sg>canvas{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:-1}
.sg-hold{position:absolute;right:18px;bottom:18px;z-index:2;min-width:44px;min-height:44px;padding:0 18px;border:0;border-radius:22px;background:#2b2118;color:#fbf4e8;font-size:15px;line-height:1;font-family:inherit;cursor:pointer;opacity:0}
.sg-hold:focus-visible{opacity:1;outline:3px solid #fbf4e8;outline-offset:-6px}`;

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
 * options: { rake='move' | 'press' | 'none', quiet=0 (0 to 1), sand='#e6d3b4', stones: [[x, y], [x, y], [x, y]] as shares of the picture from the upper left (big, middle, small; null leaves one out),
 *            settle=true (go back to the raked garden after a while), holdLabel='Hold the leaves still', playLabel='Let the leaves move' ('' leaves the button out) }
 * events: sand-garden:rake { length }, sand-garden:pause { paused }
 */
export function mount(element, options = {}) {
  const o = { rake: 'move', quiet: 0, sand: '#e6d3b4', stones: null, settle: true, holdLabel: 'Hold the leaves still', playLabel: 'Let the leaves move', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  element.classList.add('sg'); const css = document.createElement('style'); css.textContent = CSS; element.prepend(css); let dead = false, stage = null, paused = calm.matches, wake = () => {}, draw = () => {}, fresh = () => {};
  const btn = o.holdLabel ? document.createElement('button') : null, say = () => { if (btn) btn.textContent = paused ? o.playLabel : o.holdLabel; }; if (btn) { btn.type = 'button'; btn.className = 'sg-hold'; element.append(btn); on(btn, 'click', () => hold(!paused)); } say();
  function hold(p) { if (p === paused || dead) return; paused = p; say(); wake(); element.dispatchEvent(new CustomEvent('sand-garden:pause', { detail: { paused }, bubbles: true })); }
  const api = { rake: p => draw(p), reset: () => fresh(), pause: () => hold(true), play: () => hold(false), get paused() { return paused; }, get quiet() { return o.quiet; }, set quiet(v) { o.quiet = clamp(+v, 0, 1); wake(); }, destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); btn?.remove(); element.classList.remove('sg'); element.style.backgroundImage = ''; delete element.dataset.ready; } };
  const plain = () => { element.style.backgroundImage = `${o.quiet > .5 ? 'linear-gradient(#ecdcc2cc,#ecdcc2cc),' : ''}url("${url('still.webp')}")`; };
  try { stage = build(); } catch (e) { console.warn('sand-garden: no WebGL, showing a picture', e); plain(); btn?.remove(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .6s'; const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2'); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float targets'); element.prepend(canvas);
    const FILES = { tForm: 'form.webp', tStones: 'stones.webp', tLeaves: 'leaves.webp' }, imgs = {}; let P = {}, T = {}, sand = null, rest = null, cast = null, up = false, vao;
    const program = f => { const p = gl.createProgram(), loc = {}; for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); const at = n => loc[n] ??= gl.getUniformLocation(p, n); return { p, at, U(n, ...v) { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); return this; }, I(n, v) { const k = at(n); if (k) gl.uniform1i(k, v); return this; } }; };
    const plate = (w, h, half) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, half ? gl.RGBA16F : gl.RGBA8, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }, drop = x => { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } };
    const picture = m => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const setup = () => { P = { rest: program(REST), rake: program(RAKE), settle: program(SETTLE), cast: program(CAST), look: program(LOOK) }; vao = gl.createVertexArray(); sand = rest = cast = null; };
    const pass = (p, into, tex, more) => { gl.useProgram(p.p); gl.bindVertexArray(vao); gl.bindFramebuffer(gl.FRAMEBUFFER, into ? into.f : null); gl.viewport(0, 0, into ? into.w : canvas.width, into ? into.h : canvas.height); Object.entries({ tForm: T.tForm, ...tex }).forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); p.I(n, i); }); p.U('uView', ...view); gl.uniform4fv(p.at('uStone'), stones); more?.(p); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    /* ---- the garden for this size ---- */
    const pace = pacer(30, false); let vw = 1, vh = 1, view = [1.6, 1.2], stones = new Float32Array(12), t = 0, seg = [], tip = null, awake = 0, since = 99, far = 0;
    function resize() {
      const ow = vw, oh = vh; vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * dpr | 0); canvas.height = Math.max(1, vh * dpr | 0); if (sand && vw === ow && vh === oh) return;
      const k = 1.18 / Math.min(vw, vh, 1100); view = [vw * k, vh * k]; const tall = vh > vw * 1.1, spots = o.stones ?? (tall ? [[.40, .66], [.68, .26], [.80, .50]] : view[0] > 1.9 ? [[.27, .60], [.76, .34], [.43, .30]] : [[.31, .62], [.74, .31], [.55, .80]]); STONES.forEach((s, i) => stones.set(spots[i] ? [(spots[i][0] - .5) * view[0], (.5 - spots[i][1]) * view[1], s[0], s[1]] : [99, 99, 0, 0], i * 4));
      const m = Math.min(1, 1100 / Math.max(vw, vh)) * .82, w = Math.max(16, Math.round(vw * m)), h = Math.max(16, Math.round(vh * m)); sand?.forEach(drop); drop(rest); drop(cast); sand = [plate(w, h, true), plate(w, h, true)]; rest = plate(w, h, true); cast = plate(Math.ceil(vw * .5), Math.ceil(vh * .5)); pass(P.cast, cast, {}); for (const x of [rest, sand[0]]) pass(P.rest, x, {}, p => gl.uniform1fv(p.at('uRing'), STONES.map(s => s[2]))); since = 99; awake = 0; seg = []; tip = null;
    }
    fresh = () => { if (!up) return; since = 1e3; awake = 6; quick = 1; wake(); }; let quick = 0;

    /* ---- raking ---- */
    let way = null; const WIDE = GAP * TEETH / 2;
    /** Lead the rake to a place. It turns after the hand like a rake on a long handle, so corners come out round. */
    function lead(x, y) {
      if (!tip) { tip = [x, y]; way = null; far = 0; return; } let d = Math.hypot(x - tip[0], y - tip[1]); const bit = GAP * .5; while (d > bit) { const ux = (x - tip[0]) / d, uy = (y - tip[1]) / d; if (!way) way = [ux, uy]; else { const c = way[0] * ux + way[1] * uy; if (c < -.35) way = [ux, uy]; else { const q = .34, a = way[0] + (ux - way[0]) * q, b = way[1] + (uy - way[1]) * q, l = Math.hypot(a, b) || 1; way = [a / l, b / l]; } } const nx = tip[0] + ux * bit, ny = tip[1] + uy * bit; seg.push([tip[0], tip[1], nx, ny, way[0], way[1]]); tip = [nx, ny]; far += bit; d = Math.hypot(x - tip[0], y - tip[1]); if (seg.length > 900) break; } awake = 12; since = 0; quick = 0;
    }
    const lift = () => { if (tip && far > GAP) element.dispatchEvent(new CustomEvent('sand-garden:rake', { detail: { length: +(far / (WIDE * 2)).toFixed(1) }, bubbles: true })); tip = null; };
    function step(dt) {
      if (!paused) t += dt; since += dt; let n = 0; while (seg.length && n++ < 8) { const s = seg.splice(0, SEG), a = new Float32Array(SEG * 4), b = new Float32Array(SEG * 2); s.forEach((x, i) => { a.set(x.slice(0, 4), i * 4); b.set(x.slice(4), i * 2); }); const e = s.at(-1); pass(P.rake, sand[1], { tSand: sand[0].t }, p => { gl.uniform4fv(p.at('uSeg'), a); gl.uniform2fv(p.at('uDir'), b); p.I('uCount', s.length).U('uWide', WIDE).U('uDeep', 1).U('uTip', e[2], e[3]); }); sand.reverse(); }
      const back = quick ? 1 - Math.exp(-dt * 1.6) : o.settle && since > 14 && since < 80 ? 1 - Math.exp(-dt / 16 * clamp((since - 14) / 10, 0, 1)) : 0; if (awake > 0 || back) { awake -= dt; pass(P.settle, sand[1], { tSand: sand[0].t, tRest: rest.t }, p => p.U('uPx', 1 / sand[0].w, 1 / sand[0].h).U('uBack', back)); sand.reverse(); } if (quick && awake <= 0) { quick = 0; since = 99; }
    }
    const render = () => { if (gl.isContextLost()) return; const px = canvas.width / view[0]; pass(P.look, null, { tSand: sand[0].t, tCast: cast.t, tStones: T.tStones, tLeaves: T.tLeaves }, p => p.U('uPx', 1 / sand[0].w, 1 / sand[0].h).U('uQuiet', o.quiet).U('uTime', t).U('uGrain', Math.min(px / Math.max(1, Math.round(canvas.width / vw * .85)), 1100)).U('uSharp', Math.max(0, Math.log2(imgs.tStones.width / 2.6 / SIZE / px) - .35)).U('uSand', ...LINEAR(o.sand))); };
    const LINEAR = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); };

    /* ---- hands. Words and links on top keep working: the element only listens ---- */
    const spot = e => { const r = element.getBoundingClientRect(); return [((e.clientX - r.left) / r.width - .5) * view[0], (.5 - (e.clientY - r.top) / r.height) * view[1]]; }; let down = false, at = 0;
    on(element, 'pointerdown', e => { if (e.button) return; down = true; if (o.rake !== 'none') { tip = null; lead(...spot(e)); at = performance.now(); } }); on(window, 'pointerup', () => { if (down) { down = false; if (o.rake === 'press') lift(); } }); on(window, 'pointercancel', () => { down = false; lift(); }); on(element, 'pointerleave', () => { if (!down) lift(); });
    on(element, 'pointermove', e => { if (!up || o.rake === 'none' || (o.rake === 'press' && !down)) return; const n = performance.now(); if (n - at > 400) lift(); at = n; const [x, y] = spot(e); lead(x, y); wake(); });
    draw = pts => { if (!up) return; tip = null; pts.forEach(([x, y], i) => { const p = [(x - .5) * view[0], (.5 - y) * view[1]]; if (!i) { lead(...p); return; } const [px, py] = pts[i - 1], [ax, ay] = pts[i - 2] ?? pts[i - 1], [bx, by] = pts[i + 1] ?? pts[i], m = 14; for (let k = 1; k <= m; k++) { const q = k / m, c = (a, b, c, d) => .5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q ** 3); lead((c(ax, px, x, bx) - .5) * view[0], (.5 - c(ay, py, y, by)) * view[1]); } }); lift(); wake(); };

    /* ---- clock: 60 a second while sand moves, 30 for the leaves alone, none when both are still ---- */
    let raf = 0, last = 0, seen = true, manual = false, still = false;
    function frame(now) { raf = requestAnimationFrame(frame); const busy = seg.length > 0 || performance.now() - at < 350 || quick; if (!busy && !pace.due(now)) return; const asleep = !busy && paused && awake <= 0 && (since > 80 || !o.settle) && pace.calm; if (asleep) { if (still) { cancelAnimationFrame(raf); raf = 0; return; } still = true; } else still = false; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, busy)) resize(); step(Math.min(raw, 1 / 20)); render(); }
    wake = () => { const go = up && seen && !document.hidden && !dead && !manual; still = false; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } };
    function ready() { up = true; for (const n in FILES) T[n] = picture(imgs[n]); resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    setup(); Promise.all(Object.entries(FILES).map(([n, f]) => new Promise((ok, no) => { const m = new Image(); m.onload = () => { imgs[n] = m; ok(); }; m.onerror = no; m.src = url(f); }))).then(() => { if (!dead && !gl.isContextLost()) ready(); }).catch(e => { if (dead) return; console.warn('sand-garden: parts missing, showing a picture', e); stage?.destroy(); stage = null; plain(); btn?.remove(); });
    const ro = new ResizeObserver(() => { if (up) { resize(); render(); wake(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake); on(calm, 'change', () => hold(calm.matches));
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; plain(); wake(); }); on(canvas, 'webglcontextrestored', () => { element.style.backgroundImage = ''; gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); setup(); vw = vh = 1; ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); if (!pace.calm) { pace.scale = 1; resize(); } for (let n = Math.max(1, Math.round(s * 30)); n--;) step(1 / 30); render(); }; api.resume = () => { manual = false; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
