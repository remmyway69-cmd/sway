'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const {createCanvas,Image}=require('@napi-rs/canvas');
const root=process.env.THORNMERE_ROOT||path.join(__dirname,'../../Content/Valley');
const dir=process.env.CAPTURE_DIR||path.join(require('node:os').tmpdir(),'thornmere-graphics18');
const terrainScenes=(process.env.SCENE18||'street,vista,rain').split(',');
const cutout=process.env.TEXTURED18!=='0',instances=process.env.INSTANCED18!=='0';
fs.mkdirSync(dir,{recursive:true});
const files=['archive','points','terrain12','towncentres12','upgrade12','escort12','roads12','seed22','ecology22','ore22','forestry22','sim','physics14','traveller','landscape','atlas','wilds','journey','wildlife12','progression12','weapons','motion','climate','terrain3','engine3','blenderAssets21','blenderProps23','blenderFauna23','assets21','motion21','interiors21','architecture','detail15','animation22','armor22','actors3d','npcorders','village','particles3','forest3','camps3','wildart12','props23','world3'];
const src=files.map(k=>fs.readFileSync(path.join(root,k+'.js'),'utf8')).join('\n');
const width20=Number(process.env.WIDTH20)||1920,height20=Number(process.env.HEIGHT20)||1080;
const world=createCanvas(width20,height20);
function create(){const c=createCanvas(8,8);c.style={};return c}
function capture(mode,data,groups,meta){
 assert.equal(data.length%12,0,'whole triangles');
 let vertices=0,tris=0,dynamic=0,templates=0,materials=new Map(),groupCount=0;
 function inspect(mesh,times=1){
  assert.equal(mesh.length%12,0,'whole template triangles');
  const packed=new Uint32Array(mesh.buffer,mesh.byteOffset,mesh.length);
  const counts=new Map();
  for(let i=0;i<mesh.length;i+=4){
   assert(Number.isFinite(mesh[i]+mesh[i+1]+mesh[i+2]),'finite positions');
   const mat=packed[i+3]>>>24;counts.set(mat,(counts.get(mat)||0)+1);
  }
  for(const [mat,count] of counts)materials.set(mat,(materials.get(mat)||0)+count*times);
  vertices+=mesh.length/4*times;tris+=mesh.length/12*times
 }
 inspect(data);assert(data.length>120);
 fs.writeFileSync(path.join(dir,mode+'.bin'),Buffer.from(data.buffer,data.byteOffset,data.byteLength));
 dynamic+=data.byteLength;
 const entries=[];
 for(const b of groups){
  const n=b.transforms.length/6;assert(Number.isInteger(n)&&n>=6);
  for(const f of b.transforms)assert(Number.isFinite(f),'finite transforms');
  inspect(b.mesh,n);
  const f=mode+'-'+groupCount++;
  const mesh=f+'-mesh.bin',xf=f+'-xforms.bin';
  fs.writeFileSync(path.join(dir,mesh),Buffer.from(b.mesh.buffer,b.mesh.byteOffset,b.mesh.byteLength));
  fs.writeFileSync(path.join(dir,xf),Buffer.from(b.transforms.buffer,b.transforms.byteOffset,b.transforms.byteLength));
  entries.push({mesh,transforms:xf,n,vertices:b.mesh.length/4});
  dynamic+=b.transforms.byteLength;templates+=b.mesh.byteLength;
 }
 // Triangles are the same complete geometry as the non-instanced fallback.
 assert(tris>=data.length/12);
 assert(vertices===tris*3);
 assert(groupCount===entries.length);
 if(instances&&mode==='vista')assert(groupCount>0,'vista uses instanced groups');
 assert(materials.has(1));
 if(mode!=='interior'&&cutout&&typeof meta.cutout18!=='undefined'&&meta.cutout18){
  assert(materials.has(16)||materials.has(17),'actual scene includes cutout cards');
 }
 const density=Object.fromEntries(materials);
 const record={...meta,mode,sceneMesh:mode+'.bin',entries,vertices,tris,dynamicBytes:dynamic,templatesBytes:templates,materials:density};
 fs.writeFileSync(path.join(dir,mode+'.json'),JSON.stringify(record,null,2));
 console.log(mode+': '+tris.toLocaleString()+' rendered triangles, '+groupCount+' instanced groups, '+(dynamic/1048576).toFixed(2)+' MiB frame input, '+Math.round((1-dynamic/(vertices*16))*100)+'% dynamic upload reduction vs expanded geometry; materials: '+Object.keys(density).join(','))
}
const ctx={assert,console,s:null,muted:false,paused:false,follow:null,buildKey:'',cursor:null,innerWidth:width20,innerHeight:height20,devicePixelRatio:1,performance,
 Image,document:{getElementById:()=>world,createElement:create},note(){},refresh(){},save(){},chime(){},foley(){},
 write:(name,b)=>fs.writeFileSync(path.join(dir,name),Buffer.from(b.buffer,b.byteOffset,b.byteLength)),
 create,png:(name,c)=>fs.writeFileSync(path.join(dir,name),c.toBuffer('image/png')),capture,
 cutout,instances,terrainScenes};
