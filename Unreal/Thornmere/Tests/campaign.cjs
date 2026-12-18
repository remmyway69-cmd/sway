'use strict';
const assert = require('node:assert/strict');
const m = require('../Content/Valley/sim.js');
function ticks(s,n){for(let i=0;i<n;i++)m.step(s,.05)}
function start(level=1){let s=m.newGame(level);m.assign(s);return s}
function establish(s){
 for(let [k,x,y] of [['home',1160,1040],['store',1200,1200],['forge',1430,1270],['shrine',1230,620]])assert.equal(m.build(s,k,x,y),'');
 ticks(s,820);assert.equal(m.muster(s,'Pikes'),'');ticks(s,70);
 assert.equal(m.build(s,'tower',1800,897),'');ticks(s,1410);
 assert.equal(m.build(s,'tower',1840,1030),'')
}
let s=start();
const startInv=JSON.stringify(s.inv);
assert(m.build(s,'home',1450,914));assert(m.build(s,'wood',2001,930));assert(m.build(s,'pit',400,200));
assert.equal(JSON.stringify(s.inv),startInv);
establish(s);assert(s.foes.length);assert.equal(m.season(s),1);
let restore=JSON.parse(JSON.stringify(s));
ticks(s,5900);ticks(restore,5900);assert.deepEqual(s,restore);
assert(s.victory);assert.equal(s.stage,6);assert.equal(s.won,3);assert.equal(s.day,42);
console.log('PASS · Steward campaign through winter, 3 raids, 6 tasks, saved battle replay');
s=start(0);ticks(s,8000);assert.equal(s.raid,0);
s=start(2);ticks(s,4000);assert(s.over);
s=start(1);s.ration=0;s.tax=2;ticks(s,2400);assert(s.mood<30);
console.log('PASS · Peaceful, Iron oath, tax and ration consequences');
s=start();const price=s.inv.gold;assert.equal(m.trade(s,'wood',true),'');assert.equal(m.trade(s,'wood',false),'');assert(s.inv.gold<price);assert.equal(m.reply(s,0),'');assert(m.reply(s,1));assert.equal(s.decree,1);
let limit=m.beds(s);assert.equal(m.upgrade(s,s.sites[1]),'');assert.equal(m.beds(s),limit+6);
assert(m.upgrade(s,s.sites[1]));assert(m.muster(s,'Bows'));
console.log('PASS · market spread, petition lock, housing, recruitment requirements');
for(let y of [50,420,730,934,1190,1530,1850])for(let dir of [0,1]){
 let a={x:dir?2580:1450,y},b={x:dir?1450:2580,y};
 for(let i=0;i<2300;i++){m.walk(a,b,1.9);assert(!m.wet(a.x,a.y)||m.bridge(a.y))}
 assert(Math.hypot(a.x-b.x,a.y-b.y)<2);
}
console.log('PASS · 14 crossings, both directions, staying on bridges');
s=m.pitchedBattle();assert.equal([...s.army,...s.foes].reduce((n,u)=>n+u.n,0),272);ticks(s,2300);assert(s.victory);assert(!s.foes.length);assert(s.loss>0);
console.log('PASS · standalone 272-soldier battle, casualties and victory');
