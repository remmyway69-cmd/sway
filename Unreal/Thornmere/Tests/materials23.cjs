'use strict';
// V23: verify rod caps pack genuine local UVs for growth-ring centering while
// preserving the existing material byte, geometry count, and CPU fallback.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const engine=fs.readFileSync(path.join(__dirname,'../Content/Valley/engine3.js'),'utf8');
vm.runInNewContext(engine+`\n(${check.toString()})();`,{assert,console,exportFixture:process.env.MATERIALS_CAPTURE23?exportFixture:undefined});
function check(){
 const readTags=data=>{const words=new Uint32Array(data.buffer,data.byteOffset,data.length);return Array.from({length:data.length/4},(_,i)=>words[i*4+3]>>>24)};
 const rod=()=>{M.begin();M.base(17,12,4,.56);M.rod([0,0,0],[25,0,0],3.5,0xa07749,3.1,10,20);const d=M.data();return d.slice()};
 view3.directLighting15=true;
 const gpu=rod(),gt=readTags(gpu);assert(gt.includes(20));assert(gt.includes(25));
 assert.equal(gt.filter(n=>n===25).length,10*6);
 const words=new Uint32Array(gpu.buffer);let centerUV=0;
 for(let i=0;i<gt.length;i++)if(gt[i]===25){
  const packed=words[i*4+3],u=packed&255,v=(packed>>>8)&255;
  if(u===128&&v===128)centerUV++;
  assert(Number.isFinite(gpu[i*4]+gpu[i*4+1]+gpu[i*4+2]));
 }
 assert.equal(centerUV,20,'each cap triangle contains the individual timber axis');
 view3.directLighting15=false;
 const cpu=rod();assert.equal(cpu.length,gpu.length);assert(readTags(cpu).every(n=>n===20));
 view3.directLighting15=true;M.begin();M.base();
 const face=mat=>M.smoothFace([0,0,0],[1,0,0],[0,1,0],[.5,0,.87],[0,.5,.87],[.6,.6,.53],0x8c857b,mat);
 face(8);face(23);const normals=M.data(),nk=new Uint32Array(normals.buffer,normals.byteOffset,normals.length);
 for(let i=0;i<6;i++){
  const v=nk[i*4+3];assert((v>>>24)>=32&&(v>>>24)<96);
  assert.equal((v>>>16)&1,i>=3?1:0,'smooth fur material flag');
 }
 view3.directLighting15=true;M.begin();M.base();
 const Q=(a,b,c,d,col,tag)=>{M.face(a,b,c,col,tag);M.face(a,c,d,col,tag)};
 Q([-150,-100,0],[150,-100,0],[150,100,0],[-150,100,0],0xd7c8ab,1);
 M.rod([-56,-26,10],[3,-26,10],10,0x876342,9.6,16,20);
 M.rod([-55,-8,10],[4,-8,10],9,0x9b794d,9.4,14,20);
 M.rod([-48,-17,26],[0,-17,26],8,0x997348,8,16,21);
 // Weathered roof, exposed clay-plaster wall, faux fur drapes, flower patch.
 Q([-67,22,1],[-41,22,1],[-41,22,18],[-67,22,18],0xc0a074,21);
 Q([24,-30,4],[66,-30,4],[66,-7,26],[24,-7,26],0x895c39,22);
 Q([24,-7,26],[66,-7,26],[66,15,4],[24,15,4],0x815038,22);
 M.box(46,-7,1.9,38,42,4,0xc0ae90,0,12);
 M.gem(-22,32,14,19,9,12,0xba9364,16,23);
 M.gem(10,32,13,11,10,11,0xb8b5ae,16,23);
 for(let i=0;i<5;i++){
  const x=30+i*7,y=38+Math.sin(i*2)*6;M.rod([x,y,0],[x,y,8],.4,0x557742,.2,5,6);
  for(let n=0;n<5;n++){const a=n*Math.PI*.4;M.gem(x+Math.cos(a)*2,y+Math.sin(a)*2,8.3,1.6,1.6,.72,i%2?0xffcaa0:0xcf7186,6,24)}
  M.gem(x,y,8.7,1.2,1.2,.9,0xe4b150,8,24)
 }
 const d=M.data(),tags=readTags(d);
 for(let n=20;n<=25;n++)assert(tags.includes(n),'material '+n+' present');
 if(typeof exportFixture==='function')exportFixture(d);
 console.log('PASS · all six V23 material tags, centered log cap UVs, unchanged triangle count, CPU-safe color fallback');
}
function exportFixture(data){
 const dir=process.env.MATERIALS_CAPTURE23;fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'materials.bin'),Buffer.from(data.buffer,data.byteOffset,data.byteLength));
 const earth=Buffer.alloc(2048*2048*4);for(let i=0;i<earth.length;i+=4){earth[i]=123;earth[i+1]=128;earth[i+2]=76;earth[i+3]=255}
 fs.writeFileSync(path.join(dir,'earth.raw'),earth);
 const angle=-.36,pitch=.71,width=1280,height=720;
 fs.writeFileSync(path.join(dir,'materials.json'),JSON.stringify({width,height,sceneMesh:'materials.bin',entries:[],textured:true,center:[4,3,6],camera:[Math.cos(angle),-Math.sin(angle),Math.sin(pitch),Math.cos(pitch)],street:[0,0,200,0],scale:[.012,.019],lens:[1,1],bounds:[-150,-100,300,200],extent:160,sunLean:[.724,-.322],stamp:57,wetness:0,shadowPower:1,mist:0,daylight:[1,1,1],shadowFirst:0,atmosphere18:[.15,.045,.0001,.88],actualSun18:[-.567,.252,.784],horizon18:[.73,.79,.82],zenith18:[.27,.48,.68],skyFill18:.43,season20:[1,0,0,0],textureQuality20:1}));
}
