// Checks for the engineer-portfolio site. Run from the repository root:
//   node workshop/review/wave1/site-portfolio/check.mjs
import {createRequire} from 'module';import {execSync} from 'child_process';import fs from 'fs';import path from 'path';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const dir=path.resolve('plugins/valyrian-design/skills/design-templates/assets/sites/engineer-portfolio'),url='file://'+dir+'/index.html';
let failed=0;const ok=(c,m)=>{if(!c){failed++;console.log('FAIL',m)}};
const size=d=>fs.readdirSync(d,{withFileTypes:true}).reduce((n,e)=>n+(e.isDirectory()?size(path.join(d,e.name)):fs.statSync(path.join(d,e.name)).size),0);
ok(size(dir)<1.2e6,'folder over 1.2 MB');console.log('size KB',Math.round(size(dir)/1024));
global.window={};await import('file://'+dir+'/content.js');const data=window.SITE.sorter.samples;
const b=await chromium.launch();
for(const w of [320,390,768,1024,1440]){
  const p=await b.newPage({viewport:{width:w,height:800},reducedMotion:w===768?'reduce':'no-preference'}),errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  p.on('request',r=>/^(file|data):/.test(r.url())||errs.push('network '+r.url()));
  await p.goto(url);await p.waitForTimeout(300);
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),w+' sideways scroll');
  for(let i=1;i<=19;i++){ // every gate position against an independent count
    const t=i/20;await p.$eval('#t',(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},String(t));
    const want={tp:0,fp:0,fn:0,tn:0};for(const [s,y] of data){const f=s>=t-1e-9;want[f?(y?'tp':'fp'):(y?'fn':'tn')]++}
    const got=await p.evaluate(()=>Object.fromEntries(['tp','fp','fn','tn'].map(k=>[k,+document.getElementById(k).textContent])));
    ok(Object.keys(want).every(k=>want[k]===got[k]),`${w} counts at ${t}`);
    ok(await p.$$eval('.ring:not([hidden])',r=>r.length)===want.fp+want.fn,`${w} rings at ${t}`);
  }
  await p.focus('#t');await p.keyboard.press('Home');ok(await p.inputValue('#t')==='0.05',w+' keyboard Home');
  await p.click('#go');ok((await p.textContent('#best')).includes((+await p.inputValue('#t')).toFixed(2)),w+' cheapest gate');
  await p.evaluate(()=>scrollTo(0,0));
  ok((await p.locator('.top').boundingBox()).y+(await p.locator('.top').boundingBox()).height<=(await p.locator('.hero h1').boundingBox()).y,w+' header overlaps headline');
  // contrast of the words on the hero wall: hide them, photograph what is behind, take the darkest 2%
  await p.evaluate(()=>scrollTo(0,0));
  for(const sel of ['.hero h1','.hero .lede']){
    const box=await p.locator(sel).boundingBox();await p.addStyleTag({content:`${sel}{visibility:hidden!important}`});
    const png=(await p.screenshot({clip:box,fullPage:true})).toString('base64');
    const ratio=await p.evaluate(async src=>{const i=new Image();i.src='data:image/png;base64,'+src;await i.decode();
      const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);
      const d=g.getImageData(0,0,c.width,c.height).data,L=[],f=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
      for(let k=0;k<d.length;k+=16)L.push(.2126*f(d[k])+.7152*f(d[k+1])+.0722*f(d[k+2]));
      L.sort((a,b)=>a-b);const ink=.2126*f(38)+.7152*f(16)+.0722*f(28);return (L[Math.floor(L.length*.02)]+.05)/(ink+.05)},png);
    ok(ratio>=4.5,`${w} ${sel} contrast ${ratio.toFixed(2)}`);console.log(w,sel,'contrast',ratio.toFixed(1));
    await p.addStyleTag({content:`${sel}{visibility:visible!important}`});
  }
  ok(!errs.length,w+' '+errs.join(' | '));await p.close();
}
const p=await b.newPage();await p.goto(url);const pdf=await p.pdf({preferCSSPageSize:true});
const pages=(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;ok(pages===2,'CV pages '+pages);
await b.close();console.log(failed?failed+' failed':'all checks passed');process.exit(failed?1:0);
