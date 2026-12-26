/**
 * Zip reveal: a heavy brass zip in thick canvas. Pull it along and the cloth parts over whatever you put inside.
 *
 *   const zip = mount(element, { content: node });          // a node, or { title, text }
 *   element.addEventListener('zip-reveal:change', e => e.detail.open);
 *   zip.toggle(); zip.slot; zip.destroy();                   // slot: the element behind the cloth, for portals
 *
 * How it works, the parts that matter:
 *  1. Your content is ordinary HTML lying behind the canvas. Where the zip is open the canvas is clear,
 *     apart from the shadow the cloth throws in.
 *  2. The mouth is a lens between the closed end and the slider. The cloth is pushed back from it, so the
 *     weave, the seams and the stitching bunch up beside the opening instead of being cut away.
 *  3. Teeth are spaced along the curved edge by its true length and turn with it.
 *  4. Slider, pull and tooth were modelled once and baked from above as surface directions, occlusion and
 *     height (brass.webp); every frame relights them, so the pull catches the window as it swings.
 *  5. The pull is a rope: a finger moves the slider only once the pull has turned and gone tight.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), GAP = .042, PITCH = .080, PULL = .80, MAXTEETH = 60;
const BASE = /* glsl */`#version 300 es
precision highp float;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
uniform vec2 uRes,uHalf,uLean; uniform float uTime,uPpu; uniform vec3 uCloth,uWall; out vec4 o;
const vec3 L=normalize(vec3(-.58,.62,.60)), KEY=vec3(1.,.955,.89)*2.6;
float box(vec3 r,vec3 d,vec2 s,float e){ float k=dot(r,d); if(k<=0.) return 0.; vec3 x=normalize(cross(vec3(0.,0.,1.),d)),y=cross(d,x); vec2 q=abs(vec2(dot(r,x),dot(r,y))/k); vec2 m=smoothstep(s+e,s-e,q); return m.x*m.y; }
vec3 film(vec3 c){ c*=.74; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.16); vec2 v=gl_FragCoord.xy/uRes-.5; c*=1.-.36*dot(v,v); return pow(clamp(c,0.,1.),vec3(1./2.2)); }`;
const CLOTH = BASE + /* glsl */`uniform vec4 uLens; uniform float uSlide,uTo;   // lens: left end, right end, rise above, drop below
float rr(vec2 p,vec2 h,float r){ vec2 q=abs(p)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
// the mouth, 0 at its ends and 1 in the middle; soft lets the cloth further out ease into it without a corner
float bow(float x,float soft){ float t=clamp((x-.5*(uLens.x+uLens.y))/max(uLens.y-uLens.x,.10+1.3*soft)+.5,-.8,1.8),f=4.*t*(1.-t)*(1.-.30*(t-.45)); return max(.5*(f+sqrt(f*f+soft*soft))-soft*.22*smoothstep(-.2,1.,f),0.)*smoothstep(-1.7,-.3,f*step(f,0.)); }
vec2 lens(float x){ return vec2(bow(x,.02),(bow(x+.006,.02)-bow(x-.006,.02))/.012); }
float gap(float x){ return ${GAP.toFixed(3)}*smoothstep(-.075,-.055,x-uLens.x)*smoothstep(-.075,-.055,uTo-x); }
// x: distance from the tape's edge along the cloth, y: how hard it is bunched, z: straight distance
vec3 lie(vec2 p,out float up){ up=p.y>=0.?1.:-1.; float a=up>0.?uLens.z:uLens.w, g=gap(p.x), e0=g+a*lens(p.x).x, d0=abs(p.y)-e0; float s=mix(.02,.42,smoothstep(.0,.34,d0)); vec2 f=vec2(bow(p.x,s),(bow(p.x+.006,s)-bow(p.x-.006,s))/.012); g=mix(g,${GAP.toFixed(3)},smoothstep(.02,.16,d0)); float e=g+a*f.x, d=abs(p.y)-e, c=1./sqrt(1.+f.y*f.y*a*a), H=uHalf.y; float back=d*(H-g)/max(H-e,.05); return vec3(mix(d*c,back,smoothstep(.10,.65,d)),(e-g)/H,d0*c); }
float stitch(float along,float off,float w){ float s=(fract(along)-.5)*.62; vec2 q=vec2(max(abs(s)-.17,0.)*.095,off); return smoothstep(w,w*.45,length(q)); }
float hills(vec2 p){ float up; vec3 y=lie(p,up); float r=y.x, b=y.y, sd=rr(p,uHalf,.20); float h=0.;
  h+=.075*(1.-exp(sd*7.));                                                       // stuffed towards the middle, thin at the hem
  float hem=-sd; h-=.030*exp(-pow((hem-.13)/.035,2.)); h+=.026*(n2(p*7.5+up*3.)-.5)*smoothstep(.5,.16,hem)*smoothstep(.05,.12,hem);
  float fold=smoothstep(.205,.235,r); h+=.026*fold; h-=.018*exp(-pow((r-.300)/.022,2.)); h+=.030*(n2(vec2(p.x*7.+up*9.,r*2.2))-.5)*exp(-max(r-.30,0.)*4.)*fold;
  float w=n2(vec2(p.x*1.5+up*4.,3.)); h+=b*fold*.150*(sin(r*(11.+3.*w)+w*7.-1.2)*.5+.5)*smoothstep(.25,.55,r)*smoothstep(.02,.30,hem);   // pushed-back cloth rolls into folds
  vec2 s=p-vec2(uSlide,0.); float l=length(s); h+=.050*b*0.+.030*sin(atan(s.y,s.x)*13.+n2(s*3.)*4.)*exp(-l*1.7)*smoothstep(.15,.45,l)*fold*smoothstep(.02,.3,hem);
  h+=.085*n2(p*1.25+up)*fold+.030*n2(p*vec2(3.1,4.4)+up*7.)*fold+.012*n2(p*9.+up*7.)*fold; h+=.040*exp(-max(r,0.)*9.)*b*2.; h+=.012*sqrt(max(1.-pow((r-.022)/.024,2.),0.)); return h; }
void main(){ vec2 px=(gl_FragCoord.xy-.5*uRes)/uPpu; float sd=rr(px,uHalf,.20), aa=1./uPpu; vec3 col=vec3(0.); float alpha=1.;
  // the wall it hangs on
  if(sd>-.02){ float s=1.; vec2 q=px-vec2(.10,-.11); float near=smoothstep(-.10,.16,rr(q,uHalf,.22)),far=smoothstep(-.30,.75,rr(px-vec2(.26,-.34),uHalf,.3)); float g=n2(px*60.)*.5+n2(px*140.)*.5; float pool=mix(1.04,.70,smoothstep(.0,6.,length(px-vec2(-1.8,1.6)))); vec3 w=uWall*(.97+.05*g); col=w*(KEY*L.z*near*mix(.55,1.,far)*pool+vec3(.40,.42,.46)*mix(.45,1.,near)*mix(.75,1.,far)); }
  if(sd<.012){ float up; vec3 y=lie(px,up); float r=y.x;
    if(y.z<0.){ vec2 f=lens(px.x); float g=gap(px.x), top=g+uLens.z*f.x-px.y, bot=px.y+g+uLens.w*f.x, left=px.x-uLens.x; float lit=lens(px.x+.10).x*uLens.z+g-px.y; float sh=.86*exp(-max(lit,0.)*5.2)+.30*exp(-max(top,0.)*1.7)+.34*exp(-bot*9.)+.35*exp(-max(left,0.)*3.); float deep=1.-smoothstep(.05,.40,f.x*uLens.z); sh=max(sh,deep*.93); alpha=clamp(sh,0.,.97); col=vec3(.012,.010,.020); }
    else { const float e=.005; float h=hills(px); vec3 N=normalize(vec3(-(hills(px+vec2(e,0.))-h)/e,-(hills(px+vec2(0.,e))-h)/e,1.)); float tape=1.-smoothstep(.205,.215,r); 
      // canvas: warp over weft, with a thicker cord every few threads
      vec2 q=vec2(px.x,up*r+up*.5); const float F=300.; vec2 th=q*F; float fade=smoothstep(2.6,1.1,F*aa); float over=sign(sin(th.x*.5)*sin(th.y*.5)+1e-4); float weave=over>0.?abs(cos(th.x*.5)):abs(cos(th.y*.5)); vec2 wn=over>0.?vec2(cos(th.x),0.):vec2(0.,cos(th.y)); vec2 slub=vec2(n2(vec2(q.x*F*.16,q.y*2.)),n2(vec2(q.x*2.,q.y*F*.16)));
      float rib=sin(px.x*230.+abs(fract(r*22.)-.5)*14.); float grain=mix((weave-.6)*.45,rib*.12,tape)*fade; N=normalize(N+vec3(wn*(1.-tape)*.16*fade+(slub-.5)*.09,0.));
      vec3 c=uCloth*(1.+grain)*(.90+.20*(slub.x*.5+slub.y*.5)); c=mix(c,uCloth*.62*(1.+grain),tape); float worn=smoothstep(.55,.85,n2(px*5.)*.6+n2(px*17.)*.4); c=mix(c,c*1.18+.012,worn*.5);
      float lam=max(dot(N,L),0.); float ao=1.-.55*exp(-pow((r-.205)/.030,2.))*tape-.45*smoothstep(.09,.0,r); float hem=-sd; ao*=mix(.62,1.,smoothstep(0.,.10,hem)); ao*=1.-.35*exp(-pow((hem-.13)/.022,2.)); float sh=1.; if(up>0.) sh=1.-.55*tape*smoothstep(.12,.215,r); vec3 V=normalize(vec3(uLean*.4-px*.10,1.));
      float sheen=pow(1.-max(dot(N,V),0.),3.); vec3 H=normalize(L+V); float gl=pow(max(dot(N,H),0.),14.); col=c*mix(1.08,.66,smoothstep(.3,4.2,length(px-vec2(-1.5,1.1))))*(KEY*lam*.92*sh+(vec3(.40,.43,.50)+.10*N.y)*ao)*mix(.55,1.,ao)+mix(uCloth,vec3(1.),.45)*(gl*.13*sh+sheen*.25);
      // stitching: thick waxed thread in two rows by the zip and one round the hem
      float st=max(stitch(px.x*10.,r-.262,.0125),stitch(px.x*10.+.5,r-.335,.0125)); bool side=abs(px.x)-uHalf.x>abs(px.y)-uHalf.y; vec2 ed=uHalf-.20; vec2 qd=max(abs(px)-ed,0.); float along=side&&abs(px.y)<ed.y?px.y:px.x; if(abs(px.x)>ed.x&&abs(px.y)>ed.y) along=atan(qd.y,qd.x)*.07; float hs=stitch(along*10.,hem-.13,.0125); st=max(st,hs); float sgn=0.; if(st>.0){ float off=hs>0.?(hem-.13):(abs(r-.262)<abs(r-.335)?r-.262:r-.335); vec3 tn=normalize(vec3(side&&hs>0.?-sign(px.x)*off*60.:0.,(hs>0.?-sign(px.y):up)*off*60.*(side&&hs>0.?0.:1.),1.)); vec3 tc=mix(uCloth,vec3(1.,.86,.62),.80)*(.80+.25*sin((along+px.x)*400.)*fade); tc=tc*(KEY*max(dot(tn,L),0.)*.75+.38); col=mix(col,tc,st); }
      col*=1.-.30*smoothstep(.02,.0,abs(st-.0))*0.;
      alpha=1.; float cut=smoothstep(-aa,aa,y.z); alpha=mix(.93,1.,cut); col*=cut; }
    // the hem's edge against the wall
    float k=smoothstep(aa,-aa,sd); if(k<1.&&sd>-.02){ vec2 q=px-vec2(.10,-.11); vec3 w=uWall*(KEY*L.z*smoothstep(-.10,.16,rr(q,uHalf,.22))*.8+vec3(.40,.42,.46)*.22); col=mix(w,col,k); } }
  vec3 out_=film(col)+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014*step(.99,alpha); if(alpha<1.) out_=film(col); 
  o=vec4(out_*alpha,alpha); }`;
