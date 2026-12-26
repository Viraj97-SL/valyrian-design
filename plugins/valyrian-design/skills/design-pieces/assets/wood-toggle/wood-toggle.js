/**
 * Wood toggle: a switch in the manner of fine wooden toys. A turned beech ball on a stem lies at one end
 * of a felt-lined tray. Push it and it swings up over the top and lands on the other side with a knock.
 *
 *   const toy = mount(element, { items: [{ label: 'Do not disturb', checked: true }] });     // one to four
 *   element.addEventListener('wood-toggle:change', e => e.detail);          // { index, label, checked }
 *   toy.set(0, false); toy.get(0); toy.destroy();
 *
 *   stage: any CSS colour for the backdrop (replaces paper; lettering follows it). edge: 'fade' melts it into the page.
 *
 * How it works, the parts that matter:
 *  1. The state is told by the object itself. The felt under the off side is coloured, and the ball covers
 *     it until the switch is on. No lamp, no colour that changes by magic.
 *  2. The ball is an upside-down pendulum with two stops. A click gives it a shove, gravity does the rest,
 *     and it bounces on the felt. Drag it and let go: it falls to whichever side it is on.
 *  3. The wood is solid, not wrapped: grain is worked out in three dimensions, so it runs along the
 *     tray, shows rings on the curved ends, and turns with the ball.
 *  4. One light is traced for soft shadow; the felt throws its colour back up onto the ball.
 */
