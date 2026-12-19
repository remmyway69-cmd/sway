// Player weapons use the same authoritative combat() as other troop exchanges.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../Content/Valley/';
const source=['sim','archive','traveller','engine3','actors3d','weapons','motion'].map(k=>fs.readFileSync(root+k+'.js','utf8')).join('\n');
vm.runInNewContext(source+'\n('+verify.toString()+')()',{
 assert,console,s:null,exploring:true,paused:false,modal:'',cam:{x:-1300,y:-1200,z:1},sx:1920,sy:1080,zoom:1,
 note(){},refresh(){},save(){},chime(){},foley(){},groundZ(){return 0},Image:class{}
});
function verify(){
 // No accidental reuse of a sword's cadence, stamina, reach or damage.
 assert.equal(weaponSpec({}).id,'sword');
 const opts={};assert(setHeroWeapon(opts));assert.equal(opts.weapon,'spear');
 assert(setHeroWeapon(opts));assert.equal(opts.weapon,'bow');
 assert(setHeroWeapon(opts));assert.equal(opts.weapon,'axe');
 assert(setHeroWeapon(opts));assert.equal(opts.weapon,'sword');
 assert(!setHeroWeapon(opts,'undefined'));assert(!setHeroWeapon(opts,'__proto__'));
 let models=0;
 for(let weapon of weaponList){
  const spec=playerWeapons[weapon],geometry=new Set();
  // Verify valid geometry throughout the attack, idle and 2 mounted gaits;
  // compare each distinct style's geometry at the same global coordinates.
  for(let kind of ['sovereign','charger'])for(let clip of ['idle','walk','run',spec.clip])for(let seed of [0,1,2,3])for(let detail of [0,1,2])for(let t of [0,.25,spec.contact,.81,1]){
   M.begin();actor3D(kind,0,0,0,0,19,clip,t,detail,seed,'',weapon);
   const xyz=M.data();assert(M.count()>90,'hero rig retains articulated parts');
   for(let i=0;i<xyz.length;i+=4)assert(Number.isFinite(xyz[i]+xyz[i+1]+xyz[i+2]));
   if(kind==='sovereign'&&clip===spec.clip&&detail===2&&seed===0)geometry.add(xyz.slice(0,xyz.length).join(',').slice(-3200));
   models++
  }
  assert(geometry.size>=3,'weapon moves across its animation cycle');
  // At max combat range, one attack only damages once, at the specified
  // contact instant; no client damage inputs or animation-duration exploits.
  s=startShire();s.hero={...newTraveller(),x:-1200,y:-1000,weapon};s.army=[];
  const g=company(s,'Axes',s.hero.x+spec.range-3,s.hero.y,6,true);s.foes=[g];resetMotion();
  const hp=()=>g.n*12-g.hp,before=hp();
  startAction('attack');assert.equal(heroAct.kind,spec.clip);assert.equal(s.hero.energy,100-spec.cost);
  actionTick(spec.duration*spec.contact-.02);assert(!s.swordTarget);
  actionTick(.04);assert.equal(s.swordTarget,g.id);
  step(s,.05,combatFX);assert.equal(before-hp(),spec.damage);
  if(weapon==='bow')assert(effects.some(e=>e.kind==='arrow'));
  const damage=hp();actionTick(spec.duration);step(s,.05,combatFX);assert.equal(hp(),damage,'no second contact');
  // Clicking opposite direction or targeting an out-of-range company misses.
  s.hero.energy=100;g.x=s.hero.x+spec.range-3;g.y=s.hero.y;resetMotion();
  startAction('attack',{x:s.hero.x-100,y:s.hero.y});actionTick(spec.duration);assert(!s.swordTarget);
  resetMotion();g.x=s.hero.x+spec.range+45;g.y=s.hero.y;startAction('attack');actionTick(spec.duration);assert(!s.swordTarget);
  s.hero.energy=0;startAction('attack');assert(!heroAct,'stamina required');
  s.hero.energy=100;s.foes=[];s=unpack(pack(s));assert.equal(s.hero.weapon,weapon);
 }
 console.log('PASS · '+models+' valid hero meshes across four weapon styles, all armor styles, mounted gaits, attack cycles and distance LODs; weapon-specific damage, range, stamina, timing, directional miss and save round-trip');
}
