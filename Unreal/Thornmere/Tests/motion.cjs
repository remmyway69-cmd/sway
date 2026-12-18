// Test the same motion handlers and company exchanges used by the canvas game.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['sim','archive','traveller','motion'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{
 assert,console,Image:class {},s:null,muted:false,audio:null,modal:'',exploring:true,paused:false,
 note(){},refresh(){},save(){},chime(){},shade(){},bxSize(){return 180}
});
function verify(){
 for(let i=0;i<8;i++){
  const a=Math.atan2(Math.sin(i*Math.PI/4),Math.cos(i*Math.PI/4));
  const [row,mirror]=facing(a);
  assert(row>=0&&row<=4);
  const base=(row-2)*Math.PI/4;
  assert(Math.abs(Math.cos(base)*(mirror?-1:1)-Math.cos(a))<.001);
  assert(Math.abs(Math.sin(base)-Math.sin(a))<.001)
 }
 for(const [run,mount,length] of [[false,false,1.52],[true,false,2.66],[false,true,2.52],[true,true,4.35]]){
  for(let dir of [0,.785,Math.PI*.5,Math.PI]){
   let o={phase:.03};
   for(let i=0;i<100;i++)plantFeet(o,Math.cos(dir)*23*length/100,.64*Math.sin(dir)*23*length/100,23,run,mount);
   assert(Math.abs(o.phase-.03)<1e-6);
   const prev=o.phase;plantFeet(o,0,0,23,run,mount);assert(!o.stepping);assert.equal(o.phase,prev)
  }
 }
 console.log('PASS · eight directions, feet and hooves cover one stride exactly, no stepping at rest');
 s=startShire();s.hero=newTraveller();resetMotion();
 let original=s.inv.gold;startAction('loot');actionTick(.30);
 assert.equal(s.inv.gold,original);actionTick(.36);
 assert.equal(s.inv.gold,original+6);assert(!s.caches.length);
 actionTick(1);s=unpack(pack(s));resetMotion();assert(!s.caches.length);
 startAction('loot');assert(!heroAct);assert.equal(s.inv.gold,original+6);
 s.hero.x=farPosts[0].x+75;s.hero.y=farPosts[0].y;
 startAction('loot');actionTick(.84);actionTick(.43);assert.equal(s.hero.visited.length,1);
 s.hero=newTraveller();s.hero.mounted=true;
 s.foes=[company(s,'Axes',s.hero.x+32,s.hero.y,1,true)];resetMotion();
 startAction('attack',{x:1300,y:s.hero.y});actionTick(.8);step(s,.05,combatFX);
 assert.equal(s.foes.length,1,'A strike behind a raider misses');
 startAction('attack');assert(!s.hero.mounted);actionTick(.18);
 step(s,.05,combatFX);assert.equal(s.foes.length,1);
 actionTick(.28);step(s,.05,combatFX);assert(!s.foes.length&&s.won===1);
 assert(s.caches[0].spoils);assert.equal(detached.length,1);
 actionTick(.3);s.hero.x=s.caches[0].x-13;
 let gear=s.inv.gear;startAction('loot');actionTick(.8);assert.equal(s.inv.gear,gear+2);assert(!s.caches.length);
 console.log('PASS · one-time starter loot, old saves, claim, directional sword contact, spoils and kill credit');
 s=startShire();s.hero=newTraveller();resetMotion();
 assert.equal(build(s,'home',1160,1040),'');let b=s.sites.at(-1);assert(!dismantle(s,b));
 for(let j=0;j<68;j++){workTick(.05);step(s,.05);animate(.05)}
 assert(!b.build);assert(!dismantle(s,s.sites[0]));assert(dismantle(s,b));assert(!dismantle(s,b));
 let wood=s.inv.wood;
 for(let j=0;j<16;j++){workTick(.05);step(s,.05);animate(.05)}
 assert(s.sites.includes(b));assert.equal(s.inv.wood,wood);
 s=unpack(pack(s));resetMotion();
 let fell=false;
 for(let j=0;j<38;j++){workTick(.05);step(s,.05);animate(.05);if(effects.some(e=>e.kind==='crash'))fell=true}
 assert(fell);assert(!s.sites.some(o=>o.id===b.id));assert.equal(s.inv.wood,wood+6);
 console.log('PASS · hammer and scaffold timing, collapse across a save, one refund, hall protected');
 s=pitchedBattle();s.hero=newTraveller();resetMotion();
 for(const key of ['bows','axes','pikes','redaxes','redbows'])rigs[key]={};
 let rendered=0,arrows=0,lost=0,moving=0,swings=0;
 const c={save(){},restore(){},translate(x,y){assert(Number.isFinite(x+y))},scale(){},drawImage(image,x,y,w,h){
  assert(image&&x>=0&&x<1104&&y>=0&&y<2116&&w===92&&h===92);rendered++
 }};
 for(let i=0;i<2900&&!s.victory&&!s.over;i++){
  step(s,.05,combatFX);
  for(let j=0;j<3;j++)animate(1/60);
  if(i%9===0)drawRanks(c,()=>true);
  if(effects.some(e=>e.kind==='arrow'))arrows++;
  if(detached.length)lost++;
  for(let [a,r] of squads){
   assert.equal(r.fighters.length,a.n);
   if(r.fighters.some(f=>f.stepping))moving++;
   if(r.fighters.some(f=>animClock-f.strike<.56))swings++
  }
 }
 assert(s.victory&&arrows&&lost&&moving&&swings&&rendered>1000);
 console.log('PASS · 272-soldier battle with render interpolation, casualties, attacks, arrows and victory')
}
