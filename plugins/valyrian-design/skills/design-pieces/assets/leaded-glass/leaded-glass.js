/**
 * Leaded glass: panes of work held by lead lines. The garden shows through, one sun moves with your pointer,
 * and the coloured borders throw their light onto the wall below.
 *
 *   const w = mount(element, { label: 'The workshop', cells: [{ id: 'repair', weight: 3, heading: 'Repairs', text: '…', href: '/repairs' }] });
 *   element.addEventListener('leaded-glass:select', e => e.detail);          // { index, id }
 *   w.destroy();
 *
 * Words sit on enamelled labels fired onto the glass. `picture`: your own picture, hung as a painted roundel.
 * stage: the wall's colour. edge: 'fade'.
 */
import { createBento } from './bento-core.js';

function plan(cell, w, m, measure) {
  const cw = Math.min(w - m.inset * 2, 280), th = measure(cw), pic = cell.picture ? 90 : 0;
  return { need: th + pic + m.inset * 2 + 4, place(r) {
    const text = { x: r.x + (r.w - cw) / 2, y: r.y + r.h - m.inset - th, w: cw, h: th };
    return { text, art: pic ? { x: r.x + m.inset, y: r.y + m.inset, w: r.w - m.inset * 2, h: text.y - r.y - m.inset - 8 } : null };
  } };
}
/** A garden far out of focus, painted once. */
function garden() {
  const S = 1024, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = c.getContext('2d');
  let s = 41; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const sky = g.createLinearGradient(0, 0, 0, S); sky.addColorStop(0, '#9cc4e8'); sky.addColorStop(.45, '#e8eef0'); sky.addColorStop(.62, '#a9bd8a'); sky.addColorStop(1, '#3f5a2c'); g.fillStyle = sky; g.fillRect(0, 0, S, S);
  const blobs = (count, y0, y1, r0, r1, blur, colours) => { g.filter = `blur(${blur}px)`; for (let i = 0; i < count; i++) { g.fillStyle = colours[rnd() * colours.length | 0]; g.beginPath(); g.ellipse(rnd() * S, y0 + rnd() * (y1 - y0), r0 + rnd() * (r1 - r0), r0 + rnd() * (r1 - r0) * .7, rnd() * 3, 0, 7); g.fill(); } };
  blobs(9, 80, 300, 40, 120, 34, ['#ffffff', '#f4f7f8']);
  blobs(70, 430, 660, 36, 100, 22, ['#5f7f46', '#7d9a55', '#46663a', '#93a968']);
  blobs(12, 180, 520, 40, 90, 16, ['#2f4a2a', '#41603a']);
  blobs(240, 560, 1000, 12, 42, 10, ['#4d6f33', '#2c4522', '#81a04c', '#a7b95e']);
  blobs(60, 620, 960, 7, 17, 5, ['#e9d7a0', '#d98f9c', '#f3f0e2', '#c9d97f']);
  return c;
}