vm.runInNewContext(src+`
s=pitchedBattle();s.hero=newTraveller();resetMotion();s.inv.wood=110;s.inv.stone=110;
for(let y=1200;y<1500&&!s.roads12?.length;y+=35)for(let x=1000;x<1450&&!s.roads12?.length;x+=35){
 const a={x,y},b={x:x+175,y:y+80},c={x:x+75,y:y+120};
 if(quoteRoad12(s,'track',a,b,false,c).ok){placeRoad12(s,'track',a,b,false,c);s.roads12[0].work=0}
}
liveSky=false;
climateFrame(.1,Date.parse('2026-07-18T16:00:00Z'));resize();
view3.directLighting15=true;view3.gpuInstances17=instances;view3.cutout18=cutout&&typeof M.uvFace==='function';view3.texture18=cutout;view3.smoothActors18=true;
terrain=season(s);
seedWilds();indexWilds();refreshLand();
for(let i=0;i<20;i++){step(s,.05,combatFX);animate(.05);liveVillage(.05)}
let tmp=create();tmp.width=2048;tmp.height=2048;tmp.getContext('2d').drawImage(earth3,0,0,2048,2048);
const tex=tmp.getContext('2d').getImageData(0,0,2048,2048).data;
write('earth.raw',tex);png('earth.png',tmp);
function settings(mode){
 let v=view3;
 return {center:[cam.x,cam.y,v.z],camera:[v.cos,-v.sin,v.up,v.back],street:[...v.eye,perspective13()?1:0],
  scale:[2*zoom/sx,2*zoom/sy],lens:[2*v.focal/sx,2*v.focal/sy],shadowFirst:v.shadowFirst15||0,
  bounds:[borderland.left,borderland.top,borderland.width,borderland.height],extent:shadowExtent(),
  sunLean:shadowVector(),stamp:sky.t,wetness:sky.wetness||sky.rain||0,shadowPower:shadowStrength(),mist:s.weather==='Mist'?1.44:.19+.5*(sky.wetness||sky.rain||0),
  daylight:lightTint(),atmosphere18:[sky.cloud??.2,sky.fog??.08,sky.aerosol??.0001,sky.direct??.88],actualSun18:sky.actualSun||sky.sun,horizon18:sky.horizon||[.73,.79,.82],zenith18:sky.zenith||[.27,.48,.68],skyFill18:sky.skyFill??.43,season20:sky.season20||[1,0,0,0],textureQuality20:1,sky:JSON.parse(JSON.stringify(sky)),cutout18:v.cutout18,textured:cutout,
  width:sx,height:sy,mode}
}
function frame(name){let st=performance.now();render3=data=>capture(name,data,M.groups17(),settings(name));scene3(.05);console.log('generation '+name+': '+Math.round(performance.now()-st)+' ms (includes export)')}
if(terrainScenes.includes('street')||terrainScenes.includes('rain')){
 cam.x=s.hero.x;cam.y=s.hero.y;cam.z=4.3;view3.street=true;view3.yaw=-Math.PI*.5;view3.pitch=.095;confine();orient();exploring=true;
 if(terrainScenes.includes('street'))frame('street');
 const p={x:s.hero.x+110,y:s.hero.y},q=unproject(...project(p.x,p.y));assert(Math.hypot(q.x-p.x,q.y-p.y)<1.5,'street inverse');
 if(terrainScenes.includes('rain')){
  s.weather='Rain';for(let j=0;j<90;j++)climateFrame(.1,Date.parse('2026-07-18T16:00:00Z')+j*100);
  frame('rain');s.weather='Clear';for(let j=0;j<90;j++)climateFrame(.1,Date.parse('2026-07-18T16:00:00Z')+j*100);
 }
}
if(terrainScenes.includes('portrait')){
 cam.x=s.hero.x;cam.y=s.hero.y;cam.z=5.8;view3.street=true;view3.firstPerson20=false;view3.eyeReady20=false;view3.yaw=Math.PI*.5;view3.pitch=.16;confine();orient();exploring=true;
 s.hero.heading=0;s.hero.stepping=false;s.hero.style=0;
 // Actual live actors, facing the lens in the game's street camera.
 walkers.push({kind:'porter',i:617,trade:'courier',x:s.hero.x-10,y:s.hero.y+22,heading:0,size:15.6,clip:'idle',phase:.15,path:[]});
 frame('portrait')
}
if(terrainScenes.includes('village23')){
 // An established starter village with first-tier houses. This test uses
 // the same actual world draw pipeline, not a separate promotional scene.
 s=newGame(1);s.hero=newTraveller();resetMotion();seedWilds();indexWilds();refreshLand();
 for(let i=0;i<20;i++){step(s,.05,combatFX);animate(.05);liveVillage(.05)}
 const farm=s.sites.find(b=>b.k==='farm');
 s.hero.x=farm.x+83;s.hero.y=farm.y+105;s.hero.heading=-2.2;s.hero.stepping=false;
 cam.x=s.hero.x;cam.y=s.hero.y;cam.z=4.5;
 view3.street=true;view3.vista=false;view3.firstPerson20=false;view3.eyeReady20=false;
 view3.yaw=Math.atan2(s.hero.x-farm.x,s.hero.y-farm.y);view3.pitch=.10;confine();orient();exploring=true;
 console.log('village carts '+propsLayout23(s).length+', livestock '+livestockPlan23(s).length);
 frame('village23')
}
if(terrainScenes.includes('interior')){
 const hall=s.sites.find(b=>b.k==='hall'),r=roomSpec21(s,hall);Object.assign(s.hero,roomWorld21(r,r.door,r.out));roomToggle21(s,s.hero);
 assert(s.hero.room21===r.token);cam.x=s.hero.x;cam.y=s.hero.y;cam.z=4.3;view3.street=false;view3.vista=false;view3.yaw=-.29;view3.pitch=.827;confine();orient();exploring=true;
 frame('interior');roomExit21(s,s.hero)
}
if(terrainScenes.includes('vista')){
 view3.street=false;exploring=false;view3.vista=true;cam.x=1450;cam.y=914;cam.z=1.1;view3.yaw=-.29;view3.pitch=.35;confine();orient();
 frame('vista');
 const q={x:1485,y:940},h=unproject(...project(q.x,q.y));assert(Math.hypot(h.x-q.x,h.y-q.y)<2,'vista inverse')
}
console.log('PASS · actual world geometry, finite transforms, instanced draw groups, material tags and camera inverses');
`,ctx);
