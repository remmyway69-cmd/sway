'use strict';
// Articulated characters. Local units are metres. X points down the stride,
// Y towards the sword hand, Z up. The origin sits between planted feet.
function actor3D(kind,x,y,z,angle,size,clip,t,detail,seed=0,role='',weapon='sword'){
 M.base(x,y,z,angle,size);
 const {sin,cos,PI,sqrt}=Math, tau=PI*2;
 const horse=kind==='charger',royal=horse||kind==='sovereign',
       worker=kind==='wright'||kind==='porter',bow=kind.endsWith('bows')||royal&&weapon==='bow',
       pike=kind.endsWith('pikes')||royal&&weapon==='spear',heavy=royal&&weapon==='axe',enemy=kind.startsWith('red');
 const close=detail>1,near=detail>0,n=close?6:near?4:3;
 seed=Math.abs(seed|0);
 // Stable appearance. Separate rolls keep e.g. red hair independent of
 // complexion. The same resident has the same coat, face and hat on every shift.
 const code=(Math.imul(0x9e3779b9,seed+1)^Math.imul(0x7feb352d,seed+177))>>>0;
 const pick=(off,n)=>((code>>>off)^Math.imul(seed+off,227))>>>0;
 const hairStyle=pick(7)%7,faceShape=pick(3)%5,age=pick(13)%5;
 const style=seed%4,royalDye=[0x087178,0x23466e,0xaa3727,0x476132][style],
  royalCape=[0x981e36,0x333d59,0x392722,0x6a4f31][style],
  royalTrim=[0xf7b64a,0xe1e8dc,0xe8b85b,0xd8ae75][style],
  royalPlate=[0x94aebb,0xb0babe,0x727c7d,0x8a9b86][style];
 const headgear=royal?0:(pick(11)%5),clothStyle=pick(9)%4,blazon=pick(17)%4;
 const duty=String(role).toLowerCase();
 const smith=worker&&(/smith|armourer|mason/.test(duty)),
       field=worker&&(/reaper|miller|forester|baker|herbalist/.test(duty)),
       priest=worker&&(/almoner/.test(duty)),courier=worker&&(/trader|courier|keeper|lookout/.test(duty)),
       builder=worker&&(/carpenter/.test(duty));
 const breadth=royal?1.04:worker?.88+(pick(6)%9)*.028:.91+(pick(6)%7)*.032,
  stature=royal?1.03:worker?.94+(pick(12)%8)*.014:.95+(pick(12)%6)*.018,
  cheek=[.136,.151,.157,.143,.161][faceShape],jaw=[.092,.111,.11,.123,.1][faceShape],
  skin=[0xe6aa76,0xbf7448,0xd59262,0x975436,0xc08058,0xf0b889,0xa66547,0xd5a378][pick(4)%8],
  hair=age===4?0x817769:[0x37211c,0x804128,0x452b20,0x97603c,0xcc9957,0x282024,0x574130][pick(8)%7],
  civilianDye=[0xb6512c,0x566932,0xd29136,0x36556a,0x414164,0x8a3946,0x608176,0x865f35,0xadad8d,0x74475b,0x3a6f57][pick(18)%11],
  dye=royal?royalDye:worker?(smith?0x73726d:priest?0x6b5141:builder?0x85573e:civilianDye):
          enemy?[0x802421,0xa64124,0x8b2327,0x8b5437,0x762e2a][pick(10)%5]:
          [0x0e6584,0x154d86,0x1e749c,0x175d6b][pick(10)%4],
  leather=0x522c20,boot=worker?0x47362a:0x362221,
  steel=royal?royalPlate:enemy?0x7d888b:0x94aebb,mail=0x495663,edge=0xe4ebea,
  oak=0x905026,linen=0xe6d4ac,gold=royal?royalTrim:0xf7b64a,trim=royal?gold:worker?linen:enemy?0xa98a51:0xd99a42;
 const darken=(c,f)=>(Math.round((c>>16)*f)<<16)|(Math.round((c>>8&255)*f)<<8)|Math.round((c&255)*f);
 const beard=!royal&&age!==0&&(seed%4===1||seed%6===3||age===4);
 const hat=priest?'hood':field&&duty!=='forester'?'straw':smith?'cap':duty==='forester'?'fur':builder?'cap':
         courier?(seed%2?'hood':'cap'):['bare','cap','straw','hood','bare'][headgear];
 const run=clip==='run',carry=clip==='carry',walk=clip==='walk'||run||carry,
       dead=clip==='fall',harvest=clip==='harvest',chop=clip==='chop',
       attack=['attack','spearAttack','bowAttack','axeAttack'].includes(clip)||chop||clip==='hammer',working=worker&&attack,
       loot=clip==='loot'||harvest;
 t=Math.max(0,Math.min(1,t||0));
 const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
 const arc=(a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
 const wave=u=>sin(tau*u);
 const leap=clip==='jump'?sin(PI*t):0,bend=loot?arc(0,.40,.98):0,
       recovery=loot?arc(.52,.73,.99):0,wind=attack?(royal&&bow?arc(.03,.54,.65):heavy?arc(.01,.4,.59):arc(.01,.33,.55)):0,
       strike=attack?(royal&&bow?arc(.57,.65,.99):heavy?arc(.39,.58,.99):arc(.32,.55,.99)):0,focus=bow&&attack?(royal?arc(0,.48,.98):arc(0,.33,.96)):0,
       recoil=clip==='stun'?arc(0,.23,1):dead?arc(0,.28,.78):0,
       crash=dead?ease((t-.08)/.74):0;
 const add=(p,a=0,b=0,c=0)=>[p[0]+a,p[1]+b,p[2]+c];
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
 function contact(q,duty,metres,lift){
  q-=Math.floor(q);
  const u=Math.max(0,(q-duty)/(1-duty)),h=sin(PI*u);
  return [metres*(.5*duty-q+ease(u)),lift*h*h]
 }
 const roll=crash*1.55,rc=cos(roll),rs=sin(roll);
 function root(p){
  if(!dead)return p;
  return [p[0]*rc-p[2]*rs,p[1],Math.max(.073,p[0]*rs+p[2]*rc+.182*rs+.086*arc(.8,.89,1))]
 }
 function bone(a,b,r,color,end=r,sides=n){M.rod(root(a),root(b),r,color,end,sides)}
 function oval(p,a,b,c,color,sides=n){
  const v=root(p);M.gem(v[0],v[1],v[2],a,b,c,color,sides)
 }
 function flat(p,q,r,col){M.face(root(p),root(q),root(r),col)}
 function quad(p,q,r,s,col){flat(p,q,r,col);flat(r,s,p,col)}
 const breath=walk?0:.014*wave(t),sway=walk?.034*wave(t):0;
 const bounce=walk?(run?.088:.051)*cos(tau*2*(t-(run?.405:.27))):0;
 let hip=[.135*strike-.073*wind-.125*recoil,sway,.935+.21*(stature-1)+(walk?bounce-.071:0)-.424*bend-.073*strike-.088*recoil];
 let reins;
 if(horse){
  const rise=walk?.064*wave(t*(run?1:2)):breath;
  const body=[0,0,1.235+rise],bay=[0x934425,0x575655,0x684237,0x865a37][style],mane=[0x321e1b,0x2d2f36,0x241a1b,0x463021][style];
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
 const neck=add(hip,(run?.179:walk?.067:0)+.154*strike-.091*wind+.32*bend-.176*recoil+.153*leap,0,.57*stature+breath-.216*bend-.062*strike-.063*leap);
 const crown=add(neck,.033+.049*bend,0,.199-.035*bend);
 // Foot placement is evaluated before solving the knee, never by bobbing
 // a standing model. Plant the trailing knee for a search or harvest.
 for(let side=-1;side<=1;side+=2){
  const thigh=add(hip,0,.118*side*breadth,0);
  const [a,b]=walk?contact(t+(side<0?.5:0),run?.36:.573,run?2.66:1.52,run?.36:.174):[.079*side,0];
  const ankle=horse?add(hip,-.026,.409*side,-.67):
   [a+side*(.123*bend+.201*strike+.061*wind)+(side*.29-.118)*leap-(side<0?.146*bend:0),
    side*(.12+.13*crash),.092+b+(.33+.063*side)*leap+crash*.139];
  const knee=hinge(thigh,ankle,1,side*(horse?.69:.49*bend),0,.442);
  bone(thigh,knee,.107*breadth,worker?darken(leather,.86):mail,.083*breadth);bone(knee,ankle,.098*breadth,boot,.067);
  if(near)oval(add(ankle,.058,0,-.029),.155,.087,.071,boot);
  if(close){
   if(worker)bone(mix(knee,ankle,.65),mix(knee,ankle,.72),.080,clothStyle===2?linen:leather,.081);
   oval(knee,.101*breadth,.097,.102,worker?darken(oak,.8):steel);
   bone(knee,mix(knee,ankle,.531),.097,worker?oak:steel,.082);
   bone(mix(knee,ankle,.5),mix(knee,ankle,.591),.087,trim,.082);
   oval(add(ankle,.137,0,-.04),.084,.085,.054,worker?leather:mail);
   if(horse)bone(add(ankle,0,0,-.064),add(hip,0,.3*side,0),.018,trim)
  }
 }
 const waist=mix(hip,neck,.261),chest=mix(hip,neck,.69);
 bone(add(hip,0,0,-.136),neck,.232*breadth,dye,.216*breadth,close?7:near?5:4);
 if(near){
  // Broad shoulders flow into a defined waist with an articulated belt.
  oval(add(chest,-.026),.175,.255*breadth,.252,worker?dye:darken(steel,.8),close?7:5);
  if(!worker)bone(add(hip,.012,0,-.129),add(waist,0,0,-.03),.248*breadth,dye,.193*breadth,6);
  if(worker&&(smith||builder))bone(add(waist,-.025,0,-.025),add(hip,.035,0,-.16),.235*breadth,leather,.258*breadth,5)
 }
 if(near){
  bone(add(waist,0,0,-.047),add(waist,0,0,.032),.244*breadth,leather);
  bone(add(hip,0,0,-.138),add(hip,0,0,-.096),.245*breadth,worker?darken(dye,.78):trim);
 }
 if(close){
  oval(add(waist,.241*breadth),.028,.058,.043,trim,5);
  if(worker)oval(add(waist,-.067,.235*breadth,-.073),.105,.071,.129,oak,5);
  else oval(add(waist,-.067,.235*breadth,-.073),.112,.061,.113,steel,5);
  if(!worker){
   oval(neck,.235,.264*breadth,.087,royal?royalCape:mail,6);
   let emblem=add(chest,.219);
   // Breastplate with shoulder seams and raised edging. The lord carries
   // a sun over a river, echoed by the gold and cream on his shield.
   const cowl=add(neck,.16,0,-.15);
   const left=add(cowl,-.01,-.17*breadth),right=add(cowl,-.01,.17*breadth);
   flat(add(emblem,.035,0,.14),left,add(emblem,.037,0,-.14),dye);
   flat(add(emblem,.037,0,-.14),right,add(emblem,.035,0,.14),darken(dye,.82));
   if(royal){
    if(style===0){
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
  }else{
   const apron=smith||builder?leather:field||clothStyle===0?linen:darken(dye,.66);
   let l=add(waist,.218,-.154*breadth),r=add(waist,.218,.154*breadth),
    b=add(hip,.247,.172*breadth,-.193),a=add(hip,.247,-.172*breadth,-.193);
   quad(l,r,b,a,apron);
   if(smith||builder||courier){
    // Shoulder strap across the chest and a buckled tool pouch.
    bone(add(neck,.182,.17*breadth,-.075),add(waist,.229,-.182*breadth),.026,leather,.023,4);
    if(smith||builder){
     quad(add(chest,.204,-.135,.102),add(chest,.215,.135,.102),r,l,apron);
     bone(add(waist,.236,-.06,-.049),add(waist,.24,.095,-.049),.026,oak,.018,4)
    }
   }else if(hat==='hood'||priest){
    oval(add(neck,-.064,0,-.02),.225,.28*breadth,.102,darken(dye,.7),5);
    bone(add(chest,.192,.11,.13),add(chest,.218,-.1,-.03),.026,trim,.02,4)
   }
   if(courier||duty==='herbalist'){
    oval(add(waist,-.05,-.255,-.04),.151,.105,.162,leather,5);
    bone(add(waist,-.043,-.344,.012),add(waist,-.043,-.345,-.033),.027,trim,.022,4)
   }
  }
 }
 if((royal&&near||close&&!bow&&!worker)&&!dead){
  const cape=royal?royalCape:enemy?0x7e2318:[0x1b4161,0x264455,0x4e5c57,0x24384f][blazon];
  const back=add(neck,-.173),count=close?5:2;
  const cloth=(i,v)=>add(back,-.04-(.138+(run?.585:walk?.31:.063)+.29*leap+.048*wave(.38*i+t))*v,
    (i/count-.5)*(.387+.241*v)+sway*v,-v*((horse?.45:.808)-(run?.2:0)-.251*bend+.048*wave(t+i*.19)));
  for(let i=0;i<count;i++){
   quad(cloth(i,0),cloth(i+1,0),cloth(i+1,.94),cloth(i,.94),i%2?cape:darken(cape,.81));
   if(close)quad(cloth(i,.94),cloth(i+1,.94),cloth(i+1,1),cloth(i,1),trim)
  }
 }
 // Unique faces and historically styled silhouettes. Heads are built in 3D,
 // including the rear and side views. Only small features use the closest LOD.
 oval(crown,.161,cheek,.174*stature,near||worker?skin:steel,close?8:4);
 if(worker){
  const forehead=add(crown,-.049,0,.029);
  if(hat==='straw'){
   bone(add(crown,0,0,.102),add(crown,0,0,.133),.278,age%2?0xb58c4f:0xc9a360,.275,near?8:5);
   oval(add(crown,-.02,0,.172),.152,.154,.096,0xdcc17f,near?7:4);
   if(close)bone(add(crown,0,0,.143),add(crown,0,0,.174),.155,darken(dye,.8),.153,8)
  }else if(hat==='cap'){
   oval(add(crown,-.022,0,.109),.186,.184,.153,smith?0x4e433a:darken(dye,.87),near?6:4);
   if(near)bone(add(crown,0,0,.072),add(crown,0,0,.106),.192,smith?leather:dye,.189,7);
   if(close&&hairStyle%2)oval(add(crown,-.04,0,.263),.035,.03,.038,trim,4)
  }else if(hat==='hood'||hat==='fur'){
   oval(add(crown,-.096,0,.035),.176,.207,.197,hat==='fur'?0x7b664f:darken(dye,.65),near?7:4);
   if(near)oval(add(crown,-.055,0,-.144),.184,.222,.074,hat==='fur'?0x8d795e:darken(dye,.8),6);
   if(close)for(let sign of [-1,1])bone(add(crown,.079,sign*.16,.113),add(crown,.01,sign*.194,-.125),.028,hat==='fur'?0xa38b70:dye,.03,4)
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
  if(close){
   // Jaw, cheek contours, nose ridge, ears, brows and tiny colored eyes.
   oval(add(crown,.071,0,-.096),.115,jaw,.093,skin,6);
   oval(add(crown,.160,0,-.016),.036+.009*(faceShape%2),.025+.006*(faceShape%3),.044,skin,5);
   for(let side of [-1,1]){
    let brow=.055+faceShape*.002;
    if(hat!=='hood'&&hat!=='fur')oval(add(crown,-.014,side*(cheek+.011),-.017),.029,.022,.048,skin,4);
    const eye=add(crown,.149,side*brow,.027);
    oval(eye,.012,.025,.012,0xf0e1cf,4);
    oval(add(eye,.01,-side*.002,0),.011,.012,.009,[0x25231c,0x465943,0x354a5b,0x685135][pick(2)%4],4);
    bone(add(eye,.002,-.016,.017),add(eye,-.005,.016,.019+side*.002),.007,hair,.007,3);
    if(age===4)bone(add(crown,.116,side*.091,-.016),add(crown,.105,side*.085,-.045),.006,darken(skin,.76),.005,3)
   }
   bone(add(crown,.161,-.036,-.072),add(crown,.161,.036,-.072),.008,darken(skin,.63),.008,4);
   if(beard){
    if(age>1)oval(add(crown,.087,0,-.136),.087,jaw*.94,age===4?.127:.099,hair,6);
    for(let side of [-1,1])bone(add(crown,.158,side*.016,-.055),add(crown,.142,side*.065,-.062),.013,hair,.008,4);
   }else if(hairStyle===5){
    for(let side of [-1,1])oval(add(crown,-.01,side*(cheek+.023),-.064),.012,.017,.019,trim,4)
   }
  }
 }else if(near){
  // Helmet shapes vary from open kettle hats and nasal guards to conical
  // bascinets. Units stay identifiable by the tabard and shield heraldry.
  if(royal){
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
  if(close&&!royal){
   for(let side of [-1,1]){
    oval(add(crown,.151,side*.054,.007),.018,.033,.015,0x272320,4);
    if(headgear===1||headgear===4)bone(add(crown,.099,side*.123,.026),add(crown,.066,side*.158,-.13),.039,mail,.052,5)
   }
   if(beard)oval(add(crown,.112,0,-.121),.062,.104,.081,hair,5)
  }
 }else if(royal)oval(add(crown,-.05,0,.14),style===3?.23:.14,.15,.115,steel,4);
 // Grip positions lead each stroke. The elbows bend away from the torso.
 let grip,off;
 const pitch=pike?(royal?1.19-.74*wind-1.20*strike:1.29-.943*wind-1.287*strike):heavy?1.02+1.72*wind-1.93*strike:working?1.245+1.034*wind-1.68*strike:1.049+1.394*wind-1.392*strike;
 function reach(side){
  const arm=walk?-cos(tau*(t+(run?.07:-.037)))*side:0;
  const shoulder=add(neck,arm*.064+side*(strike-wind)*.091,.236*side*breadth,-.055);
  let fist=add(shoulder,.107+.234*arm,.066*side,-.564+Math.abs(arm)*.125);
  if(run)fist=add(fist,.122,0,.211+.099*arm);
  if(!worker)fist=add(fist,side<0&&!bow?.175:.122,0,.20);
  if(leap)fist=add(fist,-.21*leap,.26*side*leap,.329*leap);
  if(royal&&pike&&attack){
   const ready=add(neck,-.16,.163*side,-.27),
         finish=add(neck,side>0?.603:.31,.135*side,-.23);
   fist=mix(mix(fist,ready,wind),finish,strike);
  }else if(royal&&heavy&&attack){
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
  if(clip==='wave'&&side>0)fist=mix(fist,add(neck,.133,.365+.168*wave(2*t),.453),arc(0,.22,1));
  if(carry)fist=add(chest,.342,.186*side,-.238);
  if(recoil||dead)fist=add(fist,.22*recoil,(.254*recoil+.191*crash)*side,(.19+.236*side)*recoil);
  if(horse)fist=add(reins,0,.132*side);
  // Pole and axe are really held in two hands. The support fist rides the
  // same shaft (with a separate elbow IK solve), not an imaginary shield.
  if(side<0&&royal&&!horse&&!loot&&(pike||heavy)){
   const right=reach(1).fist,gap=pike?.34:.25;
   fist=add(right,cos(pitch)*gap,-.018,sin(pitch)*gap);
  }
  return {fist,shoulder}
 }
 for(let side=-1;side<=1;side+=2){
  const {fist,shoulder}=reach(side);
  if(near){
   const elbow=hinge(shoulder,fist,-.731,.414*side,-.657,.323);
   bone(shoulder,elbow,.108*breadth,dye,.078*breadth);
   bone(elbow,fist,.082*breadth,worker?(clothStyle%2?linen:skin):steel,.058);
   if(close){
    oval(shoulder,.137*breadth,.137*breadth,.132,worker?dye:steel,close?7:4);
    if(!worker&&(royal||blazon===0)){
     let a=add(shoulder,-.08,side*.09,.035),b=add(shoulder,.115,side*.08,-.03);
     bone(a,b,.036,trim,.033,4)
    }
    oval(elbow,.084,.084,.084,worker?dye:mail);
    bone(mix(elbow,fist,.574),fist,.079,leather,.068);
    oval(fist,.078,.071,.077,worker?skin:boot)
   }
  }else bone(shoulder,fist,.108,dye,.061);
  if(side>0)grip=fist;else off=fist
 }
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
  if(close){
   bone(add(hip,-.193,.186),add(neck,-.302,.113,.047),.096,leather,.114);
   for(let j=0;j<3;j++)bone(add(neck,-.3,.08+j*.036),add(neck,-.35,.063+j*.063,.217-j*.019),.018,linen)
  }
  return
 }
 if(near&&!worker&&!(royal&&(pike||heavy))){
  // Curved heater shield with a point, raised brass edging and painted pale.
  const boss=add(off,.121,-.126,.049);
  if(close){
   const point=(a,b,d=0)=>add(boss,a*.75+d*.66,a*.66-d*.75,b);
   const panel=[[-.298,.295],[.298,.295],[.278,-.105],[0,-.445],[-.278,-.105]];
   for(let j=0;j<5;j++){
    let a=panel[j],b=panel[(j+1)%5];
    flat(point(0,0,.103),point(...a),point(...b),dye);
    bone(point(...a),point(...b),.021,trim)
   }
   if(royal){
    if(style===0){
     for(let k=0;k<8;k++){
      let u=tau*k/8;
      let a=point(Math.sin(u)*.175,Math.cos(u)*.175+.07,.095),
       b=point(Math.sin(u+.19)*.093,Math.cos(u+.19)*.093+.07,.117),
       c=point(Math.sin(u-.19)*.093,Math.cos(u-.19)*.093+.07,.117);
      flat(a,b,c,gold)
     }
     bone(point(-.167,-.22,.055),point(.167,-.22,.055),.027,linen,.024,4)
    }else if(style===1){
     for(let side of [-1,1]){
      const b=point(.05*side,-.194,.11),c=point(.093*side,.042,.115);
      bone(b,c,.036,trim,.022,4);bone(c,point(.192*side,.229,.04),.022,trim,.011,4);
      bone(c,point(.035*side,.257,.04),.021,trim,.011,4)
     }
    }else if(style===2){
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
   oval(point(0,royal?.07:0,.135),.081,.081,.083,gold,close?6:4)
  }else bone(boss,add(boss,.051,-.058),.316,trim,.281,5)
 }
 const c=cos(pitch),s=sin(pitch);
 function tool(v,w=0,b=0){return add(grip,c*v-s*w,b,s*v+c*w)}
 if(pike&&royal){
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
