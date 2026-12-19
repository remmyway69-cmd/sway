'use strict';
// Loyal companies keep a moving perimeter around their lord. Orders are data,
// not a camera effect: the host's combat tick moves and fights the companies.
const escortStances12=['Follow','Protect'];
const isEscort12=a=>!a.red&&escortStances12.includes(a.stance);
function escortLord12(g,a){
 if(a.escortPeer&&a.escortPeer!=='host'&&typeof netVisiblePeers==='function'){
  const p=netVisiblePeers().find(p=>p.id===a.escortPeer);
  if(p?.h)return p.h;
  if(typeof netGuest==='function'&&netGuest()&&typeof netState!=='undefined'&&netState?.id===a.escortPeer)return g.hero;
 }
 if(typeof netGuest==='function'&&netGuest()&&typeof netVisiblePeers==='function')return netVisiblePeers().find(p=>p.id==='host')?.h||g.hero;
 return g.hero;
}
function orderEscort12(g,a,stance,peer='host'){
 if(!a||!g.army.includes(a)||a.n<1)return 'Select a friendly company first.';
 if(!['Guard','Hold','Advance',...escortStances12].includes(stance))return 'Unknown order.';
 if(isEscort12(a)||escortStances12.includes(stance)){
  if(a.raidCamp!==undefined){const err=recallCampRaid(g,a.id);if(err)return err}
  a.to=null;
 }
 delete a.pickup19;delete a.delivery19;a.stance=stance;a.to=null;delete a.escortPace;
 if(isEscort12(a))a.escortPeer=peer;else delete a.escortPeer;
 return '';
}
function escortCancel12(a){if(isEscort12(a)){a.stance='Guard';delete a.escortPeer;delete a.escortPace}}
function escortPlan12(g,a,range){
 if(!isEscort12(a))return null;
 const h=escortLord12(g,a);if(!h)return null;
 const team=g.army.filter(u=>isEscort12(u)&&u.escortPeer===a.escortPeer&&u.n>0).sort((u,v)=>u.id-v.id);
 const index=Math.max(0,team.indexOf(a)),count=team.length||1,protect=a.stance==='Protect';
 const theta=(h.heading||0)+(protect?(count===1?0:index*Math.PI*2/count):Math.PI+(index-(count-1)/2)*.72);
 const radius=protect?(a.type==='Bows'?102:83):(count>2?102:76);
 let goal={x:clamp(h.x+Math.cos(theta)*radius,borderland.left+20,borderland.right-20),y:clamp(h.y+Math.sin(theta)*radius,borderland.top+20,borderland.bottom-20)};
 if(wet(goal.x,goal.y)&&!bridge(goal.y))goal.x=river(goal.y)+(h.x>=river(h.y)?76:-76);
 let foe=null,best=Infinity;
 for(const e of g.foes){
  if(!e.n)continue;
  let lordGap=dist(h,e),gap=dist(a,e);
  if(lordGap>(protect?250:125)||gap>(protect?320:range+18))continue;
  if(gap>range&&dist(a,h)>285)continue;
  const score=lordGap*.67+gap*.33;
  if(score<best){best=score;foe=e}
 }
 const danger=foe&&protect&&dist(a,foe)>range&&dist(a,h)<240;
 const move=danger?foe:goal;
 const d=dist(a,h),pace=clamp(Math.hypot(h.vx||0,h.vy||0)*.78+(d>145?37:14),44,96);
 a.escortPace=pace;
 return {foe,move,pace,goal,h};
}
function heroVitals12(g,dt,emit=()=>{}){
 if(!g.hero)return;
 let heroes=[g.hero];
 if(typeof netVisiblePeers==='function'&&!(typeof netGuest==='function'&&netGuest()))heroes.push(...netVisiblePeers().filter(p=>p.h).map(p=>p.h));
 for(const h of heroes){
  if(!Number.isFinite(h.vitality))h.vitality=100;
  h.hurtTime=Math.max(0,(h.hurtTime||0)-dt);
  h.safeTime=Math.max(0,(h.safeTime||0)-dt);
  const danger=g.foes.filter(e=>e.n>0&&dist(e,h)<(e.type==='Bows'?132:63));
  if(!danger.length){h.vitality=Math.min(100,h.vitality+dt*3.5);continue}
  if(h.safeTime||h.hurtTime||h.z>20)continue;
  // A nearby protector intercepts a strike before it reaches the lord.
  const near=g.army.filter(a=>isEscort12(a)&&a.stance==='Protect'&&escortLord12(g,a)===h&&a.n>0&&dist(a,h)<180);
  const enemy=danger.sort((a,b)=>dist(a,h)-dist(b,h))[0],covered=near.some(a=>dist(a,enemy)<(a.type==='Bows'?245:116));
  let hit=Math.max(1,Math.round((enemy.type==='Bows'?8:12)*Math.min(1.5,.6+enemy.n/24)*(covered?.22:1)));
  if(typeof tactics17!=='undefined')hit=tactics17.defend(g,h,enemy,hit);
  h.vitality=Math.max(0,h.vitality-hit);h.hurtTime=1.25;h.energy=Math.max(0,h.energy-hit*.6);
  emit(h,hit,covered);
  if(h.vitality<=0){
   if(g.inventory19&&typeof inventory19!=='undefined'){
    const peer=h===g.hero?'host':typeof netVisiblePeers==='function'?netVisiblePeers().find(p=>p.h===h)?.id:null;
    if(peer)inventory19.drop(g,inventory19.heroKey(peer),h)
   }
   h.vitality=65;h.safeTime=8;h.hurtTime=1.25;h.x=keep.x;h.y=keep.y+62;h.vx=h.vy=h.vz=h.z=0;h.mounted=false;h.stepping=false;h.wildAction=null;
   if(typeof heroAct!=='undefined'&&h===g.hero)heroAct=null;
   log(g,'The wounded lord was carried back to the high hall.');
   emit(h,0,false);
  }
 }
}
function escortQuick12(g,h,dismiss,peer='host'){
 if(!h)return 'Explore as a lord first.';
 if(dismiss){for(const a of g.army)if(isEscort12(a)&&a.escortPeer===peer)orderEscort12(g,a,'Guard');return ''}
 const a=g.army.filter(a=>!isEscort12(a)&&a.grit>=21&&a.raidCamp===undefined&&a.n>0).sort((a,b)=>dist(a,h)-dist(b,h))[0];
 if(!a)return 'No free company. Muster more or recall a levy.';
 return orderEscort12(g,a,'Protect',peer);
}
function lordHit12(h,n,covered){
 if(n){if(typeof foley==='function')foley('hurt',h.x,h.y);if(typeof burst==='function')burst(h.x,h.y,'steel',0,covered?'Guard blocks · −'+n:'Lord wounded · −'+n)}
 else if(typeof note==='function')note('You were carried to the high hall. Recover and regroup.');
}
function updateExpedition12(){
 const h=s.hero,v=Math.ceil(h.vitality??100),count=s.army.filter(a=>isEscort12(a)&&escortLord12(s,a)===h).length;
 const bar=el('vital12'),label=el('vitalLabel12'),ctrl=el('escortLabel12');
 if(bar)bar.style.width=v+'%';if(label)label.textContent='Health '+v+'%';
 if(ctrl)ctrl.textContent=count?count+' escort companies':'No escort';
 const wildlife=el('wildHint12');if(wildlife&&typeof wildlifeHint==='function')wildlife.textContent=wildlifeHint(s,h);
}
if(typeof module!=='undefined')module.exports={isEscort12,orderEscort12,escortCancel12,escortPlan12,heroVitals12,escortQuick12};
