// The site with someone else's content: long name, long titles, other data. Run from the repository root.
//   node workshop/review/wave1/site-portfolio/stress.mjs [folder for screenshots]
import {createRequire} from 'module';import {execSync} from 'child_process';import fs from 'fs';import os from 'os';import path from 'path';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const site=path.resolve('plugins/valyrian-design/skills/design-templates/assets/sites/engineer-portfolio');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'stress-')),shots=process.argv[2]||tmp;fs.cpSync(site,tmp,{recursive:true});
fs.appendFileSync(path.join(tmp,'content.js'),`
;(()=>{const S=window.SITE,long=" across every regional warehouse without waking anyone at night";
S.person.name="Alexandrina-Theodora Wolfeschlegelsteinhausen Vaidyanathan";
S.person.role="Principal machine learning and data platform engineer";
S.person.line+=" I also write down what they cost and who should be told.";
S.person.email="alexandrina.wolfeschlegelsteinhausen@example.com";
S.projects.forEach(p=>{p.title+=long;p.instrument+=" and its companion";p.flow.forEach(f=>f[0]+=" and verification")});
S.experience.forEach(j=>j.role+=" and interim technical lead");
S.writing.forEach(w=>w.title+=long);
Object.assign(S.sorter,{item:"invoice",items:"invoices",positive:"fraudulent",negative:"genuine",
 samples:Array.from({length:400},(_,i)=>[(i%97)/100,i%5===0?1:0]).concat([[1.4,1],[-1,0],[.5,2]])});})();`);
let failed=0;const ok=(c,m)=>{if(!c){failed++;console.log('FAIL',m)}};
const b=await chromium.launch();
for(const w of [320,390,768,1024,1440]){
  const p=await b.newPage({viewport:{width:w,height:800}}),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+tmp+'/index.html');await p.waitForTimeout(600);
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),w+' sideways scroll');
  const at=s=>p.locator(s).boundingBox();
  const top=await at('.top'),h1=await at('.hero h1'),words=await at('.hero .words > div'),img=await at('#hero-img');
  ok(top.y+top.height<=h1.y+1,w+' header overlaps headline');
  ok(words.y+words.height<=img.y+img.height*.44||words.y+words.height<=img.y+2,w+' words run over the instruments');
  const counted=await p.evaluate(()=>['tp','fp','fn','tn'].reduce((n,k)=>n+ +document.getElementById(k).textContent,0));
  ok(counted===400,w+' counted '+counted+' of 400 good rows');
  ok((await p.textContent('#recall-s')).includes('fraudulent invoices'),w+' own words used');
  ok(!errs.length,w+' '+errs.join(' | '));
  await p.screenshot({path:`${shots}/long-${w}.png`,fullPage:true});await p.close();
}
const p=await b.newPage();await p.goto('file://'+tmp+'/index.html');await p.waitForTimeout(400);
const pdf=await p.pdf({preferCSSPageSize:true,path:shots+'/long-cv.pdf'});
const pages=(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;ok(pages===2,'long CV pages '+pages);
await b.close();console.log(failed?failed+' failed':'all stress checks passed');process.exit(failed?1:0);
