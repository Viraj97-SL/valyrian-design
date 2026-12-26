/**
 * Frost thaw: a progress indicator that is a frosted window.
 *
 * The trick: three things that are each simple. The stone, the sash and the room behind are
 * small path-traced plates. The frost is a height map of real branching growth (226 crystals
 * grown tip by tip until they met). Between them runs a small simulation of the pane, 384 squared,
 * holding ice, water and warmth: ice melts from the sash inward, feeds the water, and
 * when it freezes it may only grow next to ice that is already there, fastest along the
 * ribs of the ferns, so you see tips race ahead and the gaps fill in behind them.
 */
const url = f => new URL(f, import.meta.url).href;

/* ---------- a very small WebGL2 kit ---------- */

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;
function program(gl, frag, vert = VERT) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, HEAD + frag]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}
function target(gl, size) {
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, size, size);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  return { tex, fbo, size };
}
async function picture(src) { const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.src = src; await i.decode(); return i; }
function texture(gl, img, premultiply = false) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  return t;
}

/* ---------- shaders ---------- */

// Pane simulation. r: ice, g: water film, b: warmth from a hand.
const SIM = `
uniform sampler2D tSim, tFerns, tDrops; uniform float uProgress, uBusy, uHead, uSize, uDt, uTime; uniform vec4 uHand; out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy/uSize, p = uv*2.-1.; float r = length(p), px = 1./uSize;
  vec4 s = texture(tSim,uv); if(r>1.04){ o = vec4(0.); return; }
  float rib = textureLod(tFerns,uv,1.).r, body = textureLod(tFerns,uv,5.).r;
  // when each spot gives way: the sash is the warm part, thick crystal holds out longer
  float edge = clamp(1.-r,0.,1.);
  float melt = (1.-min(r*r,1.))*.80 + (body-.32)*.42 + (vn(p*2.6+4.)-.5)*.20 + (rib-.3)*.10;
  float goal = smoothstep(-.02,.34, melt+.17 - uProgress*1.18) * smoothstep(1.,.96,uProgress); goal = mix(1.,goal,smoothstep(0.,.10,uProgress));   // thick where still cold, thinning to nothing at the line
  if(uBusy>.5){                                                                  // unknown wait: a thaw that walks round the rim
    float a = atan(p.x,p.y), d = mod(uHead-a+6.2832,6.2832);
    goal = 1.-smoothstep(.0,.22,d)*smoothstep(2.9,1.4,d)*smoothstep(.62,.34,edge+(body-.3)*.9+(vn(p*3.)-.5)*.2);
  }
  float warm = s.b, ice = s.r, wet = s.g, edgeDry = smoothstep(.05,.5,uProgress*1.18-.10-melt);      // long since thawed: drying out
  vec4 n = vec4(texture(tSim,uv+vec2(px,0)).r,texture(tSim,uv-vec2(px,0)).r,texture(tSim,uv+vec2(0,px)).r,texture(tSim,uv-vec2(0,px)).r);
  vec4 g = vec4(texture(tSim,uv+vec2(px,0)).b,texture(tSim,uv-vec2(px,0)).b,texture(tSim,uv+vec2(0,px)).b,texture(tSim,uv-vec2(0,px)).b);
  warm += (dot(g,vec4(.25))-warm)*.35; warm *= exp(-uDt*.75);
  vec2 seg = p-uHand.xy; warm = min(1.4, warm + uHand.w*exp(-dot(seg,seg)/(uHand.z*uHand.z))*uDt*(.35+2.*body*vn(p*9.)));
  float drop = texture(tDrops,uv).r;
  float loss = max(0.,ice-goal)*(1.5+1.6*(1.-rib))+step(goal,.004)*.35 + smoothstep(.12,.7,warm)*2.4*(1.1-.6*rib) + drop*1.7;
  float was = ice; ice = max(0.,ice-min(loss,3.)*uDt); wet += (was-ice)*1.15;
  if(goal>ice && warm<.16){
    float near = max(max(n.x,n.y),max(n.z,n.w));
    float seed = step(.985,r) + step(.9965,h21(floor(p*46.)))*step(.45,rib);      // the rim, and specks of dust
    float gate = smoothstep(.10,.34,max(near,seed*.4));
    float run = mix(.35,9.,smoothstep(.22,.62,rib));                               // tips race along the ribs, the gaps follow
    ice = min(goal, ice + gate*run*uDt*(uBusy>.5?1.5:1.) + max(ice-.3,0.)*uDt*.9);
    wet *= 1.-uDt*1.4;
  }
  wet *= exp(-uDt*(.10+.16*edgeDry+1.5*smoothstep(.93,1.,uProgress)));
  wet = clamp(wet*(1.-smoothstep(.02,.25,drop)*min(1.,uDt*24.)),0.,1.);             // a running drop sweeps its path clean
  o = vec4(ice,wet,warm,1.); }`;

