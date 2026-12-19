'use strict';
// Art for the deterministic wildlife sim. Local forward axis +X, +Z up.
// Natural quadruped gait uses planted feet and bent limb chains. All skins,
// markings, antlers and shape variation are derived from stable animal IDs.
const faunArt12=(()=>{
 const tau=Math.PI*2,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=t=>{t=cl(t);return t*t*(3-2*t)};
 const shift=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
 const tint=(c,a)=>{const q=v=>Math.max(0,Math.min(255,Math.round(v*a)));return q(c>>16)*65536+q((c>>8)&255)*256+q(c&255)};
 function model(a,detail,sim=null){
  const kind=a.kind==='rabbit'?'hare':a.kind,clip=a.clip||'idle',p=Number.isFinite(a.phase)?a.phase:0;
  const dead=clip==='fall',t=dead?cl(p):((p%1)+1)%1,run=clip==='run',walk=clip==='walk'||run,feed=clip==='feed';
  const id=Math.abs(a.id|0),seed=(Math.imul(id+71,2246822519)>>>0),u=(seed%121)/120,v=((seed>>>12)%111)/110;
  const scale=(Number.isFinite(a.size)&&a.size>0?a.size:19)*(kind==='hare'?.83:.88+u*.23);
  const z=groundZ(a.x,a.y),heading=a.heading||0;
  M.base(a.x,a.y,z,heading,scale);
  const fallProgress=dead?(typeof hybridAction22==='function'?hybridAction22('fall',t).crash:smooth((t-.12)/.72)):0;
  const sideRoll=dead?fallProgress*1.56+.10*Math.sin(t*Math.PI*5)*(1-fallProgress):0,cs=Math.cos(sideRoll),sn=Math.sin(sideRoll);
  const noseDown=dead?.29*Math.sin(Math.PI*cl(t/.62))*(1-fallProgress):0;
  const baseLift=(kind==='hare'?.20:kind==='deer'?.33:.31)*sn;
  const n=detail>=3?10:detail>=2?8:detail?5:4,ring=detail>=3?18:detail>=2?12:detail?8:6;
  function pose(P){
   if(!dead)return P;
   const x=P[0]*Math.cos(noseDown)+P[2]*Math.sin(noseDown),z=P[2]*Math.cos(noseDown)-P[0]*Math.sin(noseDown);
   const drop=.15*Math.sin(Math.PI*cl(t/.80))*(1-fallProgress);
   return [x,P[1]*cs-z*sn,Math.max(.018,baseLift+P[1]*sn+z*cs-drop)]
  }
  function face(A,B,C,c){M.face(pose(A),pose(B),pose(C),c)}
  function quad(A,B,C,D,c){face(A,B,C,c);face(A,C,D,c)}
  function bone(A,B,r,c,end=r,sides=n){M.rod(pose(A),pose(B),r,c,end,sides)}
  function gem(P,rx,ry,rz,c,sides=n){const Q=pose(P);M.gem(Q[0],Q[1],Q[2],rx,ry,rz,c,sides)}
  // An irregular, rounded mesh with cross-sections along the spine.
  // Real side profiles survive orbiting and zooming instead of billboard fur.
  function shell(P,rx,ry,rz,c,belly=c,pitch=0,sides=ring){
   const count=detail>=3?10:detail>=2?7:detail?4:3,cp=Math.cos(pitch),sp=Math.sin(pitch);
   function pt(x,y,z){return shift(P,x*cp-z*sp,y,z*cp+x*sp)}
   const left=pt(-rx,0,0),right=pt(rx,0,0);let last=null;
   function normal(A){
    const x=A[0]-P[0],y=A[1]-P[1],z=A[2]-P[2],nx=(x*cp+z*sp)/(rx*rx),nz=(z*cp-x*sp)/(rz*rz);
    const n=[nx*cp-nz*sp,y/(ry*ry),nz*cp+nx*sp],len=Math.hypot(...n)||1;
    return dead?[n[0]/len,(n[1]*cs-n[2]*sn)/len,(n[1]*sn+n[2]*cs)/len]:n.map(v=>v/len)
   }
   function skin(A,B,C,c){
    if(detail>0&&typeof M.smoothFace==='function')M.smoothFace(pose(A),pose(B),pose(C),normal(A),normal(B),normal(C),c,8);
    else face(A,B,C,c)
   }
   for(let j=1;j<=count;j++){
    const X=-1+j*2/(count+1),rad=Math.sqrt(1-X*X),cur=[];
    for(let k=0;k<sides;k++){
     const angle=k*tau/sides,variation=1+.022*Math.sin((k+seed%7)*9.1+j*3.71);
     cur.push(pt(X*rx,Math.sin(angle)*ry*rad*variation,Math.cos(angle)*rz*rad*variation))
    }
    for(let k=0;k<sides;k++){
     let m=(k+1)%sides;
     const light=.94+.10*((seed+j*17+k*23)%11)/10;
     const coat=tint(Math.cos((k+.5)*tau/sides)<-.38?belly:c,light);
     if(last){skin(last[k],last[m],cur[m],coat);skin(last[k],cur[m],cur[k],coat)}
     else skin(left,cur[m],cur[k],coat)
    }
    last=cur;
   }
   for(let k=0;k<sides;k++)skin(last[k],last[(k+1)%sides],right,tint(Math.cos((k+.5)*tau/sides)<-.38?belly:c,.98))
  }
  function realHead21(name,head,tilt,coat,under){
   if(detail<2||typeof assetLocal21!=='function')return false;
   const C=Math.cos(tilt),S=Math.sin(tilt);
   return assetLocal21(name,p=>pose(shift(head,p[0]*C-p[2]*S,p[1],p[0]*S+p[2]*C)),M.face,M.smoothFace,(ink)=>ink===0x9d8065?coat:ink===0xc7b69e?under:ink)
  }
  function pupil(P,side,r=.043){
   gem(P,r,r*.44,r,0x1e1c18,detail?5:4);
   if(detail>=2)gem(shift(P,.009,.019*side,.012),r*.24,r*.13,r*.24,0xe1d7bd,4)
  }
  // Tapered leaf earpiece folds in the middle and uses a separate inner tint.
  function ear(A,B,side,width,c,inner){
   const mid=[(A[0]+B[0])*.5,(A[1]+B[1])*.5,(A[2]+B[2])*.5];
   const L=shift(mid,-width,0,-width*.16),R=shift(mid,width,0,width*.11),rib=shift(mid,0,side*width*.2,.006);
   face(A,L,B,c);face(A,B,R,tint(c,.78));
   if(detail){face(shift(A,0,side*.005,.026),shift(L,width*.19,side*.007,.015),rib,inner);face(rib,shift(R,-width*.2,side*.007,.008),shift(B,0,side*.007,-width*.19),inner)}
  }
  // During contact, the foot travels back beneath its hip at constant
  // velocity. During swing, cubic easing resets the stride and lifts it.
  function stride(q,duty,length,lift){
   q=(q%1+1)%1;
   if(q<duty)return [length*(.5-q/duty),0];
   const k=(q-duty)/(1-duty),v=-(1-duty)/duty;
   // Hermite recovery with constant stance velocity at either contact.
   const x=-.5+(3*k*k-2*k*k*k)+v*(k-3*k*k+2*k*k*k);
   return [length*x,(typeof hybridSwing22==='function'?hybridSwing22(q,duty):Math.sin(Math.PI*k)**2)*lift]
  }
  function hinge(A,B,len,dir){
   const dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],dis=dx*dx+dy*dy+dz*dz;
   const k=Math.sqrt(Math.max(.0001,len*len-dis*.25)/(dx*dx+dz*dz+.0001))*dir;
   return [(A[0]+B[0])*.5-dz*k,(A[1]+B[1])*.5,(A[2]+B[2])*.5+dx*k]
  }
  const bob=walk?(run?.064:.025)*Math.sin(t*tau*2):.009*Math.sin(t*tau);
  const nod=Math.sin(t*tau*.8+seed%7)+(sim?.leanX||0)*3,tailWave=.16*Math.sin(t*tau*1.4+seed%11)+(sim?.tail||0);
  function leg(x,y,Z,fore,coat,low,dark,h=1,boar=false){
   const q=t+(run?(fore?.13:.58)+(y>0?.13:0):(fore?(y>0?.44:0):(y>0?.66:.22)));
   const [dx,lift]=walk?stride(q,run?.43:.68,(run?1.08:.62)*h,(run?.25:.15)*h):[0,0];
   const buckle=dead?smooth(t/.42):0,tremor=dead?Math.sin(t*21+y*4)*(1-fallProgress)*.05:0;
   const hip=[x,y,Z-.10*buckle*h],hoof=[x+(fore?.07:-.035)*h+dx+(fore?-.24:.23)*buckle*h,y*(1+.25*buckle),.065*h+lift+.18*buckle*h+tremor],joint=hinge(hip,hoof,Math.hypot(Z-.04*h,dx)*.53,fore?-.64:.88);
   const fet=[joint[0]+(hoof[0]-joint[0])*.72,y,joint[2]+(hoof[2]-joint[2])*.73];
   bone(hip,joint,(fore?.084:.114)*h,coat,.055*h);
   if(detail&&!fore)gem(shift(hip,-.02,0,-.045),.13*h,.095*h,.16*h,coat);
   bone(joint,detail?fet:hoof,.058*h,low,.041*h);
   if(detail)bone(fet,hoof,.042*h,low,.04*h);
   gem(shift(hoof,.032*h,0,-.023*h),.08*h,.05*h,.052*h,dark,4);
   if(boar&&detail>=2)face(shift(hoof,.07*h,0,-.04*h),shift(hoof,.10*h,0,-.025*h),shift(hoof,.03*h,0,.035*h),0xc0ae98)
  }
  function tail(A,B,c,r){
   const mid=shift(A,(B[0]-A[0])*.46,(B[1]-A[1])*.46,(B[2]-A[2])*.46);
   bone(A,mid,r,c,r*.66);bone(mid,B,r*.66,c,.012)
  }
  if(kind==='deer'){
   const tan=[0xa57442,0x956238,0xb88953,0xc19a64][seed%4],warm=tint(tan,.85),cream=0xddd0aa,dark=0x372e27,body=1.0+bob-(run?.045:0);
   shell([-.05,0,body],.71,.254,.313,tan,cream,walk?.035*nod:0);
   shell([.46,0,body+.055],.36,.227,.296,warm,cream,.18);
   shell([-.48,0,body-.023],.34,.23,.28,tan,cream);
   if(detail)gem([-.68,0,body+.05],.11,.17,.19,cream,6);
   for(let side of [-1,1])for(let end of [-1,1])leg(end*.48,side*.159,body-.05,end>0,tan,tint(tan,.8),dark,1,false);
   let neckTop,head,pitch;
   if(feed){neckTop=[.71,0,.86+.055*nod];head=[.99,.016*nod,.57+.053*nod];pitch=-.88}
   else{neckTop=[.64,0,body+.40+.035*nod];head=[.82,.021*nod,body+.56+.028*nod];pitch=run?-.18:.20}
   bone([.37,0,body+.11],neckTop,.21,warm,.109,detail?8:5);
   const detailed=realHead21('deerhead',head,pitch,tan,cream);
   if(!detailed)shell(head,.249,.136,.169,tan,cream,pitch);
   const muzzle=[head[0]+.235*Math.cos(pitch),head[1],head[2]+.235*Math.sin(pitch)-.028];
   if(!detailed)shell(muzzle,.155,.094,.091,tint(tan,1.08),cream,pitch,detail?8:6);
   if(!detailed)gem(shift(muzzle,.12*Math.cos(pitch),0,.12*Math.sin(pitch)),.064,.074,.057,dark,5);
   for(let side of [-1,1]){
    if(!detailed)pupil(shift(head,.073,.122*side,.044),side,.042);
    ear(shift(head,-.13,side*.079,.105),shift(head,-.225+tailWave*.10,side*(.242+.02*nod),.30),side,.079,tan,0xb58d68);
    // About half the adult herd has branched antlers. The silhouette and
    // number of tines differ with the animal's fixed seed.
    if(seed%3!==0){
     const A=shift(head,-.054,side*.058,.139),B=shift(head,-.14,side*.17,.375),C=shift(head,-.29,side*.29,.61);
     bone(A,B,.029,0xceba95,.022,4);bone(B,C,.022,0xc6b18c,.006,4);
     bone(B,shift(B,.17,side*.045,.19),.019,0xd7c4a0,.005,4);
     if(detail){bone(shift(B,-.08,side*.06,.11),shift(C,.13,side*.067,.015),.015,0xd4c4a2,.004,4);if(id%2)bone(shift(C,.06,-side*.045,-.13),shift(C,-.044,side*.024,.13),.014,0xd3c0a0,.004,4)}
    }
   }
   tail([-.67,0,body+.16],[-.87,tailWave*.24,body+.10+tailWave*.15],tan,.067);
   if(detail>=2&&seed%3===0){
    for(let side of [-1,1])for(let k=0;k<7;k++){
     const X=-.55+k*.15,Z=body+.12+.06*Math.sin(k*2);
     face([X-.036,side*.25,Z],[X+.039,side*.251,Z-.013],[X+.01,side*.252,Z+.046],0xd8c1a0)
    }
   }
   return
  }
  if(kind==='boar'){
   const coat=[0x645042,0x59473a,0x88705a,0x483b35][seed%4],skin=0x9a7964,dark=0x352c29,body=.65+bob;
   shell([.04,0,body],.68,.285,.34,coat,tint(coat,.82),-.09);
   shell([.35,0,body+.10],.44,.292,.39,tint(coat,.88),coat,.20);
   shell([-.40,0,body-.02],.37,.238,.254,coat);
   for(let side of [-1,1])for(let end of [-1,1])leg(end*.39,side*.182,body-.05,end>0,coat,tint(coat,.79),dark,.67,true);
   const head=[.65,0,body+(feed?-.19:.019)+.023*nod],snout=shift(head,.30,0,-.113);
   const detailed=realHead21('boarhead',head,0,coat,skin);
   if(!detailed)shell(head,.32,.204,.243,coat,tint(coat,.91),-.30);
   if(!detailed)shell(snout,.245,.127,.117,tint(coat,.85),skin,-.14,detail?8:6);
   if(!detailed)gem(shift(snout,.204,0,-.027),.059,.132,.085,0x75564f,detail?7:5);
   if(detail&&!detailed)for(let side of [-1,1])gem(shift(snout,.249,side*.055,-.024),.014,.025,.02,dark,4);
   for(let side of [-1,1]){
    if(!detailed)pupil(shift(head,.128,.17*side,.057),side,.043);
    ear(shift(head,-.101,.103*side,.145),shift(head,-.19,side*.238,.333+.018*nod),side,.085,coat,0x9d745d);
    if(detail){const A=shift(snout,.01,.116*side,-.058),B=shift(snout,.111,.142*side,-.025),C=shift(snout,.135,.159*side,.091);bone(A,B,.035,0xe3d7b9,.025,5);bone(B,C,.026,0xf0dfbd,.004,5)}
   }
   if(detail)for(let j=0;j<(detail>=2?12:7);j++){
    const x=.41-j*.088,h=body+.29+.088*Math.sin(j*.47),s=.085+.04*((seed+j)%3);
    face([x-.06,-.047,h],[x+.013,.016,h+s*.97],[x+.05,.044,h-.003],tint(coat,.58));if(detail>=2)face([x-.05,.043,h],[x+.014,-.016,h+s],[x+.052,-.04,h],tint(coat,.72))
   }
   const A=[-.57,0,body+.01],B=[-.73,tailWave*.46,body+.09],C=[-.83,.055+tailWave*.58,body+.16],D=[-.728,.08+tailWave*.53,body+.22];
   bone(A,B,.045,coat,.032,4);bone(B,C,.029,coat,.023,4);bone(C,D,.023,coat,.015,4);
   return
  }
  if(kind==='hare'){
   const fur=[0x998261,0x877865,0xbeae91,0x7e7363][seed%4],belly=0xe6d8ba,hop=walk?Math.sin(Math.PI*t)**2*(run?.21:.077):0,body=.31+hop;
   shell([-.04,0,body],.38,.163,.204,fur,belly,walk?-.12*Math.sin(t*tau):0);
   shell([-.24,0,body-.011],.22,.18,.218,fur);
   const head=[.26,0,body+.087-(feed?.07:0)],muzzle=shift(head,.15,0,-.035);
   const detailed=realHead21('harehead',head,.06,fur,belly);
   if(!detailed)shell(head,.185,.133,.153,fur,tint(fur,1.10),.06);
   if(!detailed)shell(muzzle,.089,.086,.071,belly,belly);
   if(!detailed)gem(shift(muzzle,.076,0,.007),.035,.044,.028,0x6e5146,5);
   for(let side of [-1,1]){
    const root=shift(head,-.07,side*.066,.104),earEnd=shift(head,-.10-(run?.17:0)+.046*nod,side*.128,.46-(run?.065:0));
    ear(root,earEnd,side,.064,fur,0xbb9388);
    if(!detailed)pupil(shift(head,.064,side*.121,.028),side,.036);
    const extension=walk?.18*Math.sin(t*tau+.3*side):0;
    const hock=[-.32-extension*.52,side*.125,.127+hop*.65],heel=[-.21+extension,side*.135,.051+hop*.28];
    gem([-.205,side*.12,body-.087],.185,.095,.159,fur,6);
    bone([-.21,side*.123,body-.105],hock,.073,fur,.048);bone(hock,heel,.047,fur,.035);
    gem(shift(heel,.064,0,-.018),.112,.045,.032,belly,4);
    const wrist=[.26-extension*.5,side*.11,.052+hop*.52];
    bone([.16,side*.11,body-.05],[.215,side*.11,.18+hop*.75],.05,fur,.040);
    bone([.215,side*.11,.18+hop*.75],wrist,.04,fur,.032);gem(shift(wrist,.035,0,-.019),.057,.034,.03,belly,4);
    if(detail>=2)for(let k=0;k<3;k++)bone(shift(muzzle,.02,side*.064,k*.021-.019),shift(muzzle,.06-k*.02,side*(.16+.035*k),.015*k-.007),.004,0xeee4c7,.002,3)
   }
   gem([-.40,0,body+.074],.093,.09,.099,belly,detail?7:5);
   return
  }
  // Grey wolf: low long torso, angled hocks, a thick ruff and pointed ears.
  const coat=[0x82786c,0x716d67,0x9a9382,0x5f605c][seed%4],belly=0xc0b7a5,back=tint(coat,.78),dark=0x403b37,body=.72+bob;
  shell([-.035,0,body],.65,.226,.28,coat,belly,walk?.06*nod:0);
  shell([.38,0,body+.03],.34,.25,.285,back,belly,.25);
  shell([-.43,0,body-.04],.31,.224,.23,coat,belly);
  for(let side of [-1,1])for(let end of [-1,1])leg(end*.42,side*.143,body-.07,end>0,coat,tint(coat,.75),dark,.76,false);
  const neckHead=[.63,0,body+(feed?-.15:.25)+.025*nod],head=shift(neckHead,.146,0,.072);
  bone([.34,0,body+.075],neckHead,.23,back,.166,6);
  shell(neckHead,.28,.226,.27,coat,belly,.3);
  const detailed=realHead21('wolfhead',head,feed?-.23:.08,coat,belly);
  if(!detailed)shell(head,.26,.16,.18,coat,belly,feed?-.23:.08);
  const muzzle=shift(head,.23,0,-.048);
  if(!detailed)shell(muzzle,.202,.106,.101,belly,belly,-.08,detail?8:6);
  if(!detailed)gem(shift(muzzle,.158,0,-.016),.065,.079,.06,0x272723,5);
  for(let side of [-1,1]){
   if(!detailed)pupil(shift(head,.092,side*.145,.053),side,.04);
   ear(shift(head,-.103,side*.088,.126),shift(head,-.124,side*.161,.344+.018*nod),side,.091,back,0x9a8276);
   if(detail>=2){face(shift(neckHead,-.23,side*.15,.058),shift(neckHead,.14,side*.23,.07),shift(neckHead,-.13,side*.26,-.19),tint(coat,.83));if(run)gem(shift(muzzle,.06,side*.054,-.092),.069,.035,.025,0xa85954,4)}
  }
  const A=[-.58,0,body+.11],B=[-.83,tailWave*.25,body+.055],C=[-1.02,tailWave*.6,body-(run?-.04:.12)];
  bone(A,B,.118,coat,.096,detail?6:4);bone(B,C,.10,back,.025,detail?6:4);
 }
 return model
})();
function animal3D12(animal,detail=1,sim=null){faunArt12(animal,detail,sim)}

