/**
 * Chocolate tray: moulded recesses that hold your range at real relative size.
 *
 *   const tray = mount(element, { label: 'The range', finish: 'foil', cells: [
 *     { id: 'house', weight: 4, heading: 'The house box', text: '24 pieces.', picture: 'bar', href: '/box' },
 *   ] });
 *   element.addEventListener('chocolate-tray:select', e => e.detail);        // { index, id }
 *   tray.destroy();
 *
 * finish: 'foil' (gold, for sweets), 'pulp' (pressed paper, for cosmetics or parts) or 'walnut' (for jewellery).
 * picture: 'bar', 'ganache', 'praline', 'shell', 'truffle', 'cup', or your own cut-out on a clear background.
 * Sizes are true to each other: give `sizes: { myRing: .3 }` with your own names in `pictures` to do the same.
 * stage: any CSS colour round the box. edge: 'fade'.
 */
import { createBento, cardPlan } from './bento-core.js';
import { walnut } from './wood.js';
const thing = (file, size = 1) => ({ url: new URL(file, import.meta.url).href, size });
const objects = { bar: thing('c-bar.webp', 1), ganache: thing('c-swirl.webp', .76), praline: thing('c-square.webp', .66), shell: thing('c-oval.webp', .86), truffle: thing('c-truffle.webp', .6), cup: thing('c-cup.webp', .7) };

