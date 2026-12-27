// states strips and a text contrast measure, using the real modules
import {createRequire} from 'module';import {execSync} from 'child_process';import fs from 'fs';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/button-set/`;
const out=process.argv[2];
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1320,height:300}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(base+'index.html');
const fams=await p.evaluate(async()=>(await import('./button-set.js')).families);
const data={};
for(const f of fams){
  await p.goto(base+'index.html');
  await p.evaluate(async(f)=>{
    const {button}=await import('./button-set.js');
    document.body.innerHTML='';document.body.style.cssText='padding:14px 16px;min-height:0;font-family:Figtree';
    const st=document.createElement('style');st.textContent=`.g{display:grid;grid-template-columns:80px repeat(8,minmax(120px,max-content));gap:14px 10px;align-items:center;justify-items:center;font-size:12px}
    .g .vb{min-width:112px}.vb[data-force=hover]{filter:brightness(1.05) saturate(1.04)}.vb[data-force=focus]{outline:2.5px solid #1c5bd9;outline-offset:3px}
    .g.photo{background:url(../perfume-bottle/still.webp) center/cover;padding:10px}`;document.head.append(st);
    const g=document.createElement('div');g.className='g'+(f==='frost'?' photo':'');if(f==='frost')g.dataset.vbPhoto='';document.body.append(g);
    const states=['rest','hover','press','focus','busy','done','failed','disabled'];
    const cap=t=>{const s=document.createElement('span');s.textContent=t;g.append(s)};
    cap(f);states.forEach(cap);
    const all=[];
    for(const kind of ['primary','secondary','quiet']){cap(kind);for(const s of states){
      const api=button(g,{family:f,kind,label:'Continue',hold:0,disabled:s==='disabled'});all.push(api.ready);
      if(s==='press')api.node.dataset.press='';if(s==='hover'||s==='focus')api.node.dataset.force=s;
      if(['busy','done','failed'].includes(s))api.set(s);}}
    await Promise.all(all);
  },f);
  await p.waitForTimeout(900);
  await p.screenshot({path:`${out}/states-${f}.png`,fullPage:true});
  // contrast: the pictures behind each label, with the label taken away
  const rects=await p.evaluate(()=>[...document.querySelectorAll('.vb:not([data-kind=quiet])[data-state=rest]:not([disabled])')].map(n=>{const s=n.querySelector('.vb-label>.on');const r=document.createRange();r.selectNodeContents(s);const q=r.getBoundingClientRect();return{kind:n.dataset.kind,x:q.x,y:q.y+scrollY,w:q.width,h:q.height,c:getComputedStyle(n).color}}));
  await p.addStyleTag({content:'.vb-in{opacity:0!important;transition:none!important}'});
  await p.screenshot({path:`${out}/bg-${f}.png`,fullPage:true});
  data[f]=rects;
}
fs.writeFileSync(`${out}/rects.json`,JSON.stringify(data));await b.close();server.close();server.closeAllConnections();
