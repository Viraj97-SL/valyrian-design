// node shoot.cjs <plateDir-inside-repo-or-absolute> <outDir>
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const [plates,out]=process.argv.slice(2),repo=path.resolve(__dirname,'../../../../..');
const T={'.html':'text/html','.json':'application/json','.woff2':'font/woff2','.png':'image/png'};
const srv=http.createServer((q,a)=>{let u=decodeURIComponent(q.url.split('?')[0]);const f=u.startsWith('/plates/')?path.join(path.resolve(plates),path.basename(u)):path.join(repo,path.normalize(u));
 if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){a.writeHead(404);return a.end()}a.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(a)}).listen(0,'127.0.0.1',async()=>{
 const b=await chromium.launch();const rel=path.relative(repo,__dirname);
 for(const f of ['d','m']){const p=await b.newPage({viewport:f=='d'?{width:1440,height:900}:{width:390,height:844},deviceScaleFactor:f=='d'?1.5:2});p.on('pageerror',e=>console.log(e.message));
  for(const s of ['menu','search','rule','map','stitch']){const r=[];p.removeAllListeners('response');p.on('response',x=>x.status()>399&&r.push(x.url()));
   await p.goto(`http://127.0.0.1:${srv.address().port}/${rel}/mock.html?s=${s}&f=${f}&p=/plates`);await p.waitForFunction('window.ready');await p.waitForTimeout(500);
   await p.screenshot({path:`${out}/shot-${s}-${f}.png`});if(r.length)console.log(s,f,r)}await p.close()}
 await b.close();srv.close()});
