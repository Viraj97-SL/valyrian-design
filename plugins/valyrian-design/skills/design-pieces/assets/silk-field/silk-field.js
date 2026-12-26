/**
 * Silk field: a heavy silk sheet moving slowly in side light, made to lie behind real content.
 * The pointer presses into it and drags it; the folds bunch up ahead and slide back.
 *
 *   const silk = mount(element, { color: '#c4532f', speed: 1, relief: 1 });
 *   silk.pause(); silk.play(); silk.setColor('#cdb48d'); silk.destroy();
 *   element.addEventListener('silk-field:pause', e => e.detail.paused);
 *
 * Children of the element stay on top of the silk. How it works, the parts that matter:
 *  1. Three passes. The cloth's height is drawn small (about 600 px wide), then its slope, shadow and
 *     hollows, also small. Only the last pass, a few texture reads and one highlight, runs at full size.
 *     Silk has no sharp edges, so nothing is lost and it costs little.
 *  2. A fold is a rounded crest between two tight valleys. Each fold has its own height that swells and
 *     dies along its length. They meet at zero, so folds can start, merge and split without a seam.
 *  3. Silk shines in a band across its threads, not in a spot: the highlight is stretched. Light that
 *     bounces inside a fold passes through the dye twice, so hollows are deeper in colour, not greyer.
 *  4. The hand moves a small grid of cloth on springs. Folds are looked up through it, so they move with
 *     the hand, and where the grid is squeezed the cloth wrinkles.
 */
// a cubic B-spline read in four taps: small textures stay smooth when enlarged
const SOFT = `vec4 soft(sampler2D t,vec2 v,vec2 px){ vec2 s=v/px-.5,i=floor(s),f=s-i; vec2 a=(1.-f)*(1.-f)*(1.-f)/6.,d=f*f*f/6.,b=2./3.-.5*f*f*(2.-f),c=1.-a-b-d; vec2 g0=a+b,g1=c+d,p0=(i-.5+b/g0)*px,p1=(i+1.5+d/g1)*px; return (texture(t,p0)*g0.x+texture(t,vec2(p1.x,p0.y))*g1.x)*g0.y+(texture(t,vec2(p0.x,p1.y))*g0.x+texture(t,p1)*g1.x)*g1.y; }
`;
const GX = 72, GY = 46;
const VERT = `#version 300 es
out vec2 u; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); u=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform float uAsp,uTime,uScale,uRelief;`;
const HEIGHT = HEAD + SOFT + `uniform sampler2D tHand;
float h1(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
// one family of folds. x runs along them, y across. every fold i has its own swell along x
float folds(vec2 p,float seed,float soft){ float i=floor(p.y),f=p.y-i; float a=n2(vec2(p.x*.55+seed,i*7.31+seed)); a=smoothstep(.12,.88,a); float lean=.5+.26*(n2(vec2(p.x*.4+seed*2.,i*3.7))-.5)*2.; f=f<lean?f/lean*.5:.5+(f-lean)/(1.-lean)*.5; float s=sin(3.14159*f); return (sqrt(s*s+soft)-sqrt(soft))*a; }
void main(){ vec4 hand=soft(tHand,(u-.5)*1.06+.5,1./vec2(${GX}.,${GY}.)); vec2 p=(u-.5)*vec2(uAsp,1.)*uScale-hand.xy; float t=uTime;
  const float A=.60; vec2 q=vec2(p.x*cos(A)+p.y*sin(A),-p.x*sin(A)+p.y*cos(A));
  q.y+=.34*sin(q.x*1.25+.6+t*.11)+.50*(n2(vec2(q.x*.75-t*.035,q.y*.55+4.))-.5)+.13*sin(q.x*2.7-q.y*1.1-t*.16);
  q.y+=.055*sin(q.x*1.6-t*.42+q.y*2.);                                                                            // a slow breath running down the drape
  float fan=1.+.42*sin(q.x*.62+1.1);                                                                              // folds gather at one end and open at the other
  float h=.200*folds(vec2(q.x+t*.02,q.y*1.55*fan+3.3),1.7,.10);
  vec2 r=vec2(q.x*.99+q.y*.12,q.y*.99-q.x*.12); h+=.062*folds(vec2(r.x*.9-t*.03,r.y*3.1*fan+.35*sin(r.x*.9)+t*.022),8.3,.10)*smoothstep(.2,.8,n2(q*vec2(.7,1.1)+20.));
  r=vec2(q.x*.985-q.y*.17,q.y*.985+q.x*.17); h+=.017*folds(vec2(r.x*1.1,r.y*7.4*fan+.5*sin(r.x*1.3)),14.1,.12)*smoothstep(.35,.8,n2(q*vec2(.8,1.5)+40.+t*.03));
  h+=.10*(n2(q*vec2(.7,1.3)+9.)-.5);
  h=h*(1.-.55*hand.z)-.13*hand.z; vec2 way=hand.xy/(length(hand.xy)+.04); h+=hand.w*.026*sin(dot((u-.5)*vec2(uAsp,1.)*uScale,way)*17.+1.4*n2(p*2.));              // pressed flat under the hand, wrinkled where squeezed
  o=vec4(h*uRelief,0.,0.,1.); }`;