// brass parts: each instance is a place, a turn, a size and which part
const PART_V = /* glsl */`#version 300 es
precision highp float; layout(location=1) in vec4 aPose; layout(location=2) in vec4 aPart; uniform vec2 uRes; uniform float uPpu; uniform vec4 uCast; out vec2 vL; flat out vec4 vI; flat out vec2 vR; out vec2 vW;
const vec4 S[3]=vec4[3](vec4(.72,.60,0.,0.),vec4(.24,.24,0.,0.),vec4(.36,1.04,0.,-.40));
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); int k=int(aPart.x+.5); vec4 s=S[k]; vec2 l=(c-.5)*s.xy*(1.+uCast.w)+s.zw; vL=(l-s.zw)/s.xy+.5; vec2 r=vec2(cos(aPose.z),sin(aPose.z)); vec2 q=vec2(l.x*r.x-l.y*r.y,l.x*r.y+l.y*r.x)*aPose.w+aPose.xy+uCast.xy*aPart.y; vI=aPart; vR=r; vW=q; gl_Position=vec4(q*uPpu/uRes*2.,0.,1.); }`;
const PART_F = BASE + /* glsl */`uniform sampler2D tBrass; uniform vec4 uCast; uniform vec3 uMetal; in vec2 vL,vW; flat in vec4 vI; flat in vec2 vR;
const vec4 A[3]=vec4[3](vec4(4.,4.,512.,426.),vec4(4.,440.,224.,224.),vec4(526.,0.,265.,768.));
vec2 spot(vec2 u){ vec4 a=A[int(vI.x+.5)]; u=clamp(u,.004,.996); return vec2((a.x+u.x*a.z)/800.,(a.y+(1.-u.y)*a.w)/1536.); }
float cover(vec2 u,float l){ vec2 e=step(vec2(0.),u)*step(u,vec2(1.)); return textureLod(tBrass,spot(u)+vec2(0.,.5),l).r*e.x*e.y; }
vec3 studio(vec3 r){ vec3 c=mix(uWall*.12,vec3(.42,.42,.43),smoothstep(-.2,1.,r.z)); float o_=r.y*.9-r.x*.5; c*=.35+.65*smoothstep(-.25,-.02,o_); c+=vec3(1.,.97,.93)*1.95*smoothstep(-.12,.50,o_)*smoothstep(.25,.8,r.z); float w=box(r,normalize(vec3(-.52,.55,.66)),vec2(.26,.36),.05); vec3 d=normalize(vec3(-.52,.55,.66)),x=normalize(cross(vec3(0.,0.,1.),d)); float b=abs(dot(r,x)/max(dot(r,d),.1)); c+=vec3(1.,.97,.92)*w*(1.-.8*smoothstep(.03,.015,b))*5.6; c+=vec3(1.,.95,.88)*box(r,normalize(vec3(.16,-.30,.94)),vec2(.60,.055),.05)*1.7; c+=vec3(1.,.93,.84)*box(r,normalize(vec3(.90,-.10,.35)),vec2(.60,.14),.06)*3.; return c; }
void main(){ vec2 u=vL; if(uCast.z>.5){ float a=0.; float sp=uCast.w*.17; for(int i=0;i<5;i++) for(int j=0;j<5;j++) a+=cover(u+(vec2(i,j)-2.)*sp*vec2(1.,int(vI.x+.5)==2?.346:1.),2.); a=a/25.*vI.z; o=vec4(vec3(.01,.012,.03)*a,a); return; }
  float a=cover(u,0.); if(a<.004) discard; vec3 t=textureLod(tBrass,spot(u),0.).rgb; vec2 n=(t.xy*2.-1.); n=vec2(n.x*vR.x-n.y*vR.y,n.x*vR.y+n.y*vR.x); vec3 N=vec3(n,sqrt(max(1.-dot(n,n),0.03))); float ao=t.z; 
  vec2 g=(vI.x>1.5?vL*vec2(.36,1.04):vL*.7)+vI.w*3.; vec2 br=vI.x>1.5?vec2(g.x*300.,g.y*9.):vec2(g.x*9.,g.y*300.); float b1=n2(br)-.5; vec2 bd=vI.x>1.5?vec2(b1,0.):vec2(0.,b1); bd=vec2(bd.x*vR.x-bd.y*vR.y,bd.x*vR.y+bd.y*vR.x); float flat_=smoothstep(.75,.99,N.z); float scr=smoothstep(.93,.99,n2(vec2(g.x*22.+g.y*46.,g.x*220.-g.y*105.))); N=normalize(N+vec3(bd*.075*flat_,0.)+vec3((n2(g*34.)-.5)*.05,(n2(g*34.+7.)-.5)*.05,0.)+vec3(.05,-.03,0.)*scr);
  vec3 V=normalize(vec3(uLean*.5-vW*.12,1.)); vec3 r=reflect(-V,N); float tarn=smoothstep(.55,.95,1.-ao)*.6+.35*smoothstep(.5,.8,n2(g*9.+3.)*.6+n2(g*31.)*.4)*(1.-smoothstep(.4,.9,1.-N.z)); vec3 base=mix(uMetal,uMetal*vec3(.60,.50,.40),tarn); vec3 F=base+(1.-base)*pow(1.-max(dot(N,V),0.),5.); vec3 c=F*studio(r)*mix(.30,1.,ao*ao)+base*KEY*max(dot(N,L),0.)*.14*ao; if(r.z<.1) c=mix(c,base*uCloth*1.3,smoothstep(.1,-.5,r.z)*.7); c+=vec3(1.,.93,.82)*scr*.05*flat_;
  c*=vI.z; o=vec4((film(c)+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.012)*a,a); }`;

