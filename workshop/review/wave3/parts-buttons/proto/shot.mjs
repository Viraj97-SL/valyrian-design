import {createRequire} from 'module';import {execSync} from 'child_process';import path from 'path';
const {chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');
const [file,out,w=1200,h=900,s=1,clip]=process.argv.slice(2);
const b=await chromium.launch({args:['--allow-file-access-from-files']});const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:+s});
p.on('pageerror',e=>console.log(e.message));await p.goto('file://'+path.resolve(file));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(600);
await p.screenshot({path:out,...(clip?{clip:(([x,y,width,height])=>({x,y,width,height}))(clip.split(',').map(Number))}:{})});await b.close();