import { colour, ink, unfilm, hex, fade } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), MAX = 4, REST = 1.1071, PIVOT = .22, ARM = .894, BALL = .46, ELEV = .80, DIST = 17;
const FRAG = /* glsl */`#version 300 es
precision highp float; out vec4 o;
uniform vec2 uRes,uGap; uniform vec3 uEye,uX,uY,uZ,uPaper,uOn,uOff,uFlat,uRing; uniform float uOwn; uniform vec4 uToy[${MAX}]; uniform float uFoc,uTime,uTop; uniform int uCount;      // uToy: angle, knock x, knock turn, focus
const float A=.70, W=.79, H=.43, IN=.165, FLOOR=.165; const vec3 L=normalize(vec3(-.62,.30,.74)), KEY=vec3(1.,.945,.86)*2.75;
float gEdge=9.; vec4 T; vec3 C,S; int ID;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1); return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z); }
vec2 cell(vec2 p){ vec2 n=vec2(uCount-1)*.5; vec2 k=uGap.x>0.?vec2(clamp(floor(p.x/uGap.x+n.x+.5),0.,float(uCount-1)),0.):uGap.y>0.?vec2(0.,clamp(floor(-p.y/uGap.y+n.y+.5),0.,float(uCount-1))):vec2(0.); return k; }
void pick(vec2 p){ vec2 k=cell(p), n=vec2(uCount-1)*.5; ID=int(k.x+k.y); T=uToy[ID]; C=vec3((k.x-n.x)*uGap.x,(n.y-k.y)*uGap.y,0.); C.x+=T.y; S=vec3(sin(T.x),0.,cos(T.x)); }
vec3 into(vec3 p){ p-=C; float s=sin(T.z),c=cos(T.z); p.xy=mat2(c,s,-s,c)*p.xy; return p; }
float stad(vec2 p){ return length(vec2(max(abs(p.x)-A,0.),p.y))-W; }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; } float smin(float a,float b,float k){ return -smax(-a,-b,k); }
float body(vec3 p){ float d=stad(p.xy); vec2 q=vec2(d+.085,abs(p.z-H*.5-.004)-H*.5+.085); float b=length(max(q,0.))+min(max(q.x,q.y),0.)-.085; return smax(b,-max(d+IN,FLOOR-p.z),.075); }
float stem(vec3 p){ vec3 q=p-vec3(0.,0.,${PIVOT}); float t=clamp(dot(q,S),0.,${(ARM - .25).toFixed(3)}); float r=.098-.030*smoothstep(0.,.35,t)+.035*smoothstep(.36,.52,t); float d=(length(q-S*t)-r)*.92; float hub=max(length(q.xz)-.155,abs(p.y)-.30); hub=length(max(vec2(length(q.xz)-.125,abs(p.y)-.27),0.))-.03; return smin(d,hub,.05); }
float map(vec3 p){ return min(body(p),stem(p)); }
// beech, in the solid. x runs along the grain
vec3 beech(vec3 p,float seed,out float rough){ vec3 q=p+seed*vec3(3.7,1.9,5.3); float wob=n3(q*vec3(.9,2.2,2.2))*.55; float r=length(p.yz+vec2(1.9+seed*.3,1.25))+wob*.42; float ring=fract(r*7.5+n3(q*vec3(1.2,6.,6.))*.35); float late=smoothstep(.45,.97,ring)*smoothstep(1.,.97,ring);
  float fib=n3(q*vec3(5.,95.,95.)); float fine=n3(q*vec3(16.,230.,230.)); vec3 fq=q*vec3(7.5,62.,62.); vec3 fi=floor(fq),ff=fract(fq)-.5; float fk=step(.80,h3(fi))*smoothstep(.5,.15,length(ff*vec3(1.,1.25,1.25)));      // the short dark dashes that make beech beech
  vec3 c=mix(vec3(.73,.425,.235),vec3(.54,.270,.125),late*.60); c*=.90+.13*fib+.07*fine; c=mix(c,vec3(.33,.150,.065),fk*.55); c*=.92+.16*n3(q*vec3(.7,1.6,1.6)); rough=.34+.12*fib+.10*fk; return c; }
float softbox(vec3 r,vec3 d,vec2 s,float e){ vec3 x=normalize(cross(vec3(0.,0.,1.),d)),y=cross(d,x); float k=dot(r,d); if(k<=0.) return 0.; vec2 q=abs(vec2(dot(r,x),dot(r,y))/k); vec2 m=smoothstep(s+e,s-e,q); return m.x*m.y; }
vec3 room(vec3 r,float e){ vec3 c=mix(uPaper*.50,vec3(.34,.34,.37),smoothstep(-.1,.5,r.z)); c+=vec3(1.,.96,.90)*softbox(r,L,vec2(.42,.42),e)*5.2/(1.+e*e*3.); c+=vec3(.92,.95,1.)*softbox(r,normalize(vec3(.85,.35,.45)),vec2(.14,.6),e)*1.6; return c; }
float ballHit(vec3 ro,vec3 rd,vec3 c){ vec3 q=ro-c; float b=dot(q,rd),h=b*b-dot(q,q)+${(BALL * BALL).toFixed(4)}; return h<0.?-1.:-b-sqrt(h); }
vec3 bc(){ return vec3(0.,0.,${PIVOT})+S*${ARM}; }
// key light: how much of the big window a point sees
float sun(vec3 p,bool isBall){ float s=1.; if(!isBall){ vec3 c=bc()-p; float t=dot(c,L); if(t>0.){ float d=length(c-L*t),w=.012+.15*t; s*=smoothstep(${BALL}-w,${BALL}+w,d); } } if(s<.01) return 0.; float t=.03; for(int i=0;i<16;i++){ vec3 q=p+L*t; if(q.z>uTop) break; float d=map(q); s=min(s,clamp(.5+.5*d/(.085*t+.006),0.,1.)); if(s<.01) break; t+=clamp(d,.025,.16); } return s*s*(3.-2.*s); }
float air(vec3 p,vec3 n,bool isBall){ float a=1.; if(!isBall){ vec3 c=bc()-p; float l=length(c); a*=1.-.92*clamp(dot(n,c)/l*.75+.25,0.,1.)*(${(BALL * BALL).toFixed(4)})/(l*l); } float o=0.; for(int i=1;i<4;i++){ float h=float(i)*float(i)*.045; o+=max(h-map(p+n*h),0.)/h*.30; } return a*clamp(1.-o,.12,1.); }
vec3 feltAt(vec2 p){ return mix(uOn,uOff,smoothstep(-.02,.02,p.x+(n2(p*60.)-.5)*.03)); }
vec3 light(vec3 p,vec3 n,vec3 V,vec3 c,float rough,float gloss,bool isBall,float wrap){ float s=sun(p+n*.012,isBall),a=air(p,n,isBall),nl=dot(n,L); vec3 d=clamp((vec3(nl)+vec3(wrap*1.3,wrap,wrap*.8))/(1.+wrap),0.,1.); vec3 fill=mix(uPaper*.42,vec3(.62,.63,.68),.5+.5*n.z)*.78;
  vec3 col=c*(KEY*d*s+fill*a); vec3 r=reflect(-V,n); float F=(.04+.96*pow(1.-max(dot(n,V),0.),5.))*gloss; col+=room(r,rough)*F*mix(.25,1.,a)*mix(.35,1.,s); return col; }
vec3 paper(vec3 P,vec3 V){ vec2 p=P.xy; float g=n2(p*70.)*.5+n2(p*31.)*.3+n2(p*150.)*.2; vec3 n=normalize(vec3((n2(p*70.+.7)-g)*.10,(n2(p*70.+9.)-n2(p*70.))*.05,1.)); float pool=smoothstep(8.,.5,length(p-vec2(-1.2,.8))); vec3 l=into(P); float d=stad(l.xy); float a=1.-.60*exp(-max(d,0.)*5.5);
  vec3 c=uPaper*(.965+.07*g); vec3 k=KEY*max(dot(n,L),0.)*sun(l+vec3(0.,0.,.004),false)*(.52+.24*pool); vec3 o=c*(k+vec3(.50,.50,.54)*a); o+=vec3(.62,.40,.24)*.10*exp(-max(d,0.)*4.)*c; if(uOwn>.5){ vec3 amb=vec3(.50,.50,.54); o=uFlat*(.985+.03*g)*(KEY*max(dot(n,L),0.)*sun(l+vec3(0.,0.,.004),false)*(.52+.025*pool)+amb*a)/(KEY*L.z*.52+amb)+vec3(.62,.40,.24)*.06*exp(-max(d,0.)*4.)*uFlat; } o=mix(o,uOwn>.5?uRing:vec3(.050,.030,.085),T.w*smoothstep(.026,.014,abs(d-.15))); return o; }
vec3 film(vec3 c){ c*=.62; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec3 shade(vec2 px){ vec3 rd=normalize(uX*px.x+uY*px.y+uZ*uFoc),V=-rd,ro=uEye; float tf=-ro.z/rd.z; vec3 g=ro+rd*tf; pick((ro+rd*((.35-ro.z)/rd.z)).xy); float pxs=1./uFoc;
  vec3 lo=into(ro),ld=rd; { float s=sin(T.z),c=cos(T.z); ld.xy=mat2(c,s,-s,c)*rd.xy; } vec3 LV=-ld;
  vec3 c=bc(); float tb=ballHit(lo,ld,c); { vec3 q=lo-c; float b=dot(q,ld); gEdge=min(gEdge,abs(length(q-ld*b)-${BALL})/(-b*pxs)); }
  float t=(uTop-lo.z)/ld.z,te=tf; vec3 at=lo+ld*(t+te)*.5; bool hit=false; float near=9.; if(stad(at.xy)<.75){ for(int i=0;i<60;i++){ float d=map(lo+ld*t); if(d<.0007){ hit=true; break; } near=min(near,d/(t*pxs)); t+=d; if(t>te) break; } } if(!hit) gEdge=min(gEdge,near);
  if(tb>0.&&(!hit||tb<t)){ vec3 p=lo+ld*tb,n=(p-c)/${BALL}; vec3 X=S,Y=vec3(0.,1.,0.),Z=cross(X,Y); vec3 q=vec3(dot(p-c,X),dot(p-c,Y),dot(p-c,Z)); float rg; vec3 w=beech(q*1.,2.,rg); gEdge=min(gEdge,dot(n,LV)*6.);
    float l1=abs(q.x-.070),l2=abs(q.x-.115),k=min(l1,l2); w=mix(w,vec3(.10,.040,.018),smoothstep(.0095,.0045,k)*.88); n=normalize(n+X*(smoothstep(.013,.006,k)*(.35)*sign(q.x-(l1<l2?.070:.115)))); n=normalize(n+(n3(q*vec3(150.,14.,14.))-.5)*.035*X);                  // two lines burnt in on the lathe, and the faint marks of turning
    vec3 col=light(p,n,LV,w,.03+rg*.28,1.35,true,.10); vec2 fp=p.xy; float dn=clamp(-n.z,0.,1.),in_=smoothstep(.0,-.12,stad(fp)+IN); float hh=max(p.z-FLOOR,0.); float ao=mix(1.,smoothstep(0.,.30,hh),smoothstep(-.2,.6,-n.z)); col*=mix(.38,1.,ao); col+=w*feltAt(fp+n.xy*.25)*KEY*.34*dn*in_*ao*smoothstep(1.4,.2,hh); return col; }
  if(hit){ vec3 p=lo+ld*t; vec2 h=vec2(.0011,0.); vec3 n=normalize(vec3(map(p+h.xyy)-map(p-h.xyy),map(p+h.yxy)-map(p-h.yxy),map(p+h.yyx)-map(p-h.yyx))); gEdge=min(gEdge,dot(n,LV)*7.); float rg,st=stem(p),bd=body(p);
    if(st<bd){ vec3 q=p-vec3(0.,0.,${PIVOT}); float ax=dot(q,S); vec3 Z=vec3(S.z,0.,-S.x); vec3 w=beech(vec3(ax,p.y,dot(q,Z)),5.,rg)*.94; vec3 col=light(p,n,LV,w,.4,.9,false,.12); return col+w*feltAt(p.xy)*KEY*.12*clamp(-n.z,0.,1.); }
    float d=stad(p.xy)+IN; if(p.z<FLOOR+.012&&d<.0){ // wool felt: matt, fuzzy, light catches the nap at the edges
      vec2 u=p.xy; float f=n2(u*38.)*.4+n2(u*vec2(95.,70.)+n2(u*20.)*4.)*.35+n2(u*190.)*.25; vec2 e=vec2(.006,0.); vec2 b=vec2(n2((u+e)*85.)-n2((u-e)*85.),n2((u+e.yx)*85.)-n2((u-e.yx)*85.)); n=normalize(vec3(-b*.55,1.)); vec3 w=feltAt(u)*(.70+.52*f); float hair=smoothstep(.72,.80,n2(vec2(u.x*22.+n2(u*9.)*7.,u.y*150.)))*.10; w=mix(w,w*1.9+.04,hair); float s=sun(p+vec3(0.,0.,.015),false),a=air(p,vec3(0.,0.,1.),false)*mix(.42,1.,smoothstep(0.,-.20,d)); vec3 c2=bc(); a*=mix(.30,1.,smoothstep(.02,.40,length(p.xy-c2.xy)+max(c2.z-.62,0.))); return w*(KEY*clamp((dot(n,L)+.25)/1.25,0.,1.)*s+vec3(.62,.62,.66)*a*.80)+w*pow(1.-max(dot(n,LV),0.),2.)*.30*a; }
    vec3 w=beech(p+vec3(0.,.35,.10),1.,rg); n=normalize(n+(n3(p*vec3(9.,120.,120.))-.5)*vec3(0.,1.,1.)*.045); vec3 col=light(p,n,LV,w,.12+rg*.5,1.35,false,.08); if(d<.0){ float up=smoothstep(H,FLOOR,p.z); col*=mix(1.,.62,up); col+=w*mix(uOn,uOff,smoothstep(-.35,.35,p.x))*KEY*.085*up; } col*=mix(.55,1.,smoothstep(0.,.10,p.z)); return col; }
  pick(g.xy); return paper(g,V); }
void main(){ vec2 px=gl_FragCoord.xy-.5*uRes; vec3 c=film(shade(px)); if(gEdge<1.4) c=(c+film(shade(px+vec2(.40,.15)))+film(shade(px+vec2(-.15,.40)))+film(shade(px+vec2(-.35,-.30))))*.25;                                    // more samples only along outlines
  vec2 v=gl_FragCoord.xy/uRes-.5; c*=1.-.40*dot(v,v)*(1.-uOwn); o=vec4(c+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014,1.); }`;
