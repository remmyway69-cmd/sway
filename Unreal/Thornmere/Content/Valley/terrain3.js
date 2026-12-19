'use strict';
// Terrain is a continuous, shaded height field. Roads, cropped ground, new
// building pads and battle scars repaint the travelled land, not the HUD.
let earth3,landRevision=0,landStamp='',levelSites=()=>[],paths3=[],treeFalls=[],landTiles=new Map();
let baseEarth=null,baseKey='',terrainClears=()=>[],fieldQuery=()=>[],lastRuinCount=-1,lastRoad14='',poolQuery22=()=>[];
const terrainSmooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
// The five-by-five relief table is blended between district centers to keep
// terrain seamless at every border and navigable from every direction.
const relief3=[
  288,241,168,237,298,
  168,194,119,169,221,
  125,85,16,69,157,
  209,62,39,146,202,
  283,126,91,184,285
];
// Regional colors are diffuse albedo, not sunlit colors. Keep the same
// climate geography while removing the bright pasture-board appearance.
const climate3=[
  [88,99,75],[89,103,82],[111,121,94],[104,115,90],[98,113,97],
  [99,109,66],[89,113,61],[104,120,74],[105,124,74],[101,111,73],
  [82,103,57],[72,104,49],[102,124,62],[120,132,80],[130,131,81],
  [96,111,62],[92,123,64],[105,124,70],[120,123,77],[134,122,76],
  [94,112,64],[101,123,67],[100,117,66],[127,126,76],[119,113,75]
];
// Deterministic, seamless value noise in *world* coordinates. Several scales
// reproduce the coherent boundaries of grass communities, exposed mineral
// soil and leaf litter, rather than a sinusoidal grid or per-pixel speckle.
function terrainHash18(x,y,seed=0){
 let h=(Math.imul(x,0x27d4eb2d)^Math.imul(y,0x165667b1)^Math.imul(seed,0x85ebca6b))|0;
 h=Math.imul(h^(h>>>15),0x2c1b3c6d);h=Math.imul(h^(h>>>12),0x297a2d39);
 return ((h^(h>>>15))>>>0)/4294967296
}
function terrainNoise18(x,y,seed=0){
 let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
 u=u*u*(3-2*u);v=v*v*(3-2*v);
 const a=terrainHash18(i,j,seed),b=terrainHash18(i+1,j,seed),c=terrainHash18(i,j+1,seed),d=terrainHash18(i+1,j+1,seed);
 return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v
}
function grassCommunity18(x,y){
 const p=typeof mapProfile22==='function'&&typeof s!=='undefined'?mapProfile22(s):null;if(p){x+=p.dx;y+=p.dy}
 const warp=(terrainNoise18(x*.004,y*.004,91)-.5)*56;
 return terrainNoise18((x+warp)*.018,(y-warp)*.018,121)*.57+
  terrainNoise18(x*.0056,y*.0056,31)*.32+terrainNoise18(x*.055,y*.055,133)*.11
}
function regionBlend(x,y,map){
 const u=clamp(x/W+1.5,0,3.999999),v=clamp(y/H+1.5,0,3.999999);
 const i=u|0,j=v|0,a=terrainSmooth(u-i),b=terrainSmooth(v-j),r=j*5+i;
 return map[r]*(1-a)*(1-b)+map[r+1]*a*(1-b)+map[r+5]*(1-a)*b+map[r+6]*a*b
}
const climateChannels=[0,1,2].map(k=>climate3.map(c=>c[k]));
// Low-frequency ridges interleaved with erosion gullies, biased away from
// the floodplain. No discontinuities at zone borders or the old map edge.
function regionalZ(x,y){
 // Keep authored navigation anchors in real coordinates. Only the relief
 // sampling space is warped, and the starter hall remains flat.
 const profile=typeof mapProfile22==='function'&&typeof s!=='undefined'?mapProfile22(s):null;
 const t=terrainSmooth((Math.hypot(x-keep.x,y-keep.y)-460)/440);
 if(profile){
  const X=x,Y=y;
  x=X*profile.scaleX+profile.dx+130*Math.sin(Y*.0017+profile.a);
  y=Y*profile.scaleY+profile.dy+100*Math.sin(X*.0014+profile.b)
 }
 const a=.5+.5*Math.sin(.0028*x+.0021*y+1.8*Math.sin(.00153*y));
 const b=.5+.5*Math.sin(.0033*y-.00175*x+1.2*Math.sin(.002*x));
 const c=Math.sin(x*.011+y*.008)*Math.sin(y*.009-x*.006)*.027;
 const shape=.14+.50*a*a+.35*b*b+c+.065*Math.sin(.006*x-.002*y);
 const amp=regionBlend(x,y,relief3);
 const z=typeof terrainRelief12==='function'?terrainRelief12(x,y,shape,amp,t):2+shape*(8+amp*t);
 return profile?2+(z-2)*profile.relief:z
}
function naturalZ(x,y){
 const d=Math.abs(x-river(y));
 if(d<=48)return -12;
 if(d<72)return -12+14*terrainSmooth((d-48)/24);
 let z=2+(regionalZ(x,y)-2)*terrainSmooth((d-75)/280);
 if(d<250){
  for(let fy of ford){
   const k=terrainSmooth(1-Math.abs(y-fy)/80)*terrainSmooth(1-(d-110)/140);
   if(k>0)z+=(2-z)*k
  }
 }
 return z
}
function groundZ(x,y){
 if(isBridgeLane(x,y))return 3;
 let z=naturalZ(x,y);
 let min=Infinity,target=z,mix=0;
 for(let b of levelSites(x,y,160,160)){
  let r=Math.hypot(x-b.x,(y-b.y)*(b.ellipse||1.45)),p=terrainSmooth((b.rad-r)/(b.edge||30))*b.factor;
  if(p&&r<min){min=r;target=b.z;mix=p}
 }
 return z+(target-z)*mix
}
function renderSeason20(){return typeof view3!=='undefined'&&view3.directLighting15&&typeof sky!=='undefined'?0:terrain}
function createBaseEarth(){
 const key=[renderSeason20(),borderland.width,borderland.height,!!art.meadow,typeof mapSeed22==='function'&&typeof s!=='undefined'?mapSeed22(s):0].join('/');
 if(baseEarth&&key===baseKey)return;
 baseKey=key;
 let width=Math.round(borderland.width*.30),height=Math.round(borderland.height*.30);
 baseEarth=off(width,height);
 // Bake the regional pigmentation and broad roughness at a moderate rate.
 // World-space material microdetail is added by the renderer at display resolution.
 const tex=off(Math.ceil(borderland.width/18),Math.ceil(borderland.height/18)),g=tex.getContext('2d');
 const {width:tw,height:th}=tex,data=g.createImageData(tw,th),px=data.data,R=rng(24391),q=renderSeason20();
 // One low-resolution elevation bake supplies slope and alluvial hollows.
 // The elevation sampler itself is unchanged; this is diffuse pigmentation,
 // not a new height field or directional shadow baked into the material.
 const Z=new Float32Array(tw*th),mx=borderland.width/tw,my=borderland.height/th;
 for(let j=0;j<th;j++)for(let i=0;i<tw;i++)Z[j*tw+i]=regionalZ(borderland.left+(i+.5)*mx,borderland.top+(j+.5)*my);
 for(let j=0;j<th;j++)for(let i=0;i<tw;i++){
  let x=borderland.left+(i+.5)/tw*borderland.width,y=borderland.top+(j+.5)/th*borderland.height;
  const n=j*tw+i,z=Z[n],west=Z[j*tw+Math.max(0,i-1)],east=Z[j*tw+Math.min(tw-1,i+1)],north=Z[Math.max(0,j-1)*tw+i],south=Z[Math.min(th-1,j+1)*tw+i];
  const slope=Math.hypot((east-west)/(2*mx),(south-north)/(2*my)),concavity=terrainSmooth(((east+west+north+south)*.25-z+.15)/1.6);
  let grit=(terrainNoise18(x*.014,y*.014,16)-.5)*2;
  let patches=(terrainNoise18(x*.0039,y*.0039,23)-.5)*2;
  const swale=terrainNoise18(x*.008,y*.011,87)*2-1;
  const tussocks=terrainNoise18(x*.065,y*.065,64)*2-1;
  // Macro-scale patches retain contrast from strategic and aerial cameras.
  // At street distance the GPU adds photo-sourced material detail.
  const community=grassCommunity18(x,y);
  const lush=terrainSmooth((community-.32)/.32);
  const erosion=terrainSmooth((slope-.095)/.26),fan=terrainSmooth((concavity-.38)/.53);
  const worn=Math.max(terrainSmooth((.35-community)/.25)*terrainSmooth((grit+.9)*.80),erosion*(1-lush)*.74);
  // Wide, gently broken grass and soil communities survive aerial zoom;
  // small tussock noise no longer dominates the whole valley.
  const warp=(terrainNoise18(x*.0017,y*.0019,215)-.5)*160;
  const meadowBand=terrainNoise18((x+warp)*.0047,(y-warp)*.0037,211);
  let coarse=patches*9+swale*7+tussocks*3+(R()-.5)*1.4+(meadowBand-.5)*15;
  let stone=terrainSmooth((z-102)/112)*Math.max(terrainSmooth((grit+.42)*.65+patches*.48),erosion*.88);
  let wetlands=terrainSmooth((260-Math.abs(x-river(y)))/140);
  let color=[regionBlend(x,y,climateChannels[0]),regionBlend(x,y,climateChannels[1]),regionBlend(x,y,climateChannels[2])];
  let gray=[128,127,118];
  if(q!==3){
   // Moist vegetation greens are rich, while dry hummocks fade naturally into
   // umber and pale straw. Worn islands are deliberately still in the material
   // atlas; no new paths or restrictions are added to the simulation.
   color[0]+=worn*27-lush*14; color[1]+=worn*8-lush*4; color[2]+=worn*5-lush*8;
   const moss=fan*terrainSmooth((.7-slope)/.5)*lush,loam=terrainSmooth((.43-meadowBand)/.31)*worn;
   color[0]+=Math.max(0,-swale)*7-loam*10-moss*7; color[1]-=loam*8; color[2]-=Math.max(0,-swale)*3+loam*3;
   color[1]+=moss*4;color[2]+=moss*2;
  }
  if(q===1){color[0]+=8;color[1]-=5;color[2]-=5}
  else if(q===2){color[0]+=17;color[1]-=16;color[2]-=5;gray=[143,132,109]}
  else if(q===3){
   const snow=terrainSmooth((community-.19)/.33);
   const frost=[205,214,210],bare=[118,128,103];
   color=bare.map((v,k)=>v+(frost[k]-v)*snow);gray=[159,171,171];coarse*=.55
  }
  if(typeof terrainPaint12==='function'){
   const profile=terrainPaint12(x,y,z,grit,patches,slope,concavity);
   const {exposed,sand,bog,ice,strata,shale=0,alluvial=0}=profile;
   // Ochre banded sandstone, glacial slate and dark marsh peat. Alpine
   // snow remains above the snowline independent of the calendar season.
   const sandstone=q===3?[190,176,153]:[162+strata*24,117+strata*21,79+strata*22];
   const peat=q===3?[165,180,170]:[65,89,69];
   const slate=q===3?[160,173,178]:[107+shale*20,115+shale*14,116+shale*11];
   for(let c=0;c<3;c++){
    color[c]=color[c]*(1-sand*.82)+sandstone[c]*sand*.82;
    color[c]=color[c]*(1-bog*.64)+peat[c]*bog*.64;
    color[c]=color[c]*(1-alluvial*.18)+[89,116,69][c]*alluvial*.18;
    color[c]=color[c]*(1-exposed*.92)+slate[c]*exposed*.92;
    gray[c]=gray[c]*(1-sand)+sandstone[c]*sand;
    const snowMat=[217,228,225][c];
    color[c]=color[c]*(1-ice*.95)+snowMat*ice*.95;
    gray[c]=gray[c]*(1-ice*.96)+snowMat*ice*.96;
   }
   stone=clamp(Math.max(stone,exposed*.67),0,1)
  }
  let k=(j*tw+i)*4,bog=q===3?0:wetlands*9;
  for(let c=0;c<3;c++)px[k+c]=Math.round(clamp(color[c]*(1-stone)+gray[c]*stone+coarse-(c===0?bog:bog*.5),0,255));
  px[k+3]=255
 }
 g.putImageData(data,0,0);
 const c=baseEarth.getContext('2d');
 c.drawImage(tex,0,0,width,height);
 // A seamless grass photograph is used only as material grain. The climate
 // painting underneath provides the broad biological variety of the regions.
 if(art.meadow&&q!==3){
  c.save();c.globalCompositeOperation='soft-light';c.globalAlpha=.30;
  let span=420,wh=280;
  for(let y=0;y<height;y+=wh)for(let x=0;x<width;x+=span)c.drawImage(art.meadow,x,y,span,wh);
  c.restore()
 }
}
// Connect the closest plot or outpost of the same river bank. Height pads
// and clearance are unified for roads, occupied land and local ruin yards.
function refreshLand(){
 const camps=typeof raidCamps==='function'?raidCamps(s):[];
 const campStamp=camps.map(c=>c.id+':'+c.state).join(',');
 const stamp=[typeof mapSeed22==='function'?mapSeed22(s):0,renderSeason20(),s.sites.map(b=>b.id).join(','),s.forts?.map(f=>f.id).join(','),
  s.scars?.at(-1)?.x,s.scars?.at(-1)?.y,s.remains?.length,...(s.remains||[]).map(b=>Math.floor((s.clock-b.born)/20)),
  borderland.width,borderland.height,campStamp,!!art.meadow,typeof roadStamp12==='function'?roadStamp12(s):''].join('/');
 if(stamp===landStamp)return;
 landStamp=stamp;landRevision++;landTiles.clear();miniQ=-1;
 const ruins=s.remains?.length||0;
 const roadKey=typeof roadStamp12==='function'?roadStamp12(s):'';if(lastRuinCount>ruins||lastRoad14!==roadKey){lastRoad14=roadKey;indexWilds()}
 lastRuinCount=ruins;
 createBaseEarth();
 if(!earth3||earth3.width!==baseEarth.width||earth3.height!==baseEarth.height)earth3=off(baseEarth.width,baseEarth.height);
 let c=earth3.getContext('2d'),r=rng(1761),scale=earth3.width/borderland.width;
 c.setTransform(1,0,0,1,0,0);
 c.drawImage(baseEarth,0,0);
 c.setTransform(scale,0,0,earth3.height/borderland.height,-borderland.left*scale,-borderland.top*earth3.height/borderland.height);
 c.lineJoin='round';c.lineCap='round';
 // Paint forest-floor pigment beneath actual, collision-indexed trees.
 // This is baked on land changes, not redrawn every render frame.
 const forest=treeQuery(borderland.left+borderland.width*.5,borderland.top+borderland.height*.5,borderland.width*.5,borderland.height*.5);
 for(const o of forest){
  const rr=o.s*.34,yaw=terrainHash18(Math.floor(o.x),Math.floor(o.y),78)*Math.PI;
  oval(c,o.x,o.y,rr*1.4,rr*1.17,renderSeason20()===3?'#666e632a':'#293b242b',yaw);
  oval(c,o.x+rr*.15,o.y-rr*.2,rr*.95,rr*.74,renderSeason20()===3?'#5c65563b':'#383a2440',yaw+.8);
  oval(c,o.x-rr*.11,o.y+rr*.15,rr*.6,rr*.46,renderSeason20()===3?'#5c655632':'#62513b38',yaw-.8);
 }
 // Meandering shore pigmentation approximates wet sediment, reeds and gravel
 // fans with soft margins and an eroded edge. The exact physical shore, ford
 // geometry and water level remain untouched.
 const bank=[];for(let y=borderland.top-22;y<=borderland.bottom+24;y+=12)bank.push([river(y),y]);
 for(let [w,col] of [[202,'#48573318'],[188,'#45573325'],[176,'#5d65433f'],[164,'#77734f57'],[155,'#9f927077'],[147,'#aa997d9a'],[138,'#a38c6caf'],[128,'#796d57be'],[114,'#59736db1'],[104,'#4c716f']])path(c,bank,col,w);
 for(let y=borderland.top-14;y<borderland.bottom;y+=15){
  const x=river(y),r=terrainHash18(51,Math.floor(y),14),w=terrainNoise18(y*.012,14,124);
  for(let sign of [-1,1]){
   // Irregular clusters of floodplain silt fade into the taller reed stands.
   const X=x+sign*(68+w*12+r*4),rad=4+17*w;
   oval(c,X,y,rad*.68,rad*1.25,renderSeason20()===3?'#c9c7b53c':'#af9e7a5b',r*.75);
   if(r>.5)oval(c,X-sign*6,y+10,3+5*w,8+w*5,'#5a58434a',r*.94)
  }
 }
 const cleared=[],lanes=lotLanes();
 for(let b of s.sites){
  let p=b.k==='hall'||b.k==='towncentre'?136:b.k==='shrine'?116:95;
  if(b.k==='farm')p=117;
  cleared.push({x:b.x,y:b.y,rad:p,z:naturalZ(b.x,b.y),factor:1,owner:b.id})
 }
 for(let b of camps)cleared.push({x:b.x,y:b.y,rad:137,z:naturalZ(b.x,b.y),factor:1,ellipse:1,edge:37});
 // Frontier monuments sit on walkable, vegetation-free, weathered pads.
 for(let b of farPosts)if(b.id>=12)cleared.push({x:b.x,y:b.y,rad:b.kind==='cave'?176:114,z:naturalZ(b.x,b.y),factor:1,ellipse:1,edge:b.kind==='cave'?100:29});
 paths3=buildRoadSegments(lanes).concat(typeof roadTerrain12==='function'?roadTerrain12(s):[]);
 // Broad, softly blended dirt shoulders and two worn wheel tracks.
 function paintTrack(track,width){
  path(c,track,'#514d3020',width+13);path(c,track,'#83755740',width+7);
  path(c,track,renderSeason20()===3?'#b9b9aca0':'#8c7e62a0',width);
  path(c,track,renderSeason20()===3?'#c0c0b358':'#9d92725c',width*.72);
  for(let sign of [-1,1]){
   const wheel=track.map((p,i)=>{
    const A=track[Math.max(0,i-1)],B=track[Math.min(track.length-1,i+1)],dx=B[0]-A[0],dy=B[1]-A[1],d=Math.hypot(dx,dy)||1;
    return [p[0]-dy/d*width*.29*sign,p[1]+dx/d*width*.29*sign]
   });
   path(c,wheel,'#755e4194',width*.12);path(c,wheel,'#b7a18aa2',width*.05)
  }
 }
 for(let track of roads)paintTrack(track,13);
 for(let track of lanes)paintTrack(track,10);
 if(typeof roadTexture12==='function')roadTexture12(c,s);
 for(let b of s.remains||[]){
  const factor=clamp(1-(s.clock-b.born)/120,0,1);
  cleared.push({x:b.x,y:b.y,rad:94,z:naturalZ(b.x,b.y),factor});
  c.globalAlpha=factor;oval(c,b.x,b.y,58,35,'#65432f');c.globalAlpha=1
 }
 levelSites=spatial(cleared);terrainClears=levelSites;
 for(let b of s.sites){
  // A compact uneven apron of soil around a structure's actual footprint, not
  // a bright oval under every structure. Draw several muted soft layers and
  // a scatter of dirt around the perimeter with the object's stable yaw.
  let x=b.x,y=b.y,l=b.k==='hall'||b.k==='towncentre'?99:b.k==='shrine'?78:62;
  const rr=rng((b.id*4913+177)|0),yaw=(b.rot||0)*Math.PI/2;
  const width=l*(.93+rr()*.16),depth=l*(.58+rr()*.16);
  c.save();c.translate(x,y);c.rotate(yaw);
  c.save();c.scale(width,depth);
  const g=c.createRadialGradient(.04,-.05,.16,0,0,1.22);
  if(renderSeason20()===3){g.addColorStop(0,'#9b9483ec');g.addColorStop(.60,'#9e9883ce');g.addColorStop(.82,'#b1ae9b60')}
  else{g.addColorStop(0,'#817154e8');g.addColorStop(.48,'#918165d8');g.addColorStop(.77,'#817b5966')}
  g.addColorStop(1,'#887a5700');c.fillStyle=g;c.fillRect(-1.25,-1.25,2.5,2.5);c.restore();
  for(let i=0;i<45;i++){
   const a=rr()*6.283,d=.4+.62*Math.sqrt(rr());
   oval(c,Math.cos(a)*d*width,Math.sin(a)*d*depth,1+rr()*4.4,.6+rr()*2.6,i%3===0?'#b5a07c30':'#574b333c',a)
  }
  c.restore()
 }
 for(let b of camps){
  let grad=c.createRadialGradient(b.x,b.y,28,b.x,b.y,122);
  grad.addColorStop(0,b.state==='captured'?'#7d765a':'#8b7156');grad.addColorStop(.75,b.state==='captured'?'#877659ac':'#a28b65ed');grad.addColorStop(1,'#8b755a00');
  c.fillStyle=grad;c.fillRect(b.x-124,b.y-124,248,248);
  for(let i=0;i<65;i++){
   let a=r()*6.283,d=Math.sqrt(r())*101;oval(c,b.x+Math.cos(a)*d,b.y+Math.sin(a)*d,r()*5+1,r()*3+1,i%2?'#70564080':'#beae8777')
  }
 }
 for(let b of farPosts)if(b.id>=12){
  let grad=c.createRadialGradient(b.x,b.y,22,b.x,b.y,111);
  grad.addColorStop(0,'#a79a7c');grad.addColorStop(.68,'#9c9178bd');grad.addColorStop(1,'#a9987b00');
  c.fillStyle=grad;c.fillRect(b.x-114,b.y-114,228,228);
  for(let i=0;i<70;i++){let a=r()*6.283,d=Math.sqrt(r())*92;oval(c,b.x+Math.cos(a)*d,b.y+Math.sin(a)*d,r()*3.2+1,r()*1.7+.7,i%2?'#5d594c91':'#c8bea290')}
 }
 for(let f of s.forts||[]){let [w,h]=wallLocal14(f);c.save();c.translate(f.x,f.y);c.rotate(wallYaw14(f));c.fillStyle='#80634080';c.fillRect(-w-4,-h-4,w*2+8,h*2+8);c.restore()}
 for(let p of s.scars||[]){
  let g=c.createRadialGradient(p.x,p.y,7,p.x,p.y,84);
  g.addColorStop(0,'#271911');g.addColorStop(.55,'#482b1dd1');g.addColorStop(1,'#603c1a00');c.fillStyle=g;c.fillRect(p.x-85,p.y-85,170,170)
 }
 fieldQuery=spatial(typeof ecologyFarm22==='function'?plantations.concat(farmPlots22(s)):plantations);
 poolQuery22=spatial(typeof ecologyPools22==='function'?ecologyPools22(s):[]);
 // Muted scattered soil grain independent of the repeating source imagery.
 for(let i=0;i<48000;i++){
  c.fillStyle=i%2?'#20180829':'#ffe8b424';
  c.fillRect(borderland.left+r()*borderland.width,borderland.top+r()*borderland.height,2+r()*12,2+r()*5)
 }
}
// GPU terrain chunks are immutable until a building pad, road, season or
// world revision changes. Camera translation no longer retriangulates the
// same thousands of height samples every display frame.
const groundChunks15=new Map();let groundChunkRevision15=-1;
function landChunks15(d,R,height,tint){
 if(groundChunkRevision15!==landRevision){groundChunks15.clear();groundChunkRevision15=landRevision}
 const block=d*6,L=borderland.left,T=borderland.top;
 const fromX=Math.max(0,Math.floor((cam.x-R-L)/block)),toX=Math.min(Math.ceil(borderland.width/block),Math.ceil((cam.x+R-L)/block));
 const fromY=Math.max(0,Math.floor((cam.y-R-T)/block)),toY=Math.min(Math.ceil(borderland.height/block),Math.ceil((cam.y+R-T)/block));
 for(let j=fromY;j<toY;j++)for(let i=fromX;i<toX;i++){
  const x=L+i*block,y=T+j*block,X=Math.min(x+block,borderland.right),Y=Math.min(y+block,borderland.bottom);
  if(perspective13()?!ringTileVisible23(x,y,X,Y,height((x+X)*.5,(y+Y)*.5),250):!onScene((x+X)*.5,(y+Y)*.5,block*.75+235))continue;
  const key=d+'/'+i+'/'+j;let mesh=groundChunks15.get(key);
  if(!mesh){
   mesh=M.template15(()=>{
    for(let a=x;a<X;a+=d)for(let b=y;b<Y;b+=d){
     const A=Math.min(a+d,X),B=Math.min(b+d,Y),p=height(a,b),q=height(A,b),r=height(A,B),t=height(a,B);
     M.tri(a,b,p,A,b,q,A,B,r,tint,1);M.tri(a,b,p,A,B,r,a,B,t,tint,1)
    }
   });
   if(groundChunks15.size>=1250)groundChunks15.delete(groundChunks15.keys().next().value);
   groundChunks15.set(key,mesh)
  }
  M.append15(mesh)
 }
}
// Perspective cameras use a second, low-cost terrain ring all the way to
// the far atmospheric horizon. It samples the same collision height field as
// the near tiles, and fans every shared edge onto its *exact* fine vertices.
// This is purely rendering: it never changes movement, placement, or saves.
const farChunks23=new Map();let farChunkRevision23=-1;
function ringTileVisible23(x,y,X,Y,z,pad=480){
 const v=view3,rad=Math.hypot(X-x,Y-y)*.5+pad,px=(x+X)*.5,py=(y+Y)*.5;
 const [a,b,d]=streetCoords13(px,py,z),hx=sx/(2*v.focal),hy=sy/(2*v.focal);
 if(Math.hypot(px-v.eye[0],py-v.eye[1])>8750+rad)return false;
 return d> -rad&&Math.abs(a)<d*hx+rad*Math.hypot(1,hx)&&Math.abs(b)<d*hy+rad*Math.hypot(1,hy)
}
function farTerrain23(d,R,height,tint){
 if(!perspective13()||view3.software||!view3.directLighting15)return 0;
 if(farChunkRevision23!==landRevision){farChunks23.clear();farChunkRevision23=landRevision}
 const v=view3,B=d*6,T=B*4,L=borderland.left,U=borderland.top;
 const lx=Math.max(0,Math.floor((cam.x-R-L)/B)),rx=Math.min(Math.ceil(borderland.width/B),Math.ceil((cam.x+R-L)/B));
 const ly=Math.max(0,Math.floor((cam.y-R-U)/B)),ry=Math.min(Math.ceil(borderland.height/B),Math.ceil((cam.y+R-U)/B));
 const near={l:L+lx*B,r:Math.min(borderland.right,L+rx*B),t:U+ly*B,b:Math.min(borderland.bottom,U+ry*B)};
 const radius=8750,fromX=Math.max(0,Math.floor((v.eye[0]-radius-L)/T)),toX=Math.min(Math.ceil(borderland.width/T),Math.ceil((v.eye[0]+radius-L)/T));
 const fromY=Math.max(0,Math.floor((v.eye[1]-radius-U)/T)),toY=Math.min(Math.ceil(borderland.height/T),Math.ceil((v.eye[1]+radius-U)/T));
 let triangles=0;
 for(let j=fromY;j<toY;j++)for(let i=fromX;i<toX;i++){
  const x=L+i*T,y=U+j*T,X=Math.min(x+T,borderland.right),Y=Math.min(y+T,borderland.bottom);
  if(x>=near.l&&X<=near.r&&y>=near.t&&Y<=near.b)continue;
  if(!ringTileVisible23(x,y,X,Y,280,520))continue;
  // Only near-boundary tiles depend on the ring's current rectangular hole.
  // Most of the far landscape remains cached when the camera translates.
  const seam=X>=near.l&&x<=near.r&&Y>=near.t&&y<=near.b;
  const key=d+'/'+i+'/'+j+(seam?'/'+[Math.max(x,near.l),Math.min(X,near.r),Math.max(y,near.t),Math.min(Y,near.b)].join('/'):'');
  let entry=farChunks23.get(key);
  if(!entry){
   let n=0;
   const mesh=M.template15(()=>{
    const pt=(a,b)=>[a,b,height(a,b)];
    for(let a=x;a<X;a+=B)for(let b=y;b<Y;b+=B){
     const A=Math.min(a+B,X),D=Math.min(b+B,Y);
     if(a>=near.l&&A<=near.r&&b>=near.t&&D<=near.b)continue;
     const sameX=a>=near.l&&A<=near.r,sameY=b>=near.t&&D<=near.b;
     const stitched=[sameX&&b===near.b,sameY&&A===near.l,sameX&&D===near.t,sameY&&a===near.r];
     const corners=[[a,b],[A,b],[A,D],[a,D]];
     if(!stitched.some(Boolean)){
      const p=corners.map(c=>pt(...c));M.tri(...p[0],...p[1],...p[2],tint,1);M.tri(...p[0],...p[2],...p[3],tint,1);n+=2;continue
     }
     const center=pt((a+A)*.5,(b+D)*.5),rim=[];
     for(let side=0;side<4;side++){
      const p=corners[side],q=corners[(side+1)%4],len=Math.hypot(q[0]-p[0],q[1]-p[1]);
      const count=stitched[side]?Math.max(1,Math.ceil(len/d)):1;
      for(let k=0;k<count;k++){const t=stitched[side]?(side<2||k===0?Math.min(1,k*d/len):(len-(count-k)*d)/len):0;rim.push(pt(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t))}
     }
     for(let k=0;k<rim.length;k++){M.tri(...center,...rim[k],...rim[(k+1)%rim.length],tint,1);n++}
    }
   });
   if(farChunks23.size>=440)farChunks23.delete(farChunks23.keys().next().value);
   entry={mesh,n};farChunks23.set(key,entry)
  }
  M.append15(entry.mesh);triangles+=entry.n
 }
 return triangles
}
function landMesh(){
 const v=view3,d=v.vista?(v.software?64:40):v.street?(v.software?30:20):zoom<.42?72:zoom<.8?44:zoom<1.5?(v.software?42:32):zoom<2.5?22:14;
 const R=v.vista?streetRange13()+550:v.street?streetRange13()+110:Math.min(10600,.55*Math.hypot(sx,sy/v.up)/zoom+360);
 const startX=Math.max(borderland.left,Math.floor((cam.x-R)/d)*d),endX=Math.min(borderland.right,cam.x+R);
 const startY=Math.max(borderland.top,Math.floor((cam.y-R)/d)*d),endY=Math.min(borderland.bottom,cam.y+R);
 const tint=0xf0f0ed;
 // Cache a bounded height field with the full map coordinate range.
 if(landTiles.size>180000)landTiles.clear();
 function height(x,y){
  let key=x*32768+y;
  if(!landTiles.has(key))landTiles.set(key,Math.abs(x-river(y))<48?-12:groundZ(x,y));
  return landTiles.get(key)
 }
 if(view3.directLighting15){landChunks15(d,R,height,tint);farTerrain23(d,R,height,tint)}else for(let y=startY;y<endY;y+=d){
  let Y=Math.min(y+d,borderland.bottom);
  for(let x=startX;x<endX;x+=d){
   let X=Math.min(x+d,borderland.right);
   let a=height(x,y);
   if(!onScene(x,y,d+170,a)&&!onScene(x,y,d+180,a+155))continue;
   let b=height(X,y),e=height(X,Y),f=height(x,Y);
   M.tri(x,y,a,X,y,b,X,Y,e,tint,1);M.tri(x,y,a,X,Y,e,x,Y,f,tint,1)
  }
 }
 // A curved shallow shelf prevents coarse terrain triangles from breaking
 // the shoreline. The actual water surface is layered with moving ripples.
 const dy=zoom<.75?24:12;
 for(let y=startY;y<endY;y+=dy){
  let Y=Math.min(y+dy,borderland.bottom),x=river(y),X=river(Y);
  if(!onScene(x,y,180))continue;
  for(let side of [-1,1])for(let i=0;i<3;i++){
   const spread=[49,59,73,100],a=spread[i]*side,b=spread[i+1]*side;
   let p=height(x+a,y)+.12,q=height(x+b,y)+.12,r=height(X+b,Y)+.12,s=height(X+a,Y)+.12;
   M.tri(x+a,y,p,x+b,y,q,X+b,Y,r,tint,1);M.tri(x+a,y,p,X+b,Y,r,X+a,Y,s,tint,1)
  }
  const low=-4.1,phase=(typeof sky!=='undefined'?sky.t:animClock)*1.5;
  for(let i=-3;i<3;i++){
   let a=x+i*20,b=X+i*20,wave=Math.sin(y*.13+phase+i*.79)*.18,endWave=Math.sin(Y*.13+phase+i*.79)*.18;
   let color=(i===-3||i===2)?0x528782:i===-2||i===1?0x3f767b:0x346a77;
   M.tri(a,y,low+wave,a+20,y,low+wave,b+20,Y,low+endWave,color,3);
   M.tri(a,y,low+wave,b+20,Y,low+endWave,b,Y,low+endWave,color,3)
  }
 }
}
function farmPlots22(g){
 const result=[],turns=[[0,1],[0,-1],[1,0],[-1,0]];
 for(const b of g.sites){
  if(b.k!=='farm'||b.breaking)continue;
  const rot=b.rot||0,co=Math.cos(rot*Math.PI/2),si=Math.sin(rot*Math.PI/2);
  for(const size of [.48,.34]){
   let chosen=null;
   for(const [dx,dy] of turns){
    const reach=dx?82:59,x=b.x+(dx*co-dy*si)*reach,y=b.y+(dx*si+dy*co)*reach,marg=size*54;
    if(x<borderland.left+60||x>borderland.right-60||y<borderland.top+60||y>borderland.bottom-60||wet(x,y))continue;
    if(typeof roadClear12==='function'&&roadClear12(g,x,y,marg))continue;
    if(g.sites.some(o=>o.id!==b.id&&Math.hypot(x-o.x,y-o.y)<marg+(o.k==='hall'?78:40)))continue;
    if((g.forts||[]).some(f=>typeof wallGap==='function'&&wallGap({x,y},f)<marg))continue;
    chosen={x,y,z:size,i:b.id*17+1237,owner:b.id,yaw:rot*Math.PI/2+(dx?Math.PI/2:0)};break
   }
   if(chosen){result.push(chosen);break}
  }
 }
 return result
}
function farmColor22(a,b,t){
 const c=(shift)=>Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t);
 return c(16)*65536+c(8)*256+c(0)
}
function pasture(x,y,k,j,plot=null){
 let z=groundZ(x,y);
 const cropScale=perspective13()?view3.focal/Math.max(10,Math.hypot(x-view3.eye[0],y-view3.eye[1],z-view3.eye[2])):zoom;
 if(!onScene(x,y,130,z))return;
 const farm=plot?.owner&&s.sites.find(b=>b.id===plot.owner);
 if(plot?.owner&&(!farm||farm.build||farm.breaking))return;
 if(!farm&&terrainClears(x,y,135,115).some(b=>Math.hypot(x-b.x,y-b.y)<b.rad+60))return;
 // Contour-following narrow furrows with individually rooted stalks. Shallow
 // bands are triangulated across the natural relief instead of raised boxes.
 const yaw=plot?.yaw??((j*.819)%6.283),co=Math.cos(yaw),si=Math.sin(yaw),r=rng(j*347+91),len=74*k;
 const q=typeof s.day==='number'?Math.floor((s.day-1)/10)%4:renderSeason20(),stats=farm&&typeof ecologyFarm22==='function'?ecologyFarm22(s,farm):typeof ecologySample22==='function'?ecologySample22(s,x,y):{moisture:55,water:58};
 const m=stats.moisture,healthy=(stats.health??95)/100,growth=q===3?0:Math.max(.38,healthy*Math.max(.36,1-Math.max(0,32-m)*.014-Math.max(0,m-82)*.018))*[.55,.88,1,0][q];
 const soil=q===3?0x99978a:farmColor22(0x8d7956,0x493c2b,Math.min(1,m/100)),baseGrain=[0x739349,0x91a156,0xc5a45d,0xa4a294][q];
 const grain=farmColor22(baseGrain,m<32?0xa18b4e:0x778155,Math.min(.85,(1-healthy)*.9+Math.max(0,32-m)*.018));
 const mud=m>82&&q!==3,crop=q!==3&&(!farm||farm.open&&farm.staff>0);

 function p(dx,dy,lift=.12){let a=x+dx*co-dy*si,b=y+dx*si+dy*co;return [a,b,groundZ(a,b)+lift]}
 M.base();
 let stride=cropScale>1.5?16:32;
 for(let n=-5;n<=5;n++){
  let off=n*9*k;
  for(let a=-len;a<len;a+=stride){
   const b=Math.min(a+stride,len);
   let A=p(a,off-4*k),B=p(b,off-4*k),C=p(b,off+4*k),D=p(a,off+4*k);
   if(mud&&n%3===0){const a1=p(a,off-1.1*k,.23),a2=p(b,off-1.1*k,.23),a3=p(b,off+1.1*k,.23),a4=p(a,off+1.1*k,.23);M.face(a1,a2,a3,0x637778,3);M.face(a1,a3,a4,0x637778,3)}
   const color=cropScale<.50&&crop?n%2?soil:grain:n%2?soil:farmColor22(soil,0x42382a,.16);
   M.face(A,B,C,color);M.face(A,C,D,color);
   if(crop&&cropScale>.50){
    // Intermittent, tufted wheat rows have an uneven raised canopy and
    // rooted edges rather than long solid tubes. Individual stems resolve
    // on approach; the same rows persist at low zoom.
    const base=p(a,off-2.5*k,.15),other=p(b,off-2.5*k,.15),side=p(b,off+2.5*k,.15),end=p(a,off+2.5*k,.15);
    const h=(2.3+r()*1.3)*k*growth,P=p(a+r()*2,off, h),Q=p(b-r()*2,off,h*(.76+r()*.37));
    M.face(base,other,Q,grain,6);M.face(base,Q,P,grain,6);M.face(P,Q,side,grain,6);M.face(P,side,end,grain,6);
    if(cropScale>1.25){const T=p((a+b)*.5,off+r()*2-1,h+1.4*k*growth);M.face(base,P,T,grain,6);M.face(T,Q,other,grain,6)}
   }
  }
  if(cropScale>1.75&&crop)for(let m=-len;m<len;m+=Math.max(5,9*k)){
   let A=p(m+2*r(),off+r()*3-1.5),h=(3.2+r()*3.8)*k*growth;
   const w=typeof windAt==='function'?windAt(A[0],A[1]):Math.sin(animClock*2+m);
   const dx=w*.29*h*(typeof sky!=='undefined'?sky.dx:1),dy=w*.29*h*(typeof sky!=='undefined'?sky.dy:.22);
   const mid=[A[0]+dx*.3,A[1]+dy*.3,A[2]+h*.59],tip=[A[0]+dx,A[1]+dy,A[2]+h*(1-.07*w)];
   if(cropScale>4.2&&farm&&(view3.loadBudget22??1)>.8){
    M.rod(A,mid,.22*k,0x9c8841,.17*k,3,6);M.rod(mid,tip,.17*k,0x9c8841,.1*k,3,6);
    M.gem(tip[0],tip[1],tip[2],.54*k,.50*k,1.32*k,grain,4,6)
   }else{
    // Crossed tapered stem and ear silhouettes preserve the shape under
    // orbiting without allocating multiple tiny cylinders to every stalk.
    const a=[A[0]-.22*k,A[1],A[2]],b=[A[0]+.22*k,A[1],A[2]],c=[mid[0]-.16*k,mid[1],mid[2]],d=[mid[0]+.16*k,mid[1],mid[2]];
    M.face(a,b,c,0x9c8841,6);M.face(b,d,c,0x9c8841,6);M.face(c,d,tip,0x9c8841,6);
    const T=[tip[0],tip[1],tip[2]+1.32*k],B=[tip[0],tip[1],tip[2]-.7*k];
    const l=[tip[0]-.55*k,tip[1],tip[2]],r=[tip[0]+.55*k,tip[1],tip[2]],u=[tip[0],tip[1]-.50*k,tip[2]],v=[tip[0],tip[1]+.50*k,tip[2]];
    M.face(B,l,T,grain,6);M.face(B,r,T,grain,6);M.face(B,u,T,grain,6);M.face(B,v,T,grain,6)
   }
  }
 }
 if(cropScale>.75)for(let sign of [-1,1]){
  for(let i=-3;i<=3;i++){
   let A=p(i*23*k,sign*54*k);
   M.rod(A,[A[0],A[1],A[2]+10*k],.73*k,0x71543a,.53*k,4);
   if(i<3){
    let B=p((i+1)*23*k,sign*54*k,6*k);A[2]+=6*k;M.rod(A,B,.56*k,0x927044,.53*k,4)
   }
  }
 }
}
// Weathered, irregular bedrock chunks. The same boulders keep their original
// gameplay footprint and position; their visible surfaces are no longer gems.
function naturalRock18(x,y,z,rx,ry,h,color,quality,yaw,seed){
 const r=rng(seed),n=quality?8:6,angles=[],facets=[],rings=[];
 for(let j=0;j<n;j++){angles.push((j+(r()-.5)*.44)*Math.PI*2/n);facets.push(.76+r()*.38)}
 M.base(x,y,z,yaw);
 const p=(j,rad,height,dx=0,dy=0)=>[Math.cos(angles[j])*rx*rad*facets[j]+rx*dx,Math.sin(angles[j])*ry*rad*facets[j]+ry*dy,height];
 for(let j=0;j<3;j++){
  let row=[],shift=(r()-.5)*.25,rad=[1,.93,.51][j],height=[-.13,.31,.78][j];
  for(let i=0;i<n;i++)row.push(p(i,rad*(.93+r()*.15),h*(height+(r()-.5)*.23),shift*j*.4,shift*j*.2));
  rings.push(row)
 }
 const crown=[rx*(r()-.5)*.38,ry*(r()-.5)*.32,h*(.84+r()*.16)];
 const shade=(f,green=0)=>((Math.min(255,((color>>16)&255)*f*(1-green*.18))|0)<<16)|((Math.min(255,((color>>8)&255)*f*(1+green*.09))|0)<<8)|(Math.min(255,(color&255)*f*(1-green*.29))|0);
 for(let i=0;i<n;i++){
  const j=(i+1)%n;
  for(let k=0;k<2;k++){
   const c=shade(.79+r()*.29,k===1?r()*.4:0);
   M.face(rings[k][i],rings[k][j],rings[k+1][i],c,18);M.face(rings[k][j],rings[k+1][j],rings[k+1][i],c,18)
  }
  M.face(rings[2][i],rings[2][j],crown,shade(.88+r()*.21,r()*.45),18)
 }
}
function shrubFallback18(o,z,quality){
 M.base(o.x,o.y,z,Math.sin(o.x)*3);
 const r=rng((o.x*617+o.y*357)|0),color=renderSeason20()===2?0x8e7841:renderSeason20()===3?0x8a9384:0x5c773c;
 const k=quality?7:4;
 for(let j=0;j<k;j++){
  const a=j*2.4,rad=(r()*.09+.12)*o.s,dx=Math.cos(a)*rad,dy=Math.sin(a)*rad,h=o.s*(.13+r()*.12);
  M.rod([0,0,.2],[dx,dy,h],o.s*.014,0x685c3b,.04,3);
  const c=j%2?color:renderSeason20()===3?0x9ca592:0x71864b;
  M.gem(dx,dy,h*.72,o.s*(.09+r()*.07),o.s*(.09+r()*.06),h*.65,c,quality?6:5,4)
 }
}
// One jittered, deterministic grid is sampled at all camera scales, with
// stable positions and a bounded triangle/draw budget. Biome and correlated
// meadow communities vary density, blade height and color over whole hills.
const meadowCells18=new Map(),meadowTemplates18=new Map();
let meadowRevision18=-2;
function meadowCell18(x,y,step,clear){
 if(meadowRevision18!==landRevision||meadowCells18.size>48000){meadowCells18.clear();meadowRevision18=landRevision}
 const key=step+'/'+x+'/'+y;if(meadowCells18.has(key))return meadowCells18.get(key);
 const seed=(Math.imul(x|0,4973)+Math.imul(y|0,17971)+(typeof mapProfile22==='function'&&mapProfile22(s)?mapSeed22(s):0))|0,r=rng(seed),A=x+step*r(),B=y+step*r();
 let out=null;
 const field=fieldQuery(A,B,100,95).some(p=>dist({x:A,y:B},p)<90*p.z)||poolQuery22(A,B,65,65).some(p=>Math.hypot(A-p.x,B-p.y)<p.radius);
 if(A>=borderland.left&&A<=borderland.right&&B>=borderland.top&&B<=borderland.bottom&&!wet(A,B)&&!clear(A,B,5)&&
    !(typeof roadClear12==='function'?roadClear12(s,A,B,14):onPath(A,B,paths3,12))&&!field){
  const z=groundZ(A,B),profile=typeof terrainWeights12==='function'?terrainWeights12(A,B):[0,0,0];
  let alpine=profile[0]*terrainSmooth((z-135)/180),arid=profile[1],fen=profile[2];
  const riverDistance=Math.abs(A-river(B)),waterEdge=riverDistance>68&&riverDistance<115;
  const community=grassCommunity18(A,B),lush=terrainSmooth((community-.28)/.42);
  const reed=waterEdge&&r()<.82||fen>.53&&r()<(.20+lush*.40);
  const treeShade=treeQuery(A,B,82,82).some(o=>Math.hypot(o.x-A,o.y-B)<o.s*.32);
  const coverage=reed?.9:(.32+lush*.62)*(1-alpine*.8)*(1-arid*.64)*(treeShade?.54:1)*(renderSeason20()===3?.43:1);
  if(r()<coverage){
   // Site skirt vegetation is slightly taller than lawn; old-growth reeds
   // are grouped near the river rather than uniformly scattered at random.
   const growth=(renderSeason20()===3?.62:reed?1.8:.76+lush*.64+r()*.50)*(1-alpine*.42);
   const type=renderSeason20()===3?3:reed?4:arid>.5||renderSeason20()===2?2:treeShade||lush>.66?0:1;
   out={A,B,z,seed,growth,type,yaw:r()*6.283,variant:(r()*3)|0,rank:r(),lush}
  }
 }
 meadowCells18.set(key,out);return out
}
const meadowColors18=[
 [0x465b2d,0x6e8847,0x8b995d], // rich meadow and shade
 [0x596b36,0x829750,0x9eaa67], // sunlight
 [0x78723d,0x9b9657,0xb9ac70], // dry grasses
 [0x8e9586,0xafb4a1,0xc3c8b8], // frost
 [0x4b6539,0x73904a,0x969c55]  // reeds
];
function grassPatch18(type,detail,variant,phase,bloom=1){
 const r=rng((type+1)*26977+variant*9319),wind=(phase-.25)*.23;
 const [base,tip,light]=meadowColors18[type],reed=type===4;
 const bladeCount=detail===2?22:detail===1?12:7,clumps=detail===2?4:3;
 for(let j=0;j<bladeCount;j++){
  const group=j%clumps,a=group*2.39996+variant*.7,dist=group===0?0:3.0+group*1.75;
  const theta=r()*6.283,c=Math.cos(theta),d=Math.sin(theta),angle=r()*6.283;
  const radius=1.5+r()*2.5,dx=Math.cos(a)*dist+Math.cos(angle)*radius,dy=Math.sin(a)*dist+Math.sin(angle)*radius;
  const broad=variant===2&&type<2&&j%4===0;
  const h=(2.1+r()*3.9)*(reed?1.6:broad?.72:1),w=(reed?.42:broad?.57:.24+r()*.25)*(detail===0?1.45:1),bend=(.12+wind)*h;
  const sideX=c*h*(.16+r()*.15)+bend,sideY=d*h*.25;
  const L=[dx-d*w,dy+c*w,-.25],R=[dx+d*w,dy-c*w,-.25],end=[dx+sideX,dy+sideY,h*(1-.07*phase)];
  const midL=[dx+sideX*.42-d*w*.63,dy+sideY*.42+c*w*.63,h*.57],midR=[dx+sideX*.42+d*w*.63,dy+sideY*.42-c*w*.63,h*.57];
  if(detail===0){M.face(L,R,end,j%3===0?light:j%2?tip:base,6)}
  else{
   M.face(L,R,midR,base,6);M.face(L,midR,midL,j%2===0?tip:base,6);M.face(midL,midR,end,j%3===0?light:tip,6);
   if(detail===2&&j%5===0)M.face(midL,[dx+sideX*.36,dy+sideY*.36,h*.60],end,light,6)
  }
  if(detail===2&&reed&&j%5===0){
   // Mature reed seed heads are elongated, not a monochrome blob.
   M.rod([end[0],end[1],end[2]-.6],[end[0]+.5,end[1]+.12,end[2]+2.1],.30,0x82734d,.17,4,6)
  }
 }
 // Species-diverse wildflower patches: pale daisies, buttercups, purple
 // thistles, and poppies, plus folded leaves. Petals are non-foliage material
 // (24) so the seasonal grass shader cannot tint them green or straw.
 if(detail===2&&type<2&&variant!==0&&bloom){
  for(let j=0;j<2;j++){
   const x=(r()-.5)*10,y=(r()-.5)*10,h=3.4+r()*2.8,u=x+wind*1.5,v=y+.4+r()*.35;
   const kind=(variant*2+j)%4,n=kind===0?7:kind===1?5:kind===2?6:4;
   const petal=[0xe5dfc8,0xe0b94e,0x83739f,0xad513b][kind],center=[0xb48a3d,0x8b6927,0x5c3e6d,0x493426][kind];
   const size=[.59,.46,.44,.68][kind],head=[u,v,h],low=[u,v,h-.1],cx=x+wind*.46,cy=y+.15;
   M.face([x-.11,y,0],[x+.11,y,0],[cx+.08,cy,h*.54],0x567745,6);
   M.face([x-.11,y,0],[cx+.08,cy,h*.54],[cx-.08,cy,h*.54],0x597c48,6);
   M.face([cx-.08,cy,h*.54],[cx+.08,cy,h*.54],head,0x62864d,6);
   M.face([cx,cy,h*.44],[cx+1.08,cy+.45,h*.37],[cx+.55,cy+.24,h*.60],0x638448,6);
   M.face([cx,cy,h*.69],[cx-.97,cy-.36,h*.59],[cx-.57,cy-.16,h*.77],0x78994d,6);
   for(let k=0;k<n;k++){
    const a=(k+.1)*6.283/n,b=(k-.24)*6.283/n,c=(k+.24)*6.283/n;
    const root=[u+Math.cos(a)*size*.22,v+Math.sin(a)*size*.22,h+.03],
      left=[u+Math.cos(b)*size*.76,v+Math.sin(b)*size*.76,h+.07],right=[u+Math.cos(c)*size*.76,v+Math.sin(c)*size*.76,h+.13],
      tip=[u+Math.cos(a)*size*1.04,v+Math.sin(a)*size*1.04,h+.15+(kind===2?.28:0)];
    M.face(root,left,tip,petal,24);M.face(root,tip,right,petal,24);
    const a2=(k+1)*6.283/n;
    M.face(low,[u+Math.cos(k*6.283/n)*size*.27,v+Math.sin(k*6.283/n)*size*.27,h+.13],[u+Math.cos(a2)*size*.27,v+Math.sin(a2)*size*.27,h+.13],center,24)
   }
  }
 }

}
function drawMeadow18(R,clear){
 const v=view3,soft=!!v.software,quality=zoom,street=!!v.street;
 if(zoom<(soft?1.25:.45)&&!street)return;
 const foliage=(typeof graphics20!=='undefined'?[.40,.73,1,1.30][graphics20.foliage]:1)*(view3.loadBudget22??1);
 const step=soft?38:foliage<.48?42:foliage<.75?32:22,range=Math.min(R,street?(soft?280:645):v.vista?(soft?350:850):soft?570:950);
 const X=Math.floor((cam.x-range)/step)*step,Y=Math.floor((cam.y-range)/step)*step,patches=[];
 for(let y=Y;y<cam.y+range;y+=step)for(let x=X;x<cam.x+range;x+=step){
  if(x<borderland.left-step||x>borderland.right||y<borderland.top-step||y>borderland.bottom||!onScene(x+step*.5,y+step*.5,45))continue;
  const p=meadowCell18(x,y,step,clear);if(!p||!onScene(p.A,p.B,25,p.z))continue;
  const d=perspective13()?Math.hypot(p.A-v.eye[0],p.B-v.eye[1],p.z-v.eye[2]):Math.hypot(p.A-cam.x,p.B-cam.y);
  const px=perspective13()?v.focal/Math.max(25,d):zoom,height=5*p.growth*px;
  if(height<1.65||soft&&height<3.2)continue;
  // Smooth distribution change across distance using the fixed seeded rank;
  // distant tuft geometry gracefully gives way to macro texture pigment.
  const detail=height>18&&!soft?2:height>7&&!soft?1:0;
  if(p.rank>Math.min(1,.32+height*.17))continue;
  patches.push({p,detail,d,height})
 }
 // Stable nearest-first triangle budget: 55k GPU grass triangles at worst,
 // 13k software. Geometry never grows with overall 5×5 world size.
 const limit=soft?4600:Math.round(48000*foliage*Math.min(1,view3.renderScale15||1));let used=0;
 patches.sort((a,b)=>a.d-b.d);
 const climate=typeof sky!=='undefined'&&typeof windAt==='function';
 const bloomStrength=typeof s.day==='number'?(s.day%40>0&&s.day%40<=19?Math.min(1,(s.day%40)/5,(21-s.day%40)/4):0):1;
 for(const e of patches){
  const {p}=e,bloom=Number(p.rank<bloomStrength&&p.type<2&&p.variant!==0);let {detail}=e,estimate=detail===2?(p.type===4?156:bloom?124:80):detail===1?36:7;
  if(used+estimate>limit){if(used+7>limit)break;detail=0;estimate=7}used+=estimate;
  const wind=climate?windAt(p.A,p.B):.65+.35*Math.sin(p.A*.021+p.B*.025+animClock*2.6);
  // Eight wind poses cycle in small increments, preserving individual root
  // positions and ensuring most instances share the same uploaded mesh.
  const phase=Math.max(0,Math.min(6,Math.round(wind*3.5))),localPhase=phase/3.5;
  const yaw=climate?Math.atan2(sky.dy,sky.dx)+(p.yaw/6.283-.5)*.44:p.yaw,scale=p.growth;
  if(v.directLighting15&&typeof M.template15==='function'&&typeof M.instance15==='function'){
   const key=p.type+'/'+detail+'/'+p.variant+'/'+phase+'/'+(detail===2?bloom:0);
   let mesh=meadowTemplates18.get(key);
   if(!mesh){mesh=M.template15(()=>{M.base();grassPatch18(p.type,detail,p.variant,localPhase,bloom)});meadowTemplates18.set(key,mesh)}
   M.instance15(mesh,p.A,p.B,p.z-.34,yaw,scale)
  }else{M.base(p.A,p.B,p.z-.34,yaw,scale);grassPatch18(p.type,detail,p.variant,localPhase,bloom)}
 }
 return {patches:patches.length,triBudget:used}
}
function drawEcoPools22(R,quality,clear){
 for(const p of poolQuery22(cam.x,cam.y,R,R)){
  if(!onScene(p.x,p.y,p.radius+18)||clear(p.x,p.y,p.radius)||wet(p.x,p.y)||Math.abs(p.x-river(p.y))<108)continue;
  if(typeof roadClear12==='function'&&roadClear12(s,p.x,p.y,p.radius+10))continue;
  if(fieldQuery(p.x,p.y,100,100).some(f=>Math.hypot(f.x-p.x,f.y-p.y)<p.radius+60*f.z))continue;
  const water=ecologySample22(s,p.x,p.y),r=p.radius*Math.max(.20,Math.min(1.12,(water.water-30)/49+(s.weather==='Rain'?.22:0)));
  if(r<8||water.water<40&&s.weather!=='Rain')continue;
  const z=groundZ(p.x,p.y),n=quality?16:9,rim=[];
  for(let i=0;i<n;i++){
   const a=i/n*Math.PI*2,k=.85+.14*Math.sin(i*2.4+p.i),x=p.x+Math.cos(a)*r*k,y=p.y+Math.sin(a)*r*.73*k;
   rim.push([x,y,groundZ(x,y)])
  }
  if(rim.some(a=>Math.abs(a[2]-z)>8))continue; // no water sheet on a hillside
  const winter=ecoPhase22(s)===3,deep=winter?0x99babe:0x487e82,edge=winter?0xb7c7c2:0x65755c;
  const center=[p.x,p.y,z+.16];M.base();
  for(let i=0;i<n;i++){
   const A=rim[i],B=rim[(i+1)%n],a=[A[0],A[1],A[2]+.17],b=[B[0],B[1],B[2]+.17];
   const c=[p.x+(A[0]-p.x)*.76,p.y+(A[1]-p.y)*.76,groundZ(p.x+(A[0]-p.x)*.76,p.y+(A[1]-p.y)*.76)+.19];
   const d=[p.x+(B[0]-p.x)*.76,p.y+(B[1]-p.y)*.76,groundZ(p.x+(B[0]-p.x)*.76,p.y+(B[1]-p.y)*.76)+.19];
   M.face(a,b,c,edge,3);M.face(b,d,c,edge,3);M.face(c,d,center,deep,3);
   if(quality&&!winter&&i%3===0){
    const h=6+(i+p.i)%5,w=typeof windAt==='function'?windAt(A[0],A[1]):.3;
    M.rod(a,[a[0]+w*2,a[1]+.6,a[2]+h],.40,0x718145,.12,3,6);
    M.rod([a[0]+1,a[1]+2,a[2]],[a[0]+2+w*2,a[1]+3,a[2]+h*.78],.36,0x677c45,.09,3,6)
   }
  }
 }
}
// An inspection overlay, not impassable pipes: only the currently
// selected water-related structure shows its irrigation connections.
function drawEcoNetwork22(){
 if(typeof panel==='undefined'||panel!=='plot'||typeof plotID==='undefined')return;
 const selected=s.sites.find(b=>b.id===plotID&&!b.build&&!b.breaking);
 if(!selected||!['well','farm'].includes(selected.k))return;
 const others=s.sites.filter(b=>!b.build&&!b.breaking&&b.open&&b.staff&&b.k===(selected.k==='well'?'farm':'well'));
 for(const b of others){
  const w=selected.k==='well'?selected:b,f=selected.k==='farm'?selected:b,d=Math.hypot(w.x-f.x,w.y-f.y);
  if(d>380+60*(w.lv||1)||!onScene(f.x,f.y,150)&&!onScene(w.x,w.y,150))continue;
  const data=ecologyWell22(s,w),color=data.water>20?0x71b8cb:0x8d7763,steps=Math.max(4,Math.ceil(d/19));
  M.base();
  for(let i=0;i<steps;i++){
   if(i%2)continue;
   const a=i/steps,c=(i+1)/steps,X=w.x+(f.x-w.x)*a,Y=w.y+(f.y-w.y)*a,U=w.x+(f.x-w.x)*c,V=w.y+(f.y-w.y)*c;
   M.rod([X,Y,groundZ(X,Y)+1.6],[U,V,groundZ(U,V)+1.6],.9,color,.9,4,3)
  }
 }
}
function flora3D(){
 const R=view3.vista?streetRange13()+550:view3.street?streetRange13()+100:Math.min(10600,Math.hypot(sx,sy/view3.up)*.55/zoom+290);
 const quality=zoom<(view3.software?1.85:1.38)?0:zoom<(view3.software?3.5:2.62)?1:2;
 const clear=(x,y,r=0)=>terrainClears(x,y,146+r,146+r).some(b=>b.factor>.3&&Math.hypot(x-b.x,(y-b.y)*(b.ellipse||1.45))<b.rad+r);
 for(let y of ford)if(onScene(river(y),y,150))bridge3D(y,animClock);
 for(let o of fieldQuery(cam.x,cam.y,R,R))pasture(o.x,o.y,o.z,o.i,o);
 if(typeof ecologyPools22==='function')drawEcoPools22(R,quality,clear);
 if(typeof ecologyFarm22==='function')drawEcoNetwork22();
 for(let r of rocks){
  if(!onScene(r.x,r.y,108,groundZ(r.x,r.y)))continue;
  const g=rng(Math.floor(r.x));
  for(let k=0;k<(quality?13:8);k++){
   let X=r.x+(g()-.5)*82,Y=r.y+(g()-.5)*46;
   const z=groundZ(X,Y),yaw=g()*6.28,rx=10+g()*13,ry=11+g()*9,h=9+g()*15;
   naturalRock18(X,Y,z-2.0,rx,ry,h,k%2?0x746f61:0x8c877b,quality,yaw,Math.floor(r.x)*13+k*97)
  }
 }
 for(let o of propQuery(cam.x,cam.y,R,R)){
  if(perspective13()&&!onScene(o.x,o.y,100))continue;
  const z=groundZ(o.x,o.y);
  if(!onScene(o.x,o.y,100,z)||o.post||typeof roadClear12==='function'&&roadClear12(s,o.x,o.y,6))continue;
  M.base(o.x,o.y,z,o.rail?0:Math.sin(o.x)*3);
  if(o.pic===12){
   naturalRock18(o.x,o.y,z-1.7,o.s*.43,o.s*.28,o.s*.43,0x837e70,quality,Math.sin(o.x)*3,(o.x*13+o.y*31)|0);
   if(quality){let x=o.x+o.s*.28,y=o.y+o.s*.12;naturalRock18(x,y,groundZ(x,y)-2,o.s*.25,o.s*.16,o.s*.22,0x746f64,0,Math.sin(o.y)*2,(o.x*71+o.y*23)|0)}
  }else if(o.rail){M.box(0,0,5,11,2,3,0x75401c);M.box(0,0,3,2,2,7,0x684023)}
  else if(o.pic===14){M.box(0,0,11,2,2,24,0x62462c);M.box(0,0,21,21,3,5,0xaf7b3f)}
  else{
   if(!(typeof shrub18==='function'&&shrub18(o,z,quality,animClock)))shrubFallback18(o,z,quality)
  }
 }
 const treeBudget20=(typeof graphics20!=='undefined'?[.40,.75,1,1.45][graphics20.foliage]:1)*(view3.loadBudget22??1);
 let detailTrees20=0;
 for(let o of treeQuery(cam.x,cam.y,R,R)){
  if(perspective13()&&!onScene(o.x,o.y,150))continue;
  const z=groundZ(o.x,o.y);
  if(!onScene(o.x,o.y,140,z)||typeof roadClear12==='function'&&roadClear12(s,o.x,o.y,7))continue;
  if(s.forts?.some(f=>wallGap(o,f)<16)||s.scars?.some(p=>dist(p,o)<79))continue;
  let [px,py]=project(o.x,o.y,z);
  if(!view3.street&&(exploring||follow)&&Math.abs(px-sx*.5)<o.s*zoom*.41&&py>sy*.5&&py<sy*.5+o.s*zoom)continue;
  // Keep every visible tree. Reduce mesh complexity instead of removing trees.
  const d=perspective13()?Math.hypot(o.x-view3.eye[0],o.y-view3.eye[1],z-view3.eye[2]):Math.hypot(o.x-cam.x,o.y-cam.y);
  const pixels=o.s*.67*(perspective13()?view3.focal/Math.max(20,d):zoom);
  // Resolution alone must not promote hundreds of distant trees into a
  // higher geometric tier. Far crowns already use full textured cutouts;
  // keep the equivalent 1080p silhouette budget at ultrawide/4K, and bias
  // distance geometry gently before the adaptive renderer lowers resolution.
  const densityScale=view3.vista&&d>550?Math.min(1,1080/sy):1;
  const budgetScale=d>220?Math.min(1,.68+.32*treeBudget20):1;
  const lodPixels=pixels*densityScale*budgetScale;
  let level=lodPixels<12?-2:lodPixels<29?-1:lodPixels<66?0:lodPixels<140||view3.software?1:2;
  if(level===2){if(detailTrees20++>=Math.round(16*treeBudget20*Math.min(1,view3.renderScale15||1))&&d>180)level=1}
  if(treeBudget20<.5&&d>260)level=Math.min(level,0);
  tree3D(o,z,level,animClock)
 }
 if(typeof terrainScatter12==='function')terrainScatter12(R,quality,clear);
 for(let e of treeFalls){
  let dt=animClock-e.t;if(dt>=3.3)continue;
  tree3D(e.o,e.z,quality,animClock,clamp(dt*dt*1.14,0,1),e.dir)
 }
 drawMeadow18(R,clear)
}