const SLOPE = HEAD + `uniform sampler2D tH; uniform vec2 uPx; uniform vec3 uL;
float H(vec2 v){ return textureLod(tH,v,0.).r; }
void main(){ vec2 e=uPx,w=1./(vec2(uAsp,1.)*uScale); float a=H(u+vec2(-e.x,e.y)),b=H(u+vec2(0.,e.y)),c=H(u+e),d=H(u-vec2(e.x,0.)),f=H(u+vec2(e.x,0.)),g=H(u-e),i=H(u-vec2(0.,e.y)),j=H(u+vec2(e.x,-e.y)),h=H(u);
  vec2 s=vec2((c+2.*f+j)-(a+2.*d+g),(a+2.*b+c)-(g+2.*i+j))/(8.*e/w);
  float sh=1.,k=0.; vec2 l=normalize(uL.xy); float climb=uL.z/length(uL.xy); for(int n=1;n<=11;n++){ float t=.012*float(n)*(1.+.12*float(n)); float over=H(u+l*t*w)-(h+t*climb); sh=min(sh,1.-smoothstep(-.02-.05*t,.03+.24*t,over)); }
  for(int n=0;n<8;n++){ float r=float(n)*.785+.3; vec2 v=vec2(cos(r),sin(r)); k+=max(0.,H(u+v*.055*w)-h)/.055+max(0.,H(u+v*.15*w)-h)/.15*.8; }
  o=vec4(s,sh,exp(-k*.20)); }`;
