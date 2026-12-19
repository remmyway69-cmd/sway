// Thornmere. Buildings are assembled in local workshop coordinates, Z up.
// At fractional completion the same frame, envelope and roof are built in order.
'use strict';
const masonry=(()=>{
 const tau=Math.PI*2,oak=0x594537,pine=0x82654a,honey=0xa08460,ash=0x362f2b,
  stone=0x98978a,base=0x746b5e,chalk=0xd1cdc0,linen=0xd3c4a5,straw=0x998052,
  slate=0x4f504e,verm=0x934638,teal=0x47685c,gilt=0xd1a75c,iron=0x4c4d4c,voids=0x282623;
 // Original materials on the same physical geometry; no flat screenshots or
 // downloaded proprietary architecture. Tags also reach the software raster.
 const timberColors=new Set([oak,pine,honey,ash,0x734529,0x9e6f56]);
 const masonryColors=new Set([stone,base,0xb8a695,0x9a968c,0x888477,0xb8b2a2,0xbaac90,0x827e70]);
 const plasterColors=new Set([chalk,0xe0c8a3,0xe2bf8b,0xc7aa76,0xc9c1aa,0xbbac93,0xd6ceba,0xcbbda8]);
 const matFor=c=>timberColors.has(c)?11:masonryColors.has(c)?13:plasterColors.has(c)?12:0;
 const box=(x,y,z,w,l,h,col,a=0,mat=matFor(col))=>M.box(x,y,z,w,l,h,col,a,mat);
const rod=(a,b,r,col,end=r,n=5,mat=matFor(col))=>M.rod(a,b,r,col,end,n,mat);
const face=(a,b,c,col,mat=matFor(col))=>M.face(a,b,c,col,mat);
function quad(a,b,c,d,k,mat=matFor(k)){face(a,b,c,k,mat);face(c,d,a,k,mat)}
 function shade(k,v){
  return Math.min(255,((k>>16)*v)|0)<<16|Math.min(255,(((k>>8)&255)*v)|0)<<8|Math.min(255,((k&255)*v)|0)
 }
 const stage=(p,a,b)=>Math.min(1,Math.max(0,(p-a)/(b-a)));
 function pole(x,y,z,h,r,c){rod([x,y,z],[x,y,z+h],r,c,r,6)}
 function spire(x,y,z,r,h,c,d){
  const a=[x,y,z],b=[x,y,z+h],n=d===2?12:8;
  rod(a,b,r,c,.35,n);
  rod([x,y,z-1.9],a,r*.973,shade(c,.64),r,n);
  if(d){
   rod([x,y,z+h*.06],[x,y,z+h*.22],r*.995,shade(c,1.13),r*.79,n);
   M.gem(x,y,z+h,1.65,1.65,2.5,gilt)
  }
 }
 function gable(x,y,z,w,l,h,k,d,fill=chalk,f=1){
  // Ridge runs east/west. Tile courses climb independently up the rafters.
  const a=x-w*.5,b=x+w*.5,q=l*.5;
  for(let sign of [-1,1]){
   const end=x+sign*(w/2-3.2);
   if(fill)face([end,y+q-2,z-.25],[end,y-q+2,z-.25],[end,y,z+h-1],fill);
   const panel=(u,v,m,n,col,offset=0)=>{
    let p=(xx,step)=>[xx,y+sign*q*(1-step),z+step*h+offset];
    quad(p(m,u),p(n,u),p(n,v),p(m,v),col,14)
   };
   if(f>0){
    panel(0,f,a,b,k);
    const eave=y+q*sign;
    box(x,eave,z-1,w,1.6,2,shade(k,.64),0,11);
    if(f<1)panel(0,f,a,b,oak,-.85);
    for(let side of [a,b]){
     const col=shade(k,.75);
     quad([side,eave,z-1.8],[side,eave,z],[side,y+q*sign*(1-f),z+h*f],[side,y+q*sign*(1-f),z+h*f-1.8],col);
    }
    {
     let rows=d===2?Math.max(7,Math.floor(h/2.8)):d===1?7:3;
     for(let j=0;j<rows;j++){
      let u=j/rows;if(u>=f)break;
      panel(u,Math.min(f,u+.018),a,b,shade(k,.82),.19);
      if(d===2)for(let m=0;m<3;m++){
       let unit=(m*7+j*13)%17/20,xx=a+w*unit;
       panel(u,Math.min(f,u+.07),xx,xx+w*.065,shade(k,(j+m)%2?1.11:.87),.16)
      }
     }
    }
   }
   if(d&&fill){
    box(end+sign*.25,y,z+h*.43,1.2,1.9,h*.86,oak);
    if(d>=1&&h>12)for(let dy of [-1,1]){
     rod([end+sign*.45,y+dy*(q-2),z],[end+sign*.45,y,z+h-1],1.2,oak,1.2,4);
     box(end+sign*.45,y+dy*q*.3,z+h*.22,1,3.4,h*.25,voids)
    }
   }
  }
  if(f===1)box(x,y,z+h,w+1,2.75,1.55,shade(k,1.13),0,14)
 }
 function casement(x,y,z,w,h,side,d,lit=false){
  const s=side/Math.abs(side),east=Math.abs(side)===2;
  function bar(u,v,out,l,b,k){
   if(east)box(x+out*s,y+u,z+v,.83,l,b,k);
   else box(x+u,y+out*s,z+v,l,.83,b,k)
  }
  bar(0,0,.44,w,h,voids);
  bar(0,0,.92,w*.74,h*.81,lit?0x88663a:0x272c2a);
  if(d){bar(0,h*.47,1.22,w+1.1,1.1,oak);bar(w*.49,0,1.23,1.12,h,oak);bar(-w*.49,0,1.23,1.12,h,oak);bar(0,-h*.53,1.22,w+1.8,1.17,oak)}
  if(d===2){
   bar(0,-h*.53,1.22,w+1.8,1.17,oak);
   bar(0,0,1.37,w*.98,.59,oak);bar(0,0,1.45,.66,h,oak);
   for(let r of [-1,1]){bar(r*w*.71,0,.69,w*.35,h*1.04,pine);bar(r*w*.71,0,1.15,w*.36,.8,oak);bar(r*w*.71,h*.32,1.15,w*.36,.7,oak)}
  }
 }
 function port(x,y,z,w,h,d,color=pine){
  box(x,y+.52,z+h*.5,w+3,1.3,h+2,ash);
  box(x,y+1.3,z+h*.48,w,1.1,h*.96,color,0,11);
  if(d===2)for(let a=-w/2+1.1;a<w/2;a+=2.15)box(x+a,y+1.9,z+h*.48,.13,.16,h*.94,ash);
  if(d){
   for(let a of [-1,1])box(x,y+1.96,z+h*(.51+.26*a),w+.4,.6,1.15,iron);
   box(x,y+2,z+h*.47,.68,.45,h*.94,oak);
   if(d===2){
    for(let side of [-1,1])M.gem(x+side*1.3,y+2.35,z+h*.43,.73,.63,.78,gilt);
    box(x,y+3.5,z-.66,w+5,7,1.6,stone)
   }
  }
 }
 function pennon(x,y,z,length,t,color=verm){
  pole(x,y,z,26,.82,oak);M.gem(x,y,z+26,1.55,1.55,1.94,gilt);
  function p(i,d){return [x+length*i,y+2.2*i*Math.sin(5*t-7*i+x),z+24-d+1.65*i*Math.sin(4*t-9*i)]}
  for(let j=0;j<4;j++){
   let a=j*.25,b=a+.25;
   quad(p(a,0),p(b,0),p(b,10),p(a,10),j===1?gilt:color)
  }
  face(p(1,0),p(1,5),p(1.26,0),color);face(p(1,5),p(1,10),p(1.26,10),color)
 }
 function stack(x,y,z,t,d,active,broad=false){
  let r=broad?13:6.6;
  box(x,y,z-17,r,r,34,broad?0x84513d:base);
  box(x,y,z,r+2,r+2,3.5,broad?0xb36542:stone);
  box(x,y,z+2,r-2,r-2,1,voids);
  if(d&&active)for(let i=0;i<5;i++){
   let v=(t*.496+i/5+x*.394+100)%1,rad=(1.7+3.4*v)*Math.sin(Math.PI*Math.min(.999,v*.86+.14));
   M.gem(x+v*13,y+v*3+Math.sin(v*6+x)*1.6,z+4+v*29,rad,rad*.93,rad*1.29,broad?0x867568:0xc4baaa,5)
  }
 }
 function barrel(x,y,d){
  pole(x,y,.4,10,4.4,pine);
  if(d)for(let i of [2,8])pole(x,y,i,1,4.6,iron);
  if(d===2)M.gem(x+1.6,y,10.4,1,1,.5,honey)
 }
 function skeleton(w,l,h,r,p,d){
  const a=w/2,b=l/2;
  box(0,0,-1,w+5,l+5,3,base);
  for(let i=0;i<4;i++){
   let x=(i/3-.5)*w,u=stage(p,.07+i*.035,.27+i*.035);
   if(!u)continue;
   for(let s of [-1,1]){
    box(x,b*s,h*u/2,3,3,h*u,pine);
    if(p>.38)rod([x,b*s,h],[x,0,h+r],1.58,honey,1.58,4)
   }
   if(p>.36)box(x,0,h,2.7,l+2,2.7,oak)
  }
  if(p>.41)box(0,0,h+r,w+4,2,2,oak);
  if(!d)return;
  for(let i=0;i<3;i++)box(0,b+9,1.3+2.5*i,w*.54,4,2.3,i%2?pine:honey);
  if(p<.18)return;
  for(let x of [-a,0,a])pole(x,b+7,-2,h+10,1.15,oak);
  for(let side of [-1,1])rod([0,b+7,3],[side*a,b+7,h-3],.95,pine,.95,4);
  box(0,b+6,h*.68,w+3,7,1.6,honey);
  if(d===2){
   for(let sign of [-1,1])rod([a+sign*3,b+18,0],[a+sign*3,b+7,h*.86],.82,pine);
   for(let i=1;i<8;i++)box(a,b+18-11*i/8,i*h*.86/8,7,1,1,honey)
  }
 }
 function cottage(w,l,h,r,roof,fill,p,d,k){
 const a=w/2,b=l/2,stoneWall=fill===stone,plaster=stoneWall?stone:fill;
 box(0,0,-.5,w+3,l+3,7,base,0,13);
 // Actual rough stone plinth blocks. Geometry gives visible joints and
 // individual cast shadows on the side the player is walking past.
 if(d)for(let side of [-1,1]){
  for(let row=0;row<2;row++)for(let x=-a+3;x<a-2;x+=7.3){
   const v=Math.sin(x*1.37+row*7.13+side*2),xx=x+(row%2?1.75:0);
   box(xx,side*(b+1.15),.45+row*2.73,Math.min(6.85,a-xx+3),1.1+.26*v,2.56,shade(stone,.92+.13*v),0,13)
  }
  for(let row=0;row<2;row++)for(let y=-b+3;y<b-2;y+=6.9)
   box(side*(a+1.14),y+(row%2?.7:0),.45+row*2.73,1.25,6.35,2.55,shade(stone,.94+.12*Math.sin(y+row)),0,13)
 }
 if(p<=.35)return;
 const rise=stage(p,.35,.645);
 box(0,0,h*rise/2,w,l,h*rise,plaster,0,stoneWall?13:12);
 if(p<.65)return;
 // In larger houses these exposed joists support a continuous upper storey.
 const beams=[4.4,h-1.35];if(h>35)beams.push(h*.53);
 for(let z of beams)box(0,0,z,w+1.5,l+1.5,2.25,oak);
 for(let x of [-a,a])for(let y of [-b,b])box(x,y,h*.5,2.65,2.65,h,oak);
 for(let side of [-1,1]){
  const y=b*side;
  for(let f of [-.56,0,.56]){
   if(f!==0||side<0)box(a*f,y,h*.5,2.0,2.15,h,oak)
  }
  // Braced wall frames alternate across faces, not just roof gables.
  for(let sign of [-1,1]){
   const x=a*.46*sign;
   casement(x+sign*2,y,h*.61,6.4,9.2,side,d,side===1&&sign<0);
   rod([a*sign,y+side*.9,5],[a*.63*sign,y+side*.9,h*.47],1.05,pine,1.05,4);
   rod([a*.59*sign,y+side*.9,h*.48],[a*sign,y+side*.9,h-2],1.0,oak,1.0,4);
   if(d===2){
    box(a*.78*sign,y+side*.9,h*.88,.6,1.13,1.15,iron);
    box(a*.56*sign,y+side*.95,4.0,1.18,.72,1.03,iron)
   }
  }
  casement(a*side,0,h*.56,6.7,10,2*side,d);
  for(let y of [-b*.49,b*.49]){
   box(a*side,y,h*.5,2.1,1.84,h,oak);
   rod([a*side+side*.65,y*.8,5],[a*side+side*.65,y*1.65,h-4],1.1,pine,1.1,4)
  }
  if(h>41&&d)for(let q of [-.64,.64])casement(a*side,b*q,h*.80,4.0,6.0,2*side,d)
 }
 port(0,b,3,k==='store'?18:12,Math.min(h-5,20),d);
 gable(0,0,h,w+8,l+9,r,roof,d,plaster,stage(p,.67,.935));
 if(d&&p>.94){
  // Projecting rafter ends against the dark eaves.
  for(let x=-a;x<=a;x+=8.4)for(let sign of [-1,1])box(x,(b+2.4)*sign,h-.85,1.72,6.2,1.55,oak)
  if(k==='home'||k==='inn'){
   // Small thresholds and household details, with restrained scale.
   for(let i=0;i<3;i++)box(0,b+2.5+i*1.7,.9-i*.25,14.4+i*.5,3.0,1.4,stone,0,13);
   if(d===2){
    for(let sign of [-1,1]){
     box(sign*(a*.6),b+1.9,h*.31,10,3.0,1.25,oak);
     for(let j=0;j<3;j++)M.gem(sign*a*.6+(j-1)*2.7,b+2.35,h*.31+1.4,1.0,.87,1.2,0x6d7750,5,4)
    }
   }
  }
 }
}
 function turret(x,y,r,h,d,roof,t){
  pole(x,y,-3,h+3,r,stone);
  pole(x,y,h-6,7,r+1.7,base);pole(x,y,h-3,3,r+2.1,chalk);
  spire(x,y,h,r+4,r*1.91,roof,d);
  for(let j=0;j<(d?6:3);j++){
   let a=j*tau/(d?6:3);
   box(x+Math.cos(a)*r,y+Math.sin(a)*r,h-15,1.35,2.35,11,voids,a)
  }
  if(d===2)for(let i=0;i<3;i++)pole(x,y,h*(.12+i*.21),1.52,r+.56,base)
 }
 function tracery(x,y,z,r,d){
  const disc=(dy,u,col)=>rod([x,y+dy,z],[x,y+dy+.64,z],u,col,u,10);
  disc(0,r+1.35,base);disc(.61,r,0x1d4664);disc(1.15,r*.42,gilt);
  if(d){
   for(let i=0;i<8;i++){
    const a=tau*i/8;
    rod([x,y+1.21,z],[x+r*Math.cos(a),y+1.21,z+r*Math.sin(a)],.53,linen,.46,4)
   }
   disc(1.7,r*.22,verm)
  }
 }
 function hall(d,t){
  box(0,-3,23,109,52,52,stone);
  box(0,-3,48,113,55,4,chalk);
  gable(0,-3,50,117,61,31,slate,d,stone);
  // The upper lantern room has a rose window facing the market.
  box(0,3,78,25,31,38,stone);
  box(0,3,95,29,34,4,chalk);
  spire(0,3,97,23,30,slate,d);
  tracery(0,18.5,81,7,d);
  if(d){
   for(let side of [-1,1]){
    box(11*side,18,75,2.92,2.76,38,chalk);
    casement(12.5*side,2,84,6,12,2*side,d,true);
    for(let j=0;j<4;j++)box((j*10+9)*side,24,51,5,2.8,6,chalk);
   }
  }
  for(let side of [-1,1]){
   turret(side*54,17,15.1,63,d,slate,t);
   for(let y of [-1,1]){
    let wall=-3+y*26;
    for(let j=0;j<3;j++)casement(side*(15+j*12),wall,34,5.4,16,y,d,j===1);
    if(d)box(23*side,wall+y,17,4.2,4.2,34,base)
   }
   box(side*15,25,34,8,2,21,teal);
   box(side*15,26.3,34,1.5,.71,17,gilt);
   box(side*15,26.3,37,6,.74,1.5,gilt)
  }
  box(0,25,15,26,13,31,chalk);gable(0,25,30,29,18,10,slate,d,chalk);
  port(0,31.5,1,19,24,d,oak);
  for(let j=0;j<3;j++)box(0,37.5-j*2.1,.18+j*.62,27-j*2,3.6,1.4,stone);
  if(d)for(let sign of [-1,1]){
   box(sign*11,32,16,2.8,3.2,31,stone);
   M.gem(sign*11,33.9,19,1.6,1.6,2.24,gilt);
   M.gem(sign*11,33.9,21.1,1.31,1.31,1.9+Math.sin(t*11+sign)*.55,0xff9320,5)
  }
  pennon(-54,17,92,19,t);pennon(54,17,92,19,t,teal);
  if(d===2){
   for(let j=-4;j<=4;j++)for(let i of [4,12,20])box(j*11.9+(i%3-1)*1.2,-29.1,i,10,1,6.69,(j+i)%3?stone:0xb8a695);
   for(let sign of [-1,1])for(let i of [0,1,2])box(sign*(31+i*4),24,2,3.75,5,5,base)
  }
 }
 function mill(o,d,t,p){
  const lv=o.lv||1,extra=(lv-1)*9,z=(67+extra)*stage(p,.205,.61);if(!z)return;
  let metal=lv===3?0x4b5a67:slate;
  rod([0,0,-2],[0,0,z],24,lv>1?stone:chalk,16,lv>1?12:9);
  pole(0,0,z*.26,3,22.9,oak);
  if(lv>1){
   rod([0,0,0],[0,0,Math.min(z,10)],25.5,base,24.5,12);
   for(let row of [1,2])if(z>row*6)pole(0,0,row*6,1.45,25-row*.85,chalk);
   if(d)for(let j=0;j<6;j++){
    const a=j*tau/6,x=20*Math.cos(a),y=20*Math.sin(a);
    box(x,y,4,7,5,8,base,a);
   }
   if(lv===3&&p>.61){
    pole(0,0,52+extra*.5,3,19.8,chalk);
    pole(0,0,54+extra*.5,1.4,21.2,base);
   }
  }
  if(p<.62)return;
  pole(0,0,59+extra,6,18.4,pine);
  spire(0,0,65+extra,22+(lv===3?2:0),19,metal,d);
  port(0,22,1,10+lv,17,d);
  if(d||lv>1)for(let side of [-1,1]){
   casement(19*side,0,37+extra*.35,6,10,2*side,d,lv===3);
   if(lv>1)casement(19*side,0,19,5,8,2*side,d)
  }
  if(lv===3&&p>.8){
   gable(-17,-9,22,21,22,10,metal,d,stone);
   box(-19,-9,11,21,22,22,chalk);stack(-23,-9,41,t,d,o.staff);
   pennon(0,0,85+extra,14,t,teal);
  }
  if(p<.8)return;
  const hub=53+extra;
  rod([0,13,hub],[0,29,hub],3.1,oak);
  for(let j=0;j<4;j++){
   let a=(o.wind||0)+.41+j*tau/4,co=Math.cos(a),si=Math.sin(a);
   let point=(r,v)=>[r*co-si*v,28,hub+si*r+co*v];
   let length=45+(lv-1)*3,width=10+(lv-1)*1.35;
   rod(point(0,0),point(length,0),1.51,oak,1.05,5);
   quad(point(10,0),point(length-1,0),point(length-1,width),point(10,width),linen);
   rod(point(10,width),point(length-1,width),.61,pine,.61,4);
   if(d)for(let i=10;i<length;i+=d===2?4:8)rod(point(i,0),point(i,width),.41,honey,.41,4)
  }
  M.gem(0,29,hub,4+(lv-1)*.6,3.6,4,gilt)
 }
 function stall(x,y,w,k,d,t){
  for(let i of [-1,1])for(let j of [-1,1])box(x+i*(w*.5-2),y+j*8,11,1.67,1.67,23,oak);
  box(x,y+7,5,w-1,9,10,pine);
  for(let i=0;i<6;i++){
   let a=x-w/2+i*w/6,b=a+w/6,c=i%2?linen:k;
   for(let s of [-1,1])quad([a,y,26],[b,y,26],[b,y+12*s,21],[a,y+12*s,21],c);
   if(d)face([a,y+12,21],[b,y+12,21],[(a+b)*.5,y+12,17],c);
   if(d)M.gem((a+b)*.5,y+7,11,w/13,2.6,2,i%2?gilt:0x9dad44,5)
  }
 }
 // Upgraded civic buildings exchange flimsy structures for stone foundations,
 // permanent pavilions and vertical silhouettes. Keep their established ground
 // footprint: path-finding and the shared multiplayer state need no migration.
 function marketHall(o,d,t,p){
  let lv=o.lv,h=lv===2?28:42,lift=stage(p,.07,.27);
  box(0,0,-.7,76,41,3.4,base);
  if(!lift)return;
  for(let x of [-31,0,31])for(let y of [-17,17]){
   box(x,y,4,7,7,8,stone);
   box(x,y,4+(h-4)*lift/2,4.8,4.8,(h-4)*lift,lv===3?chalk:oak);
   if(lv===3&&p>.44)box(x,y,h-2,6.4,6.4,4.5,stone)
  }
  if(p<.48)return;
  for(let y of [-18,18])box(0,y,h,76,5,4,oak);
  for(let x of [-31,0,31])box(x,0,h,5,38,3.7,oak);
  if(p>.56)for(let i of [-1,1])stall(i*17,0,29,i===1?teal:verm,d,t);
  if(p<.71)return;
  gable(0,0,h+2,79,45,lv===3?23:15,lv===3?slate:verm,d,0,stage(p,.71,.96));
  if(lv===3){
   box(0,0,6,68,25,10,stone);
   box(0,0,h+12,21,17,23,chalk);
   gable(0,0,h+22,26,22,10,slate,d,chalk);
   if(d)for(let x of [-6,6])casement(x,8.5,h+16,4.2,7.3,1,d,true);
   pennon(-30,0,h+24,12,t,teal);pennon(30,0,h+24,12,t,verm)
  }
  if(d&&lv===2){pennon(-31,-15,h+8,9,t,teal);barrel(33,13,d)}
  for(let y of [-22,22])box(0,y,1.2,73,2.4,2.4,stone)
 }
 function stoneWatchtower(o,d,t,p){
  const lv=o.lv,height=lv===2?72:87,rise=stage(p,.17,.66);
  box(0,0,2.2,39,37,4.4,base);if(!rise)return;
  let h=height*rise;
  box(0,0,h*.5,29,27,h,stone);
  for(let i=0;i<Math.ceil(h/12);i++){
   let z=Math.min(h,12*i),amount=Math.min(2,h-z);
   if(amount>0)box(0,0,z+amount*.5,29.6,27.8,amount,lv===3?chalk:base)
  }
  for(let x of [-14.5,14.5])for(let y of [-13.5,13.5])box(x,y,h*.5,3.7,3.7,h,chalk);
  if(d||lv===3)for(let side of [-1,1])for(let z of [26,45,63]){
   if(z+5>h)continue;
   casement(0,13.65*side,z,3.3,11.5,side,Math.max(1,d),lv===3);
   casement(14.7*side,0,z,3.3,11.5,side*2,Math.max(1,d))
  }
  if(h>21)port(0,13.7,4,9.7,16,d);
  if(p<.67)return;
  box(0,0,height,39,36,6,base);
  box(0,0,height+3.6,42,39,2.45,chalk);
  for(let side of [-1,1]){
   box(0,side*18.3,height+8,40,3.2,7,stone);
   box(side*19,0,height+8,3.2,37,7,stone);
  }
  if(lv===2){
   for(let side of [-1,1])for(let i of [-1,1])pole(side*16,i*15,height+10,22,1.6,pine);
   if(p>.82){spire(0,0,height+33,26,22,slate,d);pennon(0,0,height+55,15,t,teal)}
  }else if(p>.8){
   // Open fighting deck ringed by battlements and two recognisable turrets.
   for(let side of [-1,1])for(let i=-1;i<2;i++){
    box(i*14,side*18.5,height+15.2,7.8,4.8,8.5,stone);
    box(side*19,i*13,height+15.2,4.8,7.8,8.5,stone)
   }
   for(let side of [-1,1]){
    pole(16*side,14*side,height+5,30,7.2,stone);
    pole(16*side,14*side,height+29,4,8.2,chalk);
    spire(16*side,14*side,height+35,9.2,18,slate,d)
   }
   box(0,0,height+7,17,13,7,oak);
   pennon(0,0,height+11,19,t,teal)
  }
 }
 function regionalSeat(o,d,t,p){
  // With clear room for the parade ground, this is a crenellated regional
  // guildhall rather than a copy of the capital's High Hall.
  let f=stage(p,.03,.22);
  if(!f)return;
  box(0,0,-.9,131*f,91*f,3.6,base);
  box(0,0,1.6,127*f,87*f,1.4,0xaaa08a);
  if(p>.21)cottage(90,44,43,24,0x36516a,chalk,p,d,'barracks');
  const rise=stage(p,.23,.71);
  if(rise){
   for(let sign of [-1,1]){
    let x=sign*47,z=55*rise;
    box(x,-16,z*.5,24,25,z,stone);
    box(x,-16,2.4,27,28,4.8,base);
    if(d)for(let j=0;j<Math.floor(z/8);j++){
     box(x,-29,j*8+3.5,25,.8,1.1,base);
     for(let exit of [-1,1])box(x+exit*12.4,-16,j*8+3.5,.8,20,1.2,base)
    }
    if(p>.61)casement(x,-28,z*.66,5,11,-1,d,true);
    if(p>.72){
     box(x,-16,55,28,29,4,chalk);
     for(let pos of [-9,0,9])for(let side of [-1,1]){
      box(x+pos,-16+side*13.5,59,5.3,3.1,7,stone);
      if(pos)box(x+side*13.1,-16+pos,59,3.1,5.3,7,stone)
     }
     if(p>.89){spire(x,-16,60,13,22,slate,d);pennon(x,-16,82,15,t,sign===1?teal:verm)}
    }
   }
  }
  if(p<.7)return;
  // Oriel chamber over the front entrance and real stone steps.
  box(0,22,32,25,15,25,stone);
  for(let x of [-12,12])box(x,29,31.5,3.1,6,27,chalk);
  if(d)for(let x of [-7,0,7])casement(x,29.6,34,4,9,1,d,true);
  gable(0,22,44,31,20,16,slate,d,stone);
  port(0,29,0,17,22,d,oak);
  for(let i=0;i<3;i++)box(0,30+i*2.3,1.6-i*.53,21+i*2,3.7,2,stone);
  if(p<.83)return;
  // Parade yard with flagstones, armory racks and visible practice shields.
  for(let sign of [-1,1]){
   for(let j=0;j<3;j++){
    box(sign*(35+j*9),33,2,7.8,14,2,0x8a7b66);
    box(sign*(36+j*9),41,4.4,7.6,1.8,6,base)
   }
   box(sign*57,19,5,8,15,10,stone);
   pole(sign*56,35,0,33,1.5,oak);pennon(sign*56,35,30,11,t,sign===1?teal:verm)
  }
  if(p<.92)return;
  const shield=d?5:3;
  for(let j=0;j<shield;j++){
   let x=22+j*7,z=11+(j%2)*2;
   rod([x,25,3],[x,25,18],.69,oak);
   rod([x-2.8,26,z],[x+2.8,26,z],.74,oak);
   rod([x,26,z],[x,27,z],4.1,base,3.35,9);
   rod([x,27,z],[x,27.7,z],2.95,j%2?verm:teal,2.2,9);
   M.gem(x,28,z,.95,.6,.95,gilt,5)
  }
  if(d===2){
   // Irregular flagstones and mortar joints read from the street without
   // a repeating color grid. Each slab sits within the existing foundations.
   for(let side of [-1,1])for(let row=0;row<5;row++){
    for(let j=0;j<5;j++){
     const q=Math.sin(8.31*j+5.92*row+o.id+side),x=side*(33+j*6.25+q*.35),y=21+row*4.75;
     box(x,y,2.40,5.9+q*.15,4.4,.48,[0x9a968c,0x888477,0xb8b2a2,stone][(j+row*3+(side+1))%4],q*.022,13)
    }
   }
   for(let j=0;j<6;j++){
    const x=-18+j*6,z=5+(j%2)*2;
    box(x,29.1,z,5.5,.88,3.5,j%2?stone:0xb8b2a2,0,13)
   }
  }
  if(d){
   for(let j=0;j<3;j++)barrel(-26-j*9,34,d);
   for(let j=0;j<2;j++){box(-40+j*10,22,4,7,8,8,pine);box(-40+j*10,22,8,7.6,8.6,1.3,oak)}
   for(let side of [-1,1])for(let j=0;j<4;j++)box(side*(8+j*10),17,44,1.5,1.5,1.8,gilt);
   for(let side of [-1,1])M.gem(side*13,32,20,1.2,1.2,2.5+.35*Math.sin(10*t+side),0xffaa37,5)
  }
  if(o.lv>=2)regionalCitadel15(o,d,t);
 }
 function regionalCitadel15(o,d,t){
  const top=o.lv===3;
  // The complete town charter replaces the low trading hall skyline with
  // a stone gatehouse, parapet walks, then a high central citadel. Everything
  // stays inside the same plot footprint so inherited saves cannot overlap.
  box(0,-10,51,66,30,13,stone);
  box(0,-10,58,69,33,3,chalk);
  for(let j=-4;j<=4;j++)for(let side of [-1,1])box(j*7.1,-10+side*14.9,63,4.8,3.2,9,stone);
  for(let side of [-1,1]){
   box(side*31,-10,59.5,3.6,27,4.5,base);
   for(let y of [-21,-12,-3])box(side*32,y,64,3.8,4.6,8,stone);
   // Cut stone buttresses and inset arch frame above the covered entrance.
   box(side*16,29.5,16,5.7,5.5,32,base);
   box(side*16,29.5,2.7,9,7.4,5.4,stone);
   box(side*16,29.5,31.7,8.4,7,3.7,chalk);
   for(let x of [side*21,side*28])if(d)box(x,6.3,50,2.1,1.4,9,voids)
  }
  box(0,30.5,35.1,38,5.4,4,base);
  box(0,32.8,37.6,39,6.1,2.4,chalk);
  if(d)for(let x of [-15,-10,-5,0,5,10,15])box(x,35.55,37.6,4.5,1.2,2.9,stone);
  if(d===2)for(let j=0;j<5;j++)for(let x of [-27,-20,-13,-6,1,8,15,22]){
   const q=Math.sin(j*9+x+o.id),xx=x+(j%2?2.8:0);
   box(xx,5.45,46+j*2.7,6.5+q*.2,.58,2.45,[stone,0x9a968c,0x888477,0xb8b2a2][Math.abs((x+j*3)%4)],0,13)
  }
  if(top){
   box(0,-10,75,32,28,38,stone);
   box(0,-10,94,37,33,4,chalk);
   for(let side of [-1,1]){
    for(let x of [-12,-4,4,12])box(x,-10+side*14.8,99,5.1,3.6,8,stone);
    for(let y of [-18,-10,-2])box(side*16.8,y,99,3.6,5.1,8,stone);
    casement(side*17,-10,78,5,12,side*2,d,true);
    box(side*13,4.7,74,5,1.6,15,base)
   }
   casement(0,4,78,10.5,14,1,d,true);
   spire(0,-10,102,18,31,slate,d);
   pennon(0,-10,131,22,t,teal);
   if(d)for(let j=0;j<5;j++){
    const z=59+j*6;
    box(0,4.75,z,31,.85,1.15,base);
    for(let x of [-12,-5,3,10])box(x+(j%2?2.3:0),4.8,z+2.6,.8,.9,4.1,base)
   }
   // Cloth house banners anchored to visible wooden standards, not HUD icons.
   for(let side of [-1,1]){
    const x=side*17,z=69;
    rod([x-5,5,z],[x+5,5,z],.6,iron);
    for(let j=0;j<4;j++){
     const a=j*3.6,b=a+3.6,yy=(v)=>7+Math.sin(t*3-v*.18+side)*Math.min(1.5,v*.12);
     quad([x-4,yy(a),z-a],[x+4,yy(a),z-a],[x+4,yy(b),z-b],[x-4,yy(b),z-b],j===1?gilt:side===1?teal:verm)
    }
   }
  }
 }
 function finishSite(o,d,t,p){
  const k=o.k,work=o.open!==false&&o.staff!==0;
  if(k==='mill'){mill(o,d,t,p);return}
  if(k==='hall'){hall(d,t);return}
  if(k==='towncentre'){regionalSeat(o,d,t,p);return}
  if(k==='pit'){
   if(p<.27)return;
   for(let i=0;i<7;i++)M.gem((i%3)*12-33,Math.floor(i/3)*11-10,2,10,9,7+(i*13)%9,i%2?stone:base,5);
   if(p<.63)return;
   for(let y of [-10,10])rod([29,y,0],[18,0,46],2.56,oak,2,5);
   pole(18,0,0,46,2.7,pine);
   rod([36,0,38],[-19,0,47],2.57,honey,1.95,5);
   rod([18,0,18],[-10,0,45],1.32,oak);
   let level=work?21+6*Math.cos(t*1.7):18;
   rod([-17,0,46],[-17,0,level],.48,ash);
   box(-17,0,level-4,12,10,8,stone);
   for(let j of [-3,3])box(-17+j,0,level-4,1.7,10.5,8.5,iron);
   return
  }
  if(k==='market'){
   if(o.lv>1){marketHall(o,d,t,p);return}
   if(p>.33)stall(-18,-8,35,verm,d,t);
   if(p>.57)stall(20,6,32,teal,d,t);
   if(d&&p>.84){barrel(17,-14,d);barrel(-5,17,d)}
   return
  }
  if(k==='well'){
   // Open masonry rim; individual voussoirs surround a dark shaft and water.
   const n=d===2?18:12,h=10*stage(p,.05,.42);
   if(!h)return;
   box(0,0,-1,40,36,3,base);
   for(let j=0;j<n;j++){
    let a=j*tau/n,X=Math.cos(a),Y=Math.sin(a);
    box(X*13.3,Y*13.3,h*.5,8.6,5.8,h,j%3===0?0xbaac90:j%3===1?stone:0x827e70,a+tau*.25);
    if(p>.26)box(X*13.5,Y*13.5,h,8.9,7,1.8,chalk,a+tau*.25)
   }
   if(p>.36)pole(0,0,1,.5,9.4,0x325f72);
   let q=stage(p,.39,.7),rise=39*q;
   if(!q)return;
   for(let x of [-18,18]){
    box(x,0,rise*.5,3.9,3.9,rise,pine);
    for(let sign of [-1,1])rod([x,0,rise*.63],[x+sign*3.8,sign*7,rise*.91],.78,oak)
   }
   if(p<.72)return;
   box(0,0,32,41,3.4,3.4,honey);
   rod([-20,0,24],[20,0,24],2,oak,2,7);
   const angle=work?t*1.2:0,dx=5*Math.sin(angle),dy=5*Math.cos(angle);
   rod([20,0,24],[23,dy,24+dx],.8,iron);
   rod([23,dy,24+dx],[27,dy,24+dx],1.15,honey);
   let bz=work?13+6*Math.cos(t*.81):15;
   rod([0,0,26],[0,0,bz+6],.46,linen);
   pole(0,0,bz,5,3.9,pine);pole(0,0,bz+4.4,.9,4.08,iron);
   if(p>.84)gable(0,0,38,45,30,13,0x627384,d,0,stage(p,.84,.98));
   if(d){barrel(-23,13,d);M.gem(21,15,3,3,4,2.6,base,5)}
   return
  }
  if(k==='tower'){
   if(o.lv>1){stoneWatchtower(o,d,t,p);return}
   const h=73*stage(p,.21,.64);if(!h)return;
   for(let x of [-1,1])for(let y of [-1,1]){
    let a=[x*16,y*16,0],b=[x*11,y*11,h];rod(a,b,2.87,pine,2.12,5);
    rod(a,[-b[0],b[1],h],1.56,oak,1.56,4);rod(a,[b[0],-b[1],h],1.56,oak,1.56,4)
   }
   box(0,0,6,35,35,14,base);
   if(p>.64){
    for(let i of [28,52,71])box(0,0,i,i===71?39:32,i===71?39:32,3.32,oak);
    for(let sign of [-1,1]){
     box(0,sign*18,77,38,2,10,honey);box(sign*18,0,77,2,38,10,honey);
     for(let side of [-1,1])box(15*side,15*sign,83,2.5,2.5,23,oak)
    }
   }
   if(p>.81){spire(0,0,94,29,23,verm,d);pennon(0,0,116,14,t,teal)}
   return
  }
  if(k==='shrine'){
   cottage(91,41,40,33,slate,stone,p,d,k);
   if(p<.69)return;
   box(-30,11,39,29,30,79,chalk);box(-30,11,76,33,34,4,base);
   casement(-30,26,60,11,21,1,d,true);casement(-44.5,11,60,11,21,-2,d);
   if(p>.83){
    // A projecting transept separates the nave from the bell tower.
    box(26,18,21,30,30,42,stone);
    box(26,18,41,32,32,3,chalk);
    spire(26,18,43,24,21,slate,d);
    tracery(26,33,29,7,d);
    for(let sign of [-1,1]){
     box(26+sign*13,33,18,4,6,36,chalk);
     box(26+sign*13,33,6,6,8,13,base);
     casement(26+sign*5,33,10,4,13,1,d,true)
    }
   }
   if(p>.88){
    spire(-30,11,79,23,46,slate,d);
    pole(-30,11,124,13,1.25,gilt);box(-30,11,132,9,2,1.87,gilt)
   }
   return
  }
  let type={
   home:[62,32,34,27,[0x65493b,0x785c45,straw,0x694f40,0x544840][o.skin%5]||straw,[0xd6ceba,0xc9c1aa,0xbbac93,0xcbbda8][(o.id||0)%4]],
   farm:[57,33,28,24,0x998052,0xcbbda8],
   wood:[48,29,26,22,0x654b3c,0xbbac93],
   store:[66,35,42,29,0x755343,0xc9c1aa],
   barracks:[73,37,38,22,slate,stone],
   forge:[52,34,30,24,0x55504a,0xc9c1aa],
   inn:[76,36,40,30,0x674a3a,0xd6ceba],
   workshop:[56,33,29,24,0x696150,0xcbbda8]
  }[k];
  if(!type)return;
  let [w,l,h,r,col,fill]=type;
  const lv=o.lv||1;
  // Additional floors use actual distinct wall, timber band and roof geometry
  // instead of upscaling the early house. Tile roofs darken as the guild grows.
  if(lv>1){h+=lv===3?25:13;if(k==='home')col=lv===3?0x484440:slate;
   if(['wood','farm','store','workshop'].includes(k))col=lv===3?slate:0x7c5140;
   if(k==='inn'&&lv===3)col=slate;
  }
  cottage(w,l,h,r,col,fill,p,d,k);
  if(p<.88)return;
  // Authentic eaves, exposed rafter ends, stone foundation keys and
  // weathered shutters are readable from the overhead camera too.
  if(d>=1){
   const roofSpan=w*.5,edge=l*.5;
   for(let side of [-1,1]){
    for(let i=0;i<Math.floor(w/7);i++){
     const x=-roofSpan+3.5+i*7;
     box(x,side*(edge+1.9),h-.4,1.95,5.2,2.5,i%2?oak:pine)
    }
    for(let j=0;j<Math.floor(w/8);j++){
     const x=-roofSpan+4+j*8;
     box(x,side*(edge+.46),2.1+(j%2)*.44,7.55,1.8,3.4+(j%3)*.46,j%3===0?stone:base)
    }
   }
   for(const side of [-1,1])for(let q of [-1,1]){
    const x=q*w*.27;
    box(x-4.8,side*(edge+1.24),h*.64,2.7,1.25,8.1,ash);
    box(x+4.8,side*(edge+1.24),h*.64,2.7,1.25,8.1,pine)
   }
  }
  if(lv>1){
   // Stone sill, visible upper storey joists and individual upstairs windows.
   const floors=lv===3?[.39,.76]:[.56],side=l*.5;
   box(0,0,3.1,w+1,l+1,5.8,lv===3?stone:base);
   for(let level of floors){
    box(0,0,h*level-5,w+2,l+2,2.5,oak);
    for(let sign of [-1,1])for(let x of [-w*.27,w*.27]){
     casement(x,side*sign,h*level+1,6,7.1,sign,d,lv===3);
     if(d)rod([x-2.2,side*sign,h*level-3],[x+3.4,side*sign,h*level+5],.74,honey)
    }
   }
   if(lv===3){
    // Projected cross-gable over the principal door; roofline differs at a glance.
    let mid=Math.min(25,w*.43);
    M.box(0,side-4,h*.85,mid,15,h*.30,fill);
    gable(0,side-4,h+8,mid+5,20,11,col,d,fill);
    casement(0,side+4,h-1,7.6,9,1,d,true);
   }
  }
  if(k==='home'){
   stack(15,-6,h+r+9,t,d,true);
   if(d&&(o.lv>1||o.id%3===0)){
    box(-11,8,h+r*.41,16,17,r*.71,fill);
    gable(-11,8,h+r*.75,20,21,7,col,1,fill);
    casement(-11,16.5,h+r*.55,7,r*.31,1,d,true)
   }
   if(d===2){
    barrel(-24,23,d);
    for(let i=0;i<4;i++)box(13+i*4.7,21,2,4,9,3,[pine,oak,oak,honey][i])
   }
  }else if(k==='wood'){
   for(let i=0;i<(d?6:3);i++){
    let x=26+i%3*6-Math.floor(i/3)*3,z=3.2+Math.floor(i/3)*5.6;
    rod([x,-14,z],[x,14,z],3.21,oak,3.21,6);
    if(d)rod([x,14,z],[x,14.25,z],2.52,honey,2.52,6)
   }
  }else if(k==='farm'){
   for(let i=0;i<3;i++){
    let x=22+i%2*12,y=23,z=5+Math.floor(i/2)*10;
    box(x,y,z,12,10,10,0xe6af48);
    if(d)for(let j of [-3,3])box(x+j,y,z,.93,10.32,10.43,0x986221)
   }
  }else if(k==='store'){
   box(0,0,h*.64,w+1.8,l+1.8,2.41,oak);
   for(let i=0;i<3;i++)barrel(13+i*10,24,d)
  }else if(k==='barracks'){
   for(let s of [-1,1]){
    pennon(22*s,0,h+r,16,t,s>0?teal:verm);
    box(24*s,24,10,19,2.82,2.9,oak);
    for(let i=0;i<4;i++)rod([s*(17+4*i),23,0],[s*(17+4*i),26,25+i],.81,iron,.37,5)
   }
  }else if(k==='inn'){
   // Half-timbered upper floor; a swinging sign, sheltered ale benches and barrels.
   box(0,0,h*.57,w+4,l+4,3.2,oak);
   stack(-23,-9,h+r+10,t,d,work,true);
   let front=l*.5+13;
   box(-19,front,2,32,20,3,base);
   for(let x of [-34,-5])pole(x,front+7,1,18,1.4,pine);
   gable(-19,front,18,34,25,7,verm,d,0);
   box(-19,front+2,7,22,8,2.6,honey);box(-19,front+9,4,24,3.6,2.2,oak);
   for(let x of [-28,-10])rod([x,front+2,2],[x,front+2,6],1.25,pine);
   barrel(28,front,d);barrel(36,front-9,d);barrel(21,front+9,d);
   rod([27,l*.5+1,h*.77],[27,l*.5+14,h*.77],1.0,iron);
   let swing=.6*Math.sin(t*1.6);
   box(27+swing,l*.5+13,h*.65,9.4,2.2,13.4,oak);
   // Tiny painted tankard crest on the signboard.
   box(27+swing,l*.5+14.3,h*.65,5.6,.7,7.3,gilt);
   box(27+swing+3.9,l*.5+14.4,h*.65,2.2,.7,4.1,honey);
  }else if(k==='workshop'){
   // Covered outdoor bench and racks for bows, shafts and wooden shields.
   const y=23;
   for(let x of [-27,25])pole(x,y+12,0,23,1.85,pine);
   quad([-30,18,23],[30,18,23],[30,39,18],[-30,39,18],teal);
   for(let x of [-22,-5])pole(x,y+7,0,7,1.5,oak);
   box(-13,y+7,8,26,9,2.8,honey);
   for(let i=0;i<4;i++){
    rod([-24+i*6,y+4,10],[-18+i*6,y+12,10],.36,iron,.36,4);
    if(d)box(-22+i*6,y+12,10,2,3,.91,verm)
   }
   for(let j=0;j<4;j++){
    let x=7+j*5;
    rod([x,y+3,0],[x,y+6,22],.42,oak,.32,4);
    rod([x,y+6,22],[x-1.8,y+6,24],.76,iron,.05,3);
   }
   const target=(r,col,offset)=>rod([34,y+3+offset,13],[34,y+3.5+offset,13],r,col,r,10);
   target(9.7,oak,0);target(8.1,linen,.51);target(5.1,verm,1.01);target(2.2,chalk,1.5);
   for(let i=0;i<3;i++)rod([31,y+3,9+i*3],[44,y+3,9+i*3],.8,honey,.8,4);
  }else if(k==='forge'){
   stack(-16,-4,h+r+16,t,d,work,true);
   box(-16,17,9,17,10,18,ash);box(-16,22,9,12,1,10,work?0xff7120:iron);
   if(work&&d)for(let j=0;j<4;j++){
    let x=-20+2.4*j,dh=3+1.4*Math.sin(11*t+4*j);
    M.gem(x,23,9,1.66,1.03,dh,0xffd345,4)
   }
   pole(34,6,0,6,4,oak);box(34,6,7,11,5,3,iron);rod([29,6,7],[24,6,7],2.4,iron,.1);
   barrel(34,-9,d)
  }
 }
 // Occupation-specific yard equipment makes upgraded industry legible from
 // the strategy camera: housed saw, deep trough, second kiln and stacked stores.
 function tierWorks(o,d,t,p){
  let lv=o.lv||1,k=o.k,top=lv===3,add=lv===3?25:13,work=o.staff!==0&&o.open!==false;
  if(lv<2||p<.95||['hall','tower','market','mill'].includes(k))return;
  function pergola(x,y,z,w,l,col){
   for(let x0 of [-w*.44,w*.44])for(let y0 of [-l*.42,l*.42])box(x+x0,y+y0,z/2,2.8,2.8,z,pine);
   box(x,y,z,w,l,2.1,col);
   if(d)for(let i=0;i<Math.ceil(w/7);i++)box(x-w*.5+i*6.5,y,z+1.1,.62,l,1.2,oak)
  }
  function crate(x,y,z,w=8){
   box(x,y,z+w/2,w,w*.78,w,pine);
   for(let x0 of [-w*.35,w*.35])box(x+x0,y+w*.41,z+w*.5,1.1,.64,w,oak);
   box(x,y+w*.43,z+w*.48,w,.82,1.2,honey)
  }
  if(k==='home'){
   // A raised balcony with oak rail; master level receives a stone porch and
   // carved gabled bay, providing a recognisable domestic upgrade at distance.
   const h=29+add,dy=19,z=top?25:18;
   box(0,dy+1,z,33,11,2.5,oak);
   for(let x of [-15,-5,5,15]){
    box(x,dy+6,z+4,1.35,1.4,7.8,pine);
    if(d)rod([x,dy+3,z-1],[x,dy,z-7],1,honey)
   }
   box(0,dy+6,z+8,34,1.9,1.8,honey);
   if(top){
    box(0,dy+2,1,37,15,3,stone);
    for(let x of [-15,15])box(x,dy+7,7,5.5,5.5,13,chalk);
    gable(0,dy+3,15,39,18,8,slate,d,0)
   }
  }else if(k==='wood'){
   pergola(18,21,16,30,22,top?slate:honey);
   for(let i=0;i<(top?9:5);i++){
    let x=-26+(i%3)*8,y=22,z=3+Math.floor(i/3)*6;
    rod([x,y-9,z],[x,y+9,z],3.1,oak,3.1,6);
    if(d)rod([x,y+9,z],[x,y+9.3,z],2.5,honey,2.5,6)
   }
   if(top){
    box(23,24,4,18,11,8,base);box(23,24,9,18,12,2,oak);
    // Toothed circular saw above the sawing bench.
    rod([23,24,8],[23,24.8,8],6.4,iron,6.4,12);
    for(let j=0;j<10;j++){
     let angle=j*tau/10+(work?t*5:0);
     M.gem(23+6.4*Math.cos(angle),24.5,8+6.4*Math.sin(angle),1.1,.55,1.1,0xabb4b6,3)
    }
   }
  }else if(k==='farm'){
   pergola(-19,22,17,33,21,top?slate:straw);
   for(let i=0;i<(top?8:4);i++){
    const x=-30+(i%4)*8.4,z=Math.floor(i/4)*6;
    box(x,25,z+3,8,9.4,6,0xdba649);if(d)box(x,25,z+3,.85,9.8,6.3,oak)
   }
   if(top){
    // Threshing drum and gear linkage at the side of the harvest shed.
    rod([25,17,7],[25,34,7],5.7,pine,5.7,9);
    for(let j=0;j<8;j++){
     const a=j*tau/8+(work?t*1.45:0),x=25+Math.cos(a)*6,z=7+Math.sin(a)*6;
     rod([x,17,z],[x,34,z],.75,iron,.75,4)
    }
    for(let y of [15,36])box(25,y,3.6,8,2.7,7.2,oak);
   }
  }else if(k==='pit'){
   // Masons pick up dressed ashlar under roof while the crane lifts blocks.
   pergola(-20,18,21,27,18,top?slate:pine);
   for(let i=0;i<(top?10:5);i++){
    let x=-33+(i%4)*7,y=24-Math.floor(i/4)*8,z=2+(i%3===0?3:0);
    box(x,y,z,6.7,6.5,3.9,[stone,chalk,base][i%3])
   }
   if(top){
    for(let side of [-1,1])pole(27+side*4,-6,0,55,2.75,oak);
    rod([27,-6,55],[-12,-6,40],3,honey,2.4,6);
    let z=work?15+11*Math.sin(t*.72):20;
    rod([-12,-6,40],[-12,-6,z],.48,ash);
    box(-12,-6,z-4,10,9,7.3,stone)
   }
  }else if(k==='forge'){
   pergola(22,21,24,29,22,top?slate:iron);
   box(24,25,8,16,17,16,stone);box(24,25,17,19,19,3,chalk);
   box(24,34,8,9,1.1,8.7,work?0xd66d20:ash);
   stack(24,25,35+(top?12:0),t,d,work,true);
   if(top){
    for(let j=0;j<3;j++)box(-31+j*6,25,4,5,12,8,iron);
    box(-21,30,8,10,6,3,iron);pole(-21,30,0,7,3.2,pine)
   }
  }else if(k==='store'){
   let h=42+add;
   if(top){
    box(0,0,h+rWhere(k),22,18,17,chalk);
    gable(0,0,h+rWhere(k)+8,27,23,11,slate,d,chalk)
   }
   pergola(-13,22,18,40,20,top?slate:verm);
   for(let i=0;i<(top?8:4);i++)crate(-29+i%4*9,26,Math.floor(i/4)*8,8)
  }else if(k==='barracks'){
   // Arm racks and a stone guard turret, plus distinct royal standards.
   pergola(-17,23,17,30,20,top?slate:pine);
   for(let j=0;j<(top?8:4);j++){
    const x=-31+j*4,dy=27;
    rod([x,dy,0],[x,dy,20],.43,oak,.34,4);
    rod([x,dy,20],[x,dy,24],1.1,iron,.06,4);
   }
   if(top){
    pole(31,-12,0,65,9.5,stone);pole(31,-12,65,3,11.2,chalk);
    spire(31,-12,68,13.2,20,slate,d);
    pennon(-24,0,38+add+22,19,t,verm)
   }
  }else if(k==='shrine'){
   // Enlarged abbey gains buttresses, a cloister porch and a taller second tower.
   for(let x of [-33,0,33])for(let side of [-1,1]){
    box(x,side*22,9,6,8,18,stone);box(x,side*22,19,8,10,3,chalk);
   }
   for(let x of [-14,14])pole(x,28,0,23,2,chalk);
   gable(0,28,23,35,15,10,slate,d,0);
   if(top){
    box(31,5,44,20,21,89,chalk);box(31,5,89,24,25,3.5,stone);
    casement(31,16.5,72,8.4,17.5,1,d,true);
    spire(31,5,91,17,34,slate,d);pole(31,5,125,11,1,gilt);
    tracery(0,-21,29,8,d)
   }
  }else if(k==='well'){
   // A public water court surrounds the old well with dressed stone and
   // extra troughs; the master cistern uses an ornate tiled lantern roof.
   for(let sign of [-1,1]){
    box(sign*27,15,3.4,12,19,6.8,stone);
    box(sign*27,15,6.8,9,15,.9,0x326d80);
    for(let y of [6,24])box(sign*27,y,7.15,13,2.6,2.1,chalk)
   }
   if(top){
    for(let x of [-24,24])for(let y of [-12,12])pole(x,y,0,39,2.35,chalk);
    box(0,0,38.7,52,31,4,stone);
    gable(0,0,41,56,33,22,slate,d,0);M.gem(0,0,64,2.1,2.1,3.8,gilt,5);
   }else{
    for(let sign of [-1,1])for(let y of [-10,10])box(sign*18,y,3,5.2,5.2,6,chalk)
   }
  }else if(k==='inn'){
   pergola(18,23,20,28,16,top?slate:verm);
   for(let j=0;j<(top?5:3);j++)barrel(6+j*6,26,d);
   box(19,25,8,20,9,2.5,honey);
   if(top){
    gable(17,-12,37+add,22,21,19,slate,d,chalk);
    box(17,-12,37+add-5,19,18,10,chalk);
    casement(17,-22,37+add-3,6.3,8,-1,d,true);
    pennon(30,0,37+add+24,15,t,teal)
   }
  }else if(k==='workshop'){
   pergola(-19,24,22,29,18,top?slate:teal);
   for(let j=0;j<(top?6:3);j++){
    let x=-30+j*5,z=7+(j%2)*6;
    rod([x,28,z-6],[x,28,z+6],.55,oak,.55,4);
    rod([x-2,29,z],[x-2,29.8,z],3.3,base,3.3,7);
    rod([x-2,29.8,z],[x-2,30.2,z],2.8,teal,2.8,7)
   }
   if(top){
    box(24,-11,13,21,20,26,stone);gable(24,-11,27,25,24,17,slate,d,stone);
    box(24,-11,33,7,7,12,iron);M.gem(24,-11,39,3,3,1.7,iron,5)
   }
  }
 }
 function rWhere(k){return k==='store'?23:20}
 function site(o,z,p,d,t){
  let k=o.k;
  M.base(o.x,o.y,z,(o.rot||0)*Math.PI*.5,o.lv>1?1.12:1);
  if(p<.955&&k!=='well'){
   const wide=k==='shrine'||k==='hall'||k==='inn'||k==='towncentre',high=k==='mill'||k==='tower';
   skeleton(wide?92:high?34:57,wide?40:32,high?57:31,high?17:21,p,d)
  }
  finishSite(o,d,t,p);tierWorks(o,d,t,p)
 }
 function fort(o,z,p,d,t){
  M.base(o.x,o.y,z,o.kind==='ballista'&&Number.isFinite(o.angle)?o.angle:Number.isFinite(o.yaw14)?o.yaw14:o.cross?tau*.25:0,1);
  if(o.kind==='keg'){
   const h=13*p+.15;pole(0,0,0,h,5.9,verm);
   for(let i of [.15,.8])pole(0,0,i*h,1.45,6.25,iron);
   if(p>=.93){
    rod([0,0,h],[2,1,h+4],.78,honey);
    if(o.fuse){
     M.gem(2,1,h+5,2.6,2.6,3+Math.sin(43*t),0xff9e20);
     for(let j=0;j<6;j++)M.gem(2+4*Math.sin(t*23+j),1+4*Math.cos(j*5),h+5+(t*25+j*8)%11,.66,.66,.86,0xffdf74,4)
    }
   }
  }else if(o.kind==='stonewall'){
   const max=286,integrity=Math.min(1,(o.hp??max)/max);
   const lift=stage(p,.03,.28);
   if(!lift)return;
   box(0,0,1.2,64,13,3.4,base);
   // Staggered masonry, contrasting coping stones and alternating battlements.
   const rows=d===2?4:3;
   for(let row=0;row<rows;row++){
    let r=stage(p,.17+row*.13,.39+row*.13);
    if(!r)continue;
    const full=6.1*(4/rows),z=2+row*full;
    for(let j=0;j<8;j++){
     let h=full*r,seed=(row*17+j*19+Math.round(o.x))&15;
     if(integrity<.78&&(seed/16)>integrity+.22&&!row)continue;
     if(integrity<.55&&seed/16>integrity+.2)h*=.27;
     let x=-28+j*8+(row%2?1.15:0);
     box(x,0,z+h*.5,7.78,10.8-(row*.35),Math.max(.15,h-.11),[0x9a968c,0x888477,0xb8b2a2,stone][seed%4]);
    }
   }
   const cap=stage(p,.69,.86);
   if(cap)box(0,0,27,64*cap,12,2.6,chalk);
   if(p>.84)for(let j=0;j<5;j++){
    let height=8.2*stage(p,.84+j*.022,.96+j*.009)*((j*7%5)<integrity*5?1:.27),x=-26+j*13;
    if(height)box(x,0,28+height/2,8.6,13,height,stone);
    if(height>2)box(x,0,28+height,9.5,13.7,1.7,chalk)
   }
  }else if(o.kind==='stakes'){
   const r=stage(p,.03,.48),integrity=(o.hp??88)/88;
   if(!r)return;
   for(let i=0;i<9;i++){
    if((i*7%9)/9>integrity+.18)continue;
    const x=-28+i*7,hi=stage(p,.04+i*.044,.35+i*.055),z=19*hi;
    // Crossed and sharpened timber; alternating slant resists charges.
    for(let sign of [-1,1]){
     rod([x,-sign*5,-.5],[x,sign*6,z*.8],1.62,pine,1.35,5);
     rod([x,sign*6,z*.8],[x,sign*8,z+3*hi],1.35,honey,.08,5);
    }
   }
   box(0,0,7,64*r,4.6,3.8,oak);
   if(p>.75&&d)for(let j=0;j<7;j++)box(-26+j*8.65,0,8,2,5,4,linen)
  }else if(o.kind==='ballista'){
   let rise=stage(p,.04,.48);
   if(!rise)return;
   // Wooden cruciform trail, iron-trimmed turntable and elevation frame.
   box(0,0,2,34*rise,7,4,pine);
   box(-3,0,2,8,29*rise,4,pine);
   for(let x of [-13,8])for(let y of [-9,9])rod([x,y,2],[-1,0,13*rise],1.7,oak);
   pole(-1,0,2,11*rise,4,iron);
   if(p<.48)return;
   let height=17,charge=clamp((o.cool||0)/4.2,0,1),recoil=charge>.9?(charge-.9)*34:0;
   box(-2-recoil,0,height,31,6,4,oak);box(-2-recoil,0,height+2.2,31,1.6,1,iron);
   for(let a of [-1,1]){
    rod([3-recoil,0,height],[0-recoil,a*10,height],2.05,honey,1.55,6);
    rod([0-recoil,a*10,height],[-5-recoil,a*18,height+1.6],1.55,oak,.93,5);
    rod([-5-recoil,a*18,height+1.6],[-10-recoil,a*22,height+2],.93,honey,.6,5);
    rod([-10-recoil,a*22,height+2],[-7-charge*8-recoil,0,height+3],.4,linen,.4,3);
    if(d)for(let j=0;j<3;j++)pole(3-j*.9-recoil,a*(3+j*1.1),height-3+j*.4,4,.95,iron)
   }
   if(p>.77&&charge<.9){
    rod([-11,0,height+3],[16,0,height+3],.72,oak,.65,5);
    rod([16,0,height+3],[19,0,height+3],1.55,iron,.05,5);
    if(d)for(let j of [-1,1])box(-8,j*.85,height+3.2,5,.5,1.6,verm)
   }
   if(d)for(let x of [-12,-4,4])box(x,-9,6,7,5,2.2,base)
  }else if(o.kind==='bell'){
   let rise=.1+34*stage(p,0,.49);
   for(let x of [-8,8]){
    box(x,0,rise/2,3.15,4,rise,oak);
    for(let sign of [-1,1])rod([x,9*sign,0],[x,0,rise*.67],1.3,honey)
   }
   if(p>.49)box(0,0,rise,20,4,4,pine);
   if(p>.68){
    let a=o.ring ? .78*Math.sin(6.4*t) : 0;
    let at=v=>[0,v*Math.sin(a),rise-2-v*Math.cos(a)];
    rod(at(0),at(3),1.7,iron);rod(at(3),at(6),2,gilt,4.23,8);
    rod(at(6),at(12),4.25,0xcd8837,5.55,8);rod(at(12),at(14),5.55,gilt,7.12,8);
    M.gem(...at(15),1.77,1.77,2,iron);
    gable(0,0,rise+2,26,19,8,teal,d,pine)
   }
  }else if(o.kind==='gate'){
   let h=.1+34*stage(p,0,.52);
   for(let sign of [-1,1]){
    const x=sign*26;
    box(x,0,h*.5,10,12,h,oak);
    box(x,0,3,12,13,7,base);
    if(p>.53)spire(x,0,h+1,10,11,slate,d);
    if(p>.73){
     // Each leaf pivots on its outer post. Keep the passage clear when open.
     const a=o.open?Math.PI/2:0;
     let dx=-sign*Math.cos(a),dy=Math.sin(a),angle=Math.atan2(dy,dx);
     box(sign*21+dx*10.5,dy*10.5,13,21,3,26,pine,angle);
     for(let i of [5,21])box(sign*21+dx*10.5,dy*10.5,i,21,4,2,iron,angle);
     if(d)for(let side of [-1,1])rod([sign*21+dx,dy+2*side,4],[sign*21+dx*20,dy*20+2*side,22],1.12,oak)
    }
   }
   if(p>.58){box(0,0,h-1,51,9,5,honey);box(0,0,h-5,11,11,9,teal)}
  }else{
   const integrity=(o.hp??132)/132;
   for(let j=0;j<11;j++){
    let x=(j-5)*5.8,h=(26.5+Math.sin(j*7)*2.45)*stage(p,.048*j,.31+.048*j);
    if((j*7)%11>integrity*12)h*=.29;
    if(h<=0)continue;
    pole(x,0,-1,h+1,3.22,[pine,oak,0x99623d][j%3]);
    rod([x,0,h],[x,0,h+5],3.22,honey,.07,6)
   }
   for(let i of [0,1]){
    const a=stage(p,.6+i*.15,.84+i*.15);
    if(a)box(-32+32*a,0,8+12*i,64*a,7.8,3.35,oak)
   }
  }
 }
 return {site,fort}
})();
const houseMeshes17=new Map();let houseBytes17=0;
function building3D(o,z,progress,detail,t){
 if(typeof view3==='undefined'||!view3.directLighting15||typeof M.template15!=='function'||progress<.999||detail===2)return masonry.site(o,z,progress,detail,t);
 // Static/slow moving assets reuse their complete mesh. Windmill rotation
 // and chimney/flag animation still refresh at a staggered cadence.
 const phase=Math.floor(t*(detail===1?6:3)+(o.id%13)/13);
 const key=[o.k,o.id,o.x,o.y,z,o.rot,o.lv,o.skin,o.staff,o.open,phase,detail].join('/');
 let mesh=houseMeshes17.get(key);
 if(!mesh){
  mesh=M.template15(()=>masonry.site(o,z,progress,detail,t));
  while(houseMeshes17.size&&(houseMeshes17.size>=320||houseBytes17+mesh.byteLength>24*1024*1024)){
   const victim=houseMeshes17.keys().next().value;houseBytes17-=houseMeshes17.get(victim).byteLength;houseMeshes17.delete(victim)
  }
  houseMeshes17.set(key,mesh);houseBytes17+=mesh.byteLength
 }
 M.append15(mesh)
}
function fort3D(o,z,progress,detail,t){masonry.fort(o,z,progress,detail,t)}
