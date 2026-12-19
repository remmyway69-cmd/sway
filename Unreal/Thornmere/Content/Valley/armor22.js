'use strict';
// Original modular medieval harnesses. Each stable regiment seed picks a
// coherent armour family; rank, archer role and heraldry select suitable kit.
// All coordinates are rig-local metres, so every piece follows the existing
// articulated shoulders, chest and limbs when the character moves or falls.
const harnessFamilies22=Object.freeze([
 Object.freeze({name:'Ridge Plate',body:'plate',helmet:'sallet',skirt:'tassets',finish:.10,pauldron:3}),
 Object.freeze({name:'Hearthwatch',body:'brigandine',helmet:'kettle',skirt:'tabard',finish:.20,pauldron:1}),
 Object.freeze({name:'Iron March',body:'mail',helmet:'nasal',skirt:'mail',finish:.12,pauldron:2}),
 Object.freeze({name:'Blackwater Guard',body:'plate',helmet:'greathelm',skirt:'tassets',finish:.24,pauldron:2}),
 Object.freeze({name:'Warden of the Moor',body:'scale',helmet:'bascinet',skirt:'mail',finish:.14,pauldron:2}),
 Object.freeze({name:'Longvale Levy',body:'gambeson',helmet:'kettle',skirt:'tabard',finish:.18,pauldron:1}),
 Object.freeze({name:'Hawthorn Retinue',body:'brigandine',helmet:'sallet',skirt:'tassets',finish:.06,pauldron:2}),
 Object.freeze({name:'Gatehouse Sentinels',body:'plate',helmet:'bascinet',skirt:'tabard',finish:.08,pauldron:3})
]);
function armorProfile22(seed,royal,bow,style=0){
 const hash=(Math.imul((seed|0)+29,0x9e3779b1)^Math.imul((seed|0)+71,0x85ebca6b))>>>0;
 const i=royal?[0,3,7,4][style%4]:bow?[1,5,2,6][(hash>>>5)%4]:(hash>>>5)%harnessFamilies22.length;
 return harnessFamilies22[i]
}
function armorBody22(a,rig,art){
 const {hip,neck,chest,waist,breadth,dye,steel,mail,edge,trim,leather,close,detail,royal,crest}=rig;
 const {add,mix,blend,flat,quad,seam,bone}=art,tau=Math.PI*2,steelTone=blend(steel,mail,a.finish);
 // Low resolution closed fitted ring shell, not an oversized ellipsoid.
 // Coordinates follow the waist-to-neck axis and leave the neck exposed.
 const points=[[waist,.157,.201],[mix(hip,neck,.53),.19,.23],[chest,.205,.259],[add(neck,0,0,-.108),.163,.245],[add(neck,0,0,-.036),.115,.162]];
 const n=close?10:6;
 const pt=(j,i,lift=0)=>{
  const [p,x,y]=points[i],th=tau*j/n;
  return add(p,(x+lift)*Math.cos(th),(y*breadth+lift)*Math.sin(th))
 };
 const body=a.body==='plate'?steelTone:a.body==='mail'?mail:dye;
 for(let row=0;row<points.length-1;row++)for(let j=0;j<n;j++){
  const plate=a.body==='plate'||a.body==='mail',tint=blend(body,plate?edge:leather,(j%2===0?.035:.11)+(row===2?.04:0));
  quad(pt(j,row),pt(j+1,row),pt(j+1,row+1),pt(j,row+1),tint,plate?7:8);
  if(a.body==='plate'&&row===0){const k=blend(steelTone,edge,.32);quad(pt(j,row,.008),pt(j+1,row,.008),pt(j+1,row,.011),pt(j,row,.011),k,7)}
 }
 // One shaped raised ridge, lapped breast and a pair of strap fastenings.
 const p=(v,y,x=0)=>{
  const u=Math.max(0,Math.min(points.length-1.001,v*(points.length-1))),i=Math.floor(u),f=u-i;
  const A=points[i],B=points[i+1],P=mix(A[0],B[0],f),rx=A[1]*(1-f)+B[1]*f,ry=(A[2]*(1-f)+B[2]*f)*breadth;
  // Mesh is faceted: the analytic ellipse sits just outside its chords.
  return add(P,rx*Math.sqrt(Math.max(.02,1-y*y))+x,y*ry,0)
 };
 if(a.body==='plate'){
  const mid=p(.46,0,.03);
  for(const side of [-1,1]){
   const l=p(.12,side*.68,.012),r=p(.68,side*.86,.012),top=p(.93,side*.67,.009),bottom=p(.06,0,.024);
   flat(l,r,mid,blend(steelTone,edge,side>0?.16:.06),7);flat(r,top,mid,steelTone,7);flat(l,mid,bottom,steelTone,7);
   seam(add(r,.008),add(top,.008),close?.015:.023,trim,7);
   if(close)seam(add(l,.008),add(bottom,.008),.012,blend(steelTone,edge,.5),7)
  }
 }else if(a.body==='mail'){
  // Sleeveless fitted tabard over chainmail. GPU material adds microroughness;
  // alternating broad highlights suggest links even from the overhead view.
  const A=p(.04,-.49,.012),B=p(.04,.49,.012),C=p(.92,.44,.012),D=p(.92,-.44,.012);
  quad(A,B,C,D,dye,8);
  if(close)for(const side of [-1,1])for(let j=0;j<5;j++)
   seam(p(.10+j*.155,side*.52,.012),p(.10+j*.155,side*.85,.012),.014,blend(mail,edge,(j%2?.19:.09)),7)
 }else if(a.body==='scale'){
  // Overlapping stamped plates, small in the lower harness and broad over
  // vital organs. Even close LOD uses two triangles per scale.
  const rows=close?6:3,cols=close?7:4;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const v=.08+row*.8/rows,y=-.87+(col+.5+(row%2?.27:0))*1.74/cols,w=.79/cols;
   const A=p(v,y-w,.012),B=p(v,y+w,.012),C=p(v+.105,y,.026),D=p(v-.06,y,.023);
   flat(A,B,D,blend(steelTone,mail,.11),7);flat(A,C,B,blend(steelTone,edge,.1+(col%2)*.09),7)
  }
 }else{
  const quilt=a.body==='gambeson',rows=close?5:3,cols=close?5:3;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const v=.10+row*.76/rows,y=-.72+col*1.44/(cols-1);
   if(quilt){
    if(col<cols-1)seam(p(v,y,.012),p(v+.11,y+.22,.012),.009,blend(dye,leather,.35),8)
   }else{
    const A=p(v,y,.013),B=add(A,.003,-.014,-.012),C=add(A,.004,.014,-.012),D=add(A,.005,0,.014);
    flat(B,C,D,blend(trim,edge,.2),7)
   }
  }
 }
 if(a.skirt==='tassets'){
  // Four tapered, overlapping hinged plates. Anchored at the waist,
  // kept outside the tunic and shallow enough for kneeling/walking poses.
  for(const side of [-1,1]){
   const A=add(hip,.193,side*.06*breadth,-.047),B=add(hip,.168,side*.20*breadth,-.047);
   for(let j=0;j<(close?3:2);j++){
    const q=j*.071,C=add(A,.02+j*.014,.016*side,-q-.08),D=add(B,.016+j*.018,.026*side,-q-.08);
    quad(add(A,j*.016,0,-q),add(B,j*.016,0,-q),D,C,blend(steelTone,edge,j%2?.12:.03),7)
   }
  }
 }
 // Officer's insignia is three-dimensional trim, not a copied emblem.
 const shield=p(.54,0,.057);
 if(royal||a.body==='mail'||a.body==='brigandine'){
  const k=royal?trim:blend(trim,edge,.2),r=close?.049:.043;
  if(crest%3===0){
   flat(add(shield,0,-r,0),add(shield,0,0,r*1.2),add(shield,0,r,0),k,7);
   flat(add(shield,0,-r,0),add(shield,0,r,0),add(shield,0,0,-r*1.2),k,7)
  }else if(crest%3===1){
   for(const side of [-1,1])flat(add(shield,0,-.01,.065),add(shield,.002,side*.07,-.06),add(shield,0,side*.017,-.023),k,7)
  }else{seam(add(shield,0,-.058,0),add(shield,0,.058,0),.018,k,7);seam(add(shield,0,0,-.063),add(shield,0,0,.063),.018,k,7)}
 }
 if(close){
  // Shoulder-to-hip baldric follows the bend; kept in front of the breast.
  if(a.body==='brigandine'||a.body==='gambeson'||royal){
   const A=p(.93,-.71,.044),B=p(.62,-.19,.066),C=p(.23,.57,.038);
   seam(A,B,.037,leather,9);seam(B,C,.038,leather,9);
   seam(add(B,.006,0,-.027),add(B,.007,0,.025),.052,trim,7)
  }
  // Two small rivet pairs: no expensive gem for each.
  for(const side of [-1,1])for(const v of [.27,.76]){
   const A=p(v,side*.78,.027);
   flat(add(A,.005,-.014),add(A,.005,.014),add(A,.008,0,.020),trim,7)
  }
 }
}
function armorArm22(a,rig,art){
 const {shoulder,elbow,fist,side,breadth,steel,edge,mail,dye,trim,close}=rig;
 const {add,mix,blend,bone,quad,flat,seam}=art;
 // Layered shells travel along the upper arm, not detached balls.
 const plates=close?a.pauldron:1,T=blend(steel,mail,a.finish);
 for(let j=0;j<plates;j++){
  const u=.02+j*.14,A=mix(shoulder,elbow,u),B=mix(shoulder,elbow,u+.21);
  const w=(.115-.009*j)*breadth,h=.078-.006*j;
  const m=add(mix(A,B,.5),.04,side*(w+.012),h);
  const p=add(A,.079,side*w,h*.4),q=add(A,-.078,side*w,h*.45),r=add(B,-.089,side*w,-.024),s=add(B,.083,side*w,-.021);
  if(a.body==='gambeson'&&j===0){
   flat(p,q,m,dye,8);flat(r,s,m,dye,8);
  }else{
   flat(p,q,m,blend(T,edge,.18),7);flat(q,r,m,T,7);flat(r,s,m,blend(T,mail,.15),7);flat(s,p,m,T,7);
   if(close)seam(add(r,.003,side*.004),add(s,.003,side*.004),.015,trim,7)
  }
 }
 if(close){
  const a0=add(mix(elbow,fist,.18),.064,side*.013),b0=add(mix(elbow,fist,.78),.064,side*.014);
  const w=.041;
  quad(add(a0,0,-w),add(a0,0,w),add(b0,0,w*.8),add(b0,0,-w*.8),T,7);
  seam(add(a0,.007),add(b0,.007),.011,blend(T,edge,.45),7);
 }
}
function armorHelmet22(a,rig,art){
 const {crown,cheek,steel,mail,edge,trim,dye,close,royal}=rig;
 const {add,flat,quad,seam,blend}=art,tau=Math.PI*2,n=close?12:8,C=blend(steel,mail,a.finish),D=blend(C,edge,.19);
 const wide=cheek/.145,closed=['sallet','greathelm','bascinet'].includes(a.helmet);
 const make=(j,r)=>{const [z,rx,ry,dx]=r,q=tau*j/n;return add(crown,dx+rx*Math.cos(q),wide*ry*Math.sin(q),z)};
 let rings;
 if(a.helmet==='greathelm')rings=[[-.19,.19,.19,-.018],[.04,.203,.19,.008],[.075,.199,.184,.008],[.191,.185,.183,-.015],[.23,.108,.11,-.02],[.235,.005,.005,-.02]];
 else if(a.helmet==='sallet')rings=[[-.14,.183,.184,-.022],[.015,.218,.19,-.018],[.056,.213,.196,-.017],[.127,.185,.178,-.032],[.234,.077,.087,-.055],[.249,.004,.005,-.065]];
 else if(a.helmet==='bascinet')rings=[[-.14,.18,.176,-.029],[.016,.214,.18,.003],[.062,.205,.18,-.005],[.15,.165,.146,-.026],[.265,.07,.075,-.051],[.285,.004,.004,-.052]];
 else if(a.helmet==='nasal')rings=[[.048,.204,.19,-.025],[.10,.182,.176,-.023],[.225,.11,.11,-.036],[.287,.004,.004,-.043]];
 else rings=[[.043,.268,.259,-.031],[.064,.251,.245,-.023],[.09,.19,.184,-.028],[.184,.137,.144,-.041],[.219,.004,.004,-.047]];
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
  const A=make(j,rings[i]),B=make(j+1,rings[i]),X=make(j+1,rings[i+1]),Y=make(j,rings[i+1]);
  const front=j===0||j===n-1;
  // Eye slit is an actual unlit-looking horizontal band across the front;
  // there is no costly full face hidden inside the closed helmet.
  const col=closed&&i===1&&front?0x252a29:blend(C,edge,(j%2?.07:.16)+(i>2?.035:0));
  quad(A,B,X,Y,col,7);
 }
 for(let j=0;j<n;j++)flat(add(crown,-.02,0,closed?-.165:.052),make(j+1,rings[0]),make(j,rings[0]),C,7);
 if(closed){
  const A=make(0,rings[1]),B=make(0,rings[2]);
  // Frontal keel and a rolled eyebrow rim, placed outside the shell.
  seam(add(A,.018,0,-.09),add(B,.011,0,.034),.029,royal?trim:C,7);
  for(const side of [-1,1]){
   const q=add(A,.012,side*.097,.007),r=add(B,.013,side*.093,-.014);
   if(close){
    const t=add(q,.008,side*.034,-.039);
    flat(add(t,0,-.026,-.008),add(t,0,.016,-.008),add(t,0,.002,.002),0x353831,7)
   }
   if(a.helmet==='bascinet')seam(add(A,.017,0,-.09),add(q,.013,0,-.025),.018,D,7);
  }
 }else if(a.helmet==='nasal'){
  const top=add(crown,.185,0,.105),tip=add(crown,.213,0,-.098);
  seam(top,tip,.047,C,7);
  if(close)seam(add(top,.007),add(tip,.007),.014,D,7)
 }
 if(close||royal){
  for(const side of [-1,1]){
   const A=make(side,rings[Math.min(2,rings.length-2)]),B=make(side,rings[rings.length-2]);
   seam(add(A,.004),add(B,.004),.012,royal?trim:D,7);
  }
  if(royal){
   const a0=add(crown,-.044,0,.238),b0=add(crown,-.13,0,.31),c0=add(crown,-.26,0,.225);
   flat(a0,b0,c0,dye,8);flat(add(a0,.015),add(b0,.015),add(c0,0,.006),dye,8)
  }
 }
 return closed
}
if(typeof module!=='undefined')module.exports={harnessFamilies22,armorProfile22,armorBody22,armorArm22,armorHelmet22};
