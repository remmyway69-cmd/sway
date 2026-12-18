'use strict';
let exploring=false,travelTime=0,miniQ=-1,miniBase=off(720,462),lastHint='',lastStep=-1;
const riders=[];
function prepareJourney(){
 exploring=false;travelTime=0;lastHint='';
 if(!s.hero)s.hero=newTraveller();
 if(!s.hero.visited)s.hero.visited=[];
 el('travel').hidden=true;el('trail').classList.remove('active');el('trail').textContent='Explore  ·  F'
}
function endWalk(){
 if(!exploring)return;
 exploring=false;keys={};cam.z=1;confine();
 if(!s.hero.z){s.hero.vx=s.hero.vy=0}
 el('travel').hidden=true;el('trail').classList.remove('active');el('trail').textContent='Explore  ·  F';
 el('mission').hidden=!!panel;el('time').querySelector('.pause').title='Pause / resume (Space)'
}
function startWalk(){
 if(!s.hero||s.realm?.finished||s.over||s.battle&&s.victory)return;
 openPanel('');exploring=true;speed=1;paused=false;keys={};cursor=null;lastHint='';
 center(s.hero,2.17);el('travel').hidden=false;el('trail').classList.add('active');el('trail').textContent='Strategy  ·  F';
 el('time').querySelector('.pause').title='Pause / resume (P)';
 refresh(true);walkHint()
}
function walkHint(){
 let h=s.hero,o=waypostAt(h),w=farPosts[h.target],owned=o&&h.visited.includes(o.id);
 const target=!!w&&!o;
 let label=o?(owned?'Claimed · '+o.name:'E  ·  Claim '+o.name):w?w.name+' · '+Math.round(dist(h,w)/10)*10+' paces':'Every road is open';
 if(paused)label='Paused · P to resume';
 if(label!==lastHint){el('bearing').textContent=label;lastHint=label}
 el('needle').hidden=!target||paused;
 if(target)el('needle').style.transform='rotate('+Math.atan2(w.y-h.y,w.x-h.x)+'rad)';
 el('fatigue').style.width=h.energy+'%';el('fatigue').style.background=h.energy<20?'#e89a74':'#bcd596';
 let a=district(h.x,h.y);
 const place=districts[a]+' · '+h.ground+' · '+h.visited.length+' / 12';
 if(el('place').textContent!==place)el('place').textContent=place;
 let mount=h.mounted?'Q  Dismount':'Q  Mount';
 if(el('mount').textContent!==mount)el('mount').textContent=mount;
}
function walkFrame(dt,x,y){
 let h=s.hero;
 if(!paused){
  travelTime+=dt;
  let env={sites:s.sites,weather:s.weather,near:allTerrain,roads:segments};
  while(travelTime>=PHYSICS_DT){
   let event=travelTick(h,{x,y,fast:keys.shift},env);
   if(exploring&&event&&now-lastStep>.065){footfall(event,h);lastStep=now}
   travelTime-=PHYSICS_DT
  }
 }
 if(exploring){
  let k=1-Math.exp(-dt*9);
  cam.x+=(h.x+.16*h.vx-cam.x)*k;cam.y+=(h.y-12+.16*h.vy-cam.y)*k;confine();walkHint()
 }
}
function drawLord(c,h){
 const speed=Math.hypot(h.vx,h.vy),m=h.mounted,moving=speed>8;
 let frame=moving?[0,1,2,1][Math.floor(h.stride*2)%4]:1;
 if(speed>(m?161:104))frame=[0,3,2,1][Math.floor(h.stride*2)%4];
 if(h.z>0)frame=m?2:3;
 let sprite=riders[frame+(m?4:0)],w=m?20:12;
 shade(h.x+2,h.y,w*2.6,w*.82,.75-h.z*.018);
 c.save();c.translate(h.x,h.y);
 c.beginPath();c.ellipse(0,0,w,w*.44,0,0,Math.PI*2);c.strokeStyle='#ffdc90df';c.lineWidth=exploring?.86:1.6;c.stroke();
 let ht=m?46:32,lift=h.z+(moving&&!h.z?Math.abs(Math.sin(h.stride*Math.PI))*1.6:0);
 if(sprite){
  let size=m?([46,46,39,43][frame]):ht;
  cut(c,sprite,0,1-lift,size,.98,h.face<0)
 }else figure(0,-lift,'#21565e',false,moving,2);
 c.translate(0,-ht-8-lift);path(c,[[-5,-4],[0,-10],[5,-4],[0,2]],'#573217');path(c,[[-4,-4],[0,-9],[4,-4],[0,1]],'#ffdb82');c.restore()
}
function mapX(x){return (x+W)/(3*W)}
function mapY(y){return (y+H)/(3*H)}
function mapPoint(e,c){
 let r=c.getBoundingClientRect();return {x:3*W*(e.clientX-r.left)/r.width-W,y:3*H*(e.clientY-r.top)/r.height-H}
}
function survey(){
 const c=miniBase.getContext('2d');c.save();c.scale(720/(3*W),462/(3*H));c.translate(W,H);
 for(let k=0;k<9;k++){
  let x=(k%3-1)*W,y=(Math.floor(k/3)-1)*H;
  c.drawImage(ground,x,y);c.fillStyle=['#253c4775','#f4e1b349','#835e3447','#1339225c','#b8a35e26','#d4af5c36','#49312148','#315d6125','#83573353'][k];c.fillRect(x,y,W,H)
 }
 c.fillStyle='#1b422b77';for(let o of grove)c.fillRect(o.x-10,o.y-12,28,24);
 for(let o of features)if(o.pic===12)oval(c,o.x,o.y,66,36,'#716657bd');
 for(let tr of roads){path(c,tr,'#58351f76',40);path(c,tr,'#e0b872',20)}
 let water=[];for(let y=-H;y<=2*H;y+=8)water.push([river(y),y]);
 path(c,water,'#3d6e72',139);path(c,water,'#719da5',73);
 for(let y of ford)line(c,river(y)-106,y,river(y)+106,y,'#f8da99',48);
 c.restore();miniQ=terrain
}
function cartography(target,large=false){
 let c=target.getContext('2d'),w=target.width,h=target.height;
 if(miniQ!==terrain)survey();
 c.drawImage(miniBase,0,0,w,h);
 let x=o=>w*mapX(o.x),y=o=>h*mapY(o.y),u=large?2:1;
 for(let o of s.sites){c.fillStyle='#ffe4a4';c.fillRect(x(o)-u,y(o)-u,2*u,2*u)}
 for(let o of [...s.foes,...s.army])oval(c,x(o),y(o),2.5*u,2.5*u,o.red?'#df4e2e':'#174950');
 if(s.realm?.field){let f=s.realm.field;oval(c,x(f),y(f),5*u,5*u,'#542a13');oval(c,x(f),y(f),3*u,3*u,'#ffe052')}
 if(large){
  c.textAlign='center';c.fillStyle='#f5e8bdab';c.font='bold 14px Georgia';
  c.shadowBlur=4;c.shadowColor='#121913';
  for(let j=0;j<9;j++)c.fillText(districts[j].toUpperCase(),(j%3+.5)*w/3,(Math.floor(j/3)+.16)*h/3);
  c.shadowBlur=0
 }
 for(let o of farPosts){
  let X=x(o),Y=y(o),seen=s.hero.visited.includes(o.id),here=s.hero.target===o.id;
  let k=(here?5:3)*u;
  if(large||here){oval(c,X,Y,k+1.5,k+1.5,'#352b1b')}
  path(c,[[X-k,Y],[X,Y-k],[X+k,Y],[X,Y+k]],seen?'#a2f1c1':here?'#ffe36b':'#f3d9a2');
  if(large){
   c.font='bold 14px Georgia';let a=c.measureText(o.name).width+14,b=clamp(X,a/2+3,w-a/2-3);
   c.fillStyle='#1b281ded';c.fillRect(b-a/2,Y+11,a,22);c.fillStyle=here?'#ffe370':seen?'#a4f0c3':'#fff0cc';c.fillText(o.name,b,Y+27)
  }
 }
 c.strokeStyle='#fff1b7';c.lineWidth=1.3;
 c.strokeRect(w*mapX(cam.x-sx/zoom/2),h*mapY(cam.y-sy/zoom/2),sx/zoom*w/(3*W),sy/zoom*h/(3*H));
 let me=s.hero;
 oval(c,x(me),y(me),4*u,4*u,'#102834');oval(c,x(me),y(me),2.6*u,2.6*u,'#94f7ff');
 if(large){c.font='bold 14px Georgia';c.fillStyle='#132d26';c.fillRect(x(keep)-38,y(keep)-35,76,20);c.fillStyle='#fff5c9';c.fillText('High hall',x(keep),y(keep)-20)}
}
function drawMini(){cartography(el('mini'))}
function openSurvey(){
 const h=s.hero;
 let o=farPosts[h.target];
 return '<button class="close" data-cmd="resume" title="Close map">×</button><small>9 districts &nbsp; · &nbsp; '+h.visited.length+' / 12 waystations claimed</small><h2>Roads of Thornmere</h2><canvas id="chart" width="900" height="574"></canvas><p>Choose a diamond to track a waystation. Click open ground to move the camera. You are the blue dot.</p><div class="routeFoot">'+btn(o?'Travel toward '+o.name:'Explore on foot','goWalk',true)+btn('High hall','goHall')+btn('Close · Tab','resume')+'</div>'
}
function surveyClick(e){
 let point=mapPoint(e,el('chart')),o=farPosts.find(a=>Math.abs(a.x-point.x)<440&&point.y-a.y<355&&point.y-a.y>-135);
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
  case 'mount':if(exploring&&!h.z&&!paused){h.mounted=!h.mounted;walkHint();tone(h.mounted?196:147)}return true;
  case 'jump':if(exploring&&!paused)vault(h);return true;
  case 'claim':
   if(exploring&&!paused){
    let o=waypostAt(h),fail=visitPost(s);
    if(fail)note(fail);else{refresh(true);note(o.story+' '+costs(o.reward));save('auto');chime()}
   }
   return true
 }
 return false
}
