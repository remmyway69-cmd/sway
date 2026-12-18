'use strict';
// Original eight-facing sprites from Art/motion.cpp. All pivots are on the ground,
// never on a changing sprite bound. Five camera angles plus three reflections.
const rigs={},heroClips={idle:[0,6],walk:[6,24],run:[30,24],jump:[54,6],attack:[60,18],loot:[78,18]},
 folkClips={idle:[0,6],walk:[6,18],attack:[24,12],stun:[36,6],fall:[42,12]};
for(const key of ['sovereign','charger','pikes','bows','axes','redbows','redaxes','wright','porter']){
 const img=new Image();img.onload=()=>rigs[key]=img;img.src=key+'.webp?v=9'
}
function facing(angle){
 let dir=Math.round(angle*4/Math.PI),mirror=Math.abs(dir)>2;
 return [2+(mirror?Math.sign(dir)*4-dir:dir),mirror]
}
function pose(c,kind,x,y,angle,size,clip,t){
 const sheet=rigs[kind];if(!sheet)return false;
 const hero=kind==='sovereign'||kind==='charger',tile=hero?184:92;
 let [start,length]=(hero?heroClips:folkClips)[clip];
 let [row,mirror]=facing(angle);
 let i=row*(hero?(kind==='charger'?60:96):(kind==='wright'||kind==='porter'?36:54))
   +start+clamp(Math.floor(t*length),0,length-1);
 let u=size/(hero?43:20);
 c.save();c.translate(x,y);if(mirror)c.scale(-1,1);
 c.drawImage(sheet,i%12*tile,Math.floor(i/12)*tile,tile,tile,-tile*u*.5,-(hero?138:58)*u,tile*u,tile*u);
 c.restore();return true
}
let animClock=0,squads=new Map(),detached=[],effects=[],heroAct=null,finishAt=0,impactTime=-1;
function resetMotion(){
 animClock=finishAt=0;impactTime=-1;squads.clear();detached=[];effects=[];heroAct=null;
 let h=s.hero;
 if(!s.caches){
  let dx=h.x>2*W-22||wet(h.x+18,h.y)?-18:18;
  s.caches=s.battle?[]:[{x:h.x+dx,y:h.y,spoils:false}]
 }
 if(!h.z){h.stepping=false;h.vx=h.vy=0}
 for(let u of [...s.army,...s.foes])companyRig(u)
}
function headingTo(a,b){return Math.atan2((b.y-a.y)/.64,b.x-a.x)}
function soundAt(x,y,kind){
 if(!audio||muted||animClock-impactTime<.095||Math.abs(x-cam.x)>sx/(2*zoom)+100||Math.abs(y-cam.y)>sy/(2*zoom)+100)return;
 impactTime=animClock;
 if(kind==='wood'){tone(126,.125,.09,'triangle');tone(289,.054,.04,'triangle')}
 else if(kind==='crash'){tone(62,.6,.116,'triangle');tone(117,.27,.051,'sawtooth',.063)}
 else if(kind==='coins'){tone(864,.37,.04);tone(1150,.36,.03,'sine',.083)}
 else if(kind==='step'){footfall('step',s.hero)}
 else{tone(117,.14,.056,'triangle');tone(719,.19,.03,'triangle');tone(1130,.14,.013)}
 if(!soundState.ready||kind==='coins'||kind==='step')return;
 const b=audio.createBufferSource(),f=audio.createBiquadFilter(),v=audio.createGain(),t=audio.currentTime;
 b.buffer=soundState.noise;f.type='bandpass';f.frequency.value=kind==='crash'?260:kind==='wood'?660:2470;
 let dur=kind==='crash'?.75:kind==='swish'?.22:.118;
 v.gain.value=.26*volume;v.gain.exponentialRampToValueAtTime(.0001,t+dur);
 b.connect(f);f.connect(v);v.connect(audio.destination);b.start(t,.5,dur)
}
function burst(x,y,kind='steel',delay=0,text=''){
 effects.push({x,y,kind,t:animClock+delay,text,duration:kind==='crash'?3.6:kind==='step'?.34:1.12})
}
function companyRig(a,count=a.n){
 if(!squads.has(a))squads.set(a,{fighters:[],until:-1});
 const r=squads.get(a);
 while(r.fighters.length<count){
  const j=r.fighters.length,slot=formation(a,j,count,null);
  r.fighters.push({...slot,index:j,phase:(j*.618+a.id*.57)%1,heading:a.red?Math.PI:0,
   kind:(a.red&&a.type!=='Pikes'?'red':'')+a.type.toLowerCase(),size:14+(j%3)*.58,
   stagger:(j*17%11)/62,hit:-5,strike:-5})
 }
 return r
}
function formation(a,j,count,target){
 const line=a.shape==='Line',square=a.shape==='Square',
  cols=Math.min(count,Math.ceil(Math.sqrt(count*(line?4:square?1:1.55)))),
  rank=Math.floor(j/cols),width=Math.min(cols,count-rank*cols);
 // Ranks face the opposing line. Both lead ranks close to weapon distance.
 let side=(j%cols-(width-1)*.5)*14,front=((Math.ceil(count/cols)-1)*.5-rank)*13;
 if(!target)return {x:a.x+(a.red?-front:front),y:a.y+side*.84};
 let angle=headingTo(a,target),dx=Math.cos(angle),dy=Math.sin(angle);
 let gap=Math.hypot(target.x-a.x,(target.y-a.y)/.64);
 let meet=target.type==='Bows'?gap-24:gap*.5;
 front=clamp(meet-(a.type==='Pikes'?15:11),0,70)-rank*12;
 return {x:a.x+dx*front-dy*side,y:a.y+.64*(dy*front+dx*side)}
}
function combatFX(a,b,n){
 const hero=a===s.hero,ranged=a.type==='Bows'||a.k==='tower',
  hitAt=animClock+(hero?0:ranged?.65:.33),victims=b===keep?[]:companyRig(b,b.n+n).fighters;
 const source=hero||a.k?null:companyRig(a);
 if(source){
  source.until=animClock+(ranged?1.55:1.03);source.target=b;
  for(const [j,f] of source.fighters.entries()){
   const victim=victims[j%victims.length]||b;
   f.strike=animClock+f.stagger;f.aim=headingTo(f,victim);
  }
 }
 if(ranged){
  const archers=source?source.fighters:[a];
  for(let j=0;j<Math.min(9,archers.length);j++){
   const shooter=archers[j],v=victims[j%victims.length]||b;
   effects.push({kind:'arrow',x:shooter.x,y:shooter.y-(a.k?67:17),tx:v.x,ty:v.y-13,
    t:animClock+.285+(shooter.stagger||0),duration:.365})
  }
 }
 // The simulation resolves one company exchange per tick. Retain casualties
 // through contact and knockdown without adding them back to the army.
 victims.forEach((f,i)=>f.index=i);
 victims.sort((p,q)=>dist(p,a)-dist(q,a));
 for(let j=0;j<n;j++){
  const f=victims.shift();f.fall=hitAt+f.stagger;f.heading=headingTo(f,a);detached.push(f)
 }
 for(let j=0;j<Math.min(victims.length,hero?1:4);j++)victims[j].hit=hitAt+victims[j].stagger;
 // Sorting for damage must not scramble all surviving formation slots.
 victims.sort((p,q)=>p.index-q.index);
 const struck=n?detached[detached.length-n]:victims[0]||b;
 burst(struck.x,struck.y-12,b===keep?'wood':'steel',hitAt-animClock,b===keep?'−6 hall':n?'−'+n:'Hit');
 if(b===keep&&!s.hall)burst(keep.x,keep.y,'crash',.36);
 if(!hero&&source&&!ranged)for(let j=1;j<Math.min(5,victims.length);j++)
  burst(victims[j].x,victims[j].y-14,'steel',hitAt-animClock+victims[j].stagger);
}
function march(dt){
 let active=new Set([...s.army,...s.foes]);
 for(let a of squads.keys())if(!active.has(a))squads.delete(a);
 for(let a of active){
  const group=companyRig(a),target=group.until>animClock?group.target:null;
  let meet=target&&a.type!=='Bows'?target:null;
  if(!meet&&a.type!=='Bows'){
   // Start closing the last few steps before the first exchange.
   let radius=101;
   for(const e of a.red?s.army:s.foes)if(dist(a,e)<radius){meet=e;radius=dist(a,e)}
  }
  for(let [j,f] of group.fighters.entries()){
   f.index=j;
   let goal=formation(a,j,group.fighters.length,meet);
   let d=dist(f,goal),v=(1-Math.exp(-dt*19));
   let k=Math.min(v,dt*(meet?88:64)/(d||1)),dx=(goal.x-f.x)*k,dy=(goal.y-f.y)*k;
   // Ignore subpixel drift after reaching the assigned place.
   const swing=animClock-f.strike;
   if(d<.18||(swing>=0&&swing<.623)||(animClock>=f.hit&&animClock<f.hit+.29)){dx=dy=0}
   f.x+=dx;f.y+=dy;
   plantFeet(f,dx,dy,f.size);
   if(!f.stepping&&target)f.heading=headingTo(f,target)
  }
 }
 detached=detached.filter(f=>animClock<f.fall+5);
}
function drawRanks(c,inside){
 let all=[...detached];
 for(const [a,g] of squads)if(inside(a))all.push(...g.fighters);
 for(const f of all.sort((a,b)=>a.y-b.y)){
  if(!inside(f))continue;
  let elapsed=animClock-f.strike,stun=animClock-f.hit,fallen=animClock-f.fall;
  let angle=f.heading,clip=f.stepping?'walk':'idle',phase=f.stepping?f.phase:(animClock*.55+f.phase)%1;
  if(fallen>=0){clip='fall';phase=fallen/.59}
  else if(stun>=0&&stun<.29&&!(elapsed>0&&elapsed<.39)){clip='stun';phase=stun/.29}
  else if(elapsed>=0&&elapsed<.623){clip='attack';phase=elapsed/.623;angle=f.aim}
  shade(f.x+2,f.y,fallen>.32?33:18,7,fallen>=0?.36:.7);
  if(fallen>3.9)c.globalAlpha=clamp((5-fallen)/1.1,0,1);
  if(!pose(c,f.kind,f.x,f.y,angle,f.size,clip,phase))
   figure(f.x,f.y,f.kind.startsWith('red')?'#ad2921':'#237884',true,f.stepping,f.index||0);
  c.globalAlpha=1
 }
}
function drawWalker(c,o){
 let kind=o.i%3?'wright':'porter';
 shade(o.x+2,o.y,15,7,.65);
 if(!pose(c,kind,o.x,o.y,o.heading??Math.PI*.25,12.8,o.stepping?'walk':'idle',
  o.stepping?o.phase:(animClock*.53+o.i*.31)%1))figure(o.x,o.y,'#923b2d',false,o.stepping,o.i)
}

