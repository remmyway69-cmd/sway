'use strict';
// Terrain is a continuous, shaded height field. Roads, cropped ground, new
// building pads and battle scars repaint the travelled land, not the HUD.
let earth3,landRevision=0,landStamp='',levelSites=()=>[],paths3=[],treeFalls=[],landTiles=new Map();
let baseEarth=null,baseKey='',terrainClears=()=>[],fieldQuery=()=>[],lastRuinCount=-1,lastRoad14='';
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
const climate3=[
  [102,111,87],[110,119,100],[129,136,112],[118,130,111],[101,117,109],
  [112,121,85],[106,126,84],[129,137,103],[126,139,95],[113,128,90],
  [102,127,83],[88,120,65],[127,145,87],[141,147,102],[147,146,96],
  [119,132,84],[116,141,94],[126,148,89],[138,138,96],[151,141,97],
  [119,122,86],[118,142,92],[125,139,91],[147,136,93],[138,129,98]
];
function regionBlend(x,y,map){
 const u=clamp(x/W+1.5,0,3.999999),v=clamp(y/H+1.5,0,3.999999);
 const i=u|0,j=v|0,a=terrainSmooth(u-i),b=terrainSmooth(v-j),r=j*5+i;
 return map[r]*(1-a)*(1-b)+map[r+1]*a*(1-b)+map[r+5]*(1-a)*b+map[r+6]*a*b
}
const climateChannels=[0,1,2].map(k=>climate3.map(c=>c[k]));
// Low-frequency ridges interleaved with erosion gullies, biased away from
// the floodplain. No discontinuities at zone borders or the old map edge.
function regionalZ(x,y){
 const a=.5+.5*Math.sin(.0028*x+.0021*y+1.8*Math.sin(.00153*y));
 const b=.5+.5*Math.sin(.0033*y-.00175*x+1.2*Math.sin(.002*x));
 const c=Math.sin(x*.011+y*.008)*Math.sin(y*.009-x*.006)*.027;
 const shape=.14+.50*a*a+.35*b*b+c+.065*Math.sin(.006*x-.002*y);
 const amp=regionBlend(x,y,relief3),t=terrainSmooth((Math.hypot(x-keep.x,y-keep.y)-460)/440);
 return typeof terrainRelief12==='function'?terrainRelief12(x,y,shape,amp,t):2+shape*(8+amp*t)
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
function createBaseEarth(){
 const key=[terrain,borderland.width,borderland.height,!!art.meadow].join('/');
 if(baseEarth&&key===baseKey)return;
 baseKey=key;
 let width=Math.round(borderland.width*.30),height=Math.round(borderland.height*.30);
 baseEarth=off(width,height);
 // Bake the regional pigmentation and broad roughness at a moderate rate.
 // World-space material microdetail is added by the renderer at display resolution.
 const tex=off(Math.ceil(borderland.width/18),Math.ceil(borderland.height/18)),g=tex.getContext('2d');
 const {width:tw,height:th}=tex,data=g.createImageData(tw,th),px=data.data,R=rng(24391),q=terrain;
 for(let j=0;j<th;j++)for(let i=0;i<tw;i++){
  let x=borderland.left+(i+.5)/tw*borderland.width,y=borderland.top+(j+.5)/th*borderland.height;
  let z=regionalZ(x,y),grit=Math.sin(.017*x+Math.sin(y*.021))*Math.sin(.013*y-.026*x);
  let patches=Math.sin(.0039*x+1.5*Math.sin(.009*y))*Math.sin(.0061*y-.001*x);
  // Varied woodland/grassland tones remain distinct at very low zoom.
  const swale=Math.sin(.0103*x+2.1*Math.sin(.0054*y))*Math.sin(.0086*y+1.8*Math.cos(.0051*x));
  const tussocks=Math.sin(x*.037+Math.cos(y*.043)*2)*Math.sin(y*.028+Math.cos(x*.031)*2);
  let coarse=(patches*.62+grit*.27+Math.sin(.0013*x+.0016*y)*.38)*36+swale*10+tussocks*4+(R()-.5)*8;
  let stone=terrainSmooth((z-73)/95)*terrainSmooth((grit+.2)*.8+patches*.48);
  let wetlands=terrainSmooth((240-Math.abs(x-river(y)))/130);
  let color=[regionBlend(x,y,climateChannels[0]),regionBlend(x,y,climateChannels[1]),regionBlend(x,y,climateChannels[2])];
  let gray=[141,137,126];
  if(q!==3){
   // Cool moist hollows, olive slopes and drier exposed crests.
   const lush=terrainSmooth((patches+swale*.55+.4)*.73);
   color[0]-=lush*18; color[1]-=lush*6; color[2]-=lush*5;
   color[0]+=Math.max(0,-swale)*10; color[2]-=Math.max(0,-swale)*6;
  }
  if(q===1){color[0]+=9;color[1]-=6;color[2]-=7}
  else if(q===2){color[0]+=17;color[1]-=15;color[2]-=8;gray=[149,140,119]}
  else if(q===3){color=[213,217,202];gray=[170,179,176]}
  if(typeof terrainPaint12==='function'){
   const profile=terrainPaint12(x,y,z,grit,patches);
   const {exposed,sand,bog,ice,strata}=profile;
   // Ochre banded sandstone, glacial slate and dark marsh peat. Alpine
   // snow remains above the snowline independent of the calendar season.
   const sandstone=q===3?[190,176,153]:[162+strata*24,117+strata*21,79+strata*22];
   const peat=q===3?[165,180,170]:[73,100,83];
   const slate=q===3?[160,173,178]:[121,126,125];
   for(let c=0;c<3;c++){
    color[c]=color[c]*(1-sand*.82)+sandstone[c]*sand*.82;
    color[c]=color[c]*(1-bog*.64)+peat[c]*bog*.64;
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
  c.save();c.globalCompositeOperation='soft-light';c.globalAlpha=.52;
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
 const stamp=[terrain,s.sites.map(b=>b.id).join(','),s.forts?.map(f=>f.id).join(','),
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
  const rr=o.s*.32;
  oval(c,o.x,o.y,rr*1.34,rr*1.12,terrain===3?'#696f6340':'#34482a31');
  oval(c,o.x,o.y,rr*.70,rr*.63,terrain===3?'#5c655640':'#34422639');
 }
 const bank=[];for(let y=borderland.top-22;y<=borderland.bottom+24;y+=8)bank.push([river(y),y]);
 for(let [w,color] of [[183,'#425d3940'],[162,'#656f416e'],[148,'#ae9b70'],[136,'#b5a580'],[119,'#927c56'],[105,'#557d79']])path(c,bank,color,w);
 const cleared=[],lanes=lotLanes();
 for(let b of s.sites){
  let p=b.k==='hall'||b.k==='towncentre'?136:b.k==='shrine'?116:95;
  if(b.k==='farm')p=117;
  cleared.push({x:b.x,y:b.y,rad:p,z:naturalZ(b.x,b.y),factor:1})
 }
 for(let b of camps)cleared.push({x:b.x,y:b.y,rad:137,z:naturalZ(b.x,b.y),factor:1,ellipse:1,edge:37});
 // Frontier monuments sit on walkable, vegetation-free, weathered pads.
 for(let b of farPosts)if(b.id>=12)cleared.push({x:b.x,y:b.y,rad:b.kind==='cave'?176:114,z:naturalZ(b.x,b.y),factor:1,ellipse:1,edge:b.kind==='cave'?100:29});
 paths3=buildRoadSegments(lanes).concat(typeof roadTerrain12==='function'?roadTerrain12(s):[]);
 // Broad, softly blended dirt shoulders and two worn wheel tracks.
 function paintTrack(track,width){
  path(c,track,'#514d3020',width+13);path(c,track,'#83755740',width+7);
  path(c,track,terrain===3?'#b9b9aca0':'#8c7e62a0',width);
  path(c,track,terrain===3?'#c0c0b358':'#9d92725c',width*.72);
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
  let x=b.x,y=b.y,l=b.k==='hall'||b.k==='towncentre'?93:b.k==='shrine'?75:57;
  oval(c,x,y,l+8,l*.684,'#705e4266');oval(c,x,y,l,l*.65,terrain===3?'#a9a08f':'#b19b78');
  c.fillStyle='#82654677';c.fillRect(x-l*.78,y-l*.4,l*1.56,l*.8);
  for(let i=0;i<55;i++)oval(c,x+(r()-.5)*l*1.8,y+(r()-.5)*l*.96,r()*4+1,r()*2+1,i%2?'#664a286e':'#f0ce9e70')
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
 fieldQuery=spatial(plantations);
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
  if(!onScene((x+X)*.5,(y+Y)*.5,block*.75+235))continue;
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
function landMesh(){
 const v=view3,d=v.vista?(v.software?64:48):v.street?30:zoom<.42?80:zoom<.8?48:zoom<1.5?42:zoom<2.5?24:18;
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
 if(view3.directLighting15)landChunks15(d,R,height,tint);else for(let y=startY;y<endY;y+=d){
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
function pasture(x,y,k,j){
 let z=groundZ(x,y);
 const cropScale=perspective13()?view3.focal/Math.max(10,Math.hypot(x-view3.eye[0],y-view3.eye[1],z-view3.eye[2])):zoom;
 if(!onScene(x,y,130,z)||terrainClears(x,y,135,115).some(b=>Math.hypot(x-b.x,y-b.y)<b.rad+60))return;
 // Contour-following narrow furrows with individually rooted stalks. Shallow
 // bands are triangulated across the natural relief instead of raised boxes.
 const yaw=((j*.819)%6.283),co=Math.cos(yaw),si=Math.sin(yaw),r=rng(j*347+91),len=74*k;
 const soil=terrain===3?0xb8b6a5:0x9e8155,grain=terrain===3?0xdddcd4:terrain===0?0x99aa54:terrain===1?0xc8ad58:0xd3a54b;
 function p(dx,dy,lift=.12){let a=x+dx*co-dy*si,b=y+dx*si+dy*co;return [a,b,groundZ(a,b)+lift]}
 M.base();
 let stride=cropScale>1.5?16:32;
 for(let n=-5;n<=5;n++){
  let off=n*9*k;
  for(let a=-len;a<len;a+=stride){
   const b=Math.min(a+stride,len);
   let A=p(a,off-4*k),B=p(b,off-4*k),C=p(b,off+4*k),D=p(a,off+4*k);
   const color=cropScale<.68&&terrain!==3?n%2?soil:grain:n%2?soil:0x8e7048;
   M.face(A,B,C,color);M.face(A,C,D,color);
   if(terrain!==3&&cropScale>.68){
    let P=p(a,off,1.2),Q=p(b,off,1.4);
    M.rod(P,Q,2.1*k,grain,1.9*k,3)
   }
  }
  if(cropScale>1.75&&terrain!==3)for(let m=-len;m<len;m+=6.3*k){
   let A=p(m+2*r(),off+r()*3-1.5),h=(3.2+r()*3.8)*k;
   const w=typeof windAt==='function'?windAt(A[0],A[1]):Math.sin(animClock*2+m);
   const dx=w*.29*h*(typeof sky!=='undefined'?sky.dx:1),dy=w*.29*h*(typeof sky!=='undefined'?sky.dy:.22);
   const mid=[A[0]+dx*.3,A[1]+dy*.3,A[2]+h*.59],tip=[A[0]+dx,A[1]+dy,A[2]+h*(1-.07*w)];
   M.rod(A,mid,.22*k,0x9c8841,.17*k,3,6);M.rod(mid,tip,.17*k,0x9c8841,.1*k,3,6);
   M.gem(tip[0],tip[1],tip[2],.54*k,.50*k,1.32*k,grain,4,6)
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
const meadowCells15=new Map();
let meadowRevision15=-1;
function meadowCell15(x,y,step,clear){
 if(meadowRevision15!==landRevision||meadowCells15.size>45000){
  meadowCells15.clear();meadowRevision15=landRevision
 }
 const key=step+'/'+x+'/'+y;
 if(meadowCells15.has(key))return meadowCells15.get(key);
 const seed=(x*4973+y)*719,rnd=rng(seed),A=x+step*rnd(),B=y+step*rnd();
 let result=null;
 if(A>=borderland.left&&A<=borderland.right&&B>=borderland.top&&B<=borderland.bottom&&!wet(x,y)&&!wet(A,B)&&!roadNear(A,B,20)&&!onPath(A,B,paths3,12)&&!clear(A,B,2)&&!(typeof roadClear12==='function'&&roadClear12(s,A,B,2))&&!fieldQuery(A,B,95,80).some(p=>dist({x:A,y:B},p)<80*p.z)){
  const z=groundZ(A,B),profile=typeof terrainWeights12==='function'?terrainWeights12(A,B):[0,0,0];
  const alpine=profile[0]*terrainSmooth((z-130)/240),arid=profile[1],fen=profile[2];
  if(rnd()>=Math.max(alpine*.79,arid*.63)){
   const reed=Math.abs(A-river(B))<92||fen>.64&&rnd()<.38;
   const growth=(terrain===3?.48:reed?2.3:1+1.16*rnd())*(1-alpine*.43);
   const base=terrain===3?0x9a9e8c:reed?0x5a7139:arid>.53?0x90834b:terrain===2?0x89874f:0x526d37;
   const tip=terrain===3?0xd4d9ca:reed?0xa5a75b:arid>.53?0xb7aa69:terrain===2?0xb5a568:0x9ab759;
   result={A,B,z,reed,growth,base,tip,seed}
  }
 }
 meadowCells15.set(key,result);return result
}
function flora3D(){
 const R=view3.vista?streetRange13()+550:view3.street?streetRange13()+100:Math.min(10600,Math.hypot(sx,sy/view3.up)*.55/zoom+290);
 const quality=zoom<(view3.software?1.85:1.38)?0:zoom<(view3.software?3.5:2.62)?1:2;
 const clear=(x,y,r=0)=>terrainClears(x,y,146+r,146+r).some(b=>b.factor>.3&&Math.hypot(x-b.x,(y-b.y)*(b.ellipse||1.45))<b.rad+r);
 for(let y of ford)if(onScene(river(y),y,150))bridge3D(y,animClock);
 for(let o of fieldQuery(cam.x,cam.y,R,R))pasture(o.x,o.y,o.z,o.i);
 for(let r of rocks){
  if(!onScene(r.x,r.y,108,groundZ(r.x,r.y)))continue;
  const g=rng(Math.floor(r.x));
  for(let k=0;k<(quality?13:8);k++){
   let X=r.x+(g()-.5)*82,Y=r.y+(g()-.5)*46;
   M.base(X,Y,groundZ(X,Y),g()*6.28);
   M.gem(0,0,1,10+g()*13,11+g()*9,9+g()*23,k%2?0x706b60:0x989180,quality?6:4)
  }
 }
 for(let o of propQuery(cam.x,cam.y,R,R)){
  if(perspective13()&&!onScene(o.x,o.y,100))continue;
  const z=groundZ(o.x,o.y);
  if(!onScene(o.x,o.y,100,z)||o.post||typeof roadClear12==='function'&&roadClear12(s,o.x,o.y,6))continue;
  M.base(o.x,o.y,z,o.rail?0:Math.sin(o.x)*3);
  if(o.pic===12){
   M.gem(0,0,-1,o.s*.43,o.s*.26,o.s*.42,0x878579,quality?6:4);
   if(quality)M.gem(o.s*.28,o.s*.12,-2,o.s*.25,o.s*.16,o.s*.28,0x6f6d66,5)
  }else if(o.rail){M.box(0,0,5,11,2,3,0x75401c);M.box(0,0,3,2,2,7,0x684023)}
  else if(o.pic===14){M.box(0,0,11,2,2,24,0x62462c);M.box(0,0,21,21,3,5,0xaf7b3f)}
  else{
   let tint=terrain===2?0x9a803c:terrain===3?0x8a9384:0x687b3b;
   M.gem(0,0,1,o.s*.27,o.s*.23,o.s*.20,tint,4);
   if(quality)M.gem(o.s*.13,-o.s*.13,2,o.s*.15,o.s*.14,o.s*.17,terrain===3?0xb5baa8:0x839847,4)
  }
 }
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
  const level=pixels<12?-2:pixels<29?-1:pixels<66?0:pixels<140||view3.software?1:2;
  tree3D(o,z,level,animClock)
 }
 if(typeof terrainScatter12==='function')terrainScatter12(R,quality,clear);
 for(let e of treeFalls){
  let dt=animClock-e.t;if(dt>=3.3)continue;
  tree3D(e.o,e.z,quality,animClock,clamp(dt*dt*1.14,0,1),e.dir)
 }
 if(zoom<(view3.software?1.4:.88))return;
 // At strategy zoom each patch is a few blades; close views become a denser
 // bent-blade meadow with coherent gusts rather than a moving green texture.
 const step=view3.street?19:zoom>2.75?17:zoom>1.6?26:44;
 // Tufts, flowering heather and reeds share the ground normal and sway. A
 // deterministic scatter makes camera motion stable and eliminates popping.
 const grassR=view3.vista?Math.min(700,R):view3.street?Math.min(650,R):R;
 for(let y=Math.floor((cam.y-grassR)/step)*step;y<cam.y+grassR;y+=step)for(let x=Math.floor((cam.x-grassR)/step)*step;x<cam.x+grassR;x+=step){
  if(x<borderland.left||x>borderland.right||y<borderland.top||y>borderland.bottom||!onScene(x,y,80))continue;
  const cell=meadowCell15(x,y,step,clear);if(!cell)continue;
  const {A,B,z,reed,growth,base,tip,seed}=cell;
  if(!onScene(A,B,25,z))continue;
  const d=perspective13()?Math.hypot(A-view3.eye[0],B-view3.eye[1],z-view3.eye[2]):Math.hypot(A-cam.x,B-cam.y);
  // Distant grass smaller than a few screen pixels remains in the terrain
  // texture; near paths keep dense moving tufts.
  if(perspective13()&&d>260&&Math.abs((Math.imul(x|0,31)+Math.imul(y|0,37))%7)<(d>480?5:3))continue;
  const rnd=rng(seed^0x5f746d33),climate=typeof sky!=='undefined'&&typeof windAt==='function';
  const wind=climate?windAt(A,B):.8+.4*Math.sin(A*.021+B*.025+animClock*2.6);
  const wx=climate?sky.dx:1,wy=climate?sky.dy:.25;
  M.base(A,B,z-.18);
  const blades=perspective13()&&d>250?3:quality===2?9:quality?6:4;
  for(let j=0;j<blades;j++){
   let dx=(rnd()-.5)*step*.30,dy=(rnd()-.5)*step*.30,h=(2.8+rnd()*4.6)*growth;
   const angle=rnd()*Math.PI*2,c=Math.cos(angle),d=Math.sin(angle);
   const w=(reed?.54:.40+rnd()*.20)*(quality?1:1.25),lean=h*(.18+.36*wind);
   const bendX=wx*lean+c*h*.17,bendY=wy*lean+d*h*.17;
   const left=[dx-d*w,dy+c*w,0],right=[dx+d*w,dy-c*w,0];
   const middleLeft=[dx+bendX*.30-d*w*.57,dy+bendY*.30+c*w*.57,h*.58];
   const middleRight=[dx+bendX*.30+d*w*.57,dy+bendY*.30-c*w*.57,h*.58];
   const end=[dx+bendX,dy+bendY,h*(1-Math.min(.32,wind*.08))];
   M.face(left,right,middleRight,base,6);M.face(left,middleRight,middleLeft,base,6);
   M.face(middleLeft,middleRight,end,tip,6);
   // Tall dune reeds or close blades reveal the sunlit spine.
   if(quality===2&&j%3===0)M.face(middleLeft,[dx+bendX*.30,dy+bendY*.30,h*.59],end,tip,6)
  }
  if(quality===2&&terrain===0&&rnd()<.13){
   M.rod([2,1,0],[3,2,5],.21,base,.13,3);
   M.gem(3,2,5.2,.9,.72,.45,0xe2d685,4)
  }
 }
}
