// Exercise game simulation AND articulated triangle geometry, without relying on DOM sprites.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['sim','archive','traveller','engine3','actors3d','architecture','motion','world3'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{
 assert,console,Image:class {},s:null,muted:false,audio:null,modal:'',exploring:true,paused:false,follow:null,sx:1920,sy:1080,zoom:1,cam:{x:1450,y:940,z:1},
 note(){},refresh(){},save(){},chime(){},shade(){},bxSize(){return 180},groundZ(){return 0},foley(){}
});
function verify(){
 function checkMesh(min=12,max=2000){
  let verts=M.data(),n=M.count();assert(n>=min&&verts.length===n*12);
  // The fourth float stores packed RGB/material bytes: inspect only XYZ.
  for(let i=0;i<verts.length;i+=4)assert([verts[i],verts[i+1],verts[i+2]].every(x=>Number.isFinite(x)&&Math.abs(x)<max));
  return n
 }
 for(const [run,mount,length] of [[false,false,1.52],[true,false,2.66],[false,true,2.52],[true,true,4.35]]){
  for(let dir of [0,.785,Math.PI*.5,Math.PI,-2.5]){
   let o={phase:.03};
   for(let i=0;i<100;i++)plantFeet(o,Math.cos(dir)*23*length/100,Math.sin(dir)*23*length/100,23,run,mount);
   assert(Math.abs(o.phase-.03)<1e-6);
   assert(Math.abs(Math.sin(o.heading-dir))<1e-6&&Math.cos(o.heading-dir)>.999);
   const prev=o.phase;plantFeet(o,0,0,23,run,mount);assert(!o.stepping);assert.equal(o.phase,prev)
  }
 }
 // Read the actual endpoints passed to the mesh generator, not its gait formulas.
 for(let [kind,clip,length,duty,r] of [['axes','walk',1.52,.573,.098],['axes','run',2.66,.36,.098],['charger','walk',2.52,.42,.067],['charger','run',4.35,.244,.067]]){
  let p;
  for(let t of [.04,duty*.5,duty-.025]){
   const original=M.rod,feet=[];
   M.rod=function(a,b,rad,...rest){
    if(kind==='charger'?rad===r:rest[1]===.067&&b[2]<.5)feet.push((kind==='charger'?a:b).slice());
    return original(a,b,rad,...rest)
   };
   try{M.begin();actor3D(kind,t*length*19,0,0,0,19,clip,t,2,0);checkMesh(200)}finally{M.rod=original}
   assert(feet.length>=2);
   // For the infantry this tests the positive-Y foot. Horse tests hind-left hoof.
   const ankle=kind==='charger'?feet[0]:feet[1];
   const worldX=ankle[0]+t*length;
   if(p)assert(Math.abs(worldX-p.x)<1e-6&&Math.abs(ankle[2]-p.z)<1e-6,'stance must plant rather than slide');
   p={x:worldX,z:ankle[2]}
  }
 }
 let modelCount=0;
 for(let k of ['sovereign','charger','wright','porter','pikes','bows','axes','redaxes','redbows']){
  for(let clip of ['idle','walk','run','jump','loot','attack','fall','stun','hammer','chop','carry','harvest']){
   for(let detail of [0,1,2])for(let t of [0,.23,.53,.79,1]){
    M.begin();actor3D(k,0,0,0,t*6.28,19,clip,t,detail,11);checkMesh(80);modelCount++
   }
  }
 }
 console.log('PASS · '+modelCount+' articulated 3D pose samples; finite triangles, true-ground strides, planted foot/hoof contacts, heading and rest');
 s=startShire();s.hero=newTraveller();resetMotion();
 let original=s.inv.gold;startAction('loot');actionTick(.30);
 assert.equal(s.inv.gold,original);actionTick(.36);
 assert.equal(s.inv.gold,original+6);assert(!s.caches.length);
 actionTick(1);s=unpack(pack(s));resetMotion();assert(!s.caches.length);
 startAction('loot');assert(!heroAct);assert.equal(s.inv.gold,original+6);
 s.hero.x=farPosts[0].x;s.hero.y=farPosts[0].y+80;
 startAction('loot');actionTick(.84);actionTick(.43);assert.equal(s.hero.visited.length,1);
 s.hero={...newTraveller(),x:-1000,y:-1000};s.hero.mounted=true;
 s.foes=[company(s,'Axes',s.hero.x+32,s.hero.y,1,true)];resetMotion();
 startAction('attack',{x:s.hero.x-100,y:s.hero.y});actionTick(.8);step(s,.05,combatFX);
 assert.equal(s.foes.length,1,'A strike behind a raider misses');
 startAction('attack');assert(!s.hero.mounted);actionTick(.18);
 step(s,.05,combatFX);assert.equal(s.foes.length,1);
 actionTick(.28);step(s,.05,combatFX);assert(!s.foes.length&&s.won===1);
 assert(s.caches[0].spoils);assert.equal(detached.length,1);
 actionTick(.3);s.hero.x=s.caches[0].x-13;s.hero.y=s.caches[0].y;
 let gear=s.inv.gear;startAction('loot');actionTick(.8);assert.equal(s.inv.gear,gear+2);assert(!s.caches.length);
 console.log('PASS · one-time starter loot, old saves, claim, directional sword contact, spoils and kill credit');
 s=startShire();s.hero=newTraveller();resetMotion();
 assert.equal(build(s,'home',1160,1040),'');let b=s.sites.at(-1);assert(!dismantle(s,b));
 const stages=[];
 for(let p of [0,.25,.5,.75,1]){
  M.begin();building3D({...b,x:0,y:0},0,p,2,0);stages.push(checkMesh())
 }
 assert(stages[0]<stages[4]);assert(new Set(stages).size>=4,'construction visibly progresses');
 for(let j=0;j<68;j++){workTick(.05);step(s,.05);animate(.05)}
 assert(!b.build);assert(!dismantle(s,s.sites[0]));assert(dismantle(s,b));assert(!dismantle(s,b));
 let wood=s.inv.wood;
 for(let j=0;j<16;j++){workTick(.05);step(s,.05);animate(.05)}
 assert(s.sites.includes(b));assert.equal(s.inv.wood,wood);
 s=unpack(pack(s));resetMotion();
 let fell=false;
 for(let j=0;j<38;j++){workTick(.05);step(s,.05);animate(.05);if(effects.some(e=>e.kind==='crash'))fell=true}
 assert(fell);assert(!s.sites.some(o=>o.id===b.id));assert.equal(s.inv.wood,wood+6);
 assert(s.remains?.some(o=>o.x===b.x&&o.y===b.y),'dismantled site leaves a persistent physical footprint');
 console.log('PASS · progressive 3D foundation/structure/roof; scaffold timing, collapse across a save, one refund, hall protected');
 s=pitchedBattle();s.hero=newTraveller();resetMotion();
 orient();
 let rendered=0,arrows=0,lost=0,moving=0,swings=0,impacts=0;
 for(let i=0;i<2900&&!s.victory&&!s.over;i++){
  step(s,.05,combatFX);
  for(let j=0;j<3;j++)animate(1/60);
  if(i%120===0){
   M.begin();drawSoldiers3();if(M.count())rendered+=checkMesh(12,50000)
  }
  if(effects.some(e=>e.kind==='arrow'))arrows++;
  if(effects.some(e=>e.kind==='arrowhit'))impacts++;
  if(detached.length)lost++;
  for(let [a,r] of squads){
   assert.equal(r.fighters.length,a.n);
   for(let f of r.fighters)assert(Number.isFinite(f.x+f.y+f.phase+f.heading));
   if(r.fighters.some(f=>f.stepping))moving++;
   if(r.fighters.some(f=>animClock-f.strike<.56))swings++
  }
 }
 assert(s.victory&&arrows&&impacts&&lost&&moving&&swings&&rendered>1000,'battle outcome and visible exchanges');
 console.log('PASS · full formation battle with '+rendered+' model triangles sampled, casualties, attacks, arrows, impacts and victory')
}
