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
  const graze=sim?.graze??Number(feed),mix=(a,b)=>a+(b-a)*graze;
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
  function faunPart23(part,anchor,tilt,coat,under,mark=0x55483f){
   if(detail<1||typeof assetLocal21!=='function'||typeof blenderFauna23==='undefined')return false;
   const C=Math.cos(tilt),S=Math.sin(tilt),mapper=(ink)=>{
    if(ink===0x9d8065)return coat;if(ink===0xc7b69e)return under;
    if(ink===0x6f5947)return tint(coat,.72);if(ink===0x8d735b)return tint(coat,.91);
    if(ink===0xae9174)return tint(coat,1.09);if(ink===0x53463d)return mark;return ink
   };
   const transform=p=>pose(shift(anchor,p[0]*C-p[2]*S,p[1],p[0]*S+p[2]*C));
   return assetLocal21('faun23_'+kind+'_'+part+'_'+(detail>=2?'h':'m'),transform,M.face,M.smoothFace,mapper)
  }
  function realHead21(name,head,tilt,coat,under){
   if(faunPart23('head',head,tilt,coat,under))return true;
   if(detail<2||typeof assetLocal21!=='function')return false;
   const C=Math.cos(tilt),S=Math.sin(tilt);
   return assetLocal21(name,p=>pose(shift(head,p[0]*C-p[2]*S,p[1],p[0]*S+p[2]*C)),M.face,M.smoothFace,(ink)=>ink===0x9d8065?coat:ink===0xc7b69e?under:ink)
  }
  // Variable-radius continuous neck; no exposed cylindrical neck seam.
  function neck23(A,B,width,c,belly,bulge=1){
   const dx=B[0]-A[0],dz=B[2]-A[2],l=Math.hypot(dx,dz)||1,C=dx/l,S=dz/l,N=detail>=2?10:detail?8:5;
   let prior=null;
   for(let i=0;i<=4;i++){
    const f=i/4,R=width*(1-.45*f+.13*Math.sin(f*tau*.5))*bulge,ring=[];
    const x=A[0]+dx*f,y=A[1]+(B[1]-A[1])*f,z=A[2]+dz*f;
    for(let j=0;j<N;j++){const w=j*tau/N;ring.push([x-S*R*.94*Math.sin(w),y+R*Math.cos(w)*.77,z+C*R*.94*Math.sin(w)])}
    if(prior)for(let j=0;j<N;j++){const k=(j+1)%N;quad(prior[j],prior[k],ring[k],ring[j],Math.sin((j+.5)*tau/N)<-.37?belly:c)}
    prior=ring
   }
  }
  function headPos23(H,pitch,x=0,y=0,z=0){const c=Math.cos(pitch),s=Math.sin(pitch);return shift(H,x*c-z*s,y,x*s+z*c)}
  function pupil(P,side,r=.043){
   gem(P,r,r*.44,r,0x1e1c18,detail?5:4);
   if(detail>=2)gem(shift(P,.009,.019*side,.012),r*.24,r*.13,r*.24,0xe1d7bd,4)
  }
  // Tapered leaf earpiece folds in the middle and uses a separate inner tint.
  function ear(A,B,side,width,c,inner){
   const mid=[A[0]+(B[0]-A[0])*.55,A[1]+(B[1]-A[1])*.55,A[2]+(B[2]-A[2])*.55];
   const L=shift(mid,-width,0,-width*.14),R=shift(mid,width,0,width*.10),rib=shift(mid,0,side*width*.30,.005);
   // Curved rim, inner concha and rear pinna thickness.
   face(A,L,rib,c);face(L,B,rib,tint(c,.90));face(B,R,rib,tint(c,.95));face(R,A,rib,c);
   if(detail){
    const back=shift(mid,0,-side*width*.13,-.01),IL=shift(L,width*.19,side*.011,.018),IR=shift(R,-width*.16,side*.011,-.008),IT=shift(B,0,side*.013,-width*.21),IA=shift(A,0,side*.013,width*.37);
    face(A,R,back,tint(c,.76));face(R,B,back,c);face(B,L,back,tint(c,.88));face(L,A,back,c);
    face(IA,IL,rib,inner);face(IL,IT,rib,tint(inner,.82));face(IT,IR,rib,inner);face(IR,IA,rib,tint(inner,.9))
   }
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
   const hip=[x,y,Z-.10*buckle*h],hoof=[x+(fore?.07:-.035)*h+dx+(fore?-.24:.23)*buckle*h,y*(1+.25*buckle),.065*h+lift+.18*buckle*h+tremor];
   if(!dead&&detail>0){
    const C=Math.cos(heading),S=Math.sin(heading),key=(fore?'f':'r')+(y>0?'l':'r');
    let X=a.x+(hoof[0]*C-hoof[1]*S)*scale,Y=a.y+(hoof[0]*S+hoof[1]*C)*scale;
    if(walk&&sim?.feet){
     const stance=((q%1)+1)%1<(run?.43:.68),prior=sim.feet[key];
     if(stance&&prior?.stance){
      const px=((prior.x-a.x)*C+(prior.y-a.y)*S)/scale,py=(-(prior.x-a.x)*S+(prior.y-a.y)*C)/scale;
      if(Math.abs(px-x)<.43*h&&Math.abs(py-y)<.17*h){hoof[0]=px;hoof[1]=py;X=prior.x;Y=prior.y}
     }
     sim.feet[key]={x:X,y:Y,stance}
    }
    hoof[2]+=cl((groundZ(X,Y)-z)/scale,-.18,.22)
   }
   const joint=hinge(hip,hoof,Math.hypot(Z-.04*h,dx)*.53,fore?-.64:.88);
   const fet=[joint[0]+(hoof[0]-joint[0])*.72,y,joint[2]+(hoof[2]-joint[2])*.73];
   bone(hip,joint,(fore?.084:.114)*h,coat,.055*h);
   if(detail&&!fore)gem(shift(hip,-.02,0,-.045),.13*h,.095*h,.16*h,coat);
   bone(joint,detail?fet:hoof,.058*h,low,.041*h);
   if(detail)bone(fet,hoof,.042*h,low,.04*h);
   if(kind==='wolf'){
    gem(shift(hoof,.035*h,0,-.025*h),.092*h,.070*h,.048*h,low,detail?6:4);
    if(detail>=2)for(let j=-1;j<=1;j++){gem(shift(hoof,.099*h,j*.036*h,-.034*h),.025*h,.026*h,.020*h,low,4);bone(shift(hoof,.111*h,j*.036*h,-.035*h),shift(hoof,.129*h,j*.036*h,-.04*h),.009*h,dark,.003*h,3)}
   }else if(detail){
    for(let j of [-1,1])gem(shift(hoof,.041*h,j*.027*h,-.020*h),.076*h,.024*h,.048*h,dark,5);
   }else gem(shift(hoof,.032*h,0,-.023*h),.08*h,.05*h,.052*h,dark,4);
   if(boar&&detail>=2)face(shift(hoof,.07*h,0,-.04*h),shift(hoof,.10*h,0,-.025*h),shift(hoof,.03*h,0,.035*h),0xc0ae98)
  }
  function tail(A,B,c,r){
   const mid=shift(A,(B[0]-A[0])*.46,(B[1]-A[1])*.46,(B[2]-A[2])*.46);
   bone(A,mid,r,c,r*.66);bone(mid,B,r*.66,c,.012)
  }
  if(kind==='deer'){
   const tan=[0xa57442,0x956238,0xb88953,0xc19a64][seed%4],warm=tint(tan,.85),cream=0xddd0aa,dark=0x372e27,body=1.0+bob-(run?.045:0);
   if(!faunPart23('body',[0,0,body],walk?.035*nod:0,tan,cream)){shell([-.05,0,body],.71,.254,.313,tan,cream,walk?.035*nod:0);
   shell([.46,0,body+.055],.36,.227,.296,warm,cream,.18);
   shell([-.48,0,body-.023],.34,.23,.28,tan,cream)}
   if(detail)gem([-.68,0,body+.05],.11,.17,.19,cream,6);
   for(let side of [-1,1])for(let end of [-1,1])leg(end*.48,side*.159,body-.05,end>0,tan,tint(tan,.8),dark,1,false);
   let neckTop,head,pitch;
   neckTop=[mix(.63,.78),0,mix(body+.39,.72)+.035*nod];head=[mix(.79,1.05),.021*nod,mix(body+.56,.43)+.035*nod];
   pitch=mix(run?-.18:.20,-.84);neck23([.41,0,body+.09],neckTop,.22,warm,cream);neck23(neckTop,head,.133,warm,cream,.90);
   const detailed=realHead21('deerhead',head,pitch,tan,cream);
   if(!detailed)shell(head,.249,.136,.169,tan,cream,pitch);
   const muzzle=[head[0]+.235*Math.cos(pitch),head[1],head[2]+.235*Math.sin(pitch)-.028];
   if(!detailed)shell(muzzle,.155,.094,.091,tint(tan,1.08),cream,pitch,detail?8:6);
   if(!detailed)gem(shift(muzzle,.12*Math.cos(pitch),0,.12*Math.sin(pitch)),.064,.074,.057,dark,5);
   for(let side of [-1,1]){
    if(!detailed)pupil(shift(head,.073,.122*side,.044),side,.042);
    ear(headPos23(head,pitch,-.13,side*.079,.105),headPos23(head,pitch,-.225+tailWave*.10,side*(.242+.02*nod),.30),side,.079,tan,0xb58d68);
    // About half the adult herd has branched antlers. The silhouette and
    // number of tines differ with the animal's fixed seed.
    if(seed%3!==0){
     const A=headPos23(head,pitch,-.054,side*.058,.139),B=headPos23(head,pitch,-.14,side*.17,.375),C=headPos23(head,pitch,-.29,side*.29,.61);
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
   if(!faunPart23('body',[0,0,body],walk?.028*nod:0,coat,tint(coat,.82))){shell([.04,0,body],.68,.285,.34,coat,tint(coat,.82),-.09);
   shell([.35,0,body+.10],.44,.292,.39,tint(coat,.88),coat,.20);
   shell([-.40,0,body-.02],.37,.238,.254,coat)}
   for(let side of [-1,1])for(let end of [-1,1])leg(end*.39,side*.182,body-.05,end>0,coat,tint(coat,.79),dark,.67,true);
   const pitch=mix(.015,-.25),head=[.65,0,body+mix(.019,-.15)+.023*nod],snout=headPos23(head,pitch,.30,0,-.113);
   const detailed=realHead21('boarhead',head,pitch,coat,skin);
   if(!detailed)shell(head,.32,.204,.243,coat,tint(coat,.91),-.30);
   if(!detailed)shell(snout,.245,.127,.117,tint(coat,.85),skin,-.14,detail?8:6);
   if(!detailed)gem(shift(snout,.204,0,-.027),.059,.132,.085,0x75564f,detail?7:5);
   if(detail&&!detailed)for(let side of [-1,1])gem(shift(snout,.249,side*.055,-.024),.014,.025,.02,dark,4);
   for(let side of [-1,1]){
    if(!detailed)pupil(shift(head,.128,.17*side,.057),side,.043);
    ear(headPos23(head,pitch,-.101,.103*side,.145),headPos23(head,pitch,-.19,side*.238,.333+.018*nod),side,.085,coat,0x9d745d);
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
   if(!faunPart23('body',[0,0,body],walk?-.12*Math.sin(t*tau):0,fur,belly)){shell([-.04,0,body],.38,.163,.204,fur,belly,walk?-.12*Math.sin(t*tau):0);
   shell([-.24,0,body-.011],.22,.18,.218,fur)}
   const pitch=mix(.06,-.23),head=[.26,0,body+.087-.07*graze],muzzle=headPos23(head,pitch,.15,0,-.035);
   const detailed=realHead21('harehead',head,pitch,fur,belly);
   if(!detailed)shell(head,.185,.133,.153,fur,tint(fur,1.10),.06);
   if(!detailed)shell(muzzle,.089,.086,.071,belly,belly);
   if(!detailed)gem(shift(muzzle,.076,0,.007),.035,.044,.028,0x6e5146,5);
   for(let side of [-1,1]){
    const root=headPos23(head,pitch,-.07,side*.066,.104),earEnd=headPos23(head,pitch,-.10-(run?.17:0)+.046*nod,side*.128,.46-(run?.065:0));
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
  // Farm livestock use the same foot plant, body inertia, grazing, and tail
  // system as wildlife. Their world placement is decorative only.
  if(['sheep','cow','pig','goat'].includes(kind)){
   const isCow=kind==='cow',isPig=kind==='pig',isSheep=kind==='sheep',fur=isCow?[0xab8a6a,0xa19b89,0x96633f][seed%3]:isPig?[0xc28e7d,0xba927e,0x8c695a][seed%3]:isSheep?[0xc6c1ad,0xbab6a2,0x9e9686][seed%3]:[0xae9d80,0xb59973,0x7e6953][seed%3],under=isPig?0xd4a898:isCow?0xd2c4ac:0xdad0bd,dark=0x443b34;
   const body=(isCow?.91:isPig?.56:isSheep?.64:.73)+bob,sx=isCow?.81:isPig?.65:isSheep?.62:.66,wide=isCow?.35:isPig?.28:isSheep?.32:.23,high=isCow?.40:isPig?.31:isSheep?.35:.28;
   if(!faunPart23('body',[0,0,body],walk?.025*nod:0,fur,under,isCow?0x574034:0x68523b))shell([0,0,body],sx,wide,high,fur,under);
   const legH=isCow?.94:isPig?.54:isSheep?.62:.77,span=isCow?.61:isPig?.41:isSheep?.43:.46;
   for(let side of [-1,1])for(let end of [-1,1])leg(end*span,side*wide*.63,body-.06,end>0,isSheep?tint(fur,.7):fur,tint(fur,.77),dark,legH,isPig);
   const head=[mix(sx*.92,sx+.36),.018*nod,mix(body+(isPig?.035:isCow?.26:.23),isCow?.49:isPig?.35:.27)+.025*nod];
   const pitch=mix(isPig?-.04:.12,isCow?-.72:isPig?-.33:-.56),nbase=[sx*.63,0,body+.055];
   neck23(nbase,head,isCow?.24:isPig?.18:isSheep?.17:.15,fur,under);
   const detailed=faunPart23('head',head,pitch,fur,under,isCow?0x574034:0x66523e);
   const headScale=isCow?.21:isPig?.17:.13;
   if(!detailed){shell(head,headScale*1.48,headScale,headScale*1.08,fur,under,pitch);shell(headPos23(head,pitch,headScale*1.5,0,-headScale*.3),headScale*.65,headScale*.6,headScale*.55,under,under,pitch)}
   const earSide=isCow?.18:isPig?.14:.11;
   for(let side of [-1,1]){
    if(!detailed)pupil(headPos23(head,pitch,.055,side*headScale*.96,.052),side,.026);
    ear(headPos23(head,pitch,-.07,side*earSide,.10),headPos23(head,pitch,isPig?.025:-.17,side*(earSide+(isCow?.16:.11)),isPig?.23:.14+.018*nod),side,isCow?.098:isPig?.09:.055,fur,0xb29483);
    if(kind==='goat'||(isCow&&seed%3!==1)){
     const A=headPos23(head,pitch,-.07,side*.065,.13),B=headPos23(head,pitch,isCow?-.14:-.20,side*(isCow?.24:.14),isCow?.19:.30),C=headPos23(head,pitch,isCow?.015:-.34,side*(isCow?.30:.15),isCow?.29:.41);
     bone(A,B,isCow?.056:.033,0xbca990,.025,6);bone(B,C,.025,0xd4c2a0,.004,5);
    }
   }
   if(kind==='goat')tail(headPos23(head,pitch,.17,0,-.10),headPos23(head,pitch,.10,0,-.30-.018*nod),tint(fur,.69),.050);
   if(isCow){
    const A=[-sx,0,body+.17],B=[-sx-.16,tailWave*.32,body-.08],C=[-sx-.15,tailWave*.74,body-.52];bone(A,B,.038,fur,.025,5);bone(B,C,.025,fur,.019,5);gem(C,.046,.048,.09,dark,5);
    if(detail&&seed%3===0)gem([-.28,0,body-.37],.18,.137,.092,0xba8c7b,6)
   }else if(isPig){
    const A=[-sx,0,body+.07],B=[-sx-.10,tailWave*.28,body+.12],C=[-sx-.14,.03+tailWave*.30,body+.23],D=[-sx-.055,.06+tailWave*.24,body+.24];bone(A,B,.029,fur,.022,5);bone(B,C,.022,fur,.017,5);bone(C,D,.017,fur,.010,5)
   }else tail([-sx,0,body+.10],[-sx-.16,tailWave*.25,body+(isSheep?.02:.22)],fur,.054);
   return
  }
  // Grey wolf: low long torso, angled hocks, a thick ruff and pointed ears.
  const coat=[0x82786c,0x716d67,0x9a9382,0x5f605c][seed%4],belly=0xc0b7a5,back=tint(coat,.78),dark=0x403b37,body=.72+bob;
  if(!faunPart23('body',[0,0,body],walk?.06*nod:0,coat,belly)){shell([-.035,0,body],.65,.226,.28,coat,belly,walk?.06*nod:0);
  shell([.38,0,body+.03],.34,.25,.285,back,belly,.25);
  shell([-.43,0,body-.04],.31,.224,.23,coat,belly)}
  for(let side of [-1,1])for(let end of [-1,1])leg(end*.42,side*.143,body-.07,end>0,coat,tint(coat,.75),dark,.76,false);
  const neckHead=[.63+.11*graze,0,body+mix(.25,-.27)+.025*nod],head=shift(neckHead,.146,0,.072),pitch=mix(.08,-.37);
  neck23([.33,0,body+.075],neckHead,.24,back,belly);
  shell(neckHead,.20,.193,.21,coat,belly,.3);
  const detailed=realHead21('wolfhead',head,pitch,coat,belly);
  if(!detailed)shell(head,.26,.16,.18,coat,belly,pitch);
  const muzzle=headPos23(head,pitch,.23,0,-.048);
  if(!detailed)shell(muzzle,.202,.106,.101,belly,belly,-.08,detail?8:6);
  if(!detailed)gem(shift(muzzle,.158,0,-.016),.065,.079,.06,0x272723,5);
  for(let side of [-1,1]){
   if(!detailed)pupil(shift(head,.092,side*.145,.053),side,.04);
   ear(headPos23(head,pitch,-.103,side*.088,.126),headPos23(head,pitch,-.124,side*.161,.344+.018*nod),side,.091,back,0x9a8276);
   if(detail>=2){face(shift(neckHead,-.23,side*.15,.058),shift(neckHead,.14,side*.23,.07),shift(neckHead,-.13,side*.26,-.19),tint(coat,.83));if(run)gem(shift(muzzle,.06,side*.054,-.092),.069,.035,.025,0xa85954,4)}
  }
  const A=[-.58,0,body+.11],B=[-.83,tailWave*.25,body+.055],C=[-1.02,tailWave*.6,body-(run?-.04:.12)];
  bone(A,B,.118,coat,.096,detail?6:4);bone(B,C,.10,back,.025,detail?6:4);
 }
 return model
})();
function animal3D12(animal,detail=1,sim=null){faunArt12(animal,detail,sim)}
// Render-only blend and contact states. Keep them outside host/world state;
// every new snapshot is free to alter wildlife without stale world writes.
const faunaMemory23=new WeakMap();
function wildlifeVisual23(a,dt,detail){
 let m=faunaMemory23.get(a);
 if(!m){m={graze:Number(a.clip==='feed'),feet:{},x:a.x,y:a.y};faunaMemory23.set(a,m)}
 const target=Number(a.clip==='feed'),step=Math.max(0,Math.min(.12,dt||0));
 m.graze=Number.isFinite(a.graze23)?a.graze23:m.graze+(target-m.graze)*(1-Math.exp(-step*5.4));
 if(!(a.clip==='walk'||a.clip==='run')||Math.hypot(a.x-m.x,a.y-m.y)>40)m.feet={};
 m.x=a.x;m.y=a.y;
 const sim=detail>=1&&typeof simAnimal22==='function'?simAnimal22(a,dt):null;
 return {...sim,graze:m.graze,feet:m.feet}
}
// Render-only domestic stock, placed in safe, open farm margins; no inventory,
// simulation, hunting targets, save state, or road navigation changes.
let farmStockCache23={world:null,revision:null,stamp:null,check:-Infinity,groups:[]};
function livestockPlan23(g){
 const revision=typeof landRevision==='undefined'?g.sites.length:landRevision,now=typeof performance!=='undefined'?performance.now():Date.now();
 const same=farmStockCache23.world===g&&farmStockCache23.revision===revision;
 if(same&&now-farmStockCache23.check<500)return farmStockCache23.groups;
 const stamp=[revision,g.day,(g.sites||[]).map(b=>[b.id,b.k,b.x,b.y,b.rot,b.lv,!!b.build,!!b.breaking].join('.')).join(','),typeof roadStamp12==='function'?roadStamp12(g):''].join('/');
 if(same&&stamp===farmStockCache23.stamp){farmStockCache23.check=now;return farmStockCache23.groups}
 const groups=[],occupied=[],kinds=['sheep','cow','pig','goat'];
 const fields=typeof fieldQuery==='function'?fieldQuery:null,props=typeof propsLayout23==='function'?propsLayout23(g):[];
 const propIndex=typeof propsIndex23==='function'?propsIndex23():null;
 if(propIndex)for(const p of props)propIndex.add(p.bounds);
 const sites=typeof spatial==='function'?spatial(g.sites):null;
 for(const b of g.sites){
  if(b.k!=='farm'||b.build||b.breaking)continue;
  for(const [j,kind] of [kinds[(b.id|0)%4],kinds[((b.id|0)+1)%4]].entries()){
   const scale=kind==='cow'?24:kind==='sheep'?18:kind==='goat'?17:18,groupRadius=kind==='cow'?27:23;
   for(let candidate of [[-78,4],[78,4],[-56,-47],[57,-47],[0,-77],[0,76],[-55,49],[55,49]]){
    const q=typeof plotOffset13==='function'?plotOffset13(b,...candidate):{x:b.x+candidate[0],y:b.y+candidate[1]},safe=groupRadius+4;
    if(typeof borderland!=='undefined'&&(q.x<borderland.left+safe||q.x>borderland.right-safe||q.y<borderland.top+safe||q.y>borderland.bottom-safe))continue;
    if(typeof wet==='function'&&[q,[q.x+safe,q.y],[q.x-safe,q.y],[q.x,q.y+safe],[q.x,q.y-safe]].some(p=>wet(p.x??p[0],p.y??p[1])))continue;
    if(typeof roadClear12==='function'&&roadClear12(g,q.x,q.y,safe))continue;
    if((sites?sites(q.x,q.y,120,120):g.sites||[]).some(o=>o.id!==b.id&&Math.hypot(q.x-o.x,q.y-o.y)<safe+(o.k==='hall'||o.k==='towncentre'?78:34)))continue;
    if((g.forts||[]).some(f=>typeof wallGap==='function'&&wallGap(q,f)<safe))continue;
    if(typeof poolQuery22==='function'&&poolQuery22(q.x,q.y,safe+90,safe+90).some(o=>Math.hypot(o.x-q.x,o.y-q.y)<safe+o.radius))continue;
    if(propIndex?propIndex.hit({l:q.x-safe,r:q.x+safe,t:q.y-safe,b:q.y+safe}):props.some(p=>q.x+safe>p.bounds.l&&q.x-safe<p.bounds.r&&q.y+safe>p.bounds.t&&q.y-safe<p.bounds.b))continue;
    if(fields&&fields(q.x,q.y,safe+80,safe+80).some(f=>Math.hypot(q.x-f.x,q.y-f.y)<safe+72*f.z))continue;
    if(occupied.some(p=>Math.hypot(q.x-p.x,q.y-p.y)<safe+p.r))continue;
    if(typeof treeQuery==='function'&&treeQuery(q.x,q.y,safe,safe).some(o=>Math.hypot(q.x-o.x,q.y-o.y)<safe))continue;
    occupied.push({...q,r:groupRadius});
    groups.push({x:q.x,y:q.y,r:kind==='cow'?9:8,angle:(b.id*1.319+j*2.7)%6.283,a:{id:b.id*4+j+1110,kind,size:scale,clip:'feed',phase:0,x:q.x,y:q.y,heading:0}});
    break
   }
  }
 }
 farmStockCache23={world:g,revision,stamp,check:now,groups};return groups
}
function drawLivestock23(g,dt=0){
 if(!g?.sites)return;
 let near=0;
 for(const p of livestockPlan23(g)){
  if(!onScene(p.x,p.y,57))continue;
  const t=(typeof animClock==='number'?animClock:g.clock||0)+p.a.id*.83,loop=Math.floor(t/13),local=t-loop*13,u=Math.min(1,local/7),progress=u*u*(3-2*u);
  const angle=p.angle+progress*Math.PI*2;
  let a=p.a;a.x=p.x+p.r*Math.cos(angle);a.y=p.y+p.r*Math.sin(angle);a.heading=angle+Math.PI*.5;
  a.clip=local<7?'walk':'feed';
  // Loop locomotion phase derives from distance, not an unrelated clock.
  a.phase=a.clip==='walk'?((loop+progress)*p.r*2*Math.PI/(a.size*.70))%1:(local*.46)%1;
  a.graze23=a.clip==='feed'?Math.min(1,(local-7)*1.2,(13-local)*1.2):0;
  const zoomed=typeof perspective13==='function'&&perspective13(),distance=zoomed?Math.hypot(p.x-view3.eye[0],p.y-view3.eye[1]):Infinity;
  const high=near<8&&((zoomed&&distance<125)||zoom>2.2);
  const d=high&&((view3.loadBudget22??1)>.78)?2:zoom>.85?1:0;
  if(d===2)near++;
  animal3D12(a,d,wildlifeVisual23(a,dt,d))
 }
}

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
 const lod=zoom<.78?0:zoom<2.25?1:2,activeHarvest=new Set();let highWild23=0;
 for(const h of [g.hero,...(data.workers||[])])if(h?.wildAction?.kind==='harvest')activeHarvest.add(h.wildAction.target.id);
 for(let a of data.animals||[]){
  if(!a||a.spent===true&&!activeHarvest.has(a.id)||a.dead&&a.clip!=='fall'||!Number.isFinite(a.x+a.y)||!onScene(a.x,a.y,55))continue;
  if(zoom<.60&&(a.kind==='hare'||a.kind==='rabbit'))continue;
  const distance=typeof view3!=='undefined'&&view3.street?Math.hypot(a.x-view3.eye[0],a.y-view3.eye[1]):Infinity;
  let d=typeof graphics20!=='undefined'&&graphics20.actors===0?Math.min(1,lod):distance<85?3:distance<200?2:Math.min(lod,(view3.loadBudget22??1)<.7?1:2);
  if(d>=2&&highWild23++>=8)d=1;
  animal3D12(a,d,wildlifeVisual23(a,dt,d))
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