const CSS = `.zr{position:relative;overflow:hidden;isolation:isolate;background:#c9c9c7}.zr>canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:1}
.zr-in{position:absolute;display:grid;place-items:center;overflow:hidden;color:var(--zr-ink,#2b1503);font-family:var(--zr-font,"Zip Sans",ui-sans-serif,sans-serif);background-color:var(--zr-lining,#f2a33a);background-image:var(--zr-weave)}.zr-in[inert]{visibility:hidden}.zr-slot{max-width:100%;text-align:center;opacity:var(--zr-seen,0)}.zr-title{margin:0;font-weight:700;font-size:var(--zr-big,56px);line-height:1;letter-spacing:-.035em}.zr-title+p{margin:.7em 0 0;font-weight:500;font-size:var(--zr-small,19px);line-height:1.3}
.zr-hit{position:absolute;left:0;top:0;z-index:2;margin:0;padding:0;border:0;background:none;cursor:grab;border-radius:26px;outline:0;touch-action:pan-y;-webkit-tap-highlight-color:transparent;will-change:transform}.zr-hit:active{cursor:grabbing}.zr-hit:focus-visible{outline:2.5px solid #fff;outline-offset:2px;box-shadow:0 0 0 7px #0c1a4a}
.zr.flat .zr-cloth{position:absolute;z-index:1;pointer-events:none;-webkit-mask:linear-gradient(#0000,#000 9%,#000 91%,#0000);mask:linear-gradient(#0000,#000 9%,#000 91%,#0000)}.zr-cloth img{position:absolute;inset:0;width:100%;height:100%;transition:opacity .35s}.zr-cloth img[data-off]{opacity:0}@media (prefers-reduced-motion:reduce){.zr *{transition:none!important}}`;