const material = {
  top: 52,
  id: 'chocolate-tray', stage: '#93a8b1', focus: '#4a1f0c', radius: 16, card: true, trueScale: true, largest: 250, finishes: ['foil', 'pulp', 'walnut'],
  map: walnut, objects, defaults: { finish: 'foil' },
  fonts: [['Tray Serif', 'besley.woff2', '400 700']],
  metrics: W => W < 600
    ? { margin: 8, frame: 14, gap: 12, inset: 14, unit: 25000, minW: 140, minH: 150, target: 1.1 }
    : { margin: Math.min(58, W * .045), frame: 34, gap: 22, inset: 22, unit: Math.min(42000, W * 28), minW: 184, minH: 190, target: 1.35 },
  plan: (cell, w, m, measure) => cardPlan(cell, w, m.inset, measure, { artMin: 96 }),
  css: `.chocolate-tray{font-family:'Tray Serif',Georgia,serif;color:#2b1a10}
.chocolate-tray .vb-card{padding:11px 14px}
@container (max-width:599px){.chocolate-tray .vb-card{padding:8px 9px}.chocolate-tray .vb-card h3{font-size:16px}.chocolate-tray .vb-card p{font-size:13.5px}}
.chocolate-tray.vb-flat .vb-list>li{background:#b99a62}.chocolate-tray.vb-flat .vb-card{background:#f4eee2}`,
  height: `
float HT(vec2 p,int k){
  float o=rr(p,uBox,uFrame*.8); if(o>0.) return 0.;
  float lip=uFrame*.6; vec4 r=uR[k]; float d=rr(p,r,uFinish>1.5?12.:28.);
  if(-o<lip) return (uFinish>1.5?46.:42.)*bev(-o,7.)+4.*sin(clamp(-o/lip,0.,1.)*3.14159);
  if(d<0.){ float slope=uFinish<.5?20.:uFinish<1.5?16.:7.; float t=smoothstep(0.,slope,-d); float c=rr(p,uK[k],5.); float h=36.-30.*t;
    if(uFinish<.5){ float along=(abs(p.x-r.x-r.z*.5)/r.z>abs(p.y-r.y-r.w*.5)/r.w)?p.y:p.x; h+=sin(along*.62)*1.6*sin(t*3.14159); }
    if(c<0.) h=max(h,7.+2.4*bev(-c,2.)+1.5*uV[k].x); return h; }
  float top=36.+4.*bev(d,uFinish>1.5?3.:11.);
  
  if(uFinish>.5&&uFinish<1.5) top+=(nz(p/230.).r-.5)*.9;
  return top;
}`,
  surface: `
vec2 crease(vec2 p){ vec2 e=vec2(9,0); return vec2(textureLod(tGrain,(p+e.xy)/900.+.3,2.5).g-textureLod(tGrain,(p-e.xy)/900.+.3,2.5).g, textureLod(tGrain,(p+e.yx)/900.+.3,2.5).g-textureLod(tGrain,(p-e.yx)/900.+.3,2.5).g); }
vec2 gCrease=vec2(0);
vec3 metalEnv(vec2 sp,vec3 n,vec3 R,float rough,vec3 refl){
  vec3 r=normalize(R+vec3(gCrease*.07+(sp-uRes*.5)/1100.,0.));
  vec3 c=env(r,rough)*.62;
  c+=vec3(1.,.97,.9)*(box_(r,normalize(vec3(-.30,-.20,.93)),vec2(.07,.9),.09)*1.3+box_(r,normalize(vec3(.34,.12,.93)),vec2(.05,.8),.07)*.95+box_(r,normalize(vec3(.02,-.46,.89)),vec2(.8,.06),.05));
  c*=1.-.45*box_(r,normalize(vec3(.08,.10,.99)),vec2(.13,.5),.09);
  // foil is flat metal that mirrors the room: a few straight, hard-edged windows across the whole tray, barely bent
  float d_; int k=nearest(sp,d_); float own_=step(d_,-3.), a_=.55+.55*fract(float(k)*.618)*own_, off=float(k)*71.*own_;   // each recess mirrors its own part of the room
  float t=dot(sp,vec2(cos(a_),sin(a_)))+gCrease.x*130.+off; float flat_=smoothstep(.9,.995,n.z)*(1.-step(.5,uFinish));
  float win=exp(-pow(sin(t/97.)*3.2,2.))*.22+exp(-pow(sin(t/41.+1.7)*7.,2.))*.14-exp(-pow(sin(t/151.+4.)*2.2,2.))*.10;
  float grain=step(.82,nz(sp/96.).r)*.17;                       // the stipple pressed into the sheet
  c=mix(c,vec3(.44,.42,.39)+c*.45,flat_);
  c+=vec3(1.,.95,.82)*(win*1.45+grain*(.35+win*2.)-.07)*flat_;
  return max(c,vec3(.02));
}
vec3 after(vec3 col,vec2 sp,vec2 p,Surf s,float h){ return col; }
Surf surf(vec2 p,vec3 n,float h,int k,float d){
  Surf s=Surf(vec3(.5),.5,0.,vec3(0),vec3(1,0,0),0.,0.);
  vec4 g=nz(p/760.);
  float o=rr(p,uBox,uFrame*.8);
  if(o>0.){ s.ground=1.; s.a=uStage*(.93+.12*g.g+.07*nz(p/170.).r); s.rough=.95; return s; }
  float lip=uFrame*.6;
  if(-o<lip){ if(uFinish>1.5){ s.a=lin(texture(tMat,p/vec2(700.,460.)+.2).rgb); s.rough=.3; } else { s.a=lin(uFinish<.5?vec3(.23,.11,.075):vec3(.34,.30,.26))*(.93+.14*nz(p/90.).r); s.rough=uFinish<.5?.45:.8; } return s; }
  if(uFinish<.5){ s.metal=1.; s.a=vec3(1.,.74,.34); gCrease=crease(p)*(d<0.?.45:1.); s.rough=.20+.05*nz(p/90.).r; s.a*=.93+.14*g.g; }
  else if(uFinish<1.5){ float fibre=nz(vec2(p.x/90.+p.y/300.,p.y/130.)).b, fleck=smoothstep(.80,.9,nz(p/110.).r); s.a=lin(vec3(.80,.755,.68))*(.90+.16*fibre+.08*g.g); s.a*=1.-.5*fleck; s.rough=.96; }
  else { s.a=lin(texture(tMat,p/vec2(760.,500.)+vec2(d<0.?float(k)*.31:0.,d<0.?float(k)*.57:0.)).rgb)*(d<0.?.95:1.12); s.rough=.3; }
  float c=rr(p,uK[k],5.);
  if(c<0.){ s.metal=0.; gCrease=vec2(0); s.a=lin(vec3(.955,.93,.875))*(.975+.05*nz(p/260.).r); s.rough=.82;
    float line=abs(rr(p,uK[k]+vec4(6,6,-12,-12),3.))-.55; s.a=mix(vec3(.60,.38,.12),s.a,smoothstep(0.,.9,line)); }
  return s;
}`,
};
export function mount(element, options = {}) { return createBento(element, {
  ...material,
  objects: { ...objects, ...Object.fromEntries(Object.entries(options.pictures ?? {}).map(([name, url]) => [name, { url, size: options.sizes?.[name] ?? 1 }])) },
}, options); }
