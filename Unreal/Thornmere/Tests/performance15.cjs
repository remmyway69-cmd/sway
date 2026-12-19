'use strict';
// Regress army-size geometry budget and raw GPU mesh template transforms.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../Content/Valley/';
const src=['engine3','actors3d','world3'].map(k=>fs.readFileSync(root+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{
 assert,console,performance,s:{hero:{}},squads:new Map(),detached:[],follow:null,animClock:1,
 sx:1920,sy:1080,zoom:1.15,cam:{x:0,y:0,z:1},groundZ:()=>0,foley(){},Image:class{}
});
function verify(){
 view3.directLighting15=true;view3.yaw=0;view3.pitch=.827;orient();
 M.begin();const mesh=M.template15(()=>{M.base();M.face([1,0,0],[0,1,0],[0,0,1],0xabcdef,7)});
 assert.equal(M.count(),0);M.instance15(mesh,50,30,9,Math.PI*.5,2);
 const d=M.data(),c=new Uint32Array(d.buffer,d.byteOffset,d.length);
 assert.equal(M.count(),1);assert(Math.abs(d[0]-50)<1e-5&&Math.abs(d[1]-32)<1e-5&&Math.abs(d[2]-9)<1e-5);
 assert.equal(c[3],0x07efcdab);
 M.begin();M.append15(mesh);assert.deepEqual(Array.from(M.data()),Array.from(mesh));
 for(let clip of ['idle','walk','attack','stun','fall'])for(let kind of ['bows','pikes','redaxes']){
  M.begin();actor3D(kind,0,0,0,.4,14,clip,.37,-2,3);assert(M.count()>35&&M.count()<185);
  const g=M.data();for(let j=0;j<g.length;j+=4)assert(Number.isFinite(g[j]+g[j+1]+g[j+2]));
 }
 for(let i=0;i<68;i++){
  const u={id:i+1,x:-340+(i%9)*85,y:-260+Math.floor(i/9)*71,red:false,n:36};
  const fighters=Array.from({length:36},(_,j)=>({unit:u,index:j,x:u.x+(j%6-2.5)*7,y:u.y+(Math.floor(j/6)-2.5)*7,kind:['pikes','axes','bows'][i%3],size:14+(j%3)*.58,heading:0,stepping:true,phase:(j*.619)%1,strike:-5,hit:-5}));
  squads.set(u,{fighters})
 }
 const original=actor3D,counts=new Map();actor3D=function(...args){counts.set(args[8],(counts.get(args[8])||0)+1);return original(...args)};
 M.begin();drawSoldiers3();
 const total=[...counts.values()].reduce((a,b)=>a+b,0);
 assert.equal(total,2448,'every visible fighter retains a 3D mesh');
 assert((counts.get(-2)||0)>2000,'bounded distant pose budget');assert(M.count()<400000,'army triangle budget');
 const baseline=M.data().byteLength,triangles=M.count();
 view3.gpuInstances17=true;M.begin();drawSoldiers3();const streamed=M.data().byteLength;const groups=M.groups17();
 const transfer=streamed+groups.reduce((sum,g)=>sum+g.transforms.byteLength,0);
 assert(groups.length>0,'distant soldiers must batch');assert(M.count()<=400000&&M.count()>=triangles*.9);
 assert(transfer<baseline*.85,'instancing must substantially reduce per-frame upload');
 console.log('PASS · '+groups.length+' instanced groups; '+(100*(1-transfer/baseline)).toFixed(1)+'% less steady-state dynamic vertex upload');
 console.log('PASS · raw RGB templates, five animated far pose clips, '+total+' actual 3D fighters, '+M.count()+' triangles with full crowd in view')
}
