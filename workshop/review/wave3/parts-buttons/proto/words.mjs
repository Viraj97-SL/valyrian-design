// the words on the four story buttons against the worst pixel behind them
import {createRequire} from 'module';import {execSync} from 'child_process';import fs from 'fs';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/`;
const b=await chromium.launch(),wait=ms=>new Promise(r=>setTimeout(r,ms)),out=[];
for(const id of ['rope-clasp','carabiner','dough-button','carbon-copy'])for(const [w,h] of [[1440,900],[390,844]])for(const state of ['rest','done','failed']){
  const c=await b.newContext({viewport:{width:w,height:h},permissions:['clipboard-read','clipboard-write']}),p=await c.newPage();
  await p.goto(base+id+'/index.html?test');await p.waitForFunction(()=>window.__piece);await p.evaluate(()=>__piece.ready);await wait(300);
  if(state==='done'){await p.getByRole('button').click();await wait(3200)}
  if(state==='failed'){
    if(id==='carbon-copy'){await p.evaluate(()=>{navigator.clipboard.writeText=()=>Promise.reject(new Error('no'));document.execCommand=()=>false});await p.getByRole('button').click();await wait(400);await p.evaluate(()=>getSelection().removeAllRanges())}
    else{await p.evaluate(async(id)=>{const m=await import(`./${id}.js`);__piece.destroy();const n=m.mount(document.getElementById('stage'),{action:()=>Promise.reject(new Error('x'))});await n.ready;n.button.click()},id);await wait(2500)}
  }
  await p.mouse.move(0,0);await p.evaluate(()=>document.activeElement?.blur());
  const rects=await p.evaluate(()=>{const walk=document.createTreeWalker(document.getElementById('stage'),NodeFilter.SHOW_TEXT),o=[];let n;while((n=walk.nextNode())){const el=n.parentElement;if(el.closest('style,[role=status]')||!n.textContent.trim())continue;let a=1;for(let e=el;e;e=e.parentElement)a*=+getComputedStyle(e).opacity;if(a<.05)continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())o.push({t:n.textContent.trim(),x:q.x,y:q.y,w:q.width,h:q.height,c:getComputedStyle(el).color,a})}return o});
  await p.addStyleTag({content:'#stage *{color:transparent!important;text-shadow:none!important}'});await wait(80);
  const f=`bgw-${id}-${w}-${state}.png`;await p.screenshot({path:f});out.push({id,w,state,f,rects});await c.close();
}
fs.writeFileSync('words.json',JSON.stringify(out));await b.close();server.close();server.closeAllConnections();
