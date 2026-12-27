const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const ms=process.argv.slice(2);
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'}[path.extname(f)]||'application/octet-stream'});r.end(d);});}).listen(0,'127.0.0.1');
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const m of ms){ const p=await b.newPage({viewport:{width:1200,height:900}}); p.on('console',x=>console.log(x.text().slice(0,1500))); p.on('pageerror',e=>console.log('ERR',e.message.slice(0,1500)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/proto.html?m=${m}`);
  try{await p.waitForFunction(()=>document.title==='done',null,{timeout:240000});await p.screenshot({path:path.join(__dirname,m+'-still.png'),timeout:120000});}catch(e){console.log(e.message.slice(0,300));}
  await p.close(); }
 await b.close();srv.close();
})();
