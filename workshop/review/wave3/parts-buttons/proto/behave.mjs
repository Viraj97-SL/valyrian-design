import {createRequire} from 'module';import {execSync} from 'child_process';import assert from 'assert/strict';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/button-set/index.html`;
const b=await chromium.launch();
const open=async(o={})=>{const c=await b.newContext({viewport:{width:1000,height:800},...o});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));await p.goto(url);await p.waitForTimeout(500);return {p,errs,c}};
let {p,errs,c}=await open();
const widths=()=>p.evaluate(()=>[...document.querySelectorAll('.vb')].map(n=>Math.round(n.offsetWidth)).join());
// form: invalid does nothing, valid runs busy then done, width steady
const create=p.getByRole('button',{name:'Create account'});
await create.click();assert.equal(await create.getAttribute('data-state'),'rest');
await p.getByRole('textbox',{name:'Name'}).fill('Sample');await p.getByRole('textbox',{name:'Email'}).fill('a@example.com');
const before=await widths();await create.focus();await p.keyboard.press('Enter');
await p.waitForTimeout(200);assert.equal(await create.getAttribute('data-state'),'busy');assert.equal(await create.getAttribute('aria-busy'),'');assert.equal(await widths(),before);
await create.click({force:true});await p.waitForTimeout(1400);assert.equal(await create.getAttribute('data-state'),'done');assert.equal(await widths(),before);
await p.waitForTimeout(1800);assert.equal(await create.getAttribute('data-state'),'rest');
// failure path with its own words
const pub=p.locator('[data-slot=save] button').first();await pub.click();await p.waitForTimeout(1700);
assert.equal(await pub.getAttribute('data-state'),'failed');assert.equal(await widths(),before);assert.match(await pub.innerText(),/Try again/);
assert.equal(await p.locator('[data-vb-live]').textContent(),'Try again');
// toggles
await p.getByRole('button',{name:'Week'}).press('Space');
assert.equal(await p.getByRole('button',{name:'Week'}).getAttribute('aria-pressed'),'true');assert.equal(await p.getByRole('button',{name:'Day'}).getAttribute('aria-pressed'),'false');
assert.ok(await p.getByRole('button',{name:'Archive'}).isDisabled());
assert.equal(await p.getByRole('link',{name:'Sign in'}).getAttribute('href'),'#f');
// a failure: Escape brings it back
await pub.click();await p.waitForTimeout(1700);await pub.focus();await p.keyboard.press('Escape');assert.equal(await pub.getAttribute('data-state'),'rest');
// web component, long words, twelve items, destroy
const r=await p.evaluate(async()=>{const m=await import('./button-set.js');m.define();
  const box=document.createElement('div');box.style.width='280px';document.body.append(box);
  const wc=document.createElement('valyrian-button');wc.setAttribute('family','tin');wc.textContent='Add';box.append(wc);await wc.ready;
  let hit=0;wc.api.node.addEventListener('click',()=>hit++);wc.api.node.click();
  wc.setAttribute('state','busy');const st=wc.api.node.dataset.state;wc.setAttribute('label','Datenschutzeinstellungen speichern und Benachrichtigungen verwalten');wc.removeAttribute('state');
  const long=wc.api.node.getBoundingClientRect().width;
  const g=m.mount(box,{family:'news',items:Array.from({length:12},(_,i)=>({label:'Item '+(i+1)}))});await g.ready;
  const over=[...box.querySelectorAll('.vb')].filter(n=>n.getBoundingClientRect().right>box.getBoundingClientRect().right+1).length;
  wc.remove();const gone=!box.querySelector('valyrian-button');g.destroy();return {hit,st,long,over,gone,left:box.querySelectorAll('.vb').length}});
assert.deepEqual({...r,long:r.long<=281},{hit:1,st:'busy',long:true,over:0,gone:true,left:0});
assert.deepEqual(errs,[]);await c.close();
// 320 wide, every family
({p,errs,c}=await open({viewport:{width:320,height:700}}));
for(const f of await p.evaluate(()=>[...document.querySelectorAll('#family option')].map(o=>o.value))){
  await p.selectOption('#family',f);await p.waitForTimeout(250);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,'sideways '+f)}
assert.deepEqual(errs,[]);await c.close();
// reduced motion
({p,errs,c}=await open({reducedMotion:'reduce'}));
assert.equal(await p.evaluate(()=>{const n=document.querySelector('[data-slot=buy] .vb');n.dataset.press='';return getComputedStyle(n).transform}),'none');await c.close();
console.log('all behaviour checks passed');await b.close();server.close();server.closeAllConnections();
