import {createRequire} from 'module';import {execSync} from 'child_process';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/button-set/index.html`;
const out=process.argv[2], list=process.argv[3].split(','), w=+process.argv[4]||1440;
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:w,height:900}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>['error','warning'].includes(m.type())&&console.log('CON',m.text()));
p.on('requestfailed',r=>console.log('FAIL',r.url()));p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url()));
for(const f of list){await p.goto(base+'?family='+f);await p.waitForTimeout(900);await p.screenshot({path:`${out}/${f}-${w}.png`,fullPage:true});
console.log(f,w,'overflow',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));}
await b.close();server.close();server.closeAllConnections();
