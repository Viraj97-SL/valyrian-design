/**
 * Pool water: looking down into a tiled swimming pool, made to lie behind real content. The tiles bend
 * under the surface, nets of light move over the floor and steps, and the pointer leaves ripples behind.
 *
 *   const pool = mount(element, { tile: '#bfe3e4', lane: '#15406b', speed: 1 });
 *   pool.splash(0.5, 0.5); pool.pause(); pool.play(); pool.destroy();
 *   element.addEventListener('pool-water:pause', e => e.detail.paused);
 *
 * Children of the element stay on top of the water. How it works, the parts that matter:
 *  1. The water surface is a height map drawn each frame: a slow swell, plus ripples from a small wave
 *     simulation that runs only while there is something to settle.
 *  2. Caustics are real ones. A fine net of sun rays is bent by the surface and dropped on the floor: where
 *     the net is squeezed the light is brighter, by exactly how much smaller each mesh became.
 *  3. Each pixel follows its own ray from the eye, bends it at the surface and finds the floor, a wall or a
 *     step, so the depth is true: walls lean with perspective and the lane line slides under the ripples.
 *  4. Glazed tiles and the travertine edge are rendered in Blender; the water takes the red out with depth.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const DEPTH = 1.35, EYE = 7.5, SUN = (() => { const v = [-.36, .44, .82], l = Math.hypot(...v); return v.map(x => x / l); })();
/* the sun after it has entered flat water, going down */
const DOWN = (() => { const s = Math.hypot(SUN[0], SUN[1]) / 1.333, k = s / Math.hypot(SUN[0], SUN[1]); return [-SUN[0] * k, -SUN[1] * k, -Math.sqrt(1 - s * s)]; })();
const MARGIN = 1.3;   // the floor under the view's edge is lit through water well beyond it
const FULL_VS = `#version 300 es
in vec2 p; out vec2 u; void main(){ u=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 u; out vec4 o;`;
const SIM_FS = HEAD + `uniform sampler2D tS; uniform vec2 uPx,uArea; uniform vec4 uDrop;
void main(){ vec2 s=texture(tS,u).rg; float a=(texture(tS,u-vec2(uPx.x,0.)).r+texture(tS,u+vec2(uPx.x,0.)).r+texture(tS,u-vec2(0.,uPx.y)).r+texture(tS,u+vec2(0.,uPx.y)).r)*.25;
  float v=(s.g+(a-s.r)*.9)*.990; float h=s.r+v; h*=.996;
  if(uDrop.z>0.){ vec2 d=(u*uArea-uDrop.xy)/uDrop.z; float k=max(0.,1.-dot(d,d)); h-=uDrop.w*k*k; }
  o=vec4(h,v,0.,1.); }`;
/* height and slope of the water, in world units. x runs from the left of the view less the margin */
const SURF_FS = HEAD + `uniform sampler2D tS; uniform vec2 uArea; uniform float uTime,uRipple;
vec2 g2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); float a=fract(sin(p.x+p.y*.13)*43758.5453)*6.2831; return vec2(cos(a),sin(a)); }
/* gradient noise with its slope */
vec3 gn(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 w=f*f*f*(f*(f*6.-15.)+10.),dw=30.*f*f*(f*(f-2.)+1.); vec2 ga=g2(i),gb=g2(i+vec2(1,0)),gc=g2(i+vec2(0,1)),gd=g2(i+vec2(1,1));
  float va=dot(ga,f),vb=dot(gb,f-vec2(1,0)),vc=dot(gc,f-vec2(0,1)),vd=dot(gd,f-vec2(1,1)); return vec3(va+w.x*(vb-va)+w.y*(vc-va)+w.x*w.y*(va-vb-vc+vd), ga+w.x*(gb-ga)+w.y*(gc-ga)+w.x*w.y*(ga-gb-gc+gd)+dw*(w.yx*(va-vb-vc+vd)+vec2(vb,vc)-va)); }
void main(){ vec2 p=u*uArea; float t=uTime; vec3 s=vec3(0.);
  vec2 warp=vec2(gn(p*.55+vec2(t*.07,3.)).x,gn(p*.55+vec2(9.,-t*.06)).x)*.55;
  vec3 a=gn((p+warp)*1.25+vec2(t*.19,t*.11)); s+=vec3(a.x,a.yz*1.25)*.034;
  a=gn(mat2(.8,.6,-.6,.8)*(p+warp*1.3)*2.3+vec2(-t*.31,t*.14)); s+=vec3(a.x,transpose(mat2(.8,.6,-.6,.8))*a.yz*2.3)*.0175;
  a=gn(mat2(.3,.95,-.95,.3)*p*4.9+vec2(t*.45,-t*.37)); s+=vec3(a.x,transpose(mat2(.3,.95,-.95,.3))*a.yz*4.9)*.0032;
  if(uRipple>0.){ vec2 e=1./vec2(textureSize(tS,0)); float h=texture(tS,u).r; vec2 g=vec2(texture(tS,u+vec2(e.x,0.)).r-texture(tS,u-vec2(e.x,0.)).r, texture(tS,u+vec2(0.,e.y)).r-texture(tS,u-vec2(0.,e.y)).r)/(2.*e*uArea); s+=vec3(h,g)*uRipple; }
  o=vec4(s,1.); }`;
