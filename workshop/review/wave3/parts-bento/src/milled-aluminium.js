/**
 * Milled aluminium: a calm bento of machined tiles for software, with live instruments set into them.
 *
 *   const panel = mount(element, { label: 'Product', cells: [
 *     { id: 'plan', weight: 4, heading: 'One timeline', text: '…', instrument: { type: 'chart', label: 'Releases a week', data: [3, 5, 4, 8] } },
 *     { id: 'keys', weight: 2, heading: 'Passkeys', instrument: { type: 'switch', label: 'Require passkeys', value: 1, onChange: v => … } },
 *     { id: 'start', weight: 2, heading: 'Start free', metal: 'amber', href: '/start' },
 *   ] });
 *   element.addEventListener('milled-aluminium:change', e => e.detail);      // { index, id, value }
 *   panel.setValue(1, 0); panel.destroy();
 *
 * instrument: { type: 'dial', label, value 0..1, format? } turns with the arrow keys or a drag.
 *             { type: 'switch', label, value 0|1 } a machined toggle. { type: 'pegs', label, count, value 0..1 } indicator pegs.
 *             { type: 'chart', label, data: number[] } engraved in the face. { type: 'list', label, items: string[] } behind glass.
 * Without onChange a dial or row of pegs only shows its value. metal: 'silver' (default), 'graphite' or 'amber'.
 */
import { createBento } from './bento-core.js';

const METALS = { silver: 0, graphite: 1, amber: 2 };
const artHeight = i => !i ? 0 : i.type === 'dial' ? 108 : i.type === 'switch' ? 62 : i.type === 'pegs' ? 56 : i.type === 'button' ? 72 : i.type === 'chart' ? 96 : (i.items?.length ?? 0) * 25 + 20;
const percent = v => `${Math.round(v * 100)}%`;

function plan(cell, w, m, measure) {
  const inst = cell.instrument, pic = cell.picture, inner = Math.max(40, w - m.inset * 2);
  const ah = inst ? artHeight(inst) : pic ? 96 : 0, wide = ah > 0 && w >= (inst?.type === 'pegs' ? 520 : inst?.type === 'list' ? 540 : inst?.type === 'chart' ? 460 : 330);
  const col = wide ? Math.round(inst?.type === 'chart' || inst?.type === 'list' ? inner * .48 : Math.min(inner * .40, 190)) : 0;
  const tw = wide ? inner - col - 16 : inner, th = measure(tw);
  const need = m.inset * 2 + (wide ? Math.max(th, ah) : th + (ah ? ah + 14 : 0));
  return { need, place(r) {
    const x = r.x + m.inset, y = r.y + m.inset, h = r.h - m.inset * 2, text = { x, y: y + h - th, w: tw, h: th };
    const art = !ah ? null : wide ? { x: x + tw + 16, y, w: col, h } : { x, y, w: inner, h: h - th - 14 };
    return { text, art };
  } };
}
/** Where the instrument sits inside its space: the shader, the engraving and the control all use this. */
function seat(inst, a) {
  if (!a) return [0, 0, 0, 0];
  const cx = a.x + a.w / 2, cy = a.y + a.h / 2;
  if (inst.type === 'dial') { const R = Math.max(22, Math.min(a.w, a.h, 190) / 2 - 12); return [cx, cy, R, 0]; }
  if (inst.type === 'switch') { const h = Math.min(58, a.h, a.w / 2.1), w = h * 2.1; return [cx - w / 2, cy - h / 2, w, h]; }
  if (inst.type === 'pegs') { const h = Math.min(54, a.h), w = Math.min(a.w, (inst.count ?? 8) * 46 + 12); return [cx - w / 2, cy - h / 2, w, h]; }
  if (inst.type === 'button') { const R = Math.min(34, a.h / 2 - 2); return [cx, cy, R, 0]; }
  if (inst.type === 'chart') { const h = Math.min(a.h, 230); return [a.x, a.y + (a.h - h) / 2, a.w, h]; }
  const h = Math.min(a.h, artHeight(inst)); return [a.x, a.y + (a.h - h) / 2, a.w, h];
}
const TYPES = { dial: 1, pegs: 2, switch: 3, chart: 4, list: 5, button: 6 };
const uni = (inst, a) => { const [x, y, w, h] = seat(inst, a); return inst.type === 'dial' || inst.type === 'button' ? [x, y, w, TYPES[inst.type]] : [x, y, w, Math.round(h) * 8 + TYPES[inst.type]]; };

