/**
 * Espresso pour: a loader. Coffee streams from a steel spout into a clear glass cup and rises with
 * your progress. At 100 the stream thins, the last drops fall, the crema settles and steam curls.
 *
 *   const cup = mount(element, { label: 'Loading your order' });
 *   cup.set(.4);                                   // 0 to 1, whenever you know more
 *   element.addEventListener('espresso-pour:done', () => {});   // after the last drop has settled
 *   cup.again(); cup.destroy();
 *
 * How it works, the parts that matter:
 *  1. The cup was path traced three times by the same camera and sun: empty, full of coffee, and full
 *     of white foam. All three are stored as light. Nothing is drawn on top to look like glass.
 *  2. A fourth picture says, for every pixel, how high up the inside wall you are looking once the glass
 *     has bent your view. Below the level use the coffee photograph, above it the empty one.
 *  3. The shadow on the counter is cut the same way: sunlight that crossed the cup above the coffee
 *     keeps its bright glass pattern, sunlight that crossed below it is gone.
 *  4. The crema is the white foam photograph, tinted by a flow pattern. The light on it is real.
 * One pass, plain WebGL2, no library.
 *
 *   edge: 'fade' dissolves the photograph into the page. Its colours are photographed, so there is no stage colour: it suits pages close in tone to the picture.
 */
import { soft } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* Shared with the bake, in centimetres. z is up. */
const EL = 17 * Math.PI / 180, EYE = [0, -44 * Math.cos(EL), 4.3 + 44 * Math.sin(EL)], AT = [.35, 0, 4.3], FOV = 19.5 * Math.PI / 180, ASPECT = 4 / 3;
const CROP = [.16, .02, .80, .80], BOTTOM = .98, FULL = 4.75, SPOUT = 9.02, MAX = 3.0;
const FIT = [-2.8192, 16.1723, -29.9726], RESID = 2.171;      // height up the inside wall: a simple curve, the picture holds the rest

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; uniform vec4 uView; void main(){ vUv=mix(uView.xy,uView.zw,p*.5+.5); gl_Position=vec4(p,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag;
uniform sampler2D tEmpty,tCoffee,tCrema,tData,tFoot;
uniform vec3 uEye,uR,uU,uF; uniform vec2 uTan; uniform vec3 uFit;
uniform float uTime,uLevel,uFoam,uFlow,uHead,uTail,uSwirl,uFocus,uSteam,uFade,uTilt,uBead,uCalm; uniform vec4 uDrop[3]; uniform vec4 uRing[4]; uniform vec4 uAir;
const vec4 CROP=vec4(${CROP.map(x => x.toFixed(3))}); const vec3 SUN=vec3(.5836,.5648,.5836);
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float f2(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n2(p); p=mat2(.8,.6,-.6,.8)*p*2.03+3.1; a*=.5; } return s; }
float cells(vec2 p,out float id){ vec2 i=floor(p),f=fract(p); float d=9.; id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),o=vec2(h2(i+g),h2(i+g+57.)); float k=length(g+o-f)/(.35+.65*h2(i+g+9.)); if(k<d){ d=k; id=h2(i+g+21.); } } return d; }
vec3 light(sampler2D t,vec2 u){ return pow(texture(t,u).rgb,vec3(2.2))*${MAX.toFixed(2)}; }
/* the empty scene; it goes on below the photograph for tall screens, and the soft wall is read softly */
vec3 plate(vec2 u){ if(u.y<.004){ vec3 f=light(tFoot,vec2((u.x-CROP.x)/(CROP.z-CROP.x),1.+u.y/.34)); return u.y<0.?f:mix(f,light(tEmpty,u),u.y/.004); } float w=smoothstep(.722,.745,u.y)*smoothstep(.075,.11,abs(u.x-.482)); return pow(textureLod(tEmpty,u,w*3.4).rgb,vec3(2.2))*${MAX.toFixed(2)}; }
vec2 inCrop(vec2 u){ return (u-CROP.xy)/(CROP.zw-CROP.xy); }
vec2 project(vec3 P){ vec3 v=P-uEye; float z=dot(v,uF); return vec2(dot(v,uR),dot(v,uU))/z/uTan*.5+.5; }
float inner(float z){ float r=2.12+.88*pow(max(0.,(z-1.)/5.6),.8); if(z<1.72){ float k=clamp((1.72-z)/.72,0.,1.); r=2.254-.9+.9*sqrt(1.-k*k); } return r; }
/* the look of the foam: hazel, with darker streaks drawn out by the flow */
vec4 foam(vec2 p,float seed){ float r=length(p);
  vec2 w=vec2(f2(p*1.1+seed),f2(p*1.1+seed+7.7))-.5; vec2 e=p/(r+.35), q=p+w*1.5; q=vec2(dot(q,vec2(-e.y,e.x))*.45+atan(p.y,p.x)*0.,dot(q,e))*.55+q*.62;
  float a=f2(q*vec2(1.7,1.7)+seed*3.), b=f2(q*6.2+w*5.+seed), fleck=smoothstep(.46,.70,a*.55+b*.50), pale=smoothstep(.56,.36,a);
  vec3 c=mix(vec3(.42,.170,.050),vec3(.63,.325,.125),pale); c=mix(c,vec3(.215,.068,.016),fleck*.62); return vec4(c,b); }
