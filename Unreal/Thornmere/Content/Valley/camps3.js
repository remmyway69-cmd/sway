'use strict';
// Thornmere raider sites. Real geometry, tiered silhouettes and working campfires.
// Site layouts use deterministic camp IDs. Occupied and captured versions share
// foundations, with an open parade ground rather than a solid central building.
const raiderArchitecture=(()=>{
 const ash=0x493b32,oak=0x5b3c2b,pine=0x95704d,cut=0xbb925d,
  mortar=0x67675d,stone=0x918d7c,limestone=0xb0a993,iron=0x41464b,
  red=0x8f342c,ochre=0xbe9460,blue=0x21637a,gold=0xe3b461,
  linen=0xc6b18c,shadow=0x302920,coal=0x29211e;
 const tents=[0xbca57d,0x91634d,0x93816a,0xab9d85,0xa37e54];
 const box=(...a)=>M.box(...a), rod=(...a)=>M.rod(...a),
       gem=(...a)=>M.gem(...a), face=(...a)=>M.face(...a);
 function shade(c,k){
  return (Math.min(255,Math.round((c>>>16)*k))<<16)|
   (Math.min(255,Math.round(((c>>>8)&255)*k))<<8)|Math.min(255,Math.round((c&255)*k))
 }
 function q(a,b,c,d,k){face(a,b,c,k);face(a,c,d,k)}
 const lerp=(a,b,v)=>a+(b-a)*v;
 function seedOf(s){let a=1327;for(let x of String(s))a=Math.imul(a^x.charCodeAt(0),16777619);return a>>>0}
 function rng(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 }
 function pole(x,y,z,h,r,k=oak,n=5){rod([x,y,z],[x,y,z+h],r,k,r*.91,n)}
 function plank(a,b,r,k=oak,n=4){rod(a,b,r,k,r,n)}
 function barrel(x,y,z,d,colour=pine){
  rod([x,y,z],[x,y,z+8],3.65,colour,3.5,d?8:5);
  if(d)for(let v of [1.5,6.4])rod([x,y,z+v],[x,y,z+v+.85],3.8,iron,3.8,8);
  if(d===2)box(x,y,z+8.13,2,.8,.4,ash)
 }
 function crate(x,y,z,w,d,k=pine){
  let h=w*.82;
  box(x,y,z+h*.5,w,w*.8,h,k);
  if(d){
   for(let sign of [-1,1]){
    box(x,y+sign*w*.403,z+h*.12,w+.58,.86,1.2,oak);
    box(x,y+sign*w*.403,z+h*.88,w+.58,.86,1.2,cut);
    box(x+sign*w*.415,y,z+h*.12,.72,w*.8,1.2,oak);
   }
   plank([x-w*.38,y+w*.43,z+h*.15],[x+w*.38,y+w*.43,z+h*.84],.64,oak)
  }
 }
 function banner(x,y,z,h,t,captured,d,seed){
  pole(x,y,z,h,1.05,oak,6);gem(x,y,z+h+.2,1.7,1.7,1.9,gold,5);
  // Hung from a crossbar so the emblem hangs vertically at all camera angles.
  const top=z+h-2.5,w=8.6,n=d===2?6:3,col=captured?blue:red;
  const p=(u,v)=>{
   let fall=v*15,wind=(Math.sin(4*t-u*6-v*2+seed)*.75+Math.sin(t*2+v*4)*.4)*v;
   return [x+(u-.5)*w+v*.5*Math.sin(t+seed),y+wind,top-fall]
  };
  plank([x-w*.56,y,top+.3],[x+w*.56,y,top+.3],.88,cut);
  for(let i=0;i<n;i++){
   let u=i/n,v=(i+1)/n;
   q(p(u,0),p(v,0),p(v,.85),p(u,.85),shade(col,i%2?1.05:.96));
   const a=p(u,.85),b=p(v,.85),c=p((u+v)/2,1.02);
   face(a,b,c,col)
  }
  if(d){
   // Original forked-spear insignia, cloth gold rather than text.
   const pt=(u,v)=>{let a=p(u,v);a[1]+=.19;return a};
   q(pt(.43,.17),pt(.56,.17),pt(.56,.65),pt(.43,.65),gold);
   face(pt(.21,.24),pt(.5,.065),pt(.79,.24),gold);
   if(captured){
    q(pt(.23,.7),pt(.77,.7),pt(.77,.78),pt(.23,.78),gold)
   }else {
    face(pt(.31,.49),pt(.1,.32),pt(.39,.36),gold);
    face(pt(.69,.49),pt(.9,.32),pt(.61,.36),gold)
   }
  }
 }
 function tent(x,y,w,l,h,k,d,broken=false){
  const a=w/2,b=l/2,n=d===2?5:2,e=.94*h;
  const colour=broken?shade(k,.7):k;
  // The narrow entry faces the courtyard at +Y. Canvas slopes have shallow seams.
  if(!broken){
   box(x,y,1.08,w+2,l+2,2.2,0x685541);
   for(let sg of [-1,1])for(let j=0;j<n;j++){
    const u=j/n,v=(j+1)/n,toY=u=>y-b+l*u;
    const p=(u,side)=>[x+sg*(a+.45*Math.sin(Math.PI*u))*side,toY(u),lerp(h-.85*Math.sin(Math.PI*u),2.2,side)];
    q(p(u,0),p(u,1),p(v,1),p(v,0),shade(colour,j%2===0?1:.94));
    if(d&&j){
     const r=p(u,0),s=p(u,1);r[2]+=.2;s[2]+=.25;plank(r,s,.24,shade(colour,.7))
    }
   }
   for(let side of [-1,1]){
    let yy=y+b*side;
    if(side<0)face([x-a,yy,2.2],[x+a,yy,2.2],[x,yy,h],shade(colour,.82));
    else{
     face([x-a,yy,2.2],[x-2.5,yy,2.2],[x,yy,e],shade(colour,.88));
     face([x+a,yy,2.2],[x+2.5,yy,2.2],[x,yy,e],shade(colour,.8));
     face([x-2.5,yy-.4,2.2],[x+2.5,yy-.4,2.2],[x,yy-.4,e],0x282622)
    }
   }
   plank([x,y-b-1,h],[x,y+b+1,h],.7,cut,5)
  }else{
   // Broken or folded canvas reveals splintered supports.
   for(let side of [-1,1]){
    q([x,y-b,h*.36],[x+side*a*1.22,y-b,1.5],[x+side*a*.78,y+b,1.1],[x+side*a*.3,y+b*.8,h*.18],shade(colour,side===1?.72:.92))
   }
   plank([x-3,y-b,1.6],[x+1,y+b*.7,h*.31],1,oak)
  }
  if(d){
   for(let yy of [-b,b])pole(x,y+yy,0,broken?h*.45:h+.8,.66,pine,4);
   for(let i of [-1,1])for(let j of [-1,1]){
    const wx=x+a*i,wy=y+b*j;
    plank([wx,wy,2.6],[wx+i*4.9,wy+j*3.1,.5],.3,0x9e8965,3);
    pole(wx+i*4.9,wy+j*3.1,0,1.8,.45,oak,4)
   }
  }
 }
 function fire(x,y,t,d,captured,seed){
  const r=6,n=d===2?10:6;
  for(let i=0;i<n;i++){
   let a=i*Math.PI*2/n;
   gem(x+r*Math.cos(a),y+r*Math.sin(a),1.4,2.7,2.15,2.5,shade(stone,.66+(i%3)*.13),5)
  }
  if(captured){
   box(x,y,.6,7.4,6.5,.65,coal);
   if(d)plank([x-3,y-2,.8],[x+3,y+1.7,1.35],1.08,ash);return
  }
  for(let i of [0,2.1,4.2]){
   let u=Math.cos(i)*3.5,v=Math.sin(i)*3.5;
   rod([x-u,y-v,.9],[x+u,y+v,1.9],1.28,ash,1.03,5)
  }
  const nFlame=d===2?5:d===1?3:2;
  for(let i=0;i<nFlame;i++){
   let a=i*2.4+seed*.001,rz=4.1+Math.sin(13.3*t+i*1.69)*1.2+Math.sin(7.2*t-i)*1.4,
    h=Math.max(1.9,rz),v=Math.cos(a)*1.75,w=Math.sin(a)*1.55,
    bx=Math.sin(8*t+i)*.89,by=Math.cos(9*t+i*.8)*.61;
   gem(x+v+bx,y+w+by,2.8+h*.7,1.85,1.65,h,0xf9671d,4);
   gem(x+v*.56+bx*.4,y+w*.62,2.3+h*.36,1.1,.95,h*.63,0xffcf44,4)
  }
  if(d&&d>0){
   const ct=d===2?5:3;
   for(let i=0;i<ct;i++){
    let a=(t*.28+i/ct+seed*.003)%1,a2=a*a,r=1.0+1.65*a;
    gem(x+a2*14+Math.sin(a*5.2)*2,y+a2*7,10+a*24,r,r*.87,r*1.4,shade(0xa49583,.73+a*.15),4)
   }
   if(d===2)for(let i=0;i<4;i++){
    let u=(t*1.15+i*.24)%1,a=i*2.14+u;
    gem(x+Math.sin(a)*u*3.7,y+Math.cos(a)*u*4.7,5+u*11,.31,.31,.6*(1-u)+.12,0xf7bf3a,3)
   }
  }
 }
 function supplyCart(x,y,d,ruined){
  const k=ruined?ash:pine;
  box(x,y,5.3,12.8,22,2.25,oak);
  for(let side of [-1,1]){
   box(x+side*6.6,y,8.1,1.72,22,7,k);
   if(d)for(let yy of [-8,0,8])box(x+side*7.1,y+yy,7.6,1.14,1.6,7.7,cut);
   plank([x+side*4.8,y-10,5.3],[x+side*2.6,y-25,.6],1.03,pine,4);
   for(let j of [-1,1]){
    let wheelX=x+side*8.4,wheelY=y+j*5.4,rad=j===1?4.9:4.3;
    let seg=d===2?10:d?7:5;
    // Ring and spokes so wheels look like wheels from the 3D camera.
    for(let m=0;m<seg;m++){
     let a=m*2*Math.PI/seg,b=(m+1)*2*Math.PI/seg;
     let p=[wheelX,wheelY+Math.cos(a)*rad,rad+Math.sin(a)*rad],
      q=[wheelX,wheelY+Math.cos(b)*rad,rad+Math.sin(b)*rad];
     plank(p,q,1.2,iron,4);
     if(d&&m%2===0)plank([wheelX,wheelY,rad],p,.49,cut,3)
    }
    rod([wheelX-.9,wheelY,rad],[wheelX+.9,wheelY,rad],1.4,pine,1.4,5)
   }
  }
  box(x,y+10.8,7.6,13.7,1.8,7.7,k);
  box(x,y-10.9,7.1,13.7,1.4,5.7,k);
  if(!ruined){
   gem(x-1.6,y-1.9,8.1,4.9,5,3.6,linen,6);
   if(d)crate(x+1.3,y+4.9,6,6.9,d)
  }
 }
 // Line segment of stakes, with support rails and a divided LOD to avoid thousands of posts.
 function stockade(ax,ay,bx,by,d,r,ruined=false,stoneBased=false){
  const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy),nx=-dy/(len||1),ny=dx/(len||1),h=stoneBased?19.5:17.7;
  if(!len)return;
  const seg=Math.ceil(len/(d===2?4.6:d===1?7.5:14));
  if(stoneBased)box((ax+bx)*.5,(ay+by)*.5,2.6,len+.2,6.7,5.4,mortar,Math.atan2(dy,dx));
  if(d===0&&!ruined){
   box((ax+bx)*.5,(ay+by)*.5,h*.51,len,4.35,h-.8,pine,Math.atan2(dy,dx))
  }
  for(let i=0;i<seg;i++){
   let u=(i+.5)/seg,xx=ax+u*dx,yy=ay+u*dy,radius=d?Math.min(2.35,len/seg*.50):2.2,hi=h+(r()-.5)*3.2;
   if(ruined){
    if(r()<.39)continue;
    let u=.22+r()*.49,sg=r()>.5?1:-1,k=hi*u;
    rod([xx,yy,0],[xx+nx*sg*k*.51,yy+ny*sg*k*.51,k*.72],radius,shade(ash,.92+r()*.29),radius*.49,d?5:4)
   }else {
    let colour=shade(pine,.84+r()*.35);
    if(d)rod([xx,yy,0],[xx,yy,hi-3.2],radius,colour,radius*.95,5);
    rod([xx,yy,d?hi-3.5:h-.7],[xx,yy,hi+1.5],radius,shade(cut,.83+r()*.15),.12,d===2?5:4);
    if(d===2&&i%3===0){
     plank([xx+nx*1.83,yy+ny*1.83,hi*.34],[xx+nx*1.83,yy+ny*1.83,hi*.41],.28,ash,3)
    }
   }
  }
  if(!ruined)for(let zz of [5.9,14]){
   plank([ax+nx*2.1,ay+ny*2.1,zz],[bx+nx*2.1,by+ny*2.1,zz],1.55,oak,4)
  }
  if(d&&!ruined)for(let i of [.16,.68]){
   let x=ax+dx*i,y=ay+dy*i;
   rod([x+nx*8,y+ny*8,0],[x,y,12.5],1.2,oak,1.2,4)
  }
  if(ruined&&d){
   plank([ax,ay,2.1],[ax+dx*.45+nx*7,ay+dy*.45+ny*7,1],1.85,ash)
  }
 }
 function tower(x,y,d,t,captured,seed,stoneFoot=false){
  const w=16,b=8,lower=stoneFoot?12:0,h=30+(stoneFoot?5:0);
  if(stoneFoot){
   box(x,y,lower*.5,w+4,w+4,lower,stone);
   box(x,y,lower,w+5,w+5,1.3,limestone);
   for(let s of [-1,1])box(x,y+s*10.1,lower*.5,3,1,5.8,shadow);
  }
  if(captured){
   for(let sg of [-1,1])for(let k of [-1,1]){
    let z=lower+8.5+((sg+k+seed)%3+3)%3*2.7;
    rod([x+b*sg,y+b*k,lower],[x+b*sg+(sg===k?sg*9:0),y+b*k,z],2.08,ash,1.2,5)
   }
   box(x,y,lower+3,18,17,2,oak,.37);
   return
  }
  for(let sg of [-1,1])for(let k of [-1,1])pole(x+b*sg,y+b*k,lower,h-lower+10,1.6,pine,5);
  if(d)for(let sg of [-1,1]){
   plank([x-b,y+b*sg,lower+1.5],[x+b,y+b*sg,h-3],1.05,oak);
   plank([x-b,y+b*sg,h-3],[x+b,y+b*sg,lower+1.5],.99,pine);
   plank([x+b*sg,y-b,lower+1.5],[x+b*sg,y+b,h-3],1.06,oak)
  }
  box(x,y,h,w+6,w+6,3.3,pine);
  for(let s of [-1,1]){
   box(x+s*10,y,h+4.2,2,21,7.8,oak);
   box(x,y+s*10,h+4.2,21,2,7.8,pine)
  }
  if(d){
   for(let i of [-1,0,1])for(let s of [-1,1]){
    box(x+i*6.6,y+s*10.6,h+6,1.7,1.3,8.5,cut);
    box(x+s*10.7,y+i*6.6,h+6,1.3,1.6,8.5,cut);
   }
   for(let v of [-3.3,3.3])plank([x+v,y+19,.2],[x+v,y+10,h+1.5],.72,oak,4);
   let steps=d===2?9:5;
   for(let i=0;i<steps;i++){
    let k=(i+.4)/steps;box(x,y+19-9*k,1+h*k,7.4,1.28,1.1,cut)
   }
  }
  // Open lookout canopy with two heavy cloth-covered rafter slopes.
  let roofZ=h+10;
  for(let s of [-1,1]){
   q([x-13,y+s*13,roofZ],[x+13,y+s*13,roofZ],[x+13,y,roofZ+7.5],[x-13,y,roofZ+7.5],shade(0x583c32,s===1?1:.88));
   plank([x-13,y+s*13,roofZ],[x+13,y+s*13,roofZ],.67,cut,4)
  }
  if(d)banner(x,y,roofZ+8,18,t,false,d,seed)
 }
 function ruinedKeep(x,y,w,l,d,t,captured,seed){
  const r=rng(seed),b=w*.5,a=l*.5,wall=6.2,h=34;
  const seg=d===2?8:d===1?6:4;
  // Four intact corner foundations, cliff-side wall and an open entry.
  box(x,y,1.8,w+4,l+5,3.6,mortar);
  for(let line of [
   [x-b,y-a,x+b,y-a],[x-b,y-a,x-b,y+a],[x+b,y-a,x+b,y+a],
   [x-b,y+a,x-12,y+a],[x+12,y+a,x+b,y+a]
  ]){
   let [ax,ay,bx,by]=line,dx=bx-ax,dy=by-ay,n=Math.hypot(dx,dy),yaw=Math.atan2(dy,dx),side=d?seg:3;
   for(let k=0;k<side;k++){
    let u=(k+.5)/side,X=ax+dx*u,Y=ay+dy*u,
    zz=(!captured&&k!==side-2?h-1.4+r()*4.8:5+r()*15);
    box(X,Y,zz*.5,n/side+.62,wall,zz,shade(stone,.78+r()*.29),yaw);
    box(X,Y,zz-.7,n/side+1.1,wall+.8,1.45,shade(limestone,.73+r()*.23),yaw);
    if(d&&zz>20){
     box(X,Y,zz+2.1,Math.min(n/side*.7,6),wall+1,4.5,stone,yaw);
     // Small slit window and dark stonework in two exposed courses.
     let nx=-Math.sin(yaw),ny=Math.cos(yaw);
     for(let side of [-1,1])box(X+nx*side*3.19,Y+ny*side*3.19,zz*.59,2.05,.65,8.5,shadow,yaw);
     if(d===2)for(let j of [1,2,3])box(X+nx*3.16,Y+ny*3.16,6.1*j,n/side*.82,.3,.52,mortar,yaw);
    }
   }
  }
  for(let side of [-1,1]){
   box(x+b*side,y-a,8.2,15,15,16.4,mortar);
   if(!captured){
    const hh=side===-1?40:49;
    rod([x+b*side,y-a,0],[x+b*side,y-a,hh],9.8,stone,8.8,8);
    rod([x+b*side,y-a,hh-4],[x+b*side,y-a,hh],10.3,mortar,10.5,8);
    if(d){
     for(let i=0;i<5;i++){
      let angle=i*2*Math.PI/5;
      box(x+b*side+8.7*Math.cos(angle),y-a+8.7*Math.sin(angle),hh+2.7,5.5,5.6,5.6,limestone,angle)
     }
     banner(x+b*side,y-a,hh+3,28,t,false,d,seed+side)
    }
   }else {
    rod([x+b*side,y-a,0],[x+b*side,y-a,12+4*side],9.8,mortar,9.3,8)
   }
  }
  if(!captured){
   // Beam lintel over the gate and a ripped enemy standard.
   box(x,y+a,h*.77,26,7,h*.35,stone);
   box(x,y+a,h*.94,28,8.25,2.4,limestone);
   if(d)for(let j of [-12,0,12])box(x+j,y+a,h+1.3,6,8,6,stone)
  }else {
   plank([x-13,y+a,3.3],[x+7,y+a+8.8,1.5],2.3,ash)
  }
  if(d){
   for(let j=0;j<6+(d===2?6:0);j++){
    let sg=j%2===0?1:-1,xx=x+b*sg+(r()-.5)*11,yy=y+(r()-.5)*l;
    gem(xx,yy,1.1,3.2+r()*3.8,2.9+r()*3.1,1.1+r()*2.5,shade(stone,.68+r()*.34),5)
   }
  }
 }
 function weaponsRack(x,y,d){
  box(x,y,2.4,12.3,5.5,4.8,pine);
  for(let s of [-1,1])pole(x+5.1*s,y,0,13,1.05,oak,4);
  box(x,y,12.1,14,1.95,2.1,pine);
  for(let i=0;i<5;i++){
   let xx=x-5.4+i*2.5;
   plank([xx,y+2.7,3],[xx+.3,y-.85,16],.44,oak,4);
   rod([xx+.3,y-.85,16],[xx+.4,y-1.45,19.4],1.1,iron,.1,4)
  }
  if(d===2){
   rod([x-3,y+3.2,7.8],[x-3,y+4.5,7.8],4.5,0x7a5740,4.2,7);
   rod([x-3,y+4.56,7.8],[x-3,y+5.2,7.8],1.13,iron,1.04,5)
  }
 }
 function ruinPile(x,y,t,d,seed){
  let r=rng(seed),n=d===2?12:d?7:3;
  for(let i=0;i<n;i++){
   const u=r()*Math.PI*2,h=r()*4.5;let xx=x+(r()-.5)*16,yy=y+(r()-.5)*13;
   if(i%3===0)box(xx,yy,1.1+h*.3,4.8+r()*8,1.8,1.5+h*.13,shade(ash,.7+r()*.45),u);
   else gem(xx,yy,1.25+h*.12,1.8+r()*3.1,1.4+r()*2,h*.45+1.1,shade(stone,.68+r()*.38),4)
  }
 }
 function draw(c,z,detail,t){
  const d=detail<0?0:detail>2?2:detail|0,tier=Math.max(1,Math.min(4,+c.tier||1)),
   captured=c.state==='captured'||c.status==='cleared'||c.status==='captured',
   seed=seedOf(c.id??c.name??0),r=rng(seed);
  const col=tents[seed%tents.length],flag=captured?blue:red,
        yaw=(seed%4)*(Math.PI*.5)+(seed%3-1)*.085;
  M.base(c.x,c.y,z,yaw,1);
  // Open ring of structures, leaving a generous mustering yard and forward gate.
  if(tier===1){
   tent(-30,-13,24,22,16,col,d,captured);
   tent(29,-16,21,28,17,tents[(seed+2)%tents.length],d,captured);
   if(captured){
    ruinPile(-30,-25,t,d,seed);ruinPile(32,-18,t,d,seed+3)
   }else {
    supplyCart(-20,28,d,false);stockade(-44,-32,-8,-32,d,r,false);
    stockade(9,-32,44,-32,d,r,false)
   }
   fire(29,23,t,d,captured,seed);
   banner(-43,14,0,32,t,captured,d,seed)
  }else if(tier===2){
   let a=51,b=35;
   stockade(-a,-b,a,-b,d,r,captured);
   stockade(-a,-b,-a,b,d,r,captured);stockade(a,-b,a,b,d,r,captured);
   stockade(-a,b,-19,b,d,r,captured);stockade(19,b,a,b,d,r,captured);
   tower(-a+3,-b+4,d,t,captured,seed);
   tent(-18,-18,20,27,17,col,d,captured);
   tent(25,-14,25,31,20,tents[(seed+1)%tents.length],d,captured);
   fire(27,15,t,d,captured,seed);banner(24,37,0,30,t,captured,d,seed);
   if(!captured)supplyCart(-31,18,d,false);else ruinPile(-44,31,t,d,seed+83)
  }else if(tier===3){
   let a=64,b=42;
   stockade(-a,-b,a,-b,d,r,captured,true);
   stockade(-a,-b,-a,b,d,r,captured,true);stockade(a,-b,a,b,d,r,captured,true);
   stockade(-a,b,-24,b,d,r,captured,true);stockade(24,b,a,b,d,r,captured,true);
   tower(-a+7,-b+8,d,t,captured,seed,true);
   tower(a-8,b-8,d,t,captured,seed+143,true);
   tent(-24,-21,26,29,21,col,d,captured);
   tent(26,-19,26,31,20,tents[(seed+2)%tents.length],d,captured);
   banner(-26,b+2,0,36,t,captured,d,seed);
   fire(35,14,t,d,captured,seed);
   supplyCart(-35,20,d,captured);
   if(d&&!captured)weaponsRack(47,-13,d)
  }else {
   // Stone ruin adapted into a headquarters. Inner yard remains reachable.
   ruinedKeep(0,-24,112,52,d,t,captured,seed);
   stockade(-66,-45,-66,41,d,r,captured,true);
   stockade(66,-45,66,41,d,r,captured,true);
   stockade(-66,41,-25,41,d,r,captured,true);
   stockade(25,41,66,41,d,r,captured,true);
   tower(-60,34,d,t,captured,seed,true);
   tent(-36,-9,24,27,19,col,d,captured);
   tent(37,-7,22,29,18,tents[(seed+3)%tents.length],d,captured);
   banner(27,42,0,44,t,captured,d,seed);
   fire(34,26,t,d,captured,seed);
   supplyCart(-41,25,d,captured);
   if(d&&!captured)weaponsRack(51,-23,d)
  }
  // Provisions are staged under friendly colors after capture. No combat assets
  // respawn while the camp remains taken.
  if(captured){
   tent(-13,-5,14,14,11,0xa59b85,d,false);
   crate(14,-11,0,8.7,d,cut);crate(22,-11,0,6.5,d,pine);
   barrel(22,-1,0,d);barrel(14,2,0,d);banner(-17,11,0,26,t,true,d,seed+33);
   if(d)ruinPile(42,25,t,d,seed+177);
  }else{
   crate(38,-26,0,7.6,d);barrel(38,-17,0,d);barrel(32,-25,0,d);
   if(d){
    crate(-36,-27,0,6.9,d);barrel(-39,-16,0,d);
    if(tier>1)barrel(-31,-23,0,d);
    if(tier!==4)weaponsRack(23,-30,d)
   }
  }
  if(d===2){
   // Rough planks, half chopped logs and scattered river stones.
   for(let j=0;j<5;j++){
    let sg=j%2===1?1:-1,xx=sg*(35+r()*9),yy=(r()-.5)*56;
    rod([xx-3,yy,1.1],[xx+3.5,yy+1.8,1.1],1.6,oak,1.45,5)
   }
   for(let j=0;j<7;j++){
    const a=j*2.399;r();
    gem(Math.cos(a)*(36+r()*7),Math.sin(a)*(27+r()*6),.65,1.3+r()*2,1.2,1.3,shade(stone,.7+r()*.32),4)
   }
  }
 }
 return {draw}
})();
function camp3D(c,z,detail,t){raiderArchitecture.draw(c,z,detail,t)}
