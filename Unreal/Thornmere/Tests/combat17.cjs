'use strict';
const assert=require('node:assert/strict'),t=require('../Content/Valley/combat17.js');
const a={id:1,type:'Pikes',x:0,y:0,n:12,grit:100,hp:0},b={id:2,type:'Axes',x:40,y:0,n:12,grit:100,hp:0,red:true};
const g={clock:10,day:6,weather:'Rain',army:[a],foes:[b],hero:{x:0,y:0,heading:0,energy:100},inv:{wood:100,iron:100,gear:100,food:100,gold:100},sites:[{k:'hall',x:0,y:0}]};
for(const type of ['fire','frost','venom','storm']){
 assert.equal(t.equip(g,a,type),'');assert.equal(a.charges17,10);
 assert(t.resolve(g,a,b,20,{},()=>0)>20);
 assert.equal(a.charges17,9);assert(t.state(g).events[0].kind==='Critical');assert(a.xp17>0)
}
assert.equal(t.resolve(g,a,b,20,{},()=>.999),0);
assert.equal(t.guard(g,g.hero),'');assert.equal(t.defend(g,g.hero,b,30),0);assert(g.hero.counter17>g.clock);
g.clock+=3;assert.equal(t.guard(g,g.hero),'');g.clock+=.6;assert.equal(t.defend(g,g.hero,b,30),10);
assert.equal(t.repair(g,a),'');assert.equal(a.wear17,0);assert.equal(t.setRole(g,a,'medic'),'');assert(t.pace(a)<1);
const arch={type:'Bows',x:0,y:0};for(let i=0;i<9;i++)assert(t.ammo(g,arch));assert.equal(arch.ammo17,7);arch.x=1500;arch.ammo17=0;assert(!t.ammo(g,arch));
let fresh=Array.from({length:5},(_,i)=>({...b,id:20+i}));g.foes=fresh.slice();t.stage(g,fresh);assert.equal(g.foes.length,3);
g.clock+=12;t.tickWaves(g,()=> 'east',()=>{});assert.equal(g.foes.length,5);assert.equal(t.state(g).waves.length,0);
for(let i=0;i<150;i++)t.record(g,a,b,'Hit',12);assert.equal(t.state(g).events.length,120);
let hazards=0;t.update(g,1,()=>hazards++,()=>{});assert(t.state(g).hazards.length===1);
console.log('PASS · all four elements, finite charges, critical/miss/XP, timed block/parry, repairs and specialist restrictions, ammunition supply range, staged reinforcements, bounded combat log and weather hazard.')
