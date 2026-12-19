'use strict';
const assert=require('node:assert/strict'),R=require('../Content/Valley/relics15.js');
const game=()=>({day:1,won:0,log:[],foes:[],inv:{gold:500,iron:100},sites:[],hero:{visited:[]},caches:[]});
let g=game();
assert(R.relicValid15(g));
const clean=JSON.stringify(g);
assert.equal(R.relicAward15(g,'camp',0,1),null);
assert.equal(R.relicAward15(g,'post',0,1),null);
assert.equal(R.relicAward15(g,'raid',1,1),null);
assert.equal(JSON.stringify(g),clean);
g.hero.visited=[0];const a=R.relicAward15(g,'post',0,1);
assert(a);assert.equal(g.relics15.owned[a.id],1);assert(Object.values(g.relics15.equipped).includes(a.id));assert(R.relicValid15(g));
const after=JSON.stringify(g);
assert.equal(R.relicAward15(g,'post',0,1),null);
assert.equal(JSON.stringify(g),after);
let other={...game(),hero:{visited:[0]},seed:815};
assert.deepEqual(R.relicAward15(other,'post',0,1),a); // reroll can never change result
const seen=new Set();
for(let i=1;i<=30;i++){
 const tier=i%3+1;g.events15={cycle:i,state:'complete',id:['','homes','trail','veteran'][tier]};
 const v=R.relicAward15(g,'event',i,tier);
 assert(v);seen.add(v.rarity);
}
assert(seen.has('Rare')&&seen.has('Epic')&&seen.has('Legendary'));
assert.equal(R.relicAward15(g,'event',29,3),null);
assert(R.relicValid15(g));
const saved=JSON.parse(JSON.stringify(g));
assert(R.relicValid15(saved));
assert(!R.relicValid15(g,{...g.relics15,equipped:{...g.relics15.equipped,ward:'red-king'}}));
assert(!R.relicValid15(g,{...g.relics15,owned:{...g.relics15.owned,'fake-relic':1}}));
console.log('PASS · deterministic and quest-gated loot, duplicate fragments, tier odds, exact claim-once and bounded saved inventory');
// Set a known specialized loadout to verify scope and rank scaling on a concrete attack.
g=game();g.relics15=R.relicBlank15();
Object.assign(g.relics15.owned,{'iron-hart':1,'yew-medallion':1,'pathfinder-spurs':1,'sun-lion':1});
g.relics15.fragments=20;
g.relics15.equipped={standard:'iron-hart',ward:'yew-medallion',march:'pathfinder-spurs'};
const p={id:1,red:false,type:'Pikes'},archer={id:2,red:false,type:'Bows'},axes={id:3,red:true,type:'Axes'},bow={id:4,red:true,type:'Bows'};
const approx=(x,y)=>assert(Math.abs(x-y)<.00001,`${x} should equal ${y}`);
assert(R.relicValid15(g));
approx(R.relicDamage15(g,p,axes,100),126);approx(R.relicDamage15(g,archer,axes,100),100);
approx(R.relicDamage15(g,axes,p,100),100);approx(R.relicDamage15(g,bow,p,100,{projectile14:true}),76);
approx(R.relicDamage15(g,{k:'tower'},axes,100),100);
approx(R.relicPace15(g,p),1);approx(R.relicPace15(g,archer),1.23);
g.battle=true;approx(R.relicPace15(g,archer),1);approx(R.relicDamage15(g,p,axes,100),100);g.battle=false;
const before=JSON.stringify(g);
assert(R.relicOrder15(g,'forge@iron-hart'));assert.equal(JSON.stringify(g),before);
g.sites=[{k:'forge',staff:1,open:true,build:0}];
const price=R.relicForgePrice15(R.RELICS15.find(a=>a.id==='iron-hart'),1);
assert.equal(R.relicOrder15(g,'forge@iron-hart'),'');
assert.equal(g.inv.gold,500-price.gold);assert.equal(g.inv.iron,100-price.iron);assert.equal(g.relics15.fragments,20-price.fragments);
approx(R.relicDamage15(g,p,axes,100),128.5);
assert.equal(R.relicOrder15(g,'equip@sun-lion'),'');
approx(R.relicDamage15(g,archer,axes,100),122);
g.foes=[axes];assert(R.relicOrder15(g,'equip@iron-hart'));assert(R.relicOrder15(g,'forge@sun-lion'));g.foes=[];
assert.equal(R.relicOrder15(g,'equip@fake-rel'), 'Discover this relic first.');
assert(R.relicPanel15(g).includes('WAR RELIQUARY'));
console.log('PASS · armor versus arrows, melee standard versus bow, marching scope, actual upgrade costs and restrictions');
// Chests are consumed once by successful action. The helper itself refuses a
// duplicate reference even if invoked prematurely twice before removal.
const inventory=g.relics15.fragments;
for(let i=0;i<5;i++){
 const chest={x:i,y:0,spoils:true};g.caches.push(chest);const award=R.relicLoot15(g,chest);
 assert(award);assert.equal(R.relicLoot15(g,chest),null);
 g.caches.splice(g.caches.indexOf(chest),1);
}
assert(g.relics15.fragments>=inventory+6);
assert.equal(g.relics15.claimed.chest,5);assert.equal(g.relics15.chests,5);assert(R.relicValid15(g));
const next=game();R.relicCarry15(g,next);
assert.deepEqual(next.relics15.owned,g.relics15.owned);assert.deepEqual(next.relics15.equipped,g.relics15.equipped);
assert.equal(next.relics15.fragments,g.relics15.fragments);assert.equal(next.relics15.chests,0);
assert.notEqual(next.relics15.owned,g.relics15.owned);assert(R.relicValid15(next));
console.log('PASS · actual chest proximity claim hook and milestone reward; dynasty inheritance with independent local tracking');
// Exercise the actual browser combat and world hooks, with no graphics or
// WebRTC required. These are not just calculations on test-only helper objects.
const fs=require('node:fs'),vm=require('node:vm'),path=__dirname+'/../Content/Valley/';
const files=['points','terrain12','towncentres12','relics15','sim','traveller'];
vm.runInNewContext(files.map(n=>fs.readFileSync(path+n+'.js','utf8')).join('\n')+`
 const make=equipped=>{
  const g=newGame(0);g.army=[company(g,'Pikes',100,100,32,false)];g.foes=[company(g,'Axes',128,100,32,true)];
  g.foes[0].cool=100;g.army[0].stance='Hold';g.relics15=relicBlank15();
  if(equipped){g.relics15.owned['red-king']=1;g.relics15.equipped.standard='red-king'}
  return g
 };
 let base=make(false),strong=make(true);combat(base,.05,()=>{});combat(strong,.05,()=>{});
 const hurt=g=>32*12-(g.foes[0].n*12-g.foes[0].hp);
 assert(hurt(strong)>hurt(base)*1.3,'active relic changes real combat damage');
 let walker=newGame(0);walker.army=[company(walker,'Pikes',100,100,15,false)];walker.army[0].to={x:600,y:100};
 const runner=JSON.parse(JSON.stringify(walker));runner.relics15=relicBlank15();
 runner.relics15.owned['silver-horse']=1;runner.relics15.equipped.march='silver-horse';
 combat(walker,.05,()=>{});combat(runner,.05,()=>{});
 assert(runner.army[0].x>walker.army[0].x,'active relic changes actual company movement');
 strong.foes[0].n=1;strong.foes[0].hp=11;strong.army[0].cool=0;combat(strong,.05,()=>{});
 assert.equal(strong.won,1);assert.equal(strong.relics15.claimed.raid,1);assert(relicValid15(strong));
 const explorer=newGame();explorer.hero=newTraveller();explorer.hero.x=farPosts[0].x;explorer.hero.y=farPosts[0].y;
 assert.equal(visitPost(explorer),'');assert(explorer.relics15.claimed.post.includes(0));
 raidCamps(explorer);winCamp(explorer,explorer.camps[0],[],()=>{});
 assert(explorer.relics15.claimed.camp.includes(0));assert(relicValid15(explorer));
 console.log('PASS · live combat power and movement modifiers; actual victory, landmark, camp loot integration');
`,{assert,console});