// Drops are little domes, written as height with MAX blending so touching ones fuse.
const DROP_VERT = `#version 300 es
uniform vec4 uD[DROPS]; uniform vec2 uE[DROPS]; out vec2 q; flat out vec2 e;
void main(){ vec4 d = uD[gl_InstanceID]; e = uE[gl_InstanceID]; vec2 c = vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  q = c*vec2(1.15,1.2+e.x); q.y += e.x; gl_Position = vec4(d.xy+q*d.z,0.,1.); if(d.z<=0.) gl_Position = vec4(2.); }`;
const DROP = `
in vec2 q; flat in vec2 e; out vec4 o;
void main(){ vec2 p = q; float w = 1.; if(p.y>0.){ float t = p.y/(1.+e.x*2.); w = 1.-.42*t*t; p.y /= 1.+e.x*2.; } p.x /= w;
  float d = dot(p,p)+.10*sin(p.x*3.+e.y)*p.y; if(d>1.) discard; o = vec4(sqrt(1.-d)*w,0.,0.,1.); }`;

const VIEW = `
uniform sampler2D tSim, tFerns, tDrops, tNear, tWide, tGlow, tInside;
uniform vec2 uRes, uLook; uniform float uScale, uTime, uClear, uFocus, uAspect, uFlick, uLift, uDone; out vec4 o;
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }
vec3 enc(vec3 c){ c = max(c,0.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
vec2 room(vec2 p){ p = p*.93+uLook*.045; vec2 k = uAspect>1. ? vec2(1./uAspect,1.) : vec2(1.,uAspect); return clamp(p*k*.5+.5,.003,.997); }
vec3 inside(vec2 p, float l){ return lin(textureLod(tInside,room(p),l).rgb)*uFlick; }
// four taps hide the squares of a coarse mip
vec3 haze(vec2 p, float l){ float d = exp2(l)*.0016; return .25*(inside(p+vec2(d,d*.4),l)+inside(p+vec2(-d*.4,d),l)+inside(p-vec2(d,d*.4),l)+inside(p-vec2(-d*.4,d),l)); }
// how much crystal stands at a point: ribs outlast the skin between them, so the front is lace, never a line
float cover(vec2 uv, float rib){ float i = texture(tSim,uv).r; return clamp(i*1.9-.10-(1.-rib)*.75*(1.-i*.72),0.,1.); }
// condensation: two sizes of still beads, each living in its own cell
vec3 beads(vec2 p, float wet){ vec3 r = vec3(0.); float n = 30.;
  for(int i=0;i<2;i++){ float an = 1.1+float(i)*1.7; vec2 c = mat2(cos(an),sin(an),-sin(an),cos(an))*p*n+float(i)*7.3, id = floor(c), f = fract(c)-.5; vec2 h = h22(id+float(i)*31.); float k = h21(id+9.+float(i)*17.);
    float rad = (.13+.33*k*k)*smoothstep(k*.55,k*.55+.35,wet*1.15); vec2 d = f-(h-.5)*(1.-2.*rad)*.9; d.x += d.y*(k-.5)*.5; d *= 1.+.12*sin(d.x*30.+k*9.); float q = dot(d,d)/(rad*rad+1e-5);
    if(k>.30&&rad>.03&&q<1.){ vec2 dd = d/rad; r = vec3(dd.x*cos(an)+dd.y*sin(an),-dd.x*sin(an)+dd.y*cos(an),sqrt(1.-q)); } n *= .60; }
  return r; }
void main(){
  vec2 q = (gl_FragCoord.xy-.5*uRes)/uScale; q.y -= uLift; float r = length(q), aa = 1./uScale;
  vec2 nu = q/2.84+.5; float inNear = smoothstep(1.41,1.33,max(abs(q.x),abs(q.y)));
  vec4 near = inNear>0. ? texture(tNear,nu) : vec4(0.); vec4 wide = inNear<1. ? texture(tWide,q/6.8+.5) : vec4(0.);
  vec4 wall = mix(wide,near,inNear);
  vec3 stone = lin(wall.rgb/max(wall.a,.01));
  float g = inNear>0. ? lin(texture(tGlow,nu).rgb).g : 0.;
  stone += g*vec3(1.,.47,.15)*uFlick*(.30+.75*uClear)*1.5*inNear;                    // light from the room on the sash and the snow
  stone += vec3(1.,.5,.2)*.030*uClear*exp(-max(r-1.1,0.)*2.2)*uFlick;
  vec3 col = stone; float a = wall.a*inNear + (1.-inNear);
  if(a<.999 && r<1.06){
    vec2 uv = q*.5+.5; vec4 s = texture(tSim,uv); float e = 1.3/560.;
    float rib = texture(tFerns,uv).r; vec2 dr = vec2(texture(tFerns,uv+vec2(e,0)).r-rib, texture(tFerns,uv+vec2(0,e)).r-rib);
    float ice = cover(uv,rib); float e2 = 1.5/384.;
    vec2 di = vec2(cover(uv+vec2(e2,0),rib)-cover(uv-vec2(e2,0),rib),cover(uv+vec2(0,e2),rib)-cover(uv-vec2(0,e2),rib));
    // water on the bare glass
    float e3 = 1./640.; float h = texture(tDrops,uv).r;
    vec2 dh = vec2(texture(tDrops,uv+vec2(e3,0)).r-texture(tDrops,uv-vec2(e3,0)).r,texture(tDrops,uv+vec2(0,e3)).r-texture(tDrops,uv-vec2(0,e3)).r);
    vec3 b = h<.05 ? beads(q,s.g*(1.-ice)) : vec3(0.); float big = smoothstep(.03,.22,h);
    vec2 n = b.xy*.9; if(h>=.05) n = clamp(-dh*2.3,-1.,1.); float drop = max(big,step(.02,b.z)*smoothstep(0.,.35,b.z));
    // old glass is never quite flat
    vec2 wob = (vec2(vn(q*2.3+3.),vn(q*2.3+17.))-.5)*.030+(vec2(vn(q*vec2(9.,3.)),vn(q*vec2(3.,8.)+5.))-.5)*.005;
    float film = s.g*(1.-ice)*(1.-drop);
    vec2 clean = wob*mix(1.,.35,uDone); vec3 c = mix(inside(q+clean,0.), haze(q+wob,2.2), clamp(film*.9,0.,.55));
    c = c*(1.-film*.10)+vec3(.62,.72,.86)*film*.030; c *= 1.+.38*uDone; c = mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.+.10*uDone);   // the room, at last
    // a drop is a strong little lens: the room upside down, a dark rim, and the sky in its shoulder
    if(drop>0.){ float rim = dot(n,n); vec3 l = inside(q*.6-n*.55,1.2)*mix(.92,1.2,big); l *= 1.-.62*smoothstep(.45,1.,rim);
      vec3 N = normalize(vec3(n,.75)); float sp = pow(max(dot(N,normalize(vec3(-.55,.62,.75))),0.),46.); float lo = smoothstep(.2,1.,-n.y*.8+n.x*.5)*smoothstep(1.,.6,rim);
      l += vec3(1.,.98,.94)*sp*(.35+1.1*big) + vec3(.55,.68,.9)*(.04+.10*smoothstep(.2,1.,n.y)) + l*lo*mix(.35,.7,big); c = mix(c,l,drop); }
    // sky on clean glass
    float sky = smoothstep(.75,-.9,dot(q,normalize(vec2(.55,-.62)))+.18*vn(q*1.4+wob*9.)); vec3 refl = vec3(.60,.72,.90)*(.010+.075*pow(1.-sky,3.2)*smoothstep(1.,.9,r))*(1.-.45*uDone);
    c = c*.95+refl*(1.-ice);
    // ---- frost: a thin clear crystal on the glass. It mostly bends light; only ribs and rime scatter it.
    if(ice>.001){
      float body = textureLod(tFerns,uv,4.).r, thick = s.r; vec2 m = vec2(textureLod(tFerns,uv+vec2(.004,0),2.).r-textureLod(tFerns,uv-vec2(.004,0),2.).r,textureLod(tFerns,uv+vec2(0,.004),2.).r-textureLod(tFerns,uv-vec2(0,.004),2.).r);
      vec2 g = dr*1.7+m*.22; vec3 N = normalize(vec3(-g*2.2,1.));
      vec2 bend = -g*(.16+.10*thick); float blur = 1.6+3.0*thick*(.6+.4*body);
      vec3 T; T.r = inside(q+bend*.94,blur).r; T.g = inside(q+bend,blur).g; T.b = inside(q+bend*1.07,blur).b; T = mix(T,haze(q+bend,4.4),.45*thick);
      T *= vec3(.90,.965,1.)*(1.-.10*thick);
      // relief seen against the room: each blade is brighter on the side that turns to the candles, darker on the other
      float tilt = dot(g,normalize(vec2(-.35,-.9))); T *= clamp(1.+tilt*1.1,.75,1.4);
      float sky2 = max(dot(N,normalize(vec3(-.55,.62,.42))),0.); vec3 cold = vec3(.66,.80,1.);
      float rime = .10+.20*body+.42*thick*body, crest = smoothstep(.30,.85,rib);
      float dens = clamp(rime*(.35+.65*thick)+crest*(.26+.36*thick),0.,.80);
      vec3 f = mix(T,cold*(.30+.30*body+.62*sky2*(.5+.5*crest))+haze(q,5.)*vec3(.5,.34,.24),dens);
      f += vec3(1.,.97,.92)*pow(sky2,22.)*(.10+.75*crest)*.9;                                   // wet-looking glint along the ribs
      vec2 cell = floor(q*150.); float k = h21(cell), ph = k*40.+uLook.x*9.+uLook.y*7.+uTime*.35; f += vec3(1.,.98,.95)*step(.972,k)*pow(.5+.5*sin(ph),22.)*crest*smoothstep(.75,.2,length(fract(q*150.)-.5))*1.3;
      f += vec3(.8,.9,1.)*pow(max(dot(normalize(vec3(-di*1.3,.6)),normalize(vec3(-.6,.62,.55))),0.),26.)*clamp(length(di)*1.2,0.,1.)*.30*(1.-thick);      // melting film catches the sky
      c = mix(c,f,smoothstep(0.,.55,ice));
    }
    // the sash shades the pane, most from the side the light comes from
    float sh = smoothstep(1.03,.80,length(q-vec2(.050,-.060))); c *= mix(.34,1.,sh)*mix(.6,1.,smoothstep(1.02,.93,r));
    // focus: a warm line inside the sash
    c += uFocus*vec3(1.,.62,.25)*exp(-pow((r-.965)/.012,2.))*1.3;
    col = mix(c,stone,a);
  }
  vec2 v = gl_FragCoord.xy/uRes-.5; col *= 1.-.38*smoothstep(.12,.62,dot(v,v)*1.5);
  col = enc(col); col += (h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.020; o = vec4(col,1.); }`;

