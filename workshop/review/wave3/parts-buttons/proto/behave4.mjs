import {createRequire} from 'module';import {execSync} from 'child_process';import assert from 'assert/strict';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/`;
const b=await chromium.launch(),wait=ms=>new Promise(r=>setTimeout(r,ms));
async function open(id,opt={}){
  const c=await b.newContext({viewport:{width:900,height:700},...opt});const p=await c.newPage();const errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  await p.addInitScript(()=>{const q=new Set(),real=requestAnimationFrame.bind(window),stop=cancelAnimationFrame.bind(window);window.__loops=()=>q.size;
    window.requestAnimationFrame=f=>{const n=real(t=>{q.delete(n);f(t)});q.add(n);return n};window.cancelAnimationFrame=n=>{q.delete(n);stop(n)}});
  await p.goto(base+id+'/index.html?test');await p.waitForFunction(()=>window.__piece);await p.evaluate(()=>__piece.ready);
  return {p,c,errs};
}
for(const id of ['rope-clasp','carabiner','dough-button','carbon-copy']){
  const {p,c,errs}=await open(id,{permissions:['clipboard-read','clipboard-write']});
  assert.equal(await p.evaluate(()=>__loops()),0,id+' idles');
  const btn=p.getByRole('button');assert.equal(await btn.count(),1,id+' one button');
  await btn.focus();assert.notEqual(await btn.evaluate(n=>getComputedStyle(n).outlineStyle),'none',id+' focus ring');
  await p.keyboard.press('Enter');await wait(60);assert.ok(await p.evaluate(()=>__loops())<=1,id+' one loop');
  await wait(3500);
  const got=await p.evaluate(()=>({s:__piece.state,t:document.querySelector('button').textContent,open:__piece.open,inside:__piece.inside,loops:__loops()}));
  if(id==='rope-clasp')assert.deepEqual(got,{s:'done',t:'Invitation asked for',open:true,inside:undefined,loops:0});
  if(id==='carabiner'){assert.equal(got.t,'In your pack');assert.equal(got.loops,0);await btn.press('Space');await wait(2600);assert.equal(await p.evaluate(()=>__piece.inside),false)}
  if(id==='dough-button'){assert.equal(got.s,'done');await wait(1500);assert.equal(await p.evaluate(()=>__loops()),0);assert.equal(await p.evaluate(()=>__piece.depth),0)}
  if(id==='carbon-copy'){assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'SAMPLE-20');assert.equal(got.loops,0)}
  // long and German words stay inside their boxes
  const fits=await p.evaluate(async(id)=>{const long='Benachrichtigungseinstellungen unverbindlich anfordern';
    __piece.reset?.();__piece.update(id==='carbon-copy'?{label:long,code:'SOMMERSCHLUSSVERKAUF-2027'}:{label:long,doneLabel:long});await new Promise(r=>setTimeout(r,100));
    return [...document.querySelectorAll('#stage button span, #stage span[style*="user-select"]')].map(s=>s.scrollWidth<=s.parentElement.clientWidth+1&&s.scrollHeight<=s.parentElement.clientHeight+2)},id);
  assert.ok(fits.every(Boolean),id+' long words '+fits);
  await p.evaluate(()=>{__piece.destroy()});await wait(100);
  assert.deepEqual(await p.evaluate(()=>({kids:document.getElementById('stage').children.length,loops:__loops()})),{kids:0,loops:0},id+' destroy');
  assert.deepEqual(errs,[],id);await c.close();
  // a failing callback, and the phone sizes
  for(const w of [320,390,768]){const o=await open(id,{viewport:{width:w,height:700}});assert.equal(await o.p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,id+' '+w);assert.deepEqual(o.errs,[]);await o.c.close()}
  const r=await open(id,{reducedMotion:'reduce'});await r.p.getByRole('button').press('Enter');assert.equal(await r.p.evaluate(()=>__loops()),0,id+' reduced motion');await r.c.close();
  console.log(id,'ok');
}
// failures are reported, never shown as success
for(const [id,word] of [['rope-clasp','Not sent. Try again'],['carabiner','Not added. Try again'],['dough-button','Not ordered. Try again']]){
  const {p,c}=await open(id);const text=await p.evaluate(async(id)=>{const m=await import(`./${id}.js`);__piece.destroy();const n=m.mount(document.getElementById('stage'),{action:()=>Promise.reject(new Error('sample'))});await n.ready;n.button.click();await new Promise(r=>setTimeout(r,1500));return [n.state,n.button.textContent]},id);
  assert.deepEqual(text,['failed',word],id);await c.close();
}
{const {p,c}=await open('carbon-copy');await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('no'))}});document.execCommand=()=>false});
 await p.getByRole('button').click();await wait(200);assert.deepEqual(await p.evaluate(()=>[__piece.state,document.querySelector('button').textContent,String(getSelection()),__piece.out]),['failed','Copy it by hand','SAMPLE-20',0]);await c.close();}
console.log('failure paths ok');await b.close();server.close();server.closeAllConnections();
