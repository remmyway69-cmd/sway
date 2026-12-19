'use strict';
// World assembly and command picking share the same orthographic projection.
const heraldry=['River Crown','Stag of Iron','Ember Guard','Ashwood Warden'];
let crossWall=false,prevFollow=null,turnTo=-.29,tiltTo=.827,pitchIndex=0,badges=[],lastDraw='',alerts=0;
function clearTrees(x,y,r){
 for(let o of treeQuery(x,y,r,r))if(dist({x,y},o)<r){
  treeFalls.push({o,z:groundZ(o.x,o.y),t:animClock,dir:Math.atan2(o.y-y,o.x-x)})
 }
}
function unpin3(){
 if(follow&&prevFollow){cam.z=prevFollow.z;tiltTo=prevFollow.pitch;confine()}
 follow=prevFollow=null;el('inspect').hidden=true
}
function pin3(o){
 if(!o)return;
 endWalk();openPanel('');
 if(!follow)prevFollow={z:cam.z,pitch:tiltTo};
 follow=o;
 if(!o.unit&&!o.trade&&!Number.isFinite(o.i))center(o,Math.max(cam.z,2.1));
 else{tiltTo=.595;center(o,4.2)}
 updateInspector()
}
function closeUp(o){return o===follow||o===s.hero&&exploring}
function streetMode13(on){
 const v=view3,mode=on===true?1:Number(on)||0,old=v.firstPerson20?2:v.street?1:0;
 v.street=mode>0&&exploring;v.firstPerson20=v.street&&mode===2;v.eyeReady20=false;v.boom20=undefined;
 v.vista=false;const vb=el('vista13');if(vb)vb.classList.remove('active');
 if(v.street){
  const h=s.hero;
  if(!old)turnTo=v.yaw=Number.isFinite(h.heading)?-Math.PI*.5-h.heading:-Math.PI*.5;
  tiltTo=v.pitch=v.firstPerson20?.015:.13;center(h,4.3)
 }else{
  tiltTo=v.pitch=.827;pitchIndex=0;if(exploring)center(s.hero,4.3)
 }
 const b=el('street13');if(b){b.classList.toggle('active',v.street);b.textContent=v.firstPerson20?'First person · V':v.street?'Third person · V':'Overhead · V'}
 document.body.classList.toggle('street13',v.street);document.body.classList.toggle('firstPerson20',v.firstPerson20);
 const lock=el('look20');if(lock)lock.hidden=!v.firstPerson20;if(!v.firstPerson20&&document.pointerLockElement&&document.exitPointerLock)document.exitPointerLock();
 lastDraw='';orient()
}
function cycleCamera20(){streetMode13(view3.firstPerson20?0:view3.street?2:1)}
function vistaMode13(){
 if(exploring)endWalk();unpin3();view3.vista=!view3.vista;view3.street=false;
 tiltTo=view3.pitch=view3.vista?.35:.827;pitchIndex=0;
 el('vista13')?.classList.toggle('active',view3.vista);
 if(view3.vista)cam.z=Math.max(.85,Math.min(cam.z,1.7));confine();orient();lastDraw=''
}
function skyDome13(){
 if(!perspective13()||view3.software)return;
 const [x,y,z]=view3.eye,R=9580;
 const point=(a,b)=>[x+R*Math.cos(b)*Math.cos(a),y+R*Math.cos(b)*Math.sin(a),z+R*Math.sin(b)];
 M.base();
 for(let i=0;i<32;i++)for(let j=0;j<9;j++){
  const a=i*Math.PI/16,A=(i+1)*Math.PI/16,b=-.34+j*.215,B=b+.215;
  const p=point(a,b),q=point(A,b),r=point(A,B),t=point(a,B);
  M.face(p,q,r,0x759ec1,15);M.face(p,r,t,0x759ec1,15)
 }
}
function nearDetail13(o,defaultDetail){
 if(!perspective13())return defaultDetail;
 const v=view3,d=Math.hypot(o.x-v.eye[0],o.y-v.eye[1],groundZ(o.x,o.y)-v.eye[2]);
 return v.vista?(d<360?2:d<780?Math.min(1,defaultDetail):0):d<180?2:d<390?1:0
}
function camera3(dt){
 let v=view3;v.cameraDt20=dt;
 v.yaw+=(turnTo-v.yaw)*(1-Math.exp(-dt*14));v.pitch+=(tiltTo-v.pitch)*(1-Math.exp(-dt*10));
 if(Math.abs(v.yaw-turnTo)<.0004)v.yaw=turnTo;
 if(Math.abs(v.pitch-tiltTo)<.0004)v.pitch=tiltTo;
 if(follow){
  if(works[follow.kind]?!s.forts?.includes(follow):follow.unit?!squads.get(follow.unit)?.fighters.includes(follow):!walkers.includes(follow))unpin3();
  if(follow){
   let k=1-Math.exp(-dt*11);cam.x+=(follow.x-12*v.sin-cam.x)*k;cam.y+=(follow.y-12*v.cos-cam.y)*k;confine()
  }
 }
 confine();orient()
}
function begin3(){
 follow=prevFollow=null;view3.street=false;view3.firstPerson20=false;view3.eyeReady20=false;view3.vista=false;el('vista13')?.classList.remove('active');document.body.classList.remove('street13');const streetButton=el('street13');if(streetButton){streetButton.classList.remove('active');streetButton.textContent='Overhead · V'};turnTo=view3.yaw=-.29;tiltTo=view3.pitch=.827;pitchIndex=0;
 s.hero.style=Number.isInteger(s.hero.style)&&s.hero.style>=0&&s.hero.style<4?s.hero.style:0;
 s.warSeed??=(Math.random()*4294967296)>>>0;
 if(!s.forts)s.forts=[];if(s.hero&&!s.hero.weapon)s.hero.weapon='sword';
 treeFalls=[];landStamp='';badges=[];alerts=0;debris3D(-1);
 el('inspect').hidden=true;document.body.classList.remove('clean')
}
function special3(cmd,arg){
 switch(cmd){
 case 'fortify':endWalk();unpin3();clearPick();buildTab='forts';panel='build';el('panel').scrollTop=0;refresh(true);break;
 case 'buildTab':if(typeof layoutReset14==='function')layoutReset14();buildTab=arg;buildKey='';el('panel').scrollTop=0;refresh(true);break;
 case 'rotate':if(buildKey&&Object.hasOwn(plans,buildKey)){plotRot13=(plotRot13+1)%4;refresh(true);note('Building angle '+plotRot13*90+'°')}else if(panel==='build'&&buildTab==='town'){plotRot13=(plotRot13+1)%4;refresh(true)}else crossWall=!crossWall;break;
 case 'multiPlot13':multiPlot13=!multiPlot13;if(panel==='build')refresh(true);note(multiPlot13?'Multi-build: drag a rectangle (up to 16 plots)':'Single building placement');break;
 case 'turnL':case 'turnR':turnTo+=(cmd==='turnL'?-1:1)*Math.PI/6;break;
 case 'vista13':vistaMode13();break;
 case 'street13':if(!exploring){startWalk();if(exploring)streetMode13(1)}else cycleCamera20();break;
 case 'pitch':if(view3.vista){pitchIndex=(pitchIndex+1)%3;tiltTo=[.35,.55,.78][pitchIndex];break}if(exploring){cycleCamera20();break}pitchIndex=(pitchIndex+1)%3;tiltTo=[.827,.488,1.234][pitchIndex];break;
 case 'heraldry':{
  s.hero.style=((s.hero.style||0)+1)%heraldry.length;note('Heraldry · '+heraldry[s.hero.style]);if(!exploring)startWalk();else walkHint();break
 }
 case 'hud':document.body.classList.toggle('clean');break;
 case 'unpin':unpin3();break;
 case 'focusNpc':{
  const list=walkers.slice().sort((a,b)=>dist(a,cam)-dist(b,cam));
  let next=list.find(o=>o!==follow&&o.clip!=='idle')||list[0];if(next)pin3(next);break
 }
 case 'raidFocus':{
  const c=raidCamps(s).find(o=>o.id===Number(arg));
  if(!c)break;endWalk();unpin3();openModal('');raidTarget=c.id;panel='raids';buildKey='';
  center(c,Math.max(cam.z,1.65));el('panel').scrollTop=0;refresh(true);break
 }
 case 'raidRegion':raidFilter=Number(arg);raidTarget=-1;panel='raids';el('panel').scrollTop=0;refresh(true);break;
 case 'raidSelect':unitID=Number(arg);refresh(true);break;
 case 'raidGo':{
  const c=raidCamps(s).find(o=>o.id===Number(arg));let fail=orderCampRaid(s,Number(arg),unitID);
  if(fail)note(fail);else{note('Raid ordered · '+(c?.name||'Outpost'));save('auto')}
  refresh(true);break
 }
 case 'raidRecall':{
  const fail=recallCampRaid(s,Number(arg));note(fail||'Recall ordered');refresh(true);break
 }
 case 'unitFocus':unpin3();selectUnit(s.army.find(o=>o.id===Number(arg)),true);break;
 case 'fixFort':case 'useFort':case 'removeFort':{
  let f=follow;if(!f||!works[f.kind])break;
  let fail=operate(s,f,cmd==='fixFort'?'repair':cmd==='removeFort'?'salvage':'use');
  if(fail){note(fail);break}
  dirty=true;landStamp='';
  if(cmd==='removeFort'){burst(f.x,f.y,'break');unpin3()}
  else{foley(cmd==='fixFort'?'hammer':f.kind==='bell'?'peal':f.kind==='keg'?'fuse':'wood',f.x,f.y);
   if(paused)note('Order ready · press Space to run time')}
  refresh(true);break
 }
 default:return false
 }
 return true
}
function chainPlan(o){
 return typeof layoutFortPreview14==='function'&&layoutWall14(buildKey)?layoutFortPreview14(o):fortLine(buildKey,drag?.lay||o,o,crossWall)
}
function layDefences(o,repeat){
 let plan=chainPlan(o),err=erect(s,plan);
 if(err){note(err);return}
 for(let f of plan)clearTrees(f.x,f.y,34);
 dirty=true;foley('hammer',o.x,o.y);
 if(!repeat){buildKey='';openPanel('')}else refresh(true);
 note(plan.length+' × '+works[plan[0].kind].name+(paused?' · press Space to build':' · construction started'))
}
function nearestSprite(o,list,height,limit){
 const [px,py]=project(o.x,o.y);let found=null,score=Infinity;
 for(let p of list){
  const [x,y]=project(p.x,p.y,groundZ(p.x,p.y)+height);
  const d=Math.hypot(px-x,(py-y)*.73);
  if(d<score&&d<Math.max(8,limit*zoom)){score=d;found=p}
 }
 return found
}
function pickPerson(o,force){
 let people=[];
 for(let {fighters} of squads.values())people.push(...fighters);
 const person=nearestSprite(o,people,13,force?22:7);
 if(person&&force)return person;
 let worker=nearestSprite(o,walkers,11,7);
 if(worker)return worker;
 return person?.unit?.red?person:null
}
function bannerAt(o){
 let [x,y]=project(o.x,o.y);
 return badges.find(b=>!b.u.red&&Math.abs(x-b.x)<23&&Math.abs(y-b.y)<14)?.u
}
function pickPlot3(o){
 let [x,y]=project(o.x,o.y),result,nearest=1;
 for(const b of s.sites){
  let [X,Y]=project(b.x,b.y,groundZ(b.x,b.y)+(b.k==='hall'||b.k==='towncentre'?47:b.k==='tower'?42:25));
  let size=b.k==='hall'||b.k==='towncentre'?80:b.k==='shrine'?64:45;
  let score=Math.min(dist(o,b)/size,Math.hypot((x-X)/(size*zoom),(y-Y)/(size*zoom)));
  if(score<nearest){nearest=score;result=b}
 }
 return result
}
function pickFort3(o){
 const world=s.forts||[];
 return world.find(f=>wallGap(o,f)<6)||nearestSprite(o,world,15,13)
}
function stain(x,y,r,color,height=.41){
 let z=groundZ(x,y)+height;M.base(x,y,z);M.rod([0,0,0],[0,0,.19],r,color,r,9)
}
function drawSoldiers3(dt=0){
 const all=detached.slice();
 for(let [u,g] of squads){
  if(!onScene(u.x,u.y,165))continue;
  all.push(...g.fighters);
  const flag=g.fighters[0];if(!flag)continue;
  M.base(flag.x,flag.y,groundZ(flag.x,flag.y));
  M.rod([0,0,0],[0,0,40],.57,0x4c321e);
  M.gem(0,0,41,1.3,1.3,1.8,0xffd989,4);
  let wave=Math.sin(animClock*3+u.id)*1.5;
  for(let j=0;j<3;j++){
   let a=[j*4,j*wave*.45,40-j*.6],b=[j*4+4,(j+1)*wave*.45,39.4-j*.6],
    d=[a[0],a[1],a[2]-8],e=[b[0],b[1],b[2]-8];
   M.face(a,b,d,u.red?0xb22520:typeof identityColor13==='function'?identityColor13('primary',0x075680):0x075680);M.face(d,e,b,u.red?0xdc3921:typeof identityColor13==='function'?identityColor13('primary',0x177597):0x177597)
  }
  const house=!u.red&&typeof identityFor13==='function'&&identityFor13();
  if(house){
   const color=identityColor13('accent',0xd4bb82),at=(x,z,side)=>[x,x*wave*.1125+side*.24,40-x*.15-z];
   for(const side of [-1,1]){
    const line=(x,z,X,Z,w=.65)=>{const d=Math.hypot(X-x,Z-z)||1,dx=-(Z-z)*w/d,dz=(X-x)*w/d;const a=at(x+dx,z+dz,side),b=at(X+dx,Z+dz,side),c=at(X-dx,Z-dz,side),e=at(x-dx,z-dz,side);M.face(a,b,c,color);M.face(a,c,e,color)};
    if(house.crest===0){line(4,4,8,4,1.2);line(6,2,6,6,1.2)}
    else if(house.crest===1){line(3,4,6,1.8);line(6,1.8,9,4);line(3,6.5,6,4.3);line(6,4.3,9,6.5)}
    else if(house.crest===2){line(6,1,6,7);line(3,3.5,9,3.5)}
    else{line(6,1,6,7);line(3.5,2,6,4);line(8.5,2,6,4);line(3.5,4.4,6,6);line(8.5,4.4,6,6)}
   }
  }
 }
 // Sort only visible soldiers by prominence; this isn't a simulation cap.
 // Every visible fighter gets geometry, but thousands of distant helmets and
 // fingers no longer exhaust the CPU triangle budget. The followed fighter
 // remains full-detail regardless of battle size.
 const visible=[];
 const perspective=perspective13(),halfX=sx*.5,halfY=sy*.5;
 for(const f of all){
  if(!onScene(f.x,f.y,62))continue;
  const z=groundZ(f.x,f.y);
  let px,py,scale=zoom;
  if(perspective){
   const [a,b,d]=streetCoords13(f.x,f.y,z+f.size);
   if(d < -24)continue;
   scale=view3.focal/Math.max(10,d);
   px=halfX+a*scale;py=halfY+b*scale;
  }else [px,py]=project(f.x,f.y,z+f.size);
  const size=f.size*2.02*scale,r=Math.min(180,size)+26;
  if(px < -r||px > sx+r||py < -r||py > sy+r)continue;
  // Center and nearby depth take precedence when a formation fills the view.
  const rank=size*(1-.45*Math.min(1,Math.hypot((px-halfX)/Math.max(1,halfX),(py-halfY)/Math.max(1,halfY))));
  visible.push({f,z,size,rank:f===follow?1e9:rank})
 }
 const crowd=visible.length>8;
 if(crowd)visible.sort((a,b)=>b.rank-a.rank||a.f.unit.id-b.f.unit.id||a.f.index-b.f.index);
 const budget=(view3.detailBudget20||1)*(view3.loadBudget22??1),highBudget=Math.max(2,Math.round(9*budget)),nearBudget=Math.max(7,Math.round(28*budget)),fullBudget=Math.max(20,Math.round(72*budget)),tinyBudget=Math.max(40,Math.round(140*budget));
 for(let i=0;i<visible.length;i++){
  const {f,z:baseZ,size}=visible[i];
  const preferred=size>=124?2:size>=66?1:size>=33?0:size>=16?-1:-2;
  const detail=f===follow?3:crowd?Math.min(preferred,i<highBudget?2:i<nearBudget?1:i<fullBudget?0:i<tinyBudget?-1:-2):preferred;
  let elapsed=animClock-f.strike,stun=animClock-f.hit,fallen=animClock-f.fall;
  let angle=f.heading,clip=f.stepping?'walk':'idle',phase=f.stepping?f.phase:(animClock*.55+f.phase)%1;
  if(fallen>=0){clip='fall';phase=Math.min(1,fallen/.59)}
  else if(stun>=0&&stun<.29&&!(elapsed>0&&elapsed<.39)){clip='stun';phase=stun/.29}
  else if(elapsed>=0&&elapsed<.623){clip='attack';phase=elapsed/.623;angle=f.aim}
  let z=baseZ;
  if(fallen>4)z-=(fallen-4)*14;
  if(f.unit?.impulse)z+=Math.hypot(f.unit.impulse.x,f.unit.impulse.y)*.045;
  const pose=detail>=0?poseActor20(f,clip,phase,dt,f.size,angle,detail>=1):{clip,phase};
  actor3D(f.kind,f.x,f.y,z,angle,f.size,pose.clip,pose.phase,detail,f.index+f.unit.id,'','sword',null,pose);
  if(clip==='walk'&&f.index===0&&f.lastPhase>phase&&zoom>1.12)foley('step',f.x,f.y);
  f.lastPhase=f.phase
 }
}
function drawChest3(b){
 let active=heroAct?.chest===b?heroAct.time/heroAct.duration:0;
 M.base(b.x,b.y,groundZ(b.x,b.y));
 M.box(0,0,4,16,11,8,0x893d1c);
 for(let x of [-6,6])M.box(x,0,4.3,1.6,11.7,8.4,0xcb8d39);
 M.box(0,0,8.25,13,9,1,0xffcc4d);
 const a=clamp((active-.32)*6,0,1)*1.51;
 for(let i=0;i<6;i++){
  M.box(0,-5+Math.cos(a)*2*i,10+Math.sin(a)*2*i,16,2.1,2.8,i%2?0x81391a:0xad612b)
 }
 if(!active)M.gem(0,0,20+1.3*Math.sin(3*animClock),2.2,2.2,4.5,0xffd24b,4)
}
const poseMemory20=new WeakMap();
function poseActor20(o,clip,phase,dt,scale=o.size||16.5,angle=o.heading??0,ik=true){
 let p=poseMemory20.get(o);const move=['walk','run','carry'].includes(clip);
 if(!p){p={blend:move?1:0,run:clip==='run'?1:0,phase,clip};poseMemory20.set(o,p)}
 const h=Math.max(0,Math.min(.15,dt||0)),k=1-Math.exp(-h*(move?10:12)),velocity=Number.isFinite(o.vx+o.vy)?Math.hypot(o.vx,o.vy):null;
 const run=move&&velocity!==null&&scale===16.5&&!o.mounted?clamp((velocity-43)/32,0,1):Number(clip==='run');
 // World movement belongs to simulation. Render phase follows its
 // travelled-distance clock; only the final contact recovery is local.
 if(move){p.stopping23=null;p.blend+=(1-p.blend)*k;p.run+=(run-p.run)*k;p.phase=phase;p.clip=clip}
 else if(clip==='idle'&&(p.stopping23||p.blend>.025)&&!o.mounted){
  if(!p.stopping23)p.stopping23={time:0,blend:p.blend,run:p.run};
  p.stopping23.time+=h;
  const u=clamp(p.stopping23.time/(.32+.09*p.stopping23.run),0,1),ease=u*u*(3-2*u);
  p.blend=p.stopping23.blend*(1-ease);p.run=p.stopping23.run*(1-ease)
 }else{p.stopping23=null;p.blend=0;p.run=0}
 let pose;
 if(!move&&clip==='idle'&&p.stopping23&&p.stopping23.time<.32+.09*p.stopping23.run){
  pose={clip:p.clip,phase:p.phase,blend:p.blend,run:p.run,settle23:{progress:clamp(p.stopping23.time/(.32+.09*p.stopping23.run),0,1)}}
 }else{if(!move)p.stopping23=null;pose={clip,phase,blend:move?p.blend:1,run:p.run}}
 if(ik&&typeof simPose22==='function')pose.sim22=simPose22(o,p,pose,scale,angle,dt);
 if(ik&&typeof footContacts21==='function')pose.feet21=footContacts21(o,p,pose,scale,angle,dt);
 return pose
}
function hero3(dt=0){
 let h=s.hero;if(!onScene(h.x,h.y)||exploring&&view3.firstPerson20)return;
 let m=h.mounted,clip='idle',phase=(animClock*.56)%1;
 if(heroAct){clip=heroAct.kind;phase=heroAct.time/heroAct.duration}
 else if(typeof wildPose12==='function'&&h.wildAction){const a=wildPose12(h);if(a){clip=a.clip;phase=a.phase}}
 else if(h.hurtTime>.95){clip='stun';phase=clamp((1.25-h.hurtTime)/.29,0,1)}
 else if(h.z>0){clip='jump';phase=clamp(.5-.5*h.vz/(m?71:58),0,1)}
 else if(typeof heroLanded20!=='undefined'&&now-heroLanded20>=0&&now-heroLanded20<.26&&!h.mounted){clip='land';phase=(now-heroLanded20)/.26}
 else if(h.guardUntil17>s.clock&&!h.stepping){clip='guard';phase=clamp((s.clock-h.guardStart17)/1.6,0,1)}
 else if(h.stepping){clip=h.running?'run':'walk';phase=h.phase}
 let room=typeof roomFor21==='function'&&roomFor21(s,h),z=room?room.z+.15:groundZ(h.x,h.y),p=poseActor20(h,clip,phase,dt,16.5,h.heading??0);
 actor3D(m?'charger':'sovereign',h.x,h.y,z+h.z,h.heading??0,16.5,p.clip,p.phase,typeof graphics20!=='undefined'&&graphics20.actors===0?2:3,h.style||0,'',(typeof wildPose12==='function'&&h.wildAction?wildPose12(h)?.weapon:null)||h.weapon||'sword',null,p);
 if(typeof drawWildAction12==='function'&&h.wildAction)drawWildAction12(h,2);
}
// Preserve medium-detail roofs and walls when their actual projected
// footprint is large enough to read, even on the strategic overview.
function structureDetail16(o,defaultDetail){
 const size=o.k==='hall'||o.k==='towncentre'?160:o.k?100:70;
 const d=perspective13()?Math.hypot(o.x-view3.eye[0],o.y-view3.eye[1],groundZ(o.x,o.y)-view3.eye[2]):1;
 const pixels=size*(perspective13()?view3.focal/Math.max(20,d):zoom);
 return pixels>130&&!view3.software?2:pixels>38?1:0
}
function works3D(detail){
 const room=typeof roomFor21==='function'&&roomFor21(s);
 for(let b of s.sites){
  if(room?.token==='site:'+b.id)continue;
  if(!onScene(b.x,b.y,177))continue;
  let z=groundZ(b.x,b.y),p=b.build?1-b.build/(b.k==='home'?3.2:b.k==='towncentre'?10:5.5):b.breaking?clamp((b.breaking-.19)/1.02,0,1):1;
  if(b.k!=='hall'||s.hall)building3D(b,z,p,structureDetail16(b,detail),animClock);
  if(b.build||b.breaking){
   if(b.staff||b.breaking)for(let side of [-1,1]){
    let pos=plotOffset13(b,side*45,22),x=pos.x,y=pos.y;
    let time=b.breaking?2.4-b.breaking:(b.k==='home'?3.2:b.k==='towncentre'?10:5.5)-b.build;
    if(b.breaking&&time>1.55)continue;
    actor3D(side<0?'wright':'porter',x,y,groundZ(x,y),(side<0?0:Math.PI)+plotTurn13(b)*Math.PI*.5,14,'hammer',(time/.716+(side<0?.45:0))%1,Math.max(1,detail))
   }
  }
 }
 for(let b of s.forts||[]){
  if(!onScene(b.x,b.y,95))continue;
  let z=groundZ(b.x,b.y),p=1-b.build/works[b.kind].time;
  fort3D(b,z,p,structureDetail16(b,detail),animClock);
  if(b.build){
   let a=b.cross?Math.PI:Math.PI*1.5;
   let x=b.x-15*Math.cos(a),y=b.y-15*Math.sin(a);
   actor3D('wright',x,y,groundZ(x,y),a,14,'hammer',((works[b.kind].time-b.build)/.66)%1,1,b.id)
  }
 }
 for(let r of s.remains||[]){
  if(!onScene(r.x,r.y,90))continue;
  let g=rng(Math.floor(r.x*151+r.y));
  let age=s.clock-r.born;M.base(r.x,r.y,groundZ(r.x,r.y));
  for(let j=0;j<24*(1-age/120);j++){
   let x=(g()-.5)*(r.kind?(r.cross?17:64):80),y=(g()-.5)*(r.kind?(r.cross?64:17):41);
   if(j%4)M.gem(x,y,1,6,4,4,0x7e7368,4);
   else M.box(x,y,2,31,4,4,0x734529,g()*5)
  }
 }
 for(let b of raidCamps(s))if(onScene(b.x,b.y,180))camp3D(b,groundZ(b.x,b.y),nearDetail13(b,detail),animClock);
 for(let b of farPosts)if(b.id<12&&room?.token!=='post:'+b.id&&onScene(b.x,b.y,160)){
  const k=['market','tower','shrine','mill'][b.id%4];
  building3D({...b,k,lv:1,open:true,wind:animClock*.48},groundZ(b.x,b.y),1,detail,animClock)
 }
 if(room)roomDraw21(room);
 for(let b of s.caches)if(onScene(b.x,b.y,48))drawChest3(b);
 if(heroAct?.resolved&&heroAct.chest)drawChest3(heroAct.chest)
}
function scene3(dt,realDt=dt){
 const begun22=performance.now();
 M.begin();skyDome13();view3.shadowFirst15=M.count()*3;landMesh();if(typeof roads3D12==='function')roads3D12(s);flora3D();if(typeof forestryDraw22==='function')forestryDraw22();if(typeof oreScene22==='function')oreScene22(s);if(typeof points3D==='function')points3D();
 const detail=zoom<.85?0:zoom<2.2?1:2;
 works3D(detail);if(typeof propsScene23==='function')propsScene23(s);if(typeof inventoryScene19==='function')inventoryScene19(s);if(typeof detailScene15==='function')detailScene15(s);
 let highNpc20=0,mediumNpc22=0;const budget22=(view3.detailBudget20||1)*(view3.loadBudget22??1);
 const residents20=walkers.filter(o=>onScene(o.x,o.y,40));
 if(residents20.length>8){const c=view3.street?{x:view3.eye[0],y:view3.eye[1]}:cam;residents20.sort((a,b)=>dist(a,c)-dist(b,c))}
 for(let o of residents20){
  let z=groundZ(o.x,o.y),d=closeUp(o)?2:nearDetail13(o,detail);
  const px=o.size*1.7*(perspective13()?view3.focal/Math.max(20,Math.hypot(o.x-view3.eye[0],o.y-view3.eye[1],z-view3.eye[2])):zoom);
  if(!view3.software&&px>35)d=Math.max(1,d);
  if(closeUp(o))d=3;else if(d>1){if(px<90||highNpc20>=Math.max(2,Math.round(6*budget22)))d=1;else{highNpc20++;if(px>150&&highNpc20<=2&&budget22>.8)d=3}}
  if(!closeUp(o)&&d===1&&mediumNpc22++>=Math.max(10,Math.round(28*budget22)))d=0;
  const pose=typeof wildPose12==='function'&&o.wildAction?wildPose12(o):null;
  const p=d>=1?poseActor20(o,pose?.clip||o.clip,pose?.phase??o.phase,realDt,o.size,o.heading,true):{clip:pose?.clip||o.clip,phase:pose?.phase??o.phase};
  actor3D(o.kind,o.x,o.y,z,o.heading,o.size,p.clip,p.phase,d,o.i,o.trade,pose?.weapon||'sword',null,p);
  if(o.wildAction&&typeof drawWildAction12==='function')drawWildAction12(o,d);else workProps(o,z,d,animClock)
 }
 if(typeof drawWildlife12==='function')drawWildlife12(s,realDt);if(typeof drawLivestock23==='function')drawLivestock23(s,realDt);
 if(s.combat17?.hazards)for(const hazard of s.combat17.hazards){
  if(hazard.until<=s.clock||!onScene(hazard.x,hazard.y,hazard.r+20))continue;
  const hot=hazard.kind==='fire';
  for(let j=0;j<16;j++){
   const a=j*Math.PI/8,r=hazard.r*.7,x=hazard.x+Math.cos(a)*r,y=hazard.y+Math.sin(a)*r,z=groundZ(x,y);
   M.base(x,y,z);
   if(hot){M.gem(0,0,5,4,3,9+3*Math.sin(animClock*5+j),0xaf4c19,4,2);M.gem(0,0,3,2,2,4,0xffc179,4,2)}
   else{M.rod([-6,0,.7],[6,0,.7],.8,0x749ea2,.8,3,3)}
  }
 }
 drawSoldiers3(realDt);hero3(realDt);if(typeof netDraw==='function')netDraw(realDt);
 for(let e of effects)if(e.kind==='flight14'&&animClock>=e.t){
  const u=clamp((animClock-e.t)/e.flight,0,1),shot=m=>[e.x+(e.tx-e.x)*m,e.y+(e.ty-e.y)*m,e.z+(e.ez-e.z)*m+e.arc*4*m*(1-m)];
  M.base();const p=shot(u),q=shot(Math.max(0,u-(e.bolt?.07:.035)));
  M.rod(q,p,e.bolt?1.25:.65,0x513321,e.bolt?1.1:.47,4);M.gem(...p,e.bolt?1.6:1,e.bolt?1.6:1,1.4,0xe2ddc5,4)
 }else if(e.kind==='stuck14'){
  M.base();const a=[e.x,e.y,e.z],b=[e.x-7*Math.cos(e.angle),e.y-7*Math.sin(e.angle),e.z+2.8];M.rod(b,a,e.bolt?1:.6,0x513321,.45,4);
 }else if(e.kind==='arrow'&&animClock>=e.t){
  let u=clamp((animClock-e.t)/e.duration,0,1);
  const shot=m=>[e.x+(e.tx-e.x)*m,e.y+(e.ty-e.y)*m,(groundZ(e.x,e.y)+e.z)*(1-m)+(groundZ(e.tx,e.ty)+12)*m+103*m*(1-m)];
  M.base();let p=shot(u),q=shot(u-.07);
  M.rod(q,p,.72,0x4c2a17,.54,3);M.gem(...p,1.35,1.35,1.58,0xf3e2b5,3)
 }
 debris3D(dt);
 if(buildKey&&cursor&&!exploring){
  if(typeof layoutMode14!=='undefined'&&layoutMode14==='erase'&&layoutCan14(buildKey)){}
  else if(typeof isRoadPlan12==='function'&&isRoadPlan12(buildKey)){if(typeof layoutRoadQuote14==='function')layoutRoadQuote14(cursor,true);else roadPreview12(s,buildKey,drag?.lay||cursor,cursor,crossWall)}
  else if(works[buildKey]){
   for(let f of chainPlan(cursor))fort3D({...f,build:0,hp:works[f.kind].hp},groundZ(f.x,f.y),1,1,animClock)
  }else{
   for(const p of plotPlan17(s,buildKey,drag?.lay||cursor,cursor,plotRot13,multiPlot13))
    building3D({...p,k:buildKey,id:s.serial+1,lv:1,wind:0},groundZ(p.x,p.y),1,0,animClock)
  }
 }
 const triangles22=M.count();
 const geometry22=performance.now()-begun22;
 render3(M.data(),earth3,landRevision);
 view3.triangles22=triangles22;
 view3.geometryMs22=(view3.geometryMs22??geometry22)*.9+geometry22*.1;
 const total22=performance.now()-begun22;
 view3.sceneMs22=(view3.sceneMs22??total22)*.9+total22*.1;
 // Adjust CPU geometry independently of the GPU resolution scaler. Recover
 // slowly to avoid alternating mesh quality every frame.
 if(realDt>0&&typeof graphics20!=='undefined'){
  const target=1000/Math.min(60,graphics20.fps),prev=view3.loadBudget22??1;
  if(graphics20.adaptive&&now>(view3.budgetAt22??0)){
   const heavy=view3.geometryMs22>target*.60||view3.sceneMs22>target*.92||view3.frameMs20>target*1.35;
   const light=view3.geometryMs22<target*.38&&view3.sceneMs22<target*.7&&(view3.frameMs20||target)<target*1.12;
   view3.loadBudget22=clamp(prev+(heavy?-.12:light?.035:0),.38,1);
   view3.budgetAt22=now+(heavy?.35:1.25)
  }else if(!graphics20.adaptive)view3.loadBudget22=1
 }
}
function badge3(x,y,text,color='#14242a',ink='#fff0c8',size=12){
 ctx.font='bold '+size+'px Georgia';ctx.textAlign='center';
 let w=ctx.measureText(text).width+15;
 ctx.fillStyle=color;ctx.fillRect(x-w*.5,y-10,w,19);
 ctx.fillStyle=ink;ctx.fillText(text,x,y+4)
}
function ring3(o,r,color){
 let pts=[];for(let j=0;j<=40;j++)pts.push(project(o.x+r*Math.cos(j*.15708),o.y+r*Math.sin(j*.15708)));
 path(ctx,pts,color,1.5)
}
function worldHUD(){
 const c=ctx;badges=[];
 if(typeof inventoryHUD19==='function')inventoryHUD19(s);
 if(typeof wildHUD22==='function')wildHUD22(s);if(typeof bowHUD22==='function')bowHUD22(s);if(typeof oreHUD22==='function')oreHUD22(s);
 if(view3.street){
  for(const o of walkers){
   if(!onScene(o.x,o.y,20)||Math.hypot(o.x-s.hero.x,o.y-s.hero.y)>110)continue;
   const [X,Y]=project(o.x,o.y,groundZ(o.x,o.y)+o.size*2.15);
   if(Math.hypot(X-sx*.5,Y-sy*.5)<sy*.27&&X>0&&X<sx&&Y>0&&Y<sy)
    badge3(X,Y,o.name||o.trade||'Villager','#25302bc9','#ede1c4',11)
  }
  return
 }
 for(let u of [...s.army,...s.foes]){
  let [x,y]=project(u.x,u.y,groundZ(u.x,u.y)+49);
  if(x<-20||y<-14||x>sx+20||y>sy+24){
   if(u.red&&!exploring&&!follow){
    let dx=x-sx/2,dy=y-sy/2,k=Math.min((sx/2-20)/Math.abs(dx),(sy/2-100)/Math.abs(dy));
    c.save();c.translate(sx/2+dx*k,sy/2+dy*k);c.rotate(Math.atan2(dy,dx));
    path(c,[[11,0],[-7,-8],[-4,0],[-7,8]],'#ffdfa0');
    path(c,[[8,0],[-5,-5],[-2,0],[-5,5]],'#bf3626');c.restore()
   }
   continue
  }
  if(u.id===unitID){
   ring3(u,41,'#f7dd99');
   c.setLineDash([4,5]);ring3(u,u.type==='Bows'?(s.weather==='Mist'?164:248):76,'#f7dda4bb');c.setLineDash([]);
  }
  if(typeof isEscort12==='function'&&isEscort12(u)){
   const h=escortLord12(s,u);if(h){let p=project(u.x,u.y),q=project(h.x,h.y);if(u.id===unitID){c.setLineDash([3,6]);line(c,...p,...q,'#98cfb2',1.6);c.setLineDash([])}ring3(u,42,u.stance==='Protect'?'#83c5aeb0':'#a9c6e7aa')}}
  if(u.to){
   let p=project(u.x,u.y),q=project(u.to.x,u.to.y);
   c.setLineDash([7,5]);line(c,...p,...q,'#f6ce83',2);c.setLineDash([]);ring3(u.to,10,'#f6ce83')
  }
  if(follow||exploring&&zoom>3)continue;
  while(badges.some(b=>Math.abs(b.x-x)<43&&Math.abs(b.y-y)<23))y-=23;
  badges.push({u,x,y});badge3(x,y,(typeof isEscort12==='function'&&isEscort12(u)?'✦ ': '')+u.type.charAt(0)+'  '+u.n,u.red?'#702c23ed':u.id===unitID?'#93692a':'#103543e8');
  c.fillStyle=u.red?'#f5876f':'#76dac8';c.fillRect(x-18,y+8,36*u.n/u.max,2)
 }
 if(follow){ring3(follow,works[follow.kind]?25:10,'#ffe0a5');if(follow.kind==='ballista'){c.setLineDash([6,5]);ring3(follow,s.weather==='Mist'?290:430,'#b7e1b3a0');c.setLineDash([])}}
 let h=s.hero;
 if(!exploring&&!follow){
  let [x,y]=project(h.x,h.y,groundZ(h.x,h.y)+h.z+(h.mounted?62:47));
  path(c,[[x,y-7],[x-5,y],[x,y+7],[x+5,y]],'#552e1e');path(c,[[x,y-5],[x-3,y],[x,y+5],[x+3,y]],'#ffd36a')
 }
 for(let o of s.sites){
  if(o.id===plotID||o.id===hover&&!buildKey)ring3(o,o.k==='hall'||o.k==='towncentre'?83:51,'#ffe4a0d4');
  if(o.breaking||o.build){
   let p=o.breaking?1-o.breaking/2.4:1-o.build/(o.k==='home'?3.2:o.k==='towncentre'?10:5.5);
   let label=o.breaking?'Dismantling':!o.staff?'Waiting for workers':['Foundation','Framing','Walls','Roofing'][Math.floor(p*4)];
   badge3(...project(o.x,o.y,groundZ(o.x,o.y)+76),label+'  '+Math.floor(100*p)+'%')
  }
 }
 for(let f of s.forts){
  if(f.ring)ring3(f,45+(f.ring%2)*95,'#ffd987bf');
  if(f.fuse||f.ring||f.build)badge3(...project(f.x,f.y,groundZ(f.x,f.y)+43),f.fuse?'Fuse!':f.ring?'Lure '+Math.ceil(f.ring)+'s':Math.floor(100*(1-f.build/works[f.kind].time))+'%',f.fuse?'#9a321b':'#14242a');
  else if(f.hp<works[f.kind].hp){
   const [x,y]=project(f.x,f.y,groundZ(f.x,f.y)+30);c.fillStyle='#33190e';c.fillRect(x-14,y,28,4);c.fillStyle='#df9445';c.fillRect(x-14,y,28*f.hp/works[f.kind].hp,4)
  }
 }
 for(let p of raidCamps(s))if(onScene(p.x,p.y,110)){
  badge3(...project(p.x,p.y,groundZ(p.x,p.y)+82),p.name+(p.state==='captured'?' · Secured':' · '+p.guards),p.state==='captured'?'#214c3c':'#732d26');
  if(p.id===raidTarget)ring3(p,94,'#f9cc80')
 }
 for(let p of farPosts)if(onScene(p.x,p.y,80))badge3(...project(p.x,p.y,groundZ(p.x,p.y)+103),p.name);
 if(s.realm?.field){
  let p=s.realm.field;ring3(p,46,'#ffdc77');badge3(...project(p.x,p.y,groundZ(p.x,p.y)+53),'Field order')
 }
 for(let e of effects)if(e.text&&e.t<=animClock){
  let t=animClock-e.t;c.globalAlpha=clamp((1.1-t)*3,0,1);
  badge3(...project(e.x,e.y,groundZ(e.x,e.y)+28+t*31),e.text,'#301b11c5');c.globalAlpha=1
 }
 if(buildKey&&cursor&&!exploring){
  if(typeof layoutMode14!=='undefined'&&layoutMode14==='erase'&&layoutCan14(buildKey)){
   const target=layoutEraseTarget14(cursor);ring3(cursor,11,target?'#ff946f':'#e5d6a1');badge3(...project(cursor.x,cursor.y,groundZ(cursor.x,cursor.y)+28),target?'Click to remove':'Choose an existing work');return
  }
  if(typeof layoutDraft14!=='undefined'&&layoutDraft14){ring3(layoutDraft14.a,7,'#f7dc90');if(layoutDraft14.b){ring3(layoutDraft14.b,7,'#f7dc90');path(c,[project(layoutDraft14.a.x,layoutDraft14.a.y),project(cursor.x,cursor.y),project(layoutDraft14.b.x,layoutDraft14.b.y)],'#cebd77a0',1)}}
  const road=typeof isRoadPlan12==='function'&&isRoadPlan12(buildKey)?(typeof layoutRoadQuote14==='function'?layoutRoadQuote14(cursor):quoteRoad12(s,buildKey,drag?.lay||cursor,cursor,crossWall)):null;
  let plan=works[buildKey]?chainPlan(cursor):null,plots=!plan&&!road?plotPlan17(s,buildKey,drag?.lay||cursor,cursor,plotRot13,multiPlot13):null,quote=plots?quotePlots13(s,buildKey,plots):null,
      why=road?road.reason:plan?quoteWorks(s,plan):quote.error;
  let pos=project(cursor.x,cursor.y),col=why?'#ff9775':'#ffda84';
  if(plan){
   for(let f of plan){
    let [w,h]=wallLocal14(f),angle=wallYaw14(f),cs=Math.cos(angle),sn=Math.sin(angle);
    path(c,[[-w,-h],[w,-h],[w,h],[-w,h],[-w,-h]].map(([x,y])=>project(f.x+x*cs-y*sn,f.y+x*sn+y*cs)),col,2)
   }
   if(buildKey==='keg')ring3(cursor,128,'#ff9a57aa');if(buildKey==='ballista')ring3(cursor,s.weather==='Mist'?290:430,'#b7e1b3a0')
  }else if(plots){
   for(const b of plots){
    const [w,h]=plotBounds13({...b,k:buildKey});
    path(c,[[-w,-h],[w,-h],[w,h],[-w,h],[-w,-h]].map(([x,y])=>project(b.x+x,b.y+y)),col,2);
    for(const port of plotRoadPorts17({...b,k:buildKey}))ring3(port,4,col)
   }
  }else ring3(cursor,56,col);
  badge3(clamp(pos[0],140,sx-140),pos[1]+38,why||(road?roadPlans12[buildKey].name+' · '+costs(road.price)+' · '+road.seconds.toFixed(1)+'s':plan?plan.length+' × '+works[buildKey].name:plots.length+' × '+plans[buildKey][0]+' · '+costs(quote.price||{})),'#14221ef2',col,14)
 }
}
function paint(dt,elapsed){
 if(dirty||season(s)!==terrain){makeLayer();refreshLand()}
 camera3(dt);
 for(let e of treeFalls)if(!e.landed&&animClock-e.t>=.96){e.landed=true;foley('wood',e.o.x,e.o.y);burst(e.o.x,e.o.y,'step')}
 treeFalls=treeFalls.filter(e=>animClock-e.t<3.3);
 let signature=[cam.x,cam.y,sx,sy,zoom,view3.yaw,view3.pitch,view3.street,view3.vista,animClock,landRevision,buildKey,cursor?.x,cursor?.y,crossWall,typeof plotRot13==='undefined'?0:plotRot13,typeof multiPlot13==='undefined'?false:multiPlot13,typeof layoutMode14==='undefined'?'':layoutMode14,typeof layoutDraft14==='undefined'?'':JSON.stringify(layoutDraft14),typeof fortAngle14==='undefined'?0:fortAngle14,s.sites.length,s.forts.length,s.serial,s.hall,follow?.kind,unitID,s.log[0]?.t,typeof sky==='undefined'?0:sky.stamp,typeof netRenderStamp==='function'?netRenderStamp():0].join('/');
 if(signature!==lastDraw||elapsed){scene3(elapsed,dt);lastDraw=signature}
 const c=ctx;
 c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,sx,sy);
 light(c,s.clock,terrain);
 if(typeof rainOverlay==='function')rainOverlay(c);
 if(!document.body.classList.contains('clean')&&!oldCam){worldHUD();if(typeof netHUD==='function')netHUD()}
 if(!Number.isFinite(view3.hudAt20)||now-view3.hudAt20>=((view3.loadBudget22??1)<.7?.25:.15)||view3.hudLand20!==landRevision){view3.hudAt20=now;view3.hudLand20=landRevision;drawMini();updateSiegeHUD();updateInspector();updateRaidHUD();if(typeof updateHUD22==='function')updateHUD22();if(typeof updateBow22==='function')updateBow22();if(typeof graphicsReadout20==='function')graphicsReadout20();const e=el('render20');if(e){const w=view3.renderWidth,h=view3.renderHeight,fps=Math.round(1000/(view3.frameMs20||16.7));e.textContent=w+' × '+h+' · '+fps+' FPS';e.title='Actual 3D render buffer · HUD at '+canvas.width+' × '+canvas.height}}
}
