/**
 * Enamel line: a line chart made the way enamel jewellery is made. The line is a polished brass inlay
 * between two colours of glass enamel, and a small steel ball rolls along it to the point you choose.
 *
 *   const chart = mount(element, { data: [{ label: 'Jan', value: 18 }], title: 'Letters sent', format: v => `${v}k` });
 *   element.addEventListener('enamel-line:change', e => e.detail);           // { index, label, value }
 *   element.addEventListener('enamel-line:select', e => e.detail);           // click, tap or Enter
 *   chart.setData([...]); chart.select(3); chart.replay(); chart.destroy();
 *
 * How it works, the parts that matter:
 *  1. The curve is measured once. When data changes a small float texture is filled with the distance to
 *     the line, how far along it is, its slope, and which side you are on. Everything reads from that.
 *  2. The enamel is clear glass over engine-turned metal. The cut lines are too fine to see one by one, so
 *     their tangent decides where light runs: that is the silk that moves when you lean.
 *  3. The ball rides arc length, not x, with a real speed limit. It slows uphill, runs downhill, drops
 *     into a cup at each point, and its turning is worked out from the distance rolled.
 *  4. The curve never overshoots the numbers (monotone cubic), and the scale starts at zero.
 *
 *   stage: any CSS colour for the backdrop (the words on it follow). edge: 'fade' melts the picture into the page.
 */