const SHADE = HEAD + SOFT + `uniform sampler2D tS; uniform vec2 uPx,uRes; uniform vec3 uL,uColor; uniform float uQuiet;
float h1(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec4 s=soft(tS,(u-.5)/1.06+.5,uPx); vec2 xy=(u-.5)*vec2(uAsp,1.); vec3 N=normalize(vec3(-s.xy,1.)), V=normalize(vec3(-xy*.35,1.));
  // threads run along the drape; the slubs in them are why silk is never quite even
  vec2 g=gl_FragCoord.xy; float A=.60; vec2 q=vec2(g.x*cos(A)+g.y*sin(A),-g.x*sin(A)+g.y*cos(A)); float slub=mix(h1(vec2(floor(q.y*.8),floor(q.x/34.+h1(vec2(floor(q.y*.8),3.))*9.))),h1(vec2(floor(q.x*.8),floor(q.y/9.+h1(vec2(floor(q.x*.8),5.))*9.))),.35)-.5;
  vec3 T=normalize(vec3(cos(A),sin(A),0.)-N*dot(vec3(cos(A),sin(A),0.),N)),B=cross(N,T);
  float nl=dot(N,uL), dif=clamp((nl+.10)/1.10,0.,1.); vec3 H=normalize(uL+V); float th=dot(T,H),bh=dot(B,H),nh=max(dot(N,H),0.);
  float band=exp(-(th*th/(.80*.80)+bh*bh/(.30*.30))/max(nh*nh,.05)), hot=exp(-(th*th/(.42*.42)+bh*bh/(.13*.13))/max(nh*nh,.05));   // wide satin band, and a tight core
  vec3 L2=normalize(vec3(.85,-.20,.35)),H2=normalize(L2+V); float rim=exp(-(pow(dot(T,H2),2.)/.36+pow(dot(B,H2),2.)/.035)/max(pow(dot(N,H2),2.),.05));
  float sh=s.z,ao=s.w,fz=pow(1.-max(dot(N,V),0.),3.); vec3 c=uColor, deep=c*c/(max(c.r,max(c.g,c.b))+.05); float side=mix(1.22,.50,smoothstep(-.9,1.,xy.x*.9-xy.y*.35));
  vec3 col=mix(deep*.55,c,ao)*(dif*dif*mix(.12,1.,sh)*1.02*side+.13*ao+.05)*(1.+slub*.07); vec3 sheen=mix(c,vec3(1.,.95,.88),.34);
  col+=sheen*(band*band*.62*(1.+slub*.20)+hot*.62*(1.+slub*.42))*sh*side*smoothstep(0.,.25,nl); col+=mix(c,vec3(.75,.85,1.),.12)*rim*.10*ao; col+=c*fz*.35*ao;
  col=mix(col,c*(.38+.34*dif),uQuiet*.88)*1.12;
  col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14); vec2 v=u-.5; col*=1.-.55*dot(v,v); col=pow(clamp(col,0.,1.),vec3(1./2.2)); o=vec4(col+(h1(g+fract(uTime)*37.)-.5)*.014,1.); }`;
