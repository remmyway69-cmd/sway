'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../Content/Valley/');
const source=['points','terrain12','sim','traveller','terrain3','engine3'].map(f=>fs.readFileSync(root+f+'.js','utf8')).join('\n')+'\n('+verify.toString()+')()';
vm.runInNewContext(source,{assert,console,cam:{x:1450,y:914},sx:1920,sy:1080,zoom:1.5});
function verify(){
 let high=0,lowest=Infinity,maxSlope=0,north=0,south=0,nc=0,sc=0;
 for(let y=borderland.top+40;y<borderland.bottom-40;y+=80)for(let x=borderland.left+40;x<borderland.right-40;x+=80){
  const a=naturalZ(x,y);
  assert(Number.isFinite(a)&&a>=-12&&a<820);
  high=Math.max(high,a);lowest=Math.min(lowest,a);
  if(y<-2e3&&x<0){north+=a;nc++}
  if(y>3e3&&x<-900){south+=a;sc++}
  if(Math.abs(x-river(y))>460&&Math.hypot(x-keep.x,y-keep.y)>600){
   const b=naturalZ(x+5,y),c=naturalZ(x,y+5);
   maxSlope=Math.max(maxSlope,Math.hypot(b-a,c-a)/5)
  }
 }
 assert(high>420&&lowest===-12&&north/nc>south/sc*1.5,'clear mountain and marsh relief');
 assert(maxSlope<1.85,'continuous terrain avoids sheer impassable generated cliffs');
 assert.equal(regionalZ(keep.x,keep.y),2,'original village flat');
 for(let y of ford)for(let x of [-85,0,85])assert.equal(groundZ(river(y)+x,y),3,'bridges unchanged');
 for(const p of farPosts.filter(p=>p.kind==='cave')){
  assert(!wet(p.x,p.y));assert(campDefinitions().every(q=>dist(p,q)>250));
  const nz=naturalZ(p.x,p.y);levelSites=spatial([{x:p.x,y:p.y,z:nz,rad:176,factor:1,ellipse:1,edge:100}]);
  assert.equal(groundZ(p.x+30,p.y+22),nz);
  for(let d of [0,1,2])for(let claimed of [false,true]){
   M.begin();drawCave12(p,nz,d,0,claimed);assert(M.count()>250&&M.count()<2000);
   const data=M.data();for(let i=0;i<data.length;i+=4)assert(Number.isFinite(data[i]+data[i+1]+data[i+2]));
  }
  // Orthographic inverse at known land points around the accessible portal.
  cam.x=p.x;cam.y=p.y+86;view3.pitch=.827;orient();
  for(let dx of [-60,0,80])for(let dy of [0,70,145]){
   const x=cam.x+dx,y=cam.y+dy,[X,Y]=project(x,y),q=unproject(X,Y);
   assert(Math.hypot(x-q.x,y-q.y)<1,p.name+' camera '+dx+' '+dy+' error '+Math.hypot(x-q.x,y-q.y)+' z '+groundZ(x,y)+' cam '+view3.z);
  }
 }
 assert.equal(terrainTitle12(-4800,-2900),'Alpine range');
 assert.equal(terrainTitle12(7600,940),'Sandstone badlands');
 assert.equal(terrainTitle12(-1700,4900),'Fenland');
 console.log('PASS · continuous geographic relief across '+(nc+sc)+' north/south samples; '+Math.round(high)+' peak height, '+maxSlope.toFixed(2)+' max sampled open-land slope, mountain/fen gradient, all bridge lanes and 48 cave meshes + camera inversions.');
}
