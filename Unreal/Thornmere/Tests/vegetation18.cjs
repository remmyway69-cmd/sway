// Original foliage geometry regression suite; no WebGL required.
// Tests the exact models and material UVs that are fed into the GPU.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../Content/Valley/forest3.js'),'utf8');
const state={q:1};
let mesh=[],pose=[0,0,0,0,1],templateCount=0;
const transform=p=>[pose[0]+pose[4]*(p[0]*Math.cos(pose[3])-p[1]*Math.sin(pose[3])),
 pose[1]+pose[4]*(p[0]*Math.sin(pose[3])+p[1]*Math.cos(pose[3])),pose[2]+pose[4]*p[2]];
const M={
 base:(x=0,y=0,z=0,yaw=0,scale=1)=>pose=[x,y,z,yaw,scale],
 face:(a,b,c,color,material)=>mesh.push({kind:'face',material,points:[a,b,c].map(transform),tri:1}),
 rod:(a,b,r,color,end,n,material)=>mesh.push({kind:'rod',material,points:[a,b].map(transform),tri:4*n}),
 uvFace:(a,b,c,ua,ub,uc,shade,material)=>mesh.push({kind:'uv',material,points:[a,b,c].map(transform),uv:[ua,ub,uc],shade,tri:1}),
 template15(fn){templateCount++;let old=mesh;mesh=[];fn();let result=mesh;mesh=old;return Object.assign(result,{byteLength:result.reduce((n,v)=>n+v.tri*3*16,0)})},
 append15(m){mesh.push(...m)},instance15(m,x,y,z,a,s){mesh.push(...m.map(v=>({...v,points:v.points.map(p=>[x+s*(p[0]*Math.cos(a)-p[1]*Math.sin(a)),y+s*(p[0]*Math.sin(a)+p[1]*Math.cos(a)),z+s*p[2]])})))}
};
const ctx={M,view3:{cutout18:true,directLighting15:true,gpuInstances17:true},s:{},season:()=>state.q,Math,console};
vm.createContext(ctx);
vm.runInContext(source+'\nthis.api={tree3D,woodland3,shrub18,forestHash18,forestYaw18,forestSeed18};',ctx);
const {woodland3,tree3D,shrub18}=ctx.api;
function run(type,lod,season,fall=0){
 state.q=season;mesh=[];
 woodland3({x:100,y:100,s:137,tree:type},15,lod,2,fall,.7);
 assert(mesh.length);
 for(const p of mesh.flatMap(v=>v.points))assert(p.every(Number.isFinite),'finite local/world coordinates');
 const uv=mesh.filter(v=>v.kind==='uv'),rods=mesh.filter(v=>v.kind==='rod');
 assert(rods.length>=1,'rooted trunk is always actual geometry');
 for(const v of uv){
  assert(v.uv.every(p=>p.every(n=>n===0||n===1)),'valid atlas corner UVs');
  assert(v.shade>=season*64&&v.shade<season*64+64,'8-bit seasonal shade');
  assert.equal(v.material,type===14?17:16);
  const [a,b,c]=v.points,u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]);
  assert(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])>.000001,'nondegenerate textured sprig');
 }
 return {uv:uv.length,core:mesh.filter(v=>v.kind==='face'&&v.material===4).length,tri:mesh.reduce((n,v)=>n+v.tri,0),height:Math.max(...mesh.flatMap(v=>v.points.map(p=>p[2])))};
}
for(const type of [14,15,16]){
 for(const q of [0,1,2,3]){
  const levels=[-2,-1,0,1,2].map(l=>run(type,l,q));
  if(q===3&&type!==14)assert(levels.every(l=>l.uv===0),'winter deciduous canopy is leafless');
  else {
   assert(levels.every(l=>l.uv>=12),'multiple leaf/needle planes at every LOD');
   assert(levels.every(l=>l.core>=24),'continuous/lobed inner canopy backs the alpha fronds');
   assert(levels[0].uv<levels[4].uv,'near crown has finer and more numerous foliage');
  }
  assert(levels[0].tri<240,'ultra tree triangle limit');
  assert(levels[1].tri<280,'distant tree triangle limit');
  assert(levels[2].tri<500,'mid tree triangle limit');
  assert(levels[4].tri<3400,'near tree triangle limit');
  console.log(`type ${type} season ${q}: ${levels.map(l=>l.uv+' leaf tris/'+l.tri+' total').join(' | ')}`);
 }
 const standing=run(type,2,1),fallen=run(type,2,1,1);
 assert(fallen.height<standing.height*.69,'falling crown and branches move as a tree');
}
// Cutout asset load invalidates both the shared species cache and near model cache.
state.q=1;
const o={x:927,y:161,s:112,tree:16};
ctx.view3.cutout18=false;
mesh=[];tree3D(o,0,-1,2);assert(!mesh.some(v=>v.kind==='uv'));
const templates=templateCount;
ctx.view3.cutout18=true;
mesh=[];tree3D(o,0,-1,2);assert(mesh.some(v=>v.kind==='uv'));assert.equal(templateCount,templates+1);
ctx.view3.cutout18=false;
mesh=[];tree3D(o,0,1,2);assert(!mesh.some(v=>v.kind==='uv'));
ctx.view3.cutout18=true;
mesh=[];tree3D(o,0,1,2);assert(mesh.some(v=>v.kind==='uv'));
const shrubs={x:1,y:2,s:32};
mesh=[];assert.equal(shrub18(shrubs,0,2,1),true);assert(mesh.filter(v=>v.kind==='uv').length>=20);
state.q=3;mesh=[];assert.equal(shrub18(shrubs,0,0,1),true);assert(!mesh.some(v=>v.kind==='uv'));
ctx.view3.cutout18=false;assert.equal(shrub18(shrubs,0,2,1),false);
console.log('PASS: canopy, instanced LOD/cache invalidation, atlas UV, seasonal branches, felling and shrub geometry');