function control(cell, li, set, signal) {
  const inst = cell.instrument, label = inst.label ?? cell.heading ?? 'Setting', fmt = inst.format ?? percent;
  let node;
  if (inst.type === 'switch' || ((inst.type === 'dial' || inst.type === 'pegs') && inst.onChange)) {
    node = document.createElement('input'); node.setAttribute('aria-label', label);
    if (inst.type === 'switch') {
      node.type = 'checkbox'; node.setAttribute('role', 'switch'); node.checked = inst.value > .5;
      node.addEventListener('change', () => set(node.checked ? 1 : 0), { signal });
    } else {
      node.type = 'range'; node.min = 0; node.max = 100; node.step = inst.type === 'pegs' ? 100 / (inst.count ?? 8) : 1; node.value = (inst.value ?? 0) * 100;
      const say = () => node.setAttribute('aria-valuetext', String(fmt(node.value / 100))); say();
      node.addEventListener('input', () => { say(); set(node.value / 100); }, { signal });
    }
  } else if (inst.type === 'list') {
    node = document.createElement('ul'); node.setAttribute('aria-label', label);
    for (const item of inst.items ?? []) { const i = document.createElement('li'); i.textContent = item; node.append(i); }
  } else if (inst.type === 'button') {
    node = document.createElement('span'); node.setAttribute('aria-hidden', 'true'); // the heading link is the control; this is its key
  } else {
    node = document.createElement('span'); node.setAttribute('role', 'img');
    const say = inst.type === 'chart' ? `${label}: ${(inst.data ?? []).join(', ')}` : `${label}: ${fmt(inst.value ?? 0)}`; node.setAttribute('aria-label', say);
  }
  node.className = `ma-${inst.type}`; if (inst.type === 'button') node.hidden = true; li.append(node);
  return { sync(v) { if (node.type === 'checkbox') node.checked = v > .5; else if (node.type === 'range') { node.value = v * 100; node.setAttribute('aria-valuetext', String(fmt(v))); } }, place(a) {
    const [x, y, w, h] = seat(inst, a);
    const box = inst.type === 'dial' ? [x - w - 6, y - w - 6, w * 2 + 12, w * 2 + 12] : [x, y, w, h];
    Object.assign(node.style, { left: box[0] + 'px', top: box[1] + 'px', width: box[2] + 'px', height: box[3] + 'px' });
  } };
}
/** Cut into the face: the scale round a dial, and the chart. Red is depth, green is paint in the cut. */
function engrave(g, cells, rects, art) {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
  cells.forEach((c, i) => {
    const inst = c.instrument, a = art[i]?.art; if (!inst || !a) return;
    const [x, y, w, h] = seat(inst, a);
    if (inst.type === 'dial') {
      g.strokeStyle = '#f00';
      for (let t = 0; t <= 10; t++) { const q = (-225 + t * 27) * Math.PI / 180, r0 = w + 9, r1 = w + (t % 5 ? 13 : 17); g.lineWidth = t % 5 ? 1.2 : 2; g.beginPath(); g.moveTo(x + Math.cos(q) * r0, y + Math.sin(q) * r0); g.lineTo(x + Math.cos(q) * r1, y + Math.sin(q) * r1); g.stroke(); }
    }
    if (inst.type === 'chart') {
      const data = inst.data ?? []; if (data.length < 2) return;
      const lo = Math.min(...data, 0), hi = Math.max(...data, 1), px = j => x + 10 + j * (w - 20) / (data.length - 1), py = v => y + h - 12 - (v - lo) / (hi - lo || 1) * (h - 26);
      g.strokeStyle = '#900'; g.lineWidth = 1; for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(x + 8, y + 12 + j * (h - 24) / 3); g.lineTo(x + w - 8, y + 12 + j * (h - 24) / 3); g.stroke(); }
      g.strokeStyle = '#ff0'; g.lineWidth = 3.4; g.beginPath(); data.forEach((v, j) => (j ? g.lineTo : g.moveTo).call(g, px(j), py(v))); g.stroke();
      g.fillStyle = '#ff0'; g.beginPath(); g.arc(px(data.length - 1), py(data.at(-1)), 5, 0, 7); g.fill();
    }
  });
}

