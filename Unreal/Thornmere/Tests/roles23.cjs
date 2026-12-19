'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../Content/Valley/';
const scripts=['engine3','blenderAssets21','assets21','armor22','animation22','actors3d'];
const src=scripts.map(f=>fs.readFileSync(root+f+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{assert,console,Image:class{}});
function verify(){
 const roles=['tenant','forester','reaper','smith','carpenter','keeper','courier','almoner','hunter','fisher','water carrier'];
 assert.equal(new Set(roles.map(r=>villagerKit23(r).name)).size,11);
 assert.equal(villagerKit23('hunter').cut,'jerkin');
 assert(villagerKit23('almoner').length>villagerKit23('forester').length*2);
 assert(villagerKit23('smith').width>villagerKit23('courier').width);
 for(let seed=0;seed<64;seed++){
  const arch=harnessKit23(seed,'bows',false,true,0),pike=harnessKit23(seed,'pikes',false,false,0),axe=harnessKit23(seed,'axes',false,false,0);
  assert.notEqual(arch.body,'plate');assert.notEqual(pike.body,'gambeson');assert.notEqual(axe.body,'scale');
  assert.equal(pike,harnessKit23(seed,'pikes',false,false,0))
 }
 view3.directLighting15=true;
 let count=0,horseMax=0,workerMax=0,fighterMax=0;
 const hashes=new Set();
 function mesh(kind,role,clip,t,seed,lod,weapon='sword'){
  M.begin();actor3D(kind,0,0,0,.24,1,clip,t,lod,seed,role,weapon);
  const d=M.data(),n=M.count();let h=0;for(let i=0;i<d.length;i+=4){assert(Number.isFinite(d[i]+d[i+1]+d[i+2]),kind+' '+role+' '+clip);h=(Math.imul(h,37)+Math.round(d[i]*1400)+Math.round(d[i+1]*500)+Math.round(d[i+2]*700))|0}
  count++;return {n,h}
 }
 for(const r of roles)for(const clip of ['idle','walk','run','carry','loot','chop','hammer','harvest','fall']){
  const result=mesh('porter',r,clip,.44,13,2);workerMax=Math.max(workerMax,result.n);
  if(clip==='idle')hashes.add(result.h);
  assert(result.n<9800&&result.n>750,r+' '+clip+' '+result.n)
 }
 assert.equal(hashes.size,roles.length);
 for(const kind of ['pikes','redaxes','bows'])for(const lod of [1,2])for(const t of [.10,.48,.68,.92]){
  const n=mesh(kind,'','attack',t,41,lod,kind==='bows'?'bow':'sword').n;
  assert(n<(lod===1?850:4500));fighterMax=Math.max(fighterMax,n)
 }
 for(const clip of ['idle','walk','run','jump','fall','land','attack'])for(const t of [.1,.44,.88])for(const lod of [1,2,3]){
  const n=mesh('charger','',clip,t,3,lod).n;assert(n>700&&n<14500,'horse '+lod+' '+clip+' '+n);horseMax=Math.max(horseMax,n)
 }
 console.log('PASS · 11 distinct villager kits, unit-class harnesses, integrated quiver and horse rig, '+count+' animated meshes · workers ≤'+workerMax+' tris, troops ≤'+fighterMax+', mounted lord ≤'+horseMax)
}
