'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const dir=__dirname+'/../Content/Valley/';
const files=['sim','engine3','architecture','detail15'].map(k=>fs.readFileSync(dir+k+'.js','utf8')).join('\n');
vm.runInNewContext(files+'\n('+verify.toString()+')()', {assert,console});
function verify(){
 view3.directLighting15=true;
 const samples=new Map();
 for(let id=1;id<=150;id++){
  const design=buildingDesign18({k:'home',id,skin:id%5,lv:1});
  if(!samples.has(design.variant))samples.set(design.variant,{id,skin:id%5});
 }
 assert.equal(samples.size,5,'five deterministic distinct hall house design families');
 const variants=[];
 function capture(o,p,detail,t=1){
  M.begin();building3D(o,1.3,p,detail,t);
  const data=M.data(),ints=new Uint32Array(data.buffer,data.byteOffset,data.length);
  const mat=new Set(),height=[];
  for(let j=0;j<data.length;j+=4){
   assert(Number.isFinite(data[j])&&Number.isFinite(data[j+1])&&Number.isFinite(data[j+2]));
   mat.add(ints[j+3]>>>24);
   height.push(data[j+2])
  }
  return {mat,count:M.count(),max:Math.max(...height),data:Array.from(data)};
 }
 for(const [v,s] of samples){
  const o={...s,k:'home',x:100,y:100,lv:1},design=buildingDesign18(o);
  assert.deepEqual(design,buildingDesign18(o),'stable geometry seed');
  for(const p of [.21,.46,.67,.83,1])for(const d of [0,1,2]){
   const a=capture(o,p,d);
   assert(a.count>0&&a.count<(d===2?4800:d===1?2600:1500),'bounded home structural geometry');
   if(p===1){
    assert(a.mat.has(design.thatch?19:design.cedar?22:14),'roof surface has correct thatch or tile material');
    assert(a.mat.has(11)&&a.mat.has(design.logWall?20:12)&&a.mat.has(13),'timber, plaster and real stone');
    if(d===0)variants.push([a.max,a.count,...a.data.filter((n,i)=>i%4===2).slice(0,160)]);
   }
  }
  const near={...o,lv:2,rot:0},a=capture(near,1,2,0),b=capture(near,1,2,10);
  assert.deepEqual(a,b,'complete static houses do not rebuild every animation tick');
  // Construction still respects the exact existing local plot dimensions;
  // rotation is a continuous transform, not a separate geometry variant.
  const c=capture({...near,rot:1},1,2,10);
  assert.equal(a.count,c.count);
  for(let j=0;j<a.data.length;j+=4){
   const x=near.x+(near.y-a.data[j+1]),y=near.y+(a.data[j]-near.x);
   assert(Math.abs(x-c.data[j])<.002&&Math.abs(y-c.data[j+1])<.002&&Math.abs(a.data[j+2]-c.data[j+2])<.002,'exact rotation across mesh and plot access');
  }
 }
 assert.equal(new Set(variants.map(JSON.stringify)).size,5,'five silhouettes even at strategy LOD');
 console.log('PASS V18 · five stable hall-house variants, distinct roof materials and silhouettes at far detail, finite construction phases/LOD, correct quarter-turn geometry, stable near cache')
}
