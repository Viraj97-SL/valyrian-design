// Screenshots of any page. node workshop/tools/view.mjs <folder> <outDir> [--w 1440] [--h 900] [--scroll 0,.5,1] [--act hover|drag|hold] [--wait 5000]
// Serves the folder's PARENT on a random port (so ../_shared works), opens /<folder>/index.html, prints errors, saves PNGs.
import {createRequire} from 'module';import {execSync} from 'child_process';import http from 'http';import fs from 'fs';import path from 'path';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const [dir,out,...r]=process.argv.slice(2);const o={w:1440,h:900,scroll:'0',act:'',wait:4000};for(let i=0;i<r.length;i+=2)o[r[i].slice(2)]=r[i+1];
const full=path.resolve(dir),root=path.dirname(full),T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png'};
const s=http.createServer((q,a)=>{const f=path.join(root,path.normalize(decodeURIComponent(q.url.split('?')[0])));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){a.writeHead(404);return a.end()}a.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(a)}).listen(0,'127.0.0.1');
await new Promise(k=>s.on('listening',k));fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:+o.w,height:+o.h}});
p.on('pageerror',e=>console.log('PAGE ERROR',e.message));p.on('console',m=>m.type()=='error'&&console.log('CONSOLE',m.text().slice(0,200)));
await p.goto(`http://127.0.0.1:${s.address().port}/${path.basename(full)}/index.html`);await p.waitForTimeout(+o.wait);
let n=0;const shot=async t=>{const f=path.join(out,`${o.w}-${String(n++).padStart(2,'0')}-${t}.png`);await p.screenshot({path:f,timeout:30000});console.log(f)};
for(const q of String(o.scroll).split(',')){await p.evaluate(v=>scrollTo(0,v*(document.documentElement.scrollHeight-innerHeight)),+q);await p.waitForTimeout(1500);await shot('s'+q)}
if(o.act){const x=o.w/2,y=o.h/2;await p.mouse.move(x,y);if(o.act!='hover')await p.mouse.down();if(o.act=='drag')await p.mouse.move(x*1.3,y*.85,{steps:5});await p.waitForTimeout(700);await shot(o.act+'-mid');if(o.act!='hover')await p.mouse.up();await p.waitForTimeout(2500);await shot(o.act+'-end')}
console.log('overflow-x',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await b.close();s.close();
