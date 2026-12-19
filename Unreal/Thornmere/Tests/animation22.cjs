'use strict';
const assert=require('node:assert/strict');
const {sample22,animTracks22,hybridAction22,hybridGait22,hybridSwing22,simPose22,springStep22}=require('../Content/Valley/animation22.js');
for(const k of Object.keys(animTracks22))for(let t=0;t<=1;t+=.01)assert(Number.isFinite(sample22(animTracks22[k],t)));
assert(hybridAction22('bowAttack',.61,true).wind>.99);
assert(hybridAction22('bowAttack',.64,true).strike>.99);
assert(hybridAction22('spearAttack',.55,false,false,true).strike>.99);
assert.equal(hybridAction22('fall',1).crash,1);
assert.equal(hybridSwing22(.2,.55),0);assert(hybridSwing22(.75,.55)>.95);
assert.deepEqual(hybridGait22(0,.6),hybridGait22(1,.6));
const p={x:0,v:0},q={x:0,v:0};for(let i=0;i<120;i++){springStep22(p,.1,105,17,1/120,.14);springStep22(q,.1,105,17,1/120,.14)}
assert.deepEqual(p,q);assert(Math.abs(p.x-.1)<.01);
let a={x:0,y:0},m={};simPose22(a,m,{clip:'idle',phase:0},16,0,1/60);a.x=.8;
let v=simPose22(a,m,{clip:'walk',phase:.2},16,0,1/60);assert(v.leanX>0);assert(!a.spring22);
a.x=1000;v=simPose22(a,m,{clip:'idle',phase:0},16,0,1/60);assert.equal(v.leanX,0);
console.log('PASS · authored action contacts, gait seams, planted stance, render-only physical springs and teleport safety');