vec3 crema(vec2 p,out float rough){
  float r=length(p), spin=uSwirl*(.55+1.5*exp(-r*.9)); vec3 c=vec3(0.); float h=0.;
  // two copies of the pattern take turns, so it can be dragged round for ever and never tears
  for(int k=0;k<2;k++){ float ph=fract(uSwirl*.42+float(k)*.5), cyc=floor(uSwirl*.42+float(k)*.5), a=(ph-.5)*2.6*exp(-r*.55)+cyc*.7; vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p; q*=1.-.22*(ph-.5)*exp(-r*.35);
    vec4 f=foam(q,cyc*3.17+float(k)*11.); float w=1.-abs(2.*ph-1.); c+=f.rgb*w; h+=f.a*w; }
  float id; float d=cells(p*9.,id); float edge=smoothstep(.72,1.,r/inner(uLevel)); float bub=step(1.-.10-.55*edge,id)*smoothstep(.62,.45,d); c=mix(c,vec3(.80,.52,.25),bub*.45*smoothstep(.25,.5,d)); c*=1.-.35*bub*smoothstep(.3,.0,d);
  d=cells(p*24.,id); c*=1.+.22*(smoothstep(.55,.35,d)-.45)*(.4+.6*id); rough=h; return c; }
vec3 aces(vec3 c){ return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); }
void main(){
  vec3 col=plate(vUv); vec2 k=inCrop(vUv); bool near=all(greaterThan(k,vec2(.004)))&&all(lessThan(k,vec2(.996)));
  vec2 f=(vUv*2.-1.)*uTan; vec3 d=normalize(uF+uR*f.x+uU*f.y); vec3 glare=vec3(0.); float px=length(uEye)*uTan.y*2./float(textureSize(tEmpty,0).y); vec3 S=normalize(vec3(SUN.xy,0.));
  vec3 mid=uEye+d*(-uEye.y/d.y);                       // where this ray crosses the middle of the cup
  if(near){
    vec3 C=light(tCoffee,k); vec4 D=texture(tData,k);
    float h=(D.r-.5)*${RESID.toFixed(3)}+uFit.x+uFit.y*vUv.y+uFit.z*(vUv.x-.4765)*(vUv.x-.4765), side=smoothstep(.35,.65,D.g);
    // sunlight on the counter: how high did it cross the cup?
    vec3 G=uEye+d*(-uEye.z/d.z); float back=dot(G,-S)*.7186+.12; float shade=smoothstep(uLevel+.22,uLevel-.22,back)*smoothstep(${BOTTOM.toFixed(2)},1.35,uLevel);
    float wall=smoothstep(3.35,3.05,abs(mid.x))*smoothstep(1.0,1.5,mid.z), rim=smoothstep(0.,.10,k.x)*smoothstep(0.,.05,k.y);   // the wall above the level is still empty, and the crop has soft edges
    col=mix(col,C,shade*(1.-side)*(1.-wall)*rim);
    float lev=uLevel+uTilt*mid.x*.05+.012*sin(mid.x*3.+uTime*5.)*uFlow; bool wet=uLevel>${(BOTTOM + .015).toFixed(3)};
    // the surface: a disc at the level, lit by the foam photograph taken at the full mark
    vec3 T=uEye+d*((lev-uEye.z)/d.z); float R=inner(uLevel), r=length(T.xy), below=side*smoothstep(lev+px*1.2,lev-px*1.2,h);
    glare=max(C-vec3(.030,.016,.010),0.)*side*smoothstep(4.7,4.5,h);
    if(wet){
      float on=smoothstep(R+.03,R-.03,r); if(h<lev+.5&&side>.5&&T.y<0.) on=max(on,smoothstep(R*1.14,R*1.12,r)*smoothstep(lev+.35,lev+.0,h)); on*=1.-below;
      if(on>0.){
        vec2 p=T.xy; vec2 g=vec2(0.);
        for(int i=0;i<4;i++){ float age=uRing[i].z; if(uRing[i].w<=0.) continue; vec2 v=p-uRing[i].xy; float l=length(v)+1e-3, front=age*5.2; float a=uRing[i].w*exp(-age*1.9)*exp(-pow((l-front)*1.3,2.))*smoothstep(0.,.1,age); g+=v/l*a*cos((l-front)*7.); }
        float hit=uFlow*step(uTail,lev+.01)*step(uHead,lev+.05); float l=length(p); g+=p/(l+.05)*hit*.30*sin(l*8.5-uTime*17.)*exp(-l*1.25);
        float ro; vec3 alb=crema(p*(1.+.0*l)+g*.10,ro); alb=mix(vec3(.060,.0165,.005),alb,smoothstep(.0,.55,uFoam)*mix(1.,smoothstep(.12,.42,l+.12*ro),hit*.85));
        vec2 u=inCrop(project(vec3((p+g*.05)*(inner(${FULL.toFixed(2)})/R)*.985,${FULL.toFixed(2)}))); vec3 K=light(tCrema,u)*1.18;
        vec3 s=alb*K*(1.+.9*dot(g,S.xy));
        s+=vec3(.55,.62,.70)*(.030+.10*smoothstep(.2,1.2,p.y/R))*(1.+1.6*g.y)*(1.-.35*ro);                      // a wet surface, seen low: the window in it
        s*=1.-.20*smoothstep(R-.22,R,l);                                               // where it climbs the glass
        // the stream stands in the sun
        float along=dot(p,-S.xy), off=abs(dot(p,vec2(-S.y,S.x))); s*=1.-.45*hit*smoothstep(.15,.07,off)*smoothstep(0.,.15,along);
        col=mix(col,s+glare*.8,on); }
      // through the side: coffee below, foam above, and foam still falling between them
      if(below>0.){ float depth=lev-h, ang=asin(clamp(mid.x/3.1,-1.,1.))*4.8; float fall=f2(vec2(ang*2.2,h*1.3+uTime*.32*uFlow+uSwirl*.6)), t=uFoam*(.52+.16*n2(vec2(ang*.9,3.)));
        float band=smoothstep(t+.10,t-.05,depth), veil=smoothstep(t+1.9*uFoam*(.4+fall),t*.8,depth)*(.25+.6*fall);
        vec3 K=light(tCrema,k); float id; float c=cells(vec2(ang*7.,h*9.),id); vec3 tint=mix(vec3(.50,.245,.080),vec3(.61,.325,.115),smoothstep(t,0.,depth))*(1.-.22*smoothstep(.5,.1,c)*id);
        vec3 b=C*vec3(1.12,1.,.92)+vec3(.030,.008,.0015)*smoothstep(3.4,0.,depth)*side; b=mix(b,K*vec3(.23,.082,.021),veil*.8); b=mix(b,K*tint+glare*.5,band);
        b*=1.-.35*smoothstep(.05,0.,depth); col=mix(col,b,below); }
    }
  }
  // the stream. A thread of coffee: narrow, quick, lit from behind
  float Z=mid.z, X=mid.x; float veilG=step(Z,6.2)*.0;
  if(abs(X)<1.&&Z<${(SPOUT + .3).toFixed(2)}&&Z>uLevel-.05){
    float drop_=${SPOUT.toFixed(2)}-Z, neck=.30*exp(-drop_*2.6)+.115*pow(1.+drop_*.55,-.32); float pulse=.012*sin(Z*4.3+uTime*21.)+.010*sin(Z*9.7+uTime*33.);
    float r=(neck+pulse*smoothstep(.4,2.,drop_))*sqrt(max(uFlow,0.)), c=.022*sin(uTime*1.7+Z*.5)*drop_*.35; float on=step(uTail,uHead)*0.+smoothstep(uTail+.12,uTail-.02,Z)*smoothstep(uHead-.10,uHead+.05,Z);
    if(uTail<${(SPOUT - .02).toFixed(2)}) r*=smoothstep(uTail+.05,uTail-.9,Z); r*=mix(.6,1.,smoothstep(uHead,uHead+.5,Z));
    float x=(X-c)/max(r,1e-3), a=smoothstep(r+px*.8,r-px*.8,abs(X-c))*on*step(.02,uFlow);
    for(int i=0;i<3;i++) if(uDrop[i].w>0.){ vec2 q=vec2(X-uDrop[i].x,Z-uDrop[i].y); q.y*=q.y>0.?.62:1.; float b=smoothstep(uDrop[i].z+px*.8,uDrop[i].z-px*.8,length(q)); if(b>a){ a=b; x=q.x/uDrop[i].z; } }
    // the drop that never quite leaves
    { vec2 q=vec2(X,Z-(${(SPOUT + .03).toFixed(2)}-.03-uBead*.10)); q.y*=.80; float rr=.11+.07*uBead; float b=smoothstep(rr+px,rr-px,length(q))*step(Z,${(SPOUT + .02).toFixed(2)})*step(.01,uBead); if(b>a){ a=b*.96; x=q.x/rr*.9; } }
    if(a>0.){ x=clamp(x,-1.,1.); float nz=sqrt(1.-x*x); float run=n2(vec2(x*2.2,Z*2.4+uTime*24.));
      vec3 s=mix(vec3(.060,.014,.003),vec3(.42,.165,.040),pow(nz,1.5)*(.55+.5*run)); s+=vec3(1.5,.86,.36)*smoothstep(.45,.80,x)*smoothstep(1.02,.86,x)*(.55+.6*run); s+=vec3(.75,.85,1.)*smoothstep(-.25,-.5,x)*smoothstep(-.85,-.6,x)*.34*(.4+run);
      float glass=smoothstep(5.75,5.60,Z-(3./44.)*.0); s=mix(s,s*.9+glare,glass); float rim=smoothstep(.14,.05,abs(Z-5.67)); col=mix(col,s,a*(1.-.45*rim)); }
  }
  // steam: thin sheets of it, folded over, only as bright as the sun behind makes them
  if(uSteam>.001&&Z>uLevel-.2){
    vec2 q=vec2(X,Z-uLevel); vec2 v=vUv-uAir.xy; q+=uAir.zw*exp(-dot(v,v)*60.)*3.; float up=q.y; q.x+=.35*sin(up*.7-uTime*.5)*smoothstep(0.,4.,up);
    vec2 w=vec2(f2(q*vec2(.55,.34)+vec2(0.,-uTime*.20)),f2(q*vec2(.55,.34)+vec2(9.,-uTime*.17)))-.5; vec2 s=q+w*vec2(3.0,2.2);
    float a=f2(s*vec2(.62,.24)+vec2(3.,-uTime*.30)), b=f2(s*vec2(1.5,.50)+vec2(7.,-uTime*.46)); float sheet=pow(clamp(1.-abs(a-.5)*5.5,0.,1.),2.2)*(.35+.9*b)+.25*smoothstep(.45,.8,b);
    float wide=1.7+up*.34; float m=smoothstep(wide,wide*.25,abs(q.x))*smoothstep(-.1,1.5,up)*smoothstep(8.6,3.0,up); col=mix(col,vec3(1.02,.99,.95),clamp(sheet*m*uSteam*.62,0.,.66)); }
  // keyboard focus: a ring of warm light on the counter
  if(uFocus>.001){ vec3 G=uEye+d*(-uEye.z/d.z); float r=length(G.xy); vec4 D=near?texture(tData,k):vec4(0.); float free=1.-smoothstep(.2,.5,D.g); free*=step(vUv.y,.40); col=mix(col,vec3(.055,.10,.15),uFocus*free*smoothstep(.10,.05,abs(r-3.75))); }
  col=mix(col,plate(vUv),uFade);
  vec2 q=(vUv-vec2(.48,.50))*vec2(1.25,1.); col*=1.-.50*smoothstep(.30,.95,length(q));
  col=pow(aces(col*.86),vec3(1./2.2)); col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,1.07);
  col+=(h2(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022; frag=vec4(col,1.);
}`;

const CSS = `
.ep{position:relative;overflow:hidden;background:#8f9da3 center/cover no-repeat;-webkit-user-select:none;user-select:none}
.ep canvas,.ep-full{position:absolute;inset:0;width:100%;height:100%;display:block}
.ep-full{background:center/cover no-repeat;transition:clip-path .5s}
.ep-bar{position:absolute;inset:0;pointer-events:none}
.ep-again{position:absolute;left:0;top:0;padding:0;border:0;background:none;cursor:pointer;outline:0;border-radius:40px;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.ep-again[hidden]{display:none}.ep.flat .ep-again{left:28%;top:18%;width:44%;height:64%}.ep.flat .ep-again:focus-visible{outline:3px solid #14283a}
.ep-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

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
 * options: { value=0, label='Loading', ready='Ready', again: '' (a label turns the finished cup into a button) }
 * events:  espresso-pour:done, espresso-pour:again
 */
export function mount(element, options = {}) {
  const o = { value: 0, label: 'Loading', ready: 'Ready', again: '', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  const edge = soft(element, o.edge === 'fade', { solid: .6 }); element.classList.add('ep'); const css = make('style', ''); css.textContent = CSS;
  const bar = make('div', 'ep-bar'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', o.label); bar.setAttribute('aria-valuemin', 0); bar.setAttribute('aria-valuemax', 100);
  const btn = make('button', 'ep-again'); btn.type = 'button'; btn.hidden = true; btn.setAttribute('aria-label', o.again); const live = make('div', 'ep-sr'); live.setAttribute('role', 'status');
  element.append(css, bar, btn, live);
  const emit = n => element.dispatchEvent(new CustomEvent(`espresso-pour:${n}`, { bubbles: true }));

  let value = 0, dead = false, done = false, stage = null, poured = () => {}, moved = () => {};
  function set(v) { v = clamp(+v || 0); if (dead) return; if (v < value - .001) { done = false; btn.hidden = true; live.textContent = ''; poured(); } value = v; const pc = Math.round(v * 100); bar.setAttribute('aria-valuenow', pc); moved(); }
  function finish() { if (done || dead) return; done = true; live.textContent = o.ready; if (o.again) btn.hidden = false; element.dataset.state = 'done'; emit('done'); }
  function again() { if (dead) return; const had = document.activeElement === btn; delete element.dataset.state; set(0); emit('again'); if (had) { element.tabIndex = -1; element.style.outline = 'none'; element.focus({ preventScroll: true }); } }
  on(btn, 'click', again);
  const api = { set, again, get value() { return value; }, get done() { return done; }, destroy() { edge.off(); dead = true; ac.abort(); stage?.destroy(); [css, bar, btn, live].forEach(n => n.remove()); element.classList.remove('ep', 'flat'); element.style.backgroundImage = ''; element.style.outline = ''; delete element.dataset.state; delete element.dataset.ready; } };

  function flat() { // two photographs, one uncovered from the bottom up
    element.classList.add('flat'); edge.picture(element); element.style.backgroundImage = `url("${url('rest.webp')}")`; const full = make('div', 'ep-full'); full.style.backgroundImage = `url("${url('done.webp')}")`; element.insertBefore(full, bar); let t = 0;
    moved = () => { full.style.clipPath = value >= 1 ? 'inset(0)' : `inset(${72 - value * 30}% 0 0 0)`; clearTimeout(t); if (value >= 1) t = setTimeout(finish, 600); }; moved(); return { destroy() { clearTimeout(t); full.remove(); } };
  }
  try { stage = build(); } catch (e) { console.warn('espresso-pour: no WebGL, showing photographs', e); stage = flat(); }
  set(o.value); return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    canvas.style.cssText = 'opacity:0;transition:opacity .4s'; element.insertBefore(canvas, bar); edge.picture(canvas);
    let U, prog; const NAMES = ['Empty', 'Coffee', 'Crema', 'Data', 'Foot'], imgs = []; let waiting = NAMES.length, up = false;
    function setup() {
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      const c = {}; U = (n, ...v) => { const k = c[n] ??= gl.getUniformLocation(prog, n); if (k) gl[`uniform${v.length}f`](k, ...v); U.loc = k; };
      const sub = (a, b) => a.map((x, i) => x - b[i]), nrm = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const F = nrm(sub(AT, EYE)), R = nrm(cross(F, [0, 0, 1])), Up = cross(R, F); U('uEye', ...EYE); U('uF', ...F); U('uR', ...R); U('uU', ...Up); U('uTan', Math.tan(FOV / 2) * ASPECT, Math.tan(FOV / 2)); U('uFit', ...FIT);
      NAMES.forEach((n, i) => { gl.uniform1i(gl.getUniformLocation(prog, 't' + n), i); if (imgs[i]) upload(i); });
    }
    function upload(i) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgs[i]);
      const mip = i < 2; if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
    setup();
    NAMES.forEach((n, i) => { const im = new Image(); im.onload = () => { if (dead) return; imgs[i] = im; upload(i); if (!--waiting) ready(); }; im.onerror = () => { if (!dead && stage) { stage.destroy(); stage = flat(); } }; im.src = url(n.toLowerCase() + '.webp'); });

    /* ---- framing: cover, held on the cup, and never closer than the cup and spout need ---- */
    const pace = pacer(); let vw = 1, vh = 1, view = [0, 0, 1, 1];
    function resize() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * dpr | 0); canvas.height = Math.max(1, vh * dpr | 0); gl.viewport(0, 0, canvas.width, canvas.height);
      const a = vw / vh / ASPECT; let w = a < 1 ? a : 1, h = a < 1 ? 1 : 1 / a; if (h < .74) { w *= .74 / h; h = .74; } if (w < .47) { const z = Math.min(1.34, .47 / w); w *= z; h *= z; }
      const cx = w < .62 ? .518 : w > 1 ? .5 : clamp(a < 1 ? .495 : .5, w / 2, 1 - w / 2), cy = h > 1 ? 1 - h / 2 : clamp(.53, h / 2, 1 - h / 2); view = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
      const X = u => (u - view[0]) / w * vw, Y = v => (1 - (v - view[1]) / h) * vh; Object.assign(btn.style, { left: `${X(.32)}px`, top: `${Y(.74)}px`, width: `${X(.74) - X(.32)}px`, height: `${Y(.17) - Y(.74)}px` });
    }

    /* ---- the pour ---- */
    let t = 0, level = 0, foam = 0, flow = 0, head = SPOUT, tail = SPOUT, hv = 0, tv = 0, swirl = 0, spin = 0, steam = 0, fade = 0, tilt = 0, tiltV = 0, focus = 0, bead = .3, phase = 'wait', clock = 0, idle = 0, lastV = 0, ringN = 0; const air = [.5, .6, 0, 0], drops = [0, 1, 2].map(() => ({ on: 0, y: 0, v: 0, r: .15, x: 0 })), rings = [0, 1, 2, 3].map(() => [0, 0, 9, 0]), G = 260;
    const splash = (a, x = 0) => { rings[ringN = (ringN + 1) % 4] = [x, 0, 0, a]; };
    poured = () => { fade = level > .02 ? .001 : 0; if (!fade) phase = 'wait'; clock = 0; };
    function step(dt) {
      t += dt; clock += dt; idle = value === lastV ? idle + dt : 0; lastV = value; const slow = calm.matches;
      if (fade > 0 && phase !== 'fresh') { fade = Math.min(1, fade + dt * 2.6); if (fade === 1) { level = foam = steam = swirl = 0; drops.forEach(d => d.on = 0); rings.forEach(r => r[3] = 0); flow = 0; phase = 'fresh'; bead = .2; } }
      else if (phase === 'fresh') { fade = 0; phase = 'wait'; clock = 0; }
      if (phase === 'wait' && (value > 0) && clock > .15 && !fade) { phase = 'pour'; clock = 0; head = SPOUT; tail = SPOUT; hv = 20; flow = .3; if (slow) head = 0; }
      const top = BOTTOM + level * (FULL - BOTTOM);
      if (phase === 'pour') {
        if (head > top) { hv += G * dt; head -= hv * dt; if (head <= top) { head = 0; splash(.8); } } else head = 0;
        const want = idle > 2.2 ? .42 : 1; flow += (want - flow) * Math.min(1, dt * 3);              // nothing new for a while: the stream thins but does not lie
        if (head === 0) { const gap = value - level; level += clamp(gap * 3.2, 0, .62) * dt; if (value >= 1 && gap < .004) { phase = 'end'; clock = 0; tv = 0; tail = SPOUT; } }
        spin += (1 - spin) * Math.min(1, dt * 2); bead += (0 - bead) * Math.min(1, dt * 5);
      } else if (phase === 'end') {
        level = Math.min(1, level + dt * .02); flow += (.16 - flow) * Math.min(1, dt * 3.4); if (clock > .75 && tail > top) { tv += G * dt; tail -= tv * dt; if (tail <= top) { splash(.55); } }
        if (tail <= top) flow = 0; bead = clock < .8 ? 0 : bead + dt * .9;
        [1.55, 2.15, 3.05].forEach((at, i) => { const d = drops[i]; if (!slow && clock >= at && clock - dt < at) { Object.assign(d, { on: 1, y: SPOUT - .22, v: 6, r: .155 - i * .012, x: (i - 1) * .012 }); bead = .12; } });
        if (clock > (slow ? 1.2 : 4.1)) { phase = 'still'; clock = 0; }
      } else if (phase === 'still') { bead += (.55 - bead) * Math.min(1, dt * .8); if (clock > .3) finish(); }
      drops.forEach(d => { if (!d.on) return; d.v += G * dt; d.y -= d.v * dt; if (d.y < top) { d.on = 0; splash(1.25); tiltV += .6; } });
      rings.forEach(r => { r[2] += dt; if (r[2] > 3) r[3] = 0; });
      if (phase === 'end' || phase === 'still') spin += (0 - spin) * Math.min(1, dt * .55); swirl += spin * dt * (slow ? .18 : .62);
      foam += (smooth(.06, .8, level) * .92 + .08 * (level > .02) - foam) * Math.min(1, dt * 2); tiltV += (-60 * tilt - 3 * tiltV) * dt; tilt += tiltV * dt;
      const puff = level < .1 ? 0 : phase === 'still' ? 1 : .35 + .5 * level; steam += (puff - steam) * Math.min(1, dt * .9);
      const f = btn.matches(':focus-visible') ? 1 : 0; focus += (f - focus) * Math.min(1, dt * 10); const k = Math.exp(-dt * 1.7); air[2] *= k; air[3] *= k;
    }
    function render() {
      const top = BOTTOM + level * (FULL - BOTTOM) * 1; U('uView', ...view); U('uTime', calm.matches ? t * .35 : t); U('uLevel', top); U('uFoam', foam); U('uFlow', phase === 'pour' || phase === 'end' ? flow : 0); U('uHead', head); U('uTail', tail); U('uSwirl', swirl + 2.1); U('uFocus', focus); U('uSteam', steam); U('uFade', smooth(0, 1, fade)); U('uTilt', tilt); U('uBead', bead); U('uCalm', calm.matches ? 1 : 0); U('uAir', ...air);
      gl.uniform4fv(gl.getUniformLocation(prog, 'uDrop'), drops.flatMap(d => [d.x, d.y, d.r, d.on])); gl.uniform4fv(gl.getUniformLocation(prog, 'uRing'), rings.flat()); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // a hand through the steam
    let lx = 0, ly = 0, lt = 0; on(element, 'pointermove', e => { const r = element.getBoundingClientRect(), x = view[0] + (e.clientX - r.left) / r.width * (view[2] - view[0]), y = view[3] - (e.clientY - r.top) / r.height * (view[3] - view[1]), n = performance.now(); if (n - lt < 120 && !calm.matches) { air[2] = clamp(air[2] - (x - lx) * 3.2, -.55, .55); air[3] = clamp(air[3] - (y - ly) * 1.6, -.3, .3); } air[0] = x; air[1] = y; lx = x; ly = y; lt = n; });

    /* ---- clock: only while seen; trades resolution for speed while it pours; half rate once it is just steam ---- */
    let raf = 0, last = 0, seen = true, manual = false; const moving = () => phase === 'pour' || phase === 'end' || fade > 0;
    function frame(now) { raf = requestAnimationFrame(frame); if (!moving() && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, moving())) resize(); step(Math.min(raw, 1 / 20)); render(); }
    function wake() { const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    function ready() { up = true; resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    const ro = new ResizeObserver(() => { resize(); if (up) render(); }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.backgroundImage = `url("${url('still.webp')}")`; wake(); }); on(canvas, 'webglcontextrestored', () => { setup(); ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
