// Thornmere. Buildings are assembled in local workshop coordinates, Z up.
// At fractional completion the same frame, envelope and roof are built in order.
'use strict';
const masonry=(()=>{
 const tau=Math.PI*2,oak=0x523329,pine=0x8c5432,honey=0xc28546,ash=0x37282b,
  stone=0x93887a,base=0x6a625c,chalk=0xd6c1a0,linen=0xf3d69d,straw=0xb47c39,
  slate=0x365069,verm=0xad3825,teal=0x126575,gilt=0xf4b74c,iron=0x434750,voids=0x231d22;
 const box=(...args)=>M.box(...args),rod=(...args)=>M.rod(...args),face=(...args)=>M.face(...args);
 function quad(a,b,c,d,k){face(a,b,c,k);face(c,d,a,k)}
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
    quad(p(m,u),p(n,u),p(n,v),p(m,v),col)
   };
   if(f>0){
    panel(0,f,a,b,k);
    const eave=y+q*sign;
    box(x,eave,z-1,w,1.6,2,shade(k,.64));
    if(f<1)panel(0,f,a,b,oak,-.85);
    for(let side of [a,b]){
     const col=shade(k,.75);
     quad([side,eave,z-1.8],[side,eave,z],[side,y+q*sign*(1-f),z+h*f],[side,y+q*sign*(1-f),z+h*f-1.8],col);
    }
    if(d){
     let rows=d===2?7:4;
     for(let j=0;j<rows;j++){
      let u=j/rows;if(u>=f)break;
      panel(u,Math.min(f,u+.035),a,b,shade(k,.75),.23);
      if(d===2)for(let m=0;m<4;m++){
       let unit=(m*7+j*13)%17/20,xx=a+w*unit;
       panel(u,Math.min(f,u+.137),xx,xx+w*.065,shade(k,(j+m)%2?1.11:.87),.16)
      }
     }
    }
   }
   if(d&&fill){
    box(end+sign*.25,y,z+h*.43,1.2,1.9,h*.86,oak);
    if(d===2&&h>12)for(let dy of [-1,1]){
     rod([end+sign*.45,y+dy*(q-2),z],[end+sign*.45,y,z+h-1],1.2,oak,1.2,4);
     box(end+sign*.45,y+dy*q*.3,z+h*.22,1,3.4,h*.25,voids)
    }
   }
  }
  if(f===1)box(x,y,z+h,w+1,2.75,2.55,shade(k,1.23))
 }
 function casement(x,y,z,w,h,side,d,lit=false){
  const s=side/Math.abs(side),east=Math.abs(side)===2;
  function bar(u,v,out,l,b,k){
   if(east)box(x+out*s,y+u,z+v,.83,l,b,k);
   else box(x+u,y+out*s,z+v,l,.83,b,k)
  }
  bar(0,0,.44,w,h,voids);
  bar(0,0,.92,w*.66,h*.76,lit?0xffb94d:0x526064);
  if(d===2){
   bar(0,-h*.53,1.22,w+1.8,1.17,oak);
   bar(0,0,1.37,w*.98,.59,oak);bar(0,0,1.45,.66,h,oak);
   for(let r of [-1,1])bar(r*w*.683,0,.69,w*.28,h*.95,teal)
  }
 }
 function port(x,y,z,w,h,d,color=pine){
  box(x,y+.52,z+h*.5,w+3,1.3,h+2,ash);
  box(x,y+1.3,z+h*.48,w,1.1,h*.96,color);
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
  let a=w/2,b=l/2;
  box(0,0,-1,w+3,l+3,7,base);
  if(p<=.35)return;
  const rise=stage(p,.35,.645);
  box(0,0,h*rise/2,w,l,h*rise,fill);
  if(p<.65)return;
  box(0,0,h-1.5,w+2,l+2,3,oak);
  box(0,0,4,w+1.5,l+1.5,2.5,oak);
  for(let x of [-a,a])for(let y of [-b,b])box(x,y,h*.5,2.7,2.7,h,oak);
  if(d){
   for(let s of [-1,1]){
    const y=b*s;
    for(let sign of [1,-1]){
     const x=a*.48*sign;
     box(a*.285*sign,y,h*.5,1.95,1.95,h,oak);
     casement(x+sign*3,y,h*.57,6.4,10,s,d,s===1&&sign<0);
     rod([a*sign,y+s,6],[a*.715*sign,y+s,h-3],1.1,pine,1.1,4);
    }
    casement(a*s,0,h*.55,6.75,10,2*s,d)
   }
  }
  port(0,b,2.2,k==='store'?18:12,Math.min(h-5,20),d);
  gable(0,0,h,w+8,l+9,r,roof,d,fill,stage(p,.67,.935))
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
  const z=67*stage(p,.205,.61);if(!z)return;
  rod([0,0,-2],[0,0,z],24,chalk,16,9);
  pole(0,0,z*.26,3,22.9,oak);
  if(p<.62)return;
  pole(0,0,59,6,18.4,pine);
  spire(0,0,65,22,19,slate,d);
  port(0,22,1,10,17,d);
  if(d)for(let side of [-1,1])casement(19*side,0,37,6,10,2*side,d);
  if(p<.8)return;
  rod([0,13,53],[0,29,53],3.1,oak);
  for(let j=0;j<4;j++){
   let a=(o.wind||0)+.41+j*tau/4,co=Math.cos(a),si=Math.sin(a);
   let point=(r,v)=>[r*co-si*v,28,53+si*r+co*v];
   rod(point(0,0),point(45,0),1.51,oak,1.05,5);
   quad(point(10,0),point(44,0),point(44,10),point(10,10),linen);
   rod(point(10,10),point(44,10),.61,pine,.61,4);
   if(d)for(let i=10;i<45;i+=d===2?4:8)rod(point(i,0),point(i,10),.41,honey,.41,4)
  }
  M.gem(0,29,53,4,3.6,4,gilt)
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
 function finishSite(o,d,t,p){
  const k=o.k,work=o.open!==false&&o.staff!==0;
  if(k==='mill'){mill(o,d,t,p);return}
  if(k==='hall'){hall(d,t);return}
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
   home:[62,32,29,21,[0x963d29,0xb86a33,straw,0x9b4729,0x965134][o.skin%5]||straw,0xe0c8a3],
   farm:[57,33,28,24,0xc48b3b,0xca995d],
   wood:[48,29,24,19,0x694132,0xa36642],
   store:[66,35,42,23,verm,0xc1854d],
   barracks:[73,37,38,22,slate,stone],
   forge:[52,34,29,17,0x4b5156,0x9e6f56],
   inn:[76,36,37,24,0x7d423c,0xe2bf8b],
   workshop:[56,33,26,18,0x3d6460,0xc7aa76]
  }[k];
  if(!type)return;
  let [w,l,h,r,col,fill]=type;
  if(o.lv===2){h+=8;if(k==='home')col=slate}
  cottage(w,l,h,r,col,fill,p,d,k);
  if(p<.88)return;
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
 function site(o,z,p,d,t){
  let k=o.k;
  M.base(o.x,o.y,z,0,o.lv>1?1.12:1);
  if(p<.955&&k!=='well'){
   const wide=k==='shrine'||k==='hall'||k==='inn',high=k==='mill'||k==='tower';
   skeleton(wide?92:high?34:57,wide?40:32,high?57:31,high?17:21,p,d)
  }
  finishSite(o,d,t,p)
 }
 function fort(o,z,p,d,t){
  M.base(o.x,o.y,z,o.kind==='ballista'&&Number.isFinite(o.angle)?o.angle:o.cross?tau*.25:0,1);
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
function building3D(o,z,progress,detail,t){masonry.site(o,z,progress,detail,t)}
function fort3D(o,z,progress,detail,t){masonry.fort(o,z,progress,detail,t)}