import { colour, ink, unfilm, hex, fade } from './stage-option.js';
const url = f => new URL(f, import.meta.url).href, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), MAX = 12, SEG = 160, BR = .100, TILT = .50, DIST = 15;
const BASE = /* glsl */`#version 300 es
precision highp float;
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
uniform vec2 uHalf;`;
// distance to the curve, how far along it, its slope there, height above it
const MEASURE = BASE + /* glsl */`uniform vec3 uSeg[${SEG + 1}]; uniform vec2 uPx; out vec4 o;
void main(){ vec2 p=(gl_FragCoord.xy/uPx*2.-1.)*uHalf; float best=1e3,s=0.,ty=0.,yc=p.x<uSeg[0].x?uSeg[0].y:uSeg[${SEG}].y; for(int i=0;i<${SEG};i++){ vec3 a=uSeg[i],b=uSeg[i+1]; vec2 e=b.xy-a.xy; float t=clamp(dot(p-a.xy,e)/max(dot(e,e),1e-9),0.,1.),d=length(p-a.xy-e*t); if(d<best){ best=d; s=mix(a.z,b.z,t); vec2 m=normalize(b.xy-uSeg[max(i-1,0)].xy), n=normalize(uSeg[min(i+2,${SEG})].xy-a.xy); ty=mix(m.y,n.y,t); } if(p.x>=a.x&&p.x<=b.x) yc=mix(a.y,b.y,(p.x-a.x)/max(b.x-a.x,1e-6)); } o=vec4(best,s,ty,p.y-yc); }`;
const FRAG = BASE + /* glsl */`uniform sampler2D tLine; uniform vec2 uRes,uPt[${MAX}]; uniform vec3 uEye,uX,uY,uZ,uBall,uTable,uTop,uLow,uFlat; uniform float uOwn; uniform vec4 uRange; uniform float uFoc,uTime,uDraw,uStep,uCount,uFocus,uPick; uniform mat3 uSpin; out vec4 o;
const float RIM=.040, DEEP=-.17, R=${BR}; const vec3 L=normalize(vec3(-.62,.42,.66)), BRASS=vec3(.97,.655,.295); const vec3 KEY=vec3(1.,.95,.87)*2.5;
float rr(vec2 p){ vec2 q=abs(p)-uHalf+.11; return length(max(q,0.))+min(max(q.x,q.y),0.)-.11; }
float box(vec3 r,vec3 d,vec2 s,float e){ vec3 x=normalize(cross(vec3(0.,0.,1.),d)),y=cross(d,x); float k=dot(r,d); if(k<=0.) return 0.; vec2 q=abs(vec2(dot(r,x),dot(r,y))/k); vec2 m=smoothstep(s+e,s-e,q); return m.x*m.y; }
// the studio: a tall window front left, a wide overhead panel behind the plate, a narrow strip on the right
vec3 studio(vec3 r,float e){ vec3 c=mix(uTable*.34,vec3(.13,.125,.125),smoothstep(-.15,.25,r.z)); c+=vec3(1.,.96,.90)*box(r,L,vec2(.36,.50),.03+e)*6.5; c+=vec3(.93,.97,1.)*box(r,normalize(vec3(-.10,.74,.66)),vec2(.62,.17),.07+e)*2.7; c+=vec3(1.,.93,.84)*box(r,normalize(vec3(.90,.05,.42)),vec2(.60,.13),.05+e)*4.2; return c; }
float ballShade(vec3 p){ vec3 c=uBall-p; float t=dot(c,L); if(t<=0.) return 1.; float d=length(c-L*t); float w=.010+.16*t; return smoothstep(R-w,R+w,d); }
float ballOcc(vec3 p){ vec3 c=uBall-p; float l=length(c); return 1.-.80*max(c.z,0.)/l*(R*R)/(l*l); }
vec3 metal(vec3 c,vec3 n,vec3 V,float e){ vec3 F=c+(1.-c)*pow(1.-max(dot(n,V),0.),5.); return F*studio(reflect(-V,n),e); }
float wire(float d,float w){ float a=fwidth(d)+1e-4; return smoothstep(w+a,w-a,abs(d))*min(1.,w*2./a); }
// the face of the plate, lit. mirrorOnly skips what a tiny reflection cannot show
vec3 face(vec2 p,vec3 V,bool plain){
  vec4 t=textureLod(tLine,p/uHalf*.5+.5,0.); float d=t.x, side=t.w, aa=plain?.004:max(fwidth(d),.0012); vec3 P=vec3(p,0.);
  float in_x=smoothstep(uRange.x-.002,uRange.x+.002,p.x)*smoothstep(uRange.y+.002,uRange.y-.002,p.x), under=smoothstep(.003,-.003,side)*in_x*smoothstep(uRange.z-.002,uRange.z+.002,p.y);
  // engine turning: waves below the line, rays above it
  vec2 a=normalize(vec2(1.,.30*cos(p.x*5.2+p.y*1.4))), c=normalize(p-vec2(uHalf.x*.15,-uHalf.y*2.1)); vec2 g=mix(c,a,under); vec3 H=normalize(L+V), H2=normalize(normalize(vec3(.35,.80,.75))+V);
  float ph=mix(atan(c.x,c.y)*620.,(p.y-.0577*sin(p.x*5.2+p.y*1.4))*250.,under), fine=plain?0.:sin(ph)*clamp(1.6-fwidth(ph)*.9,0.,1.); float k=dot(vec3(g,0.),H)+fine*.030, k2=dot(vec3(g,0.),H2)-fine*.030; float silk=.62*pow(max(1.-k*k,0.),mix(46.,30.,under))+.52*pow(max(1.-k2*k2,0.),30.);
  vec3 tint=mix(uTop,uLow,under); float cloud=plain?.5:n2(p*3.1)*.6+n2(p*9.)*.4; vec3 col=tint*(.16+.10*cloud)+tint*silk*mix(1.05,1.55,under)*(1.+.16*fine)+vec3(.9,.8,.5)*tint*pow(silk,3.)*.35;
  vec2 bub=floor(p*46.); float sp=h2(bub); vec2 bo=fract(p*46.)-.5-.3*(vec2(h2(bub+3.),h2(bub+9.))-.5); if(!plain) col*=1.+(sp>.965?1.:0.)*smoothstep(.10,.02,length(bo))*.9;             // the odd bubble that never came out
  float rimd=-rr(p)-RIM*1.9; float sh=plain?1.:ballShade(P), oc=ballOcc(P); float rs=smoothstep(-.010,.030,-rr(p+L.xy/L.z*.045)-RIM*1.6); sh*=rs; oc*=1.-.45*exp(-max(rimd,0.)*22.);
  float key=max(L.z,0.); vec3 lit=(KEY*key*sh*.62+vec3(.42,.44,.46)*oc); vec3 outc=col*lit;
  // glass skin: slow orange peel, and a lip where it climbs the brass
  vec3 n=vec3(p*vec2(.040,.050),1.); vec2 across=vec2(-t.z,sqrt(max(1.-t.z*t.z,0.)))*(side>0.?1.:-1.); const float W=.032;
  if(!plain){ n.xy+=(vec2(n2(p*7.),n2(p*7.+31.))-.5)*.0045; float lip=exp(-max(d-W,0.)*85.); n.xy+=across*lip*.08; n.xy+=normalize(p+1e-4)*0.; vec2 e=vec2(.002,0.); vec2 rg=vec2(rr(p+e)-rr(p-e),rr(p+e.yx)-rr(p-e.yx))/.004; n.xy-=rg*exp(-max(rimd,0.)*55.)*.10; n=normalize(n); outc*=1.-.40*exp(-max(d-W,0.)*60.)*step(W,d); }
  vec3 r=reflect(-V,n); float F=.045+.955*pow(1.-max(dot(n,V),0.),5.); vec3 mir=vec3(.16,.17,.18)*smoothstep(-.3,1.,r.y)+studio(r,plain?.2:.05)*smoothstep(.72,.62,r.z)*.6; { vec3 w=normalize(vec3(-.104,.545,.82)),x=normalize(cross(vec3(0.,0.,1.),w)),y=cross(w,x); vec2 q=vec2(dot(r,x),dot(r,y))/max(dot(r,w),.1); q.x+=q.y*.35; vec2 b=smoothstep(vec2(.066,.082)+.007,vec2(.066,.082)-.007,abs(q)); mir+=vec3(1.,.97,.93)*b.x*b.y*smoothstep(.004,.012,abs(q.x))*smoothstep(.004,.012,abs(q.y-.01))*1.7; }   // the enamel is a little domed, so the window shows in it, curved
 
  if(!plain&&r.z>0.){ vec3 q=P-uBall; float b=dot(q,r),cc=dot(q,q)-R*R,h=b*b-cc; if(h>0.&&-b>0.){ vec3 m=normalize(P+r*(-b-sqrt(h))-uBall); mir=mix(mir,studio(reflect(r,m),.1)*.62*vec3(.94,.96,1.),smoothstep(0.,.0012,h)); } }
  outc=outc*(1.-F)+mir*F;
  // thin wires: the scale, the two ends and the base
  float y=(p.y-uRange.z)/uStep, wy=abs(fract(y+.5)-.5)*uStep, on=step(-.2,y)*step(p.y,uRange.w+.01)*in_x; float thin=wire(wy,.0036)*on*step(.5,y), base=wire(p.y-uRange.z,.0075)*in_x; float ends=max(wire(p.x-uRange.x,.0055),wire(p.x-uRange.y,.0055))*under;
  vec3 wn=normalize(vec3(0.,clamp((fract(y+.5)-.5)*uStep/.006,-1.,1.)*.5,1.)); vec3 wc=metal(BRASS,wn,V,.35)*.8+BRASS*KEY*key*.13*sh; outc=mix(outc,wc*.62*mix(.55,1.,oc),thin*mix(.62,.80,under)); outc=mix(outc,wc*oc,max(base,ends)*.95);
  // the line: a crowned strip with a channel milled down the middle for the ball
  float cup=9.; vec2 cv=vec2(0.); if(d<.075) for(int i=0;i<int(uCount);i++){ vec2 q=p-uPt[i]; float l=length(q); if(l<cup){ cup=l; cv=q/max(l,1e-4); } }
  const float C=.058; float body=min(d-W,cup-C); if(body<aa*2.){
    float x=clamp(d/W,0.,1.); float well=0.; float slope=.95*x*x*x-1.15*exp(-pow((x-.40)/.20,2.)); vec2 dir=across; if(cup<C+.002&&cup-C<d-W+.02){ float z=cup/C; slope=z>.84?.9*smoothstep(.84,1.,z):-1.35*smoothstep(.42,.60,z)*smoothstep(.86,.78,z); dir=cv; well=smoothstep(.95,.70,z)*max(dot(cv,normalize(L.xy))*z,0.); }
    vec3 m=normalize(vec3(dir*slope,1.)); float brush=(n2(vec2(p.x*22.+p.y*9.,d*700.))-.5)*.035; m.xy+=vec2(sqrt(max(1.-t.z*t.z,0.)),t.z)*brush*step(C,cup); m=normalize(m);
    vec3 b=metal(BRASS,m,V,.05); b+=BRASS*KEY*max(dot(m,L),0.)*.17*sh; if(!plain){ vec3 r2=reflect(-V,m),q=P-uBall; float bb=dot(q,r2),h=bb*bb-dot(q,q)+R*R; if(h>0.&&bb<0.) b*=.42; } b*=mix(.30,1.,oc)*mix(.50,1.,sh)*(1.-.75*well);
    float bare=smoothstep(uDraw+.012,uDraw-.012,t.y); vec3 cut=vec3(.012,.013,.013)+BRASS*.05*max(dot(vec3(-dir*.7,.7),L),0.); b=mix(cut,b,bare); outc=mix(outc,b,smoothstep(aa,-aa,body)); }
  return outc; }
vec2 thrown(vec2 p){ float s=1e3; for(int i=0;i<5;i++){ float z=(float(i)+.5)/5.*(.045-DEEP); s=min(s,rr(p+L.xy/L.z*z)); } float d=rr(p); return vec2(smoothstep(-.030,.060,s),1.-.55*exp(-max(d,0.)*7.5)); }
vec3 table(vec2 p,vec3 V){ vec2 s=thrown(p); float g=n2(p*34.)*.5+n2(p*90.)*.3+n2(p*9.)*.2; vec2 e=vec2(.004,0.); vec2 b=vec2(n2((p+e)*34.)-n2((p-e)*34.),n2((p+e.yx)*34.)-n2((p-e.yx)*34.)); vec3 n=normalize(vec3(-b*.10,1.)); float pool=smoothstep(4.6,.2,length(p-vec2(-1.1,.7))); vec3 c=uTable*(.975+.05*g); vec3 l=KEY*max(dot(n,L),0.)*s.x*(.44+.36*pool)+vec3(.40,.39,.40)*s.y; float d=rr(p); l+=BRASS*.30*exp(-max(d,0.)*9.)*smoothstep(.0,.6,dot(normalize(p+1e-4),normalize(L.xy)));
  if(uOwn>.5){ vec3 amb=vec3(.40,.39,.40); vec2 w=abs(gl_FragCoord.xy/uRes-.5); float inside=smoothstep(.50,.38,w.x)*smoothstep(.50,.38,w.y); return uFlat*(.985+.03*g)*mix(vec3(1.),(KEY*max(dot(n,L),0.)*s.x*.44+amb*s.y)/(KEY*L.z*.44+amb),inside); }   // the caller's colour, exactly, with the shadows on it
  return c*l; }
float map(vec3 q){ float d=rr(q.xy); float tube=length(vec2(d+RIM,q.z-.004))-RIM; vec2 b=vec2(d+.014,abs(q.z-DEEP*.5-.008)+DEEP*.5+.022); return min(tube,length(max(b,0.))+min(max(b.x,b.y),0.)-.014); }
vec3 film(vec3 c){ c*=.80; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=mix(c,c*c*(3.-2.*c),.12); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec3 shade(vec2 px){ vec3 rd=normalize(uX*px.x+uY*px.y+uZ*uFoc), V=-rd; float t0=-uEye.z/rd.z; vec3 P=uEye+rd*t0; vec3 col; float e=rr(P.xy);
  if(e<-.13) col=face(P.xy,V,false);
  else { float t=(.06-uEye.z)/rd.z,end=(DEEP-uEye.z)/rd.z; bool hit=false; if(e<.30) for(int i=0;i<34;i++){ float m=map(uEye+rd*t); if(m<.0006){ hit=true; break; } t+=m; if(t>end) break; }
    vec3 q=uEye+rd*t; if(hit&&rr(q.xy)<-RIM*1.55) col=face(P.xy,V,false);
    else if(hit){ vec2 h=vec2(.0012,0.); vec3 n=normalize(vec3(map(q+h.xyy)-map(q-h.xyy),map(q+h.yxy)-map(q-h.yxy),map(q+h.yyx)-map(q-h.yyx))); n=normalize(n+(vec3(n2(q.xy*60.),n2(q.xy*60.+9.),0.)-.5)*.012); float low=smoothstep(DEEP,0.,q.z); col=metal(BRASS,n,V,.04)*mix(.45,1.,low)+BRASS*KEY*max(dot(n,L),0.)*.16*mix(.5,1.,low); vec3 r=reflect(rd,n); if(r.z<0.) col=mix(col,BRASS*uTable*mix(.35,.95,low)*(.25+.95*smoothstep(-.75,.35,dot(n,L)))+BRASS*studio(vec3(r.xy,abs(r.z)),.25)*.16*low,.80); }
    else { vec3 g=uEye+rd*end; col=table(g.xy,V); } }
  if(uFocus>.01&&e<-.05){ float k=abs(length(P.xy-uBall.xy)-.172); float a=fwidth(k); col=mix(col,vec3(1.45,1.26,.98),uFocus*smoothstep(.0085+a,.0085-a,k)); }   // keyboard focus: a pale ring round the ball
  // the ball
  vec3 q=uEye-uBall; float b=dot(q,rd),h=b*b-dot(q,q)+R*R; if(h>0.){ vec3 p=uEye+rd*(-b-sqrt(h)), n=(p-uBall)/R; vec3 ob=n*uSpin; float ring=smoothstep(.050,.036,abs(ob.x)), lipd=abs(ob.x); vec3 nn=n; if(lipd<.06) nn=normalize(n+uSpin*vec3(sign(ob.x)*.5*smoothstep(.06,.045,lipd)*smoothstep(.020,.034,lipd),0.,0.)); nn=normalize(nn+(vec3(n2(ob.yz*vec2(90.,7.)),n2(ob.zx*vec2(70.,9.)),n2(ob.xy*60.))-.5)*.022);
    vec3 r=reflect(rd,nn), c; if(r.z<-.02){ vec2 g=p.xy+r.xy*(p.z/-r.z); c=rr(g)<-RIM?face(g,normalize(vec3(-r.xy,.0)+vec3(0.,0.,-r.z)),true):uTable*(.55+.5*smoothstep(0.,.6,rr(g))); c*=mix(.35,1.,smoothstep(0.,.10,length(g-uBall.xy)-.02)); } else c=mix(uTable*.72,studio(r,.02)+vec3(.30,.32,.35)*smoothstep(1.,.2,r.z)+vec3(.30)*smoothstep(-.2,.9,r.y),smoothstep(-.02,.34,r.z)); float F=.72+.34*pow(1.-max(dot(nn,V),0.),5.); c*=F*vec3(.95,.97,1.); c*=1.-.72*ring; col=mix(col,c,smoothstep(0.,.0011,h)); }
  return col; }
void main(){ vec2 px=(gl_FragCoord.xy-.5*uRes); vec3 c=film(shade(px)); vec3 rd=normalize(uX*px.x+uY*px.y+uZ*uFoc); vec2 g=(uEye-rd*uEye.z/rd.z).xy; vec3 q=uEye-uBall; float b=dot(q,rd); if(abs(rr(g)+.0)<.15||abs(length(q-rd*b)-R)<.012) c=(c+film(shade(px+vec2(.42,.14)))+film(shade(px+vec2(-.14,.42)))+film(shade(px-vec2(.42,.14))))*.25;   // only polished edges need more samples
  vec2 v=gl_FragCoord.xy/uRes-.5; c*=1.-.42*dot(v,v)*(1.-uOwn); o=vec4(c+(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014,1.); }`;

