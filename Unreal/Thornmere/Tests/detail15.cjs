'use strict';
const assert=require('node:assert/strict'),detail=require('../Content/Valley/detail15');
const keys=['home','wood','farm','mill','pit','forge','store','market','shrine','tower','barracks','well','inn','workshop','towncentre','hall','stonewall','gate'];
let total=0,min=Infinity,max=0;
const seed=o=>({id:107,x:15,y:28,lv:1,...o});
function object(k,lv){return seed({ lv,...(['stonewall','gate'].includes(k)?{kind:k,hp:300}:{k})})}
for(const k of keys)for(let lv=1;lv<=3;lv++){
 const a=detail.mesh(object(k,lv)),b=detail.mesh(object(k,lv));assert.deepEqual(a,b,'stable detail geometry across frames');
 assert(a.length>40&&a.length<10000,'substantial bounded detail mesh');
 let useful=0;const colors=new Set(),materials=new Set();
 for(const [A,B,C,col,mat] of a){
  for(const vec of [A,B,C])assert(vec.length===3&&vec.every(Number.isFinite),'finite triangles');
  const u=B.map((v,i)=>v-A[i]),v=C.map((v,i)=>v-A[i]);let cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(Math.hypot(...cross)>.00001)useful++;
  assert(col>=0&&col<=0xffffff&&mat>=0&&mat<16);colors.add(col);materials.add(mat)
 }
 assert(useful/a.length>.98,'avoid degenerate geometry');assert(colors.size>2&&materials.size>0,'material/color detail');
 total+=a.length;min=Math.min(min,a.length);max=Math.max(max,a.length)
}
const map={sites:[seed({id:99,k:'home',x:10,y:10,rot:1,lv:3}),seed({id:102,k:'farm',x:0,y:115}),seed({id:2,k:'hall',x:0,y:20,build:1.3}),seed({id:3,k:'home',x:1000,y:0}),seed({id:4,k:'home',x:26,y:32,breaking:2.0})],forts:[seed({id:6,kind:'stonewall',x:35,y:50,hp:28})]};
let calls=0,bases=[];const M={base(...args){bases.push(args)},face(){calls++}};
const result=detail.draw(map,M,[0,0],()=>true,()=>18,5500,190);assert(result.count<=5500&&result.drawn>=1&&calls===result.count);assert(bases[0][3]===Math.PI*.5&&bases[0][4]===1.12);
assert(detail.candidates(map,[0,0],()=>true,190).length===2,'only nearby complete, intact assets');
for(let i=0;i<90;i++)detail.cached(seed({id:i,k:'home',x:i}));assert(detail.cacheSize()<=72&&detail.cacheTriangles()<=96000,'bounded resident mesh cache');
console.log('PASS V15 close-up detail: '+keys.length+' asset categories, 3 tiers, '+total.toLocaleString()+' validated local triangles ('+min+'–'+max+' each), deterministic, proper base transforms, intact close assets only, frustum and budget limits; '+detail.cacheTriangles()+' cached triangles.');