const CAUSTIC_VS = `#version 300 es
precision highp float; in vec2 p; uniform sampler2D tW; uniform vec2 uArea; out vec2 was,now;
void main(){ vec2 uv=p; vec3 w=texture(tW,uv).rgb; vec3 n=normalize(vec3(-w.yz,1.)); vec3 L=vec3(${SUN.map(x => x.toFixed(5))}); vec3 r=refract(-L,n,.75);
  vec2 off=vec2(${(DOWN[0] * DEPTH / -DOWN[2]).toFixed(5)},${(DOWN[1] * DEPTH / -DOWN[2]).toFixed(5)});
  was=uv*uArea; now=was+r.xy*((${DEPTH.toFixed(2)}+w.x)/-r.z)-off; gl_Position=vec4(now/uArea*2.-1.,0.,1.); }`;
const CAUSTIC_FS = `#version 300 es
precision highp float; in vec2 was,now; out vec4 o;
void main(){ vec2 a=dFdx(was),b=dFdy(was),c=dFdx(now),d=dFdy(now); float A=abs(a.x*b.y-a.y*b.x), B=abs(c.x*d.y-c.y*d.x); o=vec4(min(A/max(B,A*.16),6.),0.,0.,1.); }`;
const POOL_FS = HEAD + `uniform sampler2D tW,tC,tTile,tStone; uniform vec2 uView,uArea,uEdge; uniform float uTime,uLane,uCalm; uniform vec3 uTileC,uLaneC; uniform vec4 uQuiet;
const float D=${DEPTH.toFixed(2)}, EYE=${EYE.toFixed(2)}, TILE=.215; const vec3 L=vec3(${SUN.map(x => x.toFixed(5))}), DOWN=vec3(${DOWN.map(x => x.toFixed(5))});
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
float box(vec3 o,vec3 d,vec3 lo,vec3 hi,out vec3 n){ vec3 i=1./d, a=(lo-o)*i, b=(hi-o)*i, mn=min(a,b), mx=max(a,b); float t0=max(max(mn.x,mn.y),mn.z), t1=min(min(mx.x,mx.y),mx.z); if(t0>t1||t1<0.) return 1e9;
  n=t0==mn.x?vec3(-sign(d.x),0,0):t0==mn.y?vec3(0,-sign(d.y),0):vec3(0,0,-sign(d.z)); return t0; }
void main(){
  vec2 P=u*uView, C=vec2(uView.x*.5,uView.y*.5-2.1); float px=fwidth(P.x);     // the eye stands towards the near side, so risers show
  vec3 d=normalize(vec3(P-C,-EYE));
  // behind the words the water lies flatter
  vec2 qd=max(max(uQuiet.xy-vec2(u.x,1.-u.y),vec2(u.x,1.-u.y)-uQuiet.zw),0.)*uView; float hush=uQuiet.z>0.?uCalm*exp(-dot(qd,qd)*2.2):0.;
  float over=max(P.x-uEdge.x,P.y-uEdge.y);     // how far onto the stone
  vec3 col;
  // ---- the water and all that is under it ----
  vec3 wv=texture(tW,(P+${MARGIN.toFixed(2)})/uArea).rgb; vec3 n=normalize(vec3(-wv.yz*(1.-.82*hush),1.)); vec3 r=refract(d,n,.75);
  vec3 ro=vec3(P,0.); float t=(-D-ro.z)/r.z; vec3 nn=vec3(0.,0.,1.); 
  if(r.x>0.){ float k=(uEdge.x-ro.x)/r.x; if(k>0.&&k<t){ t=k; nn=vec3(-1.,0.,0.); } }
  if(r.y>0.){ float k=(uEdge.y-ro.y)/r.y; if(k>0.&&k<t){ t=k; nn=vec3(0.,-1.,0.); } }
  float step_=0.;
  for(int i=0;i<3;i++){ vec3 m; float zt=-.30-.33*float(i); float k=box(ro,r,vec3(uEdge.x-2.3,uEdge.y-.46*float(i+1),-D-.1),vec3(uEdge.x+.01,uEdge.y+.01,zt),m); if(k>0.&&k<t){ t=k; nn=m; step_=1.; } }
  vec3 h=ro+r*t;
  vec2 uv=abs(nn.z)>.5?h.xy:abs(nn.x)>.5?vec2(h.y,h.z+.04):vec2(h.x,h.z+.04);
  vec4 tl=texture(tTile,uv/(TILE*8.)); vec2 id=floor(uv/TILE);
  float lit=pow(tl.r/.69,2.2); float grout=tl.g, one=tl.b;
  vec3 glaze=lin(uTileC)*(.86+.28*one)*mix(vec3(1.),vec3(.96,1.02,1.03),step(.6,fract(one*7.)));
  // the lane line, and its cross bar short of the far wall
  if(nn.z>.5&&step_<.5){ float col_=floor((h.x-uLane)/TILE); float bar=step(uEdge.y-2.6,h.y)*step(h.y,uEdge.y-2.6+TILE*2.)*step(abs(col_-.5),3.5); float line=step(0.,col_)*step(col_,1.)*step(h.y,uEdge.y-2.6); if(uLane>0.&&max(bar,line)>.5) glaze=lin(uLaneC)*(.8+.45*one); }
  vec3 alb=mix(glaze*lit,glaze*mix(vec3(.63,.65,.65),vec3(.92),hush),grout); alb=mix(alb,glaze*.93,hush*.45);
  if(step_>.5){ vec3 q=h; float nose=abs(nn.z)>.5?smoothstep(.05,.04,abs(q.y-(uEdge.y-.46*floor((uEdge.y-q.y)/.46+1.))-.064)):0.; alb=mix(alb,lin(vec3(.08,.24,.42))*lit,nose*.92); }
  // each tread ends in a rounded nosing; the riser above it and the floor below stand in its corner
  float tread=0., crest=0., corner=1.; vec3 stair=vec3(1.);
  if(h.x>uEdge.x-2.42){
    if(step_>.5&&nn.z>.5){ float i=floor((uEdge.y-h.y)/.46), dn=h.y-(uEdge.y-.46*(i+1.)); float roll=1.-clamp(dn/.085,0.,1.); nn=normalize(vec3(0.,-roll*.85,1.)); crest=smoothstep(.03,.0,abs(dn-.02));
      if(i>.5) corner*=1.-.62*exp(-max(uEdge.y-.46*i-h.y,0.)*8.); tread=1.; stair=mix(vec3(1.20,1.16,1.10),vec3(.80,.88,.93),i*.5); }
    else if(step_<.5&&nn.z>.5&&h.y<uEdge.y-1.38) corner*=1.-.55*exp(-(uEdge.y-1.38-h.y)*11.)*step(uEdge.x-2.3,h.x);
    else if(step_>.5&&nn.y<-.5) corner*=.56+.34*smoothstep(0.,.3,fract((h.z+1.30)/.33));
  }
  // sunlight: find where this point's ray came through the surface
  vec2 s=h.xy-DOWN.xy*(h.z/DOWN.z); vec2 cu=(s+${MARGIN.toFixed(2)})/uArea;
  vec2 ab=vec2(.011,.008)*(-h.z/D)/uArea;
  vec3 ca=vec3(texture(tC,cu+ab).r,texture(tC,cu).r,texture(tC,cu-ab).r);
  ca=mix(vec3(1.),pow(ca,vec3(2.3))*.96,smoothstep(0.,.55,-h.z)); ca=mix(ca,vec3(1.02),hush*.9);
  float shade=smoothstep(-.05,.07,max(s.x-uEdge.x,s.y-uEdge.y));
  // each step shades the one below it
  if(h.x>uEdge.x-3.2&&h.y>uEdge.y-2.2){ for(int i=0;i<3;i++){ vec3 m; float k=box(h+nn*.004,-DOWN,vec3(uEdge.x-2.3,uEdge.y-.46*float(i+1),-D-.1),vec3(uEdge.x+.01,uEdge.y+.01,-.30-.33*float(i)),m); if(k<1e8) shade=max(shade,1.); } }
  shade*=1.-.12*tread;
  vec3 Lw=-DOWN; float ndl=max(0.,dot(nn,Lw))/Lw.z;
  // corners and the feet of steps hold less light
  float ao=1.-.35*exp(-max(uEdge.x-h.x,0.)*7.)*(1.-abs(nn.x))-.35*exp(-max(uEdge.y-h.y,0.)*7.)*(1.-abs(nn.y))-.22*exp(-(h.z+D)*9.)*(1.-abs(nn.z));
  vec3 lightc=(vec3(.36,.46,.54)*(.85+.25*max(nn.z,0.))+vec3(1.10,1.02,.90)*(.12+.66*ca)*min(ndl+.04,1.1)*(1.-.72*shade))*ao*corner*stair;
  col=alb*lightc+vec3(.55,.80,.82)*crest*(.35+.45*ca.g)*(1.-shade);
  float len=t-h.z*.8; vec3 T=exp(-len*vec3(.44,.085,.050)); col=col*T+vec3(.008,.17,.23)*(1.-exp(-len*.16));
  // ---- the surface itself: sky, and the sun where a ripple happens to face it ----
  float cosi=max(dot(-d,n),0.); float F=.02+.98*pow(1.-cosi,5.); vec3 rf=reflect(d,n);
  float cloud=smoothstep(-.2,.75,n2(rf.xy*3.1+vec2(2.3,uTime*.012))*.65+n2(rf.xy*7.7)*.35-.25);
  vec3 sky=mix(vec3(.30,.52,.86),vec3(.95,.97,1.),cloud);
  col=mix(col,sky,F+.028*cloud*(1.-hush));
  float glint=pow(max(dot(rf,normalize(vec3(-.075,.095,1.))),0.),3500.); col+=vec3(1.,.96,.88)*glint*.9*(1.-hush)*smoothstep(.45,.85,n2(P*1.3+uTime*.11));
  // the coping stands over the water: a dark line under its nose, then a softer shade, then the moving waterline
  float out_=max(-over,0.); col*=(1.-.58*exp(-out_*34.)*step(over,0.))*(1.-.24*smoothstep(.34,.0,out_)*step(over,0.));
  col=mix(col,vec3(.78,.93,.93),.40*smoothstep(.016,0.,abs(over+.040+.012*sin(P.x*7.+P.y*9.+uTime*1.3)+.006*sin(P.x*23.-P.y*19.-uTime*2.1))));
  // ---- the travertine edge ----
  if(over>-px){
    bool top=P.y-uEdge.y>P.x-uEdge.x; float along=top?P.x:P.y+2.9, across=top?P.y-uEdge.y:P.x-uEdge.x;
    vec2 su=vec2(along/7.2,(top?.5:0.)+clamp(across/.68,.01,.99)*.5);
    vec3 c=lin(textureGrad(tStone,su,vec2(dFdx(P.x)/7.2,0.),vec2(0.,dFdy(P.y)/1.36)).rgb)*1.02; c=mix(vec3(.50,.43,.32),c,.80);
    // the rounded nose: it turns away into shade on the sunless side and catches the sun at its shoulder
    float nose=1.-clamp(across/.12,0.,1.), turn=nose*1.45; vec3 sn=vec3(top?vec2(0.,-sin(turn)):vec2(-sin(turn),0.),cos(turn));
    c*=(.40+.60*max(0.,dot(sn,L))/L.z*mix(1.,.82,step(0.,dot(sn.xy,L.xy))))/1.; c+=vec3(.55,.48,.36)*pow(max(0.,dot(normalize(L+vec3(0.,0.,1.)),sn)),30.)*nose*.35;
    // wet where the water laps: darker, glossier, with an uneven upper edge
    float lap=.135+.085*n2(vec2(along*3.1,2.))+.035*n2(vec2(along*13.,7.)); float wet=smoothstep(lap+.012,lap-.012,across);
    c=mix(c,c*c*vec3(.82,.86,.92)+c*.12,wet*.85); c+=vec3(.45,.55,.65)*wet*.16*smoothstep(.55,.95,n2(vec2(along*9.,across*40.)))*(1.-nose*.5);
    float mitre=smoothstep(.014,.006,abs((P.y-uEdge.y)-(P.x-uEdge.x)))*step(0.,min(P.x-uEdge.x,P.y-uEdge.y)); c*=1.-.62*mitre;
    col=mix(col,c,smoothstep(-px,px,over));
  }
  vec2 v=u-vec2(.45,.55); col*=1.-.20*dot(v,v);
  col=col/(1.+max(col-.75,0.)*.7); col=pow(clamp(col,0.,1.),vec3(1./2.2)); col+=(h2(gl_FragCoord.xy+fract(uTime)*53.)-.5)*.012; o=vec4(col,1.);
}`;