// Silver river fish. The mesh breaches the actual water plane only while
// feeding/jumping, and small world-space wakes show movement in the river.
function fish3D12(x,y,z,yaw,size,t,detail=1,seed=0){
 const tau=Math.PI*2,w=Math.sin(t*tau)*.12,side=seed%3===0?0x92a59b:0x749f9d,belly=0xe1e4ce;
 M.base(x,y,z,yaw,size);
 M.gem(-.015,0,0,.285,.071,.132,side,detail?7:5);
 M.gem(.187,0,-.009,.159,.061,.088,belly,detail?6:4);
 M.rod([-.21,0,0],[-.39,w*.42,0],.043,side,.028,4);
 M.face([-.39,w*.42,0],[-.62,w,.146],[-.57,w,-.13],0x5f8583);
 M.face([-.39,w*.42,0],[-.57,w,-.13],[-.46,w*.77,.014],0x9bb3a8);
 M.face([-.034,0,.103],[-.12,0,.255],[-.175,0,.076],0x688c85);
 for(let s of [-1,1]){
  M.face([.09,s*.063,-.015],[-.085,s*.214,-.077],[-.07,s*.071,-.09],0xa3b7a9);
  M.gem(.204,s*.044,.034,.021,.016,.022,0x252920,4);
  if(detail>=2)M.face([.119,s*.071,.085],[.096,s*.073,-.045],[.121,s*.075,-.014],0x566b63)
 }
}
function ripple12(x,y,r,t,color=0xabc6bf,z=-3.68,steps=12){
 M.base();
 // Broken rings survive underneath water highlights and taper away.
 const w=Math.max(.12,r*.07),tau=Math.PI*2;
 for(let k=0;k<steps;k++){
  if((k+Math.floor(t*6))%5===0)continue;
  const a=tau*k/steps,b=tau*(k+1)/steps,c=Math.cos(a),d=Math.sin(a),e=Math.cos(b),f=Math.sin(b);
  let A=[x+c*(r-w),y+d*(r-w),z],B=[x+c*r,y+d*r,z],C=[x+e*r,y+f*r,z],D=[x+e*(r-w),y+f*(r-w),z];
  M.face(A,B,C,color,3);M.face(A,C,D,color,3)
 }
}

