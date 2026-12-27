/**
 * Type case: a printer's wooden case whose compartments hold what you offer, sized by importance.
 *
 *   const box = mount(element, { label: 'What we do', cells: [
 *     { id: 'press', weight: 4, heading: 'Letterpress', text: 'Pulled by hand.', picture: 'sorts', href: '/press' },
 *     { id: 'turn', weight: 2, number: '7', heading: 'working days' },        // 1 to 12 cells, weight 1 to 4
 *   ] });
 *   element.addEventListener('type-case:select', e => e.detail);             // { index, id }
 *   box.destroy();
 *
 * picture: 'sorts', 'figures', 'stick', 'rules', 'brayer', 'tin', 'quoins', or the address of your own picture.
 * A cut-out with a clear background lies in the compartment like a tool; a photograph is tipped in as a print.
 * A cell is a link with `href`, a button with `action: true`, and otherwise plain text. `child`: your own element.
 * stage: any CSS colour round the case. edge: 'fade'.
 */
import { createBento, cardPlan } from './bento-core.js';
import { walnut } from './wood.js';
const thing = (file, size = 1) => ({ url: new URL(file, import.meta.url).href, size });

const material = {
  top: 54,
  id: 'type-case', stage: '#c9a86e', focus: '#8a2b12', radius: 4, card: true, largest: 270,
  map: walnut,
  objects: { sorts: thing('s-a.webp'), figures: thing('s-b.webp'), stick: thing('t-stick.webp'), rules: thing('t-rules.webp'), brayer: thing('t-brayer.webp'), tin: thing('t-tin.webp'), quoins: thing('t-quoins.webp') },
  fonts: [['Case Serif', 'youngserif.woff2', '400']],
  metrics: W => W < 600
    ? { margin: 8, frame: 12, gap: 9, inset: 7, unit: 24000, minW: 138, minH: 124, target: 1.15 }
    : { margin: Math.min(58, W * .045), frame: 22, gap: 14, inset: 11, unit: Math.min(42000, W * 29), minW: 172, minH: 156, target: 1.3 },
  plan: (cell, w, m, measure) => cardPlan(cell, w, m.inset, measure, { artMin: 84 }),
  css: `.type-case{font-family:'Case Serif',Georgia,serif;color:#2a170b}
.type-case .vb-card{padding:12px 14px;text-shadow:0 0 1px rgb(255 248 230/.5)}
@container (max-width:599px){.type-case .vb-card{padding:9px 10px}.type-case .vb-card h3{font-size:17px}.type-case .vb-card p{font-size:14px}.type-case .vb-num{font-size:34px}}
.type-case.vb-flat .vb-list>li{background:linear-gradient(#6b462c,#57371f)}.type-case.vb-flat .vb-card{background:#f0e8d6}`,
  height: `
float HT(vec2 p,int k){
  float o=rr(p,uBox,7.); if(o>0.) return 0.;
  float inner=rr(p,uBox+vec4(uFrame,uFrame,-2.*uFrame,-2.*uFrame),3.);
  vec4 r=uR[k]; float d=rr(p,r,3.);
  float wall = inner>0.? 50.*bev(-o,4.) : 40.;
  if(inner>0.) wall-=2.5*(1.-bev(inner,2.5));
  if(d<0.){ float h=8.; float c=rr(p,uK[k],2.); if(c<0.) h+=2.6*bev(-c,1.5)+1.5*uV[k].x; return h+(1.-bev(-d,2.))*3.; }
  return 8.+(wall-8.)*bev(d,3.) + (nz(p/700.).r-.5)*.7;
}`,
  surface: `
vec3 metalEnv(vec2 sp,vec3 n,vec3 R,float rough,vec3 refl){ return refl; }
vec3 after(vec3 col,vec2 sp,vec2 p,Surf s,float h){ return col; }
Surf surf(vec2 p,vec3 n,float h,int k,float d){
  Surf s=Surf(vec3(.5),.5,0.,vec3(0),vec3(1,0,0),0.,0.);
  vec4 g=nz(p/760.);
  float o=rr(p,uBox,7.);
  if(o>0.){ s.ground=1.; s.a=uStage*(.84+.32*g.g)*(.94+.12*nz(p/240.).r); s.rough=.96; return s; }
  vec4 r=uR[k]; vec4 in_=uBox+vec4(uFrame,uFrame,-2.*uFrame,-2.*uFrame);
  vec2 wp; float joint=0.; bool floor_=d<0.;
  if(rr(p,in_,3.)>0.){                 // the frame: four lengths cut at 45 degrees, each its own stretch of board
    vec2 c=uBox.xy+uBox.zw*.5, q=abs(p-c)-uBox.zw*.5; bool vert=q.x>q.y;
    wp=(vert?p.yx:p)/vec2(760.,500.)+(vert?vec2(.37,p.x>c.x?.61:.13):vec2(.05,p.y>c.y?.83:.29));
    joint=smoothstep(1.2,.2,abs(q.x-q.y));
  } else if(floor_) wp=p/vec2(820.,540.)+vec2(float(k)*.37,float(k)*.53);
  else { vec2 ex=max(abs(p-r.xy-r.zw*.5)-r.zw*.5,0.); wp=(ex.x>ex.y?p.yx+vec2(311,97):p)/vec2(760.,500.); }
  s.a=lin(texture(tMat,wp).rgb)*(floor_?.80:1.05); s.a*=1.-.55*joint;
  s.rough=floor_?.62:.34;
  // wear where hands and type have rubbed the arrises
  float edge=smoothstep(3.8,.8,abs(d-1.7))*step(25.,h); float rub=edge*smoothstep(.30,.72,nz(p/210.).g); s.a=mix(s.a,lin(vec3(.72,.53,.34)),rub*.85); s.rough+=.2*rub;
  float scratch=smoothstep(.74,.86,nz(vec2(p.x/380.+p.y/900.,p.y/90.)).b)*g.r; s.a*=1.+.5*scratch;
  if(floor_){
    float blot=smoothstep(.73,.80,nz(p/430.+.4).g+(g.r-.5)*.10); float ring=smoothstep(.012,.002,abs(nz(p/300.+.17).g-.73));
    float ink=clamp(blot*.55+ring*.35,0.,1.); s.a=mix(s.a,vec3(.006,.006,.009),ink*.8); s.rough-=.3*ink;
    float cx=min(p.x-r.x,r.x+r.z-p.x), cy=min(p.y-r.y,r.y+r.w-p.y);
    float dust=clamp(exp(-cx/22.)*exp(-cy/22.)*1.7+exp(-min(cx,cy)/3.5)*.35,0.,1.)*smoothstep(.22,.80,nz(p/170.).r*.6+nz(p/520.).g*.6);
    s.a=mix(s.a,vec3(.36,.30,.22),dust*.6); s.rough=mix(s.rough,1.,dust);
  }
  float c=rr(p,uK[k],2.);
  if(c<0.){ s.a=lin(vec3(.945,.905,.815))*(.965+.07*nz(p/300.).r)*(1.-.09*smoothstep(-22.,0.,c)*g.g); s.rough=.86;
    float line=abs(rr(p,uK[k]+vec4(5,5,-10,-10),1.))-.5; s.a=mix(lin(vec3(.45,.27,.13)),s.a,smoothstep(0.,1.,line)*.6+.4); }
  return s;
}`,
};
export function mount(element, options = {}) { return createBento(element, material, options); }