function nearbyChest(h){
 return s.caches.filter(b=>dist(b,h)<31).sort((a,b)=>dist(a,h)-dist(b,h))[0]
}
function startAction(kind,aim){
 const h=s.hero;
 if(!exploring||paused||heroAct||h.z||h.vz||modal)return;
 const chest=kind==='loot'?nearbyChest(h):null,post=kind==='loot'&&!chest?waypostAt(h):null;
 if(kind==='loot'&&!chest&&(!post||h.visited.includes(post.id))){
  note(post?post.name+' is open for construction.':'Move beside a chest or waystation.');return
 }
 if(kind==='attack'&&h.energy<10){note('Rest to regain stamina.');return}
 if(kind==='attack'){
  h.energy-=10;
  if(!aim)aim=s.foes.filter(b=>dist(b,h)<74).sort((a,b)=>dist(a,h)-dist(b,h))[0];
  soundAt(h.x,h.y,'swish')
 }
 h.mounted=false;h.vx=h.vy=0;h.stepping=false;
 let target=chest||post||aim;
 if(target)h.heading=headingTo(h,target);
 heroAct={kind,chest,post,time:0,duration:kind==='loot'?1.18:.706,resolved:false}
}
function actionTick(dt){
 const a=heroAct,h=s.hero;if(!a)return;
 a.time+=dt;
 if(!a.resolved&&a.time>=a.duration*.54){
  a.resolved=true;
  if(a.kind==='attack'){
   let closest=Infinity;
   for(let g of s.foes){
    if(dist(h,g)>74)continue;
    // Aim against the displayed front rank, not an empty space at the banner.
    for(let f of companyRig(g).fighters){
     let d=Math.hypot(f.x-h.x,(f.y-h.y)/.64);
     if(d<=50&&d<closest&&Math.cos(headingTo(h,f)-(h.heading||0))>.29){closest=d;s.swordTarget=g.id}
    }
   }
  }else if(a.chest&&s.caches.includes(a.chest)){
   const reward=a.chest.spoils?{gold:8,gear:2}:{gold:6};
   change(s,reward);s.caches.splice(s.caches.indexOf(a.chest),1);
   log(s,'Salvaged · '+costs(reward));burst(a.chest.x,a.chest.y-6,'coins',0,'+ '+costs(reward));
   refresh(true);save('auto')
  }else if(a.post){
   const fail=visitPost(s);
   if(fail)note(fail);
   else{refresh(true);note(a.post.story+' '+costs(a.post.reward));save('auto');chime()}
  }
 }
 if(a.time>=a.duration)heroAct=null
}
function drawCoffer(c,b,t){
 c.save();c.translate(b.x,b.y);
 let a=heroAct?.chest===b?heroAct.time/heroAct.duration:0,open=clamp((a-.34)*6,0,1);
 if(a>.83)c.globalAlpha=(1-a)/.17;
 oval(c,1,0,12,4,'#28180880');
 path(c,[[-8,-8],[-5,-11],[9,-11],[9,-3],[6,0],[-8,0]],'#4a2314');
 c.fillStyle='#984620';c.fillRect(-7,-7,13,6);
 for(let i of [-6,3]){c.fillStyle='#d39b48';c.fillRect(i,-7,1.35,7)}
 if(open)oval(c,0,-8,6,2.3,'#ffdc63');
 c.save();c.translate(0,-10);c.rotate(open*-.23);
 let rise=open*5;
 path(c,[[-8,3-rise],[-7,-1-rise],[-5,-3-rise],[8,-3-rise],[9,-1-rise],[6,3-rise]],'#b46a2f');
 line(c,-8,3-rise,6,3-rise,'#f4c766',1.2);
 for(let i of [-6,3])line(c,i,2-rise,i+2,-3-rise,'#ffd881',1.5);
 c.fillStyle='#ffd262';c.fillRect(-2,2-rise,3,3);c.restore();
 if(!a){
  let y=-22+Math.sin(t*4)*1.5;
  path(c,[[-3,y],[0,y-5],[3,y],[0,y+4]],'#734329');
  path(c,[[-2,y],[0,y-4],[2,y],[0,y+3]],'#ffdf66')
 }
 c.restore()
}
function drawLord(c,h){
 const m=h.mounted,u=h.heading??0,ground=h.y-h.z;
 let clip='idle',phase=(animClock*.56)%1;
 if(heroAct){clip=heroAct.kind;phase=heroAct.time/heroAct.duration}
 else if(h.z>0){clip='jump';phase=clamp(.5-.5*h.vz/(m?71:58),0,1)}
 else if(h.stepping){clip=h.running?'run':'walk';phase=h.phase}
 let w=m?22:12;
 shade(h.x+2,h.y,w*2.6,w*.82,.75-h.z*.018);
 c.save();c.translate(h.x,h.y);c.beginPath();c.ellipse(0,0,w,w*.44,0,0,Math.PI*2);
 c.strokeStyle='#ffdc90c0';c.lineWidth=exploring?.74:1.4;c.stroke();c.restore();
 if(!pose(c,m?'charger':'sovereign',h.x,ground,u,23,clip,phase)){
  if(riders.length)cut(c,riders[m?5:1],h.x,ground,m?46:32,.98,h.face<0);
  else figure(h.x,ground,'#21565e',false,h.stepping,2)
 }
 if(clip==='attack'&&phase>.29&&phase<.76){
  c.save();c.translate(h.x,ground-16);c.scale(1,.64);c.rotate(u);
  const f=(phase-.29)/.47;
  c.globalAlpha=.75*Math.sin(f*Math.PI);
  c.strokeStyle='#fff5c1';c.lineWidth=1.45;c.beginPath();c.arc(0,0,43,-1.12+1.5*f,-.97+2.35*f);c.stroke();
  c.restore()
 }
 if(!exploring||!heroAct){
  c.save();c.translate(h.x,ground-(m?55:43));path(c,[[-5,-4],[0,-10],[5,-4],[0,2]],'#573217');path(c,[[-4,-4],[0,-9],[4,-4],[0,1]],'#ffdb82');c.restore()
 }
}
function drawWork(c,o,w,t){
 const demo=!!o.breaking,total=demo?2.4:o.k==='home'?3.2:5.5;
 let time=total-(demo?o.breaking:o.build),u=clamp(time/total,0,1),p=demo?1-clamp((u-.39)*1.84,0,1):u;
 let h=w*scales[o.skin],l=Math.min(w*.235,58),floor=16;
 c.save();c.translate(o.x,o.y);
 path(c,[[-l-7,floor-5],[-l*.56,-27],[l+11,-10],[l-4,floor+6]],'#765239b0');
 // Raise the sill and posts first, followed by diagonal braces and the roof truss.
 function beam(x,y,a,b,k,thick=4){
  let v=clamp((p-k)*6,0,1);if(!v)return;
  let x1=x+(a-x)*v,y1=y+(b-y)*v;
  line(c,x,y,x1,y1,'#503420',thick+1.7);
  line(c,x,y-1,x1,y1-1,'#b87a40',thick);line(c,x,y-2,x1,y1-2,'#dfab6d',.92)
 }
 beam(-l,floor,l,floor,0);
 for(let j=-1;j<=1;j++)beam(j*l,floor,j*l,-h*.37,.041+(j+1)*.062);
 beam(-l,floor,0,-h*.37,.22,3);beam(l,floor,0,-h*.37,.29,3);
 beam(-l,-h*.37,l,-h*.37,.29);
 for(let r of [-1,1])beam(l*r,-h*.37,0,-h*.683,.38);
 c.save();let edge=h*(.206-1.18*clamp((p-.27)/.71,0,1));
 c.beginPath();c.rect(-w*.6,edge,1.2*w,1.5*h);c.clip();model(c,o.skin,0,0,w);c.restore();
 if(p<.875){
  for(let i=0;i<3;i++)beam(-l-10,17-i*4,-l+17,17-i*4,0,3.2);
  for(let i of [-1,1])beam(l*i,18,l*i,-h*.54,.14);
  beam(-l-5,-h*.245,l+5,-h*.245,.35,3);
 }
 if(demo||o.staff){
  for(let side of [-1,1]){
   let x=side*(l+18),phase=(time/.716+(side<0?.45:0))%1;
   if(demo&&u>.65)continue;
   oval(c,x,19,11,3,'#321d165e');
   pose(c,side<0?'wright':'porter',x,19,side<0?0:Math.PI,15,'attack',phase)
  }
 }
 const label=demo?'Dismantling':!o.staff?'No workers':u<.26?'Foundation':u<.56?'Framing':u<.82?'Walls':'Roofing';
 let top=-h*.80-24;
 c.fillStyle='#241c14ed';c.fillRect(-45,top,90,22);c.textAlign='center';c.font='bold 11px Georgia';c.fillStyle='#f9e1ba';c.fillText(label,0,top+13);
 c.fillStyle=demo?'#f08658':'#f6c96d';c.fillRect(-42,top+16,84*u,3);
 c.restore()
}
function workTick(dt){
 for(let o of s.sites){
  if(!o.breaking&&!(o.build&&o.staff))continue;
  const demo=!!o.breaking,time=demo?2.4-o.breaking:(o.k==='home'?3.2:5.5)-o.build;
  if(demo&&time<1.4&&time+dt>=1.4)burst(o.x,o.y,'crash');
  if(!demo&&o.build<=dt+.000001)burst(o.x,o.y+19,'wood',0,'Complete');
  if(demo&&time>1.55)continue;
  for(let side of [-1,1]){
   let t=time/.716+(side<0?.45:0)-.55;
   if(Math.floor(t+dt/.716)>Math.floor(t))
    burst(o.x+side*Math.min(bxSize(o)*.235,58),o.y+12,'wood')
  }
 }
}
function animate(dt){
 animClock+=dt;march(dt);
 effects=effects.filter(e=>{
  if(!e.played&&animClock>=e.t){e.played=true;if(e.kind!=='arrow')soundAt(e.x,e.y,e.kind)}
  return animClock-e.t<e.duration
 })
}
function drawEffects(c){
 for(let e of effects){
  const t=animClock-e.t;if(t<0)continue;
  let u=t/e.duration,x=e.x,y=e.y,k=e.kind;
  c.save();c.translate(x,y);
  if(k==='arrow'){
   function along(v){return [(e.tx-x)*v,(e.ty-y)*v-88*v*(1-v)]}
   let [a,b]=along(u),[p,q]=along(Math.max(u-.095,0));
   line(c,p,q,a,b,'#502917',1.63);line(c,p,q,(p+a)*.5,(q+b)*.5,'#ffefd0',1.16);oval(c,a,b,1.32,1.32,'#f7d6a0')
  }else if(k==='step'){
   c.globalAlpha=(1-u)*.37;oval(c,-2-u*2,-4*u,2+3*u,1+1.6*u,s.weather==='Snow'?'#fff':'#ecd095');
  }else if(k==='crash'){
   let R=rng(7751);c.globalAlpha=clamp((1-u)*3,0,1);
   for(let i=0;i<46;i++){
    let v=R()*2-1,flight=.57+.46*R(),d=Math.min(t,flight);
    let dx=v*(22+52*d),dy=R()*40-17-(1-d/flight)*(26+R()*42+88*d);
    c.save();c.translate(dx,dy);c.rotate(2*v+d*6*v);
    let length=i%4===0?32:6+R()*7;
    c.fillStyle=i%4===0?'#653a22':'#716050';c.fillRect(-length/2,-2,length,6);
    c.fillStyle=i%4===0?'#c48242':'#b29d87';c.fillRect(-length/2,-2,length,2);c.restore()
   }
   for(let i=0;i<24;i++){
    c.globalAlpha=.42*clamp(1-t/1.58,0,1);
    oval(c,(R()-.5)*(79+127*t),6-R()*(47+68*t),11+t*18,9+t*17,i%3?'#dfc7a4':'#836247')
   }
  }else{
   let coins=k==='coins',wood=k==='wood',v=t/(coins?.79:wood?.39:.26);
   if(v<1)for(let i=0;i<8;i++){
    let a=i*4.831,r=v*(8+i*1.31),dx=Math.cos(a)*r,dy=Math.sin(a)*r*.75;
    c.globalAlpha=1-v*v;
    if(coins)oval(c,dx,dy-98*v*(1-v),1+Math.abs(Math.cos(i+v*9)),2.4,'#ffd945');
    else if(wood){c.fillStyle=i%2?'#d99956':'#fbde9d';c.fillRect(dx,dy-31*v*(1-v),2.7,1.5)}
    else line(c,dx*.36,dy*.36,dx,dy,i%2?'#fffde0':'#ffb654',1.28)
   }
   if(e.text){
    c.globalAlpha=clamp((1-u)*4,0,1);c.font='bold '+(coins?12:15)+'px Georgia';c.textAlign='center';
    c.shadowColor='#210f07';c.shadowBlur=4;c.lineWidth=2.3;c.strokeStyle='#352013';
    c.strokeText(e.text,0,-31-u*27);c.fillStyle=coins?'#ffe783':'#fff3d6';c.fillText(e.text,0,-31-u*27)
   }
  }
  c.restore()
 }
}
