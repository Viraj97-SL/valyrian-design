import {createRequire} from 'module';import {execSync} from 'child_process';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const {server}=await import('/home/user/valyrian-design/scripts/serve.mjs');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/button-set/index.html`;
const b=await chromium.launch();const fams='leather matt tin news glaze anod paper enamel rubber felt wood frost resin ground plain'.split(' ');
for(const [w,h] of [[1440,900],[390,844],[1200,900]]){
  const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>console.log('ERR',e.message));
  for(const f of w===1200?['leather']:fams){await p.goto(base+'?family='+f);await p.waitForTimeout(800);await p.screenshot({path:`w-${f}-${w}.png`,fullPage:w!==1200})}
  await p.close();
}
await b.close();server.close();server.closeAllConnections();
