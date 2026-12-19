'use strict';
// Close-up artisan geometry. These meshes are 3D parts with relief and real
// silhouettes, not decorative images or persistent simulation objects. Build
// each local mesh once, transform its vertices using the existing scene matrix,
// and enforce a frame-wide triangle budget. No additional physics bodies.
const detailArt15=(()=>{
 const wood=0x795b43,dark=0x49382b,iron=0x565653,linen=0xc0ae83,stone=0x999386,brass=0xa58b51;
 const dimensions={
  home:[62,32,34,27,0x65493b],farm:[57,33,28,24,0x998052],wood:[48,29,26,22,0x654b3c],store:[66,35,42,29,0x755343],
  barracks:[73,37,38,22,0x4f504e],forge:[52,34,30,24,0x55504a],inn:[76,36,40,30,0x674a3a],workshop:[56,33,29,24,0x696150],
  shrine:[91,41,40,33,0x4f504e],towncentre:[90,44,43,24,0x36516a]
 };
 const TAU=Math.PI*2,cache=new Map(),CACHE_LIMIT=72,CACHE_TRIANGLES=96000;
 let cachedTriangles=0;
 function rng(seed){let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
 function shade(c,f){let a=(s)=>Math.min(255,Math.max(0,Math.round(((c>>s)&255)*f)));return a(16)<<16|a(8)<<8|a(0)}
 function mesh(o){
  const tris=[],r=rng(Math.imul((o.id||1),8317)+(o.skin||0)*133+Math.round(o.x||0)*31+Math.round(o.y||0)*119),lv=o.lv||1;
  function f(a,b,c,col,mat=0){tris.push([a,b,c,col,mat])}
  function q(a,b,c,d,col,mat=0){f(a,b,c,col,mat);f(a,c,d,col,mat)}
  function box(x,y,z,w,l,h,c,mat=11,ang=0){
   const co=Math.cos(ang),si=Math.sin(ang),P=(a,b,v)=>[x+a*co-b*si,y+a*si+b*co,z+v];
   const a=P(-w/2,-l/2,-h/2),b=P(w/2,-l/2,-h/2),d=P(-w/2,l/2,-h/2),e=P(w/2,l/2,-h/2),
    A=P(-w/2,-l/2,h/2),B=P(w/2,-l/2,h/2),D=P(-w/2,l/2,h/2),E=P(w/2,l/2,h/2);
   q(A,B,E,D,c,mat);q(a,b,B,A,c,mat);q(b,e,E,B,c,mat);q(e,d,D,E,c,mat);q(d,a,A,D,c,mat)
  }
  // Tapered cylindrical surfaces. Individual facets receive slight color
  // variation to distinguish hand-worked staves, clay and iron.
  function profile(x,y,z,rings,n,col,mat=11,caps=true,jitter=0){
   let prev=null,first=null;
   const offsets=Array.from({length:n},()=>1+jitter*(r()-.5));
   for(const [radius,h] of rings){
    let row=Array.from({length:n},(_,i)=>[x+Math.cos(i*TAU/n)*radius*offsets[i],y+Math.sin(i*TAU/n)*radius*offsets[i],z+h]);
    if(!first)first=row;
    if(prev)for(let i=0;i<n;i++)q(prev[i],prev[(i+1)%n],row[(i+1)%n],row[i],shade(col,.93+(i*7%11)*.015),mat);
    prev=row
   }
   if(caps&&prev)for(let i=0;i<n;i++)f(prev[i],prev[(i+1)%n],[x,y,z+rings[rings.length-1][1]],col,mat)
  }
  // A six-sided rounded/chipped stone, raised from the wall on all edges.
  // Coordinate callbacks preserve facade rotations and allow identical stones
  // on alternate sides without copying the mesh or widening the collider.
  function ashlar(P,x,z,w,h,depth,c=stone){
   const e=Math.min(w*.16,h*.23),outline=[[-w/2+e,-h/2],[w/2-e,-h/2],[w/2,-h/2+e],[w/2,h/2-e],[w/2-e,h/2],[-w/2+e,h/2],[-w/2,h/2-e],[-w/2,-h/2+e]];
   let lower=outline.map(([u,v])=>P(x+u,z+v,0)),upper=outline.map(([u,v])=>P(x+u*.81+(r()-.5)*.22,z+v*.8+(r()-.5)*.16,depth*(.79+r()*.31)));
   for(let i=0;i<8;i++){let j=(i+1)%8;q(lower[i],lower[j],upper[j],upper[i],shade(c,.91),13)}
   for(let i=1;i<7;i++)f(upper[0],upper[i],upper[i+1],c,13)
  }
  function facade(axis,side,offset){return (u,z,out)=>axis===0?[u,side*(offset+out),z]:[side*(offset+out),u,z]}
  function courses(P,span,bottom,rows,height,unit,depth){
   for(let j=0;j<rows;j++){
    let left=-span/2,right=span/2,i=0;
    while(left<right-.8){
     const width=Math.min(right-left,(i===0&&j%2?unit*.49:unit)*(.85+r()*.28));
     if(width>.8)ashlar(P,left+width/2,bottom+(j+.5)*height,Math.max(.58,width-.21),height-.16,depth*(.8+r()*.3),shade(stone,.82+r()*.25));
     left+=width;i++
    }
   }
  }
  function plinth(w,l,h=6,bottom=-.4){
   for(let side of [-1,1]){
    courses(facade(0,side,l/2+1.55),w+3,bottom,2,h/2,7.3,1.02);
    courses(facade(1,side,w/2+1.55),l+2.7,bottom,2,h/2,7.3,1.02)
   }
  }
  // Each overlapping shingle has a sloping raised crown and thick lower
  // lip. Parallax and bevel highlights remain visible when looking upwards
  // from a street; alternate rows stagger rather than line up in a grid.
  function roof(x,y,h,w,l,rise,col,straw=false){
   const qy=l/2,rows=Math.max(4,Math.ceil(Math.hypot(qy,rise)/(straw?5.4:5.2)));
   const stride=straw?8.3:5.7;
   for(let side of [-1,1])for(let j=0;j<rows;j++){
    let lo=j/rows,hi=Math.min(1,(j+1.04)/rows),left=x-w/2,right=x+w/2,i=0;
    while(left<right-.4){
     const width=Math.min(right-left,(j%2&&i===0?stride*.49:stride)*(.86+r()*.28)),xx=left+width/2;
     if(width>.55){
      const a=left+.12,b=left+width-.12,m=xx,c=shade(col,.81+r()*.28),lip=.35+r()*.15;
      const P=(X,u,z)=>[X,y+side*qy*(1-u),h+rise*u+z];
      const p=P(a,lo,.39),Q=P(m,lo,.68),R=P(b,lo,.39),A=P(a,hi,.27),B=P(m,hi,.43),C=P(b,hi,.27);
      q(p,Q,B,A,c,14);q(Q,R,C,B,shade(c,.96),14);
      q(P(a,lo,.10),p,Q,P(m,lo,.10),shade(c,.68),14);
      q(P(m,lo,.10),Q,R,P(b,lo,.10),shade(c,.7),14);
      if(straw&&i%2===0){const E=P(m,lo+.015,lip+.16),G=P(m+.8,lo+.004,.19);f(E,G,P(m+.7,hi,.31),shade(c,1.12),14)}
     }
     left+=width;i++
    }
   }
   // Short ridge caps and carved rafter mouths at the eaves.
   for(let j=0;j<Math.ceil(w/7);j++){
    let u=x-w/2+j*7+3.5;if(u>x+w/2)break;
    box(u,y,h+rise+.47,Math.min(6.8,x+w/2-u+3.4),3.1,1.03,shade(col,1.11),14);
   }
  }
  function nail(P,x,z,c=iron){
   // Forged nail head, not a point decal: four triangular glints.
   const a=P(x-.35,z,.33),b=P(x,z+.35,.33),d=P(x+.35,z,.33),e=P(x,z-.35,.33),m=P(x,z,.65);
   f(a,b,m,c,7);f(b,d,m,c,7);f(d,e,m,c,7);f(e,a,m,c,7)
  }
  function boards(P,x,z,w,h,col=wood,n=7){
   const step=w/n;
   for(let i=0;i<n;i++){
    const a=x-w/2+i*step+.035,b=a+step-.07,v=shade(col,.91+r()*.15),p0=P(a,z,0),p1=P(b,z,0),p2=P(b,z+h,0),p3=P(a,z+h,0);
    const A=P(a+.075,z+.07,.25),B=P(b-.075,z+.07,.25),C=P(b-.075,z+h-.08,.25),D=P(a+.075,z+h-.08,.25);
    q(A,B,C,D,v,11);q(p0,p1,B,A,shade(v,.72),11);q(p3,D,C,p2,shade(v,.85),11);q(p0,A,D,p3,shade(v,.74),11);q(p1,p2,C,B,shade(v,.78),11)
   }
  }
  function door(x,y,z,w,h){
   const P=(u,V,J)=>[x+u,y+J,V+z];
   const front=(u,V,J)=>[x+u,y+.33+J,V+z];
   boards(P,0,h*.01,w*.97,h*.94,wood,Math.max(5,Math.round(w/1.9)));
   for(let Y of [h*.25,h*.76]){
    box(x,y+.37,z+Y,w*.98,.41,1.02,iron,7);
    for(let j=0;j<Math.floor(w/2.4);j++)nail(front,-w*.4+j*2.25,Y)
   }
   // Forged pull-ring and a carved keyhole plate.
   box(x+2.3,y+.46,z+h*.5,1.6,.46,2.8,iron,7);
   for(let i=0;i<8;i++){
    let a=i*TAU/8,b=(i+1)*TAU/8,P=(A,R)=>[x+2.3+Math.cos(A)*R,y+.86,z+h*.5+Math.sin(A)*R];
    q(P(a,1.21),P(b,1.21),P(b,.88),P(a,.88),brass,7)
   }
  }
  function shutters(axis,side,x,y,z,w,h){
   const P=axis===0?(u,v,out)=>[x+u,y+side*out,z+v]:(u,v,out)=>[x+side*out,y+u,z+v];
   for(let i of [-1,1]){
    const S=i*w*.71;boards(P,S,-h*.5,w*.32,h,wood,3);
    for(let V of [-h*.28,h*.3]){
     q(P(S-w*.16,V-.37,.51),P(S+w*.16,V-.37,.51),P(S+w*.16,V+.37,.51),P(S-w*.16,V+.37,.51),iron,7);
     nail(P,S-w*.095,V);nail(P,S+w*.095,V)
    }
   }
  }
  function joinery(w,l,h){
   const a=w/2,b=l/2;
   for(let side of [-1,1]){
    const P=facade(0,side,b+1.28);
    for(let x of [-a,-a*.56,a*.56,a])for(let zz of [4.4,h-1.35,h>35?h*.53:4.4]){
     nail(P,x-.43,zz-.44,dark);nail(P,x+.43,zz+.44,0x9c7752)
    }
    for(let sign of [-1,1]){shutters(0,side,sign*(a*.46+2),side*b*1.0+side*.98,h*.61,6.4,9.2)}
    shutters(1,side,side*(a+.98),0,h*.56,6.7,10)
   }
  }
  function barrel(x,y,z=0,scale=1){
   const P=(v)=>v*scale,rr=[[4.50,.3],[4.93,2],[5.36,5.35],[4.93,8.45],[4.5,10.45]].map(([a,b])=>[P(a),P(b)]);
   profile(x,y,z,rr,14,wood,11,true,.021);
   for(const [rad,h] of [[4.92,1.9],[5.41,4.9],[4.94,8.35]])profile(x,y,z,[[P(rad+.09),P(h)],[P(rad+.09),P(h+.93)]],14,iron,7,false);
   profile(x,y,z,[[P(4.55),P(10.29)],[P(4.67),P(10.62)],[P(4.10),P(10.8)],[P(4.10),P(10.5)]],14,dark,11,false);
   for(let j=0;j<5;j++){
    const X=(j-2)*scale*1.52,half=Math.sqrt(Math.max(1,4.04**2-(X/scale)**2))*scale;
    box(x+X,y,z+10.49*scale,1.48*scale,2*half,.2*scale,shade(wood,.98+r()*.1),11)
   }
  }
  function crate(x,y,z,w=8,h=7){
   box(x,y,z+h*.5,w,w*.79,h,dark,11);
   for(let i=0;i<4;i++)box(x,y,z+(i+.5)*h/4,w+.18,w*.8,h/4-.10,shade(wood,.82+r()*.25),11);
   for(let side of [-1,1]){
    box(x+side*w*.38,y,z+h*.5,w*.13,w*.87,h+.24,wood,11);
    for(let Y of [-w*.40,w*.40]){const P=(u,V,out)=>[x+side*w*.38+u,y+Y+Math.sign(Y)*out,z+V];nail(P,0,1);nail(P,0,h-1)}
   }
   for(let i=0;i<4;i++)box(x+w*(i/4-.375),y,z+h+.25,w/4-.12,w*.81,.55,shade(wood,1.07-r()*.15),11)
  }
  function sack(x,y,z=0,sz=1,col=linen){
   // Bulging seam and pinched folded neck, distinct from a ball or box.
   profile(x,y,z,[[2.3*sz,0],[3.4*sz,1.2*sz],[3.55*sz,3.8*sz],[2.8*sz,5.4*sz],[1.2*sz,6.75*sz],[1.65*sz,7.55*sz]],10,col,8,true,.08);
   profile(x,y,z,[[1.28*sz,6.6*sz],[1.28*sz,7.07*sz]],10,dark,11,false)
  }
  function basket(x,y,z,c){
   profile(x,y,z,[[1.9,0],[3.23,2.2],[3.7,4.35],[3.92,4.6],[3.47,4.8],[3.20,4.45],[2.0,.9]],10,0xa28a57,11,false);
   for(let j=0;j<3;j++){let radius=2.35+j*.52;profile(x,y,z,[[radius,1.1+j*1.23],[radius+.18,1.29+j*1.23]],10,0x70533b,11,false)}
   for(let j=0;j<6;j++){
    let a=r()*TAU,rad=j?2.3:0,X=x+Math.cos(a)*rad,Y=y+Math.sin(a)*rad;
    profile(X,Y,z+3.95+(j%2)*.23,[[.34,0],[.92,.58],[.76,1.33],[.29,1.65]],5,shade(c,.89+r()*.22),0,true)
   }
  }
  function stall(x,y,w){
   // Thick turned counter lip, sunk produce baskets, and packed sacks beneath.
   box(x,y+11.6,10.0,w+.8,1.2,1.4,wood,11);
   for(let i=0;i<3;i++){basket(x+(i-1)*w/3.7,y+7,9.6,[0xb64633,0xd5b557,0x748e44][(i+Math.round(r()*2))%3])}
   sack(x-w*.31,y-9,0,.77);crate(x+w*.28,y-8,0,6.6,5.8);
   for(let side of [-1,1])for(let j=0;j<5;j++){
    const X=x+(j-2)*w/5,z0=21.12,depth=y+side*12.13,win=w/5;
    // Hanging fabric scallops with seams and bent hems, not a billboard.
    q([X-win*.47,depth,z0],[X+win*.47,depth,z0],[X+win*.47,depth+side*.23,19],[X-win*.47,depth+side*.23,19],j%2?0xd0c1a2:0x8b483d,8);
    f([X-win*.47,depth+side*.23,19],[X+win*.47,depth+side*.23,19],[X,depth+side*.55,17.5],j%2?0xd0c1a2:0x8b483d,8)
   }
  }
  function patio(w,l,cy=0){
   // Slightly raised, independently shaded stone setts inside the original
   // plot. Their low profile never creates invisible movement obstructions.
   const y0=cy-l/2;
   for(let row=0;row<3;row++)for(let j=0;j<Math.ceil(w/8);j++){
    const x=-w/2+4+j*8+(row%2?1.1:0),y=y0+(row+.5)*l/3;
    box(x,y,.8,7.4,l/3-.45,1.5,shade(stone,.79+r()*.29),13,(r()-.5)*.09)
   }
  }
  function cottage(o){
   let [w,l,h,rr,col]=dimensions[o.k],k=o.k;
   if(k==='home')col=[0x65493b,0x785c45,0x998052,0x694f40,0x544840][(o.skin||0)%5];
   if(lv>1&&!['towncentre','shrine'].includes(k)){h+=lv===3?25:13;if(k==='home')col=lv===3?0x484440:0x4f504e;else if(['wood','farm','store','workshop'].includes(k))col=lv===3?0x4f504e:0x7c5140;else if(k==='inn'&&lv===3)col=0x4f504e;}
   plinth(w,l);joinery(w,l,h);roof(0,0,h,w+8,l+9,rr,col,col===0x998052);
   // The same casement and door coordinates as the structural module ensure
   // detail overlays align with real entrances after level upgrades/rotation.
   const doorW=k==='store'?18:12,doorH=Math.min(h-5,20);
   if(!['towncentre','shrine'].includes(k))door(0,l/2+2.08,3,doorW,doorH);
   if(k==='home'){
    barrel(-24,23);crate(22,-l/2-3,0,6.6,5.4);
    box(13,l/2+6,1.55,3.8,8.2,3,0x6f5035,11);
   }else if(k==='farm'){
    sack(-19,l/2+5,0,.87);sack(-11,l/2+4,0,.81);crate(-27,l/2+4,0,6.5,5.4);
   }else if(k==='wood'){
    // Real concentric end-grain inset on exposed saw-cut logs.
    for(let i=0;i<6;i++){
     const X=26+i%3*6-Math.floor(i/3)*3,Z=3.2+Math.floor(i/3)*5.6;
     for(let a=0;a<8;a++)for(let j=0;j<2;j++){
      let A=a*TAU/8,B=(a+1)*TAU/8,r0=1.17+j*.8,r1=r0+.12,P=(angle,v)=>[X+Math.cos(angle)*v,14.30,Z+Math.sin(angle)*v];
      q(P(A,r0),P(B,r0),P(B,r1),P(A,r1),0x9c7851,11)
     }
    }
   }else if(k==='store'){
    for(let j=0;j<3;j++)barrel(13+j*10,24);sack(-19,l/2+8,0,1.04);sack(-27,l/2+8,0,.84);
   }else if(k==='barracks'){
    for(let j=0;j<3;j++)crate(-26+j*8,-l/2-4,0,6.8,5.6);
   }else if(k==='forge'){
    barrel(34,-9);crate(21,-l/2-3,0,6.5,4.7);
   }else if(k==='workshop'){
    crate(-22,-l/2-4,0,8,6);crate(-13,-l/2-3,0,6,5.2);
   }else if(k==='inn'){
    const y=l/2+13;for(let [x,Y] of [[28,y],[36,y-9],[21,y+9]])barrel(x,Y);crate(22,-l/2-6,0,7.5,6.7);
   }else if(k==='towncentre'){
    // Preserve the parade entrance and practice racks. Dressed masonry around
    // the turret feet and carved trim on the entrance visibly distinguish seats.
    for(let sign of [-1,1])courses((X,Z,O)=>[sign*47+X,-29-O,Z],25,.5,3,3.9,6.7,.7);
    door(0,31.08,0,17,22);
    for(let j=0;j<3;j++)barrel(-26-j*9,34);
   }
  }
  if(dimensions[o.k])cottage(o);
  else if(o.k==='hall'){
   roof(0,-3,50,117,61,31,0x4f504e);
   for(let side of [-1,1]){
    courses(facade(0,side,side>0?23.03:29.03),104,-1,3,5.4,8.8,1.04);
    courses((u,Z,O)=>[side*(54.52+O),u-3,Z],51,-.5,3,5.3,8.4,1.0);
    // Chamfer blocks and voussoirs on the entrance flanks.
    for(let z=3;z<27;z+=4.3)ashlar(facade(0,1,32.04),side*11.8,z,3.1,4.06,.93,shade(stone,1.07));
   }
   roof(0,25,30,29,18,10,0x4f504e);door(0,33.58,1,19,24);patio(34,12,40);
   crate(-33,27,0,8,6.5);barrel(36,26,0,.89);
  }else if(o.k==='market'){
   if(lv>1){stall(-17,0,29);stall(17,0,29);roof(0,0,(lv===2?28:42)+2,79,45,lv===3?23:15,lv===3?0x4f504e:0x934638);patio(72,10,19)}
   else {stall(-18,-8,35);stall(20,6,32);barrel(17,-14);barrel(-5,17)}
  }else if(o.k==='well'){
   // Proper wooden hoops and lip around the existing yard barrel.
   barrel(-23,13);patio(29,9,17);roof(0,0,38,45,30,13,0x627384);
  }else if(o.k==='tower'){
   if(lv===1)plinth(35,35,11,-.4);
   else for(let side of [-1,1]){
    courses(facade(0,side,13.65),29,.5,3,5,7.8,.68);courses(facade(1,side,14.7),27,.5,3,5,7.8,.68)
   }
  }else if(o.k==='mill'){
   door(0,24.08,1,10+lv,17);sack(-17,23,0,.85);sack(-25,18,0,1.01);crate(18,24,0,7,5.6);
  }else if(o.k==='pit'){
   crate(20,-19,0,8,7);sack(29,-16,0,.8);
  }else if(o.kind==='stonewall'){
   for(let side of [-1,1])courses(facade(0,side,5.45),62,2.2,3,7.0,8.9,.91)
  }else if(o.kind==='gate'){
   for(let side of [-1,1]){
    courses((u,Z,O)=>[side*26+u,side*(6.55+O),Z],11,.1,2,3.5,5.5,.62);
    for(let j=0;j<6;j++)nail((u,Z,O)=>[side*26+u,side*(6.1+O),Z],j%2?2:-2,10+Math.floor(j/2)*8);
   }
  }
  return tris
 }
 function cached(o){
  const key=[o.k||o.kind,o.id,o.lv||1,o.skin||0,Math.round(o.x||0),Math.round(o.y||0)].join('/');
  let data=cache.get(key);if(data)return data;
  data=mesh(o);cache.set(key,data);cachedTriangles+=data.length;
  while(cache.size>CACHE_LIMIT||cachedTriangles>CACHE_TRIANGLES){const first=cache.keys().next().value;cachedTriangles-=cache.get(first).length;cache.delete(first)}
  return data
 }
 function candidates(g,eye,relevant,range){
  const result=[],r2=range*range;
  for(const o of g.sites||[]){
   if(o.build||o.breaking||o.k==='hall'&&g.hall===0)continue;
   const d=(o.x-eye[0])**2+(o.y-eye[1])**2;
   if(d<r2&&relevant(o.x,o.y,100))result.push({o,d})
  }
  for(const o of g.forts||[]){
   if(o.build||!['stonewall','gate'].includes(o.kind)||o.kind==='stonewall'&&o.hp<257||o.kind==='gate'&&o.hp<127)continue;
   const d=(o.x-eye[0])**2+(o.y-eye[1])**2;
   if(d<r2&&relevant(o.x,o.y,55))result.push({o,d})
  }
  result.sort((a,b)=>a.d-b.d||(a.o.id||0)-(b.o.id||0));return result
 }
 function draw(g,m,eye,relevant,height,budget=17000,range=250){
  let count=0,drawn=0;
  for(const {o} of candidates(g,eye,relevant,range)){
   if(count+260>budget)break;
   const data=cached(o);if(!data.length||count+data.length>budget)continue;
   const yaw=o.k?(o.rot||0)*Math.PI*.5:Number.isFinite(o.yaw14)?o.yaw14:o.cross?Math.PI*.5:0;
   m.base(o.x,o.y,height(o.x,o.y),yaw,o.k&&(o.lv||1)>1?1.12:1);
   for(const [a,b,c,col,mat] of data)m.face(a,b,c,col,mat);
   count+=data.length;drawn++
  }
  return {count,drawn}
 }
 return {mesh,cached,draw,candidates,cacheSize:()=>cache.size,cacheTriangles:()=>cachedTriangles}
})();
function detailScene15(g){
 if(view3.vista||!view3.street&&zoom<2.15)return;
 const eye=view3.street?view3.eye:[cam.x,cam.y],range=view3.street?(view3.software?155:280):(view3.software?125:200);
 // Software uses fewer close assets. Far architecture, including all actual
 // settlement buildings, continues to be rendered by architecture.js.
 detailArt15.draw(g,M,eye,onScene,groundZ,view3.software?4800:17000,range)
}
if(typeof module!=='undefined')module.exports=detailArt15;
