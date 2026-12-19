'use strict';
const assert=require('node:assert/strict'),m=require('../Content/Valley/sim.js'),p=require('../Content/Valley/progression12.js');
const fresh=m.startShire();
assert(p.progressValid12(fresh));const snap=JSON.stringify(fresh);
assert(p.progressOrder12(fresh,'hearth'));assert.equal(JSON.stringify(fresh),snap); // old save untouched on fail
fresh.battle=true;assert(p.progressOrder12(fresh,'guard'));fresh.battle=false;
const g=m.startShire();g.day=60;g.pop=96;g.mood=95;g.hall=94;g.won=7;g.campWins=5;
g.army=[{n:30,grit:60},{n:30,grit:60}];g.foes=[];
g.hero={visited:Array.from({length:10},(_,i)=>i)};
for(const k of Object.keys(g.inv))g.inv[k]=10000;
g.sites=[];let id=0;
for(const [kind,tier,count,staff] of [['home',3,6,0],['well',3,1,1],['store',3,1,1],['forge',3,1,2],['workshop',3,1,2],['tower',3,1,2],['market',3,1,2],['barracks',2,1,3]])for(let i=0;i<count;i++)g.sites.push({id:++id,k:kind,lv:tier,open:true,staff,build:0});
g.forts=Array.from({length:8},()=>({hp:100,build:0}));
g.npcOrders={0:7,1:8,2:9,3:10,4:11};g.npcWildOrders={7:'hunt',8:'fish',9:'fish'};g.wildlife={totals:{hunts:36,catches:25,meat:80,fish:80}};
g.roads12=Array.from({length:9},(_,i)=>({kind:i<4?'paved':'track',x:0,y:i*40,x2:180,y2:i*40,work:0}));
g.progress12={v:1,ranks:[0,0,0,0,0],lastDay:59,days:59,healthy:55,industry:45,guarded:45,lastWildFood:159};
assert(p.progressValid12(g));assert(!p.progressValid12(g,{...g.progress12,ranks:[4,0,0,0,0]}));
const score=g.realm.score;
for(const a of p.ACCORDS12)for(let r=0;r<3;r++){
 for(const [label,have,need] of p.progressRequirements12(g,a.id))assert(have>=need,label);
 let before={...g.inv};assert.equal(p.progressOrder12(g,a.id),'');
 for(const [k,n] of Object.entries(a.cost[r]))assert.equal(g.inv[k],before[k]-n);
}
assert.equal(p.progressRenown12(g),875);assert.equal(g.realm.score-score,875);
const maxed=JSON.stringify(g);assert(p.progressOrder12(g,'hearth'));assert.equal(JSON.stringify(g),maxed);
for(const k of Object.keys(g.inv))g.inv[k]=100;
g.wildlife.totals.fish+=10;
p.progressDawn12(g);assert.equal(g.inv.food,123);assert.equal(g.inv.gold,124);assert.equal(g.inv.wood,106);assert.equal(g.inv.stone,103);assert.equal(g.inv.iron,102);assert.equal(g.inv.gear,102);assert.equal(g.hall,98);assert.equal(g.army[0].grit,68);
const once=JSON.stringify(g);p.progressDawn12(g);assert.equal(JSON.stringify(g),once);
assert(p.progressPanel12(g).includes('Grand accord'));assert(p.progressProsperity12(g)<=100);
console.log('PASS · 15 estate accords: validated conditions/costs, unlocks and renown, once-per-dawn economic/defensive perks, old-save compatibility');
