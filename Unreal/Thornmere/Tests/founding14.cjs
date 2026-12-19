'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const m=require('../Content/Valley/sim.js'),roads=require('../Content/Valley/roads12.js'),{pack,unpack}=require('../Content/Valley/archive.js');
let g=m.foundEstate14(m.startShire(0,1));assert.equal(g.pop,8);assert.equal(g.sites.length,4);assert.equal(g.army.length,0);assert.equal(m.beds(g),12);assert(g.inv.wood<40&&g.inv.gear===0);
g.day=3;m.foundingArrival14(g);assert.equal(g.pop,8);
g.day=4;m.foundingArrival14(g);assert.equal(g.pop,10);assert.equal(g.founding14.nextDay,7);
m.foundingArrival14(g);assert.equal(g.pop,10);g.day=7;g.inv.food=0;m.foundingArrival14(g);assert.equal(g.pop,10);assert.equal(g.founding14.nextDay,8);
g.day=8;g.inv.food=24;m.foundingArrival14(g);assert.equal(g.pop,12);g.day=11;m.foundingArrival14(g);assert.equal(g.pop,12);assert.equal(m.foundingCondition14(g),'Build housing');
assert.deepEqual(unpack(pack(g)),g);assert.equal(m.foundingRaid14(g),false);g.day=40;assert(m.foundingRaid14(g));
console.log('PASS · eight-settler founding start, timed arrivals, food/housing gating, early raid grace and persistent schedule');
const p={kind:'track',x:0,y:0,x2:200,y2:0,cx:100,cy:120};
assert(roads.roadLength12(p)>200);assert(roads.roadDistance12(100,60,p)<.1);assert(roads.roadDistance12(100,0,p)>40);
let game=m.startShire();game.inv.wood=110;game.inv.stone=110;
// Find an unoccupied bend connected to the actual starting village.
let chosen=null;
outer: for(let y=1170;y<1530;y+=30)for(let x=990;x<1450;x+=30){
 const a={x,y},b={x:x+180,y:y+110},c={x:x+40,y:y+130};
 const q=roads.quoteRoad12(game,'track',a,b,false,c);if(q.ok){chosen={a,b,c,q};break outer}
}
assert(chosen,'valid curved road near starter settlement');const {a,b,c,q}=chosen,wood=game.inv.wood;
assert.equal(roads.placeRoad12(game,'track',a,b,false,c),'');assert.equal(game.inv.wood,wood-q.price.wood);
const r=game.roads12[0];assert(roads.roadCurve14(r));assert.deepEqual(unpack(pack(game)),game);
const mid=roads.roadAt14(r,.5);assert(roads.roadDistance12(mid.x,mid.y,r)<.4);r.work=0;
assert.equal(roads.roadSurface12(game,mid.x,mid.y),'track');
assert.equal(roads.removeRoad12(game,r.id),'');assert.equal(roads.roadSurface12(game,mid.x,mid.y),'');
const pieces=m.fortPlan14('wall',{x:1110,y:1270},{x:1450,y:1370},false,{x:1290,y:1260});
assert(pieces.length>=5&&pieces.some(f=>Math.abs(f.yaw14)>.1));assert(pieces.every(f=>Number.isFinite(f.yaw14)));
const gate=m.fortPlan14('gate',{x:1000,y:1000},{x:1060,y:1060})[0];assert(Math.abs(gate.yaw14-Math.PI/4)<1e-7);
assert.equal(m.wallGap({x:gate.x+15,y:gate.y+15},gate),0);assert(m.wallGap({x:gate.x+15,y:gate.y-15},gate)>10);
let found=false;
outer2:for(let y=1180;y<1530;y+=30)for(let x=930;x<1560;x+=30){
 let walls=m.fortPlan14('wall',{x,y},{x:x+180,y:y+80},false,{x:x+85,y:y+20});if(!m.quoteWorks(game,walls)){assert.equal(m.erect(game,walls),'');found=true;break outer2}
}
assert(found,'a gentle curved wall batch must place');assert.deepEqual(unpack(pack(game)),game);
console.log('PASS · curved road arc length, actual terrain-speed footprint, atomic construction, removal and save; connected angled wall batches and precise gate footprint');
