import {createRequire} from 'module';import {execSync} from 'child_process';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/`;
const b=await chromium.launch(),wait=ms=>new Promise(r=>setTimeout(r,ms));
for(const id of ['rope-clasp','carabiner','dough-button','carbon-copy'])for(const [w,h] of [[1440,900],[1920,1080],[390,844],[390,600],[1200,900]]){
  const c=await b.newContext({viewport:{width:w,height:h},permissions:['clipboard-read','clipboard-write']}),p=await c.newPage();
  p.on('pageerror',e=>console.log(id,'ERR',e.message));p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url()));
  await p.goto(base+id+'/index.html?test');await p.waitForFunction(()=>window.__piece);await p.evaluate(()=>__piece.ready);await wait(500);
  await p.screenshot({path:`f-${id}-${w}x${h}-rest.png`});
  if(w===1200){
    const times={'carabiner':[180,200,200,900],'rope-clasp':[180,2200],'dough-button':[300,2200],'carbon-copy':[260,1800]}[id];
    if(id==='dough-button'){const bb=await p.getByRole('button').boundingBox();await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await p.mouse.down();await wait(350);await p.screenshot({path:`f-${id}-m0.png`});await p.mouse.up();await wait(2200);await p.screenshot({path:`f-${id}-m1.png`})}
    else{await p.getByRole('button').click();let i=0;for(const t of times){await wait(t);await p.screenshot({path:`f-${id}-m${i++}.png`})}}
  }
  await c.close();
}
await b.close();server.close();server.closeAllConnections();
