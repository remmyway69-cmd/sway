'use strict';
// Asset and packed UV regressions. The renderer's actual GLES checks also
// render production shaders with streamed and instanced meshes in both passes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'../Content/Valley');
const engine=fs.readFileSync(path.join(root,'engine3.js'),'utf8');
const atlas=fs.readFileSync(path.join(root,'material18.webp'));
assert.equal(atlas.toString('ascii',0,4),'RIFF');
assert.equal(atlas.toString('ascii',8,12),'WEBP');
assert.equal(atlas.toString('ascii',12,16),'VP8X','extended WebP header carries real alpha');
const width=atlas.readUIntLE(24,3)+1,height=atlas.readUIntLE(27,3)+1;
assert.equal(width,1536);assert.equal(height,1536);
assert(atlas[20]&16,'WebP atlas must have an alpha plane');
assert(atlas.byteLength<2*1024*1024,'keep the generated atlas within compact browser asset budget');
vm.runInNewContext(engine+'\n('+verify.toString()+')()',{
 assert,console,Math,performance,Image:class{},s:{hero:{}},cam:{x:0,y:0,z:1},groundZ:()=>0
});
function verify(){
 view3.directLighting15=true;view3.cutout18=true;
 assert.equal(typeof M.uvFace,'function','explicit local UV mesh builder');
 const make=(mat=16)=>{M.base();M.uvFace([1,0,0],[0,2,0],[0,0,3],[0,0],[1,0],[0,1],211,mat)};
 M.begin();const template=M.template15(()=>make(16));
 assert.equal(template.length,12);assert.equal(M.count(),0);
 const color=new Uint32Array(template.buffer,template.byteOffset,template.length);
 const packed=[color[3],color[7],color[11]];
 const uv=packed.map(c=>[c&255,(c>>>8)&255,c>>>24]);
 assert.deepEqual(uv,[[0,0,16],[255,0,16],[0,255,16]]);
 // Transforming a mesh must not alter per-vertex alpha-test UVs or tags.
 M.instance15(template,10,20,30,Math.PI*.5,2);
 let out=M.data(),ink=new Uint32Array(out.buffer,out.byteOffset,out.length);
 assert.deepEqual([ink[3],ink[7],ink[11]],packed);
 assert(Math.abs(out[0]-10)<1e-5&&Math.abs(out[1]-22)<1e-5&&Math.abs(out[2]-30)<1e-5);
 // Fewer than six transforms expand, six or more use hardware groups.
 view3.gpuInstances17=true;M.begin();
 for(let i=0;i<3;i++)M.instance15(template,i*4,8,0,i*.3,1);
 out=M.data();assert.equal(out.length,template.length*3);assert.equal(M.groups17().length,0);
 ink=new Uint32Array(out.buffer,out.byteOffset,out.length);
 for(let i=0;i<3;i++)assert.deepEqual([ink[i*12+3],ink[i*12+7],ink[i*12+11]],packed);
 M.begin();for(let i=0;i<20;i++)M.instance15(template,i*4,8,0,i*.3,1);
 out=M.data();assert.equal(out.length,0);
 assert.equal(M.count(),20);assert.equal(M.groups17().length,1);
 const group=M.groups17()[0];assert.equal(group.mesh,template);assert.equal(group.transforms.length,120);
 assert(Array.from(group.transforms).every(Number.isFinite));
 // Smooth normal tags share the original stride and use octahedral
 // quantization. Keep underlying bit patterns even when they are NaN
 // if interpreted as floats. The renderer uses normalized unsigned bytes.
 if(typeof M.smoothFace==='function'){
  const face=(mat,n)=>{M.base();M.smoothFace([0,0,0],[1,0,0],[0,1,0],n,n,n,0xffffff,mat)};
  const normal=(tag)=>{
   const b=tag<96?32:tag<160?96:tag<224?160:224,t=b===224?3:7,i=tag-b;
   let x=(i%8)*2/7-1,y=Math.floor(i/8)*2/t-1,z=1-Math.abs(x)-Math.abs(y);
   if(z<0){const a=x;x=(1-Math.abs(y))*(a<0?-1:1);y=(1-Math.abs(a))*(y<0?-1:1)}
   const l=Math.hypot(x,y,z);return [x/l,y/l,z/l]
  };
  view3.gpuInstances17=false;M.begin();const smooth=M.template15(()=>face(8,[1,0,0]));
  let packed=new Uint32Array(smooth.buffer,smooth.byteOffset,smooth.length);
  assert((packed[3]>>>24)>=32&&(packed[3]>>>24)<96);
  let n=normal(packed[3]>>>24);assert(n[0]>.90);
  M.instance15(smooth,2,3,4,Math.PI*.5,2);out=M.data();ink=new Uint32Array(out.buffer,out.byteOffset,out.length);
  // V23 reserves textile blue LSB for fur. The rest of RGB and the
  // authored cloth/fur flag still survive exactly when rotating instances.
  assert.equal(ink[3]&0xffffff,packed[3]&0xffffff);assert.equal(ink[3]&0xffffff,0xfeffff);n=normal(ink[3]>>>24);assert(n[1]>.85,'CPU-expanded normal rotates with instance');
  M.begin();const high=M.template15(()=>face(7,[0,0,-1]));packed=new Uint32Array(high.buffer,high.byteOffset,high.length);
  assert.equal(packed[3]>>>0,0xffffffff,'test a packed NaN float bit-pattern');
  M.append15(high);out=M.data();ink=new Uint32Array(out.buffer,out.byteOffset,out.length);
  assert.equal(ink[3]>>>0,0xffffffff,'raw color+normal bits survive template copies');
 }
 console.log('PASS · atlas dimensions/alpha, local foliage UVs, rotated smooth normals and raw color bits, small-group expansion and hardware batches');
}
async function verifyAlpha(){
 // Optional exact pixel decode when the local Canvas module is installed.
 // The geometry and WebP-container checks above don't need dependencies.
 let canvas;try{canvas=require('@napi-rs/canvas')}catch(_){console.log('SKIP · optional Canvas module not installed');return}
 const image=await canvas.loadImage(atlas),surface=canvas.createCanvas(width,height),ctx=surface.getContext('2d');
 ctx.drawImage(image,0,0);
 for(let i=0;i<9;i++){
  const alpha=ctx.getImageData(i%3*512+8,Math.floor(i/3)*512+8,496,496).data;
  let opaque=0,transparent=0;
  for(let j=3;j<alpha.length;j+=4){if(alpha[j]>180)opaque++;if(alpha[j]<30)transparent++}
  const solid=opaque/(alpha.length/4),cut=transparent/(alpha.length/4);
  if(i<7)assert(solid>.995,'surface tile '+i+' must be opaque');
  else{assert(solid>.09&&solid<.90,'foliage '+i+' must have nontrivial visible leaf content');assert(cut>.07,'foliage '+i+' must contain genuine alpha-tested gaps');console.log('PASS · foliage tile '+i+': '+(solid*100).toFixed(1)+'% opaque, '+(cut*100).toFixed(1)+'% transparent')}
 }
}
verifyAlpha().catch(e=>{console.error(e);process.exitCode=1});
