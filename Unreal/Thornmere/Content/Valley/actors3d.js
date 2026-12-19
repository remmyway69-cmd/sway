'use strict';
// Articulated characters. Local units are metres. X points down the stride,
// Y towards the sword hand, Z up. The origin sits between planted feet.
// A full cycle is driven by travelled distance, not a repeating clock. Use
// the same contact in the portrait rig and field templates: the planted
// interval has a constant backwards velocity relative to the body, and the
// recovery interval eases forward. This is a continuous stance/swing cycle,
// rather than waving the legs sinusoidally under a translating model.
function strideContact18(q,duty,metres,lift){
 q-=Math.floor(q);
 const u=Math.max(0,(q-duty)/(1-duty)),h=Math.sin(Math.PI*u);
 const ease=u*u*(3-2*u);
 return [metres*(.5*duty-q+ease),lift*h*h*(1.08-.16*u)];
}
function footPitch18(q,duty,run=false){
 q-=Math.floor(q);
 // Heel loading, flat sole, heel rise, then the forward swing.
 const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
 if(q<duty*.24)return (run?.25:.20)*(1-ease(q/(duty*.24)));
 if(q<duty*.67)return 0;
 if(q<=duty)return -(run?.46:.34)*ease((q-duty*.67)/(duty*.33));
 const v=(q-duty)/(1-duty);
 return -(run?.46:.34)*(1-ease(Math.min(1,v*2.8)))+(run?.25:.20)*ease(Math.max(0,(v-.52)/.48));
}
// Lower LOD soldiers have closed articulated geometry, body-weight transfer
// and distinct weapon/helmet silhouettes, without packing faces or fingers
// into a handful of pixels.
function fieldActor15(kind,x,y,z,angle,size,clip,t,seed){
 M.base(x,y,z,angle,size);
 const enemy=kind.startsWith('red'),bow=kind.endsWith('bows'),pike=kind.endsWith('pikes'),axeman=kind.endsWith('axes');
 const code=(Math.imul(0x9e3779b9,(seed|0)+1)^Math.imul(0x7feb352d,(seed|0)+177))>>>0;
 const v=enemy?[0x793e35,0x925c40,0x734746,0x80634c][code%4]:[0x415b6b,0x455b72,0x526875,0x3b5e5a][code%4];
 const dye=!enemy&&typeof identityColor13==='function'?identityColor13('primary',v):v,skin=[0xd7a184,0xb88661,0xc99072,0x97694e][(code>>>4)%4],metal=enemy?0x777a76:0x92999b,hide=0x594637,steel=0xc6c9c5,mail=0x5d6262;
 t=Math.max(0,Math.min(1,t||0));
 const run=clip==='run',stride=clip==='walk'||run,swing=clip==='attack'||clip.endsWith('Attack')?Math.sin(t*Math.PI):0;
 const bounce=stride?(typeof hybridGait22==='function'?hybridGait22(t,Number(run))[0]:(run?.06:.035)*Math.cos(4*Math.PI*(t-.27)))-.035:0;
 const pitch=clip==='fall'?Math.min(1,t/.85)*1.51:clip==='stun'?-.20*Math.sin(t*Math.PI):0;
 const c=Math.cos(pitch),k=Math.sin(pitch);
 const pt=(a,b,h)=>[a*c-h*k,b,Math.max(.018,a*k+h*c+.17*Math.abs(k))];
 const face=(a,b,c,col,mat=8)=>M.face(pt(...a),pt(...b),pt(...c),col,mat);
 const gem=(a,b,h,r,s,u,col,mat)=>{const P=pt(a,b,h);M.gem(...P,r,s,u,col,3,mat)};
 // Closed tapered triangular prism: eight faces, not the redundant fan
 // caps of the general-purpose rod; affordable bent knees AND elbows.
 const rod=(a,b,r,col,end=r,mat=8)=>{
  let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
  if(len<.00001)return;
  dx/=len;dy/=len;dz/=len;
  const h=Math.hypot(dx,dy),ux=h?-dy/h:1,uy=h?dx/h:0;
  const A=[],B=[];
  for(const [u,v] of [[1,0],[-.5,.866],[-.5,-.866]]){
   const x=u*ux-v*uy*dz,y=u*uy+v*ux*dz,z=v*h;
   A.push([a[0]+r*x,a[1]+r*y,a[2]+r*z]);B.push([b[0]+end*x,b[1]+end*y,b[2]+end*z]);
  }
  for(let j=0;j<3;j++){let l=(j+1)%3;face(A[j],A[l],B[l],col,mat);if(end)face(A[j],B[l],B[j],col,mat)}
  face(A[0],A[2],A[1],col,mat);if(end)face(B[0],B[1],B[2],col,mat);
 };
 const pelvisZ=.91+bounce,shoulderZ=1.48+bounce,bodyX=(run?.11:stride?.045:0)+.07*swing;
 // Tailored torso: diamond cross sections with a flared tabard, fitted
 // waist and flattened breastplate rather than square shoulder blocks.
 const torso=(h,w,d,offset)=>[[offset+d,0,h],[offset,w,h],[offset-d,0,h],[offset,-w,h]];
 const ring=[torso(pelvisZ-(pike?.29:bow?.18:.22),bow?.207:.245,.16,0),torso(pelvisZ+.09,bow?.16:.18,.144,0),torso(shoulderZ-.07,bow?.215:.254,.174,bodyX),torso(shoulderZ+.045,.135,.10,bodyX)];
 for(let row=0;row<3;row++)for(let i=0;i<4;i++){
  const j=(i+1)%4,a=ring[row][i],b=ring[row][j],d=ring[row+1][i],e=ring[row+1][j],m=(!bow&&(row===2||pike&&row===1&&(i===0||i===3)))?7:8;
  const col=m===7?metal:dye;
  face(a,b,e,col,m);face(a,e,d,col,m);
 }
 face(ring[3][0],ring[3][1],ring[3][2],mail,7);face(ring[3][0],ring[3][2],ring[3][3],mail,7);
 // Helmet and throat. Shape chosen from the color seed to preserve the
 // fixed cache cardinality. Infantry get a bascinet or kettle hat.
 const h=shoulderZ+.19;gem(bodyX,0,h,.12,.104,.135,skin,10);
 if(code%4===0||code%4===1){
  rod([bodyX-.015,0,h+.065],[bodyX-.035,0,h+.25],.153,metal,.043,7);
  face([bodyX+.135,-.095,h+.056],[bodyX+.145,.095,h+.056],[bodyX+.180,0,h+.13],metal,7);
  face([bodyX+.14,-.04,h+.01],[bodyX+.14,.04,h+.01],[bodyX+.16,0,h-.10],mail,7);
 }else{
  rod([bodyX-.03,0,h+.052],[bodyX-.03,0,h+.190],.172,metal,.105,7);
  face([bodyX+.182,-.16,h+.065],[bodyX+.182,.16,h+.065],[bodyX-.19,0,h+.085],metal,7);
 }
 const walkDuty=run?.36:.573,L=run?2.66:1.52;
 for(const side of [-1,1]){
  const q=t+(side<0?.5:0),osc=Math.cos(q*2*Math.PI),[f,lift]=stride?strideContact18(q,walkDuty,L,run?.36:.174):[.055*side,0];
  const hip=[side*(stride?.027*Math.cos(t*2*Math.PI):0),side*.115,pelvisZ],foot=[f,side*.133,.09+lift];
  const knee=[f*.47+.10,side*.137,(pelvisZ+foot[2])*.49];
  rod(hip,knee,.103,hide,.078,9);rod(knee,foot,.076,metal,.052,7);
  const toe=[f+.16,foot[1],foot[2]-.040],heel=[f-.068,foot[1],foot[2]-.07];
  // A small wedge with a defined toe and heel keeps the foot legible.
  face([heel[0],heel[1]-.056,heel[2]],[toe[0],toe[1]-.05,toe[2]],[foot[0],foot[1],foot[2]+.046],hide,9);
  face([toe[0],toe[1]+.05,toe[2]],[heel[0],heel[1]+.056,heel[2]],[foot[0],foot[1],foot[2]+.046],hide,9);
  face([toe[0],toe[1]-.05,toe[2]],[toe[0],toe[1]+.05,toe[2]],[foot[0],foot[1],foot[2]+.046],hide,9);
  const a=stride?-osc*.14:0;
  const shoulder=[bodyX+a*.34,side*.221,shoulderZ];
  const right=[bodyX+.18+(stride?-Math.cos(t*2*Math.PI)*.14:0)+swing*.47,.155,1.09+bounce+swing*.31];
  const bowHold=[bodyX+.33+.20*swing,-.19,1.25+bounce+.19*swing];
  const drawHand=[bodyX+.20-.11*swing,-.12,1.24+bounce+.16*swing];
  const hand=bow?(side<0?bowHold:drawHand):pike||axeman?(side>0?right:[right[0]+.19+swing*.10,-.12,right[2]+.14-swing*.13]):[bodyX+.18+a+swing*(side===1?.47:.19),side*.275,1.09+bounce+swing*.31];
  const elbow=[(shoulder[0]+hand[0])*.5-.087,side*.282,(shoulder[2]+hand[2])*.5-.063];
  rod(shoulder,elbow,.084,bow?dye:metal,.058,bow?8:7);rod(elbow,hand,.06,side===1?metal:dye,.043,side===1?7:8);
  if(bow){
   if(side<0){
    const lower=[hand[0]-.08,hand[1],hand[2]-.49],upper=[hand[0]-.08,hand[1],hand[2]+.49];
    rod(lower,hand,.032,hide,.027,9);rod(hand,upper,.027,hide,.020,9);
    rod(lower,drawHand,.007,steel,.007,8);rod(drawHand,upper,.007,steel,.007,8);
    rod([bodyX-.19,.148,pelvisZ-.14],[bodyX-.25,.17,shoulderZ+.09],.052,hide,.061,9);
   }
  }else if(side>0){
   if(pike)rod([hand[0]-.54,hand[1],hand[2]-.43],[hand[0]+.74+swing*.51,hand[1],hand[2]+.88-swing*.51],.031,hide,.019,9);
   else {const tip=[hand[0]+.31+swing*.43,hand[1],hand[2]+.44-swing*.34];rod(hand,tip,.029,hide,.015,9);if(axeman){const a=[tip[0]+.13,tip[1],tip[2]+.08],b=[tip[0]+.18,tip[1],tip[2]-.14],c=[tip[0]-.02,tip[1],tip[2]-.18];face(tip,a,b,metal,7);face(tip,b,c,steel,7)}else face(hand,[tip[0]-.05,tip[1],tip[2]],tip,steel,7)}
  }else if(!bow&&!pike&&!axeman){
   const a=[hand[0]-.02,hand[1]-.21,hand[2]+.25],b=[hand[0]-.02,hand[1]+.22,hand[2]+.25],tip=[hand[0]+.05,hand[1],hand[2]-.43],boss=[hand[0]+.10,hand[1],hand[2]];
   face(a,b,boss,dye);face(a,boss,tip,dye);face(b,boss,tip,metal,7);
  }
 }
}
// Bounded template cache for army-scale draw calls. Only the small far LOD
// uses quantized pose templates; near actors retain continuous full IK.
// Software lighting is camera-dependent, so it uses the ordinary geometry.
const fieldCache15=new Map();
function renderFieldActor15(kind,x,y,z,angle,size,clip,t,seed){
 if(!view3.directLighting15)return fieldActor15(kind,x,y,z,angle,size,clip,t,seed);
 const code=(Math.imul(0x9e3779b9,(seed|0)+1)^Math.imul(0x7feb352d,(seed|0)+177))>>>0;
 const tone=code%4+4*((code>>>4)%4),dye=typeof identityColor13==='function'?identityColor13('primary',0):-1;
 const steps=view3.gpuInstances17?10:16,phase=clip==='idle'?0:Math.round(Math.max(0,Math.min(1,t||0))*steps);
 const key=kind+'/'+clip+'/'+steps+'/'+phase+'/'+tone+'/'+dye;
 let mesh=fieldCache15.get(key);
 if(!mesh){
  mesh=M.template15(()=>fieldActor15(kind,0,0,0,0,1,clip,phase/steps,seed));
  if(fieldCache15.size>=1536)fieldCache15.delete(fieldCache15.keys().next().value);
  fieldCache15.set(key,mesh)
 }
 M.instance15(mesh,x,y,z,angle,size);
}
function actor3D(kind,x,y,z,angle,size,clip,t,detail,seed=0,role='',weapon='sword',customIdentity13=null,motion20=null){
 if(detail<-1&&!['charger','sovereign','wright','porter'].includes(kind))return renderFieldActor15(kind,x,y,z,angle,size,clip,t,seed);
 M.base(x,y,z,angle,size);
 const {sin,cos,PI,sqrt}=Math, tau=PI*2;
 const horse=kind==='charger',royal=horse||kind==='sovereign',
       worker=kind==='wright'||kind==='porter',bow=kind.endsWith('bows')||weapon==='bow'||worker&&clip==='bowAttack',
       pike=kind.endsWith('pikes')||royal&&weapon==='spear',heavy=(typeof harnessKit23==='function'&&kind.endsWith('axes'))||royal&&weapon==='axe',enemy=kind.startsWith('red');
 const close=detail>1,near=detail>0,tiny=detail<0&&!royal&&!worker,n=detail>=3?10:close?7:near?4:3;
 seed=Math.abs(seed|0);
 // Stable appearance. Separate rolls keep e.g. red hair independent of
 // complexion. The same resident has the same coat, face and hat on every shift.
 const code=(Math.imul(0x9e3779b9,seed+1)^Math.imul(0x7feb352d,seed+177))>>>0;
 const pick=(off,n)=>((code>>>off)^Math.imul(seed+off,227))>>>0;
 const hairStyle=pick(7)%7,faceShape=pick(3)%5,age=pick(13)%5;
 const ident=!enemy&&!worker?(customIdentity13||(typeof identityFor13==='function'?identityFor13():null)):null;
 const tint=(k,v)=>ident&&/^#[a-f\d]{6}$/i.test(ident[k])?parseInt(ident[k].slice(1),16):v;
 const style=royal&&ident?ident.outfit:seed%4,crestStyle=ident?ident.crest:style,royalDye=tint('primary',[0x285f62,0x354766,0x954537,0x596647][style]),
  royalCape=tint('primary',[0x713b42,0x41445b,0x4a382c,0x725537][style]),
  royalTrim=tint('accent',[0xd8b16b,0xd5d6cd,0xd4b977,0xc7ac82][style]),
  royalPlate=[0x929fa5,0xa6adb1,0x818b8f,0x929b92][style];
 const headgear=royal?0:(pick(11)%5),clothStyle=pick(9)%4,blazon=ident?ident.crest:pick(17)%4;
 const armor22=!worker&&near&&typeof armorProfile22==='function'?(typeof harnessKit23==='function'?harnessKit23(seed,kind,royal,bow,style):armorProfile22(seed,royal,bow,style)):null;
 const armorArt22=armor22?{add:(...a)=>add(...a),mix:(...a)=>mix(...a),blend:(...a)=>blend(...a),flat:(...a)=>flat(...a),quad:(...a)=>quad(...a),seam:(...a)=>seam(...a),bone:(...a)=>bone(...a)}:null;
 const duty=String(role).toLowerCase(),kit23=worker&&typeof villagerKit23==='function'?villagerKit23(duty):null;
 const smith=worker&&(/smith|armourer|mason/.test(duty)),
       field=worker&&(/reaper|miller|forester|baker|herbalist/.test(duty)),
       priest=worker&&(/almoner/.test(duty)),courier=worker&&(/trader|courier|keeper|lookout/.test(duty)),
       builder=worker&&(/carpenter/.test(duty));
 const breadth=royal?1.04:worker?(.88+(pick(6)%9)*.028)*(kit23?.width||1):bow?.88+(pick(6)%5)*.026:.91+(pick(6)%7)*.032,
  stature=royal?1.03:worker?.94+(pick(12)%8)*.014:.95+(pick(12)%6)*.018,
  cheek=[.136,.151,.157,.143,.161][faceShape],jaw=[.092,.111,.11,.123,.1][faceShape],
  skin=[0xd7a184,0xb88661,0xc99072,0x97694e,0xb98267,0xe2bba0,0xa2765e,0xc49a7c][royal&&ident?ident.skin:pick(4)%8],
  hair=age===4?0x8b8171:[0x3c2a20,0x73432f,0x493526,0x866343,0xb49a6c,0x332e28,0x594536][royal&&ident?ident.hair:pick(8)%7],
  civilianDye=[0x986147,0x616c46,0xb59a62,0x4d6670,0x5a5869,0x80535a,0x6b8275,0x89714f,0xa9a994,0x79596b,0x4c7661][pick(18)%11],
  dye=royal?royalDye:worker?(kit23?((civilianDye&0xfefefe)>>>1)+((kit23.color&0xfefefe)>>>1):smith?0x73726d:priest?0x6b5141:builder?0x85573e:civilianDye):
          enemy?[0x883f39,0xa2543c,0x874248,0x8c6549,0x764c40][pick(10)%5]:
          tint('primary',[0x386c82,0x3b5775,0x4b7991,0x39666c][pick(10)%4]),
  leather=[0x68472e,0x5b4331,0x74583b,0x574339][pick(21)%4],
  boot=worker?[0x4e4334,0x604c38,0x5c4a3e][pick(19)%3]:0x443b35,
  steel=royal?royalPlate:enemy?[0x858a8c,0x8e8883,0x7d888b][pick(19)%3]:0x98a0a3,mail=0x51585a,edge=0xcfd5d4,
  oak=[0x84613b,0x9b774d,0x765331][pick(15)%3],linen=0xd6cab0,gold=royal?royalTrim:tint('accent',0xc5a166),trim=royal?gold:worker?linen:enemy?0xa78c62:tint('accent',0xb9a06b);
 const darken=(c,f)=>(Math.round((c>>16)*f)<<16)|(Math.round((c>>8&255)*f)<<8)|Math.round((c&255)*f);
 const hose=worker?[0x685e4c,0x55514a,0x6e6657,0x514c44,0x706c56][pick(5)%5]:mail;

 const beard=!royal&&age!==0&&(seed%4===1||seed%6===3||age===4);
 const hat=kit23&&kit23.name!=='Tenant'?kit23.hat:priest?'hood':field&&duty!=='forester'?'straw':smith?'cap':duty==='forester'?'fur':builder?'cap':
         courier?(seed%2?'hood':'cap'):['bare','cap','straw','hood','bare'][headgear];
 const fishing=clip==='fish'||weapon==='rod',run=clip==='run',carry=clip==='carry',walk=clip==='walk'||run||carry,
       dead=clip==='fall',harvest=clip==='harvest',chop=clip==='chop',
       attack=['attack','spearAttack','bowAttack','axeAttack'].includes(clip)||chop||clip==='hammer',working=worker&&attack,
       butcher=clip==='butcher',landing=clip==='land',loot=clip==='loot'||harvest||butcher;
 t=Math.max(0,Math.min(1,t||0));
 const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
 const arc=(a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
 const wave=u=>sin(tau*u);
 const key22=typeof hybridAction22==='function'?hybridAction22(clip,t,bow,heavy,pike):null;
 const leap=(clip==='land'?0:key22?.leap)??(clip==='jump'?sin(PI*t):0),bend=key22?.bend??(butcher?ease(t/.23)*(1-ease((t-.76)/.24)):loot?arc(0,.40,.98):0),
       recovery=key22?.recovery??(butcher?arc(.69,.85,1):loot?arc(.52,.73,.99):0),wind=key22?.wind??(attack?(royal&&bow?arc(.03,.54,.65):heavy?arc(.01,.4,.59):arc(.01,.33,.55)):0),
       strike=key22?.strike??(attack?(royal&&bow?arc(.57,.65,.99):heavy?arc(.39,.58,.99):arc(.32,.55,.99)):0),focus=key22?.focus??(bow&&attack?(royal?arc(0,.48,.98):arc(0,.33,.96)):0),
       recoil=key22?.recoil??(clip==='stun'?arc(0,.23,1):dead?arc(0,.28,.78):0),
       crash=key22?.crash??(dead?ease((t-.08)/.74):0);
 const add=(p,a=0,b=0,c=0)=>[p[0]+a,p[1]+b,p[2]+c];
 const blend=(a,b,u)=>{
  const v=1-u;
  return (Math.round((a>>16)*v+(b>>16)*u)<<16)|
   (Math.round((a>>8&255)*v+(b>>8&255)*u)<<8)|Math.round((a&255)*v+(b&255)*u)
 };
 const mix=(a,b,v)=>[a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v,a[2]+(b[2]-a[2])*v];
 // Two-link inverse kinematics. Project the anatomical bend direction
 // onto the plane perpendicular to the hip-to-ankle or shoulder-to-grip axis.
 function hinge(a,b,dx,dy,dz,length){
  let u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],d=u*u+v*v+w*w;
  const dot=(dx*u+dy*v+dz*w)/(d+.000001);
  dx-=u*dot;dy-=v*dot;dz-=w*dot;
  const r=sqrt(Math.max(.0003,length*length-d*.25)/(dx*dx+dy*dy+dz*dz+.000001));
  return add(a,.5*u+dx*r,.5*v+dy*r,.5*w+dz*r)
 }
 // Cubic recovery joins the constant-speed planted interval with matched
 // velocities, so the vertical foot lift starts and ends without a jerk.
 function contact(q,duty,metres,lift){const a=strideContact18(q,duty,metres,lift);if(typeof hybridSwing22==='function')a[1]=hybridSwing22(q,duty)*lift;return a}
 const roll=crash*1.55,rc=cos(roll),rs=sin(roll);
 let headMesh15=null;
 const look21=(motion20?.sim22?.head||0)+(close&&!dead?(walk?.045:attack?.023:loot?.05:.15)*wave(t+.09*seed):0),LC=Math.cos(look21),LS=Math.sin(look21);
 function root(p){
  // Face and helmet pieces scale together so the anatomy reads as human rather than a toy.
  if(headMesh15){const h=headMesh15,X=p[0]-h[0],Y=p[1]-h[1];p=[h[0]+(X*LC-Y*LS)*.81,h[1]+(X*LS+Y*LC)*.81,h[2]+(p[2]-h[2])*.85-.021]}
  if(!dead)return p;
  return [p[0]*rc-p[2]*rs,p[1],Math.max(.073,p[0]*rs+p[2]*rc+.182*rs+.086*arc(.8,.89,1))]
 }
 // Surface identifiers use the same triangle stream as the scenery.
 // Keeping material and mesh resolution independent avoids adding polygons
 // just to represent a weave, scuffed metal, weathered hide or complexion.
 const metalTone=darken(steel,.8),hideShade=darken(leather,.86),clothShade=darken(dye,.78),
  capeColor=royal?royalCape:enemy?0x763e31:[0x344c64,0x425661,0x53625d,0x394859][blazon],
  capeShadow=darken(capeColor,.81),skinShadow=darken(skin,.76),lipColor=blend(skin,0x86544c,.4);
 function surface(color){
  if(color===steel||color===mail||color===edge||color===metalTone||(!worker&&(color===gold||color===trim)))return 7;
  if(color===hair||color===dye||color===linen||color===clothShade||color===capeColor||color===capeShadow)return 8;
  if(color===leather||color===boot||color===hideShade)return 9;
  if(color===skin||color===skinShadow||color===lipColor)return 10;
  return 0
 }
 function bone(a,b,r,color,end=r,sides=n,mat=surface(color)){
  // At strategy-map distance a 12-pixel soldier's limbs need their moving
  // silhouette, not hidden joint caps or extra radial segments. Keep their
  // real gait/attack pose, but replace the full rod with a closed prism.
  if(tiny){
   let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
   if(len<.00001)return;
   dx/=len;dy/=len;dz/=len;
   const h=Math.hypot(dx,dy),ux=h?-dy/h:1,uy=h?dx/h:0;
   let A=[],B=[];
   for(const [u,v] of [[1,0],[-.5,.866],[-.5,-.866]]){
    const x=u*ux-v*uy*dz,y=u*uy+v*ux*dz,z=v*h;
    A.push(add(a,r*x,r*y,r*z));B.push(add(b,end*x,end*y,end*z))
   }
   for(let i=0;i<3;i++){
    const j=(i+1)%3;flat(A[i],A[j],B[j],color,mat);
    if(end)flat(B[j],B[i],A[i],color,mat)
   }
   if(end)flat(B[0],B[1],B[2],color,mat);
   flat(A[0],A[2],A[1],color,mat);return
  }
  M.rod(root(a),root(b),r*(headMesh15?.81:1),color,end*(headMesh15?.81:1),close&&sides===n?9:sides,mat)
 }
 function oval(p,a,b,c,color,sides=n,mat=surface(color)){
  if(tiny){
   const top=add(p,0,0,c),bottom=add(p,0,0,-c),ring=[add(p,a),add(p,0,b),add(p,-a),add(p,0,-b)];
   for(let j=0;j<4;j++){const k=(j+1)%4;flat(top,ring[j],ring[k],color,mat);flat(bottom,ring[k],ring[j],color,mat)}
   return
  }
  // A ring surface gives large close-up forms rounded shoulders, helmets
  // and cloth volumes. Small buttons/fasteners keep the cheaper original gem.
  if(close&&Math.max(a,b,c)>(detail>=3?.052:.112)&&sides>=5){
   const segments=detail>=3?20:royal?16:14,bands=detail>=3?9:7;
   const pt=(i,j)=>{const ph=PI*i/bands,th=tau*j/segments;return add(p,a*sin(ph)*cos(th),b*sin(ph)*sin(th),c*cos(ph))};
   for(let i=0;i<bands;i++)for(let j=0;j<segments;j++){
    const A=pt(i,j),B=pt(i+1,j),C=pt(i+1,j+1),D=pt(i,j+1);
    const normal=v=>unit([(v[0]-p[0])/(a*a),(v[1]-p[1])/(b*b),(v[2]-p[2])/(c*c)]);
    const na=normal(A),nb=normal(B),nc=normal(C),nd=normal(D);
    if(i===0)smooth(A,B,C,na,nb,nc,color,mat);else if(i===bands-1)smooth(A,B,D,na,nb,nd,color,mat);else smoothQuad(A,B,C,D,na,nb,nc,nd,color,mat)
   }
   return
  }
  const v=root(p),q=headMesh15?.81:1;M.gem(v[0],v[1],v[2],a*q,b*q,c*(headMesh15?.85:1),color,sides,mat)
 }
 function flat(p,q,r,col,mat=surface(col)){M.face(root(p),root(q),root(r),col,mat)}
 function quad(p,q,r,s,col,mat=surface(col)){flat(p,q,r,col,mat);flat(r,s,p,col,mat)}
 function unit(v){const q=Math.hypot(...v)||1;return v.map(x=>x/q)}
 function smooth(p,q,r,np,nq,nr,col,mat=surface(col)){
  if(typeof M.smoothFace==='function'&&view3.directLighting15&&near){
   const N=v=>{if(headMesh15)v=[v[0]*LC-v[1]*LS,v[0]*LS+v[1]*LC,v[2]];return dead?[v[0]*rc-v[2]*rs,v[1],v[0]*rs+v[2]*rc]:v};
   M.smoothFace(root(p),root(q),root(r),N(np),N(nq),N(nr),col,mat)
  }else flat(p,q,r,col,mat)
 }
 function smoothQuad(p,q,r,s,np,nq,nr,ns,col,mat=surface(col)){
  smooth(p,q,r,np,nq,nr,col,mat);smooth(r,s,p,nr,ns,np,col,mat)
 }
 // Continuous fitted sleeves/hose with a ring tangent at each articulation.
 // The elbow and knee deform the cloth shape rather than attaching shiny
 // balls to separate cylinders. Cross sections stay elliptical and tapered.
 function cladLimb(points,radii,cols,mats,count=detail>=3?14:close?10:5){
  let rings=[],normals=[];
  for(let i=0;i<points.length;i++){
   const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
   const direction=unit(b.map((x,k)=>x-a[k])),u=unit([0-direction[0]*direction[1],1-direction[1]**2,0-direction[2]*direction[1]]);
   const v=[direction[1]*u[2]-direction[2]*u[1],direction[2]*u[0]-direction[0]*u[2],direction[0]*u[1]-direction[1]*u[0]];
   const ring=[],normal=[];
   const r=radii[i],depth=r*.83;
   for(let j=0;j<count;j++){
    const q=tau*j/count,x=cos(q),y=sin(q),fold=1+(close?.055:.022)*cos(j*2.6+seed*.7+i*.7);
    ring.push(p.map((h,k)=>h+fold*(r*x*u[k]+depth*y*v[k])));
    normal.push(unit(u.map((h,k)=>h*x/r+v[k]*y/depth)))
   }
   rings.push(ring);normals.push(normal);
  }
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<count;j++){
   let k=(j+1)%count,A=rings[i][j],B=rings[i][k],C=rings[i+1][k],D=rings[i+1][j];
   smoothQuad(A,B,C,D,normals[i][j],normals[i][k],normals[i+1][k],normals[i+1][j],cols[Math.min(i,cols.length-1)],mats[Math.min(i,mats.length-1)]);
  }
  for(let j=0;j<count;j++){
   const k=(j+1)%count,last=rings.length-1;
   flat(points[0],rings[0][k],rings[0][j],cols[0],mats[0]);
   flat(points[last],rings[last][j],rings[last][k],cols.at(-1),mats.at(-1))
  }
 }

 // Narrow bands with a raised fold or seam, two triangles rather than
 // cylindrical hardware. Stable local geometry follows the existing rig.
 function seam(a,b,width,color,mat=surface(color)){
  let dy=b[1]-a[1],dz=b[2]-a[2],scale=width*.5/Math.max(.0001,Math.hypot(dy,dz));
  quad(add(a,0,-dz*scale,dy*scale),add(a,0,dz*scale,-dy*scale),add(b,0,dz*scale,-dy*scale),add(b,0,-dz*scale,dy*scale),color,mat)
 }
 // Rounder anatomy only at portrait distance. The normal LOD still uses
 // the original gems; nearby eyes, cheeks and noses are individually posed.
 function roundHead(){
  const sides=18;
  // Cranial vault, brow ridge, orbital sockets, cheekbones, jaw and chin
  // are different cross sections, not an elongated ball. Frontal profile
  // offsets establish a human face from the side as well as the front.
  const rings=[
   [-.177,.055,.052,-.032],[-.132,.121,jaw*.80,-.011],
   [-.092,.139,jaw,.005],[-.051,.147,cheek*.93,.014],
   [-.012,.152,cheek,.006],[.035,.144,cheek*.96,-.004],
   [.076,.164,cheek*.95,-.006],[.115,.153,cheek*.87,-.014],
   [.151,.118,cheek*.70,-.022],[.179,.041,cheek*.28,-.035]
  ];
  const point=(i,j)=>{
   const [z,front,r,shift]=rings[i],theta=tau*(j/sides),c=cos(theta),v=sin(theta);
   const cheekLift=i===3||i===4?.012*Math.pow(Math.max(0,c),.6)*Math.abs(v):0;
   const brow=i===5?-.014*Math.max(0,c)*Math.sqrt(Math.abs(v)):i===6?.009*Math.max(0,c):0;
   return add(crown,shift+(c>0?front:.167*(.5+.5*r/cheek))*c+cheekLift+brow,r*v,z*stature)
  };
  const grid=rings.map((_,i)=>Array.from({length:sides},(_,j)=>point(i,j)));
  const normals=grid.map((ring,i)=>ring.map((_,j)=>{
   const q=ring[(j+1)%sides],r=ring[(j+sides-1)%sides],u=grid[Math.min(i+1,rings.length-1)][j],v=grid[Math.max(i-1,0)][j];
   const A=q.map((n,k)=>n-r[k]),B=u.map((n,k)=>n-v[k]);
   return unit([A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]])
  }));
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
   const k=(j+1)%sides,a=grid[i][j],b=grid[i+1][j],c=grid[i+1][k],d=grid[i][k];
   const th=tau*(j+.5)/sides,blush=(i===3||i===4)?.07*Math.max(0,cos(th)):.018;
   let tint=blend(skin,0x995e50,.05*Math.max(0,-cos(th))+blush);
   smoothQuad(a,b,c,d,normals[i][j],normals[i+1][j],normals[i+1][k],normals[i][k],tint,10)
  }
  for(let j=0;j<sides;j++){
   flat(add(crown,-.02,0,-.18*stature),point(0,j+1),point(0,j),skin,10);
   flat(add(crown,-.035,0,.184*stature),point(rings.length-1,j),point(rings.length-1,j+1),skin,10);
  }
 }
 const fitted21=close&&typeof assetLocal21==='function'&&(detail>=3||typeof view3==='undefined'||(view3.loadBudget22??1)>.82);
 const attachment21=(asset,fn,tintFn)=>fitted21&&assetLocal21(asset,fn,flat,smooth,tintFn);
 const gait=walk?Math.max(0,Math.min(1,motion20?.blend??1)):0,runWeight=walk?(motion20?.run??Number(run)):0;
 const gait22=walk&&typeof hybridGait22==='function'?hybridGait22(t,runWeight):null,sim22=motion20?.sim22;
 const breath=walk?.004*wave(t*2):.011*wave(t+.17*seed),sway=walk?(gait22?.[1]??(.038*wave(t)))*gait:.009*wave(t+.31*seed);
 const twist=walk?(gait22?.[2]??((.062+.021*runWeight)*cos(tau*t)))*gait:.009*wave(t),pelvisTwist=-twist;
 const bounce=walk?(gait22?.[0]??((run?.088:.051)*cos(tau*2*(t-(run?.405:.27))))):0;
 let hip=[.135*strike-.073*wind-.125*recoil,sway,.935+.21*(stature-1)+(walk?(bounce-.071)*gait:0)-(butcher?.52:.424)*bend-.073*strike-.088*recoil-(landing?.16*(key22?.leap??sin(PI*t)):0)];
 let reins;
 if(horse){
  const rise=walk?.064*wave(t*(run?1:2)):breath;
  const body=[0,0,1.235+rise],bay=[0x934425,0x575655,0x684237,0x865a37][style],mane=[0x321e1b,0x2d2f36,0x241a1b,0x463021][style];
  if(typeof horseRig23==='function'){const h23=horseRig23({body,bay,mane,leather,linen,oak,gold,dye,t,walk,run,leap,close,near,detail,style,seed,sim:sim22},{add,mix,blend,flat,quad,bone,oval,hinge,contact,wave,smooth,unit});hip=h23.hip;reins=h23.reins}
  else {
  // Diagonal pairs in trot, then a four-beat gallop with suspension.
  for(let side=-1;side<=1;side+=2)for(let end=-1;end<=1;end+=2){
   const phase=t+(run?(.15*(side+1)/2+(end>0?.37:0)):(side*end<0?.5:0));
   const [a,b]=walk?contact(phase,run?.244:.42,run?4.35:2.52,run?.4:.273):[0,0];
   const hoof=[end*.62+a-(end>0?.19:.48)*leap,side*.165,.097+b+.48*leap];
   const joint=add(body,end*.516,side*.154,.02);
   const knee=hinge(joint,hoof,end,0,0,.653);
   const fetlock=add(mix(knee,hoof,.81),-.045);
   if(end<0&&near){
    let stifle=add(mix(joint,knee,.55),.195);
    bone(joint,stifle,.179,bay,.128);bone(stifle,knee,.127,bay,.065);
   }else bone(joint,knee,.162,bay,.071);
   bone(knee,close?fetlock:hoof,.078,mane,.047);
   if(close){
    oval(knee,.083,.075,.084,bay);
    bone(fetlock,hoof,.052,side===end?linen:mane,.058);
   }
   bone(hoof,add(hoof,.033,0,-.095),.067,0x20191b,.087);
  }
  oval(body,.854,.343,.383,bay,9);
  if(near)for(let side of [-1,1]){
   oval(add(body,-.535,.125*side,.01),.336,.21,.367,bay);
   oval(add(body,.502,.103*side,.018),.267,.231,.363,bay);
   oval(add(body,-.076,.306*side,.082),.416,.067,.271,gold);
   oval(add(body,-.076,.319*side,.092),.398,.068,.252,dye);
   if(close){
    bone(add(body,.155,.317*side,.15),add(body,.14,.238*side,-.28),.046,leather);
    oval(add(body,-.396,.30*side,.18),.187,.107,.146,leather);
    bone(add(body,-.397,.39*side,.225),add(body,-.397,.407*side,.15),.029,gold)
   }
  }
  oval(add(body,-.065,0,.321),.346,.289,.11,leather);
  const nod=walk?.079*wave(t*(run?1:2)-.19):.027*wave(t);
  const poll=add(body,.916+.53*nod,0,.737-nod),nose=add(poll,.286,0,-.37-.33*nod);
  bone(add(body,.46,0,.074),poll,.297,bay,.14);bone(poll,nose,.166,bay,.118);
  oval(nose,.136,.128,.111,leather);oval(poll,.163,.155,.162,bay);
  bone(add(body,.342,0,.32),add(poll,-.08,0,.073),.092,mane,.076);
  bone(mix(poll,nose,.69),mix(poll,nose,.812),.14,leather,.138);
  reins=add(body,.381,0,.616);
  for(let s of [-1,1]){
   bone(add(poll,-.046,s*.077,.092),add(poll,-.05,s*.13,.269),.053,mane,.005);
   oval(add(poll,.076,.143*s,-.024),.044,.027,.04,0x17151a);
   let bit=add(nose,-.052,.126*s,.076);
   bone(bit,add(reins,0,.133*s),.015,leather);
   if(close){
    oval(bit,.038,.024,.042,gold);
    bone(bit,add(poll,-.067,s*.153,.095),.019,leather);
    oval(add(poll,.087,.162*s,-.013),.011,.009,.012,linen)
   }
  }
  if(close)for(let j=0;j<9;j++){
   let p=mix(poll,add(body,.373,0,.425),j/9);
   bone(add(p,-.052,0,.053),add(p,-.223,.073,.024*wave(t-j*.045)-.048),.067,mane,.017)
  }
  let tail=add(body,-.73,0,.17);
  for(let j=0;j<6;j++){
   let tip=add(tail,run?-.125:walk?-.089:-.046,.039*wave(t-j*.05),-.071-.016*j+.029*wave(t-.079*j));
   bone(tail,tip,.107-.012*j,mane,.103-.012*j);tail=tip
  }
  hip=add(body,-.086,0,.455+(walk?.042*wave(t*2-.2):0))
  }
 }
 const neck=add(hip,(walk?(.067+.112*runWeight)*gait:0)+.154*strike-.091*wind+.32*bend-.176*recoil+.153*leap+(sim22?.leanX||0),-.45*sway+(sim22?.leanY||0),.57*stature+breath+(sim22?.body||0)-.216*bend-.062*strike-.063*leap);
 const crown=add(neck,.033+.049*bend+(walk?.009*wave(t*2):0),-.3*sway,.199-.035*bend+(walk?.008*wave(t*2-.11):0));
 // Foot placement is evaluated before solving the knee, never by bobbing
 // a standing model. Plant the trailing knee for a search or harvest.
 const legs21=[];
 for(let side=-1;side<=1;side+=2){
  const thigh=add(hip,pelvisTwist*side,.118*side*breadth,0);
  const [rawA,rawB]=walk?contact(t+(side<0?.5:0),.573-.213*runWeight,1.52+1.14*runWeight,.174+.186*runWeight):[.079*side,0];
  const a=.079*side+(rawA-.079*side)*gait,b=rawB*gait;
  let ankle=horse?add(hip,-.026,.409*side,-.67):
   [a+side*(.123*bend+.201*strike+.061*wind)+(side*.29-.118)*leap-(side<0?.146*bend:0),
    side*(.12+.13*crash),.092+b+(.33+.063*side)*leap+crash*.139];
  if(walk&&!horse&&motion20?.feet21?.[side])ankle=motion20.feet21[side].slice();
  const knee=hinge(thigh,ankle,1,side*(horse?.69:.49*bend),0,.465);
  legs21.push([thigh,knee,ankle]);
  if((worker||fitted21&&detail>=3)&&near&&!horse){
   const mid=mix(thigh,knee,.44),calf=mix(knee,ankle,.28),shaft=mix(knee,ankle,.72);
   cladLimb([thigh,mid,knee,calf,shaft,ankle],[.106*breadth,.102*breadth,.075,.088,.061,.051],[worker?hose:mail,worker?hose:mail,worker?hose:mail,worker?hose:mail,boot],[8,8,8,8,9]);
  }else{
   bone(thigh,knee,.107*breadth,worker?hose:mail,.083*breadth);
   bone(knee,ankle,.098*breadth,boot,.067);
  }
  if(near){
   const q=t+(side<0?.5:0),tilt=walk&&!horse?footPitch18(q,.573-.213*runWeight,run)*gait:0;
   const pivot=tilt>0?-.074:.183;
   const bootPoint=(x,y,h)=>{const v=x-pivot;return add(ankle,pivot+v*cos(tilt)-h*sin(tilt),y-.007*side,-.078+v*sin(tilt)+h*cos(tilt))};
   // Last/sole profile: heel, curved arch, rounded toe box and sloping instep.
   const plan=[[-.079,-.056],[-.063,-.071],[.073,-.067],[.179,-.056],[.198,-.012],[.164,.059],[.041,.071],[-.079,.061]];
   const top=[[-.060,-.045,.14],[-.042,-.060,.142],[.068,-.055,.108],[.159,-.046,.067],[.178,-.009,.052],[.151,.047,.066],[.050,.056,.11],[-.054,.051,.13]];
   if(!attachment21('boot',p=>bootPoint(...p),(ink,mat)=>mat===9&&ink!==0x352c26?boot:ink))for(let j=0;j<plan.length;j++){
    const k=(j+1)%plan.length,a=bootPoint(...plan[j],0),b=bootPoint(...plan[k],0),A=bootPoint(...top[j]),B=bootPoint(...top[k]);
    quad(a,b,B,A,boot,9);
    if(close)quad(a,b,bootPoint(...plan[k],.016),bootPoint(...plan[j],.016),0x3a3027,9);
    // Top fan connects the shoe to the ankle; no hollow opening.
    flat(A,B,bootPoint(.008,0,.145),leather,9);
   }
  }
  if(close){
   if(worker||bow){
    if(!horse){const shaft=mix(knee,ankle,.72);bone(add(shaft,0,0,-.018),add(shaft,0,0,.018),.068,leather,.066,7,9)}
   }else{
    const shin=mix(knee,ankle,.65);
    // Greave shaped as a separate metal plate on the anterior shin; satin
    // steel only on this part, with a soft dark knee behind.
    oval(add(knee,.047,0,.003),.066,.080,.091,steel,6,7);
    const A=add(knee,.083,-.065,-.052),B=add(knee,.096,.063,-.044),
      C=add(shin,.085,.052,.011),D=add(shin,.079,-.056,.007),ridge=add(mix(knee,shin,.53),.118,0,.005);
    flat(A,B,ridge,steel,7);flat(B,C,ridge,steel,7);
    flat(C,D,ridge,metalTone,7);flat(D,A,ridge,metalTone,7);
   }
   if(worker&&!fitted21){
    // Subtle diagonal lacing on the leather vamp, following the instep.
    for(let j=0;j<2;j++){
     let p=add(ankle,.06+j*.026,-.040,.026-j*.009),q=add(p,.014,.081,-.012);
     seam(p,q,.008,blend(boot,linen,.39),9)
    }
   }else if(!worker&&!bow){
    seam(add(knee,.101,-side*.028,-.009),add(ankle,.078,-side*.029,.08),.015,blend(steel,edge,.49),7)
   }
   if(horse)bone(add(ankle,0,0,-.064),add(hip,0,.3*side,0),.018,trim)
  }
 }
 const waist=mix(hip,neck,.261),chest=mix(hip,neck,.69);
 if(near||worker){
  // Ring-built fitted gambeson, flared wool coat or fitted cuirass.
  // Changes in cross-section follow actual pelvis, waist and shoulder positions.
  const rings=[
   [add(hip,0,0,-.185),.182,.233],[hip,.164,.205],[waist,.137,.181],
   [mix(hip,neck,.53),.174,.215],[chest,.182,.239],
   [add(neck,0,0,-.11),.143,.232],[neck,.092,.118]
  ],count=close?12:near?6:4;
  if(!close)rings.splice(3,1);
  if(!near)rings.splice(4,1);
  const point=(i,j)=>{const [p,a,b]=rings[i],q=tau*j/count,fold=worker?.012*sin(3*q+seed+i*.66):.007*cos(4*q);
   const twist18=pelvisTwist+(twist-pelvisTwist)*i/(rings.length-1);
   return add(p,(a+fold)*cos(q)+twist18*sin(q), (b+fold)*breadth*sin(q),.012*sin(q)*twist/.083)
  };
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<count;j++){
   const A=point(i,j),B=point(i,j+1),C=point(i+1,j+1),D=point(i+1,j);
   const normal=(i,j)=>{let q=tau*j/count;const [p,a,b]=rings[i];return unit([cos(q)/a,sin(q)/(b*breadth),i===5?.18:i===0?-.12:0])};
   smoothQuad(A,B,C,D,normal(i,j),normal(i,j+1),normal(i+1,j+1),normal(i+1,j),blend(dye,clothShade,(worker?.09:.05)*Math.max(0,cos(j*2.7))),8)
  }
 }else bone(add(hip,0,0,-.136),neck,.232*breadth,dye,.216*breadth,near?5:4);
 if(near){
  // Broad shoulders flow into a defined waist with an articulated belt.
  if(!worker&&close&&!armor22)oval(add(chest,-.012),.154,.220*breadth,.204,darken(steel,.85),8);
  if(!worker)bone(add(hip,.012,0,-.129),add(waist,0,0,-.03),.248*breadth,dye,.193*breadth,6);
  if(worker&&!close&&(smith||builder))bone(add(waist,-.025,0,-.025),add(hip,.035,0,-.16),.21*breadth,leather,.231*breadth,5)
 }
 if(near){
  if(!attachment21('belt',p=>add(waist,p[0]+pelvisTwist*p[1]/.233,p[1]*breadth,p[2]),(ink,mat)=>mat===9?leather:ink===0xd9b358?trim:ink))
   bone(add(waist,0,0,-.036),add(waist,0,0,.028),.194*breadth,leather,.185*breadth);
  if(!worker&&!fitted21)bone(add(hip,0,0,-.138),add(hip,0,0,-.096),.235*breadth,trim);
 }
 if(near&&worker&&!close){
  // A tailored garment, belt pouch and contrasting shoulder seams remain
  // legible when the camera pulls back from the full portrait model.
  bone(add(waist,-.06,.21*breadth,-.07),add(waist,-.06,.24*breadth,-.17),.071,leather,.061,4);
  for(const side of [-1,1]){
   seam(add(neck,.09,side*.17*breadth,-.07),add(chest,.169,side*.18*breadth,.025),.018,clothShade,8);
   seam(add(hip,.175,side*.12*breadth,-.135),add(waist,.17,side*.09*breadth,-.055),.015,clothShade,8)
  }
 }
 if(near&&!worker&&!armor22){
  // The chest rim is readable even below portrait LOD because it occupies
  // the silhouette, while small rivets and buckles remain close only.
  const a=add(chest,.165,-.211*breadth,.07),b=add(chest,.222,0,-.147),c=add(chest,.165,.211*breadth,.07);
  seam(a,b,.014,blend(steel,mail,.37),7);seam(b,c,.014,blend(steel,edge,.27),7)
 }
 if(armor22)armorBody22(armor22,{hip,neck,chest,waist,breadth,dye,steel,mail,edge,trim,leather,close,detail,royal,crest:blazon},armorArt22);
 if((worker||close||armor22&&near)){
  // Gravity-shaped wool tunic / layered military skirt. Each longitudinal
  // fabric panel responds to the corresponding thigh and winds down with a
  // slight delay. Field labourers have short practical hems, clergy and
  // traders longer garments. The hem stays separate from the moving legs.
  const panels=close?12:near?8:4,length=worker?(kit23?.length??(priest?.49:courier?.38:field?.28:.30)):armor22?.skirt==='mail'?.34:bow?.23:armor22?.skirt==='tabard'?.30:.24;
  const clothPoint=(j,v)=>{
   const a=tau*j/panels,side=sin(a)>0?1:-1,q=t+(side<0?.5:0);
   const [foot,lift]=walk?strideContact18(q,run?.36:.573,run?2.66:1.52,run?.36:.174):[0,0];
   const pleat=(close?.016:.01)*cos(j*2.2+seed*.59+v*.6),lag=(sim22?.capeX?.[2]||0)*.20+(strike-wind)*.030*sin(a+1.2),away=(walk?.048*wave(t-.17+a*.19):0)+Math.max(-.042,Math.min(.042,lag))*v;
   const P=add(hip,cos(a)*(.172+.055*v+pleat)+.10*foot*v+away*v,
    sin(a)*(.204+.071*v+pleat)*breadth+(sim22?.leanY||0)*.16*v,-.057-length*v+.075*lift*v+.016*cos(a*2)*v);
   // Keep cloth outside the animated thigh volume, including crouches.
   if(v>0&&!horse)for(const chain of legs21){
    for(let k=0;k<2;k++){
     const A=chain[k],B=chain[k+1],u=(P[2]-A[2])/(B[2]-A[2]||.0001);
     if(u<0||u>1)continue;
     const Q=mix(A,B,u),dx=P[0]-Q[0],dy=P[1]-Q[1],d=Math.hypot(dx,dy),margin=(k?.075:.107)*breadth+.023;
     if(d<margin){const vx=cos(a),vy=sin(a),root=Math.max(0,-(dx*vx+dy*vy)+Math.sqrt(Math.max(0,margin*margin-d*d+(dx*vx+dy*vy)**2)));P[0]+=vx*root;P[1]+=vy*root}
    }
   }
   return P;
  };
  for(let j=0;j<panels;j++){
   const a=clothPoint(j,0),b=clothPoint(j+1,0),C=clothPoint(j+1,1),D=clothPoint(j,1);
   const col=blend(!worker&&armor22?.skirt==='mail'?mail:dye,clothShade,.11*Math.max(0,cos(j*2.2+seed)));
   if(close){
    const c=clothPoint(j+1,.50),d=clothPoint(j,.50),trimA=clothPoint(j+1,.93),trimB=clothPoint(j,.93);
    quad(a,b,c,d,col,8);quad(d,c,trimA,trimB,col,8);quad(trimB,trimA,C,D,worker?darken(dye,.81):trim,8)
   }else quad(a,b,C,D,col,8);
  }
 }
 if(close){
  if(!fitted21)oval(add(waist,.235*breadth),.017,.038,.029,worker?0xa08b6d:trim,5,7);
  if(fitted21)attachment21('pouch',p=>add(waist,p[0]-.085,p[1]+.268*breadth,p[2]-.028),(ink,mat)=>mat===9&&ink!==0x352c26?leather:ink);
  else if(worker)oval(add(waist,-.067,.213*breadth,-.073),.088,.063,.115,oak,5);
  if(worker&&!fitted21){
   // Small leather purse flap, tie cord and stitched hem.
   const q=add(waist,-.07,.277*breadth,-.067);
   quad(add(q,-.064,0,.035),add(q,.065,0,.035),add(q,.044,.016,-.025),add(q,-.045,.016,-.025),hideShade,9);
   oval(add(q,0,.023,-.018),.012,.008,.014,trim,3,7)
  }
  else if(!worker&&!fitted21)oval(add(waist,-.067,.235*breadth,-.073),.112,.061,.113,steel,5);
  if(!worker&&!armor22){
   bone(add(neck,-.004,0,-.046),add(neck,0,0,.048),.143*breadth,royal?royalCape:mail,.112*breadth,12,8);
   if(royal){
    for(const side of [-1,1])quad(add(neck,-.115,side*.105,-.005),add(neck,-.13,side*.18,-.085),add(chest,-.112,side*.185,.045),add(chest,-.08,side*.09,.075),royalCape,8)
   }
   let emblem=add(chest,.219);
   // Breastplate with shoulder seams and raised edging. The lord carries
   // a sun over a river, echoed by the gold and cream on his shield.
   const cowl=add(neck,.16,0,-.15);
   const left=add(cowl,-.01,-.17*breadth),right=add(cowl,-.01,.17*breadth);
   flat(add(emblem,.035,0,.14),left,add(emblem,.037,0,-.14),dye);
   flat(add(emblem,.037,0,-.14),right,add(emblem,.035,0,.14),darken(dye,.82));
   // A rolled steel border, rising lamellar joins, and worn bright rivets.
   for(let ss of [-1,1]){
    let a=add(emblem,.012,.101*ss,.145),b=add(emblem,.022,.149*ss,-.075);
    seam(a,b,.018,blend(steel,edge,.3),7);
    if(royal||style===0){
     for(let j=0;j<2;j++){
      const p=mix(a,b,.3+j*.44);
      oval(add(p,.011),.016,.018,.018,trim,3,7)
     }
    }
   }
   if(royal||ident){
    if(crestStyle===0){
     for(let j=0;j<8;j++){
      let a=j*tau/8;flat(add(emblem,.043,0,.04),add(emblem,.043,.073*sin(a),.04+.073*cos(a)),add(emblem,.044,.036*sin(a+.34),.04+.036*cos(a+.34)),gold)
     }
     for(let k of [-1,1])bone(add(emblem,.047,-.111,-.08+k*.022),add(emblem,.047,.111,-.08+k*.022),.012,linen,.011,3)
    }else if(style===1){
     for(let sign of [-1,1]){
      let q=add(emblem,.049,.082*sign,.113),p=add(emblem,.042,.03*sign,-.071);
      bone(q,p,.022,gold,.017,4);
      bone(add(q,0,-.04*sign,.037),add(q,0,.02*sign,-.031),.014,gold,.012,4)
     }
    }else if(style===2){
     for(let j=-1;j<=1;j++)flat(add(emblem,.046,j*.06,-.094),add(emblem,.048,j*.06+.034,-.011),add(emblem,.046,j*.057-.019,.126- Math.abs(j)*.028),gold);
    }else{
     bone(add(emblem,.045,0,-.118),add(emblem,.045,0,.142),.018,gold,.012,4);
     for(let side of [-1,1])for(let p of [-.073,.03])flat(add(emblem,.046,0,p),add(emblem,.046,.10*side,p+.065),add(emblem,.046,.04*side,p+.08),gold)
    }
   }else{
    if(blazon%2===0){
     bone(add(emblem,.033,0,-.124),add(emblem,.033,0,.115),.022,trim,.02,4);
     bone(add(emblem,.033,-.077),add(emblem,.033,.077),.017,trim,.017,4)
    }else{
     bone(add(emblem,.033,-.1,-.09),add(emblem,.035,0,.09),.018,trim);
     bone(add(emblem,.035,0,.09),add(emblem,.033,.1,-.09),.018,trim)
    }
   }
   for(let j of [-1,0,1])if(royal||blazon===2){
    let a=add(hip,.184,j*.115,-.07),b=add(a,.045,0,-.15);
    bone(a,b,.048,steel,.054,4)
   }
  }else if(worker&&!kit23){
   const apron=smith||builder?leather:field||clothStyle===0?linen:darken(dye,.66);
   let l=add(waist,.218,-.154*breadth),r=add(waist,.218,.154*breadth),
    b=add(hip,.247,.172*breadth,-.193),a=add(hip,.247,-.172*breadth,-.193);
   if(smith||builder||field&&duty!=='forester'||duty==='fisher'){
    quad(l,r,b,a,apron,smith||builder?9:8);
    // Apron with a softened rolled edge and low contrast vertical folds.
    const worn=blend(apron,linen,.08),shadow=blend(apron,leather,.14);
    for(let side of [-1,1]){
     const p=mix(l,r,.5+side*.23),q=mix(a,b,.5+side*.32),mid=add(mix(p,q,.54),.010,0,0);
     flat(add(p,.003),add(mid,.009),add(q,.006,.012*side),worn,8);
     flat(add(p,.005),add(q,.006,-.023*side),add(mid,.008),shadow,8)
    }
    seam(add(a,.006,0,.018),add(b,.006,0,.018),.012,blend(apron,linen,.16),8);
   }
   if(smith||builder||courier){
    // Shoulder strap across the chest and a buckled tool pouch.
    bone(add(neck,.182,.17*breadth,-.075),add(waist,.229,-.182*breadth),.026,leather,.023,4);
    if(smith||builder){
     quad(add(chest,.204,-.135,.102),add(chest,.215,.135,.102),r,l,apron);
     bone(add(waist,.236,-.06,-.049),add(waist,.24,.095,-.049),.026,oak,.018,4)
    }
   }else if(hat==='hood'||priest){
    const cowl=(j,v)=>{const a=tau*j/10;return add(neck,cos(a)*(.105+.105*v)-.018,sin(a)*(.123+.16*v),.065-.184*v)};
    for(let j=0;j<10;j++)quad(cowl(j,0),cowl(j+1,0),cowl(j+1,1),cowl(j,1),darken(dye,.76),8);
    bone(add(chest,.192,.085,.13),add(chest,.215,-.067,-.03),.017,trim,.013,4)
   }
   if(courier||duty==='herbalist'){
    oval(add(waist,-.05,-.255,-.04),.151,.105,.162,leather,5);
    bone(add(waist,-.043,-.344,.012),add(waist,-.043,-.345,-.033),.027,trim,.022,4)
   }
  }
 }
 if(near&&kit23)civilianLayers23(kit23,{hip,waist,chest,neck,breadth,dye,linen,leather,trim,close,seed,clip},{add,mix,blend,flat,quad,seam,bone});
 if(near&&!horse&&(bow||kit23?.name==='Hunter')&&typeof quiverKit23==='function')quiverKit23({hip,neck,chest,waist,breadth,leather,oak,linen,trim,close,seed,sim:sim22},{add,mix,blend,bone,flat,quad,seam});
 if((royal&&near||close&&!bow&&!worker&&(!armor22||armor22.body==='mail'||armor22.body==='plate'&&seed%3===0))&&!dead){
  const cape=capeColor,back=add(neck,-.173),count=close?7:3,rows=close?4:2;
  const cloth=(i,v)=>{
   const q=i/count-.5,lag=walk?wave(t-.23-v*.24+q*.14):wave(t*.7+q*.24);
   const fold=.045*cos(q*7*PI+seed*.4)*(.35+.65*v);
   const draft=(run?.54:walk?.27:.04)+.28*leap;
   const n=Math.min(2,Math.floor(v*3)),u=v*3-n,px=sim22?sim22.capeX[n]*(1-u)+sim22.capeX[n+1]*u:0,py=sim22?sim22.capeY[n]*(1-u)+sim22.capeY[n+1]*u:0;
   return add(back,-.018-(.123+draft)*v+fold*(.45+.55*v)+.025*lag*v*v+Math.min(px,.045*v),
    q*(.38+.30*v)+sway*v+.045*lag*v+py,-v*((horse?.45:.808)-(run?.18:0)-.251*bend)+.035*lag*v)
  };
  for(let i=0;i<count;i++)for(let j=0;j<rows;j++){
   const v=j/rows,u=(j+1)/rows,a=cloth(i,v),b=cloth(i+1,v),c=cloth(i+1,u),d=cloth(i,u);
   const tint=blend(cape,capeShadow,.10+.17*Math.max(0,cos(i*1.8)));
   quad(a,b,c,d,tint,8);
   if(close&&j===rows-1)quad(cloth(i,.965),cloth(i+1,.965),c,d,trim,8)
  }
 }
 // Unique faces and historically styled silhouettes. Heads are built in 3D,
 // including the rear and side views. Only small features use the closest LOD.
 headMesh15=near?crown:null;
 const hiddenFace22=armor22&&['greathelm','sallet','bascinet'].includes(armor22.helmet);
 const face21=!hiddenFace22&&fitted21&&(worker||detail>=3)&&attachment21('head'+(faceShape%3),p=>add(crown,p[0],p[1]*(cheek/.145),p[2]*stature),(ink,mat)=>{
  if(ink===0x493526)return hair;
  if(mat===10&&[0xc49a7c,0xa76b5c,0x77564a].includes(ink))return assetTint21(ink,0xc49a7c,skin);
  return ink
 });
 if(!face21&&!hiddenFace22){if(close&&worker)roundHead();else oval(crown,.153,cheek,.168*stature,near||worker?skin:steel,close?8:4)}
 if(worker){
  const forehead=add(crown,-.049,0,.029);
  if(hat==='straw'){
   bone(add(crown,0,0,.102),add(crown,0,0,.133),.278,age%2?0xb58c4f:0xc9a360,.275,close?24:near?12:6,8);
   oval(add(crown,-.02,0,.172),.152,.154,.096,0xc6af7d,close?14:near?9:4,8);
   if(close)bone(add(crown,0,0,.143),add(crown,0,0,.174),.155,darken(dye,.8),.153,8)
  }else if(hat==='cap'){
   oval(add(crown,-.022,0,.132),.167,.169,.101,smith?0x4e433a:darken(dye,.87),near?7:4);
   if(near)bone(add(crown,0,0,.072),add(crown,0,0,.106),.192,smith?leather:dye,.189,7);
   if(close&&hairStyle%2)oval(add(crown,-.04,0,.263),.035,.03,.038,trim,4)
  }else if(hat==='hood'||hat==='fur'){
   const hood=hat==='fur'?0x776652:darken(dye,.69),panels=close?10:near?6:4;
   const shell=(j,v)=>{
    const a=.64+(tau-1.28)*j/panels;
    return add(crown,-.020+cos(a)*(.173+.027*sin(PI*v))*(1-.39*v*v),sin(a)*(.173+.024*sin(PI*v))*(1-.38*v*v),-.16+.36*v)
   };
   // Draped hood surrounds jaw and cranium; its front remains open.
   for(let j=0;j<panels;j++){
    quad(shell(j,0),shell(j+1,0),shell(j+1,.54),shell(j,.54),hood,8);
    quad(shell(j,.54),shell(j+1,.54),shell(j+1,1),shell(j,1),hood,8);
    flat(add(crown,-.047,0,.228),shell(j,1),shell(j+1,1),hood,8)
   }
   if(close)for(let side of [0,panels]){
    let a=shell(side,0),b=shell(side,.54),c=shell(side,1);
    bone(a,b,.018,hat==='fur'?0x8b7862:darken(dye,.55),.018,4,8);
    bone(b,c,.018,hat==='fur'?0x8b7862:darken(dye,.55),.014,4,8)
   }
  }else if(face21){
   attachment21('hair'+(hairStyle%3),p=>add(crown,p[0]*1.20+.006,p[1]*1.12*(cheek/.145),p[2]*stature+.013),()=>hair);
  }else {
   oval(forehead,.164,cheek+.014,.185*stature,hair,near?7:4);
   if(near){
    if(hairStyle===0||hairStyle===2||hairStyle===5){
     oval(add(crown,-.146,0,-.08),.11,.164,.148,hair,6);
     if(close){
      let prev=add(crown,-.185,0,-.104);
      for(let j=0;j<4;j++){
       let q=add(prev,-.009,Math.sin(j*PI*.6+t*2)*.028,-.062);
       oval(q,.047-.006*j,.046,.066,hair,5);prev=q
      }
      oval(prev,.043,.027,.03,trim,4)
     }
    }else if(hairStyle===1||hairStyle===3){
     oval(add(crown,-.116,0,.167),.111,.124,.083,hair,6);
     if(close)for(let j of [-1,1])oval(add(crown,-.008,.117*j,.126),.09,.073,.103,darken(hair,.89),5)
    }else if(close)oval(add(crown,-.14,0,.058),.11,.16,.107,hair,5)
   }
  }
  if(close&&!face21){
   // Jaw, cheek contours, nose ridge, ears, brows and tiny colored eyes.
   const blush=blend(skin,0x9f6351,.17);
   oval(add(crown,.055,0,-.092),.11,jaw,.084,skin,7);
   bone(add(crown,.152,0,.035),add(crown,.188,0,-.028),.022,skin,.032,5,10);
   oval(add(crown,.185,0,-.031),.030+.006*(faceShape%2),.029+.005*(faceShape%3),.024,blush,5,10);
   oval(add(crown,.122,0,-.12),.041,jaw*.43,.047,skin,5,10);
   for(let side of [-1,1]){
    let brow=.055+faceShape*.002;
    if(hat!=='hood'&&hat!=='fur'){
     oval(add(crown,-.014,side*(cheek+.008),-.017),.025,.020,.041,skin,5,10);
     flat(add(crown,.003,side*(cheek+.022),.006),add(crown,-.021,side*(cheek+.024),-.036),add(crown,-.026,side*(cheek+.024),.014),skinShadow,10)
    }
    const eye=add(crown,.139,side*brow,.029),
     iris=[0x4c483b,0x56664b,0x526873,0x715947][pick(2)%4];
    // Deep-set shadow, narrow ivory sclera, central iris and a small catchlight.
    oval(add(eye,-.006),.019,.027,.016,blend(skin,hair,.28),5,10);
    oval(add(eye,.012),.009,.022,.007,0xddd2bf,5,10);
    oval(add(eye,.019,-side*.002),.007,.009,.008,iris,close?7:4);
    if(detail>=3){
     oval(add(eye,.026,-side*.002),.004,.004,.005,0x171813,6);
     seam(add(eye,.015,-.025,-.008),add(eye,.015,.025,-.007),.004,skinShadow,10);
     seam(add(eye,.001,-.027,.031),add(eye,-.004,.025,.027),.006,blend(skin,hair,.52),10)
    }
    flat(add(eye,.033,-.003,.002),add(eye,.032,.004,.006),add(eye,.034,.003,-.002),0xe7dfcf);
    seam(add(eye,.024,-.024,.015),add(eye,.007,.025,.016+side*.004),.010,hair);
    oval(add(crown,.128,side*.087,-.035),.032,.043,.043,blush,6,10);
    flat(add(crown,.211,side*.019,-.04),add(crown,.194,side*.032,-.05),add(crown,.192,side*.014,-.048),skinShadow,10);
    if(age===4)seam(add(crown,.143,side*.091,-.017),add(crown,.136,side*.087,-.046),.007,skinShadow,10)
   }
   seam(add(crown,.163,-.037,-.075),add(crown,.169,.037,-.075),.011,lipColor,10);
   seam(add(crown,.164,-.023,-.087),add(crown,.164,.023,-.087),.006,blend(lipColor,skin,.4),10);
   if(beard){
    if(age>1)oval(add(crown,.087,0,-.136),.087,jaw*.94,age===4?.127:.099,hair,6);
    for(let side of [-1,1])bone(add(crown,.158,side*.016,-.055),add(crown,.142,side*.065,-.062),.013,hair,.008,4);
   }else if(hairStyle===5){
    for(let side of [-1,1])oval(add(crown,-.01,side*(cheek+.023),-.064),.012,.017,.019,trim,4)
   }
  }
 }else if(armor22){
  armorHelmet22(armor22,{crown,cheek,steel,mail,edge,trim,dye,close,royal},armorArt22);
 }else if(near){
  const helm21=fitted21&&attachment21('helmet'+(royal?(style===1?2:style===3?0:1):headgear===1||headgear===4?1:headgear===2?2:0),p=>add(crown,p[0]*1.16+.004,p[1]*1.10*(cheek/.145),p[2]+.018),(ink,mat)=>ink===0xaab1b4?steel:ink===0xd9b358?trim:ink);
  // Helmet shapes vary from open kettle hats and nasal guards to conical
  // bascinets. Units stay identifiable by the tabard and shield heraldry.
  if(helm21){
   // Heraldry remains tied to the selected lord; crest sits on the shell,
   // rather than intersecting the brow or covering the eye openings.
   if(royal&&(style===0||style===2)){
    for(let j=0;j<5;j++){const v=j/4;oval(add(crown,-.052-.27*v,.008*wave(t-v),.288+.071*sin(PI*v)-.10*v*v),.045,.026,.053,style===2?0xc99c46:0x8d392f,5,8)}
   }else if(royal&&style===1){
    for(const sign of [-1,1]){const a=add(crown,-.045,sign*.092,.208),b=add(crown,-.086,sign*.14,.305);bone(a,b,.023,trim,.008,5,7)}
   }
  }else if(royal){
   if(style===0||style===2){
    oval(add(crown,-.038,0,.039),.178,.185,.211,steel,close?8:5);
    bone(add(crown,0,0,.044),add(crown,0,0,.086),.198,trim,.19,8);
    bone(add(crown,.18,0,.064),add(crown,.18,0,-.107),.023,gold,.019,5);
    if(close){
     for(let sign of [-1,1]){
      oval(add(crown,.082,sign*.13,-.05),.069,.056,.122,mail,5);
      bone(add(crown,-.065,sign*.154,.08),add(crown,.137,sign*.112,.068),.021,gold,.019,4);
      oval(add(crown,.153,sign*.054,.012),.021,.042,.017,0x201c1b,5)
     }
     for(let j=0;j<7;j++){
      let u=j/6;
      oval(add(crown,-.044-.43*u,.025*wave(t-u),.23+.136*sin(PI*u)-.154*u*u),.073,.047,.089-.035*u,style===2?0xe49b38:0xcd2631,5)
     }
     oval(add(crown,-.036,0,.264),.068,.05,.054,gold,5)
    }else oval(add(crown,-.11,0,.251),.14,.047,.068,style===2?0xe49b38:0xcd2631,4);
    if(style===2&&close){
      for(let side of [-1,1])bone(add(crown,-.038,.148*side,.15),add(crown,-.075,.207*side,.27),.035,gold,.011,4)
    }
   }else if(style===1){
    // Stag of Iron. Tall, closed silver greathelm and a small ivory forked crest.
    bone(add(crown,-.008,0,-.151),add(crown,-.04,0,.181),.19,steel,.186,8);
    bone(add(crown,-.005,0,-.114),add(crown,-.005,0,-.079),.197,mail,.197,8);
    flat(add(crown,.178,-.162,.019),add(crown,.178,.162,.019),add(crown,.209,0,-.021),0x272e35);
    bone(add(crown,.194,-.121,.025),add(crown,.194,.121,.025),.018,0x20282e,.018,4);
    bone(add(crown,.191,0,.082),add(crown,.203,0,-.118),.017,trim,.018,4);
    if(close){
     for(let side of [-1,1]){
      const base=add(crown,-.045,.105*side,.169),joint=add(crown,-.04,.164*side,.265),tip=add(crown,-.105,.215*side,.38);
      bone(base,joint,.048,gold,.037,5);bone(joint,tip,.037,gold,.005,5);
      bone(joint,add(joint,.028,side*.006,.143),.029,gold,.005,4)
     }
    }
   }else{
    // Ashwood Warden. Broad-brimmed sallet, green scarf and swept feather.
    oval(add(crown,-.05,0,.064),.18,.187,.167,steel,7);
    bone(add(crown,-.03,0,.043),add(crown,-.043,0,.073),.248,steel,.228,8);
    oval(add(crown,-.096,0,-.062),.134,.179,.115,mail,6);
    if(close){
     for(let side of [-1,1]){
      bone(add(crown,-.014,side*.17,.048),add(crown,.02,side*.158,-.121),.049,steel,.032,5);
      oval(add(crown,.15,side*.054,.012),.019,.03,.015,0x212820,4);
     }
     let a=add(crown,-.076,.09,.185),b=add(crown,-.295,.13,.332);
     bone(a,b,.016,trim,.006,4);
     flat(a,add(crown,-.247,.152,.247),b,0xc69764);
     flat(add(crown,-.143,.104,.227),add(crown,-.244,.162,.383),b,0xdbb989)
    }
   }
  }else if(headgear===0||headgear===3){
   oval(add(crown,-.036,0,.058),.183,.189,.17,steel,close?7:5);
   bone(add(crown,0,0,.035),add(crown,0,0,.063),.25,headgear===3&&enemy?0x54483d:steel,.237,near?8:4);
   if(close&&headgear===3)for(let side of [-1,1])oval(add(crown,.104,side*.112,-.05),.061,.052,.091,mail,5)
  }else if(headgear===1||headgear===4){
   oval(add(crown,-.036,0,.017),.174,.177,.173,mail,7);
   bone(add(crown,-.025,0,.016),add(crown,-.06,0,.246),.193,steel,.014,near?7:4);
   if(close){
    bone(add(crown,.167,0,.071),add(crown,.183,0,-.093),.023,steel,.026,5);
    if(headgear===4)bone(add(crown,-.043,0,.235),add(crown,-.21,0,.194),.038,enemy?0x812b25:dye,.026,5)
   }
  }else {
   oval(add(crown,-.058,0,.035),.182,.185,.19,enemy?0x73594b:steel,6);
   bone(add(crown,0,0,.012),add(crown,-.005,0,.045),.202,trim,.192,6);
   if(close)bone(add(crown,.161,0,.038),add(crown,.18,0,-.104),.024,steel,.024,4)
  }
  if(close&&!royal&&!helm21){
   for(let side of [-1,1]){
    oval(add(crown,.151,side*.054,.007),.018,.033,.015,0x272320,4);
    if(headgear===1||headgear===4)bone(add(crown,.099,side*.123,.026),add(crown,.066,side*.158,-.13),.039,mail,.052,5)
   }
   if(beard)oval(add(crown,.112,0,-.121),.062,.104,.081,hair,5)
  }
  if(close&&!helm21){
   // Hammered helmets have a raised seam and small brass/iron fasteners.
   let color=royal?trim:blend(steel,edge,.17);
   for(let side of [-1,1]){
    const a=add(crown,.105,side*.157,.093),b=add(crown,-.047,side*.187,.09);
    seam(a,b,.012,blend(steel,mail,.29),7);
    if(royal||headgear===3){
     oval(a,.015,.015,.015,color,3,7);oval(b,.015,.015,.015,color,3,7)
    }
   }
  }
 }else if(royal)oval(add(crown,-.05,0,.14),style===3?.23:.14,.15,.115,steel,4);
 headMesh15=null;
 if(near&&!worker){
  const sections=close?8:5;
  const collar=(j,v)=>{
   const a=tau*j/sections,r=.106+.105*v;
   return add(neck,cos(a)*r-.022*v,sin(a)*r*breadth,.101-.22*v);
  };
  for(let j=0;j<sections;j++){
   // Sloped aventail covers chin and nape and meets the shoulders.
   const a=collar(j,0),b=collar(j+1,0),c=collar(j+1,1),d=collar(j,1);
   quad(a,b,c,d,blend(mail,steel,close?.10:.17),7);
  }
 }
 // Grip positions lead each stroke. The elbows bend away from the torso.
 let grip,off;
 const pitch=clip==='guard'?.78:pike?(royal?1.19-.74*wind-1.20*strike:1.29-.943*wind-1.287*strike):heavy?1.02+1.72*wind-1.93*strike:working?1.245+1.034*wind-1.68*strike:1.049+1.394*wind-1.392*strike;
 function reach(side){
  const arm=walk?-cos(tau*(t+(run?.07:-.037)))*side*gait:0;
  const shoulder=add(neck,arm*.058+side*(strike-wind)*.091+twist*side,.236*side*breadth,-.055);
  let fist=add(shoulder,.095+.225*arm,.056*side,-.552+Math.abs(arm)*.116);
  if(!walk&&!attack&&!loot&&!horse)fist=add(fist,.014*wave(t+.21*side),0,.008*wave(t));
  if(walk)fist=add(fist,.122*runWeight*gait,0,(.211+.099*arm)*runWeight*gait);
  if(!worker)fist=add(fist,side<0&&!bow?.175:.122,0,.20);
  if(leap)fist=add(fist,-.21*leap,.26*side*leap,.329*leap);
  if(!worker&&pike&&attack){
   const ready=add(neck,-.16,.163*side,-.27),
         finish=add(neck,side>0?.603:.31,.135*side,-.23);
   fist=mix(mix(fist,ready,wind),finish,strike);
  }else if(!worker&&heavy&&attack){
   const ready=add(neck,-.23,.128*side,.58),
         finish=add(neck,.58,.13*side,-.38);
   fist=mix(mix(fist,ready,wind),finish,strike);
  }else if(attack&&!bow){
   const ready=add(neck,pike?-.235:-.18,.258*side,pike?-.213:.459);
   const finish=add(neck,.519,.15*side,working?-.421:-.224);
   if(side>0)fist=mix(mix(fist,ready,wind),finish,strike);
   else fist=add(fist,-.134*(wind+strike),0,.125*(wind+strike));
  }
  if(bow)fist=mix(fist,side<0?add(neck,.578,-.119,.052):
   add(neck,.056+.341*strike,-.066,.054),focus);
  if(loot)fist=add(mix(fist,add(hip,.691,.133*side,-.27),bend),-.085*recovery,0,.46*recovery);
  if(butcher){
   const work=arc(.22,.48,.76),cut=sin(tau*3.4*(t-.23))*work;
   fist=side>0?add(fist,.11*cut,-.09*work,.055*cut):add(fist,.07*work,.03*work,-.06*work);
   if(recovery)fist=add(fist,-.08*recovery,-.055*side*recovery,.075*recovery)
  }
  if(landing)fist=add(fist,-.12*sin(PI*t),.11*side*sin(PI*t),.14*sin(PI*t));
  if(clip==='wave'&&side>0)fist=mix(fist,add(neck,.133,.365+.168*wave(2*t),.453),arc(0,.22,1));
  if(clip==='guard')fist=add(neck,.31,.17*side,side<0?-.12:.02);
  if(carry)fist=add(chest,.342,.186*side,-.238);
  if(fishing&&typeof fishPose12==='function')fist=fishPose12(t,side);
  if(recoil||dead)fist=add(fist,.22*recoil,(.254*recoil+.191*crash)*side,(.19+.236*side)*recoil);
  if(horse)fist=add(reins,0,.132*side);
  // Pole and axe are really held in two hands. The support fist rides the
  // same shaft (with a separate elbow IK solve), not an imaginary shield.
  if(side<0&&!worker&&!horse&&!loot&&(pike||heavy)){
   const right=reach(1).fist,gap=pike?.34:.25;
   fist=add(right,cos(pitch)*gap,-.018,sin(pitch)*gap);
  }
  return {fist,shoulder}
 }
 for(let side=-1;side<=1;side+=2){
  const {fist,shoulder}=reach(side);
  if(near){
   const elbow=hinge(shoulder,fist,-.731,.414*side,-.657,.323);
   if(worker){
    const upper=mix(shoulder,elbow,.39),fore=mix(elbow,fist,.36),wrist=mix(elbow,fist,.82);
    const rolled=kit23?kit23.roll:smith||builder||field&&clothStyle===1,sleeve=rolled?skin:dye;
    cladLimb([shoulder,upper,elbow,fore,wrist,fist],
     [.106*breadth,.089*breadth,.075*breadth,.075,.049,.042],
     [dye,dye,sleeve,sleeve,sleeve],[8,8,rolled?10:8,rolled?10:8,rolled?10:8]);
   }else{
    bone(shoulder,elbow,.101*breadth,bow?dye:armor22?.body==='mail'?mail:dye,.074*breadth);
    bone(elbow,fist,.077*breadth,bow?leather:steel,.055);
   }
   if(armor22)armorArm22(armor22,{shoulder,elbow,fist,side,breadth,steel,edge,mail,dye,trim,close,bow,leather},armorArt22);
   if(close){
    if(!worker&&!armor22)oval(add(shoulder,-.013,0,.018),.102*breadth,.106*breadth,.081,steel,7,7);
    if(!worker&&!armor22&&(royal||blazon===0)){
     let a=add(shoulder,-.08,side*.09,.035),b=add(shoulder,.115,side*.08,-.03);
     bone(a,b,.019,trim,.017,4)
    }
    if(!worker)oval(elbow,.069,.073,.069,mail,6,7);
    if(!worker&&!armor22){
     for(let j=0;j<3;j++){
      let a=mix(shoulder,elbow,.09+j*.12),b=mix(shoulder,elbow,.15+j*.12);
      bone(a,b,.105*breadth-j*.010,steel,.097*breadth-j*.009,8,7);
      if(royal)oval(add(a,.045,side*.12,-.007),.014,.013,.014,trim,3,7)
     }
    }else if(royal||smith||builder){
     const a=mix(shoulder,elbow,.24),b=mix(shoulder,elbow,.64);
     seam(add(a,.096,0,0),add(b,.081,0,0),.015,clothShade,8)
    }
    if(!worker)bone(mix(elbow,fist,.574),fist,.071,leather,.057);
    // Cuff stitching and layered bracer. The metal edge follows both hand
    // and elbow movement, rather than being drawn at a fixed body position.
    if(worker){
     const cuff=(kit23?kit23.roll:smith||builder||field&&clothStyle===1)?.12:.84,rad=cuff<.5?.077:.053;
     bone(mix(elbow,fist,cuff),mix(elbow,fist,cuff+.04),rad,blend(dye,linen,.16),rad*.95,6,8)
    }
    else if(!armor22){
     let a=add(mix(elbow,fist,.24),.059,.012*side),b=add(mix(elbow,fist,.68),.079,.014*side);
     seam(a,b,.018,blend(edge,steel,.38),7)
    }
    const palm=add(fist,.008,0,-.012),handColor=worker?skin:boot;
    // Slightly curled palm and a distinct thumb following the grip, rather
    // than spherical cartoon hands.
    if(detail<3||!attachment21('hand',p=>add(palm,p[0],p[1]*side,p[2]),(ink,mat)=>worker?assetTint21(ink,0xc49a7c,skin):boot)){
     bone(add(palm,0,0,.040),add(palm,.025,0,-.047),.051,handColor,.042,5,worker?10:9);
     bone(add(palm,.029,-.037*side,.015),add(palm,.056,-.026*side,-.027),.024,handColor,.017,4,worker?10:9)
    }
   }
  }else bone(shoulder,fist,.108,dye,.061);
  if(side>0)grip=fist;else off=fist
 }
 if(fishing&&typeof fishRod12==='function'){fishRod12(t);return}
 if(carry){
  let log=add(chest,.352,0,-.112);
  bone(add(log,0,-.634),add(log,0,.634),.124,leather,.115,7);
  if(close)for(let side of [-1,1]){
   const end=add(log,0,side*.636);
   bone(end,add(end,0,side*.012),.099,0xe3ad64);
   bone(add(log,0,side*.349),add(log,0,side*.385),.127,linen)
  }
  return
 }
 // Mounted weapons are carried on the saddle rather than disappearing.
 if(horse){
  const stow=add(hip,-.38,.3,-.11);
  if(bow){
   const a=add(stow,-.17,0,.44),b=add(stow,.16,0,-.56),m=add(stow,.10);
   bone(a,m,.035,oak,.034);bone(m,b,.034,oak,.015);bone(a,b,.009,linen,.009,3);
   if(near){bone(add(stow,-.20,0,-.24),add(stow,-.28,0,.4),.091,leather,.112,5);for(let j=0;j<3;j++)bone(add(stow,-.29,0,.39),add(stow,-.32,.025*j,.58),.012,oak)}
  }else if(pike){
   bone(add(stow,-.58,0,-.19),add(stow,.47,0,1.42),.03,oak,.025,4);
   bone(add(stow,.47,0,1.42),add(stow,.62,0,1.65),.069,edge,0,5)
  }else if(heavy){
   const top=add(stow,-.18,0,.27);bone(add(stow,.49,0,-.69),top,.038,oak);
   bone(top,add(top,-.14,0,.13),.086,steel,.09,4);
   if(near)flat(add(top,-.14,0,.20),top,add(top,-.31,0,-.09),edge)
  }else {
   bone(add(stow,.06,0,.3),add(stow,-.53,0,-.68),.08,leather,.045,5);
   bone(add(stow,.06,0,.3),add(stow,.16,0,.46),.034,steel,.032,4);
   bone(add(stow,.005,0,.39),add(stow,.168,0,.28),.022,gold,.023,4)
  }
  return
 }
 if(butcher){
  if(t<.79){
   if(attachment21('knife',p=>add(grip,p[0]*.97,p[1],p[2]-.22*p[0])))return;
   const tip=add(grip,.19,0,-.065),heel=add(grip,-.065,0,.022);
   bone(heel,grip,.027,leather,.023,6,9);
   flat(grip,add(grip,.095,.012,-.049),tip,steel,7);
   flat(grip,tip,add(grip,.13,-.009,.012),edge,7);
  }else{
   oval(mix(grip,off,.5),.18,.17,.12,0xb5a17c,7,8);
   bone(add(mix(grip,off,.5),0,0,.09),add(mix(grip,off,.5),.01,0,.18),.031,leather,.02,5,9)
  }
  return
 }
 if(dead||loot&&!harvest||worker&&!attack&&!harvest)return;
 if(harvest){
  let hook=add(grip,.273,0,.018);
  bone(grip,hook,.028,oak);bone(hook,add(hook,.184,-.158,.012),.039,steel,.026);
  if(near)bone(add(hook,.184,-.158,.012),add(hook,-.088,-.322),.03,edge,.001);
  return
 }
 if(bow){
  let draw=mix(add(off,-.151),grip,wind);
  for(let s of [-1,1]){
   let tip=add(off,-.149-.068*wind,0,.651*s),mid=add(off,.027,0,.34*s);
   if(near){
    bone(off,mid,.031,oak,.024);bone(mid,tip,.024,oak,.012);
    bone(tip,draw,.008,linen)
   }else bone(off,tip,.033,oak,.012)
  }
  if(wind>.016&&near&&(!royal||t<.63)){
   bone(draw,add(off,.172),.013,oak);
   if(close)bone(add(off,.171),add(off,.263),.029,edge,.001)
  }
  if(close&&typeof quiverKit23!=='function'){
   bone(add(hip,-.193,.186),add(neck,-.302,.113,.047),.096,leather,.114);
   for(let j=0;j<3;j++)bone(add(neck,-.3,.08+j*.036),add(neck,-.35,.063+j*.063,.217-j*.019),.018,linen)
  }
  return
 }
 if(near&&!worker&&!pike&&!heavy){
  // Curved heater shield with a point, raised brass edging and painted pale.
  const boss=add(off,.121,-.126,.049);
  if(close){
   const rawPoint=(a,b,d=0)=>add(boss,a*.75+d*.66,a*.66-d*.75,b);
   const meshShield21=attachment21('shield',p=>rawPoint(p[1],p[2],p[0]),(ink,mat)=>ink===0x486775?dye:ink===0xd9b358?trim:ink);
   const point=(a,b,d=0)=>rawPoint(a,b,meshShield21?Math.max(d,.080+.057*Math.max(0,1-Math.max(Math.abs(a)/.30,Math.abs(b-.02)/.44))):d);
   const panel=[[-.298,.295],[.298,.295],[.278,-.105],[0,-.445],[-.278,-.105]];
   if(!meshShield21)for(let j=0;j<5;j++){
    let a=panel[j],b=panel[(j+1)%5];
    flat(point(0,0,.103),point(...a),point(...b),dye);
    bone(point(...a),point(...b),.021,trim)
   }
   if(royal||ident){
    if(crestStyle===0){
     for(let k=0;k<8;k++){
      let u=tau*k/8;
      let a=point(Math.sin(u)*.175,Math.cos(u)*.175+.07,.095),
       b=point(Math.sin(u+.19)*.093,Math.cos(u+.19)*.093+.07,.117),
       c=point(Math.sin(u-.19)*.093,Math.cos(u-.19)*.093+.07,.117);
      flat(a,b,c,gold)
     }
     bone(point(-.167,-.22,.055),point(.167,-.22,.055),.027,linen,.024,4)
    }else if(crestStyle===1){
     for(let side of [-1,1]){
      const b=point(.05*side,-.194,.11),c=point(.093*side,.042,.115);
      bone(b,c,.036,trim,.022,4);bone(c,point(.192*side,.229,.04),.022,trim,.011,4);
      bone(c,point(.035*side,.257,.04),.021,trim,.011,4)
     }
    }else if(crestStyle===2){
     for(let k=-1;k<=1;k++)flat(point(k*.121-.07,-.271+.02*Math.abs(k),.055),point(k*.121+.063,-.10,.119),point(k*.116-.04,.24-.12*Math.abs(k),.045),gold)
    }else{
     bone(point(0,-.29,.043),point(0,.26,.051),.024,trim,.015,4);
     for(let k of [-1,1])for(let y of [-.15,.0,.14])
      flat(point(0,y,.13),point(k*.20,y+.09,.041),point(k*.085,y+.146,.065),gold)
    }
   }else if(blazon===0){
    bone(point(0,.287,.025),point(0,0,.126),.027,linen);
    bone(point(0,0,.126),point(0,-.411,.027),.027,linen)
   }else if(blazon===1){
    bone(point(-.25,-.092,.075),point(0,.146,.126),.024,trim,.023,4);
    bone(point(0,.146,.126),point(.25,-.092,.075),.024,trim,.023,4)
   }else if(blazon===2){
    bone(point(-.277,.12,.031),point(.277,.12,.031),.033,linen,.033,4);
    bone(point(0,-.31,.046),point(0,.035,.12),.024,trim,.024,4)
   }else{
    for(let j of [-1,1])bone(point(-.16,j*.115,.070),point(.16,j*.115,.070),.027,trim,.026,4)
   }
   if(!meshShield21)oval(point(0,royal?.07:0,.135),.081,.081,.083,gold,close?6:4)
  }else bone(boss,add(boss,.051,-.058),.316,trim,.281,5)
 }
 const c=cos(pitch),s=sin(pitch);
 function tool(v,w=0,b=0){return add(grip,c*v-s*w,b,s*v+c*w)}
 if(attachment21(pike?'spear':heavy?'axe':royal?'sword':null,p=>tool(p[0]*(pike&&royal?1.16:heavy?1.17:1),p[1],p[2])))return;
 if(pike&&(royal||armor22&&close)){
  // Tempered leaf-headed ash spear, bound grip, brass collar.
  bone(tool(-.83),tool(1.39),.034,oak,.024,close?6:4);
  bone(tool(-.83),tool(-.72),.041,steel,.035,4);
  bone(tool(-.20),tool(.25),.046,leather,.042,6);
  bone(tool(1.27),tool(1.44),.055,gold,.047,5);
  const base=tool(1.4),tip=tool(1.77),left=tool(1.56,.111),right=tool(1.56,-.111);
  flat(base,left,tip,steel);flat(base,tip,right,edge);
  flat(base,tool(1.56,0,.031),tip,0x647985);flat(base,tip,tool(1.56,0,-.031),edge)
 }else if(pike){
  bone(tool(-.71),tool(1.21),.027,oak,.022,near?4:3);
  bone(tool(1.21),tool(1.54),.067,edge,0,close?5:3);
  if(close)flat(tool(1.044),tool(1.213),tool(.86,-.176,.056*wave(t)),dye)
 }else if(heavy){
  // Long bearded axe, socket rivets and sharpened asymmetric crescent edge.
  bone(tool(-.356),tool(.88),.043,oak,.036,close?6:4);
  bone(tool(-.24),tool(.22),.052,leather,.047,5);
  bone(tool(.70),tool(.91),.076,steel,.07,5);
  const inner=[tool(.65,-.065),tool(.90,-.05)],
   outer=[tool(.98,-.252),tool(.92,-.376),tool(.77,-.434),tool(.52,-.386),tool(.40,-.27)];
  for(let j=0;j<outer.length-1;j++)flat(inner[0],outer[j],outer[j+1],j%2?steel:0x8498a3);
  flat(inner[0],inner[1],outer[0],steel);
  if(near){
   for(let j=0;j<outer.length-1;j++)bone(outer[j],outer[j+1],.023,edge,.017,4);
   oval(tool(.78,-.094,.017),.033,.031,.032,gold,4);
  }
 }else if(royal){
  bone(tool(-.147),tool(.132),.031,leather);
  bone(tool(.134,-.213),tool(.134,.213),.028,gold);
  bone(tool(.132),tool(.958),.062,edge,.041,4);
  bone(tool(.958),tool(1.165),.041,edge,.001,4);
  oval(tool(-.144),.051,.051,.051,trim)
 }else{
  const head=working?.512:.723;
  bone(tool(-.171),tool(head+.054),.034,oak,.028);
  if(chop||!working){
   bone(tool(head,.084),tool(head,-.102),.075,mail,.084);
   if(near){
    quad(tool(head+.082,-.033),tool(head-.082,-.033),tool(head-.163,-.257),tool(head+.167,-.238),steel);
    bone(tool(head-.166,-.257),tool(head+.168,-.238),.021,edge)
   }
  }else bone(tool(head,.124),tool(head,-.163),.086,mail,.093,4)
 }
}
