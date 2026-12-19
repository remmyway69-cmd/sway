'use strict';
// Registry extension, intentionally loaded before sim.js. Existing twelve
// waystations retain their IDs, coordinates, rewards and save compatibility.
const newLandmarks=[
 ['Alder Orchard',865,1550,11,'The orchard keeper shares dried fruit and a stock of seasoned applewood.',{food:28,wood:24},'orchard'],
 ['The Crown Cairns',-390,-1510,10,'The ancient road marker conceals a tithe of stone and a stamped silver clasp.',{stone:36,gold:22},'circle'],
 ['Frostgate Shelter',-5250,-3280,11,'Mountain guides offer winter rations and firewood to visiting riders.',{food:42,wood:44},'lodge'],
 ['Three Lanterns',-2300,-3150,9,'A caravan has left ironwork and a purse in payment for a safe route.',{gold:50,iron:19},'bazaar'],
 ['The Kingswell',500,-3020,8,'Clean water and a cache of seed grain await at the old royal well.',{food:20,grain:48},'well'],
 ['Wolf North Beacon',5410,-3370,9,'Restoring the beacon secures a gift of forged arms from the watch.',{gear:20,wood:28},'beacon'],
 ['Dawnspine Observatory',8610,-3460,10,'Scribes studying the heavens exchange charts and coin for passage.',{gold:85,stone:24},'observatory'],
 ['The Windward Sail',8530,-1400,11,'The lonely windmill holds bags of flour prepared for a coming caravan.',{grain:28,food:50},'mill'],
 ['Copper Downs Exchange',8520,1530,9,'The farrier shelters merchants; they contribute raw iron and crowns.',{iron:35,gold:55},'bazaar'],
 ['Amber Monastery',8450,2530,15,'The brothers bless the new route and distribute bread and masonry.',{food:52,stone:24},'chapel'],
 ['Sunfall Amphitheatre',8470,5390,10,'A forgotten gathering place shelters the remains of a royal treasury.',{gold:110,stone:32},'circle'],
 ['Blackstone Kilns',5380,4470,8,'The kiln master offers fired stone and refined iron to your craftsmen.',{stone:60,iron:25},'kiln'],
 ['Raven Ford Wagon Yard',2710,4450,9,'A sheltered wagon landing contains timber and grain ready for the road.',{wood:48,grain:30},'ferry'],
 ['The Salt Wash Pools',-2390,4450,8,'The basin keepers exchange preserved provisions and a small toll.',{food:55,gold:25},'well'],
 ['Moonfen Abbey Ruins',-5310,5230,10,'A partially standing cloister contains stone, coin and old votive gifts.',{stone:55,gold:65},'chapel'],
 ['Hollow Crown Refuge',-5350,2610,11,'The woodland shelter supplies spare axes and cured timber.',{gear:16,wood:56},'lodge'],
 ['Ashwood Charcoal Yard',-5410,1440,8,'The burners offer fuel and bars of salvaged ironwork.',{wood:42,iron:37},'kiln'],
 ['Westwatch Gatehouse',-5250,-1480,10,'The forgotten gatehouse contains a sealed levy store.',{gear:24,gold:42},'gatehouse']
];
if(typeof module!=='undefined')module.exports={additionalPosts:newLandmarks};
if(typeof globalThis!=='undefined')globalThis.thornmereAdditionalPosts=newLandmarks;

