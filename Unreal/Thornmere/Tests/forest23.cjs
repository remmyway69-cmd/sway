'use strict';
// Actual engine vertex stream, not a geometry mock. The test verifies shared
// midrange tree and shrub templates, season geometry, LOD density and wind.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../Content/Valley/';
vm.runInNewContext(
 fs.readFileSync(root+'engine3.js','utf8')+'\n'+fs.readFileSync(root+'forest3.js','utf8')+'\n('+run.toString()+')()',
 {assert,console,Math,performance,s:{},season:()=>1,Image:class{},sky:{t:1.1,dx:.8,dy:.3,wind:1,season20:[0,1,0,0]},windAt:()=>1.1});
function run(){
 view3.directLighting15=true;view3.cutout18=true;view3.detailBudget20=1;
 const trees=Array.from({length:648},(_,i)=>({x:107+(i%27)*51.7,y:207+Math.floor(i/27)*61.2,s:100+i%33,tree:14+i%3,lod:[-1,0,1][Math.floor(i/3)%3]}));
 assert(trees.some(o=>o.lod===1));
 const shrubs=Array.from({length:108},(_,i)=>({x:145+(i%18)*81,y:345+Math.floor(i/18)*82,s:24+i%9,pic:13}));
 function render(grouped,clock){
  sky.t=clock;view3.gpuInstances17=grouped;M.begin();
  for(const o of trees)tree3D(o,12,o.lod,clock);
  for(const o of shrubs)assert(shrub18(o,12,0,clock));
  const tris=M.count(),stream=M.data(),groups=M.groups17();
  const bytes=stream.byteLength+groups.reduce((n,q)=>n+q.transforms.byteLength,0);
  return {tris,bytes,groups,stream:stream.slice()}
 }
 const baseline=render(false,1.1),shared=render(true,1.1);
 assert(shared.groups.length>12,'large strategic view batches both trees and shrubs');
 assert(shared.tris>=baseline.tris*.85,'shared LOD retains volumetric geometry');
 assert(shared.tris<=baseline.tris*1.12,'shared LOD does not duplicate geometry');
 assert(shared.bytes<baseline.bytes*.20,'far and medium sharing cuts dynamic upload by 80%+');
 assert(shared.groups.reduce((a,v)=>a+v.transforms.length/6,0)>=600,'at least 600 objects instanced');
 const next=render(true,1.35);
 assert(Math.abs(next.tris-shared.tris)<shared.tris*.001,'wind preserves topology; only near-vertical rod end cap optimization may change');
 const t=trees.find(o=>o.lod===1),capture=clock=>{sky.t=clock;M.begin();tree3D(t,12,1,clock);return M.data().slice()};
 const a=capture(1.1),b=capture(1.35);
 assert(a.some((n,i)=>i%4!==3&&Math.abs(n-b[i])>.005),'medium canopy really bends as the quantized wind rotates');
 assert(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<.05,'wind keeps the first trunk point rooted');
 const tree={x:125,y:310,s:125,tree:15},matCount=mat=>{
  const data=M.data(),c=new Uint32Array(data.buffer,data.byteOffset,data.length);let n=0;
  for(let i=3;i<c.length;i+=4)if((c[i]>>>24)===mat)n++;
  return n;
 };
 view3.gpuInstances17=false;
 M.begin();woodland3(tree,5,1,0,0,0);assert(matCount(16)>0,'summer oak leaves');
 sky.season20=[0,0,0,1];
 M.begin();woodland3(tree,5,1,0,0,0);assert.equal(matCount(16),0);assert.equal(matCount(4),0);assert(matCount(5)>100,'winter oak still has actual branching bark');
 M.begin();woodland3({...tree,tree:14},5,1,0,0,0);assert(matCount(17)>0,'winter conifer retains its needles');
 M.begin();shrub18({x:40,y:50,s:35},0,1,0);assert.equal(matCount(16),0);assert(matCount(5)>0,'winter shrub has multiple stems');
 sky.season20=[1,0,0,0];M.begin();shrub18({x:40,y:50,s:35},0,1,0);assert(matCount(16)>0&&matCount(4)>0,'shrubs have layered opaque volume and genuine leaf silhouette');
 console.log('PASS · '+shared.groups.length+' shared forest groups, '+(100*(1-shared.bytes/baseline.bytes)).toFixed(2)+'% less dynamic geometry upload · '+shared.tris+' fully rendered triangles, including hundreds of medium-detail canopies.');
}
