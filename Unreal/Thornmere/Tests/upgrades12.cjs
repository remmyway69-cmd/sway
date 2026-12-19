'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const m=require('../Content/Valley/sim.js'),u=require('../Content/Valley/upgrade12.js'),{pack,unpack}=require('../Content/Valley/archive.js');
const kinds=['home','wood','farm','mill','pit','forge','store','market','shrine','tower','barracks','well','inn','workshop'];
for(let k of kinds){
 const b={k,lv:1,build:0},s={sites:[b],pop:48,inv:{wood:400,stone:400,gold:400}};
 const names=kinds.includes(k)?[1,2,3].map(l=>u.buildingTierName(k,l)):[];
 assert.equal(new Set(names).size,3,k+' needs unique tier names');
 assert(names.every(n=>n.length>2&&!n.includes('undefined')));
 assert.equal(new Set([1,2,3].map(l=>u.buildingTierBenefit(k,l))).size,3);
 assert.deepEqual(u.buildingUpgradeQuote(s,b).price,{wood:14,stone:8,gold:12});
 assert.equal(u.buildingUpgradeQuote(s,b).error,'');
 b.build=1;assert.match(u.buildingUpgradeQuote(s,b).error,/Finish construction/);b.build=0;
 b.lv=2;s.pop=47;assert.match(u.buildingUpgradeQuote(s,b).error,/48/);s.pop=48;
 const q=u.buildingUpgradeQuote(s,b); assert.equal(q.error,'');assert.equal(q.next,3);assert(Object.values(q.price).every(v=>v>8));assert(q.price.wood+q.price.stone+q.price.gold>34);
 s.inv.gold=0;assert.match(u.buildingUpgradeQuote(s,b).error,/crowns/);
 s.inv.gold=400;b.lv=3;assert.match(u.buildingUpgradeQuote(s,b).error,/limit/);
}
assert.deepEqual([1,2,3].map(l=>u.towerRange({lv:l})),[285,320,355]);assert.deepEqual([1,2,3].map(l=>u.towerReload({lv:l})),[1.6,1.45,1.3]);
const s=m.startShire(0,0),home=s.sites.find(b=>b.k==='home'),oldBeds=m.beds(s);s.pop=48;
Object.assign(s.inv,{wood:110,stone:110,gold:200});
assert.equal(m.upgrade(s,home),'');assert.equal(home.lv,2);assert.equal(m.beds(s),oldBeds+6);
const quote=u.buildingUpgradeQuote(s,home),old={...s.inv};assert.equal(m.upgrade(s,home),'');
assert.equal(home.lv,3);assert.equal(m.beds(s),oldBeds+12);
for(let k in quote.price)assert.equal(old[k]-s.inv[k],quote.price[k]);
assert(m.upgrade(s,home));assert.deepEqual(unpack(pack(s)),s);
console.log('PASS · 14 unique 3-tier upgrades, tier III population & affordability checks, real resource deduction and doubled extra housing, archive round-trip');
const files=['sim','engine3','architecture'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(files+`
 function geometry(k,lv,p,detail){
  M.begin();building3D({k,lv,x:147,y:91,skin:plans[k][1],id:1,open:true,staff:2},0,p,detail,4.3);
  const data=M.data();let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
  const points=[];
  for(let i=0;i<data.length;i+=4){
   let x=data[i],y=data[i+1],z=data[i+2];
   assert([x,y,z].every(Number.isFinite),[k,lv,p,detail,i,x,y,z].join(' '));
   minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);minZ=Math.min(z,minZ);maxZ=Math.max(z,maxZ);
   if(i%240===0)points.push([x,y,z].map(n=>n.toFixed(3)).join(','));
  }
  return {count:M.count(),bounds:[minX,maxX,minY,maxY,minZ,maxZ],signature:points.join(' ')};
 }
 for(let k of kinds)for(let d of [0,1,2]){
  for(let lv of [1,2,3])for(let p of [.2,.55,.85])geometry(k,lv,p,d);
  const arr=[1,2,3].map(lv=>geometry(k,lv,1,d));
  assert(arr.every(g=>g.count>0),k);
  assert.equal(new Set(arr.map(g=>g.signature+' '+g.count+' '+g.bounds.join(','))).size,3,k+' distinct LOD'+d);
  assert.equal(new Set(arr.map(g=>g.count)).size,3,k+' structural changes LOD'+d);
 }
 console.log('PASS · 14 structures × 3 tiers × 3 LODs × 4 construction phases; all geometry coordinates finite and each full tier structurally different');
 `,{assert,console,kinds});
