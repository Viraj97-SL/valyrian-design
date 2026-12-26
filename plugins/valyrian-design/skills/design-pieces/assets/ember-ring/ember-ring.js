/**
 * Ember ring: a progress indicator that is a forged iron ring being brought to heat.
 *
 * The trick: the iron and its bed of ash are one path-traced daylight plate with a map of
 * surface normals. Heat is real state: 96 points round the ring that gain, conduct and lose
 * temperature. A shader turns temperature into black-body light, then lets 24 points of that
 * light shine back on the ash and the iron through the normals, so the plate is relit live.
 * All rings on a page share one WebGL context, so a list of 48 px loaders is cheap.
 */
const url = f => new URL(f, import.meta.url).href;
const N = 96, LAMPS = 24, SPARKS = 110, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;

// Same camera the plates were rendered with: 56 degrees up, 9 units away. q is in units at the ring.
const EL = 56 * Math.PI / 180, CAM = [0, -9 * Math.cos(EL), 9 * Math.sin(EL)], AIM = [0, -.03, .05];
const FWD = (() => { const d = AIM.map((v, i) => v - CAM[i]), l = Math.hypot(...d); return d.map(v => v / l); })();
const UP = [0, -FWD[2], FWD[1]].map(v => v * (FWD[1] < 0 ? -1 : 1));
const project = (x, y, z) => { const r = [x - CAM[0], y - CAM[1], z - CAM[2]], d = (r[1] * FWD[1] + r[2] * FWD[2]) / 9; return [r[0] / d, (r[1] * UP[1] + r[2] * UP[2]) / d]; };
const f3 = a => `vec3(${a.map(v => v.toFixed(5)).join(',')})`;

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }
vec3 enc(vec3 c){ c = max(c,0.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
// iron by temperature: nothing, blood red, cherry, orange, straw yellow
vec3 hot(float t){ t = max(t,0.); float a = smoothstep(.18,1.05,t); return vec3(1.,  .018+.30*a*a,.003+.085*a*a*a*a)*(t*t*t*2.0*smoothstep(.10,.34,t)); }
`;
const FRAG = HEAD + `
uniform sampler2D tNear, tNormal, tWide, tHeat; uniform vec2 uRes, uOrigin; uniform vec4 uLamp[${LAMPS}];
uniform float uScale, uLift, uTime, uSmall, uTotal, uFocus, uCalm; out vec4 o;
const vec3 C = ${f3(CAM)}, F = ${f3(FWD)}, U = ${f3(UP)};
vec3 onPlane(vec2 q, float z){ vec3 d = F*9.+vec3(q.x,0.,0.)+U*q.y; return C+d*((z-C.z)/d.z); }
// the plate is already graded: leave it alone and only roll off what the heat adds; very bright iron bleeds toward straw
vec3 film_(vec3 c){ c += max(c.r-.85,0.)*vec3(0.,.15,.055); vec3 h = max(c-.55,0.); return min(c,.55)+.45*(1.-exp(-h/.62)); }
void main(){
  vec2 q = (gl_FragCoord.xy-uOrigin-.5*uRes)/uScale; q.y -= uLift;
  vec3 g = onPlane(q,0.);
  // hot air: whatever stands above a glowing stretch swims
  float rise = 0.; vec3 air = vec3(0.);
  for(int i=0;i<${LAMPS};i++){ vec2 d = q-uLamp[i].zw; float up = max(d.y,0.), e = uLamp[i].y; rise += e*exp(-d.x*d.x*26.-pow(d.y-.26,2.)*7.); air += hot(uLamp[i].x)/(dot(d,d)*22.+1.); }
  rise = min(rise,1.4); air /= ${LAMPS}.;
  vec2 w = vec2(vn(q*vec2(11.,6.)-vec2(0.,uTime*2.6)),vn(q*vec2(9.,7.)-vec2(4.,uTime*3.1)))-.5; w += .5*(vec2(vn(q*vec2(27.,15.)-vec2(0.,uTime*4.4)),vn(q*vec2(25.,13.)-vec2(9.,uTime*4.9)))-.5);
  q += w*.021*rise*uCalm*(1.-uSmall);
  vec2 nu = q/3.24+.5; float inNear = smoothstep(1.60,1.24,max(abs(q.x),abs(q.y))+(vn(q*7.)-.5)*.16*step(max(abs(q.x),abs(q.y)),1.5));
  vec3 near = lin(texture(tNear,nu).rgb), c = near; vec3 m = texture(tNormal,nu).rgb; float iron = smoothstep(.35,.65,m.b)*inNear;
  float farGrain = 1.; vec2 lean = vec2(0.);
  if(inNear<1.){ vec2 wu = q/6.4+.5; vec3 far = lin(texture(tWide,wu).rgb)*(.80+.26*vn(q*47.)+.14*vn(q*23.)); farGrain = clamp(dot(far,vec3(.33))/max(dot(lin(textureLod(tWide,wu,4.).rgb),vec3(.33)),.02),.04,1.22);
    lean = (farGrain-1.)*vec2(-.95,.75); c = mix(far,near,inNear); }                                  // out there, relief is guessed from the shading
  vec2 nxy = mix(clamp(lean,-.8,.8),m.rg*2.-1.,inNear); vec3 n = normalize(vec3(nxy,sqrt(max(.04,1.-dot(nxy,nxy)))));
  float lum = dot(c,vec3(.33)), soft = dot(lin(textureLod(tNear,nu,5.).rgb),vec3(.33)), grain = mix(farGrain,clamp(lum/max(soft,.02),.04,1.9),inNear);
  vec3 P = iron>.5 ? onPlane(q,.20) : onPlane(q,0.03);
  // light from the iron, on everything
  vec3 E = vec3(0.); float reach = 0.;
  for(int i=0;i<${LAMPS};i++){ float a = (float(i)+.5)*${(TAU / LAMPS).toFixed(6)}; vec3 L = vec3(sin(a),cos(a),.20)-P; float d2 = dot(L,L);
    float k = max(dot(n,L)/sqrt(d2)*.8+.2,0.)/(d2+.035); if(iron>.5) k *= smoothstep(.10,.8,d2)*.8; E += hot(uLamp[i].x)*k; reach += uLamp[i].y*k; }
  E /= ${LAMPS}.; reach /= ${LAMPS}.;
  float day = mix(1.,.50,uTotal);                                                  // the eye stops down as the iron brightens
  float rim = smoothstep(.20,.32,abs(length(onPlane(q,.02).xy)-1.)); grain = mix(.30+.70*grain,grain,rim);
  float coal = (1.-iron)*rim*smoothstep(.55,.22,grain)*inNear;
  vec3 col = c*day*mix(1.,1.25,uSmall) + E*(iron>.5 ? .10 : .46*grain*(1.-coal*.75)*(1.-.5*smoothstep(.04,.35,m.b)));
  col += hot(clamp(reach*.42,0.,.62)*(.55+.6*vn(P.xy*31.+uTime*.35)))*coal*.7*smoothstep(.25,1.3,reach);  // dead coals wake beside it
  if(iron>.01){
    vec3 R = onPlane(q,.24); float a = atan(R.x,R.y); a += a<0.?${TAU.toFixed(5)}:0.;
    vec2 ht = texture(tHeat,vec2(a/${TAU.toFixed(5)},.5)).rg; float T = ht.x;
    float along = a*6., across = length(R.xy);
    float f = vn(vec2(along*2.4,across*17.)), f2 = vn(vec2(along*7.,across*46.)+3.); float scale = smoothstep(.36,.86,f*.42+f2*.34+(1.-clamp(grain,0.,1.))*.35);   // mill scale: cooler skin that flakes
    float bare = clamp(grain,.3,1.6);
    float flow = vn(vec2(a*9.,across*8.-uTime*.35)+uTime*.12)-.5;                    // heat wanders in the metal
    float form = clamp(.62+.55*n.z*n.z-.30*n.x+.18*n.y-.35*(1.-n.z),.2,1.25);           // edges and flanks give up heat first
    float t = T*(.80+.22*form)*(1.-.13*scale) + flow*.07*T + (bare-1.)*.085*T;
    vec3 e = hot(t)*mix(1.,.55,scale*smoothstep(1.1,.5,T))*(.72+.34*bare);
    // temper colours: a film of oxide, straw to purple to blue as it thickens
    float ox = ht.y*(.40+.62*vn(vec2(a*2.6,across*5.)+7.)+.16*vn(vec2(a*13.,across*17.))+.12*n.x); vec3 film = mix(vec3(1.),vec3(1.30,1.0,.52),smoothstep(.12,.34,ox)); film = mix(film,vec3(.74,.46,.80),smoothstep(.36,.56,ox)); film = mix(film,vec3(.42,.66,1.42),smoothstep(.56,.74,ox)); film = mix(film,vec3(.62,.94,1.24),smoothstep(.92,1.12,ox));
    vec3 cold = col*mix(vec3(1.),film*1.12,ht.y>0.?smoothstep(0.,.3,ht.y):0.);
    float sheen = pow(max(dot(reflect(F,n),normalize(vec3(-.52,.36,.62))),0.),24.); cold += film*sheen*.16*day*ht.y;
    col = mix(col, cold*(1.-.86*smoothstep(.20,.62,t)) + e, iron);
  }
  col += air*mix(.085,.05,uSmall)*(1.+.4*rise);                                     // light hanging in the warm air
  float ring = length(onPlane(q,.05).xy); col += uFocus*vec3(1.,.62,.28)*exp(-pow((ring-1.36)/.012,2.))*.9*(1.-iron);
  vec2 v = (gl_FragCoord.xy-uOrigin)/uRes-.5; if(uSmall<.5) col *= 1.-.55*smoothstep(.10,.60,dot(v,v)*1.5);
  col = enc(film_(col*1.12)); col += (h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.018*(1.-uSmall);
  if(uSmall>.5){ // no ground at icon size: the iron, and its light over whatever is behind
    vec2 b = abs(gl_FragCoord.xy-uOrigin-.5*uRes)/(.5*uRes); float fade = smoothstep(.98,.66,length(b));
    float ga = clamp(1.-exp(-dot(air,vec3(1.))*.55),0.,.75)*fade, fr = uFocus*exp(-pow((length(q*vec2(1.,1.17))-1.24)/.035,2.)); ga = max(ga,fr);
    o = vec4(mix(vec3(1.,.47,.13)*ga,col,iron), max(iron,ga)); return; }
  o = vec4(col,1.); }`;

const SPARK_VERT = HEAD + `
uniform vec4 uA[${SPARKS}]; uniform vec2 uB[${SPARKS}]; uniform vec2 uRes; uniform float uScale, uLift; out vec3 q; flat out float heat;
void main(){ vec4 a = uA[gl_InstanceID]; heat = uB[gl_InstanceID].x; vec2 c = vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec2 d = a.zw-a.xy; float l = max(length(d),1e-4), r = uB[gl_InstanceID].y; vec2 t = d/l;
  vec2 k = vec2(c.x*(l*.5+r*3.),c.y*r*3.), p = (a.xy+a.zw)*.5+t*k.x+vec2(-t.y,t.x)*k.y; q = vec3(k,l*.5)/r; p.y += uLift; gl_Position = vec4(p*uScale/uRes*2.,0.,1.); if(heat<=0.) gl_Position = vec4(2.); }`;
const SPARK = HEAD + `in vec3 q; flat in float heat; out vec4 o; void main(){ vec2 e = vec2(max(abs(q.x)-q.z,0.),q.y); float d = dot(e,e); vec3 c = hot(.45+heat*.75)*(exp(-d*2.2)*3.2+exp(-d*.5)*.16); o = vec4(1.-exp(-c),0.); }`;

/* ---------- one forge for the whole page ---------- */

let forge = null, users = 0;
async function picture(src) { const i = new Image(); i.decoding = 'async'; i.src = src; await i.decode(); return i; }
function light() {
  if (forge) return forge;
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return { ready: Promise.reject(new Error('no WebGL2')) };
  const F = forge = { canvas, gl, lost: false };
  const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); gl.deleteShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); }
    gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const setup = pics => {
    F.vao = gl.createVertexArray(); gl.bindVertexArray(F.vao); F.view = program(VERT, FRAG); F.spark = program(SPARK_VERT, SPARK);
    F.tex = pics.map(img => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); return t; });
    F.heat = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, F.heat); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, N, 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.useProgram(F.view.p); ['tNear', 'tNormal', 'tWide', 'tHeat'].forEach((n, i) => gl.uniform1i(F.view.u[n], i));
  };
  F.ready = Promise.all(['./near.webp', './normal.webp', './wide.webp'].map(f => picture(url(f)))).then(p => { setup(p); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); F.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { setup(p); F.lost = false; }); });
  F.draw = (ctx, W, H, s) => {
    if (F.lost) return; if (canvas.width < W || canvas.height < H) { canvas.width = Math.max(canvas.width, W); canvas.height = Math.max(canvas.height, H); }
    const oy = canvas.height - H; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, oy, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, oy, W, H); gl.bindVertexArray(F.vao);
    [...F.tex, F.heat].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 1, gl.RG, gl.FLOAT, s.heat);
    let u = F.view.u; gl.useProgram(F.view.p); gl.disable(gl.BLEND); gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uOrigin, 0, oy); gl.uniform4fv(u['uLamp[0]'], s.lamps);
    for (const k of ['uScale', 'uLift', 'uTime', 'uSmall', 'uTotal', 'uFocus', 'uCalm']) gl.uniform1f(u[k], s[k]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (s.sparks) { u = F.spark.u; gl.useProgram(F.spark.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform4fv(u['uA[0]'], s.sa); gl.uniform2fv(u['uB[0]'], s.sb); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uScale, s.uScale); gl.uniform1f(u.uLift, s.uLift); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.sparks); }
    ctx.clearRect(0, 0, W, H); ctx.drawImage(canvas, 0, 0, W, H, 0, 0, W, H);
  };
  return F;
}
function quench() { if (forge && !users) { forge.gl.getExtension('WEBGL_lose_context')?.loseContext(); forge = null; } }

/* ---------- the control ---------- */

const CSS = `
.er{position:relative;overflow:hidden;background:#6f6c68 center/cover no-repeat;color:#fff6ea;-webkit-user-select:none;user-select:none}
.er[data-small]{background-color:transparent;overflow:visible}
.er canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .4s}
.er[data-ready] canvas{opacity:1}
.er-hit{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:50%;touch-action:pan-y;cursor:pointer;outline:none}
.er-num{position:absolute;left:0;right:0;bottom:5%;text-align:center;font-size:clamp(17px,2.7vh,25px);line-height:1.2;font-variant-numeric:tabular-nums lining-nums;font-weight:600;text-shadow:0 0 4px rgba(18,12,8,.7),0 0 9px rgba(18,12,8,.85),0 0 14px rgba(18,12,8,.85),0 0 24px rgba(18,12,8,.5);pointer-events:none}
.er[data-small] .er-num{display:none}
.er-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.er canvas{transition:none}}`;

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
 * options: { value=0, max=100, indeterminate=false, label='Loading', showValue=true, busyText='Heating', doneText='Forged', interactive=true, small='auto'|true|false, fallback }
 * api:     set(value), value, indeterminate, strike(angle?, strength=1) (angle in turns, clockwise from the top), destroy()
 * events:  progress {value}, complete, cooled
 * Below 160 px the ground, the number and the pointer play drop away and the ring sits on your page.
 */
export function mount(element, options = {}) {
  const o = { value: 0, max: 100, indeterminate: false, label: 'Loading', showValue: true, busyText: 'Heating', doneText: 'Forged', interactive: true, small: 'auto', fallback: url('./still.webp'), ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const emit = (n, detail) => element.dispatchEvent(new CustomEvent(n, { detail, bubbles: true }));
  const div = (cls, attrs = {}) => { const n = document.createElement('div'); n.className = cls; for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const css = document.createElement('style'); css.textContent = CSS;
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'); canvas.setAttribute('aria-hidden', 'true');
  const hit = div('er-hit', { role: 'progressbar', 'aria-label': o.label, 'aria-valuemin': 0, 'aria-valuemax': o.max }), num = div('er-num', { 'aria-hidden': 'true' }), live = div('er-sr', { role: 'status' });
  element.classList.add('er'); element.append(css, canvas, hit, num, live);

  let value = clamp(+o.value || 0, 0, o.max), busy = !!o.indeterminate, done = !busy && value >= o.max, dead = false, wake = () => {}, strike = () => {}, finish = () => {};
  function describe() {
    const pct = Math.round(value / o.max * 100), text = busy ? o.busyText : done ? o.doneText : `${pct}%`;
    if (busy) hit.removeAttribute('aria-valuenow'); else hit.setAttribute('aria-valuenow', Math.round(value));
    hit.setAttribute('aria-valuetext', text); num.textContent = o.showValue ? text : '';
  }
  function set(v) {
    v = clamp(+v || 0, 0, o.max); const was = done, from = value; value = v; busy = false; done = v >= o.max;
    if (v !== from) emit('progress', { value });
    if (done && !was) { live.textContent = `${o.label}: ${o.doneText}`; finish(); emit('complete', { value }); } else if (!done) live.textContent = '';
    describe(); wake();
  }
  const undo = [];
  const api = {
    set, get value() { return value; }, set value(v) { set(v); },
    get indeterminate() { return busy; }, set indeterminate(b) { busy = !!b; if (busy) { done = false; live.textContent = ''; } describe(); wake(); },
    strike: (angle = Math.random(), k = 1) => strike(angle, k),
    destroy() { if (dead) return; dead = true; undo.forEach(f => f()); users--; quench(); [css, canvas, hit, num, live].forEach(n => n.remove()); element.classList.remove('er'); element.removeAttribute('data-ready'); element.removeAttribute('data-small'); element.style.backgroundImage = ''; },
  };
  users++; describe(); const F = light();
  api.ready = F.ready.then(() => { if (!dead) { run(); element.setAttribute('data-ready', ''); } }).catch(why => { console.warn('ember-ring: showing the still.', why); if (!dead) { element.style.backgroundImage = `url("${o.fallback}")`; element.style.backgroundSize = Math.min(element.clientWidth, element.clientHeight) <= 160 ? '190%' : ''; } });
  return api;

  function run() {
    const T = new Float32Array(N), V = new Float32Array(N), ox = new Float32Array(N), heat = new Float32Array(N * 2), lamps = new Float32Array(LAMPS * 4), sa = new Float32Array(SPARKS * 4), sb = new Float32Array(SPARKS * 2), sparks = [];
    const s = { heat, lamps, sa, sb, sparks: 0, uScale: 1, uLift: 0, uTime: 0, uSmall: 0, uTotal: 0, uFocus: 0, uCalm: calm.matches ? 0 : 1 };
    const pace = pacer(); let W = 1, H = 1, fed = 0, was = value, shown = value / o.max, vel = 0, head = 0, age = done ? 99 : -1, small = false, spit = 0, cooled = done, waves = [];
    if (done) ox.fill(1); else for (let i = 0; i < N; i++) T[i] = (i + .5) / N < shown ? .8 : 0;
    function resize() {
      const w = Math.max(1, element.clientWidth), h = Math.max(1, element.clientHeight), dpr = pace.ratio(w, h); small = o.small === 'auto' ? Math.min(w, h) <= 160 : !!o.small;
      element.toggleAttribute('data-small', small); W = canvas.width = Math.max(1, Math.round(w * dpr)); H = canvas.height = Math.max(1, Math.round(h * dpr));
      const k = small ? Math.min(w / 2.62, h / 2.34) : Math.min(h * .315, w * .37); s.uScale = k * dpr; s.uLift = small ? -.02 : o.showValue ? .10 : .02; s.uSmall = small ? 1 : 0;
      hit.style.width = `${k * 2.36}px`; hit.style.height = `${k * 2.06}px`; hit.style.marginTop = `${-s.uLift * k}px`; num.style.top = `${h / 2 + k * (1.22 - s.uLift)}px`;
    }
    function fly(turn, k, n) {
      if (small || calm.matches) n = 0;
      while (n-- > 0 && sparks.length < SPARKS) { const a = (turn + (Math.random() - .5) * .02) * TAU, out = (Math.random() - .35) * 1.1 * k, side = (Math.random() - .5) * 1.5 * k; sparks.push({ x: Math.sin(a) * (1 + (Math.random() - .5) * .16), y: Math.cos(a) * (1 + (Math.random() - .5) * .16), z: .30, vx: Math.sin(a) * out + Math.cos(a) * side, vy: Math.cos(a) * out - Math.sin(a) * side, vz: (.7 + Math.random() * 1.7) * k, life: 1, die: .55 + Math.random() * 1.1, r: .008 + Math.random() ** 3 * .012, p: Math.random() * 9 }); }
    }
    // A blow sends a crest of heat both ways round the ring.
    strike = (turn, k = 1) => { turn = ((turn % 1) + 1) % 1; const i = Math.floor(turn * N); if (T[i] > .3 || busy || value > 0 && !cooled) fly(turn, .8 + k * .5, Math.round(10 + 22 * k)); waves.push({ at: turn, r: 0, k }); wake(); };
    finish = () => { age = 0; cooled = false; for (let i = 0; i < 14; i++) fly(Math.random(), 1.35, 5); };

    function tick(dt) {
      s.uTime += dt; const goal = value / o.max; vel += (42 * (goal - shown) - 12 * vel) * dt; shown = clamp(shown + vel * dt, 0, 1);
      if (done) age += dt; else age = -1; if (busy) head = (head + dt * (calm.matches ? .16 : .42)) % 1;
      waves = waves.filter(w => (w.r += dt * .75) < .55);
      let total = 0;
      for (let i = 0; i < N; i++) {
        const a = (i + .5) / N; let want = 0, rate = 3;
        if (busy) { const d = (head - a + 1) % 1; want = d < .5 ? 1.02 * Math.exp(-d * 5.2) : d > .97 ? (d - .97) * 30 : 0; rate = want > T[i] ? 11 : 1.7; }
        else if (done) { const burst = age < .9 ? 1.09 : 0; want = burst; rate = burst ? 7 : .42 + .16 * Math.sin(a * TAU * 3 + 1) + age * .05; }    // flares as one, then cools unevenly
        else { const d = shown - a; want = d > -.004 ? .80 + .26 * Math.exp(-Math.max(d, 0) * 26) * (shown < 1 ? 1 : 0) + .035 * Math.sin(s.uTime * 1.9 + a * 31) * s.uCalm : 0; rate = want > T[i] ? 6.5 : 1.5; }
        for (const w of waves) { let d = Math.abs(a - w.at); d = Math.min(d, 1 - d); const c = Math.exp(-(((d - w.r) / .035) ** 2)) * w.k * (1 - w.r / .55); if (T[i] > .25 || !done) want += c * .34; rate += c * 14; }
        V[i] = T[i] + (want - T[i]) * Math.min(1, rate * dt);
        const film = done && age > .9 ? clamp((.62 - T[i]) * 2.4, 0, 1) : 0; ox[i] += (film - ox[i]) * Math.min(1, dt * (film > ox[i] ? 1.1 : 2.4));
      }
      for (let i = 0; i < N; i++) { T[i] = V[i] + ((V[(i + 1) % N] + V[(i + N - 1) % N]) / 2 - V[i]) * Math.min(.9, dt * 26); total += T[i]; heat[i * 2] = T[i]; heat[i * 2 + 1] = ox[i]; }
      s.uTotal += (clamp(total / N * 1.25, 0, 1) - s.uTotal) * Math.min(1, dt * 4);
      if (done && !cooled && age > 2 && total / N < .06) { cooled = true; emit('cooled', {}); }
      for (let k = 0; k < LAMPS; k++) { const i = k * 4, a = (k + .5) / LAMPS, q = project(Math.sin(a * TAU), Math.cos(a * TAU), .22); let t = 0; for (let j = 0; j < 4; j++) t += T[k * 4 + j] / 4; lamps[i] = t; lamps[i + 1] = clamp((t - .15) * 1.4, 0, 1.4); lamps[i + 2] = q[0]; lamps[i + 3] = q[1]; }
      // the leading edge spits now and then, more while it is moving
      const tip = busy ? head : shown; if (!done && (busy || shown > .01)) { spit += dt * (busy ? 7 : 2 + Math.min(Math.abs(vel) * 60, 26)); while (spit > 1) { spit--; fly(tip, .6 + Math.random() * .5, 1); } }
      for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.life -= dt / p.die; if (p.life <= 0) { sparks.splice(i, 1); continue; }
        const g = Math.exp(-dt * 1.5); p.vx = p.vx * g + Math.sin(s.uTime * 9 + p.p * 5) * dt * 1.3; p.vy = p.vy * g + Math.cos(s.uTime * 7 + p.p * 7) * dt * 1.3; p.vz = p.vz * g - dt * (1.9 - p.life * 1.5); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.z < .03) { p.z = .03; p.vz *= -.34; p.vx *= .5; p.vy *= .5; p.die *= .92; } }
      s.sparks = sparks.length; sb.fill(0); sparks.forEach((p, i) => { const a = project(p.x, p.y, p.z), b = project(p.x - p.vx * .028, p.y - p.vy * .028, p.z - p.vz * .028); sa.set([b[0], b[1], a[0], a[1]], i * 4); sb.set([p.life * (.7 + .3 * Math.sin(p.p * 40 + s.uTime * 30)), Math.max(p.r * (.4 + .6 * p.life), 1.3 / s.uScale)], i * 2); });
      s.uFocus += ((hit.matches(':focus-visible') ? 1 : 0) - s.uFocus) * Math.min(1, dt * 12); s.uCalm = calm.matches ? 0 : 1;
    }
    const listen = (n, t, f) => { n.addEventListener(t, f); undo.push(() => n.removeEventListener(t, f)); };
    const turnAt = e => { const b = hit.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / b.width * 2, y = (b.top + b.height / 2 - e.clientY) / b.height * 2; return { a: (Math.atan2(x, y) / TAU + 1) % 1, r: Math.hypot(x, y) }; };
    let px = 0, py = 0;
    listen(hit, 'pointerdown', e => { if (o.interactive && !small) { const t = turnAt(e); if (t.r > .5) strike(t.a, 1); } });
    listen(hit, 'pointermove', e => { const t = turnAt(e), sp = Math.min(60, Math.hypot(e.clientX - px, e.clientY - py)); px = e.clientX; py = e.clientY; if (!o.interactive || small || t.r < .62 || t.r > 1.1) return;     // a passing hand fans it
      for (let j = -5; j <= 5; j++) { const i = (Math.floor(t.a * N) + j + N) % N; if (T[i] > .12) T[i] = Math.min(1.2, T[i] + sp * .006 * Math.exp(-j * j * .12)); } if (sp > 12 && T[Math.floor(t.a * N) % N] > .4) fly(t.a, .7, 1); wake(); });

    let raf = 0, last = 0, seen = true, held = false; // work in progress comes in steps, so it rests only a second after the last one
    const moving = now => { if (value !== was) { was = value; fed = now; } return busy || waves.length > 0 || Math.abs(vel) > .002 || now - fed < 1300; };
    const asleep = () => !busy && !waves.length && !sparks.length && (done ? cooled && age > 14 : value === 0 && s.uTotal < .004) && s.uFocus < .01 && !hit.matches(':focus-visible');
    const show = () => F.draw(ctx, W, H, s);
    function frame(now) {
      raf = requestAnimationFrame(frame); const go = moving(now); if (!go && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now;
      if (pace.tick(raw, go)) resize();
      let dt = Math.min(raw, .05); while (dt > 0) { tick(Math.min(dt, 1 / 60)); dt -= 1 / 60; } show(); if (asleep() && pace.calm) { cancelAnimationFrame(raf); raf = 0; }              // cold iron costs nothing
    }
    wake = () => { const go = seen && !document.hidden && !dead && !held; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } };
    const ro = new ResizeObserver(() => { resize(); if (!raf) show(); }), io = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; wake(); });
    listen(document, 'visibilitychange', () => wake()); listen(hit, 'focus', () => wake()); listen(hit, 'blur', () => wake()); listen(F.canvas, 'webglcontextrestored', () => setTimeout(show));
    undo.push(() => { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); });
    resize(); ro.observe(element); io.observe(element); tick(1 / 60); wake();
    api.advance = t => { held = true; wake(); for (let i = Math.max(1, Math.round(t * 60)); i--;) tick(1 / 60); show(); }; api.resume = () => { held = false; wake(); };
  }
}