function drawWildlife12(g,dt=0){
 if(typeof wildlife12!=='function'||!g)return;
 const data=wildlife12(g);if(!data)return;
 const lod=zoom<.78?0:zoom<2.25?1:2,activeHarvest=new Set();
 for(const h of [g.hero,...(data.workers||[])])if(h?.wildAction?.kind==='harvest')activeHarvest.add(h.wildAction.target.id);
 for(let a of data.animals||[]){
  if(!a||a.spent===true&&!activeHarvest.has(a.id)||a.dead&&a.clip!=='fall'||!Number.isFinite(a.x+a.y)||!onScene(a.x,a.y,55))continue;
  if(zoom<.60&&(a.kind==='hare'||a.kind==='rabbit'))continue;
  const distance=typeof view3!=='undefined'&&view3.street?Math.hypot(a.x-view3.eye[0],a.y-view3.eye[1]):Infinity;
  const d=typeof graphics20!=='undefined'&&graphics20.actors===0?Math.min(1,lod):distance<85?3:distance<200?2:Math.min(lod,(view3.loadBudget22??1)<.7?1:2);
  animal3D12(a,d,d>=1&&typeof simAnimal22==='function'?simAnimal22(a,dt):null)
 }
 if(zoom<.79)return;
 for(let f of data.fish||[]){
  if(!f||!(f.stock>0)||!onScene(f.x,f.y,110))continue;
  const p=Number.isFinite(f.phase)?f.phase:0,num=lod===0?1:Math.min(lod===2?4:3,Math.max(1,Math.ceil(f.stock/(f.max||f.stock)*4)));
  for(let i=0;i<num;i++){
   const t=(p+i*.263+(f.id||0)*.17)%1,ang=t*Math.PI*2+i*2.39;
   const x=f.x+Math.cos(ang)*Math.min(22,7+i*5),y=f.y+Math.sin(ang)*(.66+i*.26)*18;
   // A fish spends most of the loop under the opaque water, then surfaces
   // through it in a short head-up flick. The wakes are genuine ground-space.
   const jump=Math.max(0,Math.sin(Math.PI*2*(t-.13)))**7,z=-6.9+jump*6.0;
   if(jump>.07)fish3D12(x,y,z,ang+Math.PI*.52,11+(i%2)*2,t,lod,(f.id||0)+i);
   const wave=((t+.72)%1),r=1.4+wave*13;
   if(wave<.68)ripple12(x,y,r,wave,0x8bb4ad,-3.65,9)
  }
 }
}
function wildlife3D(){if(typeof s!=='undefined')drawWildlife12(s)}