const CSS = `.sf{position:relative;isolation:isolate;overflow:hidden;background:var(--sf-base)}.sf>canvas.sf-c{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:-1}.sf.flat{background:var(--sf-base) var(--sf-rest) center/cover;background-blend-mode:luminosity}
.sf-pause{position:absolute;right:max(14px,1.6vw);bottom:max(14px,1.6vw);width:44px;height:44px;padding:0;border:0;border-radius:50%;background:#1a0d08b3;color:#fff6ec;cursor:pointer;display:grid;place-items:center;transition:background .2s;-webkit-tap-highlight-color:transparent}.sf-pause:hover{background:#1a0d08}.sf-pause:focus-visible{outline:2px solid #fff6ec;outline-offset:3px;box-shadow:0 0 0 7px #1a0d08b3}.sf-pause svg{width:16px;height:16px;fill:currentColor;display:block}`;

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
  const o = { color: '#aec6d6', speed: 1, relief: 1, scale: 2.1, quiet: 0, interactive: true, control: true, labels: {}, ...options }, T = { pause: 'Pause the background', ...o.labels };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p });
  const css = document.createElement('style'), btn = document.createElement('button'); css.textContent = CSS; btn.className = 'sf-pause'; btn.type = 'button'; btn.setAttribute('aria-label', T.pause); element.classList.add('sf'); element.append(css); if (o.control) element.append(btn);
  let color = [1, 1, 1], paused = calm.matches, dead = false, stage = null; const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const setColor = c => { const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); g.canvas.width = g.canvas.height = 1; g.fillStyle = c; g.fillRect(0, 0, 1, 1); color = [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => lin(v / 255)); element.style.setProperty('--sf-base', c); stage?.still(); };
  element.style.setProperty('--sf-rest', `url(${new URL('rest.webp', import.meta.url).href})`); setColor(o.color);
  const face = () => { btn.setAttribute('aria-pressed', String(paused)); btn.innerHTML = paused ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>' : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>'; };
  const setPaused = v => { if (paused === v) return; paused = v; face(); stage?.wake(); element.dispatchEvent(new CustomEvent('silk-field:pause', { bubbles: true, detail: { paused } })); }; face(); on(btn, 'click', () => setPaused(!paused)); on(calm, 'change', () => setPaused(calm.matches));
  const api = { get paused() { return paused; }, pause: () => setPaused(true), play: () => setPaused(false), setColor, destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); btn.remove(); element.classList.remove('sf', 'flat'); ['--sf-base', '--sf-rest'].forEach(k => element.style.removeProperty(k)); delete element.dataset.ready; } };
  try { stage = build(); } catch (e) { console.warn('silk-field: showing a still picture', e); element.classList.add('flat'); btn.remove(); element.dataset.ready = ''; } return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.className = 'sf-c'; canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2'); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('no float targets');
    const prog = fs => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const U = {}; return { p, u: n => n in U ? U[n] : U[n] = gl.getUniformLocation(p, n) }; };
    const P = [prog(HEIGHT), prog(SLOPE), prog(SHADE)], vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const pace = pacer(), tHand = tex(), tH = tex(), tS = tex(), fH = gl.createFramebuffer(), fS = gl.createFramebuffer(); let lw = 1, lh = 1, vw = 1, vh = 1, asp = 1, time = 11.4;
    const z = Math.hypot(.80, .42, .40), LIGHT = [-.80 / z, .42 / z, .40 / z];

    /* the hand: a small sheet of springs. dx,dy = how far the cloth has been pulled, pz = how hard it is pressed */
    const N = GX * GY, dx = new Float32Array(N), dy = new Float32Array(N), ux = new Float32Array(N), uy = new Float32Array(N), pz = new Float32Array(N), out = new Float32Array(N * 4); let hand = null, busy = 0, quick = false;
    gl.bindTexture(gl.TEXTURE_2D, tHand); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, GX, GY, 0, gl.RGBA, gl.FLOAT, out);
    function cloth(dt) {
      const h = hand, sx = asp * o.scale / (GX - 1), sy = o.scale / (GY - 1), down = h ? (h.down ? 1 : .55) : 0, R = h && h.down ? .44 : .34; let most = 0, fast = 0;
      const mx = h ? clamp((h.x - h.lx), -.12, .12) : 0, my = h ? clamp((h.y - h.ly), -.12, .12) : 0; if (h) { h.lx += mx; h.ly += my; }
      for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const k = j * GX + i, l = i ? k - 1 : k, r = i < GX - 1 ? k + 1 : k, d = j ? k - GX : k, t = j < GY - 1 ? k + GX : k; let g = 0; if (h) { const X = i * sx - h.x, Y = j * sy - h.y; g = Math.exp(-(X * X + Y * Y) / (R * R)); }
        // neighbours pull hard, the table holds on weakly: so it follows, then creeps home
        ux[k] += ((dx[l] + dx[r] + dx[d] + dx[t] - 4 * dx[k]) * 62 - dx[k] * 1.5 - ux[k] * 3.1) * dt; uy[k] += ((dy[l] + dy[r] + dy[d] + dy[t] - 4 * dy[k]) * 62 - dy[k] * 1.5 - uy[k] * 3.1) * dt;
        const grip = g * down * .8 / (1 + 2.4 * Math.hypot(dx[k], dy[k])); dx[k] += ux[k] * dt + mx * grip; dy[k] += uy[k] * dt + my * grip; pz[k] += (g * down * .85 - pz[k]) * Math.min(1, dt * (g * down > pz[k] ? 9 : 2.2)); most = Math.max(most, Math.abs(dx[k]) + Math.abs(dy[k]) + pz[k]); fast = Math.max(fast, Math.abs(ux[k]) + Math.abs(uy[k])); }
      for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const k = j * GX + i, l = i ? k - 1 : k, r = i < GX - 1 ? k + 1 : k, d = j ? k - GX : k, t = j < GY - 1 ? k + GX : k, squeeze = -((dx[r] - dx[l]) / (2 * sx) + (dy[t] - dy[d]) / (2 * sy)); out[k * 4] = dx[k]; out[k * 4 + 1] = dy[k]; out[k * 4 + 2] = pz[k]; out[k * 4 + 3] = clamp(squeeze * 1.6 - .12, 0, 1); }
      busy = most > .003 ? 1 : 0; quick = fast > .06; gl.bindTexture(gl.TEXTURE_2D, tHand); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GX, GY, gl.RGBA, gl.FLOAT, out);
    }
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); asp = vw / vh; const d = Math.min(pace.ratio(vw, vh), 1.5 * pace.scale); canvas.width = Math.max(1, vw * d | 0); canvas.height = Math.max(1, vh * d | 0); const long = Math.min(640, Math.max(vw, vh)); lw = Math.max(8, Math.round(asp >= 1 ? long : long * asp)); lh = Math.max(8, Math.round(asp >= 1 ? long / asp : long));
      for (const [t, f] of [[tH, fH], [tS, fS]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, lw, lh, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); } }
    function pass(k, target, w, h, input) { const { p, u } = P[k]; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, w, h); gl.bindTexture(gl.TEXTURE_2D, input); gl.uniform1f(u('uAsp'), asp); gl.uniform1f(u('uTime'), time); gl.uniform1f(u('uScale'), o.scale * (k < 2 ? 1.06 : 1));                                 // the small passes see a little past the edge
      gl.uniform1f(u('uRelief'), o.relief); gl.uniform2f(u('uPx'), 1 / lw, 1 / lh); gl.uniform2f(u('uRes'), w, h); gl.uniform3fv(u('uL'), LIGHT); gl.uniform3fv(u('uColor'), color); gl.uniform1f(u('uQuiet'), o.quiet); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const render = () => { pass(0, fH, lw, lh, tHand); pass(1, fS, lw, lh, tH); pass(2, null, canvas.width, canvas.height, tS); };
    const step = dt => { if (!paused) time += dt * o.speed; if (hand || busy) cloth(dt); };

    if (o.interactive) { const at = e => { const r = element.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * asp * o.scale, (1 - (e.clientY - r.top) / r.height) * o.scale]; };
      on(element, 'pointermove', e => { if (paused) return; const [x, y] = at(e); if (!hand) hand = { x, y, lx: x, ly: y, down: e.buttons > 0 }; hand.x = x; hand.y = y; }, { passive: true }); on(element, 'pointerdown', e => { if (paused) return; const [x, y] = at(e); hand = { x, y, lx: x, ly: y, down: true }; }, { passive: true }); on(window, 'pointerup', e => { if (hand) { hand.down = false; if (e.pointerType !== 'mouse') hand = null; } }); on(window, 'pointercancel', () => { hand = null; }); on(element, 'pointerleave', () => { hand = null; }); }

    let raf = 0, last = 0, seen = true, manual = false;
    function frame(now) { raf = requestAnimationFrame(frame); if (!quick && !(hand && Math.hypot(hand.x - hand.lx, hand.y - hand.ly) > .002) && !pace.due(now)) return;                // untouched, it moves so slowly that 30 pictures a second are plenty
      const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, quick)) resize(); let left = Math.min(raw, .08); while (left > 1e-4) { const d = Math.min(left, 1 / 60); step(d); left -= d; } render(); }
    function wake() { const go = seen && !document.hidden && !dead && !manual && !paused; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const still = () => { if (!raf && !dead) render(); }, ro = new ResizeObserver(() => { resize(); still(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; if (!dead) { const s = stage; stage = null; s.destroy(); element.classList.add('flat'); btn.remove(); } }); on(document, 'visibilitychange', wake);
    element.prepend(canvas); resize(); render(); element.dataset.ready = ''; ro.observe(element); io.observe(element); wake();
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); };
    return { still, wake, destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); P.forEach(x => gl.deleteProgram(x.p)); [tHand, tH, tS].forEach(t => gl.deleteTexture(t)); [fH, fS].forEach(f => gl.deleteFramebuffer(f)); gl.deleteVertexArray(vao); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
