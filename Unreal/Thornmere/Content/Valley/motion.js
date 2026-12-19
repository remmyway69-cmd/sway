'use strict';
let animClock=0,squads=new Map(),detached=[],effects=[],heroAct=null,finishAt=0,lastArrow=-1;
function resetMotion(){
 animClock=finishAt=0;lastArrow=-1;squads.clear();detached=[];effects=[];heroAct=null;
 let h=s.hero;
 if(!s.caches){
  let dx=h.x>borderland.right-22||wet(h.x+18,h.y)?-18:18;
  s.caches=s.battle?[]:[{x:h.x+dx,y:h.y,spoils:false}]
 }
 if(!h.z){h.stepping=false;h.vx=h.vy=0}
 for(let u of [...s.army,...s.foes])companyRig(u)
}
function headingTo(a,b){return Math.atan2((b.y-a.y),b.x-a.x)}
function soundAt(x,y,kind){
 if(kind!=='step'&&typeof foley==='function')foley(kind,x,y)
}
function burst(x,y,kind='steel',delay=0,text=''){
 if(effects.length>520)effects.splice(0,effects.length-520);
 effects.push({x,y,kind,t:animClock+delay,text,duration:kind==='crash'?3.6:kind==='step'?.34:1.12})
}
function companyRig(a,count=a.n){
 if(!squads.has(a))squads.set(a,{fighters:[],until:-1,yaw:a.angle});
 const r=squads.get(a);
 while(r.fighters.length<count){
  const j=r.fighters.length,slot=formation(a,j,count,null);
  r.fighters.push({...slot,unit:a,index:j,phase:(j*.618+a.id*.57)%1,heading:a.angle,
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
 if(!target){
  const yaw=squads.get(a)?.yaw??a.angle;
  return {x:a.x+Math.cos(yaw)*front-Math.sin(yaw)*side,y:a.y+Math.sin(yaw)*front+Math.cos(yaw)*side}
 }
 let angle=headingTo(a,target),dx=Math.cos(angle),dy=Math.sin(angle);
 let gap=Math.hypot(target.x-a.x,(target.y-a.y));
 let meet=target.type==='Bows'?gap-24:gap*.5;
 front=clamp(meet-(a.type==='Pikes'?15:11),0,70)-rank*12;
 return {x:a.x+dx*front-dy*side,y:a.y+dy*front+dx*side}
}
function flightFX14(a){
 if(a.event==='launch14'){
  if(![a.x,a.y,a.tx,a.ty,a.z,a.ez,a.arc,a.duration].every(Number.isFinite)||a.duration<.1||a.duration>1.3||a.arc<0||a.arc>90)return;
  if(effects.filter(e=>e.kind==='flight14').length>=80)return;
  effects.push({...a,kind:'flight14',t:animClock,duration:a.duration+.06,flight:a.duration,played:true});
  const u=[...s.army,...s.foes].find(u=>u.id===a.aid);
  if(u){const rig=companyRig(u);rig.until=animClock+1.25;rig.target={x:a.tx,y:a.ty};for(const f of rig.fighters){f.strike=animClock-.28+f.stagger;f.aim=headingTo(f,rig.target)}}
  soundAt(a.x,a.y,'bow');
  if(typeof foley==='function'&&animClock-lastArrow>.08){foley('arrow',a.x,a.y,a.tx,a.ty);lastArrow=animClock}
 }else{
  const i=effects.findIndex(e=>e.kind==='flight14'&&e.shot===a.shot),shot=i>=0?effects.splice(i,1)[0]:null;
  if(a.material!=='unit'){
   burst(a.x,a.y,a.material==='stone'?'steel':a.material==='wood'?'wood':'arrowhit');
   if(shot&&Number.isFinite(a.z)){effects.push({kind:'stuck14',x:a.x,y:a.y,z:a.z,angle:Math.atan2(shot.ty-shot.y,shot.tx-shot.x),bolt:!!shot.bolt,t:animClock,duration:3,played:true})}
  }
 }
}
function combatFX(a,b,n,meta){
 if(typeof netCombatFX==='function')netCombatFX(a,b,n,meta);
 if(a.event==='launch14'||a.event==='impact14'){flightFX14(a);return}
 if(a.event){
  burst(a.x,a.y,a.event);
  if(a.event==='blast'&&typeof clearTrees==='function'){clearTrees(a.x,a.y,79);dirty=true}
  return
 }
 const hero=a===s.hero||a.netHero,heroBow=hero&&a.weapon==='bow',ballista=a.kind==='ballista',ranged=heroBow||ballista||a.type==='Bows'||a.k==='tower'||a.k==='hall',
  hitAt=animClock+(meta?.projectile14?0:heroBow?.36:hero?0:ranged?.65:.33),victims=b===keep||b.kind||b.k?[]:companyRig(b,b.n+n).fighters;
 const source=meta?.projectile14||hero||a.k||a.kind?null:companyRig(a);
 if(source){
  if(!ranged&&typeof foley==='function')foley('grunt',a.x,a.y);
  source.until=animClock+(ranged?1.55:1.03);source.target=b;
  for(const [j,f] of source.fighters.entries()){
   const victim=victims[j%victims.length]||b;
   f.strike=animClock+f.stagger;f.aim=headingTo(f,victim);
  }
 }
 if(ranged&&!meta?.projectile14){
  soundAt(a.x,a.y,'bow');
  const archers=source?source.fighters:[a];
  for(let j=0;j<Math.min(9,archers.length);j++){
   const shooter=archers[j],v=victims[j%victims.length]||b;
   effects.push({kind:'arrow',x:shooter.x,y:shooter.y,z:a.k?68:18,tx:v.x,ty:v.y,
    t:animClock+(heroBow?0:.285)+(shooter.stagger||0),duration:ballista?.43:.365})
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
 const struck=meta?.point?{x:meta.point[0],y:meta.point[1]}:n?detached[detached.length-n]:victims[0]||b;
 
 burst(struck.x,struck.y,b===keep||b.kind||b.k?'wood':ranged?'arrowhit':a.type==='Axes'||hero&&a.weapon==='axe'?'axe':'steel',hitAt-animClock,b===keep?'−6 hall':b.kind||b.k?'Breach':n?'−'+n:'Hit');
 if(victims.length||n){const e=effects[effects.length-1];if(e)e.hurt=true}
 if(b===keep&&!s.hall)burst(keep.x,keep.y,'crash',.36);
 if(!hero&&source&&!ranged)for(let j=1;j<Math.min(5,victims.length);j++)
  burst(victims[j].x,victims[j].y,'steel',hitAt-animClock+victims[j].stagger);
}
function march(dt){
 const query=typeof physics14!=='undefined'?physics14.statics(s):null;
 let active=new Set([...s.army,...s.foes]);
 for(let a of squads.keys())if(!active.has(a))squads.delete(a);
 const solid=q=>!q.low;
 for(let a of active){
  const group=companyRig(a),target=group.until>animClock?group.target:null;
  // The company center and all combat remain authoritative at simulation
  // frequency. Only the individual rendered ranks far offscreen use bounded
  // 100ms pose updates. Accumulate all elapsed time; never discard movement.
  const visible=typeof onScene!=='function'||typeof sx!=='number'||onScene(a.x,a.y,250)||typeof follow!=='undefined'&&follow?.unit===a;
  group.poseElapsed15=(group.poseElapsed15||0)+Math.max(0,dt);
  if(!visible&&group.poseElapsed15<.10)continue;
  const tick=group.poseElapsed15;group.poseElapsed15=0;
  const turn=target?headingTo(a,target):a.angle;
  group.yaw+=Math.atan2(Math.sin(turn-group.yaw),Math.cos(turn-group.yaw))*Math.min(1,tick*7);
  let meet=target&&a.type!=='Bows'?target:null;
  if(!meet&&a.type!=='Bows'){
   // Start closing the last few steps before the first exchange.
   let radius=101;
   for(const e of a.red?s.army:s.foes){const d=dist(a,e);if(d<radius){meet=e;radius=d}}
  }
  const count=group.fighters.length;
  if(!count)continue;
  const line=a.shape==='Line',square=a.shape==='Square',cols=Math.min(count,Math.ceil(Math.sqrt(count*(line?4:square?1:1.55))));
  const yaw=meet?headingTo(a,meet):group.yaw,co=Math.cos(yaw),si=Math.sin(yaw);
  const gap=meet?dist(a,meet):0,front0=meet?clamp((meet.type==='Bows'?gap-24:gap*.5)-(a.type==='Pikes'?15:11),0,70):(Math.ceil(count/cols)-1)*.5*13;
  const pace=meet?88:Math.max(64,a.escortPace||0),easing=1-Math.exp(-tick*19);
  // Empty-space broadphase: one conservative query for the whole group. If
  // it finds no solid object, no individual capsule can contact a blocker
  // this tick. Near buildings and gates retain the exact swept motor.
  let blocked=false;
  if(query){
   let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity,fastest=pace;
   for(const f of group.fighters){
    xmin=Math.min(xmin,f.x);ymin=Math.min(ymin,f.y);xmax=Math.max(xmax,f.x);ymax=Math.max(ymax,f.y);
    fastest=Math.max(fastest,Math.abs(f.vx||0)+Math.abs(f.vy||0))
   }
   blocked=query(xmin,ymin,xmax,ymax,fastest*tick+7).some(solid)
  }
  const fordY=ford.find(y=>Math.abs(y-a.y)<35),bankSide=a.x>river(a.y)?61:-61;
  for(let j=0;j<count;j++){
   const f=group.fighters[j];f.index=j;
   const rank=Math.floor(j/cols),width=Math.min(cols,count-rank*cols),side=(j%cols-(width-1)*.5)*14,front=front0-rank*(meet?12:13);
   const gx=a.x+co*front-si*side,gy=a.y+si*front+co*side;
   const x=gx-f.x,y=gy-f.y,d=Math.hypot(x,y),fraction=Math.min(easing,tick*pace/(d||1));
   let dx=x*fraction,dy=y*fraction;
   const swing=animClock-f.strike;
   if(d<.18||(swing>=0&&swing<.623)||(animClock>=f.hit&&animClock<f.hit+.29)){dx=dy=0}
   const px=f.x,py=f.y;
   if(query){
    if(!dx&&!dy){f.vx=f.vy=0}else{
     const tx=tick>0?dx/tick:0,ty=tick>0?dy/tick:0,vx=f.vx||0,vy=f.vy||0,k=Math.min(1,tick*280/(Math.hypot(tx-vx,ty-vy)||1));
     f.vx=vx+(tx-vx)*k;f.vy=vy+(ty-vy)*k;
     const speed=Math.hypot(f.vx,f.vy);
     if(speed*tick>d){const scale=d/(speed*tick||1);f.vx*=scale;f.vy*=scale}
     if(blocked)physics14.motor(f,f.vx*tick,f.vy*tick,3.3,query,solid);
     else {f.x+=f.vx*tick;f.y+=f.vy*tick}
    }
   }else{f.x+=dx;f.y+=dy}
   // Compress ranks on bridges; use the same river curve and bank checks.
   const bank=river(f.y),rw=Math.abs(f.x-bank);
   if(rw<70){
    if(fordY!==undefined)f.y=clamp(f.y,fordY-16,fordY+16);
    else if(rw<59)f.x=bank+bankSide
   }
   if(!query&&a.red)for(let o of s.forts||[])if(!o.build&&!o.open&&o.kind!=='keg'&&wallGap(f,o)<6){
    let [w,h]=wallSize(o);
    if(o.cross||w===h&&Math.abs(a.x-o.x)>Math.abs(a.y-o.y))f.x=o.x+Math.sign(a.x-o.x||1)*(w+6);
    else f.y=o.y+Math.sign(a.y-o.y||1)*(h+6)
   }
   const before=f.heading;
   plantFeet(f,f.x-px,f.y-py,f.size,false,false,dt);
   // When a soldier braces, stops or turns toward a new opponent, steer
   // the stationary pose instead of snapping the entire rig to its target.
   // Moving heading still follows true ground distance/foot contact.
   if(!f.stepping&&target&&Number.isFinite(before)){
    const aim=headingTo(f,target),difference=Math.atan2(Math.sin(aim-before),Math.cos(aim-before));
    f.heading=before+difference*(1-Math.exp(-tick*10))
   }
  }
 }
 detached=detached.filter(f=>animClock<f.fall+5);
}
function nearbyChest(h){
 return s.caches.filter(b=>dist(b,h)<31).sort((a,b)=>dist(a,h)-dist(b,h))[0]
}
function startAction(kind,aim){
 const h=s.hero;
 if(!exploring||paused||heroAct||h.wildAction||h.z||h.vz||modal)return;
 const field=kind==='loot'&&typeof inventory19!=='undefined'?inventory19.nearby(s,h,62):null;
 const chest=kind==='loot'&&!field?nearbyChest(h):null,post=kind==='loot'&&!field&&!chest?waypostAt(h):null;
 if(kind==='loot'&&!field&&!chest&&(!post||h.visited.includes(post.id))){
  note(post?post.name+' is open for construction.':'Move beside a chest or waystation.');return
 }
 const isAttack=kind==='attack',spec=isAttack&&typeof weaponSpec==='function'?weaponSpec(h):{range:56,cost:10,duration:.706,contact:.54,clip:'attack',foley:'swish'};
 if(isAttack&&h.energy<spec.cost){note('Rest to regain stamina.');return}
 if(isAttack){
  if(spec.id!=='bow'&&typeof foley==='function')foley('grunt',h.x,h.y);
  h.energy-=spec.cost;
  if(!aim)aim=s.foes.filter(b=>b.n>0&&dist(b,h)<spec.range+18).sort((a,b)=>dist(a,h)-dist(b,h))[0];
  if(spec.id!=='bow')soundAt(h.x,h.y,spec.foley)
 }
 h.mounted=false;h.vx=h.vy=0;h.stepping=false;
 let target=field||chest||post||aim;
 if(target)h.heading=headingTo(h,target);
 heroAct={kind:isAttack?spec.clip:kind,chest,post,field19:field?.id,time:0,duration:kind==='loot'?1.18:spec.duration,contact:kind==='loot'?.54:spec.contact,resolved:false,weapon:isAttack?spec.id:undefined}
}
function actionTick(dt){
 const a=heroAct,h=s.hero;if(!a)return;
 a.time+=dt;
 if(!a.resolved&&a.time>=a.duration*(a.contact??.54)){
  a.resolved=true;
  if(a.kind!=='loot'){
   if(a.weapon==='bow'&&typeof physics14!=='undefined'){physics14.heroBow(s,h,combatFX)}
   else if(typeof getWeaponTarget==='function'){
    const target=getWeaponTarget(h);
    if(target)s.swordTarget=target.id;
    else if(a.weapon==='bow'){
     const spec=weaponSpec(h),ang=h.heading||0;
     const tx=h.x+Math.cos(ang)*spec.range,ty=h.y+Math.sin(ang)*spec.range;
     soundAt(h.x,h.y,'bow');effects.push({kind:'arrow',x:h.x,y:h.y,z:21,tx,ty,t:animClock,duration:.365})
    }
   }else{
   let closest=Infinity;
   for(let g of s.foes){
    if(dist(h,g)>74)continue;
    // Aim against the displayed front rank, not an empty space at the banner.
    for(let f of companyRig(g).fighters){
     let d=Math.hypot(f.x-h.x,(f.y-h.y));
     if(d<=50&&d<closest&&Math.cos(headingTo(h,f)-(h.heading||0))>.29){closest=d;s.swordTarget=g.id}
    }
   }
   }
  }else if(a.field19!==undefined){
   const why=inventory19.collect(s,'host',h,'hero',a.field19);
   if(why)note(why);else{burst(h.x,h.y,'coins',0,'Cargo collected');refresh(true);save('auto')}
  }else if(a.chest&&s.caches.includes(a.chest)){
   const reward=a.chest.spoils?{gold:8,gear:2}:{gold:6};
   if(typeof relicLoot15==='function')relicLoot15(s,a.chest);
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
function workTick(dt){
 for(let o of s.sites){
  if(!o.breaking&&!(o.build&&o.staff))continue;
  const demo=!!o.breaking,time=demo?2.4-o.breaking:(o.k==='home'?3.2:o.k==='towncentre'?10:5.5)-o.build;
  if(demo&&time<1.4&&time+dt>=1.4)burst(o.x,o.y,'crash');
  if(!demo&&o.build<=dt+.000001){burst(o.x,o.y+19,'wood',0,'Complete');if(typeof foley==='function')foley('complete',o.x,o.y)}
  if(demo&&time>1.55)continue;
  for(let side of [-1,1]){
   let t=time/.716+(side<0?.45:0)-.55;
   if(Math.floor(t+dt/.716)>Math.floor(t))
    {burst(o.x+side*Math.min(bxSize(o)*.235,58),o.y+12,'wood');if(!demo&&typeof foley==='function')foley('build',o.x,o.y)}
  }
 }
}
function animate(dt){
 animClock+=dt;march(dt);
 effects=effects.filter(e=>{
  if(!e.played&&animClock>=e.t){e.played=true;if(e.kind==='arrow'){
    if(typeof foley==='function'&&animClock-lastArrow>.08){foley('arrow',e.x,e.y,e.tx,e.ty);lastArrow=animClock}
   }else{
    soundAt(e.x,e.y,e.kind==='arrowhit'?'impact':e.kind);if(e.hurt&&typeof foley==='function')foley('hurt',e.x,e.y);
    if(typeof emit3D==='function')emit3D(e.kind==='axe'?'steel':e.kind,e.x,e.y,groundZ(e.x,e.y)+(e.kind==='step'||e.kind==='blast'||e.kind==='crash'?0:11))
   }}
  return animClock-e.t<e.duration
 })
}
