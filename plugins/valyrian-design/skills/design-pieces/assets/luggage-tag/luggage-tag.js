/**
 * Luggage tag: saddle leather on a buckled strap, hung from a brass peg. Brush it and it swings and twists;
 * flick it, click it or press Enter and it turns over to the card in its window.
 *
 *   const tag = mount(element, { mark: 'AR', title: 'Cabin', details: [['Name', 'Sample traveller'], ['Route', 'Leeds to Kyoto']] });
 *   element.addEventListener('luggage-tag:flip', e => e.detail.side);      // 'front' or 'back'
 *   tag.flip(); tag.update({ title: 'Hold' }); tag.destroy();
 *
 * How it works, the parts that matter:
 *  1. The wall, the brass peg and the strap with its buckle are path-traced photographs. The strap swings as one
 *     picture from the peg.
 *  2. The tag is a real slab in the shader, so it turns with true edges. Its grain is a baked map of pebbled
 *     hide, its stitches and eyelet stand proud, and your initials are pressed in and filled with gold foil
 *     that flares as it turns through the light.
 *  3. The card behind the celluloid window is printed from your own words.
 * Plain WebGL2, no library.
 */
const url = f => new URL(f, import.meta.url).href, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/* Shared with the bake, in centimetres. z points at the viewer, the wall is z = 0. */
const FAR = 70, TAN = 12 / FAR, SUN = (() => { const v = [-.55, .55, .63], l = Math.hypot(...v); return v.map(x => x / l); })();
const W = 6.6, H = 10.2, TOP = 1.0, T = .19, PIVOT = 7.6, REST = [0, 2.0], PX = 190;            // the tag hangs from a hole TOP below its upper edge
const WIN = [-2.45, -7.75, 2.45, -1.75];                                                       // the card window on the back: left, bottom, right, top
const VIEW = 18.6, MID = .2;                                                                   // centimetres of wall seen from top to bottom, and where their middle is
const VERT = `#version 300 es
in vec2 p; out vec2 vUv; uniform vec4 uView; void main(){ vUv=mix(uView.xy,uView.zw,p*.5+.5); gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D tWall,tLeather,tPage,tStrap,tPeg; uniform mat3 uR; uniform vec3 uHole; uniform float uSwing,uTime,uFocus,uPixel;
const vec3 SUN=vec3(${SUN.map(x => x.toFixed(5))}); const vec2 HALF=vec2(${(W / 2).toFixed(3)},${(H / 2).toFixed(3)}); const float T=${T.toFixed(3)}, MIDY=${(TOP - H / 2).toFixed(3)};
const vec4 WIN=vec4(${WIN.map(x => x.toFixed(3))}); const float PIVOT=${PIVOT.toFixed(3)};
float h2(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float rbox(vec2 p,vec2 c,vec2 h,float r){ vec2 q=abs(p-c)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
/* the outline: round at the foot, shouldered at the head */
float outline(vec2 p){ float r=p.y-MIDY<0.?1.25:.45; float d=rbox(p,vec2(0.,MIDY),HALF,r); vec2 c=vec2(abs(p.x)-HALF.x,p.y-MIDY-HALF.y); return max(d,(c.x+c.y+2.0)*.7071); }
float tagd(vec2 p){ return max(outline(p),.40-length(p)); }
float winD(vec2 p){ return rbox(p,(WIN.xy+WIN.zw)*.5,(WIN.zw-WIN.xy)*.5,.45); }
vec4 page(vec2 p,float side){ vec2 u=vec2(p.x*side+HALF.x,p.y-MIDY+HALF.y)/(HALF*2.); return textureLod(tPage,vec2((clamp(u.x,.002,.998)+(side<0.?1.:0.))*.5,u.y),0.); }
/* stitches: short proud threads along a path at distance d from it; s runs along it */
float stitch(float d,float s){ float along=fract(s*2.3); float len=smoothstep(.02,.14,along)*smoothstep(.84,.70,along); return max(0.,1.-d*d/(.052*.052))*len; }
/* height of the face, in centimetres: welts, stitch furrows, the pressed mark, the raised eyelet */
float relief(vec2 p,float side){
  float o=outline(p); float h=.075*smoothstep(0.,-.22,o);                                   // the rounded rim
  float s=p.x*.93+p.y*1.07; float d=abs(o+.38); h-=.030*smoothstep(.13,.0,d); h+=.040*stitch(d,s);
  if(side<0.){ float w=winD(vec2(-p.x,p.y)); h+=.050*smoothstep(.0,.10,w)*smoothstep(.62,.45,w); float dw=abs(w-.28); h-=.030*smoothstep(.12,.0,dw); h+=.040*stitch(dw,s); if(w<0.) h=-.02; }
  h-=.050*page(p,side).g*(side>0.?1.:step(0.,winD(vec2(-p.x,p.y))));
  float e=abs(length(p)-.58); h+=.11*sqrt(max(0.,1.-e*e/(.19*.19)));
  return h; }
vec3 faceColour(vec2 p,float side,vec3 eyeDir,out float depth){
  float e=max(.012,uPixel*.8);
  vec2 g=vec2(relief(p+vec2(e,0.),side)-relief(p-vec2(e,0.),side),relief(p+vec2(0.,e),side)-relief(p-vec2(0.,e),side))/(2.*e);
  vec2 hide=vec2(p.x*side,p.y); vec3 lm=texture(tLeather,hide/5.6+(side<0.?vec2(.37,.11):vec2(0.))).rgb;
  vec2 grain=(lm.gb-.5)*.95;
  vec4 t=page(p,side); float ring=smoothstep(.20,.17,abs(length(p)-.58));
  bool card=side<0.&&winD(vec2(-p.x,p.y))<0.;
  vec3 n=normalize(vec3(-g+(card?vec2(0.):-grain*vec2(side,1.)*(1.-t.r*.7)*(1.-ring)),1.));
  vec3 base=mix(vec3(.105,.030,.008),vec3(.265,.092,.024),lm.r);
  float d=outline(p); base*=1.-.45*smoothstep(-.30,-.02,d);                                  // burnished darker toward the edge
  base*=.85+.30*n2(hide*.9+3.)*n2(hide*2.7);                                                // handling marks
  base*=1.-.25*t.g;
  float st=stitch(abs(d+.38),p.x*.93+p.y*1.07); if(side<0.){ float w=winD(vec2(-p.x,p.y)); st=max(st,stitch(abs(w-.28),p.x*.93+p.y*1.07)); }
  base=mix(base,vec3(.66,.48,.25)*(.85+.3*n2(p*31.)),smoothstep(.25,.6,st));
  float rough=34., spec=.10, metal=0.;
  if(card){
    // the printing is filtered to the size of a pixel on the card, however far round it has turned
    vec2 cu=vec2((clamp((p.x*side+HALF.x)/(HALF.x*2.),.002,.998)+1.)*.5,(p.y-MIDY+HALF.y)/(HALF.y*2.));
    float ink=textureGrad(tPage,cu,vec2(uPixel*.75/max(abs(uR[0].x),.12)/(HALF.x*4.),0.),vec2(0.,uPixel*.75/(HALF.y*2.))).r;
    float grain=mix(.25,n2(p*14.)*n2(p*47.),clamp(.012/uPixel,0.,1.));
    base=vec3(.80,.74,.61)*(.93+.10*grain); base=mix(base,vec3(.006,.010,.035),min(1.,ink*1.5)); spec=0.;
    float w=winD(vec2(-p.x,p.y)); base*=1.-.35*smoothstep(-.22,0.,w); }
  else if(side>0.&&t.r>.02){ base=mix(base,vec3(.80,.47,.10),t.r); metal=t.r; rough=18.; spec=.10+.5*t.r; }
  if(ring>0.){ base=mix(base,vec3(.52,.33,.10),ring); metal=max(metal,ring); rough=mix(rough,40.,ring); spec=mix(spec,.9,ring); }
  vec3 N=uR*vec3(n.xy,n.z*side); if(side<0.) N=uR*vec3(n.x,n.y,-n.z);
  // the sun, shaded by the walls of whatever is pressed or raised
  vec3 s=transpose(uR)*SUN; s.z*=side; float sh=1.; if(s.z>.02){ vec2 k=s.xy/s.z; float h0=relief(p,side); for(int i=1;i<5;i++){ float z=float(i)*.022; sh=min(sh,1.-smoothstep(-.006,.022,relief(p+k*z,side)-h0-z)); } } else sh=0.;
  float nl=max(0.,dot(N,SUN))*sh; vec3 half_=normalize(SUN+eyeDir); float nh=max(0.,dot(N,half_));
  vec3 sky=mix(vec3(.30,.34,.40),vec3(.74,.70,.62),clamp(N.y*.9+.45,0.,1.));
  vec3 col=base*(sky*(1.-.6*metal)+vec3(1.75,1.50,1.18)*nl);
  col+=pow(nh,rough)*spec*sh*mix(vec3(1.,.95,.85),base*2.2,metal)*1.6;
  if(metal>0.){ vec3 r=reflect(-eyeDir,N); float env=.22+.5*smoothstep(-.3,.8,r.y)+1.4*pow(max(0.,dot(r,normalize(vec3(-.6,.3,.75)))),8.); col+=base*env*metal*.75; }
  if(card){ vec3 flat_=uR*vec3(0.,0.,side); vec3 r=reflect(-eyeDir,normalize(flat_+vec3(.03*sin(p.y*1.3+p.x*.6),.02*sin(p.x*2.),0.))); float glare=pow(max(0.,dot(r,normalize(vec3(-.45,.40,.80)))),22.); col+=vec3(.9,.95,1.)*(glare*.30*(1.-.8*t.r)+.002+.012*smoothstep(.2,1.,r.y)); }
  depth=t.g; return col; }
vec3 aces(vec3 c){ c*=.82; c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); return pow(c,vec3(1./2.2)); }
/* a picture laid on the wall plane: centre, size */
vec4 sprite(sampler2D t,vec2 p,vec2 c,vec2 s){ vec2 u=(p-c)/s+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec4(0.); return textureLod(t,u,0.); }
void main(){
  vec2 f=(vUv*2.-1.)*vec2(${TAN.toFixed(6)},${TAN.toFixed(6)}); vec3 eye=vec3(0.,0.,${FAR.toFixed(1)}), d=normalize(vec3(f,-1.)), Q=eye+d*(${FAR.toFixed(1)}/-d.z);
  vec2 pivot=vec2(0.,PIVOT); float cs=cos(uSwing), sn=sin(uSwing); mat2 back=mat2(cs,-sn,sn,cs);        // turns a place on the wall back to where the strap hangs straight
  mat3 inv=transpose(uR);
  // ---- the wall, and what is taken from it ----
  vec3 wall=texture(tWall,Q.xy/24.+.5).rgb;
  float shade=0.; vec3 lo=inv*(Q-uHole), ls=inv*SUN;
  for(int i=-3;i<4;i++){ float t=(float(i)*T*.333-lo.z)/ls.z; if(t>0.){ vec2 p=lo.xy+ls.xy*t; float w=.03+.035*t; shade=max(shade,smoothstep(w,-w,tagd(p))); } }
  { vec2 p=Q.xy+SUN.xy/SUN.z*.95; vec2 u=(back*(p-pivot)+pivot-vec2(0.,5.0))/vec2(2.8,7.0)+.5; float k=0.;       // the strap's own outline, softened
    for(int i=0;i<5;i++){ vec2 j=vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)*vec2(.030,.012); vec2 v=u+j; if(v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.) k+=textureLod(tStrap,v,2.2).a; } shade=max(shade,k*.2); }
  wall*=1.-shade*vec3(.46,.44,.40);
  { vec2 p=back*(Q.xy-uHole.xy); float w=1.2; wall*=1.-.16*smoothstep(w,-w*.8,outline(p)); }
  vec3 col=wall;
  // ---- the tag: traced, four samples at its edges ----
  vec3 o=inv*(eye-uHole), r=inv*d; float side=r.z<0.?1.:-1.; float faces=0., rims=0.; vec2 fp=vec2(0.); vec3 rp=vec3(0.); vec3 dx=inv*dFdx(d)*${FAR.toFixed(1)}, dy=inv*dFdy(d)*${FAR.toFixed(1)};
  for(int i=0;i<4;i++){ vec2 j=vec2(i<2?-.25:.25,(i==0||i==3)?-.12:.38)*vec2(1.,i<2?1.:-1.); vec3 oo=o+(dx*j.x+dy*j.y); float t0=(side*T-oo.z)/r.z; vec2 p=oo.xy+r.xy*t0; float q=tagd(p); if(q<0.){ faces+=1.; fp+=p; continue; }
    float l=length(r.xy), t1=(-side*T-oo.z)/r.z, t=t0; if(l>1e-4&&q<l*(t1-t0)) for(int m=0;m<26;m++){ t+=max(q/l*.95,.0015); if(t>t1) break; q=tagd(oo.xy+r.xy*t); if(q<.004){ rims+=1.; rp+=oo+r*t; break; } } }
  if(rims>0.){ rp/=rims; vec2 p=rp.xy; float q=tagd(p); vec2 n=normalize(vec2(tagd(p+vec2(.01,0.))-q,tagd(p+vec2(0.,.01))-q)+1e-5); vec3 N=uR*vec3(n,0.); float ply=smoothstep(.035,.0,abs(rp.z)); vec3 c=vec3(.075,.026,.008)*(1.-.6*ply)*(.8+.4*n2(vec2(p.x+p.y,rp.z*30.)*6.));
    c=c*(vec3(.45,.48,.55)+vec3(1.75,1.5,1.18)*max(0.,dot(N,SUN)))+.10*pow(max(0.,dot(N,normalize(SUN+vec3(0.,0.,1.)))),30.); col=mix(col,aces(c),(rims+faces)*.25); }
  if(faces>0.){ fp/=faces; float dep; vec3 c=faceColour(fp,side,-d,dep); col=mix(col,aces(c),faces*.25); }
  // ---- the tongue's own shadow, falling on the tag: its outline, thrown along the sun and softened ----
  if(faces+rims>0.){ vec2 q=back*(Q.xy+SUN.xy/SUN.z*.26-pivot)+pivot; float w=mix(.39,.66,smoothstep(2.35,2.95,q.y));
    vec2 k=vec2(abs(q.x)-w+.2,2.03-q.y); float dd=length(max(k,0.))+min(max(k.x,k.y),0.)-.2;
    col*=1.-.55*smoothstep(.15,-.07,dd)*step(q.y,4.4)*(faces+rims)*.25; }
  // ---- focus ----
  if(uFocus>.001){ vec2 p=back*(Q.xy-uHole.xy); float q=abs(outline(p)-.36); col=mix(col,vec3(.96,.94,.88),uFocus*smoothstep(.13,.10,q)*(1.-(faces+rims)*.25)); col=mix(col,vec3(.03,.09,.16),uFocus*smoothstep(.065,.045,q)*(1.-(faces+rims)*.25)); }
  // ---- the strap, through the eyelet, and the peg over all ----
  vec4 sp=sprite(tStrap,back*(Q.xy-pivot)+pivot,vec2(0.,5.0),vec2(2.8,7.0)); col=mix(col,sp.rgb,sp.a);
  vec4 pg=sprite(tPeg,Q.xy,vec2(0.,PIVOT),vec2(2.6,2.6)); col=mix(col,pg.rgb,pg.a);
  vec2 g2=Q.xy*.34; float leaf=n2(g2+vec2(uTime*.11,uTime*.05))*.65+n2(g2*2.3-vec2(uTime*.07,0.))*.35; col*=.955+.085*smoothstep(.25,.8,leaf);
  vec2 v=vUv-vec2(.47,.55); col*=1.-.26*smoothstep(.20,.62,length(v));
  col+=(h2(gl_FragCoord.xy+fract(uTime)*77.)-.5)*.014; frag=vec4(col,1.);
}`;

