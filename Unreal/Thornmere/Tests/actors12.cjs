'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../Content/Valley/';
const src=['engine3','wildart12','actors3d'].map(file=>fs.readFileSync(root+file+'.js','utf8')).join('\n');
vm.runInNewContext(src+';\n('+verify.toString()+')()',{
 assert,console,Math,Float32Array,Uint32Array,Image:class{}
});
function verify(){
 let meshes=0,budget=[];
 const models=[['sovereign',''],['charger',''],['wright','carpenter'],['porter','fisher'],['porter','forester'],['porter','almoner'],['pikes',''],['redaxes',''],['bows','']];
 const clips=['idle','walk','run','carry','fall','attack','stun','loot','fish','bowAttack','butcher','land','guard','hammer','chop','harvest','wave','jump'];
 const materials=new Set(),identity=new Set();
 for(let [kind,role] of models){
  let counts=[];
  for(let lod of [-1,0,1,2]){
   M.begin();actor3D(kind,0,0,0,0,19,'walk',.34,lod,1,role,'sword');counts.push(M.count());
   if(!['sovereign','charger','wright','porter'].includes(kind)&&lod===2){assert(counts[0]<counts[1]*.75);assert(counts[1]<350);assert(counts[2]<500);assert(counts[3]<3600)}
   for(let clip of clips){
    if(lod<0&&['sovereign','charger','wright','porter'].includes(kind))continue;
    if(clip==='fish'&&kind==='charger')continue;
    for(let time of [0,.23,.56,1]){
     const w=clip==='fish'?'rod':clip==='bowAttack'?'bow':'sword';
     M.begin();actor3D(kind,0,0,0,.8,19,clip,time,lod,1,role,w);
     const src=M.data();assert(M.count()>35,kind+' articulated triangle stream');
     for(let j=0;j<src.length;j+=4){
      if(!Number.isFinite(src[j]+src[j+1]+src[j+2]))assert.fail(kind+' invalid vertex');
     }
     if(lod===2&&clip==='walk'){
      const u=new Uint32Array(src.buffer,src.byteOffset,src.length);
      for(let j=3;j<src.length;j+=4)materials.add(u[j]>>>24)
     }
     meshes++;
    }
   }
  }
  budget.push(kind+':'+counts.join('/'));
 }
 for(let seed=0;seed<12;seed++){
  M.begin();actor3D('porter',0,0,0,0,19,'idle',.25,2,seed,'fisher','sword');
  let d=M.data(),u=new Uint32Array(d.buffer,d.byteOffset,d.length);
  let h=0;for(let i=3;i<d.length;i+=4)h=(Math.imul(37,h)+u[i])|0;identity.add(h)
 }
 assert.equal(identity.size,12,'resident individuality');
 for(let tag of [7,8,9,10])assert(materials.has(tag),'physical surface '+tag);
 // Fishing and the worker's two-handed hunting pose must add their tools,
 // without resorting to the ordinary hammer/sword holding animation.
 for(let kind of ['sovereign','porter']){
  M.begin();actor3D(kind,0,0,0,0,19,'idle',.32,2,3,'fisher','sword');const old=M.count();
  M.begin();actor3D(kind,0,0,0,0,19,'fish',.32,2,3,'fisher','rod');const d=M.data();
  let maxX=0;for(let i=0;i<d.length;i+=4)maxX=Math.max(maxX,d[i]);
  assert(maxX>1.90*19,'visible extended fishing rod');
  assert.notEqual(M.count(),old);
  M.begin();actor3D(kind,0,0,0,0,19,'bowAttack',.43,2,3,'hunter','bow');assert(M.count()>old*.74)
 }
 console.log('PASS · '+meshes+' articulated poses, all four material channels and 12 distinct resident designs. Triangle counts LOD -1/0/1/2: '+budget.join(', '));
}