export function mount(element, options = {}) {
  const o = { open: false, content: { title: 'You found it', text: 'Doors open at seven. Bring a friend.' }, cloth: '#29457c', lining: '#f2a33a', metal: '#f0b765', wall: '#d3d4d3', labels: {}, ...options }, words = { open: 'Open the zip', close: 'Close the zip', ...o.labels }, calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const face = new FontFace('Zip Sans', `url(${url('familjengrotesk.woff2')})`, { weight: '400 700' }); document.fonts.add(face); face.load().catch(() => {});
  const css = make('style'), inside = make('div', 'zr-in'), slot = make('div', 'zr-slot'), hit = make('button', 'zr-hit'); css.textContent = CSS; hit.type = 'button'; inside.id = `zr-${Math.random().toString(36).slice(2, 8)}`; hit.setAttribute('aria-controls', inside.id); inside.append(slot); if (o.content instanceof Node) slot.append(o.content); else if (o.content) { slot.append(make('p', 'zr-title', o.content.title || '')); if (o.content.text) slot.append(make('p', '', o.content.text)); }
  inside.style.setProperty('--zr-lining', o.lining); inside.style.setProperty('--zr-weave', `url(${twill()})`); element.classList.add('zr'); element.append(css, hit, inside); let open = !!o.open, dead = false, stage = null, cloth = null, ro = null;
  const tell = () => { hit.setAttribute('aria-expanded', String(open)); hit.setAttribute('aria-label', open ? words.close : words.open); inside.inert = !open; }; tell();
  const state = v => { if (v === open) return; open = v; tell(); element.dispatchEvent(new CustomEvent('zip-reveal:change', { bubbles: true, detail: { open } })); };
  const toggle = (to = !open) => { if (stage) stage.run(to ? 1 : 0); else { state(!!to); flat(); } };
  const api = { get open() { return open; }, slot, toggle, destroy() { dead = true; ac.abort(); stage?.destroy(); ro?.disconnect(); document.fonts.delete(face); [css, inside, hit, cloth].forEach(e => e?.remove()); element.classList.remove('zr', 'flat'); delete element.dataset.ready; } };
  let moved = false; on(hit, 'click', e => { if (moved) { moved = false; if (e.detail) return; } toggle(); });

  function place(half, ppu, W, H) { const w = half[0] * 2 * ppu - 24, h = half[1] * 2 * ppu - 24; Object.assign(inside.style, { left: `${(W - w) / 2}px`, top: `${(H - h) / 2}px`, width: `${w}px`, height: `${h}px`, borderRadius: '20px' }); const long = (half[0] * 2 - 1.10) * ppu; inside.style.setProperty('--zr-big', `${clamp(long * .125, 24, 88)}px`); inside.style.setProperty('--zr-small', `${clamp(long * .038, 14, 24)}px`); slot.style.maxWidth = `${long * .64}px`; slot.style.transform = `translateX(${-.19 * ppu}px)`; }   // centred in the mouth when it is fully open
  function flat() { // no WebGL: two photographs, zip shut and zip open; the open one is clear where the mouth is, so your content still shows
    if (dead) return; element.classList.add('flat'); const W = element.clientWidth || 600, H = element.clientHeight || 400, half = [2.15, 1.42, Math.min(W * (W < 600 ? .92 : .84) / 4.3, H * .76 / 2.84)], ppu = half[2], w = half[0] * 2 * ppu, h = half[1] * 2 * ppu; place(half, ppu, W, H); slot.style.setProperty('--zr-seen', 1); if (!cloth) { cloth = element.appendChild(make('div', 'zr-cloth')); for (const f of ['shut', 'open']) { const i = cloth.appendChild(make('img')); i.alt = ''; i.src = url(`${f}.webp`); } } [...cloth.children].forEach((i, k) => k === +open ? delete i.dataset.off : i.dataset.off = '');
    const iw = w / .84, ih = iw * .75, s = (open ? 2.15 - .62 : -(2.15 - .56)) * ppu; Object.assign(cloth.style, { left: `${(W - iw) / 2}px`, top: `${(H - ih) / 2}px`, width: `${iw}px`, height: `${ih}px` }); Object.assign(hit.style, { width: `${.5 * ppu}px`, height: `${1.2 * ppu}px`, transform: `translate(${W / 2 + s - .25 * ppu}px,${H / 2 - .28 * ppu}px)` }); element.dataset.ready = ''; }
  const fallback = e => { if (dead) return; console.warn('zip-reveal: no WebGL, using plain cloth', e?.message || e); flat(); ro = new ResizeObserver(flat); ro.observe(element); };
  /** Panel half width and height in world units, and pixels per unit. */
  function fit(W, H) { const a = clamp(W / H, .7, 1.75), hw = a >= 1.1 ? 2.15 : 1.45 + (a - .7) * 1.75, hh = a >= 1.1 ? 1.42 : 1.36; return [hw, hh, Math.min(W * (W < 600 ? .92 : .84) / (hw * 2), H * .76 / (hh * 2))]; }
  try { build(); } catch (e) { stage = null; element.querySelector(':scope>canvas')?.remove(); fallback(e); } return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s'; element.append(canvas); const P = painter(canvas, { alpha: true, premultipliedAlpha: true }), { gl } = P, weave = P.program(CLOTH), part = P.program(PART_F, PART_V), tex = P.texture(0, { mips: true }), vao = gl.createVertexArray(), buf = gl.createBuffer(), rgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(c => (c / 255) ** 2.2); }, INST = MAXTEETH * 2 + 8, data = new Float32Array(INST * 8);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); [1, 2].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
    let W = 1, H = 1, half = [2.15, 1.42, 200], x0 = -1.8, x1 = 1.8, S = 0, v = 0, goal = null, grab = null, th = 0, om = 0, amp = 0, av = 0, time = 0, px = 0, py = 0, cx = 0, cy = 0, ring = 0, up = false, last = 0, was = 0, ticker = null, frac = open ? 1 : 0; const a0 = () => x0 + .20, a1 = () => x1 - .26, wide = l => Math.min(l * (half[0] < 1.9 ? .36 : .285), half[1] - .56);
    function resize(r) { W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); const f = up ? (S - a0()) / (a1() - a0()) : frac; half = fit(W, H); x0 = -half[0] + .36; x1 = half[0] - .36; S = a0() + (a1() - a0()) * clamp(f, 0, 1); amp = wide(S - .12 - x0); place(half, half[2], W, H); }
    const lens = (x, a, b) => { const t = clamp((x - a) / Math.max(b - a, .1), 0, 1); return 4 * t * (1 - t) * (1 - .3 * (t - .45)); };
    function step(dt) {
      time += dt; const quiet = calm.matches; let live = false; const old = v;
      if (grab?.live) { // the pull is a rope: it turns to the finger first and only then drags the slider
        const dx = grab.x - S, dy = grab.y, reach = Math.sqrt(Math.max(0, .72 * .72 - dy * dy)), to = dx > reach ? grab.x - reach : dx < -reach ? grab.x + reach : S; v += ((to - S) * 420 - v * 34) * dt; goal = null; live = true; }
      else if (goal != null) { const d = goal - S; if (quiet) { S = goal; v = 0; } else v += (clamp(d * 13, -4.4, 4.4) - v) * Math.min(1, dt * 11); if (Math.abs(d) < .002 && Math.abs(v) < .02) { S = goal; v = 0; goal = null; } live = true; }
      else v *= Math.exp(-dt * 6.5);
      S += v * dt; if (S < a0()) { S = a0(); if (v < -.4) om -= v * 1.6; v = Math.max(0, -v * .12); } if (S > a1()) { S = a1(); if (v > .4) om -= v * 1.6; v = Math.min(0, -v * .12); } if (Math.abs(v) > .004) live = true;
      const tooth = Math.floor(S / PITCH); if (tooth !== last) { last = tooth; if (!quiet) om += (Math.random() - .5) * Math.min(3, Math.abs(v)) * 1.1; }   // every tooth is a small knock
      if (quiet) { th = 0; om = 0; } else { let turn; if (grab?.live) { const want = clamp(Math.atan2(grab.x - S, -grab.y), -1.9, 1.9); turn = (want - th) * 260 - om * 21; } else { const tow = goal != null ? clamp(v * .42, -1.25, 1.25) : 0; turn = -21 * Math.sin(th) - om * 1.7 - (v - old) / dt * .10 * Math.cos(th) + (goal != null ? (tow - th) * 60 - om * 4 : 0); } om += turn * dt; th += om * dt; if (Math.abs(th) > 2) { th = clamp(th, -2, 2); om *= -.3; } if (Math.abs(om) + Math.abs(th) > .004) live = true; }
      const l = S - .12 - x0, want = wide(l); if (quiet) { amp = want; av = 0; } else { av += ((want - amp) * 190 - av * 14) * dt; amp += av * dt; if (Math.abs(av) + Math.abs(want - amp) > .002) live = true; }
      const f = (S - a0()) / (a1() - a0()); if ((f > .5) !== open && (grab?.live || Math.abs(v) > .001 || goal == null || quiet)) state(f > .5); slot.style.setProperty('--zr-seen', clamp(f * 2.6 - .35, 0, 1).toFixed(3));
      const m = quiet ? 0 : 1; cx += (px * m - cx) * Math.min(1, dt * 4); cy += (py * m - cy) * Math.min(1, dt * 4); if (Math.abs(px * m - cx) + Math.abs(py * m - cy) > .004) live = true; return live; }
    /** Where every tooth stands: spaced by true length along the curved edge, turned with it. */
    function pose() {
      let n = 0; const put = (x, y, a, s, kind, z, lit, seed) => { data.set([x, y, a, s, kind, z, lit, seed], n++ * 8); }, end = S - .12, l = end - x0, N = 72, rows = [];
      for (const s of [1, -1]) { const a = amp * (s > 0 ? 1 : 1.10), P = [], cum = [0]; for (let i = 0; i <= N; i++) { const x = end - l * i / N; P.push([x, GAP + a * lens(x, x0, end)]); if (i) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); } rows.push({ s, P, cum }); }
      const count = Math.min(MAXTEETH, Math.floor((x1 - x0) / PITCH)); rows.forEach(({ s, P, cum }) => { const L = cum[N]; let j = 1; for (let k = count; k-- > 0;) { const rest = x0 + (k + (s > 0 ? .25 : .75)) * (x1 - x0) / count; let x = rest, y = GAP, sl = 0; if (rest < end) { const q = (end - rest) / l * L; while (j < N && cum[j] < q) j++; const A = P[j - 1], B = P[j], f = clamp((q - cum[j - 1]) / (cum[j] - cum[j - 1] || 1), 0, 1); x = A[0] + (B[0] - A[0]) * f; y = A[1] + (B[1] - A[1]) * f; sl = (A[1] - B[1]) / (A[0] - B[0] || 1e-6); } const c = 1 / Math.hypot(1, sl), off = .028; put(x - sl * c * off, s * (y + c * off), s > 0 ? Math.PI + Math.atan(sl) : -Math.atan(sl), 1, 1, .035, 1, k * .37 + (s > 0 ? 0 : .5)); } });
      for (const x of [x0 - .045, x1 + .045]) for (const s of [1, -1]) put(x, s * .055, s > 0 ? Math.PI : 0, 1.28, 1, .05, .92, x + s); const teeth = n; put(S, 0, 0, 1, 0, .13, 1, .2); put(S - .01 + Math.sin(th) * .02, -.01, th, 1, 2, .30, 1, .7); return teeth; }
    function render() {
      if (!up) return; const k = canvas.width / W, ppu = half[2] * k, end = S - .12, common = p => { p.use(); p.f('uRes', canvas.width, canvas.height); p.f('uHalf', half[0], half[1]); p.f('uPpu', ppu); p.f('uTime', time); p.f('uLean', cx, cy); p.f('uCloth', ...rgb(o.cloth)); p.f('uWall', ...rgb(o.wall)); };
      gl.disable(gl.BLEND); common(weave); weave.f('uLens', x0, end, amp, amp * 1.10); weave.f('uSlide', S); weave.f('uTo', x1); P.draw(); const teeth = pose(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); common(part); part.i('tBrass', 0); part.f('uMetal', ...rgb(o.metal)); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const run = (from, n, cast) => { gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(from * 8, (from + n) * 8)); part.f('uCast', ...cast); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }; const dim = (i, a) => { const keep = data[i * 8 + 6]; data[i * 8 + 6] = a; return () => { data[i * 8 + 6] = keep; }; };
      let undo = []; for (let i = 0; i < teeth; i++) undo.push(dim(i, .62)); run(0, teeth, [.62, -.66, 1, .20]); undo.forEach(f => f()); run(0, teeth, [0, 0, 0, 0]);
      let u = dim(teeth, .72); run(teeth, 1, [.50, -.55, 1, .22]); u(); u = dim(teeth + 1, .62); run(teeth + 1, 1, [.34, -.38, 1, .26]); u(); run(teeth, 2, [0, 0, 0, 0]); gl.bindVertexArray(null); gl.disable(gl.BLEND);
      const w = .42 * half[2], h = 1.16 * half[2]; hit.style.width = `${w.toFixed(1)}px`; hit.style.height = `${h.toFixed(1)}px`; hit.style.transformOrigin = `${w / 2}px ${.26 * half[2]}px`; hit.style.transform = `translate(${(W / 2 + S * half[2] - w / 2).toFixed(1)}px,${(H / 2 - .26 * half[2]).toFixed(1)}px) rotate(${(-th).toFixed(4)}rad)`; }
    const at = e => { const r = element.getBoundingClientRect(); return [(e.clientX - r.left - W / 2) / half[2], (H / 2 - (e.clientY - r.top)) / half[2]]; };
    on(hit, 'pointerdown', e => { if (e.button) return; const [x, y] = at(e); grab = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x, y, live: false }; moved = false; try { hit.setPointerCapture(e.pointerId); } catch {} });
    on(hit, 'pointermove', e => { if (!grab || e.pointerId !== grab.id) return; [grab.x, grab.y] = at(e); if (!grab.live && Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) > 5) { grab.live = true; moved = true; } ticker?.poke(); if (calm.matches && grab.live) { S = clamp(grab.x, a0(), a1()); ticker?.redraw(); } });
    const drop = e => { if (!grab || e.pointerId !== grab.id) return; const live = grab.live; grab = null; if (live) { const f = (S + v * .12 - a0()) / (a1() - a0()); if (f > .84) goal = a1(); else if (f < .13) goal = a0(); if (e.type === 'pointercancel') moved = false; else setTimeout(() => { moved = false; }, 0); } ticker?.poke(); }; on(hit, 'pointerup', drop); on(hit, 'pointercancel', drop);
    on(hit, 'keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d && e.key !== 'Home' && e.key !== 'End') return; e.preventDefault(); goal = e.key === 'Home' ? a0() : e.key === 'End' ? a1() : clamp((goal ?? S) + d * (a1() - a0()) / 8, a0(), a1()); if (calm.matches) ticker?.redraw(); ticker?.poke(); });
    on(element, 'pointermove', e => { if (e.pointerType === 'touch') return; const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = 1 - (e.clientY - r.top) / r.height * 2; ticker?.poke(); }); on(element, 'pointerleave', () => { px = py = 0; ticker?.poke(); });
    stage = { run(to) { goal = to ? a1() : a0(); if (!ticker) { frac = to; state(!!to); goal = null; return; } if (calm.matches) ticker.redraw(); ticker.poke(); }, destroy() { ticker?.destroy(); gl.deleteBuffer(buf); gl.deleteVertexArray(vao); P.destroy(); canvas.remove(); } };
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (dead || !stage) return; const s = stage; stage = null; s.destroy(); fallback('context lost'); });
    picture(url('brass.webp')).then(img => { if (dead || !stage) return; tex.bind(); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); tex.picture(img, gl.RGBA, false); resize(1); up = true; amp = wide(S - .12 - x0); ticker = clock(element, on, calm, { step, render, resize, hz: 180, sleep: true }); canvas.style.opacity = 1; element.dataset.ready = ''; api.advance = ticker.advance; api.resume = ticker.resume; }).catch(e => { if (dead || !stage) return; const s = stage; stage = null; s.destroy(); fallback(e); });
  }
}
/** A small tile of woven lining, laid over its colour. */
function twill() { const c = document.createElement('canvas'); c.width = c.height = 240; const g = c.getContext('2d'); if (!g) return ''; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 240; i += 4) { g.strokeStyle = `rgba(110,45,0,${.08 + r() * .05})`; g.lineWidth = 1.3; for (const o of [0, -240]) { g.beginPath(); g.moveTo(i + o, 0); g.lineTo(i + o + 240, 240); g.stroke(); } } for (let i = 0; i < 2600; i++) { g.fillStyle = r() > .5 ? 'rgba(255,235,190,.07)' : 'rgba(90,30,0,.06)'; const x = r() * 240, y = Math.floor(r() * 240), l = 1 + r() * 5; g.fillRect(x, y, l, 1); g.fillRect(x - 240, y, l, 1); } return c.toDataURL(); }