/* ---------- the control ---------- */

const CSS = `
.ft{position:relative;overflow:hidden;background:#a9a9a6 center/cover no-repeat;color:#040506;-webkit-user-select:none;user-select:none}
.ft canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .5s}
.ft[data-ready] canvas{opacity:1}
.ft-pane{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:50%;touch-action:pan-y;cursor:pointer;outline:none}
.ft-num{position:absolute;left:0;right:0;bottom:5%;text-align:center;font-size:clamp(20px,3.3vh,31px);font-weight:600;line-height:1.2;letter-spacing:.01em;font-variant-numeric:tabular-nums lining-nums;text-shadow:0 0 5px rgba(236,237,234,.9),0 0 9px rgba(236,237,234,.8),0 0 12px rgba(236,237,234,.9),0 0 16px rgba(236,237,234,.9),0 0 28px rgba(236,237,234,.6);pointer-events:none}
.ft-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.ft canvas{transition:none}}`;

const DROPS = 72, SIZE = 384, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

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
 * options: { value=0, max=100, indeterminate=false, label='Loading', image (what waits behind the glass; default a crown),
 *            imageAlt='', showValue=true, busyText='Thawing', doneText='Clear', touch=true, fallback }
 * api:     set(value), value, indeterminate, freeze(), warm(x, y, strength) with x and y from -1 to 1, destroy()
 * events:  progress {value}, complete, frozen
 */
