// Behaviour tests for the strength studio page. Run from the repository root:
//   node workshop/review/wave3/site-strength/test.mjs
import {createRequire} from 'module';import {execSync} from 'child_process';import http from 'http';import fs from 'fs';import path from 'path';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const root=path.resolve('plugins/valyrian-design/skills/design-templates/assets/sites/strength-studio');
const T={'.html':'text/html; charset=utf-8','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer((q,a)=>{let p=q.url.split('?')[0];if(p==='/')p='/index.html';const f=path.join(root,path.normalize(p));if(!f.startsWith(root)||!fs.existsSync(f)){a.writeHead(404);return a.end()}a.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});fs.createReadStream(f).pipe(a)}).listen(0,'127.0.0.1');
await new Promise(k=>server.on('listening',k));
const URL_=`http://127.0.0.1:${server.address().port}/`, browser=await chromium.launch();
let failed=0,passed=0;const check=(ok,name)=>{ok?passed++:failed++;if(!ok)console.log('FAIL',name)};

async function open({w=1440,h=900,at,rewrite,reduced}={}){
  const ctx=await browser.newContext({viewport:{width:w,height:h},reducedMotion:reduced?'reduce':'no-preference'});
  const page=await ctx.newPage();page.errors=[];page.outside=[];
  page.on('pageerror',e=>page.errors.push(e.message));page.on('console',m=>m.type()==='error'&&page.errors.push(m.text()));
  page.on('request',r=>{if(!r.url().startsWith(URL_))page.outside.push(r.url())});
  if(at)await page.clock.setFixedTime(new Date(at));
  if(rewrite)await page.route(URL_,async r=>{const res=await r.fetch();let body=await res.text();const before=body;body=rewrite(body);if(body===before)throw new Error('rewrite did not apply');await r.fulfill({response:res,body})});
  await page.goto(URL_);await page.evaluate(()=>document.fonts.ready);
  page.done=async name=>{check(!page.errors.length,`${name}: no errors ${page.errors}`);check(!page.outside.length,`${name}: no outside requests`);await ctx.close()};
  return page;
}
const TAKEN=/const taken=seed[^\n]*;/;
const cta=p=>p.locator('.cta').innerText();

// dates
for(const [name,at] of [['Sunday night','2026-07-12T23:30'],['Monday early','2026-07-13T05:00'],['holiday week','2026-12-23T12:00'],['New Year','2026-12-31T22:00'],['clock change','2026-03-28T12:00']]){
  for(const w of [1440,390]){
    const p=await open({at,w});
    const r=await p.evaluate(()=>({tabs:document.querySelectorAll('#days button').length,open:document.querySelectorAll('#matrix .slot:not(:disabled)').length,sel:document.querySelector('#days [aria-selected=true]').textContent,shut:[...document.querySelectorAll('#matrix td.shut')].map(t=>t.textContent),over:document.documentElement.scrollWidth-innerWidth}));
    check(r.tabs===7&&r.open>10&&r.over===0,`${name} ${w}: week builds (${JSON.stringify(r)})`);
    check(/Book it|Join list|View/.test(await cta(p)),`${name} ${w}: call to action names a class`);
    if(name==='Sunday night')check(r.sel.startsWith('Mon'),`${name}: opens on Monday, got ${r.sel}`);
    if(name==='holiday week')check(r.shut.join()==='Closed for Christmas Day,Closed for Boxing Day'||w<1100,`${name}: shut days shown, ${r.shut}`);
    if(name==='New Year'&&w===390)check(r.sel.includes('closed')===false,`${name}: opens on an open day, got ${r.sel}`);
    await p.done(name);
  }
}
// a full day, then every class full
{
  const p=await open({at:'2026-07-13T05:00',rewrite:b=>b.replace(TAKEN,m=>`const taken=i===0?c.cap:${m.slice('const taken='.length)}`)});
  check(await p.locator('#matrix td[data-i="0"] .slot.full').count()===await p.locator('#matrix td[data-i="0"] .slot').count(),'full day: every class today says full');
  check(!/today/i.test(await cta(p))&&/Book it/.test(await cta(p)),'full day: call to action moves to the next day');
  await p.done('full day');
}
for(const w of [1440,320]){
  const p=await open({w,h:700,at:'2026-07-13T05:00',rewrite:b=>b.replace(TAKEN,'const taken=c.cap;')});
  check(/full/i.test(await cta(p))&&/Join list/.test(await cta(p)),`all full ${w}: offers the waiting list`);
  await p.click('#ctabtn');check((await p.innerText('#dmain'))==='Join the waiting list',`all full ${w}: dialog`);
  await p.click('#dmain');await p.waitForTimeout(2100);check((await p.innerText('#dmain'))==='Leave the list',`all full ${w}: on the list`);
  await p.click('#dclose');await p.done('all full');
}
// book, done, reload, clash, cancel
{
  const p=await open({at:'2026-07-13T05:00'});
  const first=await cta(p);await p.click('#ctabtn');
  await p.click('#dmain');check(await p.getAttribute('#dmain','aria-busy')==='true','busy state');
  await p.waitForTimeout(750);check((await p.innerText('#dmain')).startsWith('Booked')&&await p.isDisabled('#dmain'),'done state');
  await p.waitForTimeout(1500);check((await p.innerText('#dmain'))==='Cancel my place','then offers cancel');
  await p.click('#dclose');check(await cta(p)!==first,'call to action moves on after booking');
  await p.reload();check(await p.locator('#matrix .slot.booked').count()===1,'booking survives a reload');
  await p.locator('#matrix .slot.booked').click();await p.click('#dmain');await p.waitForTimeout(800);
  check((await p.innerText('#dstate')).startsWith('Cancelled'),'cancel');await p.click('#dclose');
  check(await p.locator('#matrix .slot.booked').count()===0&&await cta(p)===first,'back to the start after cancel');
  await p.done('booking');
}
{ // two classes at one time cannot both be held, so the clash is made by adding one to the sample week
  const p=await open({at:'2026-07-13T05:00',rewrite:b=>b.replace("const classes=[];","const classes=[];").replace("classes.push({id:iso,","if(i===0&&h==='12')classes.push({id:iso+'x',i,h,key:'open',c:C.open,at,taken:1,wait:0});\n  classes.push({id:iso,")});
  const id=await p.evaluate(()=>[...document.querySelectorAll('#matrix .slot')].find(b=>b.dataset.id.endsWith('12x')).dataset.id);
  await p.evaluate(id=>localStorage.setItem('plumb-iron',JSON.stringify({[id]:'in'})),id);await p.reload();
  const other=p.locator(`.slot.clash`).first();check(await other.count()===1,'clash shown');
  await other.dispatchEvent('click');check((await p.innerText('#dmain')).startsWith('Swap'),'clash offers a swap');
  await p.click('#dmain');await p.waitForTimeout(800);
  check(await p.evaluate(id=>!(id in JSON.parse(localStorage.getItem('plumb-iron'))),id),'swap drops the old booking');
  await p.done('clash');
}
// keyboard
{
  const p=await open({at:'2026-07-13T05:00'});
  await p.focus('#matrix .slot[tabindex="0"]');
  const id=()=>p.evaluate(()=>document.activeElement.dataset.id);
  const a=await id();await p.keyboard.press('ArrowRight');const b=await id();await p.keyboard.press('ArrowDown');const c=await id();await p.keyboard.press('End');const d=await id();
  check(a!==b&&b!==c&&d,'arrows and End move between classes');
  await p.keyboard.press('Enter');check(await p.evaluate(()=>document.querySelector('#dlg').open),'Enter opens');
  await p.keyboard.press('Escape');check(await id()===d,'Escape returns focus to the class');
  check(await p.locator('#matrix .slot[tabindex="0"]').count()===1,'one tab stop in the grid');
  await p.done('keyboard grid');
  const m=await open({w:390,h:844,at:'2026-07-13T05:00'});await m.focus('#tab0');await m.keyboard.press('ArrowRight');
  check(await m.evaluate(()=>document.activeElement.id==='tab1'&&document.activeElement.getAttribute('aria-selected')==='true'),'day tabs by arrow');await m.done('keyboard tabs');
}
// every filter combination
{
  const p=await open({at:'2026-07-13T05:00'});
  const bad=await p.evaluate(()=>{
    const q=s=>[...document.querySelectorAll(s)],press=(g,i)=>q(`#filters [data-g=${g}]`)[i].click(),toggle=t=>q('#filters button').find(b=>b.textContent===t).click();
    const h=()=>document.querySelector('#matrix').offsetHeight,h0=h(),all=q('#matrix .slot').length,bad=[];let on={s:false,m:false};
    for(let t=0;t<5;t++)for(let m=0;m<4;m++)for(const s of [false,true])for(const mine of [false,true]){
      press('type',t);press('time',m);if(on.s!==s){toggle('Places left');on.s=s}if(on.m!==mine){toggle('Mine');on.m=mine}
      if(q('#matrix .slot').length!==all)bad.push('slots lost');if(Math.abs(h()-h0)>2)bad.push(`height ${h()} ${h0} at ${t}${m}${s}${mine}`);
      if(mine&&q('#matrix .slot:not(.off)').length)bad.push('mine shows unbooked');
    }
    return bad.slice(0,5)});
  check(!bad.length,`80 filter combinations keep their boxes ${bad}`);await p.done('filters');
}
// calculator, loader and plan: every value
{
  const p=await open();
  const prices=await p.evaluate(()=>{const out=[];for(let v=1;v<=6;v++){const i=document.querySelector('#visits');i.value=v;i.dispatchEvent(new Event('input'));
    out.push({v,shown:[...document.querySelectorAll('.plans .cost')].map(e=>+e.textContent.match(/\d+/)[0]),best:[...document.querySelectorAll('.plans li')].findIndex(l=>l.className==='best')})}return out});
  for(const {v,shown,best} of prices){const m=v*52/12,want=[m*14,Math.max(m*11.5,115/3),64+Math.max(0,v-2)*52/12*10,96];
    check(shown.join()===want.map(Math.round).join()&&best===want.indexOf(Math.min(...want)),`price at ${v} a week: ${shown}`)}
  await p.locator('#lift').scrollIntoViewIfNeeded();await p.waitForTimeout(500);
  const bad=[];
  for(let total=20;total<=180;total+=2.5){
    const r=await p.evaluate(async t=>{const i=document.querySelector('#load');i.value=t;i.dispatchEvent(new Event('input'));await new Promise(k=>setTimeout(k,320));
      return{per:document.querySelector('#per').textContent,imgs:[...document.querySelectorAll('#lift img')].map(e=>e.getAttribute('src').match(/spr-([\w]+)/)[1]),broken:[...document.querySelectorAll('#lift img')].some(e=>e.complete&&!e.naturalWidth)}},total);
    const plates=r.per==='Just the bar.'?[]:r.per.replace('Each side: ','').replace(' kg.','').split(' + ').map(Number);
    const drawn=r.imgs.filter(n=>n!=='bar'&&n!=='clamp').map(n=>+n.replace('_','.'));
    if(plates.reduce((a,b)=>a+b,0)*2+20!==total||plates.some(x=>![25,20,15,10,5,2.5,1.25].includes(x))||drawn.join()!==plates.join()||r.broken)bad.push(`${total}: ${r.per} / ${drawn}`);
  }
  check(!bad.length,`all 65 totals load with the listed plates ${bad.slice(0,4)}`);
  const plans=await p.evaluate(()=>{const $=s=>document.querySelector(s),set=(id,v)=>{$('#'+id).value=v};let n=0;const bad=[];
    for(let start=20;start<=100;start+=2.5)for(const step of [0,2.5,5])for(let sets=6;sets<=20;sets++)for(let rest=3;rest<=6;rest++){
      set('start',start);set('step',step);set('sets',sets);set('rest',rest);$('#planform').dispatchEvent(new Event('input'));n++;
      const loads=[...document.querySelectorAll('#table tbody tr')].map(r=>parseFloat(r.cells[2].textContent));
      if(loads.length!==12||loads.some(l=>!(l>=20&&l<=155&&l%2.5===0))||/NaN|undefined/.test($('#chart').innerHTML+$('#finding').textContent))bad.push([start,step,sets,rest].join())}
    return{n,bad:bad.slice(0,4)}});
  check(plans.n===5940&&!plans.bad.length,`all ${plans.n} plans are consistent ${plans.bad}`);
  await p.done('numbers');
}
// marquee
{
  const p=await open();await p.locator('#belt').scrollIntoViewIfNeeded();await p.waitForTimeout(600);
  const read=()=>p.evaluate(()=>{const t=document.querySelector('#track'),s=t.querySelector('svg');return{x:new DOMMatrix(t.style.transform).m41,a:s.style.transform,d:t.querySelector('.disc').offsetWidth,rows:new Set([...t.children].map(c=>c.offsetTop)).size}});
  const a=await read();await p.waitForTimeout(1500);const b=await read();
  check(a.x!==b.x&&b.rows===1,'plates roll in one row');
  const turned=-parseFloat(b.a.slice(7)),travelled=-b.x/(Math.PI*b.d)*360;check(Math.abs(turned-travelled)<2,`turn matches travel ${turned} ${travelled}`);
  await p.click('#pause');await p.waitForTimeout(1200);const c=await read();await p.waitForTimeout(500);const d=await read();
  check(c.x===d.x&&/rotate\(-?0deg\)/.test(c.a),`paused plates rest upright ${c.a}`);
  check((await p.innerText('#pause'))==='Roll the plates','button says roll');await p.done('marquee');
  const r=await open({reduced:true});await r.locator('#belt').scrollIntoViewIfNeeded();await r.waitForTimeout(400);
  check(await r.evaluate(()=>!document.querySelector('#track').style.transform&&document.querySelector('#track').children.length===6&&getComputedStyle(document.querySelector('#pause').parentElement).display==='none'),'still with reduced motion');await r.done('reduced');
}
// widths: no sideways scroll, no small text, the bar in the first phone view
for(const [w,h] of [[320,568],[375,667],[390,844],[430,932],[768,1024],[1024,768],[1440,900],[1920,1080]]){
  const p=await open({w,h,at:'2026-07-13T05:00'});
  const r=await p.evaluate(()=>({over:document.documentElement.scrollWidth-innerWidth,
    small:[...document.querySelectorAll('body *')].filter(e=>!e.closest('svg,.sr,noscript')&&e.getClientRects().length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&parseFloat(getComputedStyle(e).fontSize)<13).map(e=>e.tagName+' '+e.textContent.slice(0,20)).slice(0,4),
    img:document.querySelector('.hero img').getBoundingClientRect(),cta:document.querySelector('.cta').getBoundingClientRect().top,head:document.querySelector('header nav').getBoundingClientRect().right,
    clip:[...document.querySelectorAll('.cta p, .slot, .filters button')].filter(e=>e.getClientRects().length&&(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)).map(e=>e.textContent.slice(0,30)).slice(0,3)}));
  check(r.over===0&&r.head<=w,`${w}: no sideways scroll, header fits (${r.over}, ${r.head})`);
  check(!r.small.length,`${w}: text 13px or more ${r.small}`);check(!r.clip.length,`${w}: nothing clipped ${r.clip}`);
  if(w<701||(w<901&&h>w))check(r.cta-r.img.top>h*.33,`${w}x${h}: picture has room in the first view (${Math.round(r.cta-r.img.top)}px)`);
  await p.done('width '+w);
}
console.log(`${passed} passed, ${failed} failed`);await browser.close();server.close();process.exitCode=failed?1:0;
