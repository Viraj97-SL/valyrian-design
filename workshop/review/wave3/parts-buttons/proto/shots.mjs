import {createRequire} from 'module';import {execSync} from 'child_process';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/button-set/index.html`;
const b=await chromium.launch();
for(const [name,f,w,h,full] of [['set-leather-1440','leather',1440,900,1],['set-matt-1440','matt',1440,900,1],['set-frost-1440','frost',1440,900,1],['set-leather-390','leather',390,844,1],['set-wood-390','wood',390,844,1],['still','leather',1200,900,0]]){
  const p=await b.newPage({viewport:{width:w,height:h}});await p.goto(base+'?family='+f);await p.waitForTimeout(1000);await p.screenshot({path:name+'.png',fullPage:!!full});await p.close();}
await b.close();server.close();server.closeAllConnections();