const CSS = `
@font-face{font-family:"Luggage Tag";src:url("${url('besley.woff2')}") format("woff2");font-weight:400 900;font-display:block}
.lt{position:relative;overflow:hidden;background:#9aa59f;-webkit-user-select:none;user-select:none}
.lt canvas,.lt>img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover}
.lt-hit{position:absolute;padding:0;margin:0;border:0;background:none;cursor:grab;outline:0;touch-action:pan-y;-webkit-tap-highlight-color:transparent}.lt-hit:active{cursor:grabbing}
.lt.flat .lt-hit{left:50%;bottom:6%;transform:translateX(-50%);width:max-content;max-width:88%;padding:.9em 1.4em;border-radius:6px;background:#f4ecdd;color:#14213d;font:500 16px/1.6 "Luggage Tag",Georgia,serif;text-align:left;box-shadow:0 10px 24px #0004}.lt.flat .lt-hit span{display:block}.lt.flat .lt-hit:focus-visible{outline:3px solid #14213d;outline-offset:4px}
.lt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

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
 * options: { mark='AR', title='Cabin', note='If found, please return', details: [[label, value]], side='front', hint='Turn over for the address card' }
 * events:  luggage-tag:flip {side} as it starts to turn, luggage-tag:settled {side}
 */
export function mount(element, options = {}) {
  const o = { mark: 'AR', title: 'Cabin', note: 'If found, please return', details: [], side: 'front', hint: 'Turn over for the address card', ...options };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), ac = new AbortController(), on = (t, n, f, x) => t.addEventListener(n, f, { signal: ac.signal, ...x }), make = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  element.classList.add('lt'); const css = make('style', ''); css.textContent = CSS; const btn = make('button', 'lt-hit'); btn.type = 'button'; const text = make('div', 'lt-sr'), live = make('div', 'lt-sr'); live.setAttribute('role', 'status'); text.id = `lt-${Math.random().toString(36).slice(2, 8)}`; btn.setAttribute('aria-describedby', text.id); element.append(css, btn, text, live);
  let side = o.side === 'back' ? 'back' : 'front', dead = false, stage = null, turn = () => {}, rewrite = () => {};
  const front = () => [`Luggage tag, ${o.title}`, o.mark].filter(Boolean).join(', '), back = () => [o.note, ...o.details.map(d => d.join(': '))].filter(Boolean).join('. ');
  function words() { btn.setAttribute('aria-label', `${front()}. ${o.hint}`); btn.setAttribute('aria-pressed', side === 'back'); text.textContent = back(); }
  function sideIs(s) { if (s === side || dead) return; side = s; btn.setAttribute('aria-pressed', s === 'back'); live.textContent = s === 'back' ? back() : front(); element.dispatchEvent(new CustomEvent('luggage-tag:flip', { detail: { side }, bubbles: true })); }
  words();
  const api = { flip: s => { if (!s || s !== side) turn(1); }, get side() { return side; }, update(x) { Object.assign(o, x); words(); rewrite(); }, destroy() { dead = true; ac.abort(); stage?.destroy(); [css, btn, text, live].forEach(n => n.remove()); element.classList.remove('lt', 'flat'); element.style.background = ''; delete element.dataset.ready; } };

  function flat() { // the photograph, and the words in plain HTML
    element.classList.add('flat'); const img = make('img', ''); img.src = url('still.webp'); img.alt = ''; element.insertBefore(img, btn);
    rewrite = () => { btn.replaceChildren(); for (const t of side === 'front' ? [o.title, o.mark] : [o.note, ...o.details.map(d => d.join(': '))]) { if (!t) continue; const n = document.createElement('span'); n.textContent = t; btn.append(n); } };
    turn = () => { sideIs(side === 'front' ? 'back' : 'front'); rewrite(); }; rewrite(); on(btn, 'click', () => turn()); return { destroy() { img.remove(); btn.replaceChildren(); } };
  }
  try { stage = build(); } catch (e) { console.warn('luggage-tag: no WebGL, showing the photograph', e); stage = flat(); }
  return api;

  function build() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'opacity:0;transition:opacity .4s'; const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2'); element.insertBefore(canvas, btn);
    let prog, loc = {}, up = false, waiting = 5, pageTex = null; const imgs = [], at = n => loc[n] ??= gl.getUniformLocation(prog, n), U = (n, ...v) => { const k = at(n); if (k) gl[`uniform${v.length}f`](k, ...v); };

    /* ---- setting the type, in centimetres. Left half: the front. Right half: the back ---- */
    const PW = Math.round(W * PX), PH = Math.round(H * PX), sheet = document.createElement('canvas'); sheet.width = PW * 2; sheet.height = PH; const g = sheet.getContext('2d', { willReadFrequently: true }); let printed = null;
    function print() {
      const cm = v => v * PX, Y = y => cm(TOP - y), X = x => cm(x + W / 2);
      const type = (t, x, y, size, weight, max, ink, track = 0, align = 'center') => { if (!t) return; g.textAlign = align; g.fillStyle = ink; let s = cm(size); do { g.font = `${weight} ${s}px "Luggage Tag",Georgia,serif`; if ('letterSpacing' in g) g.letterSpacing = `${track * s}px`; s *= .96; } while (g.measureText(t).width > cm(max)); g.fillText(t, X(x) + (align === 'center' ? track * s / 2 : 0), Y(y)); };
      g.textBaseline = 'alphabetic'; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, PW * 2, PH); g.globalCompositeOperation = 'lighter';
      // front: initials in gold inside a pressed ring, the class of the bag under them
      g.strokeStyle = '#00f'; g.lineWidth = cm(.09); g.beginPath(); g.arc(X(0), Y(-3.75), cm(1.95), 0, 7); g.stroke(); g.lineWidth = cm(.035); g.beginPath(); g.arc(X(0), Y(-3.75), cm(1.72), 0, 7); g.stroke();
      type(o.mark, 0, -4.32, 1.75, 700, 2.7, '#f00', .02);
      type(o.title.toUpperCase(), 0, -7.3, .72, 700, W - 2.2, '#f00', .22);
      // back: the card
      g.save(); g.translate(PW, 0); const inner = WIN[2] - WIN[0] - .5;
      type(o.note, 0, WIN[3] - .80, .38, 600, inner, '#f00'); g.fillStyle = '#f00'; g.fillRect(X(-inner / 2), Y(WIN[3] - 1.10), cm(inner), cm(.04));
      const rows = o.details.slice(0, 4), gap = Math.min(1.14, 4.5 / Math.max(1, rows.length));
      rows.forEach(([k, v], i) => { const y = WIN[3] - 1.56 - i * gap; type(String(k).toUpperCase(), -inner / 2, y, .31, 700, inner, '#f00', .10, 'left'); type(String(v), -inner / 2, y - .56, .52, 650, inner, '#f00', 0, 'left'); });
      g.restore();
      // press it: foil and blind strokes alike sink, with soft walls
      const im = g.getImageData(0, 0, PW * 2, PH), px = im.data, N = PW * 2 * PH, w = PW * 2; let a = new Float32Array(N), b = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = i % w < PW ? Math.max(px[i * 4], px[i * 4 + 2]) : 0; const blur = r => { for (const [step, len, lines, jump] of [[1, w, PH, w], [w, PH, w, 1]]) { for (let l = 0; l < lines; l++) { const s = l * jump; let sum = 0; for (let k = -r; k <= r; k++) sum += a[s + clamp(k, 0, len - 1) * step]; for (let i = 0; i < len; i++) { b[s + i * step] = sum / (2 * r + 1); sum += a[s + Math.min(len - 1, i + r + 1) * step] - a[s + Math.max(0, i - r) * step]; } } [a, b] = [b, a]; } }; blur(2); blur(2);
      for (let i = 0; i < N; i++) { px[i * 4 + 1] = a[i]; px[i * 4 + 2] = 0; px[i * 4 + 3] = 255; } printed = im;
    }
    const tex = (i, src, mip = true) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const wrap = i === 1 ? gl.REPEAT : i === 0 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
    function setup() {
      prog = gl.createProgram(); loc = {}; for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); } gl.linkProgram(prog); gl.useProgram(prog); ['tWall', 'tLeather', 'tPage', 'tStrap', 'tPeg'].forEach((n, i) => gl.uniform1i(at(n), i));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); if (!waiting) imgs.forEach((m, i) => tex(SLOT[i], m)); if (printed) pageTex = tex(2, printed);
    }
    setup(); const done = () => { if (!--waiting && !dead) { imgs.forEach((m, i) => tex(SLOT[i], m)); print(); pageTex = tex(2, printed); ready(); } };
    const SLOT = [0, 1, 3, 4];
    ['wall.webp', 'leather.webp', 'strap.webp', 'peg.webp'].forEach((f, i) => { const m = new Image(); m.onload = () => { imgs[i] = m; done(); }; m.onerror = () => { if (!dead && stage) { stage.destroy(); stage = flat(); } }; m.src = url(f); }); Promise.all(['500', '650', '700'].map(w => document.fonts.load(`${w} 40px "Luggage Tag"`))).then(done, done);
    rewrite = () => { if (!up) return; print(); gl.deleteTexture(pageTex); pageTex = tex(2, printed); wake(); };

    const pace = pacer(); let vw = 1, vh = 1, view = [0, 0, 1, 1];
    function resize() { vw = Math.max(1, element.clientWidth); vh = Math.max(1, element.clientHeight); const dpr = pace.ratio(vw, vh); canvas.width = Math.max(1, vw * dpr | 0); canvas.height = Math.max(1, vh * dpr | 0); gl.viewport(0, 0, canvas.width, canvas.height); const a = vw / vh, h = Math.min(23.6, Math.max(VIEW, 9.2 / a)) / 24, w = h * a, cy = .5 + MID / 24; view = [.5 - w / 2, cy - h / 2, .5 + w / 2, cy + h / 2]; U('uPixel', h * 24 / canvas.height); }

    /* ---- hanging. Angles in radians: swing of the string, lean of the card on it, twist round it, nod ---- */
    let t = 0, sw = 0, swv = 0, ln = 0, lnv = 0, tw = side === 'back' ? Math.PI : 0, twv = 0, goal = tw, nod = 0, nodv = 0, focus = 0, hold = null, away = .75, flips = 0, settled = true, quiet = 0, brush = 0;
    turn = dir => { if (calm.matches) { goal += Math.PI * dir; } else { goal = Math.round(goal / Math.PI) * Math.PI + Math.PI * dir; twv += 5.2 * dir; swv += .10 * dir; nodv += .5; } settled = false; quiet = 0; sideIs(Math.round(goal / Math.PI) % 2 ? 'back' : 'front'); wake(); };
    function step(dt) {
      t += dt; quiet += dt; const slow = calm.matches, n = 4, d = dt / n;
      for (let i = 0; i < n; i++) {
        if (hold?.turning) { const v = (hold.want - tw) * 18; twv += (clamp(v, -26, 26) - twv) * Math.min(1, d * 40); tw += twv * d; goal = Math.round(tw / Math.PI) * Math.PI; }
        else { if (Math.abs(twv) > 7.5) { goal = Math.round((tw + twv * .16) / Math.PI) * Math.PI; twv -= twv * 1.15 * d; } else twv += (-19 * Math.sin(clamp(tw - goal, -1.57, 1.57)) * (Math.abs(tw - goal) > 1.57 ? 1.0 : 1) - (slow ? 9 : 1.55) * twv) * d; tw += twv * d; }
        swv += (-11.5 * Math.sin(sw) - .62 * swv + (hold ? (hold.pull - sw) * 40 : 0)) * d; sw += swv * d; lnv += (-62 * (ln - sw * .35) - 2.6 * lnv) * d; ln += lnv * d; nodv += (-48 * nod - 3.4 * nodv) * d; nod += nodv * d;
      }
      if (slow) { sw = ln = nod = 0; swv = lnv = nodv = 0; }
      const s = Math.round(goal / Math.PI) % 2 ? 'back' : 'front'; if (!hold && Math.abs(twv) < 7.5) sideIs(s); if (!settled && !hold && Math.abs(tw - goal) < .03 && Math.abs(twv) < .15) { settled = true; element.dispatchEvent(new CustomEvent('luggage-tag:settled', { detail: { side }, bubbles: true })); }
      const clear = .75 + W * .5 * Math.abs(Math.sin(tw)) * .92 + Math.max(0, Math.sin(nod)) * 1.2; away += (clear - away) * Math.min(1, dt * 14); if (away < clear - .25) away = clear - .25;
      const f = btn.matches(':focus-visible') ? 1 : 0; focus += (f - focus) * Math.min(1, dt * 11); brush *= Math.exp(-dt * 5);
    }
    function render() {
      const air = calm.matches ? 0 : 1, a = tw + air * (.035 * Math.sin(t * .83) + .020 * Math.sin(t * 1.37)), swing = sw + air * .006 * Math.sin(t * .9), z = -(ln - swing * .35) * .5 + swing, x = nod * .5, L = PIVOT - REST[1], hx = Math.sin(swing) * L, hy = PIVOT - Math.cos(swing) * L;
      const ca = Math.cos(a), sa = Math.sin(a), cz = Math.cos(z), sz = Math.sin(z), cx = Math.cos(x), sx = Math.sin(x); // lean with the strap, then twist, then nod; columns
      const c0 = [ca, 0, -sa], c1 = [sa * sx, cx, ca * sx], c2 = [sa * cx, -sx, ca * cx], rot = v => [v[0] * cz - v[1] * sz, v[0] * sz + v[1] * cz, v[2]]; const m = [c0, c1, c2].map(rot); gl.uniformMatrix3fv(at('uR'), false, m.flat());
      U('uView', ...view); U('uHole', hx, hy, away); U('uSwing', swing); U('uTime', calm.matches ? 0 : t); U('uFocus', focus); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // the real button follows the tag
      const w = view[2] - view[0], h = view[3] - view[1], X = q => ((q / (TAN * (FAR - away)) * .5 + .5) - view[0]) / w * vw, Y = q => (1 - ((q / (TAN * (FAR - away)) * .5 + .5) - view[1]) / h) * vh, cyy = hy + (TOP - H / 2), cxx = hx + (H / 2 - TOP) * sz, k = [X(cxx - W / 2), Y(cyy + H / 2), X(cxx + W / 2), Y(cyy - H / 2)].map(Math.round); if (k.join() !== place) { place = k.join(); Object.assign(btn.style, { left: `${k[0]}px`, top: `${k[1]}px`, width: `${k[2] - k[0]}px`, height: `${k[3] - k[1]}px` }); }
    }
    let place = '';

    /* ---- hands ---- */
    const cmPer = () => (view[3] - view[1]) * 24 / vh; let lx = 0, ly = 0, lt = 0;
    on(element, 'pointermove', e => { const n = performance.now(), dt = Math.max(8, n - lt) / 1000, dx = (e.clientX - lx) * cmPer(), dy = (e.clientY - ly) * cmPer(); lx = e.clientX; ly = e.clientY; const fresh = n - lt < 100; lt = n; if (hold) { if (e.pointerId !== hold.id) return; const far = (e.clientX - hold.x) * cmPer(); if (Math.abs(far) > .22) { hold.turning = true; } hold.want = hold.from + far * .62; hold.pull = clamp(far * .010, -.07, .07); settled = false; return; }
      if (!fresh || calm.matches || e.pointerType === 'touch') return; const r = btn.getBoundingClientRect(), u = (e.clientX - r.left) / r.width * 2 - 1, v = (e.clientY - r.top) / r.height; if (Math.abs(u) > 1.05 || v < 0 || v > 1.05) return; // a finger drawn across it: friction swings it, and pushes on one side twist it
      const vx = clamp(dx / dt, -60, 60), vy = clamp(dy / dt, -60, 60), q = .35 + .65 * v; swv += vx * .0032 * q; lnv += vx * .0075 * (v - .2); twv += clamp(vx * .020 * (1 - Math.abs(u) * .3) - u * Math.hypot(vx, vy) * .010, -.9, .9); nodv -= Math.abs(vx) * .002 + vy * .003; settled = false; quiet = 0; wake(); });
    on(btn, 'pointerdown', e => { if (e.button) return; hold = { id: e.pointerId, x: e.clientX, from: tw, want: tw, pull: sw, turning: false, at: performance.now(), count: goal }; nodv += .55 * (calm.matches ? 0 : 1); lx = e.clientX; ly = e.clientY; try { btn.setPointerCapture(e.pointerId); } catch {} wake(); });
    let ate = false; const drop = e => { if (!hold) return; const h = hold; hold = null; if (h.turning) { ate = true; setTimeout(() => { ate = false; }, 60); const thrown = twv * .30, was = Math.round(h.from / Math.PI) * Math.PI; goal = Math.round((tw + thrown) / Math.PI) * Math.PI; if (goal === was && Math.abs(tw - was) > .55 && e.type === 'pointerup') goal = was + Math.sign(tw - was) * Math.PI; if (calm.matches) goal = clamp(goal, was - Math.PI, was + Math.PI); sideIs(Math.round(goal / Math.PI) % 2 ? 'back' : 'front'); } settled = false; }; on(btn, 'pointerup', drop); on(btn, 'pointercancel', drop); on(btn, 'lostpointercapture', drop);
    on(btn, 'click', e => { if (ate) { ate = false; return; } const r = btn.getBoundingClientRect(); turn(e.detail && e.clientX < r.left + r.width / 2 ? -1 : 1); });
    on(btn, 'keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn(e.key === 'ArrowLeft' ? -1 : 1); } });

    /* ---- clock: only while seen; half rate when it merely hangs; trades resolution for speed ---- */
    let raf = 0, last = 0, seen = true, manual = false;
    const resting = () => settled && !hold && Math.hypot(swv, sw * 3.4) + Math.hypot(twv, (tw - goal) * 4.4) + Math.abs(lnv) < .16; // speed and how far it still has to swing, so that it does not count as resting at each turn
    function frame(now) { raf = requestAnimationFrame(frame); const rest = resting(); if (rest && !pace.due(now)) return; const raw = last ? (now - last) / 1000 : 1 / 60; last = now; if (pace.tick(raw, !rest)) resize(); /* print is always sharp once the tag hangs still */ step(Math.min(raw, 1 / 20)); render(); }
    function wake() { const go = up && seen && !document.hidden && !dead && !manual; if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }
    function ready() { up = true; resize(); step(1 / 60); render(); canvas.style.opacity = 1; element.dataset.ready = ''; wake(); }
    const ro = new ResizeObserver(() => { if (up) { resize(); render(); } }), io = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; wake(); }); ro.observe(element); io.observe(element); on(document, 'visibilitychange', wake);
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); up = false; canvas.style.opacity = 0; element.style.background = `url("${url('still.webp')}") center/cover`; wake(); }); on(canvas, 'webglcontextrestored', () => { setup(); ready(); });
    /** Freeze the clock and step it by hand, for tests and recording. */
    api.advance = s => { manual = true; wake(); for (let n = Math.max(1, Math.round(s * 60)); n--;) step(1 / 60); render(); }; api.resume = () => { manual = false; wake(); }; api.nudge = (a = .1, b = 2) => { swv += a; twv += b; settled = false; };
    return { destroy() { cancelAnimationFrame(raf); raf = 0; up = false; ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); btn.removeAttribute('style'); } };
  }
}
