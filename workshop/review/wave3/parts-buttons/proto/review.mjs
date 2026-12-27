import {createRequire} from 'module';import {execSync} from 'child_process';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/`;
const b=await chromium.launch(),wait=ms=>new Promise(r=>setTimeout(r,ms));
for(const id of ['rope-clasp','carabiner','dough-button','carbon-copy']){
  for(const [w,h] of [[1440,900],[390,600],[1200,900]]){
    const p=await (await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,permissions:['clipboard-read','clipboard-write']})).newPage();
    await p.goto(base+id+'/index.html?test');await p.waitForFunction(()=>window.__piece);await p.evaluate(()=>__piece.ready);await wait(500);
    const shot=n=>p.screenshot({path:`${id}-${w}-${n}.png`});
    await shot('rest');
    if(w!==390){
      if(id==='dough-button'){const bb=await p.getByRole('button').boundingBox();await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await p.mouse.down();await wait(350);await shot('mid');await p.mouse.up();}
      else {await p.getByRole('button').click();await wait(id==='rope-clasp'?170:id==='carabiner'?330:250);await shot('mid');}
      await wait(2000);await shot('end');
    }
    await p.context().close();
  }
  const p=await (await b.newContext({viewport:{width:600,height:450}})).newPage();
  await p.goto(base+id+'/index.html?test');await p.waitForFunction(()=>window.__piece);await p.evaluate(()=>__piece.ready);await wait(400);
  await p.getByRole('button').focus();await p.keyboard.press('Shift');await p.screenshot({path:`${id}-s-focus.png`});
  if(id!=='carbon-copy'){await p.evaluate(async(id)=>{const m=await import(`./${id}.js`);__piece.destroy();const n=m.mount(document.getElementById('stage'),{action:()=>Promise.reject(new Error('sample'))});await n.ready;n.button.click()},id);await wait(1600);}
  else{await p.evaluate(()=>{navigator.clipboard.writeText=()=>Promise.reject(new Error('no'));document.execCommand=()=>false});await p.getByRole('button').click();await wait(500);}
  await p.screenshot({path:`${id}-s-failed.png`});await p.context().close();
}
await b.close();server.close();server.closeAllConnections();
