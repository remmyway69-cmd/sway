'use strict';
// Borderland geography expansion. The 5x5 map rolls continuously from the
// Frostgate alpine range to the eastern sandstone mesas and southern fenland.
// Cave approaches are existing discoverable waystations, not separate levels.
const cavePosts12=[
 ['Icevein Grotto',-4870,-2450,10,'A surveyor left stone samples and a winter strongbox at the cave entrance.',{stone:95,iron:28,gold:45},'cave'],
 ['Rookspire Cavern',-2130,-2650,10,'At the mouth of a dark cavern an abandoned iron cart still has cargo.',{iron:72,gear:16},'cave'],
 ['Hollow Lantern Mine',-1120,-360,10,'The lamps of an abandoned mine lead to a cache at the entrance.',{iron:48,stone:55},'cave'],
 ['Dawnspine Vault',6180,-2520,10,'The limestone cavern once served as a refuge for shepherds. Supplies await at the entrance.',{food:72,stone:45},'cave'],
 ['Copperglass Cleft',7020,720,10,'Mineral veins flank this narrow sandstone cave and a cache of smelting tools.',{iron:82,gold:36},'cave'],
 ['The Amber Warrens',6380,3780,10,'An old caravan cache lies just outside the dry cavern.',{gold:105,food:38},'cave'],
 ['Mosswater Shelter',-3770,2580,10,'A spring-fed cavern shelters a crate of dried grain and timber.',{grain:85,wood:50},'cave'],
 ['Hollow Crown Deep',-4360,4800,10,'A disused refuge in the southern hills yields salvaged building supplies.',{wood:62,stone:70},'cave']
];
// Values are in row-major world order, rather than the game's immutable
// region numbering. Blended between district centers to avoid biome borders.
const terrainRng12=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const alpine12=[1,.91,.78,.83,.94,.69,.55,.29,.55,.72,.38,.23,.04,.26,.49,.31,.11,.025,.17,.38,.46,.24,.12,.27,.47];
const arid12=[.02,.02,.04,.11,.22,.02,.02,.04,.26,.84,.03,.02,.03,.52,1,.05,.06,.13,.56,.89,.09,.08,.12,.42,.72];
const fen12=[.01,.01,.01,.01,.01,.04,.07,.08,.05,.01,.14,.26,.08,.17,.025,.43,.66,.37,.26,.02,.75,.92,.52,.28,.02];
function terrainWeights12(x,y,warp=true){
 // Match terrain paint, vegetation and named biome to the seeded relief
 // space. The relief generator already received transformed coordinates.
 const p=warp&&typeof mapProfile22==='function'&&typeof s!=='undefined'?mapProfile22(s):null;
 if(p){const X=x,Y=y;x=X*p.scaleX+p.dx+130*Math.sin(Y*.0017+p.a);y=Y*p.scaleY+p.dy+100*Math.sin(X*.0014+p.b)}
 return [regionBlend(x,y,alpine12),regionBlend(x,y,arid12),regionBlend(x,y,fen12)]
}
function terrainRelief12(x,y,oldShape,oldAmplitude,settled){
 const [alpine,arid,fen]=terrainWeights12(x,y,false);
 // Two broad crossing ridgelines break into summits with smooth, passable
 // shoulders; small erosion bands follow their transverse valleys.
 const u=.00149*x+.00205*y+1.1*Math.sin(.00114*y);
 const v=.00183*y-.00086*x+.88*Math.sin(.00077*x);
 const ridge=(.5+.5*Math.cos(u))**2.0;
 const saddle=(.5+.5*Math.sin(v))**1.9;
 const erosion=Math.sin(.0066*x+.0027*y)*Math.cos(.0042*y-.0031*x);
 const mountain=48+480*ridge*(.42+.58*saddle)+124*saddle+17*erosion*ridge;
 // Wind-rounded mesas have broad plateaux and layered upper shoulders, not
 // vertical mathematical discontinuities. The low hills keep long valleys.
 const mesaField=.5+.5*Math.sin(.00167*x-.00189*y+Math.cos(.0021*y));
 const mesa=terrainSmooth((mesaField-.26)/.56);
 const badland=24+165*mesa+28*Math.sin(.0057*x+Math.sin(.0025*y))*mesa+42*saddle;
 const rolling=8+oldShape*(55+oldAmplitude*.47)+38*ridge;
 const marsh=6+12*(.5+.5*Math.sin(.0041*x-.0028*y))+23*saddle;
 const rockWeight=alpine*.94,aridWeight=arid*(1-rockWeight)*.91;
 const wetWeight=fen*(1-rockWeight-aridWeight)*.91;
 const baseWeight=1-rockWeight-aridWeight-wetWeight;
 return 2+(rolling*baseWeight+mountain*rockWeight+badland*aridWeight+marsh*wetWeight)*settled;
}
function terrainTitle12(x,y){
 const [alpine,arid,fen]=terrainWeights12(x,y);
 return alpine>.62?'Alpine range':arid>.57?'Sandstone badlands':fen>.5?'Fenland':'Rolling highlands'
}
function terrainPaint12(x,y,z,grit,patches,slope=0,hollow=0){
 const [alpine,arid,fen]=terrainWeights12(x,y);
 const slopeColor=terrainSmooth((z-120)/150);
 const darkRidge=terrainSmooth(grit*.55+patches*.4+.42);
 const fracture=terrainSmooth((slope-.08)/.32),shale=.5+.5*Math.sin(z*.29+x*.0042-y*.0038+Math.sin(y*.011)*1.9);
 const exposed=terrainSmooth(alpine*slopeColor*(.57+.27*darkRidge)+fracture*alpine*.30);
 const sand=arid*(1-exposed);
 const bog=fen*(1-exposed)*(1-sand);
 const strata=.5+.5*Math.sin(z*.12+Math.sin(x*.006+y*.003)*2);
 const ice=terrainSmooth((z-323)/113)*alpine*(1-fracture*.64);
 const alluvial=terrainSmooth((hollow-.25)/.6)*(1-fracture)*(1-exposed)*(1-sand)*(.3+.7*fen);
 return {exposed,sand,bog,ice,strata,shale,alluvial}
}
function caveRock12(x,y,z,rx,ry,height,c,detail,yaw,seed){
 // A layered, irregular rock shell has an angular lower skirt and weathered
 // fractured crown. All rock faces are true world-space triangles.
 const R=terrainRng12(seed),n=detail?8:5,rows=[];
 const C=Math.cos(yaw),S=Math.sin(yaw);
 const p=(a,b,h)=>[x+a*C-b*S,y+a*S+b*C,z+h];
 for(let j=0;j<3;j++){
  const row=[],scale=[1,.74,.36][j],lift=[-.07,.47,.89][j];
  for(let i=0;i<n;i++){
   const a=i*Math.PI*2/n+.115*j,rr=scale*(.86+R()*.24);
   row.push(p(rx*rr*Math.cos(a),ry*rr*Math.sin(a),height*(lift+(R()-.5)*.14)));
  }
  rows.push(row)
 }
 M.base();
 const shade=(v,f)=>((Math.min(255,((v>>16)&255)*f)|0)<<16)|((Math.min(255,((v>>8)&255)*f)|0)<<8)|(Math.min(255,(v&255)*f)|0);
 for(let i=0;i<n;i++){
  const j=(i+1)%n;
  for(let k=0;k<2;k++){let col=shade(c,.87+R()*.24);M.face(rows[k][i],rows[k][j],rows[k+1][i],col,18);M.face(rows[k+1][i],rows[k][j],rows[k+1][j],col,18)}
  M.face(rows[2][i],rows[2][j],p(rx*.07,-ry*.04,height*.98),shade(c,.95+R()*.12),18)
 }
}
function drawCave12(p,z,detail,t,visited=false){
 const seed=(p.id+131)*1141, R=terrainRng12(seed);
 const alpine=p.y< -2000, arid=p.x>5000;
 const wall=arid?0x9b7954:alpine?0x828d8e:0x818078;
 const face=arid?0x806143:0x626961;
 // Tunnel opens towards the usual south-side camera/road approach. There
 // are six-sided stone walls, a dark recessed terminus, a floor, and an
 // unobstructed entrance. Resource interactions occur at the safe mouth.
 M.base(p.x,p.y,z);
 const sections=[
  {y:22,w:25,h:40,dx:0},
  {y:3,w:25,h:36,dx:0},
  {y:-23,w:18,h:31,dx:3},
  {y:-38,w:11,h:23,dx:4}
 ];
 function ring(s){return [[s.dx-s.w,s.y,.1],[s.dx-s.w,s.y,s.h*.55],[s.dx-s.w*.50,s.y,s.h*.90],[s.dx,s.y,s.h],[s.dx+s.w*.63,s.y,s.h*.86],[s.dx+s.w,s.y,s.h*.41],[s.dx+s.w,s.y,.1]]}
 let prev=null;
 for(let sec of sections){
  let row=ring(sec);
  if(prev){for(let i=0;i<6;i++){
   const c=sec.y<-20?0x252724:i%2?0x44433c:0x4b4e47;
   M.face(prev[i],row[i],row[i+1],c);M.face(prev[i],row[i+1],prev[i+1],c)
  }
  M.face(prev[0],prev[6],row[6],0x4a473c);M.face(prev[0],row[6],row[0],0x4a473c)}
  prev=row
 }
 for(let i=0;i<6;i++)M.face(prev[i],prev[i+1],[4,-39,6],0x171a18);
 // Portal surround. Paired inner/outer rock rings leave the entrance open.
 const outer=ring({y:21,w:43,h:58,dx:0}),inner=ring(sections[0]);
 for(let i=0;i<6;i++){
  M.face(inner[i],inner[i+1],outer[i],i%2?wall:face);
  M.face(outer[i],inner[i+1],outer[i+1],wall)
 }
 const back=ring({y:-38,w:43,h:58,dx:0});
 for(let i=0;i<6;i++){
  M.face(outer[i],outer[i+1],back[i],wall);M.face(outer[i+1],back[i+1],back[i],face)
 }
 for(let i=0;i<6;i++)M.face(back[i],back[i+1],[0,-44,0],face);
 // Fractured layered rock masses merge into the rear of the tunnel shelter.
 for(let i=0;i<7;i++){
  const side=i%2?-1:1,x=p.x+side*(26+R()*19),y=p.y-18-R()*33;
  caveRock12(x,y,z,14+R()*14,15+R()*17,26+R()*30,wall,detail,R()*6.283,seed+i);
 }
 caveRock12(p.x-7,p.y-24,z+45,29,29,29,wall,detail,.6,seed+8);
 // Low scatters and an old cache, only at the entrance (no falsely playable
 // underground space). The surrounding terrain is cleared by the landmark pad.
 M.base(p.x,p.y,z);
 for(let side of [-1,1]){
  const x=side*35;
  M.rod([x,24,0],[x,23,23],1.15,0x6e4a2b,.91,5);
  M.gem(x,23,24.5,1.92,1.65,3.7,0xc88439,5,2);
  if(detail)M.gem(x,23,25.6,1.18,1.15,2.9,0xffde8c,4,2)
 }
 if(!visited){
  M.box(27,31,4,10,7.6,8,0x765032);
  M.box(27,31,8.2,10.5,8,.9,0x9d7d43);
  M.box(27,35,4.8,2.2,.7,3,0xc2a05d);
  for(let b of [-3.5,3.5])M.box(27+b,31,8.9,.85,8.1,.25,0x4f4b42);
 }else{
  M.box(27,31,3.6,10,7.6,7.2,0x655743);
  M.box(27,27,8,10,.9,5,0x79674c)
 }
 if(detail)for(let i=0;i<11;i++){
  const x=(R()-.5)*88,y=27+R()*38;
  if(Math.abs(x)<13)continue;
  M.gem(x,y,0,2+R()*5,2+R()*3,2+R()*5,wall,5)
 }
}
function terrainScatter12(R,quality,clear){
 // Low boulders on bare alpine and sandstone shoulders. They don't introduce
 // tall invisible colliders or obstruct paths, sites, camps or waystations.
 const step=quality?154:240;
 for(let y=Math.floor((cam.y-R)/step)*step;y<cam.y+R;y+=step)for(let x=Math.floor((cam.x-R)/step)*step;x<cam.x+R;x+=step){
  const r=terrainRng12((Math.imul(x|0,617)+Math.imul(y|0,3917))>>>0);
  const X=x+r()*step,Y=y+r()*step;
  if(X<borderland.left||X>borderland.right||Y<borderland.top||Y>borderland.bottom||Math.abs(X-river(Y))<105)continue;
  const z=groundZ(X,Y);if(!onScene(X,Y,65,z)||z<95)continue;
  const [a,b,f]=terrainWeights12(X,Y);
  if(r()>Math.max(a*.64,b*.47)||clear(X,Y,40)||roadNear(X,Y,67)||onPath(X,Y,paths3,55))continue;
  if(typeof roadClear12==='function'&&roadClear12(s,X,Y,45))continue;
  const stone=b>a?0xa88a65:z>350?0x949c98:0x827f74;
  for(let k=0;k<2;k++){
   const U=X+(r()-.5)*20,V=Y+(r()-.5)*20;
   caveRock12(U,V,groundZ(U,V)-1,6+r()*12,7+r()*10,3+r()*5,stone,quality,r()*6.28,(x*77+y*89+k)|0)
  }
 }
}
if(typeof module!=='undefined')module.exports={cavePosts12};
