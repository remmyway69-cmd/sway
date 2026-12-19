'use strict';
// Original terrain height/road assertions remain in terrain12 and roads17.
// This suite bounds geometry, anchors flora in world coordinates, and checks
// material tags on authentic meshes without requiring a browser GL context.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../Content/Valley/';
const src=['terrain3','engine3'].map(k=>fs.readFileSync(root+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{
 assert,console,performance,Image:class{},s:{},cam:{x:500,y:500,z:1},
 sx:1920,sy:1080,zoom:1.4,terrain:0,animClock:3.25,W:3040,H:1940,
 borderland:{left:0,right:2000,top:0,bottom:2000,width:2000,height:2000},
 clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),rng:seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),
 dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),wet:()=>false,roadClear12:(_,x)=>x>460&&x<540,treeQuery:()=>[],
 river:()=>-2000,windAt:(x,y)=>.9+.4*Math.sin(x*.01+y*.008),sky:{dx:1,dy:.2}
});
function verify(){
 groundZ=()=>2;fieldQuery=()=>[];
 const clear=()=>false;
 for(let y=60;y<800;y+=22)for(let x=160;x<900;x+=22){
  const c=meadowCell18(x,y,22,clear);
  if(c){assert(c.A<=x+22&&c.A>=x&&c.B>=y&&c.B<=y+22);assert(c.A<=460||c.A>=540,'road footprint remains clear');assert.strictEqual(c,meadowCell18(x,y,22,clear))}
  assert.equal(grassCommunity18(x,y),grassCommunity18(x,y));
 }
 const color=0x878374;M.begin();view3.directLighting15=true;
 naturalRock18(500,500,2,22,13,18,color,2,1,12);
 let data=M.data(),packed=new Uint32Array(data.buffer,data.byteOffset,data.length);
 assert.equal(M.count(),40);
 for(let i=0;i<data.length;i+=4){assert(Number.isFinite(data[i]+data[i+1]+data[i+2]));assert.equal(packed[i+3]>>>24,18)}
 for(const soft of [false,true]){
  view3.software=soft;view3.directLighting15=!soft;view3.gpuInstances17=!soft;
  view3.yaw=0;view3.pitch=.827;orient();M.begin();
  const stats=drawMeadow18(800,clear),tri=M.count();M.data();
  assert(stats.patches>0&&tri>0);
  assert(tri<=(soft?4600:48000));
  if(!soft)assert(M.groups17().length>0,'same vegetation patches use instance buffers');
  console.log('PASS · '+(soft?'software':'GPU')+' meadow preserves bounded geometry ('+tri+' triangles, '+stats.patches+' visible candidates)')
 }
}
