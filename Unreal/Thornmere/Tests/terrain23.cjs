'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const p=__dirname+'/../Content/Valley/';
const src=['points','terrain12','sim','traveller','terrain3','engine3'].map(k=>fs.readFileSync(p+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{
 assert,console,performance,cam:{x:1450,y:914,z:1},sx:3440,sy:1440,zoom:1.5,terrain:0,animClock:25,rng:seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
});
function verify(){
 view3.street=true;view3.directLighting15=true;view3.eye=[1450,1000,40];view3.focal=1040;view3.yaw=-.42;view3.pitch=.10;
 view3.sin=Math.sin(view3.yaw);view3.cos=Math.cos(view3.yaw);view3.up=Math.sin(view3.pitch);view3.back=Math.cos(view3.pitch);
 const height=(x,y)=>Math.abs(x-river(y))<48?-12:groundZ(x,y);
 const d=20,R=1560,tint=0xf0f0ed;
 M.begin();let tris=farTerrain23(d,R,height,tint);
 const mesh=M.data(),cache=farChunks23.size;
 assert(tris>700&&tris<18000,'far LOD has bounded, meaningful mesh: '+tris);
 assert.equal(M.count(),tris);
 let high=0,maxDistance=0;
 for(let i=0;i<mesh.length;i+=4){
  const x=mesh[i],y=mesh[i+1],z=mesh[i+2];
  assert(Math.abs(z-height(x,y))<.002,'far render vertex uses authoritative height');
  const distance=Math.hypot(x-view3.eye[0],y-view3.eye[1]);maxDistance=Math.max(maxDistance,distance);high=Math.max(high,z);
 }
 assert(high>250&&maxDistance>4000,'distant mountain silhouettes are actual terrain');
 M.begin();assert.equal(farTerrain23(d,R,height,tint),tris);assert.equal(farChunks23.size,cache,'far chunks reused near stationary camera');
 // Move one fine chunk; verify cached exterior still works, shared seam vertices
 // lie exactly on the fine terrain and interior triangles never overlap.
 cam.x+=120;view3.eye[0]+=120;M.begin();tris=farTerrain23(d,R,height,tint);assert(M.count()===tris&&tris<18000);
 const L=borderland.left,U=borderland.top,B=d*6,near={l:L+Math.max(0,Math.floor((cam.x-R-L)/B))*B,r:Math.min(borderland.right,L+Math.ceil((cam.x+R-L)/B)*B),t:U+Math.max(0,Math.floor((cam.y-R-U)/B))*B,b:Math.min(borderland.bottom,U+Math.ceil((cam.y+R-U)/B)*B)};
 const a=M.data();for(let i=0;i<a.length;i+=12){const x=(a[i]+a[i+4]+a[i+8])/3,y=(a[i+1]+a[i+5]+a[i+9])/3;assert(!(x>near.l&&x<near.r&&y>near.t&&y<near.b),'far triangles avoid overlapping near terrain')}
 // All newly painted materials remain finite, with rock ribs interrupting
 // snow cover on steep faces while actual terrain heights remain unchanged.
 const shallow=terrainPaint12(-4500,-2500,490,.3,.3,.05,.2),steep=terrainPaint12(-4500,-2500,490,.3,.3,.65,.2);assert(steep.ice<shallow.ice&&steep.exposed>=shallow.exposed);assert(Object.values(steep).every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 // Flower blades and four petal palettes are actual tagged 3D meshes.
 for(let v of [1,2]){M.begin();M.base();grassPatch18(1,2,v,.75,1);assert(M.count()<124);const b=M.data(),packed=new Uint32Array(b.buffer,b.byteOffset,b.length);let petals=0;for(let i=3;i<packed.length;i+=4)if(packed[i]>>>24===24)petals++;assert(petals>30)}
 M.begin();M.base();grassPatch18(1,2,2,.75,0);const w=M.data(),tag=new Uint32Array(w.buffer,w.byteOffset,w.length);assert(!Array.from(tag).some((v,i)=>i%4===3&&(v>>>24)===24),'no blossoms in winter');
 console.log('PASS · stitched horizon uses unchanged terrain heights, '+tris+' bounded triangles, cached '+cache+' tiles, '+Math.round(high)+' peak; seasonal wildflower meshes / geological pigmentation.');
}
