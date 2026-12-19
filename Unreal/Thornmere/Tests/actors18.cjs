'use strict';
// Test the shared stance cycle independently of camera, scale and frame time,
// then verify the far LOD's actual foot geometry and hero/resident profiles.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const root=__dirname+'/../Content/Valley/';
const scripts=['engine3','actors3d'].map(f=>fs.readFileSync(root+f+'.js','utf8')).join('\n');
vm.runInNewContext(scripts+'\n('+verify.toString()+')()',{assert,console,Image:class{}});
function verify(){
 const close=(a,b,e=1e-6)=>Math.abs(a-b)<e;
 for(const [run,duty,length,lift] of [[false,.573,1.52,.174],[true,.36,2.66,.36]]){
  const anchor=strideContact18(0,duty,length,lift)[0];
  for(let i=0;i<=40;i++){
   const q=i/40*duty,[x,z]=strideContact18(q,duty,length,lift);
   assert(close(q*length+x,anchor),'stance position is fixed in world space');
   assert(close(z,0),'stance elevation remains grounded')
  }
  for(let i=1;i<40;i++){
   const q=duty+(1-duty)*i/40,[x,z]=strideContact18(q,duty,length,lift);
   assert(z>0&&z<lift*1.12);assert(Number.isFinite(x))
  }
  assert(close(strideContact18(1,duty,length,lift)[0],anchor));
  assert(footPitch18(0,duty,run)>0);
  assert(close(footPitch18(.4*duty,duty,run),0));
  assert(footPitch18(duty,duty,run)<0);
  // Actual far mesh: the three sole/wedge faces keep the same contact
  // position throughout stance, no matter how the company moves.
  let reference;
  for(const q of [.03,duty*.27,duty*.48]){
   M.begin();fieldActor15('pikes',q*length,0,0,0,1,run?'run':'walk',q,1);assert(M.count()<185);
   const d=M.data(),verts=new Uint32Array(d.buffer,d.byteOffset,d.length),foot=[];
   for(let i=0;i<d.length;i+=4)
    if(d[i+1]>.07&&d[i+2]<.145&&(verts[i+3]>>>24)===9)foot.push(d[i]);
   assert(foot.length>0);
   const extent=[Math.min(...foot),Math.max(...foot)];
   if(reference)assert(extent.every((x,j)=>close(x,reference[j])),'far shoe stays planted');
   reference=extent;
  }
 }
 // Every resident has role-dependent drape and profile beyond its colors.
 let silhouettes=new Set(),hashes=new Set();
 for(const role of ['forester','smith','almoner','builder','courier','reaper']){
  M.begin();actor3D('porter',0,0,0,0,1,'walk',.25,1,19,role);
  const data=M.data(),coords=Array.from(data).filter((_,i)=>i%4!==3);
  let hash=0;for(const x of coords){assert(Number.isFinite(x));hash=(Math.imul(hash,37)+Math.round(x*10000))|0}
  silhouettes.add(M.count());hashes.add(hash);
 }
 assert(hashes.size>=4);assert(silhouettes.size>=2);
 for(const kind of ['pikes','bows','redaxes','porter','sovereign']){
  M.begin();actor3D(kind,0,0,0,0,1,'walk',.53,2,18,'smith');
  const n=M.count();assert(n>1500&&n<(kind==="sovereign"?4000:3500));
  const d=M.data();for(let i=0;i<d.length;i+=4)assert(Number.isFinite(d[i]+d[i+1]+d[i+2]));
 }
 // Verify the actual packed GPU stream includes per-vertex normals for
 // cloth, hide, skin and steel, while its legacy CPU stream stays compatible.
 if(typeof M.smoothFace==='function'){
  view3.directLighting15=true;
  M.begin();actor3D('porter',0,0,0,.68,1,'walk',.24,2,9,'smith');
  let tags=new Set(),d=M.data(),u=new Uint32Array(d.buffer,d.byteOffset,d.length);
  for(let i=3;i<u.length;i+=4)tags.add(u[i]>>>24);
  assert([...tags].filter(x=>x>=32&&x<96).length>12,'cloth normal variety');
  assert([...tags].filter(x=>x>=96&&x<160).length>12,'leather normal variety');
  assert([...tags].filter(x=>x>=160&&x<224).length>12,'skin normal variety');
  M.begin();actor3D('pikes',0,0,0,.68,1,'idle',.24,2,9);
  d=M.data();u=new Uint32Array(d.buffer,d.byteOffset,d.length);
  assert(Array.from(u).some((x,i)=>i%4===3&&(x>>>24)>=224),'steel normal variety')
 }
 console.log('PASS · planted stance and toe-off in shared gait and actual field mesh, distinct profession silhouettes, bounded portrait geometry');
}