// Each point has a true, solid silhouette that can be examined at any camera
// angle. The landmark remains at its immutable coordinate in every campaign.
const pointColors={stone:0x998d79,shade:0x5b564d,light:0xc6b8a1,moss:0x657747,wood:0x76503a,roof:0x574031,iron:0x444749,gold:0xd7c38a,cloth:0x8b4d38};
function landmark3D(p,z,d,t,claimed=false){
 if(p.kind==='cave'&&typeof drawCave12==='function'){drawCave12(p,z,d,t,claimed);return}
 const C=pointColors,high=d===2,seed=p.id*137.13,theta=Math.round(p.id%4)*Math.PI*.5;
 const scale=1.45,rot=theta,base=(x=0,y=0,Z=0,r=rot)=>M.base(p.x+x,p.y+y,z+Z*scale,r,scale);
 base();
 function stone(x,y,h,w,depth,H,angle=0){M.box(x,y,h,w,depth,H,C.stone,angle);M.box(x,y,h+H*.5+.25,w+.7,depth+.7,.5,C.light,angle)}
 function ring(cx,cy,R,h,T,H,n=12){
  for(let i=0;i<n;i++){let a=i*Math.PI*2/n;
   stone(cx+R*Math.cos(a),cy+R*Math.sin(a),h,Math.PI*2*R/n*.97,T,H,a+Math.PI*.5);
   if(d)M.box(cx+R*Math.cos(a),cy+R*Math.sin(a),h-H*.35,Math.PI*2*R/n*.86,T+.3,.7,C.shade,a+Math.PI*.5)
  }
 }
 function plank(x,y,h,w,D,H=1.6){M.box(x,y,h,w,D,H,C.wood)}
 function post(x,y,h=18){M.rod([x,y,0],[x,y,h],1.2,C.wood,1,5)}
 function banner(x,y,h=23,col=0x8b5440){
  M.rod([x,y,0],[x,y,h+7],.75,C.wood,.52,5);M.gem(x,y,h+7,.85,.85,1,C.gold,5);
  const wav=Math.sin(t*4+seed)*1.2;
  M.face([x,y,h+4],[x+12,y+wav,h+2],[x,y,h-3],col);
  M.face([x+12,y+wav,h+2],[x+9,y+wav*.8,h-3],[x,y,h-3],col)
 }
 function torch(x,y,h=9){
  M.rod([x,y,.5],[x,y,h],.62,C.wood,.45,4);M.gem(x,y,h,1.2,1.2,.9,C.iron,5);
  const s=.7+.15*Math.sin(t*8+x);
  M.gem(x,y,h+1.5*s,1.12,1,2.7*s,0xe67b34,5);M.gem(x,y,h+1.8*s,.5,.6,1.5*s,0xfcc269,4)
 }
 function fire(x,y,scale=1){
  for(let i=0;i<7;i++){let a=i*Math.PI*2/7;M.gem(x+5*Math.cos(a)*scale,y+5*Math.sin(a)*scale,.9*scale,2*scale,1.6*scale,1.4*scale,C.shade,5)}
  for(let i=0;i<3;i++){let a=i*1.04;M.rod([x+3*scale*Math.cos(a),y+3*scale*Math.sin(a),.6*scale],[x-3*scale*Math.cos(a),y-3*scale*Math.sin(a),1.4*scale],.9*scale,C.wood,.6*scale,4)}
  const a=.83+.18*Math.sin(t*7+seed),b=.95+.12*Math.sin(t*10+seed*.3);
  M.gem(x,y,4*scale*a,2.8*scale,2.3*scale,5.5*scale*a,0xb94b24,5);
  M.gem(x+.6*scale,y-.45*scale,5*scale*b,1.6*scale,1.4*scale,3.3*scale*b,0xf9c461,5);
 }
 function roof(x,y,h,w,depth,rise,co=C.roof){
  M.face([x-w/2,y-depth/2,h],[x+w/2,y-depth/2,h],[x+w/2,y,h+rise],co);
  M.face([x-w/2,y-depth/2,h],[x+w/2,y,h+rise],[x-w/2,y,h+rise],co);
  M.face([x-w/2,y+depth/2,h],[x+w/2,y+depth/2,h],[x+w/2,y,h+rise],0x765638);
  M.face([x-w/2,y+depth/2,h],[x+w/2,y,h+rise],[x-w/2,y,h+rise],0x765638);
  if(d)for(let n=1;n<5;n++){let f=n/5;for(let sign of [-1,1])M.rod([x-w/2,y+depth*.5*(1-f)*sign,h+rise*f+.13],[x+w/2,y+depth*.5*(1-f)*sign,h+rise*f+.13],.24,0x8f6e49,.24,3)}
  M.rod([x-w/2,y,h+rise],[x+w/2,y,h+rise],.76,C.wood,.7,5)
 }
 function crate(x,y,sz=3){
  M.box(x,y,sz*.5,sz,sz,sz,0xa77d51);for(let dx of [-.34,.34])M.box(x+sz*dx,y,sz*.53,.4,sz+.25,sz+.2,C.wood)
 }
 function barrel(x,y,r=2){M.rod([x,y,0],[x,y,2.5*r],r,0x92623b,r,7);for(let h of [r*.36,2.1*r])M.rod([x,y,h],[x,y,h+.38],r+.18,C.iron,r+.18,7)}
 function bench(x,y){plank(x,y,2,9,2.4,1);for(let dx of [-3.5,3.5])plank(x+dx,y,1,1.2,2,2)}
 function dais(w=47,b=29){
  M.box(0,0,.18,w,b,.35,0x8e8270);
  M.box(0,0,.36,w-2,b-2,.34,0xa59b84)
  if(d)for(let n=0;n<5;n++)M.box((n-2)*w*.19,0,.55,.2,b-3,.08,C.shade)
 }
 function arch(x,y,half,h){
  const r=half;for(let dx of [-r,r])stone(x+dx,y,h*.5,3.2,4.5,h);
  let y0=h;
  for(let n=0;n<7;n++){
   let a=n*Math.PI/7,b=(n+1)*Math.PI/7;
   let A=[x+r*Math.cos(a),y-2,y0+r*Math.sin(a)],B=[x+r*Math.cos(b),y-2,y0+r*Math.sin(b)],
       Cc=[x+(r+2.6)*Math.cos(b),y-2,y0+(r+2.6)*Math.sin(b)],D=[x+(r+2.6)*Math.cos(a),y-2,y0+(r+2.6)*Math.sin(a)];
   M.face(A,B,Cc,n%2?C.stone:C.light);M.face(A,Cc,D,C.stone);
   M.face(D,Cc,[Cc[0],y+2,Cc[2]],C.shade);M.face(D,[Cc[0],y+2,Cc[2]],[D[0],y+2,D[2]],C.shade)
  }
 }
 switch(p.kind){
 case 'orchard':
  dais(53,37);for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   let x=(i-1)*17,y=(j-1)*12;
   M.rod([x,y,0],[x+.8*Math.sin(t*.8+seed+i+j),y,9],.72,C.wood,.47,5);
   let dx=Math.sin(t*1.2+seed+i+j)*.65;
   M.gem(x+dx,y,11,5.7,4.5,5.4,0x587a42,7);M.gem(x+dx-2,y,12.3,3.5,3.1,3.6,0x779d48,6);
   if(d)for(let k=0;k<5;k++)M.gem(x+dx+Math.cos(k*1.26)*4,y+Math.sin(k*1.26)*3,11+.9*Math.sin(k*3),.5,.56,.65,0xba522c,4)
  }
  crate(-22,-19,4);crate(-17,-19,3);bench(20,19);break;
 case 'circle':
  ring(0,0,15,1,3,2,12);if(p.id===22){ring(0,0,20,1.7,3.7,3.4,15);ring(0,0,25,2.3,4.2,4.5,18)}
  for(let i=0;i<8;i++){
   let a=i*Math.PI*.25,x=18*Math.cos(a),y=13*Math.sin(a),h=5+i%4*2;
   M.box(x,y,h*.5,3.4,3.8,h,i%2?C.stone:C.shade,a);
   M.gem(x,y,h,.9,1.3,.8,C.light,4)
   if(d)M.box(x,y,h*.3,2.3,3.9,1.1,C.moss,a)
  }
  stone(0,0,1.5,10,8,3);for(let i=0;i<4;i++)M.gem((i-1.5)*5,-22,.8,2,1.3,.9,C.light,4);
  break;
 case 'lodge':
  dais(43,29);M.box(0,0,5.6,26,17,11.2,C.wood);
  if(d)for(let h=1.2;h<11;h+=1.8){M.box(0,-8.6,h,26.8,.7,1.2,0x99744e);M.box(0,8.6,h,26.8,.7,1.2,0x99744e)}
  roof(0,0,11.8,31,23,8,p.id===14?0x8d989c:0x5c4c40);M.box(4,-8.8,3,3,.35,6,C.shade);M.box(7,2.5,18,3,3,6,C.stone);
  M.box(-7,-8.86,6,4.5,.5,4.5,0xd1bd72);post(-16,-10,13);post(16,-10,13);plank(0,-10,12.6,34,8,1);
  bench(-16,-15);fire(15,-16,.7);for(let j=0;j<3;j++)M.rod([-21,j*1.8-2,.8],[-12,j*1.8-2,.8],.9,C.wood,.9,5)
  break;
 case 'bazaar':
  dais(44,30);
  for(let k of [-1,1]){
   let x=k*12;for(let sx of [-1,1])for(let sy of [-1,1])post(x+sx*7,sy*6,10);
   for(let j=0;j<5;j++){
    let a=x-8+j*3.2,b=a+3.2,col=j%2?0xd9b177:k<0?(p.id===20?0xa16c36:0x924431):(p.id===20?0x466d75:0x255b57);
    M.face([a,-7,10],[b,-7,10],[b,0,14],col);M.face([a,-7,10],[b,0,14],[a,0,14],col);
    M.face([a,7,10],[b,7,10],[b,0,14],col);M.face([a,7,10],[b,0,14],[a,0,14],col)
   }
   plank(x,0,4,13,8,1);crate(x-3,0,3);barrel(x+4,1,1.4)
  }
  crate(-16,-12,4);crate(15,12,4);banner(0,-10,17,0x9c633d);
  break;
 case 'well':
  ring(0,0,10,2.4,3.9,4.7,12);M.rod([0,0,-.1],[0,0,.8],8.8,0x527d80,8.8,14);
  post(-11,0,18);post(11,0,18);roof(0,0,18,26,18,4.8);
  M.rod([-10,0,11],[10,0,11],1,C.wood,1,6);M.rod([0,0,11],[0,0,4],.24,0xbfae81,.24,4);
  barrel(0,0,2);bench(17,-6);barrel(-20,9);crate(20,8,4);
  if(p.id===25){ring(17,12,5.5,.8,1.4,1.6,9);M.rod([17,12,0],[17,12,.4],5,0x749a91,5,12);if(d)for(let i=0;i<6;i++)M.gem(17+i%3*1.4,12+i%2*1.4,.8,.7,.85,1.4,0xd9d6bb,4)}
  break;
 case 'beacon':
  dais(36,32);
  for(let x of [-11,11])for(let y of [-8,8]){post(x,y,27);M.rod([x,y,3],[-x,y,22],1.05,C.wood,1,4);M.rod([x,y,5],[x,-y,22],.8,C.wood,.8,4)}
  plank(0,0,26,28,23,2);for(let x of [-13,13])post(x,0,35);
  plank(0,-9,31,28,1.7);plank(0,9,31,28,1.7);
  if(d)for(let j=0;j<11;j++)plank(0,-12,1+j*2.35,4,.7,.5);
  M.rod([0,0,27],[0,0,31],5,C.iron,4.6,9);
  base(0,0,31);fire(0,0,.85);base();banner(13,1,33);break;
 case 'observatory':
  dais(43,32);M.rod([0,0,0],[0,0,16],13,C.stone,13,12);
  M.rod([0,0,16],[0,0,17.2],14,C.shade,14,12);
  M.gem(0,0,20.8,13,13,7.6,0x486365,12);
  M.rod([-9,0,20],[16,0,28],1.6,C.wood,1.6,6);M.rod([13,0,27],[17,0,28.4],2.4,C.iron,2.35,6);
  M.box(0,-12.7,4.5,4.3,.5,9,C.wood);M.box(-8,-10.8,10,3.4,.7,3.5,0xe1c788);banner(-17,11,17,0x4b777a);break;
 case 'mill':
  dais(43,30);M.rod([0,0,0],[0,0,25],12,C.stone,9,11);M.gem(0,0,25,10.1,10.1,4.2,0x774933,9);
  M.rod([0,0,19],[0,-13.4,19],1.6,C.wood,1.3,5);M.gem(0,-13.9,19,2.5,1.1,2.5,C.wood,6);
  for(let i=0;i<4;i++){
   let a=t*.66+i*Math.PI*.5,dx=Math.cos(a),dz=Math.sin(a);
   M.rod([0,-14,19],[dx*17,-14,19+dz*17],.65,C.wood,.45,4);
   M.face([dx*5,-13.7,19+dz*5],[dx*17,-13.7,19+dz*17],[dx*16-dz*4,-13.7,19+dz*16+dx*4],0xdac8a0);
   M.face([dx*5,-13.7,19+dz*5],[dx*16-dz*4,-13.7,19+dz*16+dx*4],[dx*6-dz*4,-13.7,19+dz*6+dx*4],0xcaaf87)
  }
  barrel(-15,8);crate(17,7,4);break;
 case 'chapel':
  dais(47,31);stone(-13,2,6,6,22,12);stone(13,2,5,6,22,10);stone(0,13,4.5,30,4,9);arch(0,-10,8.5,12);
  if(p.id===21)roof(0,3,12.4,31,22,8,0x546c6e);else if(d){arch(-13,6,5.3,6.4);M.box(10,9,.8,12,3,1.6,C.moss,.6)}
  M.rod([0,12,8],[0,12,22],1.2,C.shade,1.2,5);M.rod([-5,12,18],[5,12,18],1.1,C.shade,1.1,5);
  for(let x of [-8,8])bench(x,1);
  if(d)for(let n=0;n<5;n++){let a=n*3.7;M.gem(19*Math.cos(a),11*Math.sin(a),1.6,2.4,2.1,1.5,C.shade,4)}
  torch(-11,-15,6);torch(11,-15,6);break;
 case 'kiln':
  dais(44,32);
  for(let x of [-10,10]){
   M.rod([x,2,0],[x,2,9],7,0x81563c,5.7,10);M.gem(x,2,10,6,5.9,5.5,0x967055,9);M.rod([x,2,13],[x,2,17],2.1,C.stone,2.1,6);
   M.box(x,-4.5,2.4,5,.5,4.8,C.shade);M.box(x,-4.85,1.3,3,.55,2.6,0xc46c2e);M.gem(x,-4.9,2.4,1.4,.7,2.1,0xe8a847,4)
  }
  for(let i=0;i<8;i++)M.rod([-19+i%4*2,10+i%2*2,1],[-19+i%4*2,17+i%2*2,1],1,C.wood,.7,4);
  crate(19,-10,4);barrel(18,-4);break;
 case 'ferry':
  dais(48,33);
  for(let j=0;j<9;j++)plank(-18+j*4.5,0,.85,4.18,13,1);
  M.box(0,4,2.4,24,6,3.8,0x554738);M.box(0,4,4.4,23.8,5.7,.4,0x997854);
  post(-22,-5,11);post(22,-5,11);
  for(let j=0;j<2;j++)M.rod([-21,-5,8-j*3],[21,-5,8-j*3],.3,0xb5a077,.3,4);
  barrel(-14,10);crate(13,10,4);crate(18,10,3);banner(0,-8,17,0x417078);break;
 case 'gatehouse':
  dais(43,33);for(let x of [-14,14]){
   M.rod([x,0,0],[x,0,16],8,C.stone,8,9);
   M.rod([x,0,16.2],[x,0,17.7],8.7,C.light,8.7,9);
   for(let i=0;i<6;i++){let a=i*Math.PI/3;stone(x+6.9*Math.cos(a),6.9*Math.sin(a),19,2.5,2.8,2.5)}
  }
  arch(0,0,7.4,9.2);if(d)for(let j=0;j<4;j++)M.rod([-4.5+j*3,-2,4],[-4.5+j*3,-2,11],.45,C.iron,.45,4);
  banner(-14,0,21);banner(14,0,21);break;
 default:
  dais();bench(-7,2);fire(7,2,.7);crate(0,-11,5)
 }
 // A raised pennant makes secured sites identifiable without flattening the
 // structure itself. It changes to a distinct teal cloth after the reward.
 base();banner(23,-16,19,claimed?0x398573:0xb08c40);
}
function points3D(){
 const posts=typeof farPosts!=='undefined'?farPosts:[];
 let detail=zoom<.82?0:zoom<2.05?1:2;
 for(let p of posts)if(p.id>=12&&s.hero?.room21!=='post:'+p.id&&onScene(p.x,p.y,p.kind==='cave'?230:105)){
  landmark3D(p,groundZ(p.x,p.y),detail,typeof sky!=='undefined'?sky.t:animClock,s.hero?.visited?.includes(p.id))
 }
}
