'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const m=require('../Content/Valley/sim.js'),{pack,unpack}=require('../Content/Valley/archive.js');
const tick=(s,n,fx)=>{for(let i=0;i<n;i++)m.step(s,.05,fx)};
const start=()=>{const s=m.startShire(0,0);s.pop=80;Object.assign(s.inv,{wood:110,stone:110,food:100,gear:30,gold:400});m.assign(s);return s};
{
 const s=start();
 for(const [k,x,y] of [['well',1160,1040],['inn',1200,1200],['workshop',1430,1270]])assert.equal(m.build(s,k,x,y),'');
 tick(s,112);
 assert(s.sites.filter(b=>['well','inn','workshop'].includes(b.k)).every(b=>!b.build&&b.staff===m.plans[b.k][2]));
 const control=unpack(pack(s));
 for(const b of control.sites)if(['well','inn','workshop'].includes(b.k))b.open=false;
 tick(s,100);tick(control,100);
 assert(s.day===2&&control.day===2);
 assert.equal(s.inv.gear-control.inv.gear,1,'fletcher produces one arm');
 assert.equal(s.inv.wood-control.inv.wood,-2,'fletcher consumes two timber');
 assert.equal(s.inv.gold-control.inv.gold,11,'inn and workshop earn eleven crowns combined');
 assert(s.mood>control.mood,'well and inn improve satisfaction');
 assert.equal(s.inv.food-control.inv.food,0,'well prevents two spoilage units, inn serves two food');
 assert.deepEqual(s,unpack(pack(s)));
 console.log('PASS · working well, inn and fletcher workshop: daily production/conversion, loyalty, staffing and save replay');
}
{
 const s=start(),line=m.fortLine('stonewall',{x:700,y:800},{x:829,y:802});
 assert.equal(line.length,3);assert(line.every(f=>f.kind==='stonewall'));
 assert.equal(m.erect(s,line),'');assert.equal(s.inv.wood,101);assert.equal(s.inv.stone,83);
 tick(s,100);
 assert.equal(s.forts[0].hp,286);assert.equal(s.forts[0].build,0);
 assert.deepEqual(s,unpack(pack(s)));
}
for(const [kind,at,enemy] of [['stakes',{x:800,y:914},{x:800,y:882}],['ballista',{x:800,y:600},{x:800,y:920}]]){
 const s=start();
 assert.equal(m.erect(s,m.fortLine(kind,at,at,false)),'');
 tick(s,110);
 const fort=s.forts[0];assert(!fort.build);m.raid(s);let a=s.foes[0];Object.assign(a,enemy);s.foes=[a];
 const initial=a.n;let hits=0;
 tick(s,1,(src,b)=>{if(src.kind===kind&&b===a)hits++});
 assert(a.n<initial);assert.equal(hits,1);assert(fort.cool>1);
 tick(s,8,(src,b)=>{if(src.kind===kind&&b===a)hits++});assert.equal(hits,1);
 assert.deepEqual(s,unpack(pack(s)));
 const damaged={...s,forts:[{...fort,cool:31}]};assert.throws(()=>unpack(pack(damaged)));
}
console.log('PASS · drag-connected stone rampart, damage-dealing stakes and auto-firing ballista, recharge and save validation');
const files=['sim','engine3','architecture'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(files+`
 function checkMesh(min){
  const data=M.data();assert(M.count()>=min);
  for(let i=0;i<data.length;i+=4)assert([data[i],data[i+1],data[i+2]].every(Number.isFinite));
 }
 for(let detail of [0,1,2])for(let p of [.2,.52,.82,1]){
  for(let k of ['well','inn','workshop']){
   M.begin();building3D({k,x:0,y:0,skin:plans[k][1],id:1,lv:1,open:true,staff:2},0,p,detail,2.3);checkMesh(2)
  }
  for(let kind of ['stonewall','stakes','ballista']){
   M.begin();fort3D({kind,x:0,y:0,open:false,cool:0,hp:works[kind].hp,cross:false},0,p,detail,2.3);checkMesh(2)
  }
 }
 console.log('PASS · six distinct models render finite geometry at four construction stages and all detail settings')
 `,{assert,console});
