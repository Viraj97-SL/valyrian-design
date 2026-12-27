// Every combination of the brief builder's choices. node workshop/review/wave3/film-house/plan.test.mjs
import {readFileSync} from 'fs'; import assert from 'assert/strict';
const html=readFileSync(new URL('../../../../examples/cinema/first-fold/index.html',import.meta.url),'utf8');
const P=new Function(html.match(/<script id="planner">([\s\S]*?)<\/script>/)[1]+'\nreturn PLANNER;')();
const W=['light','quiet','workshop','garden','study','storage','access','boots'];
const sets=[[]];for(let i=0;i<8;i++){sets.push([W[i]]);for(let j=i+1;j<8;j++){sets.push([W[i],W[j]]);for(let k=j+1;k<8;k++)sets.push([W[i],W[j],W[k]])}}
let n=0,thin=99,long=0;
for(const plot of['flat','slope','narrow'])for(let people=1;people<=6;people++)for(const floors of[1,2])for(const wants of sets){
 const o={plot,people,floors,wants},b=P.brief(o),id=JSON.stringify(o);n++;
 assert.equal(b.area,b.rooms.reduce((s,r)=>s+r.area,0),id);
 assert.ok(b.cost[0]<b.cost[1],id);
 assert.equal(b.floors.length,floors,id);
 assert.equal(b.floors.reduce((s,f)=>s+f.cells.length,0),b.rooms.length,id);
 assert.equal(new Set(b.rooms.map(r=>r.name)).size,b.rooms.length,'two rooms share a name '+id);
 for(const f of b.floors){
  assert.ok(Math.abs(f.cells.reduce((s,c)=>s+c.w*c.h,0)-f.length*f.depth)<1e-6,'gaps in plan '+id);
  for(const c of f.cells){thin=Math.min(thin,c.w,c.h);long=Math.max(long,c.w/c.h,c.h/c.w)}
 }
 assert.ok(P.text(o).includes('SAMPLE'),id);
}
console.log(`${n} combinations pass. Narrowest room side ${thin.toFixed(2)} m, longest proportion ${long.toFixed(1)} to 1.`);
