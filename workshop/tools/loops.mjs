// Counts animation callbacks waiting at once while a piece is being used. More than one loop means wasted work.
import {createRequire} from 'module';import {execSync} from 'child_process';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ids=process.argv.slice(2);const one=async()=>{for(let id=ids.shift();id;id=ids.shift()){const p=await b.newPage({viewport:{width:360,height:270}});const er=[];p.on('pageerror',e=>er.push(e.message));
await p.addInitScript(()=>{const R=requestAnimationFrame.bind(window),C=cancelAnimationFrame.bind(window),live=new Set();window.__m=0;window.__f=0;window.requestAnimationFrame=f=>{const n=R(t=>{live.delete(n);window.__f++;f(t)});live.add(n);window.__m=Math.max(window.__m,live.size);return n};window.cancelAnimationFrame=n=>{live.delete(n);C(n)}});
try{await p.goto('http://127.0.0.1:'+(process.env.PORT||18733)+'/'+id+'/index.html');await p.waitForTimeout(4000);await p.evaluate(()=>{window.__m=0});
const go=(async()=>{for(let r=0;r<2;r++){await p.mouse.move(130,120);await p.mouse.down();for(let i=0;i<8;i++)await p.mouse.move(130+i*12,120+i*5);await p.mouse.up();await p.setViewportSize({width:360+r+1,height:270});await p.keyboard.press('Tab');await p.keyboard.press('ArrowRight');await p.keyboard.press('Enter');await p.waitForTimeout(700)}})();
await Promise.race([go,new Promise(r=>setTimeout(r,14000))]);console.log(id.padEnd(16),'most loops at once',await Promise.race([p.evaluate(()=>window.__m),new Promise(r=>setTimeout(()=>r('stuck'),4000))]),er.join('; '))}catch(e){console.log(id,'FAIL',e.message.split('\n')[0])}p.close().catch(()=>{})}};
await Promise.all([one(),one()]);await b.close();
