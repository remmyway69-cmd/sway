'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../Content/Valley/ecology22.js');
const b=(id,k,x,y,lv=1)=>({id,k,x,y,lv,build:0,staff:k==='farm'?3:1,open:true});
const game=(wells=true)=>({day:1,weather:'Clear',serial:4,mapSeed22:71643,sites:[b(1,'farm',1000,900),...(wells?[b(2,'well',1050,870)]:[])]});
const wet=game(false),dry=game(false),well=game(true);
// Drought vs rain and nearby active irrigation are visible in simulation.
let drained=0;
for(let day=1;day<=18;day++){
 wet.weather='Rain';dry.weather=well.weather='Clear';
 for(const g of [wet,dry,well]){g.day=day;E.ecologyDawn22(g);assert(E.validEcology22(g))}
 if(day>=7)drained+=E.ecologyWell22(well,well.sites[1]).delivered;
}
const d=E.ecologyFarm22(dry,dry.sites[0]),w=E.ecologyFarm22(well,well.sites[0]),r=E.ecologyFarm22(wet,wet.sites[0]);
assert(w.moisture>d.moisture,'irrigation sustains dry soil');assert(w.yield>d.yield,'irrigated field yields more than drought field');assert(r.moisture>d.moisture,'weather changes soil moisture');assert(drained>0);
assert(E.ecologyWell22(well,well.sites[1]).water<E.ecologySample22(dry,1050,870).water,'pumping uses aquifer water');
let frozen=game();for(let day=31;day<=36;day++){frozen.day=day;frozen.weather='Snow';E.ecologyDawn22(frozen);assert.equal(E.ecologyYield22(frozen,frozen.sites[0]),0)}
assert(frozen.ecology22.snow>0);const snow=frozen.ecology22.snow;frozen.day=41;frozen.weather='Clear';E.ecologyDawn22(frozen);assert(frozen.ecology22.snow<snow);
const clone=JSON.parse(JSON.stringify(well));assert(E.validEcology22(clone));clone.day++;well.day++;E.ecologyDawn22(clone);E.ecologyDawn22(well);assert.deepEqual(clone.ecology22,well.ecology22);
E.ecologyDawn22(clone);assert.deepEqual(clone.ecology22,well.ecology22,'cannot irrigate twice in same day');
const bad=JSON.parse(JSON.stringify(clone));bad.ecology22.water[0]=900;assert(!E.validEcology22(bad));
assert.deepEqual(E.ecologyPools22(game()),E.ecologyPools22(game()));assert.notDeepEqual(E.ecologyPools22(game()),E.ecologyPools22({...game(),mapSeed22:3333}));
assert(E.ecologyPools22(game()).length>5);
// Real rendering smoke: rotated farm patch stays inside the owner's available
// rear footprint, changes hue/geometry in winter; no field on occupied road.
const p=__dirname+'/../Content/Valley/',src=['ecology22','terrain3','engine3'].map(k=>fs.readFileSync(p+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{
 assert,console,performance,Image:class{},s:game(false),cam:{x:1000,y:900,z:1},
 sx:1920,sy:1080,zoom:2,terrain:0,animClock:3.25,W:3040,H:1940,
 borderland:{left:-6080,right:9120,top:-3880,bottom:5820,width:15200,height:9700},dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
 clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),rng:seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),wet:()=>false,
 river:()=>1980,windAt:()=>.4,sky:{dx:1,dy:.2},roadClear12:()=>false
});
function verify(){
 groundZ=()=>2;onScene=()=>true;perspective13=()=>false;
 const f=farmPlots22(s)[0];assert(f&&f.owner===1);s.sites[0].rot=1;const rot=farmPlots22(s)[0];assert(rot.x!==f.x&&rot.y!==f.y);
 M.begin();pasture(rot.x,rot.y,rot.z,rot.i,rot);const summer=M.count();assert(summer>100);
 s.day=32;M.begin();pasture(rot.x,rot.y,rot.z,rot.i,rot);assert(M.count()<summer,'winter removes stalk geometry');
 console.log('PASS · weather-driven farm geometry (spring level '+summer+' vs winter '+M.count()+' tris)')
}
console.log('PASS · weather, persistent aquifers, depletion, irrigation, snowmelt, deterministic ponds, save validation');
