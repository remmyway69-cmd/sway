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
 const {shoulder,elbow,fist,side,breadth,steel,edge,mail,dye,trim,close,bow,leather}=rig;
 const {add,mix,blend,bone,quad,flat,seam}=art;
 // Layered shells travel along the upper arm, not detached balls.
 const plates=bow?1:close?a.pauldron:1,T=bow?blend(leather||0x68472e,mail,.14):blend(steel,mail,a.finish);
 for(let j=0;j<plates;j++){
  const u=.02+j*.14,A=mix(shoulder,elbow,u),B=mix(shoulder,elbow,u+.21);
  const w=(.115-.009*j)*breadth,h=.078-.006*j;
  const m=add(mix(A,B,.5),.04,side*(w+.012),h);
  const p=add(A,.079,side*w,h*.4),q=add(A,-.078,side*w,h*.45),r=add(B,-.089,side*w,-.024),s=add(B,.083,side*w,-.021);
  if((a.body==='gambeson'||bow)&&j===0){
   flat(p,q,m,dye,8);flat(r,s,m,dye,8);
  }else{
   flat(p,q,m,blend(T,edge,.18),7);flat(q,r,m,T,7);flat(r,s,m,blend(T,mail,.15),7);flat(s,p,m,T,7);
   if(close)seam(add(r,.003,side*.004),add(s,.003,side*.004),.015,trim,7)
  }
 }
 if(close){
  const a0=add(mix(elbow,fist,.18),.064,side*.013),b0=add(mix(elbow,fist,.78),.064,side*.014);
  const w=.041;
  quad(add(a0,0,-w),add(a0,0,w),add(b0,0,w*.8),add(b0,0,-w*.8),T,bow?9:7);
  seam(add(a0,.007),add(b0,.007),.011,bow?trim:blend(T,edge,.45),bow?9:7);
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
// V23: role-specific silhouettes. Profiles change cut, visible equipment and
// proportions, not just color. All are original broadly period-inspired kits.
// They stay stable for a given actor/role across all frames and LODs.
const villagerKits23=Object.freeze({
 labourer:{name:'Tenant',cut:'tunic',length:.32,width:1,hat:'cap',color:0x8b8067,roll:false},
 forester:{name:'Woodward',cut:'jerkin',length:.23,width:1.04,hat:'fur',color:0x74694d,roll:true},
 farmer:{name:'Field hand',cut:'apron',length:.35,width:1,hat:'straw',color:0x9a885e,roll:true},
 smith:{name:'Artisan',cut:'apron',length:.28,width:1.10,hat:'cap',color:0x77716a,roll:true},
 builder:{name:'Craftsman',cut:'jerkin',length:.27,width:1.045,hat:'cap',color:0x8b735c,roll:true},
 keeper:{name:'Steward',cut:'vest',length:.37,width:1.03,hat:'hood',color:0x8d6a48,roll:false},
 courier:{name:'Messenger',cut:'shortcloak',length:.32,width:.94,hat:'hood',color:0x687e82,roll:false},
 clergy:{name:'Almoner',cut:'robe',length:.58,width:1.08,hat:'hood',color:0x6d6257,roll:false},
 hunter:{name:'Hunter',cut:'jerkin',length:.25,width:.95,hat:'hood',color:0x616647,roll:false},
 fisher:{name:'Fisher',cut:'apron',length:.24,width:.96,hat:'cap',color:0x687d7c,roll:true},
 water:{name:'Water carrier',cut:'tunic',length:.29,width:.98,hat:'cap',color:0x687a8a,roll:true}
});
function villagerKit23(role){
 const r=String(role).toLowerCase();
 if(/hunter/.test(r))return villagerKits23.hunter;
 if(/fisher/.test(r))return villagerKits23.fisher;
 if(/forester|wood/.test(r))return villagerKits23.forester;
 if(/reaper|farmer|miller|baker|herbal/.test(r))return villagerKits23.farmer;
 if(/smith|mason|armour|miner/.test(r))return villagerKits23.smith;
 if(/carpenter|joiner|builder|frame/.test(r))return villagerKits23.builder;
 if(/keeper|trader|merchant/.test(r))return villagerKits23.keeper;
 if(/courier|lookout/.test(r))return villagerKits23.courier;
 if(/almoner|monk|priest/.test(r))return villagerKits23.clergy;
 if(/water/.test(r))return villagerKits23.water;
 return villagerKits23.labourer
}
function harnessKit23(seed,kind,royal,bow,style){
 if(royal)return armorProfile22(seed,true,bow,style);
 const h=(Math.imul((seed|0)+17,2246822519)>>>4)%4;
 if(bow)return harnessFamilies22[[5,1,5,2][h]];
 if(String(kind).endsWith('pikes'))return harnessFamilies22[[0,2,4,7][h]];
 return harnessFamilies22[[1,3,6,5][h]]
}
function civilianLayers23(kit,rig,art){
 const {hip,waist,chest,neck,breadth,dye,linen,leather,trim,close,seed,clip}=rig;
 const {add,mix,blend,flat,quad,seam,bone}=art,cut=kit.cut;
 const face=(v,y,l=0)=>{const p=mix(waist,neck,v),rx=.162+Math.sin(v*Math.PI)*.055,ry=(.195+Math.sin(v*Math.PI)*.065)*breadth;return add(p,rx*Math.sqrt(Math.max(.09,1-y*y))+.019+l,ry*y,0)};
 if(cut==='jerkin'||cut==='vest'||cut==='apron'){
  // Open sleeveless working overgarment, shoulder line to waist. Side panels
  // remain below the armpit; broad clear X-profile with a contrasting underlayer.
  for(const side of [-1,1]){
   const A=face(.01,side*.1),B=face(.04,side*.83),C=face(.87,side*.84),D=face(.96,side*.38);
   const coat=cut==='apron'?blend(leather,dye,.31):blend(dye,leather,cut==='vest'?.36:.44);
   quad(A,B,C,D,coat,cut==='apron'?9:8);
   seam(add(A,.009),add(D,.009),.014,blend(coat,linen,.34),8);
   if(close){
    for(let j=0;j<3;j++){
     const P=face(.18+j*.22,side*.18,.021);
     seam(add(P,0,-.016),add(P,0,.016),.009,blend(coat,linen,.26),8)
    }
   }
  }
 }else{
  // Deep contrasting neckline, linen gusset and hood shoulder yoke.
  const A=face(.96,-.46),B=face(.96,.46),C=face(.60,0,.022);
  flat(A,B,C,cut==='robe'?blend(linen,dye,.64):linen,8);
  seam(add(A,.006),add(C,.006),.012,blend(dye,leather,.41),8);
  seam(add(B,.006),add(C,.006),.012,blend(dye,leather,.41),8)
 }
 if(cut==='robe'||cut==='shortcloak'){
  const n=close?12:7,length=cut==='robe'?.27:.35;
  const p=(i,v)=>{const a=i*Math.PI*2/n,front=Math.max(0,Math.cos(a));return add(neck,
   (.112+.10*v)*Math.cos(a)-.036*v, (.13+.17*v)*breadth*Math.sin(a),.058-v*(length-.09*front)+.027*Math.sin(a*3)*v)};
  const c=blend(dye,leather,.30);
  for(let i=1;i<n-1;i++)quad(p(i,0),p(i+1,0),p(i+1,1),p(i,1),c,8);
  if(close)for(let i=1;i<n-1;i++)quad(p(i,.89),p(i+1,.89),p(i+1,1),p(i,1),blend(c,linen,.21),8);
  const clasp=face(.75,.12,.04);
  if(close)bone(add(clasp,0,-.053),add(clasp,0,.053),.014,trim,.014,4,7)
 }
 if(close&&cut==='tunic'){
  // Tunic placket and tiny linen ties.
  for(let i=0;i<3;i++){
   const A=face(.77-i*.11,0,.01);
   seam(add(A,0,-.04,.021),add(A,.004,.038,-.014),.008,linen,8)
  }
 }
}
function quiverKit23(rig,art){
 const {hip,neck,chest,waist,breadth,leather,oak,linen,trim,close,seed,sim}=rig;
 const {add,mix,blend,bone,flat,quad,seam}=art;
 // A side-mounted medieval arrow case avoids the back/cape and remains
 // clear of the drawing elbow. Open mouth and separately rooted shafts.
 const side=seed%2?1:-1;
 const dragX=Math.max(-.025,Math.min(.025,(sim?.leanX||0)*-.21)),dragY=Math.max(-.02,Math.min(.02,(sim?.leanY||0)*-.21));
 const A=add(hip,-.18+dragX,side*(.285*breadth+Math.abs(dragY)),-.19),B=add(neck,-.31+dragX*.40,side*.22*breadth,.03);
 const r=.086,n=close?9:6;
 const axis=B.map((x,i)=>x-A[i]),len=Math.hypot(...axis),N=axis.map(v=>v/(len||1));
 const U=[-N[2],0,N[0]],u=Math.hypot(...U)||1;for(let i=0;i<3;i++)U[i]/=u;
 const V=[N[1]*U[2]-N[2]*U[1],N[2]*U[0]-N[0]*U[2],N[0]*U[1]-N[1]*U[0]];
 const p=(v,j,q=1)=>{const p=mix(A,B,v),a=j*Math.PI*2/n,s=r*(.8+.2*v)*q;return p.map((x,i)=>x+s*(U[i]*Math.cos(a)+V[i]*Math.sin(a)))};
 for(let i=0;i<n;i++){
  quad(p(0,i),p(0,i+1),p(1,i+1),p(1,i),leather,9);
  quad(p(1,i),p(1,i+1),p(1,i+1,.72),p(1,i,.72),blend(leather,trim,.45),9);
  quad(p(.075,i),p(.075,i+1),p(.13,i+1),p(.13,i),blend(leather,oak,.36),9);
  flat(A,p(0,i+1),p(0,i),leather,9);
  if(close)quad(p(.94,i,1.05),p(.94,i+1,1.05),p(.98,i+1,1.05),p(.98,i,1.05),trim,7)
 }
 const arrows=close?5:3;
 for(let j=0;j<arrows;j++){
  const theta=j*2.399,s=.038+((j+seed)%3)*.007;
  const P=B.map((x,i)=>x+s*(U[i]*Math.cos(theta)+V[i]*Math.sin(theta)));
  const Q=P.map((x,i)=>x+N[i]*(.19+.026*(j%3)));
  bone(add(P,0,0,-.12),Q,.009,oak,.008,3,9);
  const R=mix(P,Q,.55);
  for(let k=0;k<2;k++){
   const v=k?V:U,tip=Q.map((x,i)=>x+v[i]*.021-N[i]*.05),heel=R.map((x,i)=>x+v[i]*.025);
   flat(R,heel,tip,linen,8);flat(R,tip,Q,linen,8)
  }
 }
 const L=add(neck,.066,-side*.14*breadth,-.045),M=add(chest,.222,-side*.03,-.02),P=add(waist,.199,side*.145*breadth);
 seam(L,M,.037,leather,9);seam(M,P,.035,leather,9);
 if(close)seam(add(M,.008,0,-.024),add(M,.008,0,.024),.046,trim,7)
}

function horseRig23(rig,art){
 const {body,bay,mane,leather,linen,oak,gold,dye,t,walk,run,leap,close,near,detail,style,seed,sim}=rig;
 const {add,mix,blend,flat,quad,bone,oval,hinge,contact,wave,smooth,unit}=art;
 const n=detail>=3?14:close?10:7;
 // A connected equine barrel with changing shoulder, ribs, flank and croup,
 // joined organically by cross-sections. Coherent highlights, no stacked balls.
 function loft(rings,sides,col,mat=10){
  const pts=[],dirs=[];
  for(let j=0;j<rings.length;j++){
   const r=rings[j],A=rings[Math.max(0,j-1)],B=rings[Math.min(rings.length-1,j+1)],dx=B[0][0]-A[0][0],dz=B[0][2]-A[0][2],l=Math.hypot(dx,dz)||1;
   const u=[-dz/l,0,dx/l],p=[],ns=[];
   for(let i=0;i<sides;i++){const a=Math.PI*2*i/sides,c=Math.cos(a),s=Math.sin(a);
    p.push(add(r[0],u[0]*r[2]*c,r[1]*s,u[2]*r[2]*c));ns.push(unit([u[0]*c/r[2],s/r[1],u[2]*c/r[2]]))}
   pts.push(p);dirs.push(ns)
  }
  for(let j=0;j<pts.length-1;j++)for(let i=0;i<sides;i++){
   const k=(i+1)%sides,A=pts[j][i],B=pts[j][k],C=pts[j+1][k],D=pts[j+1][i],r=dirs[j],s=dirs[j+1];
   const c=blend(col,i>sides/4&&i<sides*3/4?mane:linen,i>sides/4&&i<sides*3/4?.06:.025);
   smooth(A,D,C,r[i],s[i],s[k],c,mat);smooth(A,C,B,r[i],s[k],r[k],c,mat)
  }
  for(const j of [0,pts.length-1])for(let i=0;i<sides;i++){const A=pts[j][i],B=pts[j][(i+1)%sides];if(j===0)flat(rings[j][0],A,B,col,mat);else flat(rings[j][0],B,A,col,mat)}
 }
 // Ribcage tapers through the tucked loin to a heavy muscular croup.
 loft([[-.86,.05,.12,-.015],[-.72,.26,.275,.032],[-.49,.345,.36,.015],[-.22,.29,.30,-.046],[.05,.34,.375,-.029],[.33,.367,.402,-.018],[.57,.30,.375,.01],[.76,.195,.259,.036],[.81,.055,.12,.055]].map(r=>[add(body,r[0],0,r[3]),r[1],r[2]]),n,bay);
 // Articulated fore- and hindlimbs. Hocks bent back; stifles point forward;
 // pasterns taper to a flat-bottomed hoof, feet still use planted gait phase.
 for(const side of [-1,1])for(const fore of [-1,1]){
  const phase=t+(run?(.15*(side+1)/2+(fore>0?.37:0)):(side*fore<0?.5:0));
  const [dx,lift]=walk?contact(phase,run?.244:.42,run?4.35:2.52,run?.4:.273):[0,0];
  const hoof=[fore*.62+dx-(fore>0?.19:.48)*leap,side*.182,.105+lift+.48*leap];
  const top=add(body,fore*.51,side*.216,fore>0?.025:.073);
  const knee=hinge(top,hoof,fore>0?.44:-1,side*.055,-.12,.64);
  if(fore<0){
   const joint=add(mix(top,knee,.43),.185,0,-.018);
   bone(top,joint,.16,bay,.12,close?7:5,10);
   bone(joint,knee,.117,bay,.064,close?7:5,10)
  }else{
   const joint=add(mix(top,knee,.54),-.064,0,.039);
   bone(top,joint,.139,bay,.100,close?7:5,10);
   bone(joint,knee,.090,bay,.064,close?7:5,10)
  }
  const fet=add(mix(knee,hoof,.82),-.032,0,.022);
  bone(knee,fet,.065,blend(mane,bay,.38),.038,close?7:5,10);
  bone(fet,hoof,.041,(seed+side+fore)%3===0?linen:mane,.057,close?6:4,10);
  const h=(x,y,z)=>add(hoof,x,y,z);
  // Four-sided hoof capsule with specific toe slope and separate heel.
  const bot=[h(-.074,-.063,-.096),h(.103,-.070,-.096),h(.103,.070,-.096),h(-.074,.063,-.096)],up=[h(-.04,-.043,.001),h(.045,-.05,.008),h(.045,.05,.008),h(-.04,.043,.001)];
  for(let j=0;j<4;j++)quad(bot[j],bot[(j+1)%4],up[(j+1)%4],up[j],0x2d2925,9);
  quad(...bot,0x25231f,9);quad(...up,0x40352c,9)
 }
 const nod=(walk?.077*wave(t*(run?1:2)-.19):.024*wave(t))+(sim?.leanX||0)*.22;
 const poll=add(body,.92+.45*nod,0,.74-nod),nose=add(poll,.28,0,-.355-.25*nod);
 // Neck follows a swept fleshy crest; extended, tapered head with cheek and
 // narrow muzzle (rather than a giant spherical nose).
 loft([[add(body,.38,0,.04),.245,.27],[add(body,.52,0,.24),.221,.285],[add(body,.69,0,.46),.172,.217],[add(poll,-.026,0,-.07),.116,.15],[poll,.107,.111]],n,bay);
 loft([[add(poll,-.143,0,-.015),.067,.088],[add(poll,-.044,0,-.045),.146,.13],[mix(poll,nose,.34),.126,.129],[mix(poll,nose,.67),.098,.116],[nose,.100,.095],[add(nose,.045,0,-.041),.073,.057]],n,bay);
 for(const side of [-1,1]){
  const ear=add(poll,-.05,side*.085,.107),tip=add(ear,-.012,side*.045+(sim?.head||0)*.02,.149),lip=add(ear,.035,side*.041,.041),back=add(ear,-.033,0,.046);
  flat(ear,lip,tip,bay,10);flat(ear,tip,back,mane,10);flat(lip,back,tip,bay,10);
  const eye=add(poll,.065,side*.126,-.012);
  oval(eye,.038,.018,.028,0x2d2922,close?5:4,10);
  if(close)oval(add(eye,.007,side*.012,.003),.008,.005,.008,0xc9bba6,4,10);
  const nostril=add(nose,.025,side*.086,-.02);
  oval(nostril,.027,.016,.020,blend(mane,0x141718,.64),4,10);
  // Cheekpiece, browband and noseband are thin, surface-conforming straps.
  const bit=add(nose,-.055,side*.105,.026),brow=add(poll,-.056,side*.139,.065),jaw=add(poll,.012,side*.131,-.09);
  bone(brow,jaw,.016,leather,.014,5,9);bone(jaw,bit,.016,leather,.014,5,9);
  if(close)oval(bit,.029,.018,.027,gold,4,7);
  // Saddle blanket with downturned, cloth-cut lower edge, conforming to ribs.
  const patch=(u,v)=>add(body,-.47+.88*u,side*(.25+.103*Math.sin(v*Math.PI*.7))+.009*side,.315-.52*v+.04*Math.sin(u*Math.PI));
  const M=near?5:3;
  for(let i=0;i<M;i++){
   const a=patch(i/M,0),b=patch((i+1)/M,0),c=patch((i+1)/M,1),d=patch(i/M,1);
   quad(a,b,c,d,dye,8);
   quad(patch(i/M,.91),patch((i+1)/M,.91),c,d,gold,8)
  }
  // Girth follows belly and saddle flap; stirrup bar and bent iron stirrup.
  const girthTop=add(body,.13,side*.275,.27),girthBottom=add(body,.11,side*.22,-.32),under=add(body,.11,0,-.385);
  bone(girthTop,girthBottom,.036,leather,.031,5,9);bone(girthBottom,under,.032,leather,.029,5,9);
  const stirrup=add(body,-.02,side*.407,-.212),top=add(body,-.06,side*.303,.25);
  bone(top,stirrup,.026,leather,.021,4,9);
  if(near){
   const a=add(stirrup,-.053,0,-.028),b=add(stirrup,.06,0,-.028),c=add(stirrup,.069,0,-.109),d=add(stirrup,-.045,0,-.109);
   for(const [A,B] of [[a,b],[b,c],[c,d],[d,a]])bone(A,B,.016,0x9ca5a4,.016,4,7);
   const bag=add(body,-.41,side*.329,.16);
   oval(bag,.15,.079,.12,leather,5,9);
   seamLite23(add(bag,.13,.055*side,.03),add(bag,-.12,.055*side,.03),.018,gold,quad)
  }
  const reins=add(body,.381,side*.132,.616);
  bone(bit,add(mix(bit,reins,.54),0,0,-.062),.012,leather,.012,4,9);
  bone(add(mix(bit,reins,.54),0,0,-.062),reins,.012,leather,.012,4,9)
 }
 // A light shaped saddle seat with a raised pommel and cantle.
 loft([[-.39,.13,.085,.38],[-.27,.235,.055,.337],[-.04,.262,.048,.327],[.17,.21,.055,.347],[.27,.114,.074,.39]].map(r=>[add(body,r[0],0,r[3]),r[1],r[2]]),close?8:6,leather,9);
 const p0=add(body,.36,0,.337),p1=add(poll,-.055,0,.10);
 // Animated mane ribbons: rooted along crest, narrow ragged tips.
 const maneN=close?11:7;
 for(let j=0;j<maneN;j++){
  const A=mix(p0,p1,j/maneN),B=mix(p0,p1,(j+1)/maneN);
  const tip=add(mix(A,B,.55),-.10,.075+.025*wave(t-j*.11),-.115-.03*Math.sin(j*2));
  const a=add(A,-.047,-.052,.03),b=add(B,-.047,-.052,.03);
  flat(a,b,tip,mane,8);flat(add(a,0,.105),add(b,0,.105),tip,blend(mane,bay,.14),8)
 }
 let tail=add(body,-.786,0,.17);
 for(let j=0;j<(close?7:4);j++){
  const k=close?1:1.5,tip=add(tail,(run?-.12:walk?-.077:-.047)*k,((.025+.011*j)*wave(t-j*.06)+(sim?.tail||0)*.12)*k,-(.072+.012*j)*k);
  bone(tail,tip,Math.max(.018,.076-.008*j),mane,Math.max(.014,.07-.009*j),close?6:4,8);tail=tip
 }
 return {reins:add(body,.381,0,.616),hip:add(body,-.086,0,.455+(walk?.042*wave(t*2-.2):0))}
}
function seamLite23(a,b,w,c,quad){quad([a[0],a[1],a[2]-w],[a[0],a[1],a[2]+w],[b[0],b[1],b[2]+w],[b[0],b[1],b[2]-w],c,9)}
if(typeof module!=='undefined')Object.assign(module.exports,{villagerKits23,villagerKit23,harnessKit23,civilianLayers23,quiverKit23,horseRig23});