export function mount(element, options = {}) {
  const o = { value: 0, max: 100, indeterminate: false, label: 'Loading', image: url('./inside.webp'), imageAlt: '', showValue: true, busyText: 'Thawing', doneText: 'Clear', touch: true, fallback: url('./still.webp'), ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const emit = (n, detail) => element.dispatchEvent(new CustomEvent(n, { detail, bubbles: true }));
  const make = (cls, attrs = {}) => { const n = document.createElement('div'); n.className = cls; for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const css = document.createElement('style'); css.textContent = CSS;
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const pane = make('ft-pane', { role: 'progressbar', 'aria-label': o.label, 'aria-valuemin': 0, 'aria-valuemax': o.max });
  const num = make('ft-num', { 'aria-hidden': 'true' }), live = make('ft-sr', { role: 'status' });
  element.classList.add('ft'); element.append(css, canvas, pane, num, live);

  let value = clamp(+o.value || 0, 0, o.max), busy = !!o.indeterminate, done = !busy && value >= o.max, dead = false, S = null;
  function describe() {
    const pct = Math.round(value / o.max * 100);
    if (busy) pane.removeAttribute('aria-valuenow'); else pane.setAttribute('aria-valuenow', Math.round(value));
    const text = busy ? o.busyText : done ? o.doneText : `${pct}%`;
    pane.setAttribute('aria-valuetext', text); num.textContent = o.showValue ? text : '';
  }
  function set(v) {
    v = clamp(+v || 0, 0, o.max); const was = done, from = value; value = v; busy = false; done = v >= o.max;
    if (v !== from) emit('progress', { value });
    if (done && !was) { live.textContent = [`${o.label}: ${o.doneText}`, o.imageAlt].filter(Boolean).join('. '); emit('complete', { value }); } else if (!done) live.textContent = '';
    if (from > 0 && v === 0) emit('frozen', {});
    describe(); S?.wake();
  }
  const api = {
    set, get value() { return value; }, set value(v) { set(v); },
    get indeterminate() { return busy; }, set indeterminate(b) { busy = !!b; if (busy) { done = false; live.textContent = ''; } describe(); S?.wake(); },
    freeze() { set(0); }, warm(x = 0, y = 0, k = 1) { S?.warm(x, y, k); },
    destroy() { dead = true; S?.destroy(); [css, canvas, pane, num, live].forEach(n => n.remove()); element.classList.remove('ft'); element.removeAttribute('data-ready'); element.style.backgroundImage = ''; },
  };
  const plain = why => { console.warn('frost-thaw: showing the still.', why); if (!dead) element.style.backgroundImage = `url("${o.fallback}")`; };
  describe();
  const names = [url('./ferns.webp'), url('./near.webp'), url('./wide.webp'), url('./glow.webp'), o.image];
  api.ready = Promise.all(names.map(picture)).then(p => { if (!dead) { S = build(p); element.setAttribute('data-ready', ''); } }).catch(plain);
  return api;

  function build(pics) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('WebGL2 float targets missing');
    let G; const aspect = pics[4].naturalWidth / pics[4].naturalHeight;
    function make() {
      G = { vao: gl.createVertexArray(), sim: program(gl, SIM), drop: program(gl, DROP, DROP_VERT.replaceAll('DROPS', DROPS)), view: program(gl, VIEW),
        a: target(gl, SIZE), b: target(gl, SIZE), d: target(gl, 768), tex: pics.map((p, i) => texture(gl, p, i === 1 || i === 2)) };
      // start already frozen, or already clear
      gl.bindFramebuffer(gl.FRAMEBUFFER, G.a.fbo); gl.clearColor(busy ? 1 : value >= o.max ? 0 : 1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    }
    make();
    let W = 1, H = 1, scale = 1, lift = 0; const pace = pacer();
    function resize() {
      const w = Math.max(1, element.clientWidth), h = Math.max(1, element.clientHeight), dpr = pace.ratio(w, h);
      W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr);
      const s = Math.min(h * .258, w * .312); scale = s * dpr; lift = o.showValue ? .085 : 0;
      pane.style.width = pane.style.height = `${s * 2}px`; pane.style.marginTop = `${-lift * s}px`;
      num.style.top = `${h / 2 + s * (1.525 - lift)}px`;
    }
    const bind = (prog, list) => { gl.useProgram(prog.p); list.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u[n], i); }); return prog.u; };

    /* ---- drops: born at the melting line, sit until heavy, then slip in fits and starts */
    const drops = [], dBuf = new Float32Array(DROPS * 4), eBuf = new Float32Array(DROPS * 2);
    function bead(x, y, r) { if (Math.hypot(x, y) > .93) return; if (drops.length >= DROPS) { const i = drops.findIndex(d => d.r < .012); if (i < 0) return; drops.splice(i, 1); } drops.push({ x, y, r, v: 0, s: 0, age: 0, p: Math.random() * 9, hold: .2 + Math.random() * .9, left: 0 }); }
    function fall(dt) {
      for (const d of drops) {
        d.age += dt;
        if (d.r > (!busy && frost.shown > .97 ? .013 : .024)) { d.hold -= dt * (d.r / .028); if (d.hold < 0) { const go = clamp((d.r - .019) * 26, !busy && frost.shown > .97 ? .5 : .08, .95); d.v += (go - d.v) * Math.min(1, dt * 6); if (Math.random() < dt * 1.1) { d.hold = .15 + Math.random() * .7; } } else d.v *= Math.exp(-dt * 9); }
        else d.v *= Math.exp(-dt * 7);
        if (d.v > .004) {
          const m = d.v * dt; d.y -= m; d.x += Math.sin(d.y * 17 + d.p) * m * .22 + Math.sin(d.y * 41 + d.p * 3) * m * .12; d.left += m;
          if (d.left > .045 + d.p * .006) { d.left = 0; const r = d.r * (.16 + Math.random() * .2); bead(d.x + (Math.random() - .5) * d.r * .7, d.y + d.r * 1.8, r); d.r *= .991; }
        }
        d.s += (clamp(d.v * 1.5, 0, 1.1) - d.s) * Math.min(1, dt * 8);
      }
      // touching drops become one, keeping their volume
      for (let i = 0; i < drops.length; i++) for (let j = drops.length - 1; j > i; j--) { const a = drops[i], b = drops[j]; if (Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * .82 && (a.age > .5 || b.age > .5) && (a.v > .01 || b.v > .01 || a.r > .016 && b.r > .016)) { const big = a.r > b.r ? a : b; big.r = Math.min(.058, Math.cbrt(a.r ** 3 + b.r ** 3)); big.hold = Math.min(big.hold, .1); big.v = Math.max(a.v, b.v) * .8; big.age = 1; if (big === b) drops[i] = b; drops.splice(j, 1); } }
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; if (d.r < .012) d.r -= dt * .0009; if (d.y < 0 && Math.hypot(d.x, d.y) > .95) d.r -= dt * .05; if (frost.shown < .02 && !busy) d.r -= dt * .0016; if (!busy && frost.shown > .97) { if (d.r > .013) d.hold = Math.min(d.hold, .25); if (d.y > -.62) d.r -= dt * (d.r > .013 ? .0012 : .006); } if (d.r < .0035) drops.splice(i, 1); }
    }

    /* ---- state */
    const frost = { shown: busy ? .3 : value / o.max, v: 0 }, hand = { x: 0, y: 0, on: 0, press: 0, px: 0, py: 0 }, look = { x: 0, y: 0, tx: 0, ty: 0 };
    let time = 0, head = 0, focus = 0, born = 0, carry = 0, still = 0, clear = frost.shown, reward = done ? 1 : 0;
    function simulate(dt) {
      const goal = busy ? .3 : value / o.max;
      // progress eases with a little weight; freezing is let go at once so the ferns set the pace
      frost.v += (30 * (goal - frost.shown) - 11 * frost.v) * dt; const before = frost.shown; frost.shown = clamp(frost.shown + frost.v * dt, 0, 1);
      if (busy) head = (head + dt * (calm.matches ? .35 : .95)) % 6.28318;
      const rate = Math.max(0, frost.shown - before) / dt * 90 + (busy ? 3 : 0) + (hand.on * hand.press > .3 ? 5 : 0) + (frost.shown > .05 && frost.shown < 1 && !done ? 2.2 : 0);
      born += Math.min(rate, 26) * dt * (calm.matches ? .4 : 1);
      while (born > 1) { born--; const warm = hand.on * hand.press > .3 && Math.random() < .8;
        if (warm) { const a = Math.random() * 6.28; bead(hand.x + Math.cos(a) * .10, hand.y + Math.sin(a) * .10 - .02, .010 + Math.random() * .024); }
        else { const a = busy ? head - .6 - Math.random() * 1.2 : Math.random() * 6.28, e = busy ? Math.random() * .3 : clamp((frost.shown * 1.18 - .1) / .8, .02, 1), rr = clamp(Math.sqrt(1 - e) + (busy ? 0 : Math.random() * .12), .02, .92); bead(Math.sin(a) * rr, Math.cos(a) * rr, .008 + Math.random() ** 1.8 * .040); } }
      fall(dt);
      gl.disable(gl.BLEND);
      if (drops.length || still < 2) {
        still = drops.length ? 0 : still + 1; dBuf.fill(0); drops.forEach((d, i) => { dBuf.set([d.x, d.y, d.r * Math.min(1, d.age * 5), 0], i * 4); eBuf.set([d.s, d.p], i * 2); });
        gl.bindFramebuffer(gl.FRAMEBUFFER, G.d.fbo); gl.viewport(0, 0, 768, 768); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(G.drop.p); gl.uniform4fv(G.drop.u['uD[0]'], dBuf); gl.uniform2fv(G.drop.u['uE[0]'], eBuf); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, drops.length); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
      }
      const u = bind(G.sim, [['tSim', G.a.tex], ['tFerns', G.tex[0]], ['tDrops', G.d.tex]]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, G.b.fbo); gl.viewport(0, 0, SIZE, SIZE);
      gl.uniform1f(u.uProgress, frost.shown); gl.uniform1f(u.uBusy, +busy); gl.uniform1f(u.uHead, head); gl.uniform1f(u.uSize, SIZE); gl.uniform1f(u.uDt, dt); gl.uniform4f(u.uHand, hand.x, hand.y, .10 + .05 * hand.press, hand.on * (.35 + 1.9 * hand.press));
      gl.drawArrays(gl.TRIANGLES, 0, 3); [G.a, G.b] = [G.b, G.a];
    }
    function step(dt) {
      gl.bindVertexArray(G.vao); time += dt; carry = Math.min(carry + dt, 1 / 20); while (carry >= 1 / 120) { const s = Math.min(carry, 1 / 60); simulate(s); carry -= s; }
      look.x += (look.tx - look.x) * Math.min(1, dt * 5); look.y += (look.ty - look.y) * Math.min(1, dt * 5);
      focus += ((pane.matches(':focus-visible') ? 1 : 0) - focus) * Math.min(1, dt * 12); clear += ((busy ? .4 : frost.shown) - clear) * Math.min(1, dt * 2); reward += ((!busy && frost.shown > .985 ? 1 : 0) - reward) * Math.min(1, dt * 1.6);
      const n = Math.sin(time * 7.3) * .4 + Math.sin(time * 11.9 + 1) * .3 + Math.sin(time * 3.1) * .5, flick = calm.matches ? 1 : 1 + n * .028;
      const u = bind(G.view, [['tSim', G.a.tex], ['tDrops', G.d.tex], ['tFerns', G.tex[0]], ['tNear', G.tex[1]], ['tWide', G.tex[2]], ['tGlow', G.tex[3]], ['tInside', G.tex[4]]]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uLook, look.x, look.y); gl.uniform1f(u.uScale, scale); gl.uniform1f(u.uTime, calm.matches ? 0 : time); gl.uniform1f(u.uClear, clear); gl.uniform1f(u.uFocus, focus); gl.uniform1f(u.uAspect, aspect); gl.uniform1f(u.uFlick, flick); gl.uniform1f(u.uLift, lift); gl.uniform1f(u.uDone, reward);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /* ---- a hand on the glass */
    const at = e => { const b = pane.getBoundingClientRect(); return [((e.clientX - b.left) / b.width * 2 - 1), 1 - (e.clientY - b.top) / b.height * 2]; };
    const on = [];
    const listen = (n, t, f) => { n.addEventListener(t, f); on.push(() => n.removeEventListener(t, f)); };
    listen(element, 'pointermove', e => { const [x, y] = at(e); look.tx = calm.matches ? 0 : clamp(x / 2, -1, 1); look.ty = calm.matches ? 0 : clamp(y / 2, -1, 1); hand.x = x; hand.y = y; hand.on = o.touch && Math.hypot(x, y) < 1 ? 1 : 0; });
    listen(pane, 'pointerdown', e => { const [x, y] = at(e); hand.x = x; hand.y = y; hand.press = 1; hand.on = +o.touch; try { pane.setPointerCapture(e.pointerId); } catch {} });
    const up = e => { hand.press = 0; if (e.pointerType !== 'mouse') hand.on = 0; };
    listen(pane, 'pointerup', up); listen(pane, 'pointercancel', up); listen(element, 'pointerleave', () => { hand.on = hand.press = 0; look.tx = look.ty = 0; });

    /* ---- run only while seen; half rate once nothing moves; give up pixels while it moves when frames run slow */
    let raf = 0, last = 0, seen = true, held = false;
    function frame(now) {
      raf = requestAnimationFrame(frame); const quiet = !busy && !hand.press && Math.abs(frost.v) < 1e-3 && Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) < .02 && now - moved > 1300; if (quiet && !pace.due(now)) return; // work in progress comes in steps, so it rests only a second after the last one
      const raw = last ? (now - last) / 1000 : 1 / 60; last = now;
      if (pace.tick(raw, !quiet)) resize();
      step(Math.min(raw, .05));
    }
    let moved = performance.now();
    function wake() { moved = performance.now(); const go = seen && !document.hidden && !dead && !held && !gl.isContextLost(); if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    const ro = new ResizeObserver(() => { resize(); if (!raf && !gl.isContextLost()) step(0); }), io = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; wake(); });
    listen(document, 'visibilitychange', wake); listen(canvas, 'webglcontextlost', e => { e.preventDefault(); canvas.style.opacity = 0; element.style.backgroundImage = `url("${o.fallback}")`; wake(); }); listen(canvas, 'webglcontextrestored', () => { gl.getExtension('EXT_color_buffer_float'); make(); still = 0; resize(); canvas.style.opacity = ''; element.style.backgroundImage = ''; wake(); });
    resize(); ro.observe(element); io.observe(element); wake();
    api.advance = s => { held = true; wake(); for (let i = Math.max(1, Math.round(s * 60)); i--;) { if (i) { gl.bindVertexArray(G.vao); time += 1 / 60; simulate(1 / 60); clear += ((busy ? .4 : frost.shown) - clear) / 30; reward += ((!busy && frost.shown > .985 ? 1 : 0) - reward) / 38; } else step(1 / 60); } };
    api.resume = () => { held = false; wake(); };
    return { wake, warm(x, y, k) { Object.assign(hand, { x, y, on: k > 0 ? 1 : 0, press: clamp(k, 0, 1) }); },
      destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); on.forEach(f => f()); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
  }
}