const material = {
  top: 34,
  id: 'milled-aluminium', stage: '#d9d6cf', focus: '#b4540a', radius: 16, card: false, tilt: true, plan, control, engrave,
  instrument: uni, tint: c => METALS[c.metal] ?? 0,
  fonts: [['Panel Sans', 'geist.woff2', '100 900']],
  metrics: W => W < 600
    ? { margin: 8, frame: 0, gap: 10, inset: 16, unit: 24000, minW: 140, minH: 124, target: 1.15 }
    : { margin: Math.min(40, W * .035), frame: 0, gap: 14, inset: 26, unit: Math.min(42000, W * 29), minW: 176, minH: 164, target: 1.35 },
  css: `.milled-aluminium{font-family:'Panel Sans',ui-sans-serif,sans-serif;color:#121418}
.milled-aluminium .vb-card{justify-content:flex-end}.milled-aluminium [data-metal=graphite]{color:#f2f2ef}
.milled-aluminium input{appearance:none;-webkit-appearance:none;position:absolute;margin:0;opacity:0;cursor:pointer;z-index:2;touch-action:pan-y}
.milled-aluminium input[type=range]{cursor:ew-resize}
.milled-aluminium li:has(input:focus-visible)::after{content:"";position:absolute;inset:4px;border:3px solid var(--vb-focus);border-radius:12px;pointer-events:none}
.milled-aluminium .ma-list{position:absolute;box-sizing:border-box;list-style:none;margin:0;padding:10px 14px;overflow:hidden;color:#e9eef2;font-size:14px;line-height:25px;z-index:2}
.milled-aluminium .ma-list li{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.milled-aluminium [role=img]{position:absolute;display:block}
@container (max-width:599px){.milled-aluminium .vb-card h3{font-size:17px}.milled-aluminium .vb-big .vb-card h3{font-size:21px}.milled-aluminium .vb-card p{font-size:14px}.milled-aluminium .vb-num{font-size:36px}}
.milled-aluminium.vb-flat .vb-list>li{background:linear-gradient(165deg,#e4e5e7,#c3c5c9)}.milled-aluminium.vb-flat .vb-list>li[data-metal=graphite]{background:#202227}.milled-aluminium.vb-flat .vb-list>li[data-metal=amber]{background:#e59a2b}
.milled-aluminium.vb-flat [role=img]::after{content:attr(aria-label);display:block;padding:8px 0;font-size:14px}.milled-aluminium.vb-flat li[data-metal=graphite] [role=img]{color:#f2f2ef}.milled-aluminium.vb-flat .ma-list{color:#121418}
.milled-aluminium.vb-flat input{opacity:1;appearance:auto;-webkit-appearance:auto}`,
  height: `
float HT(vec2 p,int k){
  vec4 r=uR[k]; float d=rr(p,r,16.); if(d>0.) return 0.;
  vec4 v=uV[k]; vec2 rel=(p-r.xy-r.zw*.5)/(r.zw*.5);
  float top=17.+3.*v.x-7.*v.y+dot(rel,uW[k].xy)*2.6;
  float h=top-3.5+min(-d,3.5);                                    // a 45 degree diamond cut
  vec4 I=uI[k]; float type=mod(I.w,8.), ih=floor(I.w/8.);
  if(type==1.){ float q=length(p-I.xy), R=I.z;
    if(q<R+7.){ h=q<R ? top-4.+12.*bev(R-q,3.) : top-7.; if(q<R*.60) h=top+8.-1.6*bev(R*.60-q,3.); } }
  if(type==6.){ float q=length(p-I.xy), R=I.z; if(q<R+5.){ h=q<R ? top+1.+6.*bev(R-q,4.)-4.*v.y-.8*bev(R*.82-q,2.) : top-6.;
      vec2 a=p-I.xy-vec2(v.x*4.,0.); float arrow=min(rr(a,vec4(-R*.42,-2.,R*.74,4.),2.), max(abs(abs(a.y)-(R*.40-a.x))-2.6, max(R*.06-a.x, a.x-R*.42))); if(arrow<0.) h-=2.2*bev(-arrow,1.5); } }
  if(type>1.5&&type<5.5){ vec4 box=vec4(I.xy,I.z,ih); float e=rr(p,box,type==5.?10.:type==4.?8.:ih*.5);
    if(type==3.&&e<0.){ h=top-9.*bev(-e,2.5); vec2 c=vec2(I.x+ih*.5+v.z*(I.z-ih),I.y+ih*.5); float q=length(p-c), R=ih*.5-3.; if(q<R) h=top-9.+15.*bev(R-q,4.)-1.5*bev(R*.6-q,2.); }
    if(type==2.&&e<0.){ h=top-8.*bev(-e,2.5); float n=max(1.,uW[k].w), step_=(I.z-12.)/n; float j=clamp(floor((p.x-I.x-6.)/step_),0.,n-1.); vec2 c=vec2(I.x+6.+(j+.5)*step_,I.y+ih*.5); float R=min(step_*.34,ih*.32); float q=length(p-c);
      if(q<R){ float up=clamp(v.z*n-j,0.,1.); h=top-8.+mix(3.,11.,up)+4.*bev(R-q,R*.7); } }
    if(type==5.&&e<0.) h=top-6.*bev(-e,2.);
    if(type==4.&&e<0.) h=top-1.2*bev(-e,1.5);
  }
  h-=eng(p).r*2.4*step(d,-6.);
  return h;
}`,
  surface: `
vec3 metalEnv(vec2 sp,vec3 n,vec3 R,float rough,vec3 refl){
  // one window over the whole set: the same soft gradient and one broad band, whichever tile you are on
  float t=dot(sp-uRes*.5,normalize(vec2(.55,.83)))/length(uRes);
  float flat_=smoothstep(.965,.998,n.z);
  vec3 face=vec3(.93,.945,.97)*(.60-.34*t+.34*exp(-pow((t+.20)*7.,2.))+.16*exp(-pow((t-.26)*11.,2.)));
  return mix(refl*1.12,face,flat_);
}
vec3 after(vec3 col,vec2 sp,vec2 p,Surf s,float h){
  float d; int k=nearest(p,d); vec4 I=uI[k];
  if(mod(I.w,8.)==5.&&rr(p,vec4(I.xy,I.z,floor(I.w/8.)),10.)<-2.){ float g=dot(p-I.xy-vec2(I.z*.3,0),normalize(vec2(.86,.5))); col+=vec3(.9,.95,1.)*(.035*exp(-g*g/900.)+.02*exp(-pow(g-60.,2.)/200.)); }
  return col;
}
Surf surf(vec2 p,vec3 n,float h,int k,float d){
  Surf s=Surf(vec3(.5),.5,0.,vec3(0),vec3(1,0,0),0.,0.);
  vec4 g=nz(p/760.);
  d=rr(p,uR[k],16.);
  if(d>0.){ s.ground=1.; s.a=uStage*(.96+.06*g.g+.05*nz(p/190.).r); s.rough=.94; return s; }
  float tint=uW[k].z;
  // one even, fine brush across every tile
  float br=nz(vec2(p.x/1100.,p.y/430.)).b-.5, br2=nz(vec2(p.x/600.+.3,p.y/240.)).b-.5;
  s.metal=1.; s.tang=vec3(1,0,0); s.aniso=.85; s.rough=.36+.10*br;
  vec3 base=tint>1.5?vec3(.98,.36,.055):tint>.5?vec3(.060,.064,.074):vec3(.80,.815,.835);
  s.a=base*(1.+.13*br+.08*br2);
  if(-d<3.6){ s.rough=.12; s.aniso=0.; s.a=tint>1.5?vec3(1.,.64,.34):tint>.5?vec3(.56,.58,.62):vec3(.94,.95,.96); }
  vec4 I=uI[k]; float type=mod(I.w,8.), ih=floor(I.w/8.), v=uV[k].z;
  if(type==1.){ vec2 q=p-I.xy; float r=length(q), R=I.z;
    if(r<R+7.){ if(r<R){ s.aniso=0.; s.a=vec3(.62,.64,.67); s.rough=.3;
          float knurl=smoothstep(.62,.72,r/R); s.a*=1.+knurl*.55*(step(0.,sin(atan(q.y,q.x)*64.-v*40.))-.5);
          if(r<R*.60){ s.tang=normalize(vec3(-q.y,q.x,0.)+1e-4); s.aniso=1.; s.rough=.28; s.a=vec3(.83,.84,.86)*(.82+.36*nz(vec2(r/340.,.37)).b); }
          float ang=(-225.+270.*v)*.0174533; vec2 dir=vec2(cos(ang),sin(ang)); float along=dot(q,dir), off=abs(dot(q,vec2(-dir.y,dir.x)));
          if(off<2.3&&along>R*.20&&along<R*.56){ s.a=vec3(1.,.36,.04); s.aniso=0.; s.metal=.2; s.rough=.4; } }
        else { s.a*=.45; s.aniso=0.; s.rough=.4; } } }
  if(type==6.){ vec2 a=p-I.xy; float r=length(a), R=I.z; if(r<R+5.){ if(r<R){ s.a=vec3(.90,.91,.93); s.tang=normalize(vec3(-a.y,a.x,0.)+1e-4); s.aniso=.9; s.rough=.24; a.x-=v*0.+uV[k].x*4.;
        float arrow=min(rr(a,vec4(-R*.42,-2.,R*.74,4.),2.), max(abs(abs(a.y)-(R*.40-a.x))-2.6, max(R*.06-a.x, a.x-R*.42))); if(arrow<.5){ s.a=vec3(.05); s.aniso=0.; s.metal=.2; s.rough=.4; } } else { s.a*=.4; s.aniso=0.; } } }
  if(type>1.5&&type<5.5){ float e=rr(p,vec4(I.xy,I.z,ih),type==5.?10.:type==4.?8.:ih*.5);
    if(e<0.){
      if(type==3.){ vec2 c=vec2(I.x+ih*.5+v*(I.z-ih),I.y+ih*.5); float q=length(p-c), R=ih*.5-3.;
        if(q<R){ s.a=vec3(.86,.87,.89); s.tang=normalize(vec3(-(p-c).y,(p-c).x,0.)+1e-4); s.aniso=.9; s.rough=.24; }
        else { s.a=mix(vec3(.10,.105,.12),vec3(1.,.50,.08),smoothstep(.45,.55,v)*step(p.x,c.x)+smoothstep(.85,1.,v)); s.aniso=0.; s.rough=.34; } }
      if(type==2.){ float nn=max(1.,uW[k].w), step_=(I.z-12.)/nn; float j=clamp(floor((p.x-I.x-6.)/step_),0.,nn-1.); vec2 c=vec2(I.x+6.+(j+.5)*step_,I.y+ih*.5); float R=min(step_*.34,ih*.32); float q=length(p-c); float up=clamp(v*nn-j,0.,1.);
        if(q<R){ s.a=mix(vec3(.55,.57,.60),vec3(1.,.55,.10),up); s.aniso=0.; s.rough=.22; s.emit=vec3(1.,.36,.02)*up*.55*smoothstep(R,0.,q); } else { s.a*=.20; s.aniso=0.; } }
      if(type==5.){ s.metal=0.; s.aniso=0.; s.a=vec3(.012,.018,.024); s.rough=.05; }
    } }
  vec4 cut=eng(p); if(cut.r>.04&&d<-6.){ s.aniso=0.; s.rough=.30; s.a=mix(tint>.5&&tint<1.5?vec3(.55):s.a*.45,vec3(1.,.36,.03),cut.g); s.metal=mix(1.,.3,cut.g); }
  return s;
}`,
};
export function mount(element, options = {}) { return createBento(element, material, options); }