const CSS = `.wt{position:relative;overflow:hidden;isolation:isolate;background:#b9b4dc;color:#211a35;font-family:var(--wt-font,"Toy Sans",ui-sans-serif,sans-serif)}.wt>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.wt button{position:absolute;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:grab;outline:0;touch-action:pan-y;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}.wt button:active{cursor:grabbing}.wt-l{position:absolute;left:0;top:0;white-space:nowrap;pointer-events:none;font-weight:600;line-height:1.1;font-size:var(--wt-f,20px);letter-spacing:-.005em;display:flex;gap:.55em}.wt-l b{font-weight:500}
.wt.flat button{border-radius:999px;background:linear-gradient(90deg,var(--on) 50%,var(--off) 50%) content-box,#d9a878;padding:9px;box-sizing:border-box;box-shadow:8px 12px 18px rgb(50 35 90/.35),inset 0 2px 2px rgb(255 255 255/.5)}.wt.flat button::after{content:"";position:absolute;top:13px;bottom:13px;aspect-ratio:1;left:13px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#f8dcb8,#dca977 55%,#a97547);box-shadow:3px 5px 8px rgb(40 20 10/.45)}.wt.flat button[aria-checked=true]::after{left:auto;right:13px}.wt.flat button:focus-visible{outline:3px solid #211a35;outline-offset:6px}
@media (forced-colors:active){.wt button:focus-visible{outline:3px solid Highlight}}`;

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
  const o = { items: [{ label: 'Do not disturb', checked: true }], paper: '#a99fe0', on: '#d8371f', off: '#cfc4ae', states: ['Off', 'On'], showLabels: true, sound: false, ...options };
  // a colour of the caller's own for the surface; lettering and the focus ring follow it
  const own = colour(options.stage), lettering = own && ink(own, '#211a35'); let unfade = () => {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const face = new FontFace('Toy Sans', `url(${url('gabarito.woff2')})`, { weight: '400 900' }); document.fonts.add(face); face.load().catch(() => {}); const css = make('style'); css.textContent = CSS; element.classList.add('wt'); element.style.setProperty('--on', o.on); const before = [element.style.background, element.style.color]; if (own) { element.style.background = hex(own); element.style.color = lettering; } if (o.edge === 'fade') element.style.background = 'transparent'; element.style.setProperty('--off', o.off); element.append(css);
  let dead = false, stage = null, ctx = null; const group = make('div'); if (o.items.length > 1) group.setAttribute('role', 'group'); if (o.label) group.setAttribute('aria-label', o.label); element.append(group);
  const toys = o.items.slice(0, MAX).map((it, i) => { const b = make('button'), l = make('span', 'wt-l'), s = make('b'); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', it.label); l.setAttribute('aria-hidden', 'true'); l.append(it.label, s); l.hidden = !o.showLabels; group.append(b, l); const t = { b, l, s, label: it.label, checked: !!it.checked, a: it.checked ? REST : -REST, v: 0, kx: 0, kv: 0, r: 0, rv: 0, focus: 0, drag: null, hush: 0 }; say(t); return t; });
  function say(t) { t.b.setAttribute('aria-checked', String(t.checked)); t.s.textContent = o.states[+t.checked]; }
  function set(i, checked, tell = false) { const t = toys[i]; if (!t || t.checked === checked) return; t.checked = checked; say(t); stage ? stage.push(t) : 0; if (tell) element.dispatchEvent(new CustomEvent('wood-toggle:change', { bubbles: true, detail: { index: i, label: t.label, checked } })); }
  /** A wooden knock: a short burst of noise and two dying tones. Only if asked for. */
  function knock(force) { if (!o.sound || force < .8) return; try { ctx ??= new AudioContext(); const t = ctx.currentTime, g = ctx.createGain(), n = clamp(force / 9, .05, .8) * .35; g.connect(ctx.destination); g.gain.setValueAtTime(n, t); g.gain.exponentialRampToValueAtTime(.0001, t + .14); for (const [f, k] of [[410, 1], [968, .45]]) { const w = ctx.createOscillator(), h = ctx.createGain(); h.gain.value = k; w.frequency.setValueAtTime(f * 1.06, t); w.frequency.exponentialRampToValueAtTime(f, t + .03); w.connect(h).connect(g); w.start(t); w.stop(t + .15); } } catch { /* no sound is fine */ } }
  toys.forEach((t, i) => { let moved = false;
    on(t.b, 'pointerdown', e => { if (e.button) return; moved = false; t.drag = { x: e.clientX, to: null }; try { t.b.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } stage?.poke(); });
    on(t.b, 'pointermove', e => { if (!t.drag) return; if (Math.abs(e.clientX - t.drag.x) > 6) moved = true; if (moved && stage) { const c = stage.centre(i); t.drag.to = clamp(Math.asin(clamp((e.clientX - c.x) / c.reach, -1, 1)) * (REST / 1.12), -REST, REST); stage.poke(); } });
    const drop = () => { if (!t.drag) return; const was = t.drag; t.drag = null; if (moved && was.to != null) set(i, t.a > 0, true); else if (moved) moved = false; stage?.poke(); }; on(t.b, 'pointerup', drop); on(t.b, 'pointercancel', () => { t.drag = null; moved = false; stage?.poke(); });
    on(t.b, 'click', e => { if (moved && e.detail) { moved = false; return; } set(i, !t.checked, true); }); on(t.b, 'focus', () => stage?.poke()); on(t.b, 'blur', () => stage?.poke()); });
  const api = { set, get: i => toys[i]?.checked, destroy() { dead = true; ac.abort(); stage?.destroy(); ro.disconnect(); ctx?.close(); document.fonts.delete(face); css.remove(); group.remove(); element.classList.remove('wt', 'flat'); for (const p of ['--on', '--off', '--wt-f']) element.style.removeProperty(p); delete element.dataset.ready; unfade(); [element.style.background, element.style.color] = before; } };
  const flat = () => { element.classList.add('flat'); if (o.edge === 'fade') element.style.background = own ? hex(own) : ''; const w = element.clientWidth || 600, h = element.clientHeight || 400, n = toys.length, row = w > h * .9, cw = row ? w / n : w, ch = row ? h : h / n, bw = Math.min(cw * .72, ch * .62 * 1.9, 560), bh = bw / 1.9; toys.forEach((t, i) => { const x = row ? cw * (i + .5) : w / 2, y = (row ? h / 2 : ch * (i + .5)) - 16; t.b.style.cssText = `left:${x - bw / 2}px;top:${y - bh / 2}px;width:${bw}px;height:${bh}px`; element.style.setProperty('--wt-f', clamp(bw * .06, 16, 22) + 'px'); t.l.style.transform = `translate(${x}px,${y + bh / 2 + 24}px) translateX(-50%)`; }); element.dataset.ready = ''; };
  const ro = new ResizeObserver(() => { if (!dead) stage ? stage.resize() : flat(); }); try { stage = build(); } catch (e) { console.warn('wood-toggle: no WebGL, drawing it flat', e); flat(); } ro.observe(element); return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('WebGL2 is missing');
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }'], [gl.FRAGMENT_SHADER, FRAG]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p); const U = {}, u = n => U[n] ??= gl.getUniformLocation(p, n), quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const rgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(c => (c / 255) ** 2.2); }; gl.uniform3fv(u('uPaper'), rgb(own ? hex(own) : o.paper)); gl.uniform1f(u('uOwn'), own ? 1 : 0); if (own) { gl.uniform3fv(u('uFlat'), unfilm(own, .62, .14)); gl.uniform3fv(u('uRing'), unfilm(colour(lettering), .62, .14)); } gl.uniform3fv(u('uOn'), rgb(o.on)); gl.uniform3fv(u('uOff'), rgb(o.off)); gl.uniform1i(u('uCount'), toys.length);
    const pace = pacer(20); let raf = 0, W = 1, H = 1, time = 0, last = 0, live = true, seen = true, manual = false, foc = 1, gap = [0, 0], lift = 0, cam = null, px = 0, py = 0, cx = 0, cy = 0; canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, group); if (o.edge === 'fade') unfade = fade(canvas, element.clientWidth < 600 ? { wide: true, x: .035, y: .08 } : {});
    function look() { const a = ELEV + cy * .04, b = cx * .06, d = [Math.sin(b) * Math.cos(a), -Math.cos(b) * Math.cos(a), Math.sin(a)], z = d.map(v => -v), l = Math.hypot(z[0], z[1]), X = [z[1] / l, -z[0] / l, 0], Y = [X[1] * z[2] - X[2] * z[1], X[2] * z[0] - X[0] * z[2], X[0] * z[1] - X[1] * z[0]]; cam = { e: [d[0] * DIST, d[1] * DIST, d[2] * DIST + lift], X, Y, z }; }
    const to = (x, y, h = 0) => { const q = [x - cam.e[0], y - cam.e[1], h - cam.e[2]], dot = v => q[0] * v[0] + q[1] * v[1] + q[2] * v[2], k = foc / dot(cam.z); return [W / 2 + dot(cam.X) * k, H / 2 - dot(cam.Y) * k]; }, spot = i => { const n = (toys.length - 1) / 2; return [(i - n) * gap[0], (n - i) * gap[1]]; };
    function size() { W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); const r = pace.ratio(W, H, 1.25); canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); }
    function resize() { size(); const n = toys.length, row = n < 2 || W > H * .9; gap = n < 2 ? [0, 0] : row ? [4.35, 0] : [0, 3.7]; const wide = row ? 3.0 + (n - 1) * gap[0] : 3.0, tall = (row ? 0 : (n - 1) * gap[1] * Math.sin(ELEV)) + 2.35, foot = o.showLabels ? 64 : 12; foc = DIST * Math.min(W * (n > 1 && row ? .92 : W < 600 ? .88 : .70) / wide, (H - foot) * (n > 1 && !row ? .84 : .66) / tall); lift = (n > 1 && !row ? .1 : .30) - foot * (n > 1 && !row ? .5 : .35) * DIST / foc; look(); element.style.setProperty('--wt-f', clamp(foc / DIST * .115, 16, 24) + 'px');
      toys.forEach((t, i) => { const [x, y] = spot(i), a = to(x - 1.52, y - .82, 0), b = to(x + 1.52, y + .82, .9); t.b.style.cssText = `left:${a[0]}px;top:${b[1]}px;width:${b[0] - a[0]}px;height:${a[1] - b[1]}px`; const q = to(x, y - 1.02, 0); t.l.style.transform = `translate(${q[0].toFixed(1)}px,${(q[1] + 12).toFixed(1)}px) translateX(-50%)`; }); live = true; step(1 / 240); render(); wake(); }
    const TOY = new Float32Array(MAX * 4); function render() { toys.forEach((t, i) => TOY.set([t.a, t.kx, t.r, t.focus], i * 4)); const up = Math.max(...toys.map(t => PIVOT + .16 + (ARM - .20) * Math.cos(t.a))), k = canvas.width / W; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform4fv(u('uToy'), TOY); gl.uniform2f(u('uRes'), canvas.width, canvas.height); gl.uniform2f(u('uGap'), ...gap); gl.uniform3fv(u('uEye'), cam.e); gl.uniform3fv(u('uX'), cam.X); gl.uniform3fv(u('uY'), cam.Y); gl.uniform3fv(u('uZ'), cam.z); gl.uniform1f(u('uFoc'), foc * k); gl.uniform1f(u('uTime'), time); gl.uniform1f(u('uTop'), Math.max(.46, up)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    function step(dt) {
      time += dt; const quiet = calm.matches; let busy = false; toys.forEach(t => { const side = t.checked ? 1 : -1, end = REST * side;
        if (t.drag?.to != null) { t.v += (520 * (t.drag.to - t.a) - 34 * t.v) * dt; t.a += t.v * dt; } else if (quiet) { const d = end - t.a; t.a += Math.abs(d) < .002 ? d : d * Math.min(1, dt * 9); t.v = 0; }
        else { t.v += (30 * Math.sin(t.a) + (t.a * side < 0 ? side * 16 : 0) - .35 * t.v) * dt; if (t.drag && Math.abs(t.a) > REST - .16) t.v -= Math.sign(t.a) * 38 * dt; t.a += t.v * dt; }      // falls away from upright; held down, it rises a little on the felt
        if (Math.abs(t.a) > REST) { const s = Math.sign(t.a), f = Math.abs(t.v); t.a = REST * s; if (f > .55 && !quiet) { t.kv += s * f * .050; t.rv += (Math.random() - .5) * f * .10; knock(f); } t.v = s !== side && !t.drag && !quiet ? side * 6.4 : f > .55 ? -t.v * .30 : 0; }                    // landed on the wrong side after quick clicks: send it back over
        
        t.kv += (-900 * t.kx - 26 * t.kv) * dt; t.kx += t.kv * dt; t.rv += (-700 * t.r - 24 * t.rv) * dt; t.r += t.rv * dt; if (quiet) t.kx = t.kv = t.r = t.rv = 0; const f = t.b.matches(':focus-visible') ? 1 : 0; t.focus += (f - t.focus) * Math.min(1, dt * 14);
        if (t.drag || Math.abs(end - t.a) + Math.abs(t.v) > .003 || Math.abs(t.kv) + Math.abs(t.rv) > .002 || Math.abs(f - t.focus) > .01) busy = true; });
      const m = quiet ? 0 : 1; cx += (px * m - cx) * Math.min(1, dt * 3); cy += (py * m - cy) * Math.min(1, dt * 3); if (Math.abs(px * m - cx) + Math.abs(py * m - cy) > .01) busy = true; const ox = cx, oy = cy; cx += Math.sin(time * .43) * .15 * m; cy += Math.sin(time * .31) * .12 * m; look(); cx = ox; cy = oy; return busy; }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; if (!live && !pace.due(now)) { loop(); return; } last = now; if (pace.tick(raw, live)) size(); let left = Math.min(raw, .1); while (left > 1e-4) { const d = Math.min(left, 1 / 240); live = step(d); left -= d; } render(); loop(); }
    const able = () => seen && !document.hidden && !dead && !manual; function loop() { if (!raf && able() && (live || !calm.matches || !pace.calm)) raf = requestAnimationFrame(frame); } function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const poke = () => { live = true; wake(); }; on(element, 'pointermove', e => { if (e.pointerType === 'touch') return; const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = 1 - (e.clientY - r.top) / r.height * 2; poke(); }); on(element, 'pointerleave', () => { px = py = 0; poke(); }); on(document, 'visibilitychange', wake); on(calm, 'change', poke); const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); io.observe(element);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } }); resize(); canvas.style.opacity = 1; element.dataset.ready = '';
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let k = Math.max(1, Math.round(s * 240)); k--;) step(1 / 240); render(); }; api.resume = () => { manual = false; poke(); };
    return { resize, poke, push(t) { const s = t.checked ? 1 : -1; if (!calm.matches && !t.drag && (t.a * s < 0 || t.v * s < 0)) t.v = s * 6.4; poke(); }, centre(i) { const [x, y] = spot(i), r = element.getBoundingClientRect(), a = to(x, y, .7), b = to(x + ARM, y, .7); return { x: r.left + a[0], reach: b[0] - a[0] }; }, destroy() { cancelAnimationFrame(raf); raf = 0; io.disconnect(); gl.deleteBuffer(quad); gl.deleteProgram(p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
