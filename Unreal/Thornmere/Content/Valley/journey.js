'use strict';
let heroLanded20=-Infinity;
let exploring=false,travelTime=0,miniQ=-1,miniBase=off(720,462),lastHint='',lastStep=-1;
const riders=[];
function prepareJourney(){
 exploring=false;travelTime=0;lastHint='';
 if(!s.hero)s.hero=newTraveller();
 if(!s.hero.visited)s.hero.visited=[];if(s.hero.room21&&typeof roomExit21==='function')roomExit21(s,s.hero);resetMotion();
 el('travel').hidden=true;el('trail').classList.remove('active');el('trail').textContent='Explore  ·  F'
}
function endWalk(){
 if(!exploring)return;
 if(s.hero.room21&&typeof roomExit21==='function')roomExit21(s,s.hero);
 heroAct=null;if(s.hero)s.hero.wildAction=null;exploring=false;keys={};if(typeof streetMode13==='function')streetMode13(false);cam.z=1;confine();
 if(!s.hero.z){s.hero.vx=s.hero.vy=0}
 el('travel').hidden=true;el('trail').classList.remove('active');el('trail').textContent='Explore  ·  F';
 el('mission').hidden=!!panel;el('time').querySelector('.pause').title='Pause / resume (Space)'
}
function startWalk(){
 if(!s.hero||s.realm?.finished||s.over||s.battle&&s.victory)return;
 unpin3();openPanel('');exploring=true;speed=1;paused=false;keys={};cursor=null;lastHint='';
 center(s.hero,4.3);if(typeof streetMode13==='function')streetMode13(false);el('travel').hidden=false;el('trail').classList.add('active');el('trail').textContent='Strategy  ·  F';
 el('time').querySelector('.pause').title='Pause / resume (P)';
 refresh(true);walkHint()
}
function walkHint(){
 let h=s.hero,o=waypostAt(h),w=farPosts[h.target],owned=o&&h.visited.includes(o.id);
 const chest=nearbyChest(h),target=!!w&&!o&&!chest&&!heroAct;
 let label=o?(owned?'Claimed · '+o.name:'E  ·  Claim '+o.name):w?w.name+' · '+Math.round(dist(h,w)/10)*10+' paces':'Every road is open';
 const field=typeof inventory19!=='undefined'&&inventory19.nearby(s,h,62);
 if(chest)label=chest.spoils?'E  ·  Loot fallen company':'E  ·  Open travel chest';
 if(field)label='E · Loot '+inventory19.describe(field.goods);
 if(heroAct)label=heroAct.kind!=='loot'?(typeof heroWeaponLabel==='function'?heroWeaponLabel(h):'Sword')+' attack':heroAct.post?'Opening the road':'Searching chest';
 if(typeof roomNear21==='function'){
  const room=roomFor21(s,h),near=roomAllowed21()&&!h.mounted&&!h.z&&roomNear21(s,h);
  const enter=el('enter21');enter.hidden=!room&&!near;enter.textContent=room?'Enter · Leave '+room.name:near?'Enter · Visit '+near.name:'Enter building';
  if(room)label='Inside '+room.name+' · Enter to exit';else if(near&&!chest&&!field&&!heroAct)label='Enter · Visit '+near.name
 }
 if(paused)label='Paused · P to resume';
 if(label!==lastHint){el('bearing').textContent=label;lastHint=label}
 el('needle').hidden=!target||paused;
 if(target)el('needle').style.transform='rotate('+Math.atan2(w.y-h.y,w.x-h.x)+'rad)';
 el('fatigue').style.width=h.energy+'%';el('fatigue').style.background=h.energy<20?'#e89a74':'#bcd596';
 let a=district(h.x,h.y);
 const place=districts[a]+' · '+(typeof terrainTitle12==='function'?terrainTitle12(h.x,h.y)+' · ':'')+h.ground+' · '+h.visited.length+' / '+farPosts.length;
 if(el('place').textContent!==place)el('place').textContent=place;
 let mount=h.mounted?'Q  Dismount':'Q  Mount';
 if(el('mount').textContent!==mount)el('mount').textContent=mount;
 const armor='Y · '+heraldry[h.style||0];if(el('armor').textContent!==armor)el('armor').textContent=armor;
 const weapon=typeof heroWeaponLabel==='function'&&el('weapon');if(weapon){const name='T · '+heroWeaponLabel(h);if(weapon.textContent!==name)weapon.textContent=name}
}
function walkFrame(dt,x,y){
 let h=s.hero;
 if(!paused){
  travelTime+=dt;
  let env={sites:s.sites,hall:s.hall,weather:s.weather,near:allTerrain,roads:segments,forts:s.forts,paths:paths3,roads12:s.roads12,roadRevision12:s.roadRevision12};
  while(travelTime>=PHYSICS_DT){
   if(typeof wildHeroStep==='function'){const busy=!!h.wildAction;wildHeroStep(s,h,PHYSICS_DT);if(busy){travelTime-=PHYSICS_DT;continue}}
   if(heroAct){actionTick(PHYSICS_DT);travelTime-=PHYSICS_DT;continue}
   let event=travelTick(h,{x,y,fast:keys.shift},env);
   if(exploring&&event&&(h.running||h.mounted||event==='land')&&h.ground!=='Road')burst(h.x,h.y,'step');
   if(event==='land')heroLanded20=now;
   if(exploring&&event&&now-lastStep>.065){footfall(event,h);lastStep=now}
   travelTime-=PHYSICS_DT
  }
 }
 if(exploring){
  let k=1-Math.exp(-dt*9);
  cam.x+=(h.x+.16*h.vx-cam.x)*k;cam.y+=(h.y-12*view3.cos+.16*h.vy-cam.y)*k;confine();walkHint()
 }
}
function mapX(x){return (x-borderland.left)/borderland.width}
function mapY(y){return (y-borderland.top)/borderland.height}
function mapPoint(e,c){
 let r=c.getBoundingClientRect();return {
  x:borderland.left+borderland.width*(e.clientX-r.left)/r.width,
  y:borderland.top+borderland.height*(e.clientY-r.top)/r.height
 }
}
function survey(){
 const c=miniBase.getContext('2d');c.clearRect(0,0,720,462);
 c.drawImage(earth3||ground,0,0,720,462);
 c.fillStyle='#1b422b77';
 for(let o of grove)c.fillRect(mapX(o.x)*720,mapY(o.y)*462,1.4,1.4);
 c.strokeStyle='#dad1ab55';c.lineWidth=.6;
 for(let i=1;i<5;i++){
  line(c,144*i,0,144*i,462,'#ded7b861',.65);
  line(c,0,462*i/5,720,462*i/5,'#ded7b861',.65)
 }
 miniQ=landRevision
}
function cartography(target,large=false){
 let c=target.getContext('2d'),w=target.width,h=target.height;
 if(miniQ!==landRevision)survey();
 c.drawImage(miniBase,0,0,w,h);
 let x=o=>w*mapX(o.x),y=o=>h*mapY(o.y),u=large?2:1;
 for(let o of s.sites){c.fillStyle='#ffe4a4';c.fillRect(x(o)-u,y(o)-u,2*u,2*u)}
 for(let o of [...s.foes,...s.army])oval(c,x(o),y(o),2.5*u,2.5*u,o.red?'#df4e2e':'#174950');
 if(s.realm?.field){let f=s.realm.field;oval(c,x(f),y(f),5*u,5*u,'#542a13');oval(c,x(f),y(f),3*u,3*u,'#ffe052')}
 if(large){
  c.textAlign='center';c.fillStyle='#f5e8bdab';c.font='bold 14px Georgia';
  c.shadowBlur=4;c.shadowColor='#121913';
  for(let d of districtBounds)c.fillText(districts[d.id].toUpperCase(),w*mapX((d.left+d.right)/2),h*mapY(d.top+160));
  c.shadowBlur=0
 }
 for(let o of farPosts){
  let X=x(o),Y=y(o),seen=s.hero.visited.includes(o.id),here=s.hero.target===o.id;
  let k=(here?5:o.id>=12?3.5:3)*u;
  if(large||here){oval(c,X,Y,k+1.5,k+1.5,'#352b1b')}
  path(c,[[X-k,Y],[X,Y-k],[X+k,Y],[X,Y+k]],seen?'#a2f1c1':here?'#ffe36b':o.id>=12?'#eac28a':'#f3d9a2');
  if(large&&o.id>=12&&!seen)oval(c,X,Y,1,1,'#342e25');
  if(large&&o.id===s.hero.target){
   c.font='bold 13px Georgia';let a=c.measureText(o.name).width+14,b=clamp(X,a/2+3,w-a/2-3);
   c.fillStyle='#1b281ded';c.fillRect(b-a/2,Y+11,a,22);c.fillStyle=here?'#ffe370':seen?'#a4f0c3':'#fff0cc';c.fillText(o.name,b,Y+27)
  }
 }
 for(let p of raidCamps(s)){
  let X=x(p),Y=y(p),k=large?5:2;
  oval(c,X,Y,k+1,k+1,'#231a12');oval(c,X,Y,k-.4,k-.4,p.state==='captured'?'#91e4b6':p.state==='siege'?'#ffdd76':'#db6a4b');
  if(large&&p.id===raidTarget){c.fillStyle='#fff0bd';c.font='bold 12px Georgia';c.fillText(p.name,X,Y+16)}
 }
 c.strokeStyle='#fff1b7';c.lineWidth=1.3;
 c.beginPath();
 for(let xy of [[0,0],[sx,0],[sx,sy],[0,sy]]){
  let point=unproject(...xy);c.lineTo(x(point),y(point))
 }
 c.closePath();c.stroke();
 for(const p of s.inventory19?.loot||[]){c.fillStyle='#f0bb55';c.fillRect(x(p)-u*1.5,y(p)-u*1.5,3*u,3*u)}
 for(let f of s.forts||[])oval(c,x(f),y(f),u,u,'#ffecac');
 let me=s.hero;
 oval(c,x(me),y(me),4*u,4*u,'#102834');oval(c,x(me),y(me),2.6*u,2.6*u,'#94f7ff');
 if(large&&typeof wildlifeMap12==='function')wildlifeMap12(c,w,h,s);
 if(large){c.font='bold 14px Georgia';c.fillStyle='#132d26';c.fillRect(x(keep)-38,y(keep)-35,76,20);c.fillStyle='#fff5c9';c.fillText('High hall',x(keep),y(keep)-20)}
}
function drawMini(){cartography(el('mini'))}
function openSurvey(){
 const h=s.hero;
 let o=farPosts[h.target];
 const kinds={orchard:'Orchard',circle:'Ancient monument',lodge:'Shelter',bazaar:'Trading post',well:'Water source',beacon:'Beacon tower',observatory:'Observatory',mill:'Windmill',chapel:'Sacred ruin',kiln:'Kiln yard',ferry:'Caravan landing',gatehouse:'Gatehouse',camp:'Waystation',ruin:'Ruins',watch:'Watchfire',quarry:'Quarry'};
 const chosen=o?'<section class="poiSelected" style="padding:9px 12px;margin:7px 0;border:1px solid #b1965c70;background:#142628;"><small>'+districts[district(o.x,o.y)]+' · '+(kinds[o.kind]||'Landmark')+'</small><h3>'+o.name+'</h3><p>'+o.story+'</p><p><strong>'+(h.visited.includes(o.id)?'Secured · Local expansion unlocked':'Reward · '+costs(o.reward))+'</strong> · '+Math.round(dist(h,o))+' paces away</p></section>':'';
 return '<button class="close" data-cmd="resume" title="Close map">×</button><small>25 districts · 40 outposts &nbsp; · &nbsp; '+h.visited.length+' / '+farPosts.length+' landmarks claimed</small><h2>Roads of Thornmere</h2>'+(typeof mapSeedLabel22==='function'?'<small>World seed · '+mapSeedLabel22(s)+'</small>':'')+'<canvas id="chart" style="max-height:calc(92vh - 286px)" width="900" height="574"></canvas><p>Red circles show raider camps. Gold diamonds reveal landmarks; green diamonds are secured. Aqua marks stocked fishing pools and pale green dots mark wildlife. Walk or ride within 115 paces to claim their supplies. Click open land to move the camera.</p>'+chosen+'<div class="routeFoot">'+btn(o?'Travel toward '+o.name:'Explore on foot','goWalk',true)+btn('High hall','goHall')+btn('Close · Tab','resume')+'</div>'
}
function surveyClick(e){
 let point=mapPoint(e,el('chart')),c=campAt(s,point.x,point.y,135),o=farPosts.find(a=>dist(point,a)<152);
 if(c&&(!o||dist(point,c)<dist(point,o))){openModal('');issue('raidFocus:'+c.id);return}
 if(o){s.hero.target=o.id;openModal('survey')}
 else{openModal('');endWalk();openPanel('');center(point,.91)}
}
function travelAction(cmd){
 let h=s.hero;
 switch(cmd){
  case 'survey':openModal(modal==='survey'?'':'survey');return true;
  case 'goWalk':openModal('');startWalk();return true;
  case 'goHall':openModal('');endWalk();center(keep,1);return true;
  case 'wander':if(exploring)endWalk();else startWalk();return true;
  case 'interior21':if(exploring&&!paused&&!heroAct&&!h.wildAction){note(roomToggle21(s,h));view3.eyeReady20=false;walkHint()}return true;
  case 'mount':if(!h.room21&&exploring&&!h.z&&!h.vz&&!paused&&!heroAct&&!h.wildAction){h.mounted=!h.mounted;walkHint();tone(h.mounted?196:147)}return true;
  case 'jump':if(!h.room21&&exploring&&!paused&&!heroAct&&!h.wildAction)vault(h);return true;
  case 'claim':if(h.room21){note('Leave the room to collect outdoor loot.');return true}startAction('loot');return true;
  case 'strike':if(h.room21)return true;if(typeof tryBowHunt22==='function'&&tryBowHunt22())return true;startAction('attack',typeof aimInfo22==='function'&&weaponSpec(h).id==='bow'?aimInfo22(s,h)?.p:undefined);return true
 }
 return false
}
