'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const root=__dirname+'/../Content/Valley/';
const load=k=>fs.readFileSync(root+k+'.js','utf8');
const actors=load('actors3d'),world=load('world3');
const phaseFns=actors.slice(actors.indexOf('function strideContact18'),actors.indexOf('function fieldActor15'));
const poseFns=world.slice(world.indexOf('const poseMemory20='),world.indexOf('function hero3('));
vm.runInNewContext([load('animation22'),load('motion21'),phaseFns,poseFns,
`
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const groundZ=(x,y)=>0;
const o={x:0,y:0,vx:22,vy:0,heading:0},scale=16.5,dt=1/60;
const world=(p,side)=>[o.x+p.feet21[side][0]*scale,o.y+p.feet21[side][1]*scale];
let phase=.07,p=poseActor20(o,'walk',phase,dt,scale,0),start=world(p,1);
for(let i=0;i<10;i++){o.x+=22*dt;phase+=22*dt/(scale*1.52);p=poseActor20(o,'walk',phase,dt,scale,0)}
assert(Math.hypot(...world(p,1).map((v,i)=>v-start[i]))<.001,'stance stays fixed while the controller moves');
o.vx=0;const before=p.feet21[1].slice();
let max=0,prev=p.feet21[1],settled=false;
for(let i=0;i<32;i++){
 p=poseActor20(o,'idle',0,dt,scale,0);
 if(p.feet21){
  for(const side of [-1,1])assert(p.feet21[side].every(Number.isFinite));
  max=Math.max(max,Math.hypot(...p.feet21[1].map((v,i)=>v-prev[i])));
  prev=p.feet21[1];
 }else {assert.equal(p.clip,'idle');settled=true;break}
}
assert(settled,'settles into a normal idle animation');
assert(max<.20,'no one-frame sliding or snapping');
assert(Math.hypot(prev[0]-.079,prev[1]-.12,prev[2]-.092)<.024,'last planted stance matches exact idle');
o.x+=1;const resumed=poseActor20(o,'walk',.04,dt,scale,0);assert.equal(resumed.clip,'walk');assert(resumed.feet21[1].every(Number.isFinite));
// Action poses override locomotion immediately; short attack/crouch keys retain authored timing.
assert.equal(poseActor20(o,'attack',.23,dt,scale,0).clip,'attack');
for(const clip of ['attack','axeAttack','bowAttack','spearAttack','loot','harvest','butcher','jump','land','stun','fall'])
 for(let t=0;t<1;t+=.037)assert(Object.values(hybridAction22(clip,t,clip==='bowAttack')).every(Number.isFinite));
console.log('PASS · flat-ground braking, anchored stance, two-foot recovery arcs, idle convergence, resume and attack transitions');
`].join('\n'),{assert,console});