/** The chores of a full-screen shader: compile, link, look up uniforms, load pictures. */
function painter(canvas, attrs = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', ...attrs }); if (!gl) throw new Error('WebGL2 is missing');
  const quad = gl.createBuffer(), bin = []; gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const VS = '#version 300 es\nin vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }';
  return { gl,
    program(src, vert = VS) {
      const p = gl.createProgram(), made = [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, src]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; });
      gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(made.map(h => gl.getShaderInfoLog(h)).join('\n') + gl.getProgramInfoLog(p)); made.forEach(h => gl.deleteShader(h)); bin.push(() => gl.deleteProgram(p));
      const seen = {}, at = n => seen[n] ??= gl.getUniformLocation(p, n); return { use: () => gl.useProgram(p), f: (n, ...v) => gl[`uniform${v.length}f`](at(n), ...v), v: (n, a) => gl[`uniform${a[0].length || 1}fv`](at(n), a.flat()), i: (n, k) => gl.uniform1i(at(n), k), m: (n, a) => gl.uniformMatrix3fv(at(n), false, a) };
    },
    texture(unit, { wrap = gl.CLAMP_TO_EDGE, mips = false } = {}) {
      const t = gl.createTexture(); bin.push(() => gl.deleteTexture(t)); const bind = () => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
      const set = () => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mips) { gl.generateMipmap(gl.TEXTURE_2D); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameteri(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); } };
      return { t, bind, picture(img, format = gl.RGBA, flip = true) { bind(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.texImage2D(gl.TEXTURE_2D, 0, format === gl.RED ? gl.R8 : gl.RGBA8, format, gl.UNSIGNED_BYTE, img); set(); }, blank(w, h) { bind(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); set(); }, finish() { bind(); set(); } };
    },
    /** Draw once into a half-float texture: everything that never changes is worked out here, not in every frame. */
    bake(tex, w, h, paint) { if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('Float targets are missing'); tex.blank(w, h); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.t, 0); gl.viewport(0, 0, w, h); paint(); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); tex.finish(); },
    draw() { gl.viewport(0, 0, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    destroy() { bin.forEach(f => f()); gl.deleteBuffer(quad); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
const picture = src => new Promise((yes, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => yes(i); i.onerror = () => no(new Error(`missing ${src}`)); i.src = src; });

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

/** One animation loop. step(dt) says whether anything still moves; at rest 20 pictures a second are drawn, and none with reduced motion. */
function clock(element, on, calm, { step, render, resize, hz = 120, sleep = false }) {
  let raf = 0, last = 0, seen = true, live = true, manual = false, dead = false; const pace = pacer(20), warm = performance.now() + 1200; // a few pictures at the start, so that shaders compile before the first touch and not during it
  const able = () => seen && !document.hidden && !manual && !dead, loop = () => { if (!raf && able() && (live || !(sleep || calm.matches) || !pace.calm || performance.now() < warm)) raf = requestAnimationFrame(frame); };
  const run = s => { let any = false; for (let k = Math.max(1, Math.ceil(s * hz - 1e-6)), h = s / k; k--;) any = step(h) || any; return any; };
  const size = () => { const r = pace.ratio(element.clientWidth || 1, element.clientHeight || 1, 1); resize(r, r / pace.scale); };
  function frame(now) {
    raf = 0; if (!live && !pace.due(now)) return loop(); const raw = last ? (now - last) / 1000 : 1 / 60; last = now;
    if (pace.tick(raw, live)) size();
    live = run(Math.min(raw, .1)); render(); loop(); }
  const wake = () => { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }, poke = () => { live = true; wake(); };
  const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }), ro = new ResizeObserver(() => { size(); if (!manual) { live = run(1 / 240); render(); } wake(); });
  size(); run(1 / 240); render(); io.observe(element); ro.observe(element); on(document, 'visibilitychange', wake); on(calm, 'change', poke); wake();
  return { poke, redraw(relay) { if (relay) size(); if (!manual) { live = run(1 / 240); render(); } wake(); }, advance(s) { manual = true; wake(); run(s); render(); }, resume() { manual = false; poke(); }, destroy() { dead = true; cancelAnimationFrame(raf); raf = 0; io.disconnect(); ro.disconnect(); } };
}
