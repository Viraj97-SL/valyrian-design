import {createRequire} from 'module';import {execSync} from 'child_process';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/button-set/index.html`;
const [list,w='1440',h='900',full='1',dpr='1']=process.argv.slice(2);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:+dpr});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url()));
for(const f of list.split(',')){await p.goto(base+'?family='+f);await p.waitForTimeout(900);await p.screenshot({path:`w-${f}-${w}.png`,fullPage:full==='1'});
const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o)console.log(f,'overflow',o)}
await b.close();server.close();server.closeAllConnections();
