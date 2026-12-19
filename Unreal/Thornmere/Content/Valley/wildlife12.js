'use strict';
// Deterministic, saveable wildlife and harvesting. The host advances all
// animals, fish stocks and specialist workers; clients only render snapshots.
const wildSpecies=Object.freeze({
 deer:{name:'Deer',health:2,food:9,walk:19,run:58,shy:103,regrow:220},
 boar:{name:'Boar',health:2,food:11,walk:16,run:40,shy:76,regrow:240},
 hare:{name:'Hare',health:1,food:3,walk:13,run:53,shy:78,regrow:145},
 wolf:{name:'Wolf',health:2,food:4,walk:18,run:58,shy:100,regrow:250}
});
const WILD_MAX_WORKERS=12,WILD_ACTIONS=['hunt','fish','harvest','auto'];
const wildOwn=(a,k)=>a&&Object.prototype.hasOwnProperty.call(a,k);
function wildSeed(w){w.seed=(Math.imul(w.seed,1664525)+1013904223)>>>0;return w.seed/4294967296}
function wildDist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function wildBound(x,y){return x>borderland.left+35&&x<borderland.right-35&&y>borderland.top+35&&y<borderland.bottom-35}
function wildDry(g,x,y,structures=true){
 if(!Number.isFinite(x+y)||!wildBound(x,y)||Math.abs(x-river(y))<75)return false;
 if(structures){
  for(const b of g.sites)if(Math.abs(x-b.x)<86&&Math.abs(y-b.y)<68&&Math.hypot(x-b.x,(y-b.y)*1.2)<(b.k==='hall'?110:73))return false;
  for(const b of g.forts||[])if(!b.open&&Math.abs(x-b.x)<65&&Math.abs(y-b.y)<65&&wallGap({x,y},b)<13)return false
 }
 return true
}
function wildInitPoint(g,w,anchor,radius=112){
 for(let i=0;i<28;i++){
  const x=anchor.x+(wildSeed(w)-.5)*radius*2,y=anchor.y+(wildSeed(w)-.5)*radius*2;
  if(wildDry(g,x,y))return {x,y}
 }
 const x=clamp(anchor.x,borderland.left+42,borderland.right-42),y=clamp(anchor.y,borderland.top+42,borderland.bottom-42);
 return {x:Math.abs(x-river(y))>85?x:clamp(river(y)+(x<river(y)?-1:1)*95,borderland.left+42,borderland.right-42),y}
}
function wildlife12(g){
 if(g.wildlife?.v===1)return g.wildlife;
 const w={v:1,seed:(0x12a3417+(g.realm?.i||0)*3779)>>>0,animals:[],fish:[],workers:[],totals:{meat:0,fish:0,hunts:0,catches:0},clock:0,quarter:0};
 const create=(kind,x,y,radius=95)=>{
  const home={x,y},p=wildInitPoint(g,w,home,radius),info=wildSpecies[kind],id=w.animals.length+1;
  w.animals.push({id,kind,x:p.x,y:p.y,home,goal:{...p},heading:wildSeed(w)*Math.PI*2,clip:'feed',phase:wildSeed(w),hp:info.health,age:0,wait:1+wildSeed(w)*5,spooked:0,spent:false});
 };
 // The first herd and fishing banks are close enough to discover on foot.
 for(let [k,x,y,r] of [
  ['deer',1010,1260,60],['deer',1070,1290,65],['deer',895,1330,80],
  ['hare',1185,1190,48],['hare',1640,1355,55],['boar',1110,1490,75],['boar',850,1515,95],
  ['deer',2210,1200,90],['hare',2400,1000,60],['wolf',2370,1530,85],
  ['deer',1510,390,60],['hare',1360,360,45]])create(k,x,y,r);
 for(const d of districtBounds){
  if(d.id===4)continue;
  // Herds are regional, rather than appearing directly in front of the hero.
  const ax=d.left+(d.right-d.left)*(.23+wildSeed(w)*.54),ay=d.top+(d.bottom-d.top)*(.2+wildSeed(w)*.6);
  const types=['deer','deer','hare',d.id%3===0?'wolf':'boar'];
  for(const [i,k] of types.entries()){
   let x=clamp(ax+(wildSeed(w)-.5)*300,d.left+100,d.right-100),y=clamp(ay+(wildSeed(w)-.5)*230,d.top+100,d.bottom-100);
   if(Math.abs(x-river(y))<170)x=clamp(river(y)+(x<river(y)?-1:1)*240,d.left+105,d.right-105);
   create(k,x,y,100+i*9)
  }
 }
 // Spread stocks along connected river. Each pool has a safe shore and a
 // finite catch count that replenishes slowly.
 const ys=[1140,1320,760,1700,260,-180,-930,-1480,-2090,-2790,-3500,1960,2450,3030,3630,4040,4740,5500];
 for(let i=0;i<ys.length;i++){
  const y=ys[i],x=river(y),side=i<6?-1:i%3===0?1:-1;
  if(!wildBound(x,y))continue;
  const max=4+(i%3===0?2:0);
  w.fish.push({id:w.fish.length+1,x,y,bankX:x+side*89,stock:max,max,regen:0,phase:wildSeed(w)})
 }
 g.wildlife=w;return w
}
function wildAnimal(w,id){return w.animals.find(a=>a.id===id)}
function wildFish(w,id){return w.fish.find(a=>a.id===id)}
function wildBank(p,h){
 // Either river bank permits casting; chosen bank is also a useful map marker.
 const side=h.x<river(p.y)?-1:1;
 return {x:p.x+89*side,y:p.y}
}
function wildNearbyFish(g,h,range=77){
 const w=wildlife12(g);
 return w.fish.filter(p=>p.stock>0&&wildDist(h,wildBank(p,h))<=range).sort((a,b)=>wildDist(h,wildBank(a,h))-wildDist(h,wildBank(b,h)))[0]||null
}
function wildNearbyCarcass(g,h,range=36){
 return wildlife12(g).animals.filter(a=>a.hp<=0&&!a.spent&&a.age<160&&wildDist(a,h)<=range).sort((a,b)=>wildDist(a,h)-wildDist(b,h))[0]||null
}
function wildNearbyPrey(g,h,range=210){
 return wildlife12(g).animals.filter(a=>a.hp>0&&wildDist(a,h)<=range&&Math.sign(a.x-river(a.y))===Math.sign(h.x-river(h.y))).sort((a,b)=>wildDist(a,h)-wildDist(b,h))[0]||null
}
function wildHeroAction(g,h,kind='auto',targetId){
 if(!h||!Number.isFinite(h.x+h.y+h.energy)||h.vitality===0||g.over||g.realm?.finished||g.realm?.ready||g.battle&&g.victory)return 'Wildlife is not available now.';
 if(!WILD_ACTIONS.includes(kind))return 'Choose hunting, fishing or collecting.';
 if(h.room21)return 'Leave the building to hunt or fish.';
 if(h.wildAction)return 'Finish your current action first.';
 if(h.wildCool>.001)return 'Rest a moment before the next action.';
 if(h.z>0||h.vz>0)return 'Land before gathering food.';
 let target=null;
 if(kind==='auto'){
  if((target=wildNearbyCarcass(g,h)))kind='harvest';
  else if((target=wildNearbyFish(g,h)))kind='fish';
  else if((target=wildNearbyPrey(g,h)))kind='hunt';
  else return 'Approach a fish pool, living animal within bow range, or a carcass.';
 }
 if(kind==='hunt'){
  if(targetId!==undefined){if(!Number.isSafeInteger(targetId))return 'Invalid target.';target=wildlife12(g).animals.find(a=>a.id===targetId&&a.hp>0);if(!target||wildDist(target,h)>210||Math.sign(target.x-river(target.y))!==Math.sign(h.x-river(h.y)))return 'Target is out of hunting range or blocked by the river.'}
  else target??=wildNearbyPrey(g,h)
 }
 if(kind==='fish')target??=wildNearbyFish(g,h);
 if(kind==='harvest')target??=wildNearbyCarcass(g,h);
 if(!target)return kind==='hunt'?'No game in bow range. Search the woodland.':kind==='fish'?'Stand beside a stocked river pool.':'Move within 36 paces of an uncollected carcass.';
 const cost=kind==='hunt'?12:kind==='fish'?5:3;
 if(h.energy<cost)return 'Rest to recover stamina.';
 h.energy=clamp(h.energy-cost,0,100);h.mounted=false;h.vx=0;h.vy=0;h.stepping=false;h.running=false;
 h.heading=Math.atan2(target.y-h.y,target.x-h.x);
 h.wildAction={kind,time:0,duration:kind==='fish'?3.6:kind==='hunt'?1.42:2.40,target:{id:target.id,x:target.x,y:target.y},resolved:false};
 wildLocal(g,kind==='fish'?target:h,'',kind==='fish'?'splash':kind==='hunt'?'hunt':'rustle');
 return ''
}
function wildLocal(g,h,msg,event){
 if(typeof s==='undefined'||g!==s)return;
 if(event&&typeof foley==='function')foley(event,h.x,h.y);
 if(msg&&h===g.hero&&typeof note==='function')note(msg)
}
function wildGive(g,h,food,kind,w){
 if(h.wildWorker){h.cargo=Math.min(18,(h.cargo||0)+food);return}
 change(g,{food});
 if(kind==='fish')w.totals.fish+=food;else w.totals.meat+=food;
}
function wildHeroStep(g,h,dt){
 if(!h||!Number.isFinite(dt)||dt<=0)return;
 h.wildCool=Math.max(0,(h.wildCool||0)-dt);
 const a=h.wildAction;if(!a)return;
 const w=wildlife12(g);
 if(g.over||g.realm?.finished||g.realm?.ready||g.battle&&g.victory||h.vitality===0||h.z>.01||!WILD_ACTIONS.includes(a.kind)){
  h.wildAction=null;h.wildCool=.4;return
 }
 h.vx=h.vy=0;h.stepping=false;
 const prev=a.time;a.time=Math.min(a.duration,a.time+dt);
 if(a.kind==='harvest'){
  for(const phase of [.33,.47,.60])if(prev<a.duration*phase&&a.time>=a.duration*phase)wildLocal(g,h,'','knife');
  if(prev<a.duration*.81&&a.time>=a.duration*.81)wildLocal(g,h,'','pack')
 }
 const target=a.kind==='fish'?wildFish(w,a.target.id):wildAnimal(w,a.target.id);
 if(target&&!a.resolved&&a.kind==='hunt'){
  a.target.x=target.x;a.target.y=target.y;
  h.heading=Math.atan2(target.y-h.y,target.x-h.x)
 }
 const contact=a.kind==='fish'?.85:a.kind==='hunt'?.64:.76;
 if(!a.resolved&&a.time+1e-9>=a.duration*contact){
  a.resolved=true;
  if(a.kind==='hunt'){
   wildLocal(g,h,'','bow');
   if(target&&target.hp>0&&wildDist(h,target)<=218&&Math.sign(target.x-river(target.y))===Math.sign(h.x-river(h.y))){
    target.hp--;target.spooked=4.5;
    if(!target.hp){
     target.clip='fall';target.phase=0;target.age=0;target.spent=false;
     w.totals.hunts++;wildLocal(g,h,wildSpecies[target.kind].name+' brought down. Approach and press K to collect the meat.');
     wildLocal(g,target,'',target.kind);wildLocal(g,target,'','animalFall')
    }else{target.goal={x:clamp(target.x+(target.x-h.x),borderland.left+40,borderland.right-40),y:clamp(target.y+(target.y-h.y),borderland.top+40,borderland.bottom-40)};wildLocal(g,h,'Wounded '+wildSpecies[target.kind].name.toLowerCase()+' · track it for another shot.');wildLocal(g,target,'',target.kind)}
   }else wildLocal(g,h,'The animal slipped out of bow range.')
  }else if(a.kind==='fish'){
   if(target&&target.stock>0&&wildDist(h,wildBank(target,h))<=85){
    target.stock--;const food=g.weather==='Rain'?4:3;
    a.success=true;w.totals.catches++;wildGive(g,h,food,'fish',w);
    wildLocal(g,h,'Catch landed · +'+food+' food','fish');wildLocal(g,target,'','splash')
   }else wildLocal(g,h,'No catch. Move to a stocked fishing pool.')
  }else if(target&&target.hp<=0&&!target.spent&&wildDist(h,target)<=42){
   target.spent=true;const food=wildSpecies[target.kind].food;wildGive(g,h,food,'meat',w);a.success=true;
   wildLocal(g,h,'Harvested '+wildSpecies[target.kind].name.toLowerCase()+' · +'+food+' food','rustle')
  }else wildLocal(g,h,'The carcass is already collected.')
 }
 if(a.time+1e-9>=a.duration){h.wildAction=null;h.wildCool=.45}
}
function wildlifeHint(g,h){
 if(h.wildAction){const a=h.wildAction;return (a.kind==='hunt'?'Drawing hunting bow':a.kind==='fish'?'Fishing':'Collecting meat')+' · '+Math.round(100*a.time/a.duration)+'%'}
 if(wildNearbyCarcass(g,h))return 'K · Collect game';
 const pool=wildNearbyFish(g,h);
 if(pool)return 'K · Fish ('+pool.stock+'/'+pool.max+' catches)';
 const a=wildNearbyPrey(g,h);
 if(a)return 'K · Hunt '+wildSpecies[a.kind].name.toLowerCase()+' · '+Math.round(wildDist(a,h))+'/210 paces';
 return 'K · Hunt / fish near wildlife'
}
function wildChooseAnimalGoal(g,w,a,r=220){
 let q=wildInitPoint(g,w,a.home,r);
 a.goal=q;a.wait=1+wildSeed(w)*4;
}
function wildMoveAnimal(g,w,a,dt,threats){
 const info=wildSpecies[a.kind];
 if(a.hp<=0){
  a.age+=dt;a.clip='fall';a.phase=Math.min(1,a.age/1.05);
  if(a.age>=info.regrow){
   const p=wildInitPoint(g,w,a.home,130);a.x=p.x;a.y=p.y;a.goal={...p};a.hp=info.health;a.spent=false;a.age=0;a.phase=0;a.clip='feed';a.wait=4;a.spooked=0
  }
  return
 }
 let fear=null,nearest=info.shy;
 for(const h of threats){
  if(!h||!Number.isFinite(h.x+h.y))continue;
  const d=wildDist(a,h);
  if(d<nearest){nearest=d;fear=h}
 }
 if(fear){
  a.spooked=Math.max(a.spooked,1.8);
  const len=Math.max(3,nearest),dx=(a.x-fear.x)/len,dy=(a.y-fear.y)/len;
  // Bounded escape: choose a dry point, trying either flank if blocked.
  const angle=Math.atan2(dy,dx),distance=125+info.shy;
  for(let i=0;i<5;i++){
   const ang=angle+(i===0?0:(i%2?1:-1)*Math.ceil(i/2)*.56),x=a.x+Math.cos(ang)*distance,y=a.y+Math.sin(ang)*distance;
   if(wildDry(g,x,y)){a.goal={x,y};break}
  }
 }
 a.spooked=Math.max(0,a.spooked-dt);
 const run=a.spooked>0,d=wildDist(a,a.goal);
 if(d<3){
  a.wait=Math.max(0,a.wait-dt);
  if(run||!a.wait)wildChooseAnimalGoal(g,w,a);
  a.clip=run?'idle':a.wait>2?'feed':'idle';a.phase=(a.phase+dt*.48)%1;return
 }
 const angle=Math.atan2(a.goal.y-a.y,a.goal.x-a.x);
 let moved=0;
 for(let i=0;i<5;i++){
  const dAngle=i===0?0:(i%2?1:-1)*Math.ceil(i/2)*.62,heading=angle+dAngle,advance=Math.min(d,(run?info.run:info.walk)*dt);
  const x=a.x+Math.cos(heading)*advance,y=a.y+Math.sin(heading)*advance;
  if(!wildDry(g,x,y))continue;
  const prior=Number.isFinite(a.heading)?a.heading:heading,turn=Math.atan2(Math.sin(heading-prior),Math.cos(heading-prior));
  const next=prior+Math.max(-dt*9,Math.min(dt*9,turn));
  a.heading=Math.atan2(Math.sin(next),Math.cos(next));a.x=x;a.y=y;moved=advance;break
 }
 if(moved){
  a.clip=run?'run':'walk';
  const seed=(Math.imul((a.id|0)+71,2246822519)>>>0),scale=19*(.88+(seed%121)/120*.23);
  const height=a.kind==='boar'?.67:a.kind==='wolf'?.76:1;
  const stride=a.kind==='hare'?(run?15:10):scale*height*(run?1.08/.43:.62/.68);
  a.phase=(a.phase+moved/stride)%1
 }
 else{wildChooseAnimalGoal(g,w,a);a.clip='idle';a.phase=(a.phase+dt*.5)%1}
}
function wildCleanOrders(g,raw=g.npcWildOrders){
 const out={};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 const pop=Math.min(480,Math.max(0,g.pop|0)),limit=Math.min(WILD_MAX_WORKERS,workers(g));
 for(const [key,role] of Object.entries(raw)){
  if(Object.keys(out).length>=limit)break;
  const id=Number(key);
  if(Number.isInteger(id)&&id>=0&&id<pop&&String(id)===key&&['hunt','fish'].includes(role))out[key]=role
 }
 return out
}
function wildLabor(g){return Object.keys(wildCleanOrders(g)).length}
function wildWorkerFor(g,id){
 return g.wildlife?.workers.find(w=>w.id===id&&g.npcWildOrders?.[id]===w.role)||null
}
function wildDropPoint(g,w){
 const base=g.sites.filter(b=>!b.build&&!b.breaking&&(b.k==='store'||b.k==='hall')).sort((a,b)=>wildDist(a,w)-wildDist(b,w))[0]||keep;
 let best=null,score=Infinity;
 for(let i=0;i<12;i++){
  const ang=i*Math.PI/6,p={x:base.x+Math.cos(ang)*104,y:base.y+Math.sin(ang)*75};
  if(wildWorkerCollision(g,p.x,p.y)>0)continue;
  let d=wildDist(w,p);if(d<score){best=p;score=d}
 }
 return best||{x:base.x,y:base.y+58}
}
function wildNewWorker(g,id,role){
 const o=(typeof walkers!=='undefined'&&typeof s!=='undefined'&&g===s)?walkers.find(k=>k.i===id):null;
 const p=o||{x:keep.x+(id%5-2)*21,y:keep.y+115+Math.floor(id%12/5)*18};
 return {id,role,wildWorker:true,x:p.x,y:p.y,heading:Math.PI*.5,clip:'idle',phase:0,where:'Preparing equipment',state:'seek',cargo:0,energy:100,z:0,vz:0,vx:0,vy:0,wait:0,wildCool:0,wildAction:null}
}
function wildSyncWorkers(g,w){
 const orders=wildCleanOrders(g);
 if(g.npcWildOrders)g.npcWildOrders=orders;
 const existing=new Map(w.workers.map(a=>[a.id,a]));
 w.workers=Object.entries(orders).map(([id,role])=>{
  const old=existing.get(Number(id));
  if(old&&old.role===role)return old;
  if(old){const a=wildNewWorker(g,Number(id),role);a.x=old.x;a.y=old.y;a.cargo=old.cargo||0;return a}
  return wildNewWorker(g,Number(id),role)
 })
}
function assignNPCWildOrder(g,id,role){
 if(!Number.isInteger(id)||id<0||id>=Math.min(g.pop,480)||!['hunt','fish'].includes(role))return 'Choose a living resident and a hunting or fishing task.';
 if(g.over||g.realm?.finished||g.realm?.ready||g.battle&&g.victory)return 'The reign has ended.';
 const orders=wildCleanOrders(g);
 if(orders[id]===role)return 'Already assigned to that task.';
 orders[id]=role;
 if(Object.keys(orders).length>Math.min(workers(g),WILD_MAX_WORKERS))return 'No free specialist labour. Release another hunting or fishing order.';
 const workplace={...(g.npcOrders||{})};delete workplace[id];
 let needed=0;for(const target of new Set(Object.values(workplace))){
  const b=g.sites.find(p=>p.id===target);if(b)needed+=typeof npcNeed==='function'?npcNeed(b):b.staff
 }
 if(needed+Object.keys(orders).length>workers(g))return 'Not enough workers alongside the reserved building crews.';
 g.npcWildOrders=orders;g.npcOrders=workplace;assign(g);
 const w=wildlife12(g);wildSyncWorkers(g,w);
 log(g,(typeof npcName==='function'?npcName(id):'Resident '+id)+' assigned as '+(role==='hunt'?'hunter':'fisher')+'.');
 return ''
}
function wildWorkerCollision(g,x,y){
 if(!wildBound(x,y))return 1e6;
 let score=0,riverDistance=Math.abs(x-river(y));
 const crossing=ford.some(by=>Math.abs(y-by)<13&&Math.abs(x-river(by))<118);
 if(riverDistance<67&&!crossing)score+=67-riverDistance;
 for(const b of g.sites){
  const width=({hall:78,tower:30,shrine:61,mill:34}[b.k]||39)*(b.lv>1?1.14:1);
  const dx=Math.abs(x-b.x),dy=Math.abs(y-b.y);
  if(dx<width+6&&dy<width*.41+7)score+=Math.min(width+6-dx,width*.41+7-dy)
 }
 for(const b of g.forts||[]){
  if(b.open||Math.abs(x-b.x)>70||Math.abs(y-b.y)>70)continue;
  const [bw,bh]=wallSize(b);
  const dx=Math.abs(x-b.x),dy=Math.abs(y-b.y);
  if(dx<bw+5&&dy<bh+5)score+=Math.min(bw+5-dx,bh+5-dy)
 }
 return score
}
function wildTargetReach(g,w,goal,dt,run=false){
 // Take a bridge when the goal crosses the river; otherwise try both flanks
 // of a blocked step. This limits route work independently of the map size.
 let dest=goal;
 const side=Math.sign(w.x-river(w.y))||-1,other=Math.sign(goal.x-river(goal.y))||side;
 const bridgeLane=ford.find(y=>Math.abs(w.y-y)<17&&Math.abs(w.x-river(w.y))<115);
 if(side!==other||bridgeLane!==undefined&&Math.abs(w.x-river(w.y))<69){
  const by=ford.reduce((a,b)=>Math.abs(b-w.y)+Math.abs(b-goal.y)<Math.abs(a-w.y)+Math.abs(a-goal.y)?b:a,ford[0]),rx=river(by);
  if(Math.abs(w.y-by)>12&&Math.abs(w.x-river(w.y))>=68)dest={x:rx+side*105,y:by};
  else dest={x:rx+other*110,y:by}
 }
 const d=wildDist(w,dest);
 if(d<2){w.clip='idle';return true}
 const base=Math.atan2(dest.y-w.y,dest.x-w.x),step=Math.min(d,(run?36:w.cargo>0?29:34)*dt);
 let moved=0,turn=base;
 const current=wildWorkerCollision(g,w.x,w.y);
 for(let i=0;i<17;i++){
  const ang=base+(i===0?0:(i%2?1:-1)*Math.ceil(i/2)*.37),x=w.x+Math.cos(ang)*step,y=w.y+Math.sin(ang)*step;
  const score=wildWorkerCollision(g,x,y);
  if(score>1e-6&&score>=current-.05)continue;
  w.x=x;w.y=y;moved=step;turn=ang;break
 }
 if(moved){
  w.heading=turn;w.clip=w.cargo>0?'carry':run?'run':'walk';w.phase=(w.phase+moved/(run?26:22))%1;
  return wildDist(w,goal)<4
 }
 w.clip='idle';return false
}
function wildWorkerStep(g,w,world,dt){
 w.wait=Math.max(0,(w.wait||0)-dt);
 w.energy=Math.min(100,w.energy+dt*4);
 const enemy=(g.foes||[]).find(a=>a.n>0&&wildDist(w,a)<105);
 if(enemy){
  w.wildAction=null;w.wildCool=.45;w.wait=1.1;
  const angle=Math.atan2(w.y-enemy.y,w.x-enemy.x),away={x:clamp(w.x+Math.cos(angle)*110,borderland.left+40,borderland.right-40),y:clamp(w.y+Math.sin(angle)*110,borderland.top+40,borderland.bottom-40)};
  w.where='Fleeing a raider patrol';wildTargetReach(g,w,away,dt,true);return
 }
 if(w.wildAction){
  const a=w.wildAction;wildHeroStep(g,w,dt);
  if(!w.wildAction&&a.kind==='harvest'&&a.success)w.state='return';
  if(!w.wildAction&&a.kind==='fish'&&a.success)w.state='return';
  w.where=a.kind==='hunt'?'Drawing the hunting bow':a.kind==='fish'?'Casting a line':'Collecting game';return
 }
 wildHeroStep(g,w,dt);
 if(w.cargo>0||w.state==='return'){
  w.state='return';const goal=wildDropPoint(g,w);w.where='Carrying food to the stores';
  if(wildDist(w,goal)<28||wildTargetReach(g,w,goal,dt)){
   const food=w.cargo||0;if(food){change(g,{food});if(w.role==='fish')world.totals.fish+=food;else world.totals.meat+=food;w.cargo=0}
   w.state='seek';w.wait=1.1;w.clip='idle'
  }
  return
 }
 if(w.wait>0){w.clip='idle';return}
 if(w.role==='fish'){
  const pool=world.fish.filter(p=>p.stock>0).sort((a,b)=>wildDist(w,wildBank(a,w))-wildDist(w,wildBank(b,w)))[0];
  if(!pool){w.where='Waiting for the fish stocks to recover';w.wait=4;w.clip='idle';return}
  const dest=wildBank(pool,w);w.where='Walking to the river bank';
  if(wildDist(w,dest)<47){
   if(!w.wildCool){const fail=wildHeroAction(g,w,'fish');if(fail)w.wait=.7}
  }else wildTargetReach(g,w,dest,dt);
  return
 }
 const dead=world.animals.filter(a=>a.hp<=0&&!a.spent&&a.age<150&&wildDist(w,a)<450).sort((a,b)=>wildDist(w,a)-wildDist(w,b))[0];
 if(dead){
  w.where='Tracking fallen game';
  if(wildDist(w,dead)<32){if(!w.wildCool&&wildHeroAction(g,w,'harvest'))w.wait=.5}
  else wildTargetReach(g,w,dead,dt);
  return
 }
 const prey=world.animals.filter(a=>a.hp>0&&Math.sign(a.x-river(a.y))===Math.sign(w.x-river(w.y))).sort((a,b)=>wildDist(w,a)-wildDist(w,b))[0]||world.animals.find(a=>a.hp>0);
 if(!prey){w.where='Waiting for game to return';w.wait=4;w.clip='idle';return}
 w.where='Tracking '+wildSpecies[prey.kind].name.toLowerCase();
 if(wildDist(w,prey)<178&&Math.sign(prey.x-river(prey.y))===Math.sign(w.x-river(w.y))){
  if(!w.wildCool&&wildHeroAction(g,w,'hunt'))w.wait=.65
 }else wildTargetReach(g,w,prey,dt,true)
}
function wildlifeStep(g,dt,companions=[]){
 if(!Number.isFinite(dt)||dt<=0||g.over||g.realm?.finished||g.realm?.ready||g.battle&&g.victory)return;
 const w=wildlife12(g);
 // One small fixed-step system; the host passes its authoritative simulation
 // dt. Run slower updates in quantized slices for distant wildlife.
 w.clock+=dt;wildSyncWorkers(g,w);
 const threats=[g.hero,...companions,...w.workers.filter(a=>a.role==='hunt')].filter(Boolean);
 w.quarter+=dt;
 while(w.quarter+1e-9>=.15){
  w.quarter=Math.max(0,w.quarter-.15);
  for(const a of w.animals)wildMoveAnimal(g,w,a,.15,threats)
 }
 for(const p of w.fish){
  p.phase=(p.phase+dt*.43)%1;
  if(p.stock<p.max){p.regen+=dt;if(p.regen>=43){p.regen-=43;p.stock++}}else p.regen=0
 }
 for(const worker of w.workers)wildWorkerStep(g,worker,w,dt)
}
function wildlifeIssue(key){
 const [cmd,arg,arg2]=key.split(':');
 if(cmd==='npcWildOrder'){
  const fail=assignNPCWildOrder(s,Number(arg),arg2);
  note(fail||'New wildlife work order');if(!fail){liveVillage(0);refresh(true);updateInspector();if(typeof save==='function')save('auto')}return true
 }
 if(!['wildlife','wildlifeHunt','wildlifeFish','wildlifeHarvest'].includes(cmd))return false;
 if(!exploring){note('Press F to explore on foot first.');return true}
 if(s.hero.room21){note('Leave the building to hunt or fish.');return true}
 if(paused||modal){note('Resume the world to hunt or fish.');return true}
 if(heroAct){note('Finish your current action.');return true}
 const kind=cmd==='wildlifeHunt'?'hunt':cmd==='wildlifeFish'?'fish':cmd==='wildlifeHarvest'?'harvest':'auto';
 const fail=wildHeroAction(s,s.hero,kind,kind==='hunt'&&arg!==undefined?Number(arg):undefined);
 if(fail)note(fail);else note(kind==='fish'?'Casting a line':kind==='hunt'?'Drawing hunting bow':s.hero.wildAction.kind==='harvest'?'Collecting game':'Gathering food');
 if(typeof walkHint==='function')walkHint();return true
}
function wildlifeMap12(c,w,h,g=typeof s!=='undefined'?s:null){
 if(!g)return;const data=wildlife12(g),mx=x=>w*(x-borderland.left)/borderland.width,my=y=>h*(y-borderland.top)/borderland.height,large=w>420;
 c.save();c.fillStyle='#8eddda';c.strokeStyle='#163f48';c.lineWidth=1;
 for(const p of data.fish){
  if(!p.stock)continue;const x=mx(p.bankX),y=my(p.y);
  c.beginPath();c.moveTo(x-4,y);c.lineTo(x+4,y-3);c.lineTo(x+4,y+3);c.closePath();c.fill();if(large)c.stroke()
 }
 c.fillStyle='#a6d88d';
 const herds=new Set();
 for(const a of data.animals){
  if(a.hp<=0)continue;const key=Math.floor(a.x/300)+':'+Math.floor(a.y/300);if(herds.has(key))continue;herds.add(key);
  const x=mx(a.x),y=my(a.y);c.beginPath();c.arc(x,y,large?2.4:1.25,0,Math.PI*2);c.fill()
 }
 c.restore()
}
function validateWildlife12(g){
 const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 const bounded=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
 const pos=p=>p&&bounded(p.x,borderland.left,borderland.right)&&bounded(p.y,borderland.top,borderland.bottom);
 const action=a=>!a||['hunt','fish','harvest'].includes(a.kind)&&bounded(a.time,0,4)&&bounded(a.duration,.5,4)&&a.target&&pos(a.target)&&integer(a.target.id,1,140)&&typeof a.resolved==='boolean';
 if(g.npcWildOrders!==undefined&&(!g.npcWildOrders||typeof g.npcWildOrders!=='object'||Array.isArray(g.npcWildOrders)||Object.keys(g.npcWildOrders).length>WILD_MAX_WORKERS||Object.entries(g.npcWildOrders).some(([id,v])=>!/^(0|[1-9]\d*)$/.test(id)||!integer(+id,0,479)||!['hunt','fish'].includes(v))))return false;
 if(g.hero&&(!action(g.hero.wildAction)||g.hero.wildCool!==undefined&&!bounded(g.hero.wildCool,0,3)))return false;
 const w=g.wildlife;if(w===undefined)return true;
 if(!w||w.v!==1||!integer(w.seed,0,4294967295)||!bounded(w.clock,0,1e9)||!bounded(w.quarter,0,.151)||!w.totals||!['meat','fish','hunts','catches'].every(k=>integer(w.totals[k],0,1e8)))return false;
 if(!Array.isArray(w.animals)||w.animals.length>140||!w.animals.every((a,i)=>a&&a.id===i+1&&wildOwn(wildSpecies,a.kind)&&pos(a)&&pos(a.home)&&pos(a.goal)&&bounded(a.heading,-20,20)&&bounded(a.phase,0,1)&&integer(a.hp,0,wildSpecies[a.kind].health)&&['idle','walk','run','feed','fall'].includes(a.clip)&&bounded(a.age,0,300)&&bounded(a.wait,0,10)&&bounded(a.spooked,0,8)&&typeof a.spent==='boolean'))return false;
 if(!Array.isArray(w.fish)||w.fish.length>32||!w.fish.every((p,i)=>pos(p)&&p.id===i+1&&bounded(p.bankX,borderland.left,borderland.right)&&integer(p.max,1,10)&&integer(p.stock,0,p.max)&&bounded(p.regen,0,44)&&bounded(p.phase,0,1)))return false;
 if(!Array.isArray(w.workers)||w.workers.length>WILD_MAX_WORKERS||new Set(w.workers.map(o=>o.id)).size!==w.workers.length||!w.workers.every(o=>pos(o)&&integer(o.id,0,479)&&['hunt','fish'].includes(o.role)&&o.wildWorker===true&&bounded(o.energy,0,100)&&bounded(o.cargo,0,18)&&bounded(o.phase,0,1)&&bounded(o.heading,-20,20)&&['seek','return'].includes(o.state)&&['idle','walk','run','carry'].includes(o.clip)&&bounded(o.wait,0,8)&&bounded(o.wildCool,0,3)&&typeof o.where==='string'&&o.where.length<100&&action(o.wildAction)))return false;
 return true
}
