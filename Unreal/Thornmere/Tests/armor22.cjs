'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=__dirname+'/../Content/Valley/';
const scripts=['engine3','blenderAssets21','assets21','armor22','animation22','actors3d'];
const src=scripts.map(f=>fs.readFileSync(dir+f+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{assert,console,Image:class{}});
function verify(){
 const used=new Map(),hashes=new Set();
 // Each exact family has at least one stable seed; archers never wear the
 // heaviest plate types, and officer presets are permanently assigned.
 for(let k=0;k<240;k++){const a=armorProfile22(k,false,false);assert.equal(a,armorProfile22(k,false,false));if(!used.has(a.name))used.set(a.name,k)}
 assert.equal(used.size,8);
 const styles=new Set();for(let i=0;i<4;i++)styles.add(armorProfile22(1,true,false,i).name);assert.equal(styles.size,4);
 for(let i=0;i<30;i++)assert.notEqual(armorProfile22(i,false,true).body,'plate');
 view3.directLighting15=true;
 let poses=0,max=0,maxNear=0,minClose=Infinity;
 for(const [name,seed] of used)for(const [clip,t] of [['idle',.23],['walk',.43],['run',.8],['attack',.54],['fall',.63],['guard',.33],['loot',.4],['land',.27]]){
  for(const lod of [1,2]){
   M.begin();actor3D('pikes',0,0,0,0,1,clip,t,lod,seed,'','spear');
   const count=M.count(),d=M.data();assert(count>200&&count<5000,name+' '+clip+' '+lod+' '+count);
   if(lod===1)maxNear=Math.max(maxNear,count);else{max=Math.max(max,count);minClose=Math.min(minClose,count)}
   let hash=0;for(let i=0;i<d.length;i+=4){assert(Number.isFinite(d[i]+d[i+1]+d[i+2]));hash=(Math.imul(hash,37)+Math.round(d[i]*1400)+Math.round(d[i+1]*500))|0}
   if(clip==='idle'&&lod===2)hashes.add(hash);
   poses++
  }
 }
 assert.equal(hashes.size,8);
 for(let seed=0;seed<12;seed++){
  M.begin();actor3D('bows',0,0,0,.41,1,'bowAttack',.63,2,seed,'','bow');
  assert(M.count()<4200);poses++;
 }
 for(let i=0;i<4;i++){
  M.begin();actor3D('sovereign',0,0,0,.32,1,'axeAttack',.58,3,i,'','axe');
  assert(M.count()<11500);poses++
 }
 console.log('PASS · 8 original armour families, 4 officer kits, '+poses+' animated meshes; near max '+maxNear+' tris, close '+minClose+'–'+max+' tris');
}