const CSS = `.pw{position:relative;isolation:isolate;overflow:hidden;background:#8fc9cf;color:#021c25}
.pw>canvas.pw-c{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:-1;pointer-events:none}
.pw.flat{background:#8fc9cf url("${url('rest.webp')}") right top/cover}
.pw-pause{position:absolute;right:max(14px,1.6vw);bottom:max(14px,1.6vw);width:44px;height:44px;padding:0;border:0;border-radius:50%;background:#032f3bd1;color:#f2fdff;cursor:pointer;display:grid;place-items:center;-webkit-tap-highlight-color:transparent}
.pw-pause:hover{background:#032f3b}.pw-pause:focus-visible{outline:2px solid #032f3b;outline-offset:3px;box-shadow:0 0 0 7px #f2fdff}.pw-pause svg{width:16px;height:16px;fill:currentColor;display:block}`;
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
 * options: { tile='#c4e6e4', lane='#1d527f', laneAt=.7, speed=1, calm=.85 (0 to 1: how flat the water lies behind the children), interactive=true, control=true, labels={pause} }
 * events:  pool-water:pause {paused}
 */
export function mount(element, options = {}) {
  const o = { tile: '#c4e6e4', lane: '#1d527f', laneAt: .70, speed: 1, calm: .85, interactive: true, control: true, labels: {}, ...options }, T = { pause: 'Pause the water', ...o.labels };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x });
  const css = document.createElement('style'), btn = document.createElement('button'); css.textContent = CSS; btn.type = 'button'; btn.className = 'pw-pause'; btn.setAttribute('aria-label', T.pause);
  element.classList.add('pw'); element.append(css); if (o.control) element.append(btn);
  let paused = calm.matches, dead = false, stage = null;
  const face = () => { btn.setAttribute('aria-pressed', String(paused)); btn.innerHTML = paused ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>' : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>'; };
  const setPaused = v => { if (paused === v) return; paused = v; face(); stage?.wake(); element.dispatchEvent(new CustomEvent('pool-water:pause', { bubbles: true, detail: { paused } })); };
  face(); on(btn, 'click', () => setPaused(!paused)); on(calm, 'change', () => setPaused(calm.matches));
  const flat = () => { element.classList.add('flat'); btn.remove(); element.dataset.ready = ''; };
  const api = {
    get paused() { return paused; }, pause: () => setPaused(true), play: () => setPaused(false),
    /** x and y from 0 to 1 across the box, from its top left corner. */
    splash: (x = .5, y = .5, strength = 1) => stage?.splash(x, y, strength),
    destroy() { dead = true; ac.abort(); stage?.destroy(); css.remove(); btn.remove(); element.classList.remove('pw', 'flat'); delete element.dataset.ready; },
  };
  try { stage = build(); } catch (e) { console.warn('pool-water: showing a still picture', e); flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.className = 'pw-c'; canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) throw Error('no WebGL2'); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('no float targets');
    const program = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); gl.deleteShader(x); }
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const U = {}; return { p, u: n => n in U ? U[n] : U[n] = gl.getUniformLocation(p, n) }; };
    const sim = program(FULL_VS, SIM_FS), surf = program(FULL_VS, SURF_FS), caustic = program(CAUSTIC_VS, CAUSTIC_FS), pool = program(FULL_VS, POOL_FS);
    const mesh = (verts, index) => { const vao = gl.createVertexArray(), b = gl.createBuffer(), e = index && gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); if (e) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); } return { vao, b, e, n: index ? index.length : 3 }; };
    const full = mesh(new Float32Array([-1, -1, 3, -1, -1, 3]));
    const GX = 240, GY = 170, verts = new Float32Array((GX + 1) * (GY + 1) * 2), idx = new Uint32Array(GX * GY * 6); for (let j = 0, k = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { verts[k++] = i / GX; verts[k++] = j / GY; } for (let j = 0, k = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, b = a + GX + 1; idx.set([a, a + 1, b, b, a + 1, b + 1], k); k += 6; }
    const net = mesh(verts, idx);
    const texture = (wrap, min = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const target = () => ({ t: texture(gl.CLAMP_TO_EDGE), f: gl.createFramebuffer(), w: 0, h: 0 });
    const simA = target(), simB = target(), water = target(), light = target(), tTile = texture(gl.REPEAT), tStone = texture(gl.REPEAT);
    function alloc(q, w, h) { if (q.w === w && q.h === h) return; q.w = w; q.h = h; gl.bindTexture(gl.TEXTURE_2D, q.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, q.t, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('no float targets'); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => v / 255); };

    const pace = pacer(26); let vw = 1, vh = 1, view = [8, 6], edge = [7.4, 5.4], area = [9, 7], laneX = 5, raf = 0, last = 0, seen = true, manual = false, ready = false, time = 4.2, since = 99, clean = true, acc = 0, was = null; const drops = [];
    function measure() {
      vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const a = vw / vh, tall = a < .8; const H = tall ? clamp(vh / 90, 7, 10) : clamp(vh / 140, 5.4, 6.6); view = [H * a, H];
      const rim = tall ? .42 : .64; edge = [tall ? view[0] + 2.6 : view[0] - rim, view[1] - rim]; laneX = a > 1 ? view[0] * o.laneAt : -1; area = [view[0] + 2 * MARGIN, view[1] + 2 * MARGIN];
      const cell = Math.max(.028, Math.sqrt(area[0] * area[1] / 90000)); alloc(simA, Math.round(area[0] / (cell * 1.35)), Math.round(area[1] / (cell * 1.35))); alloc(simB, simA.w, simA.h); alloc(water, Math.round(area[0] / cell), Math.round(area[1] / cell)); alloc(light, Math.min(1024, Math.round(area[0] / cell * 1.5)), Math.min(1024, Math.round(area[1] / cell * 1.5))); readQuiet(); size();
    }
    let quiet = [0, 0, 0, 0];
    /** The box round the children, 0 to 1 from the top left. */
    function readQuiet() {
      const r = element.getBoundingClientRect(); let box = null;
      for (const c of element.children) { if (c === canvas || c === btn || c === css) continue; const b = c.getBoundingClientRect(); if (!b.width) continue; box = box ? [Math.min(box[0], b.left), Math.min(box[1], b.top), Math.max(box[2], b.right), Math.max(box[3], b.bottom)] : [b.left, b.top, b.right, b.bottom]; }
      quiet = box && r.width ? [(box[0] - r.left) / r.width, (box[1] - r.top) / r.height, (box[2] - r.left) / r.width, (box[3] - r.top) / r.height] : [0, 0, 0, 0];
    }
    function size() { const r = Math.min(pace.ratio(vw, vh), 1.5 * pace.scale); canvas.width = Math.max(1, Math.round(vw * r)); canvas.height = Math.max(1, Math.round(vh * r)); }
    function draw(prog, q, m, mode = gl.TRIANGLES) { gl.bindFramebuffer(gl.FRAMEBUFFER, q?.f ?? null); gl.viewport(0, 0, q ? q.w : canvas.width, q ? q.h : canvas.height); gl.bindVertexArray(m.vao); if (m.e) gl.drawElements(mode, m.n, gl.UNSIGNED_INT, 0); else gl.drawArrays(mode, 0, 3); }
    const bind = (prog, list) => list.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u(n), i); });
    let front = simA, back = simB;
    function ripple() {
      gl.useProgram(sim.p); bind(sim, [['tS', front.t]]); gl.uniform2f(sim.u('uPx'), 1 / front.w, 1 / front.h); gl.uniform2f(sim.u('uArea'), area[0], area[1]); const d = drops.shift(); gl.uniform4f(sim.u('uDrop'), d ? d[0] : 0, d ? d[1] : 0, d ? d[2] : 0, d ? d[3] : 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, front.t); draw(sim, back, full); [front, back] = [back, front]; clean = false;
    }
    function still_() { if (clean) return; for (const q of [simA, simB]) { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } clean = true; }
    function render() {
      gl.disable(gl.BLEND); gl.useProgram(surf.p); bind(surf, [['tS', front.t]]); gl.uniform2f(surf.u('uArea'), area[0], area[1]); gl.uniform1f(surf.u('uTime'), time); gl.uniform1f(surf.u('uRipple'), clean ? 0 : 1); draw(surf, water, full);
      gl.useProgram(caustic.p); bind(caustic, [['tW', water.t]]); gl.uniform2f(caustic.u('uArea'), area[0], area[1]); gl.bindFramebuffer(gl.FRAMEBUFFER, light.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); draw(caustic, light, net); gl.disable(gl.BLEND);
      gl.useProgram(pool.p); bind(pool, [['tW', water.t], ['tC', light.t], ['tTile', tTile], ['tStone', tStone]]); gl.uniform2f(pool.u('uView'), view[0], view[1]); gl.uniform2f(pool.u('uArea'), area[0], area[1]); gl.uniform2f(pool.u('uEdge'), edge[0], edge[1]); gl.uniform1f(pool.u('uTime'), time); gl.uniform1f(pool.u('uLane'), laneX); gl.uniform1f(pool.u('uCalm'), clamp(o.calm)); gl.uniform4fv(pool.u('uQuiet'), quiet); gl.uniform3fv(pool.u('uTileC'), hex(o.tile)); gl.uniform3fv(pool.u('uLaneC'), hex(o.lane)); draw(pool, null, full);
    }
    function step(dt) {
      time += dt * o.speed; since += dt; acc += dt;
      if (since < 7) { let n = 0; while (acc >= 1 / 60 && n++ < 4) { ripple(); acc -= 1 / 60; } if (acc > .1) acc = 0; } else { still_(); acc = 0; }
    }
    const busy = () => since < 1.6;
    function frame(now) { raf = 0; const moving = busy(); if (!moving && !pace.due(now)) { loop(); return; } const dt = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(dt, moving)) size(); step(Math.min(dt, .066)); render(); loop(); }
    const able = () => ready && seen && !document.hidden && !dead && !manual && !paused;
    function loop() { if (!raf && able()) raf = requestAnimationFrame(frame); }
    function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const still = () => { if (!raf && ready && !dead) render(); };

    /** px, py: 0 to 1 from the top left. */
    function drop(x, y, radius, depth) { if (drops.length < 24) drops.push([x * view[0] + MARGIN, (1 - y) * view[1] + MARGIN, radius, depth]); since = 0; wake(); }
    if (o.interactive) {
      const at = e => { const r = element.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
      on(element, 'pointermove', e => { if (paused) return; const [x, y] = at(e); if (was) { const d = Math.hypot((x - was[0]) * view[0], (y - was[1]) * view[1]); if (d < .13) return; const n = Math.min(4, Math.ceil(d / .22)); for (let i = 1; i <= n; i++) drop(was[0] + (x - was[0]) * i / n, was[1] + (y - was[1]) * i / n, .18, clamp(d * .03, .01, .026)); } was = [x, y]; }, { passive: true });
      on(element, 'pointerdown', e => { if (paused || e.target.closest('a,button,input,select,textarea,label')) return; const [x, y] = at(e); drop(x, y, .26, .11); was = [x, y]; }, { passive: true }); on(element, 'pointerleave', () => { was = null; });
    }
    const ro = new ResizeObserver(() => { if (!dead) { measure(); still(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } }); on(document, 'visibilitychange', wake);
    element.prepend(canvas); measure();
    const load = (t, f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { if (!dead && stage) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } ok(); }; i.onerror = no; i.src = url(f); });
    Promise.all([load(tTile, 'tiles.webp'), load(tStone, 'stone.webp')]).then(() => { if (dead || !stage) return; ready = true; readQuiet(); render(); element.dataset.ready = ''; ro.observe(element); io.observe(element); wake(); })
      .catch(e => { console.warn('pool-water: a file did not load', e); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); };
    return { wake, splash: (x, y, k) => drop(x, y, .26, .11 * k),
      destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); [sim, surf, caustic, pool].forEach(x => gl.deleteProgram(x.p)); [simA, simB, water, light].forEach(q => { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); }); gl.deleteTexture(tTile); gl.deleteTexture(tStone); [full, net].forEach(m => { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.b); if (m.e) gl.deleteBuffer(m.e); }); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