const nice = max => { const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
const CSS = `.el{position:relative;overflow:hidden;isolation:isolate;background:#d9bfb1;color:#f8ecd6;font-family:var(--el-font,"Enamel Sans",ui-sans-serif,sans-serif)}.el>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.el ul{list-style:none;margin:0;padding:0}.el button{position:absolute;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;outline:0;border-radius:10px;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.el.flat button:focus-visible{outline:2px solid #f8ecd6;outline-offset:-3px}
@media (forced-colors:active){.el button:focus-visible{outline:2px solid Highlight}}
.el i{position:absolute;left:0;top:0;font-style:normal;white-space:nowrap;pointer-events:none;will-change:transform;line-height:1;font-variant-numeric:tabular-nums}.el-l{font-weight:560;font-size:clamp(13px,2vmin,17px)}.el-t{font-weight:500;font-size:clamp(12px,1.65vmin,14px)}.el-l[data-on]{font-weight:760}.el-v{font-weight:660;font-size:clamp(22px,4.2vmin,38px);letter-spacing:-.025em;text-shadow:0 1px 6px rgb(3 18 20/.75)}
.el-c{position:absolute;left:0;right:0;bottom:max(16px,3.4vh);margin:0;padding:0 16px;text-align:center;font-weight:520;font-size:clamp(14px,2vmin,17px);line-height:1.25;color:var(--el-ink,#33231b)}.el-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.el.flat .el-plate{position:absolute;box-sizing:border-box;border:7px solid #b98a45;border-radius:22px;background:#0b3a40;box-shadow:10px 14px 26px rgb(70 40 30/.35)}.el-plate svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}`;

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
  const o = { data: [{ label: 'Jan', value: 18 }, { label: 'Feb', value: 31 }, { label: 'Mar', value: 26 }, { label: 'Apr', value: 47 }, { label: 'May', value: 72 }, { label: 'Jun', value: 58 }, { label: 'Jul', value: 64 }], title: 'Letters sent each month', format: v => String(v), step: 0, selected: 'max', top: '#0a3b47', low: '#0c7a80', table: '#ecc9b6', labels: {}, ...options };
  const T = { label: 'Item', value: 'Value', ...o.labels }, calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, e, f, p) => t.addEventListener(e, f, { signal: ac.signal, ...p }), make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const fmt = v => typeof o.format === 'function' ? o.format(v) : String(o.format).replace('{}', v), face = new FontFace('Enamel Sans', `url(${url('schibstedgrotesk.woff2')})`, { weight: '400 900' }); document.fonts.add(face); face.load().catch(() => {});
  const css = make('style'), list = make('ul'), over = make('div'), cap = make('p', 'el-c', o.title), wrap = make('div', 'el-sr'), big = make('i', 'el-v'); css.textContent = CSS; over.setAttribute('aria-hidden', 'true'); cap.setAttribute('aria-hidden', 'true'); list.setAttribute('aria-label', o.title); // a stage colour of the caller's own is met exactly on screen, and the caption on it follows
  const own = colour(options.stage), flatLight = own && unfilm(own, .80, .12), before = element.style.background; let unfade = () => {};
  if (own) { o.table = hex(own); element.style.background = o.table; element.style.setProperty('--el-ink', ink(own, '#33231b')); }
  if (o.edge === 'fade') element.style.background = 'transparent';
  element.classList.add('el'); element.append(css, list, over, cap, wrap);
  let data = [], step = 1, top = 1, items = [], ticks = [], pick = 0, dead = false, stage = null, C = null; const send = (n, i) => element.dispatchEvent(new CustomEvent(`enamel-line:${n}`, { bubbles: true, detail: { index: i, label: data[i].label, value: data[i].value } }));
  function choose(i, tell = true) { if (i === pick || !data[i]) return; pick = i; mark(); stage ? stage.go() : flat(); if (tell) send('change', i); }
  const mark = () => items.forEach((x, i) => { i === pick ? (x.b.setAttribute('aria-current', 'true'), x.l.dataset.on = '') : (x.b.removeAttribute('aria-current'), delete x.l.dataset.on); x.b.tabIndex = i === pick ? 0 : -1; });
  function read(d) {
    data = d.slice(0, MAX).map(x => ({ label: String(x.label), value: Math.max(0, Number(x.value) || 0) })); if (data.length < 2) throw new Error('enamel-line needs at least two points'); if (d.some(x => x.value < 0)) console.warn('enamel-line: the scale starts at zero, a negative value is shown as 0'); const max = Math.max(...data.map(x => x.value), 1e-9); step = o.step || nice(max); top = Math.ceil(max / step - 1e-9) * step; pick = o.selected === 'max' ? data.findIndex(x => x.value === max) : o.selected === 'last' ? data.length - 1 : clamp(+o.selected || 0, 0, data.length - 1);
    list.replaceChildren(); over.replaceChildren(big); items = data.map((x, i) => { const li = make('li'), b = make('button'), l = make('i', 'el-l', x.label); b.type = 'button'; b.setAttribute('aria-label', `${x.label}: ${fmt(x.value)}`); li.append(b); list.append(li); over.append(l); on(b, 'pointerenter', e => { if (e.pointerType !== 'touch') choose(i); }); on(b, 'focus', () => { choose(i); stage?.go(); }); on(b, 'blur', () => stage?.go()); on(b, 'click', () => { choose(i); stage?.hop(); send('select', i); }); on(b, 'keydown', e => { const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: data.length - 1 }[e.key]; if (n == null) return; e.preventDefault(); items[clamp(n, 0, data.length - 1)].b.focus(); }); return { b, l }; });
    ticks = []; for (let k = 0; k <= Math.round(top / step); k++) { const e = make('i', 'el-t', fmt(+(k * step).toPrecision(12))); over.append(e); ticks.push(e); } mark();
    const t = make('table'), c = make('caption', '', o.title), h = make('tr'); [T.label, T.value].forEach(x => { const th = make('th', '', x); th.scope = 'col'; h.append(th); }); const th = make('thead'), tb = make('tbody'); th.append(h); data.forEach(x => { const r = make('tr'), a = make('th', '', x.label); a.scope = 'row'; r.append(a, make('td', '', fmt(x.value))); tb.append(r); }); t.append(c, th, tb); wrap.replaceChildren(t);
  }
  /** Where everything sits on the plate, and the curve cut into short straight pieces with their running length. */
  function plot(hw, hh) {
    const x0 = -hw + .40, x1 = hw - .26, y0 = -hh + .34, y1 = hh - .36, n = data.length, X = data.map((_, i) => x0 + (x1 - x0) * i / (n - 1)), Y = data.map(d => y0 + (y1 - y0) * d.value / top), dx = (x1 - x0) / (n - 1), D = Y.slice(1).map((y, i) => (y - Y[i]) / dx), M = Y.map((_, i) => i === 0 ? D[0] : i === n - 1 ? D[n - 2] : D[i - 1] * D[i] <= 0 ? 0 : 2 * D[i - 1] * D[i] / (D[i - 1] + D[i]));   // harmonic mean: no bulge past a value
    const f = x => { const i = clamp(Math.floor((x - x0) / dx), 0, n - 2), t = (x - X[i]) / dx, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + t) * dx * M[i] + (3 * a - 2 * b) * Y[i + 1] + (b - a) * dx * M[i + 1]; };
    const S = [], len = []; let s = 0; for (let i = 0; i <= SEG; i++) { const x = x0 + (x1 - x0) * i / SEG, y = f(x); if (i) s += Math.hypot(x - S[i - 1][0], y - S[i - 1][1]); S.push([x, y, s]); }
    const at = q => { q = clamp(q, 0, s); let a = 0, b = SEG; while (b - a > 1) { const m = (a + b) >> 1; S[m][2] <= q ? a = m : b = m; } const A = S[a], B = S[b], l = B[2] - A[2] || 1e-6, t = (q - A[2]) / l; return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, (B[0] - A[0]) / l, (B[1] - A[1]) / l]; };
    X.forEach(x => { const g = (x - x0) / (x1 - x0) * SEG, i = Math.min(SEG - 1, Math.floor(g)); len.push(S[i][2] + (S[i + 1][2] - S[i][2]) * (g - i)); }); return { hw, hh, x0, x1, y0, y1, X, Y, S, len, total: s, at, dx };
  }
  const move = (e, x, y, a, b) => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${a}%,${b}%)`; };
  const api = { get data() { return data.map(x => ({ ...x })); }, get index() { return pick; }, select: i => choose(i), setData(d) { read(d); stage ? stage.swap() : flat(); }, replay: () => stage?.replay(), destroy() { dead = true; ac.abort(); stage?.destroy(); ro.disconnect(); document.fonts.delete(face); plate?.remove(); [css, list, over, cap, wrap].forEach(e => e.remove()); element.classList.remove('el', 'flat'); delete element.dataset.ready; unfade(); element.style.background = before; element.style.removeProperty('--el-ink'); } };
  let plate = null; function flat() { // no WebGL: the same chart in plain vector, still with live points
    element.classList.add('flat'); const w = element.clientWidth || 600, h = element.clientHeight || 400, pw = Math.min(w - 32, h * 1.25, 980), ph = Math.min(h - 110, pw * .66), hw = 1.55, hh = hw * ph / pw; C = plot(hw, hh); plate ??= element.insertBefore(make('div', 'el-plate'), list); const L = (w - pw) / 2, U = Math.max(14, (h - ph) / 2 - 18), x = v => (v / hw * .5 + .5) * pw, y = v => (.5 - v / hh * .5) * ph; plate.style.cssText = `left:${L}px;top:${U}px;width:${pw}px;height:${ph}px`; const line = C.S.map(q => `${x(q[0]).toFixed(1)} ${y(q[1]).toFixed(1)}`).join('L');
    plate.innerHTML = `<svg viewBox="0 0 ${pw} ${ph}" style="left:-7px;top:-7px;right:auto;bottom:auto;width:${pw}px;height:${ph}px" aria-hidden="true"><path d="M${line}L${x(C.x1)} ${y(C.y0)}L${x(C.x0)} ${y(C.y0)}Z" fill="#0e5c61"/>${ticks.map((_, k) => `<path d="M${x(C.x0)} ${y(C.y0 + (C.y1 - C.y0) * k * step / top)}H${x(C.x1)}" stroke="#d6a65a" stroke-opacity="${k ? .4 : 1}"/>`).join('')}<path d="M${line}" fill="none" stroke="#e0b062" stroke-width="6" stroke-linejoin="round"/><circle cx="${x(C.X[pick])}" cy="${y(C.Y[pick])}" r="11" fill="#e9edf0" stroke="#5f6a70" stroke-width="2"/></svg>`; label((a, b) => [L + x(a), U + y(b)], C.X[pick], C.Y[pick], 14); element.dataset.ready = ''; }
  function label(to, bx, by, r) { // names, scale and the value by the ball: all live text
    const c = Math.max(22, 0); items.forEach((it, i) => { let q = to(C.X[i], C.y0 - .15); move(it.l, q[0], q[1], -50, -50); const a = to(C.X[i] - C.dx / 2, C.hh - .12), b = to(C.X[i] + C.dx / 2, -C.hh + .08); it.b.style.cssText = `left:${a[0]}px;top:${a[1]}px;width:${Math.max(c, b[0] - a[0])}px;height:${b[1] - a[1]}px`; }); ticks.forEach((e, k) => { const q = to(C.x0 - .10, C.y0 + (C.y1 - C.y0) * k * step / top); move(e, q[0], q[1], -100, -50); }); speak(to, bx, by, r); }
  function speak(to, bx, by, r) { big.textContent = fmt(data[pick].value); const q = to(bx, by, BR), edge = clamp((bx - C.x0) / (C.x1 - C.x0), 0, 1); move(big, q[0], q[1] - r - 9, edge < .08 ? -20 : edge > .92 ? -80 : -50, -100); }
  const ro = new ResizeObserver(() => { if (dead) return; stage ? stage.resize() : flat(); });
  read(o.data); try { stage = build(); } catch (e) { console.warn('enamel-line: no WebGL, drawing it flat', e); flat(); } ro.observe(element); return api;

  function build() {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 with float targets is missing');
    const VS = '#version 300 es\nin vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }', program = f => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; return { p, u: n => u[n] ??= gl.getUniformLocation(p, n) }; };
    const main = program(FRAG), rule = program(MEASURE), quad = gl.createBuffer(), tex = gl.createTexture(), fb = gl.createFramebuffer(), rgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(c => (c / 255) ** 2.2); }; gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const pace = pacer(20); let raf = 0, W = 1, H = 1, time = 0, last = 0, live = true, seen = true, manual = false, foc = 1, mid = [0, 0], cam = null, px = 0, py = 0, cx = 0, cy = 0, draw = 0, intro = true, ring = 0; const B = { s: 0, v: 0, z: 0, vz: 0, m: [1, 0, 0, 0, 1, 0, 0, 0, 1] }; canvas.style.cssText = 'opacity:0;transition:opacity .5s'; element.insertBefore(canvas, list); if (o.edge === 'fade') unfade = fade(canvas, { wide: true, x: .08, y: .14 });
    function measure() { const TW = 1280, TH = Math.round(1280 * C.hh / C.hw); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, TW, TH, 0, gl.RGBA, gl.HALF_FLOAT, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.viewport(0, 0, TW, TH); gl.useProgram(rule.p); gl.uniform2f(rule.u('uHalf'), C.hw, C.hh); gl.uniform2f(rule.u('uPx'), TW, TH); gl.uniform3fv(rule.u('uSeg'), new Float32Array(C.S.flat())); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    function look() { const a = TILT + cy * .035, b = cx * .045, d = [Math.sin(b) * Math.cos(a), -Math.sin(a), Math.cos(a) * Math.cos(b)], n = Math.hypot(...d), z = d.map(v => -v / n), e = d.map(v => v / n * DIST), l = Math.hypot(z[2], z[0]), X = [-z[2] / l, 0, z[0] / l], Y = [X[1] * z[2] - X[2] * z[1], X[2] * z[0] - X[0] * z[2], X[0] * z[1] - X[1] * z[0]]; cam = { e, X, Y, z }; }
    const to = (x, y, h = 0) => { const p = [x - cam.e[0], y - cam.e[1], h - cam.e[2]], dot = v => p[0] * v[0] + p[1] * v[1] + p[2] * v[2], k = foc / dot(cam.z); return [W / 2 + mid[0] + dot(cam.X) * k, H / 2 + mid[1] - dot(cam.Y) * k]; };
    function size() { W = Math.max(1, element.clientWidth); H = Math.max(1, element.clientHeight); const r = pace.ratio(W, H, 1.25); canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); }
    function resize() { size(); const free = H - 2 * Math.min(56, H * .09), a = W / free, hw = clamp(a * 1.10, .98, 1.62), hh = clamp(hw / a * 1.02, .98, 1.30); const old = C; C = plot(hw, hh); if (old) { B.s *= C.total / old.total; draw *= C.total / old.total; } foc = DIST * Math.min(W * (W < 600 ? .93 : .80) / (hw * 2), free * .90 / (hh * 2 * Math.cos(TILT) + .1)); mid = [0, -Math.min(14, H * .018)]; look(); measure(); label(to, ...C.at(B.s).slice(0, 2), radius()); live = true; if (up()) { step_(1 / 240); render(); } wake(); }
    const radius = () => BR * foc / DIST, up = () => !dead && seen;
    function render() {
      const u = main.u, k = canvas.width / W, p = C.at(B.s); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(main.p); gl.uniform1i(u('tLine'), 0); gl.uniform2f(u('uHalf'), C.hw, C.hh); gl.uniform2f(u('uRes'), canvas.width - 2 * -mid[0] * k, canvas.height - 2 * mid[1] * k); gl.uniform3fv(u('uEye'), cam.e); gl.uniform3fv(u('uX'), cam.X); gl.uniform3fv(u('uY'), cam.Y); gl.uniform3fv(u('uZ'), cam.z); gl.uniform1f(u('uFoc'), foc * k); gl.uniform1f(u('uTime'), time); gl.uniform1f(u('uFocus'), ring); gl.uniform1f(u('uDraw'), draw); gl.uniform1f(u('uStep'), (C.y1 - C.y0) * step / top); gl.uniform1f(u('uCount'), data.length); gl.uniform4f(u('uRange'), C.x0, C.x1, C.y0, C.y1);
      const P = new Float32Array(MAX * 2); C.X.forEach((x, i) => { P[i * 2] = x; P[i * 2 + 1] = C.Y[i]; }); gl.uniform2fv(u('uPt'), P); gl.uniform3f(u('uBall'), p[0], p[1], BR * .93 + B.z); gl.uniformMatrix3fv(u('uSpin'), false, B.m); gl.uniform3fv(u('uTable'), rgb(o.table)); gl.uniform1f(u('uOwn'), own ? 1 : 0); if (own) gl.uniform3fv(u('uFlat'), flatLight); gl.uniform3fv(u('uTop'), rgb(o.top)); gl.uniform3fv(u('uLow'), rgb(o.low)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    function roll(d, tx, ty) { // turn about the axis lying across the way it moves
      const a = d / BR, c = Math.cos(a), s = Math.sin(a), x = -ty, y = tx, t = 1 - c, R = [[t * x * x + c, t * x * y, s * y], [t * x * y, t * y * y + c, -s * x], [-s * y, s * x, c]], m = B.m, r = new Array(9); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) r[j * 3 + i] = R[i][0] * m[j * 3] + R[i][1] * m[j * 3 + 1] + R[i][2] * m[j * 3 + 2]; B.m = r; }
    function step_(dt) {
      time += dt; const quiet = calm.matches; let busy = false; const see = items.some(x => x.b.matches(':focus-visible')) ? 1 : 0; ring += (see - ring) * Math.min(1, dt * 14); if (Math.abs(see - ring) > .01) busy = true; if (quiet) { draw = C.total + .1; intro = false; const d = C.len[pick] - B.s, e = Math.abs(d) < .002 ? d : d * Math.min(1, dt * 12), t = C.at(B.s); B.s += e; B.v = B.z = B.vz = 0; roll(e, t[2], t[3]); busy = Math.abs(d) > .002; }
      else { if (draw < C.total + .1) { draw += dt * 1.9; busy = true; if (intro && draw >= C.total) intro = false; }
        const want = intro ? Math.min(draw, C.total) : C.len[pick], d = want - B.s, t = C.at(B.s), near = Math.exp(-((d / .16) ** 2)); B.v += ((intro ? 420 : 44) * d - (intro ? 36 : 7.4 + near * 3.2) * B.v - 5.5 * t[3] * (1 - near) * (intro ? 0 : 1)) * dt; B.v = clamp(B.v, -4.2, 4.2); let ds = B.v * dt; if (B.s + ds < 0 || B.s + ds > C.total) { ds = 0; B.v *= -.2; } B.s += ds; roll(ds, t[2], t[3]);
        let cup = 1e3; for (const l of C.len) cup = Math.min(cup, Math.abs(l - B.s)); const floor = -.020 * Math.exp(-((cup / .036) ** 2)); B.vz -= 9 * dt; B.z += B.vz * dt; if (B.z < floor) { B.z = floor; B.vz = Math.max(0, -B.vz * .30); if (Math.abs(B.v) > .6 && cup < .05 && cup > .02) B.vz += Math.abs(B.v) * .045; } if (Math.abs(d) + Math.abs(B.v) * .2 > .0015 || B.vz > .02 || B.z > floor + .001) busy = true; }
      const m = quiet ? 0 : 1; cx += (px * m - cx) * Math.min(1, dt * 3.2); cy += (py * m - cy) * Math.min(1, dt * 3.2); if (Math.abs(px * m - cx) + Math.abs(py * m - cy) > .01) busy = true; const ox = cx, oy = cy; cx += Math.sin(time * .41) * .16 * m; cy += Math.sin(time * .31) * .10 * m; look(); cx = ox; cy = oy; return busy; }
    let was = ''; function text() { const p = C.at(B.s), k = (cam.e[0] * 50 | 0) + '|' + (cam.e[1] * 50 | 0); if (k !== was) { was = k; label(to, p[0], p[1], radius()); } else speak(to, p[0], p[1], radius()); big.style.opacity = clamp(1.5 - Math.abs(C.len[pick] - B.s) * 7, 0, 1); }
    function frame(now) { raf = 0; const raw = last ? (now - last) / 1000 : 1 / 60; if (!live && !pace.due(now)) { loop(); return; } last = now; if (pace.tick(raw, live)) size(); let left = Math.min(raw, .1); while (left > 1e-4) { const d = Math.min(left, 1 / 180); live = step_(d); left -= d; } text(); render(); loop(); }
    const able = () => seen && !document.hidden && !dead && !manual; function loop() { if (!raf && able() && (live || !calm.matches || !pace.calm)) raf = requestAnimationFrame(frame); } function wake() { if (!able()) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; loop(); } }
    const poke = () => { live = true; wake(); }; on(element, 'pointermove', e => { if (e.pointerType === 'touch') return; const r = element.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = 1 - (e.clientY - r.top) / r.height * 2; poke(); }); on(element, 'pointerleave', () => { px = py = 0; poke(); }); on(document, 'visibilitychange', wake); on(calm, 'change', poke); const io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); io.observe(element);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead && stage) { const s = stage; stage = null; s.destroy(); flat(); } }); resize(); canvas.style.opacity = 1; element.dataset.ready = '';
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let k = Math.max(1, Math.round(s * 180)); k--;) step_(1 / 180); text(); render(); }; api.resume = () => { manual = false; poke(); };
    return { resize, go: poke, hop() { if (!calm.matches) { B.vz = .85; poke(); } }, swap() { C = null; B.s = B.v = 0; draw = 0; intro = true; resize(); }, replay() { B.s = B.v = 0; draw = 0; intro = true; poke(); }, destroy() { cancelAnimationFrame(raf); raf = 0; io.disconnect(); gl.deleteTexture(tex); gl.deleteBuffer(quad); gl.deleteFramebuffer(fb); gl.deleteProgram(main.p); gl.deleteProgram(rule.p); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); } };
  }
}
