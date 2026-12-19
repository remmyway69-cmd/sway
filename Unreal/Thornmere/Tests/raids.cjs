'use strict';
const assert=require('node:assert/strict'),m=require('../Content/Valley/sim.js'),archive=require('../Content/Valley/archive.js');
const ticks=(s,n,fn=()=>{})=>{for(let j=0;j<n;j++){m.step(s,.05);fn(s)}};
let legacy=m.startShire(0,0),s=archive.unpack(archive.pack(legacy)),camps=m.raidCamps(s);
assert.equal(camps.length,40);assert.equal(new Set(camps.map(c=>c.region)).size,25);
assert.deepEqual(camps,m.raidCamps(m.startShire(0,0)));
for(const c of camps){assert.equal(m.regionId(c.x,c.y),c.region);assert(!m.wet(c.x,c.y))}
assert.equal(m.borderland.width,15200);assert.equal(m.borderland.height,9700);
assert.equal(s.foes.length,0);assert.equal(m.raidCamps(m.pitchedBattle()).length,0);
const chosen=camps[11],army=s.army[0],initialFood=s.inv.food,price=m.campRaidCost(s,chosen,army).food;
assert(m.orderCampRaid(s,999,army.id));assert(m.orderCampRaid(s,11,999));
assert.equal(m.orderCampRaid(s,chosen.id,army.id),'');assert.equal(s.inv.food,initialFood-price);
assert.equal(m.orderCampRaid(s,chosen.id,army.id),'');assert.equal(s.inv.food,initialFood-price);
assert.equal(chosen.state,'march');assert.equal(s.foes.length,0);
ticks(s,20);
assert.equal(m.recallCampRaid(s,army.id),'');ticks(s,1);assert.equal(chosen.state,'open');
assert.equal(m.orderCampRaid(s,chosen.id,army.id),'');
let madeContact=false,campSnapshot;
for(let i=0;i<1500&&chosen.state!=='captured';i++){
 ticks(s,1);
 if(chosen.state==='siege'&&!madeContact){madeContact=true;campSnapshot=archive.unpack(archive.pack(s))}
}
assert(madeContact);assert.equal(chosen.state,'captured');assert.equal(s.campWins,1);
assert.equal(s.won,0,'offensive victories must not count as repelled invasions');
assert(s.awards.includes('Breaker of camps'));assert.equal(s.army[0].veteran,1);
assert.equal(m.campRaidStrength(s,chosen),0);assert(m.orderCampRaid(s,chosen.id,s.army[0].id));
assert.deepEqual(archive.unpack(archive.pack(s)),s);
for(let i=0;i<1500&&campSnapshot.camps[11].state!=='captured';i++)ticks(campSnapshot,1);
assert.deepEqual(campSnapshot,s);
const illegal=archive.unpack(archive.pack(s));illegal.camps[11].reward.gold=99999;
assert.throws(()=>archive.unpack(archive.pack(illegal)),/Invalid campaign/);
console.log('PASS · 40 deterministic camps across 25 districts, dispatch and recall, real combat, no duplicate rewards, portable expedition replay');

s=m.startShire(0,0);camps=m.raidCamps(s);
for(const [k,x,y] of [['home',1160,1040],['store',1200,1200],['forge',1430,1270],['shrine',1230,620]])assert.equal(m.build(s,k,x,y),'');
ticks(s,820);assert.equal(m.muster(s,'Pikes'),'');ticks(s,100);
for(const k of ['farm','mill'])assert.equal(m.upgrade(s,s.sites.find(b=>b.k===k)),'');
assert.equal(m.build(s,'barracks',1020,1250),'');assert.equal(m.build(s,'home',1070,1140),'');ticks(s,620);
assert.equal(m.muster(s,'Bows'),'');const distant=camps[30];
assert(distant.x>2*m.W);assert(m.blocked(s,'home',distant.x+200,distant.y));
for(const unit of s.army)assert.equal(m.orderCampRaid(s,distant.id,unit.id),'');
for(let i=0;i<4200&&distant.state!=='captured';i++)ticks(s,1,s=>{
 for(const unit of s.army)assert(!m.wet(unit.x,unit.y)||m.bridge(unit.y),'Expedition must pass through a ford');
});
assert.equal(distant.state,'captured');assert.equal(s.campWins,1);assert.equal(s.won,0);assert(s.army.length);assert(!s.over);
assert.equal(m.build(s,'home',distant.x+200,distant.y),'');
assert.deepEqual(archive.unpack(archive.pack(s)),s);
console.log('PASS · earned and marched three companies into the outer coast, crossed a ford, seized a fortified camp and founded a new settlement');
