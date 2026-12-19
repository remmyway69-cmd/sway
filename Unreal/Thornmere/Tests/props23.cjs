'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=__dirname+'/../Content/Valley/';
const scripts=['sim','traveller','engine3','blenderProps23','assets21','props23'];
const source=scripts.map(f=>fs.readFileSync(dir+f+'.js','utf8')).join('\n');
vm.runInNewContext(source+`
view3.directLighting15=true;
let totals=0;
assert.equal(Object.keys(blenderProps23).length,10);
for(const type of Object.keys(propBounds23)){
 const hi=modelAsset21(type+'23_hi'),lo=modelAsset21(type+'23_lo');
 assert(hi&&lo);assert(hi.faces.length>lo.faces.length);assert(lo.faces.length<=1700);
 assert(hi.faces.length<=6500);totals+=hi.faces.length+lo.faces.length;
 for(const m of [hi,lo]){
  assert(m.pts.every(p=>p.every(Number.isFinite)));
  assert(m.faces.every(f=>f.slice(0,3).every(i=>Number.isInteger(i)&&i>=0&&i<m.pts.length)));
  assert(m.bounds[0][2]>=0);
 }
 M.begin();assert(assetWorld21(type+'23_hi',10,20,0,Math.PI/2,15));assert(M.count()===hi.faces.length);
}
const g=newGame(0);g.hero=newTraveller();g.forts=[];g.roads12=[];
const before=JSON.stringify(g);const plan=propsPlan23(g);
assert(plan.length>=3,'starter village should have several visible carts; got '+plan.length);
assert.equal(JSON.stringify(g),before,'decoration must not modify economy, collision or simulation state');
assert.deepEqual(propsPlan23(g),plan,'placement deterministic');
for(const p of plan){
 for(const b of g.sites){const [w,h]=plotBounds13(b);assert(!propsOverlap23(p.bounds,{l:b.x-w,r:b.x+w,t:b.y-h,b:b.y+h},4))}
 for(const q of plan)if(q!==p)assert(!propsOverlap23(q.bounds,p.bounds,4));
 assert(p.bounds.corners.every(r=>!wet(r[0],r[1])));
}
const site0=g.sites.find(b=>b.id===plan[0].site);site0.breaking=1;
assert(!propsPlan23(g).some(p=>p.site===site0.id));
console.log('PASS · ten original LOD prop meshes ('+totals+' triangles), actual renderer geometry, deterministic parking, building/prop/river clearance, demolition and simulation invariance');
`,{assert,console,Image:class{},groundZ:()=>0,s:null,zoom:3});