// Common pose contract for local hero, dedicated hunters/fishers and peers.
function wildPose12(h){
 const a=h?.wildAction;if(!a||!(a.duration>0))return null;
 const phase=Math.max(0,Math.min(1,a.time/a.duration));
 return {clip:a.kind==='fish'?'fish':a.kind==='harvest'?'butcher':'bowAttack',phase,weapon:a.kind==='fish'?'rod':a.kind==='harvest'?'knife':'bow'}
}
function fishPose12(t,side=1){
 const lift=Math.sin(Math.PI*t)**3*.17,cast=t<.25?Math.sin(t*Math.PI*4)*.23:0;
 return [side>0?.41:.65,side*.125,1.18+lift+cast]
}
function fishRodPoints12(t){
 const a=fishPose12(t,1),lift=Math.sin(Math.PI*t)**4,cast=t<.25?Math.sin(t*Math.PI*4):0;
 return [a,[.82,.115,a[2]+.38+.15*cast],[1.22,.1,a[2]+.63+.2*cast],[1.68,.09,a[2]+.70+.14*cast],[2.01,.08,a[2]+.70-.26*lift]]
}
// Called by actor3D after rendering the arms, while the actor's local
// M.base is still active, so the bent shaft stays in its hand.
function fishRod12(t){
 const pts=fishRodPoints12(Math.max(0,Math.min(1,t)));
 M.rod([.29,.125,pts[0][2]-.099],pts[0],.042,0x4e382a,.039,5);
 for(let i=1;i<pts.length;i++)M.rod(pts[i-1],pts[i],.029-(i-1)*.005,0x9c7a4d,.024-(i-1)*.005,5);
 M.gem(.50,.126,pts[0][2]+.035,.059,.048,.065,0x69594b,5)
}
function drawWildAction12(h,detail=1){
 const action=h?.wildAction,pose=wildPose12(h);
 if(!action||!pose||action.kind==='harvest'||!onScene(h.x,h.y,125))return;
 let target=action.target;if(!target||!Number.isFinite(target.x+target.y)){
  if(typeof wildlife12==='function'&&typeof s!=='undefined'){
   const data=wildlife12(s);target=(action.kind==='fish'?data.fish:data.animals).find(o=>o.id===action.target)
  }
 }
 if(!target||!Number.isFinite(target.x+target.y))return;
 const t=pose.phase,scale=h.size||16.5,z=groundZ(h.x,h.y)+(h.z||0),a=h.heading||0,c=Math.cos(a),d=Math.sin(a);
 const world=P=>[h.x+scale*(P[0]*c-P[1]*d),h.y+scale*(P[0]*d+P[1]*c),z+P[2]*scale];
 if(action.kind==='fish'){
  const tip=world(fishRodPoints12(t).at(-1)),end=[target.x,target.y,-3.46+.29*Math.sin(t*Math.PI*12)];
  if(t<.20){const f=Math.min(1,t/.20);end[0]=tip[0]+(end[0]-tip[0])*f;end[1]=tip[1]+(end[1]-tip[1])*f;end[2]=tip[2]+(end[2]-tip[2])*f+12*Math.sin(Math.PI*f)}
  if(t>.86){let f=(t-.86)/.14;end[0]+=(h.x-end[0])*f*.48;end[1]+=(h.y-end[1])*f*.48;end[2]+=f*11}
  M.base();
  if(detail){
   let prev=tip;for(let i=1;i<=7;i++){
    const f=i/7,p=[tip[0]+(end[0]-tip[0])*f,tip[1]+(end[1]-tip[1])*f,tip[2]+(end[2]-tip[2])*f-3.2*Math.sin(Math.PI*f)];
    M.rod(prev,p,.10,0xd7d1b9,.09,3);prev=p
   }
  }else M.rod(tip,end,.13,0xc4ccb5,.09,3);
  M.gem(end[0],end[1],end[2],.83,.83,1.19,0xd9b65d,5);
  if(t>=.19&&t<=.88){
   const q=(t*3.8)%1;ripple12(end[0],end[1],2+q*9,q,0xb2cfc6,-3.58,12)
  }
  if(t>.86){
   const q=(t-.86)/.14;fish3D12(end[0],end[1],end[2]-3,Math.atan2(h.y-end[1],h.x-end[0]),13,q,detail,4)
  }
 }else if(t>.58&&t<.89){
  // Projectile is rendered from the held bow toward the selected animal.
  // It is cosmetic; the authoritative sim alone applies any hunt result.
  const f=(t-.58)/.31,start=world([.62,-.10,1.51]),dest=[target.x,target.y,groundZ(target.x,target.y)+11];
  const P=p=>[start[0]+(dest[0]-start[0])*p,start[1]+(dest[1]-start[1])*p,start[2]+(dest[2]-start[2])*p+36*Math.sin(Math.PI*p)];
  M.base();const head=P(f),shaft=P(Math.max(0,f-.09));M.rod(shaft,head,.27,0x956438,.15,4);M.gem(...head,.39,.39,.44,0xced1c3,4)
 }
}