const material = {
  top: 40,
  id: 'leaded-glass', stage: '#b9ad9b', focus: '#0d3b66', radius: 4, card: true, sun: true, largest: 200, plan, map: garden,
  fonts: [['Glass Serif', 'fraunces.woff2', '100 900']],
  metrics: W => W < 600
    ? { margin: 8, frame: 14, gap: 0, inset: 24, unit: 26000, minW: 140, minH: 140, target: 1.1, foot: 140 }
    : { margin: Math.min(46, W * .04), frame: 28, gap: 0, inset: 28, unit: Math.min(30000, W * 21), minW: 190, minH: 150, target: 1.35, foot: Math.min(170, W * .12) },
  css: `.leaded-glass{font-family:'Glass Serif',Georgia,serif;color:#14202b}
.leaded-glass .vb-card{padding:12px 16px;text-align:center;justify-content:center}
@container (max-width:599px){.leaded-glass .vb-card{padding:8px 9px}.leaded-glass .vb-card h3{font-size:16px}.leaded-glass .vb-card p{font-size:13.5px}}
.leaded-glass.vb-flat .vb-list>li{background:linear-gradient(#b9d0dd,#8ea27a);border:5px solid #2a2c2e}.leaded-glass.vb-flat .vb-card{background:#f3efe4}`,
  height: `
float HT(vec2 p,int k){
  float o=rr(p,uBox,5.); if(o>0.) return 0.;
  vec4 in_=uBox+vec4(uFrame,uFrame,-2.*uFrame,-2.*uFrame);
  if(rr(p,in_,2.)>0.) return 36.*bev(-o,8.)-9.*(1.-bev(rr(p,in_,2.),9.));
  vec4 r=uR[k]; float d=rr(p,r,0.), b=min(24.,min(r.z,r.w)*.11);
  float inner=rr(p,vec4(r.xy+b,r.zw-2.*b),2.);
  vec2 q=p-r.xy; float cut=1e3;
  if(inner>0.){                     // the lead that joins the border pieces
    if(q.x>b&&q.x<r.z-b){ float n=max(1.,floor((r.z-2.*b)/150.)); cut=abs(mod(q.x-b+(r.z-2.*b)/n*.5,(r.z-2.*b)/n)-(r.z-2.*b)/n*.5); }
    if(q.y>b&&q.y<r.w-b){ float n=max(1.,floor((r.w-2.*b)/150.)); cut=abs(mod(q.y-b+(r.w-2.*b)/n*.5,(r.w-2.*b)/n)-(r.w-2.*b)/n*.5); }
    if((q.x<b||q.x>r.z-b)&&(q.y<b||q.y>r.w-b)) cut=min(min(abs(q.x-b),abs(q.x-r.z+b)),min(abs(q.y-b),abs(q.y-r.w+b)));
  }
  float a=abs(d)<6.5?1.-pow(abs(d)/6.5,2.):0., c=min(abs(inner),cut)<4.?1.-pow(min(abs(inner),cut)/4.,2.):0.;
  float came=max(a,c*.8);
  if(came>0.) return 9.+8.*sqrt(came)+2.5*uV[k].x*step(.5,a);
  if(rr(p,uK[k],9.)<0.) return 10.+1.4*bev(-rr(p,uK[k],9.),3.);
  return 7.;
}`,
  surface: `
vec3 metalEnv(vec2 sp,vec3 n,vec3 R,float rough,vec3 refl){ return refl*.8; }
/* what the glass at p lets through: rgb, and 1 in a when it is a coloured piece */
vec4 glassAt(vec2 p){
  float d; int k=nearest(p,d); vec4 r=uR[k]; float b=min(24.,min(r.z,r.w)*.11); vec2 q=p-r.xy;
  if(rr(p,vec4(r.xy+b,r.zw-2.*b),2.)<0.) return vec4(.90,.96,.94,0.);
  vec3 amber=vec3(.93,.43,.02), sea=vec3(.02,.42,.34), blue=vec3(.02,.13,.55);
  bool corner=(q.x<b||q.x>r.z-b)&&(q.y<b||q.y>r.w-b);
  float along=(q.y<b||q.y>r.w-b)?q.x-b:q.y-b;
  vec3 c=corner?blue:((k%2==0)?amber:sea);
  c*=.65+.7*textureLod(tGrain,p/900.+vec2(float(k)*.17,floor(along/150.)*.31),3.).g;
  return vec4(c,1.);
}
vec2 sunAt(){ return vec2(uBox.x+uBox.z*(.12+.76*uSun),uBox.y+uBox.w*(.16+.10*abs(uSun-.5))); }
vec3 after(vec3 col,vec2 sp,vec2 p,Surf s,float h){
  float o=rr(p,uBox,5.);
  if(o>0.){                       // the wall: the window's own light, thrown down and away from the sun
    float drop=p.y-(uBox.y+uBox.w);
    if(drop>0.){
      float lean=(uSun-.5)*-1.5, f=drop/170.;
      vec2 q=vec2(p.x-lean*drop-uFrame, uBox.y+uBox.w-uFrame-drop*(uRes.x<600.?3.4:2.6));
      vec3 c=vec3(0); float n=0., tint=0.;
      vec4 in_=uBox+vec4(uFrame,uFrame,-2.*uFrame,-2.*uFrame);
      for(int i=0;i<9;i++){ vec2 off=vec2(float(i%3)-1.,float(i/3)-1.)*(2.+9.*f); vec2 g=q+off; if(rr(g,in_,2.)<0.){ vec4 pane=glassAt(g); float d_; nearest(g,d_); float lead=smoothstep(3.,8.,abs(d_)); c+=pane.rgb*mix(.34,3.4,pane.a)*lead; n+=1.; tint+=pane.a*lead; } }
      if(n>0.){ float fall=smoothstep(uRes.y-uBox.y-uBox.w,0.,drop)*smoothstep(0.,14.,drop); vec3 thrown=s.a*c/9.*3.2; col=mix(col,col*.30+thrown,fall*min(1.,.45+tint/4.)); }
    }
  } else if(h<8.){ float g=dot(sp-sunAt(),normalize(vec2(.83,.56))); if(rr(p,uBox+vec4(uFrame,uFrame,-2.*uFrame,-2.*uFrame),2.)<0.) col+=vec3(.9,.95,1.)*(.05*exp(-g*g/1500.)+.035*exp(-pow(g-190.,2.)/500.)+.02*exp(-pow(g+260.,2.)/3000.)); }
  return col;
}
Surf surf(vec2 p,vec3 n,float h,int k,float d){
  Surf s=Surf(vec3(.5),.5,0.,vec3(0),vec3(1,0,0),0.,0.);
  vec4 g=nz(p/760.);
  float o=rr(p,uBox,5.);
  if(o>0.){ s.ground=1.; s.a=uStage*(.95+.08*g.g+.05*nz(p/130.).r); s.rough=.97; return s; }
  vec4 in_=uBox+vec4(uFrame,uFrame,-2.*uFrame,-2.*uFrame);
  if(rr(p,in_,2.)>0.){ vec2 c=uBox.xy+uBox.zw*.5, q=abs(p-c)-uBox.zw*.5; bool vert=q.x>q.y;
    float grain=nz((vert?p.yx:p)/vec2(520.,70.)).b; s.a=vec3(.085,.050,.028)*(.55+.9*grain+.25*nz(p/90.).r); s.a*=1.-.6*smoothstep(1.2,.2,abs(q.x-q.y)); s.rough=.34; return s; }
  if(rr(p,uK[k],9.)<0.){ s.a=lin(vec3(.955,.94,.90))*(.98+.04*nz(p/260.).r); s.rough=.14; float line=abs(rr(p,uK[k]+vec4(5,5,-10,-10),6.))-.7; s.a=mix(vec3(.02,.09,.20),s.a,smoothstep(0.,.9,line)); s.emit=s.a*.06; return s; }
  if(h>10.6){ s.a=vec3(.095,.10,.108)*(.6+.8*nz(p/90.).g); s.metal=1.; s.rough=.40+.2*g.r; return s; }
  s.a=vec3(.008); s.rough=.05;
  vec4 gc=glassAt(p);
  // hand-rolled glass: a slow wobble in clear panes, a sharper hammer in the coloured ones
  float scale=gc.a>.5?260.:620., amp=gc.a>.5?70.:26.;
  vec2 e=vec2(3,0);
  vec2 bend=vec2(textureLod(tGrain,(p+e.xy)/scale,2.).g-textureLod(tGrain,(p-e.xy)/scale,2.).g, textureLod(tGrain,(p+e.yx)/scale,2.).g-textureLod(tGrain,(p-e.yx)/scale,2.).g);
  vec2 q=p+bend*amp*9.;
  vec2 span=vec2(max(uBox.z,uBox.w)*1.05);
  vec2 uv=(q-uBox.xy-uBox.zw*.5)/span+.5+vec2((uSun-.5)*-.05,0.);
  vec3 view=lin(textureLod(tMat,uv,gc.a>.5?3.:.6).rgb);
  vec2 sd=q-sunAt(); float sun=exp(-dot(sd,sd)/(2.*70.*70.))*2.2+exp(-dot(sd,sd)/(2.*230.*230.))*.55;
  float ridge=clamp(1.+dot(bend,vec2(-9.,-11.)),.6,1.7);
  if(gc.a>.5) s.emit=gc.rgb*(view*.6+.75+sun*2.4)*ridge*1.05;
  else s.emit=gc.rgb*(view*1.02+vec3(1.,.9,.66)*sun*.9)*mix(1.,ridge,.3);
  float dk; nearest(p,dk); float r_=min(24.,min(uR[k].z,uR[k].w)*.11);
  s.emit*=1.-.45*smoothstep(11.,5.,min(abs(dk),abs(rr(p,vec4(uR[k].xy+r_,uR[k].zw-2.*r_),2.))));
  return s;
}`,
};
export function mount(element, options = {}) { return createBento(element, material, options); }
