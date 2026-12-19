'use strict';
// All combat state is JSON-safe and owned by the world host. A bounded
// event history records tactical causes without unbounded save growth.
const tactics17=(()=>{
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const elements={
  steel:{label:'Steel',cost:null,weak:[]},
  fire:{label:'Fire',cost:['wood',4],weak:['Pikes']},
  frost:{label:'Frost',cost:['iron',2],weak:['Axes']},
  venom:{label:'Poison',cost:['food',4],weak:['Axes']},
  storm:{label:'Shock',cost:['gear',2],weak:['Bows']}
 };
 const roles={vanguard:'Vanguard',ranger:'Ranger',scout:'Scout',medic:'Medic'};
 const baseRole=u=>u.type==='Bows'?'ranger':'vanguard';
 const role=u=>roles[u.role17]?u.role17:baseRole(u);
 const skill=u=>Math.min(10,Math.floor(Math.sqrt(Math.max(0,u.xp17||0)/12)));
 const state=g=>g.combat17||(g.combat17={events:[],waves:[],hazards:[],lastHazardDay:0,elapsed:0});
 function record(g,a,b,kind,damage=0,element='steel',note=''){
  const w=state(g);w.events.unshift({at:Math.round((g.clock||0)*10)/10,day:g.day||1,a:a?.type||a?.k||(a?.kind?'Defence':'Lord'),b:b?.type||b?.k||'Lord',
   red:!!a?.red,kind,damage:Math.round(damage),element,note});if(w.events.length>120)w.events.length=120
 }
 function setRole(g,u,key){
  if(!g.army.includes(u)||!Object.hasOwn(roles,key))return 'Select a friendly company.';
  if(u.role17===key)return '';
  if(key==='medic'&&u.type==='Bows')return 'Medics are trained from melee companies.';
  if(key==='ranger'&&u.type!=='Bows')return 'Rangers need an archer company.';
  if(key==='scout'&&u.type==='Pikes')return 'Scouts use light axes or bows.';
  if(key==='medic'&&(g.inv.food<6||g.inv.gold<8))return 'Medic training costs 6 food and 8 crowns.';
  if(key==='medic'){g.inv.food-=6;g.inv.gold-=8}
  u.role17=key;return ''
 }
 function equip(g,u,key){
  if(!g.army.includes(u)||!Object.hasOwn(elements,key))return 'Select a valid friendly company.';
  const e=elements[key];if(e.cost){const [r,n]=e.cost;if(g.inv[r]<n)return 'Insufficient supplies: '+n+' '+r;g.inv[r]-=n}
  u.element17=key;u.charges17=key==='steel'?0:10;return ''
 }
 function repair(g,u){
  if(!g.army.includes(u))return 'Select a company first.';
  if(g.inv.gear<2||g.inv.iron<1)return 'Repairs cost 2 gear and 1 iron.';
  g.inv.gear-=2;g.inv.iron-=1;u.wear17=0;return ''
 }
 function ammo(g,u){
  if(!u.type||u.type!=='Bows'||u.red)return true;
  if(!Number.isFinite(u.ammo17))u.ammo17=8;
  if(u.ammo17<=0){
   if(g.inv.wood<2){record(g,u,null,'No ammunition',0,'steel','Produce wood or move to a store.');return false}
   // A supply convoy can refill a nearby formation; a distant expedition
   // must return to a staffed store, hall or town centre.
   if(!g.sites?.some(b=>['store','hall','towncentre'].includes(b.k)&&!b.build&&Math.hypot(b.x-u.x,b.y-u.y)<430)){
    record(g,u,null,'Out of supply',0,'steel','Return within 430 paces of a supply building.');return false
   }
   g.inv.wood-=2;u.ammo17=8
  }
  u.ammo17--;return true
 }
 function resolve(g,a,b,damage,meta={},roll=Math.random){
  if(meta.status17){record(g,a,b,'Hazard',damage,meta.element17||'fire');return damage}
  const soldier=!!a.type,hero=a===g.hero||a.netHero;
  // Projectile collision has already established physical contact.
  const level=skill(a),fatigue=clamp(a.fatigue17||0,0,100),grit=Number.isFinite(a.grit)?a.grit:100;
  const chance=clamp(.91+level*.012-fatigue*.0014-(100-grit)*.0011+(role(a)==='scout'?.045:0),.50,.985);
  if((soldier||hero)&&roll()>chance){record(g,a,b,'Miss',0,'steel','Fatigue, evasion or morale');if(soldier)a.xp17=Math.min(1200,(a.xp17||0)+.35);return 0}
  const key=Object.hasOwn(elements,a.element17)&&a.charges17>0?a.element17:'steel',e=elements[key];
  let amount=damage*(soldier?(1+level*.027)*(1-fatigue*.0022)*(1-clamp(a.wear17||0,0,100)*.0018):1);
  if(soldier&&role(a)==='medic')amount*=.74;
  if(b.type&&role(b)==='vanguard'&&!meta.projectile14)amount*=.91;
  let crit=(soldier||hero)&&roll()<.07+level*.012;
  if(hero&&a.counter17>(g.clock||0)){crit=true;a.counter17=0}
  if(crit)amount*=1.5;
  if(key!=='steel'){
   a.charges17=Math.max(0,a.charges17-1);
   const weak=e.weak.includes(b.type),wet=g.weather==='Rain'||g.weather==='Snow',
    weather=key==='fire'&&wet?.78:key==='storm'&&wet?1.23:key==='frost'&&g.weather==='Snow'?1.22:1;
   amount*=weather*(weak?1.32:1.12);
   if(key==='fire'||key==='venom'){b.status17={kind:key,left:3.0,pulse:.7,source:a.id,red:!!a.red,x:a.x,y:a.y,power:Math.min(7,Math.max(1,amount*.045))}}
   else if(key==='frost')b.slow17=3.6;
   else if(key==='storm'){b.cool=Math.max(.65,b.cool||0);b.grit=Math.max(0,(b.grit??100)-8)}
  }
  if(soldier||hero){a.xp17=Math.min(1200,(a.xp17||0)+1+Number(crit)*2);a.fatigue17=Math.min(100,fatigue+3.5);if(soldier)a.wear17=Math.min(100,(a.wear17||0)+.7)}
  amount=Math.max(1,Math.round(amount));
  record(g,a,b,crit?'Critical':'Hit',amount,key,key!=='steel'&&e.weak.includes(b.type)?'Weakness exploited':'');
  return amount
 }
 function guard(g,h){
  if(!h||h.mounted||h.z>0||h.energy<9)return 'Dismount, land and recover at least 9 stamina.';
  const now=g.clock||0;
  if((h.guardCooldown17||0)>now)return 'Recover before guarding again.';
  h.energy-=9;h.guardStart17=now;h.guardUntil17=now+1.6;h.guardCooldown17=now+2.3;return ''
 }
 function defend(g,h,enemy,damage){
  const now=g.clock||0,angle=Math.atan2(enemy.y-h.y,enemy.x-h.x)-(h.heading||0);
  if(!(h.guardUntil17>now)||Math.cos(angle)<.25)return damage;
  if(enemy.type!=='Bows'&&now-h.guardStart17<.30+skill(h)*.018){
   h.guardUntil17=0;h.counter17=now+3;h.xp17=Math.min(1200,(h.xp17||0)+3);enemy.cool=Math.max(enemy.cool||0,1.25);
   record(g,h,enemy,'Parry',0,'steel','Counterattack ready');return 0
  }
  const n=Math.max(1,Math.round(damage*.34));record(g,enemy,h,'Block',n,'steel','Guard absorbed '+(damage-n));return n
 }
 function line(g,a,b,query,phys){
  if(!query||!phys)return true;
  const z=phys.floor,delta=Math.hypot(a.x-b.x,a.y-b.y);
  if(delta<20)return true;
  return !phys.trace(query,[a.x,a.y,z(a.x,a.y)+18],[b.x,b.y,z(b.x,b.y)+16],.6,o=>(o.id===undefined||o.id!==a.id)&&!o.low,z)
 }
 function stage(g,fresh){
  if(fresh.length<3||g.battle)return;
  const tail=fresh.slice(Math.ceil(fresh.length*.6));if(!tail.length)return;
  const w=state(g);
  if(w.waves.length>=3)return;
  const ids=new Set(tail.map(u=>u.id));g.foes=g.foes.filter(u=>!ids.has(u.id));
  w.waves.push({at:g.clock+12,units:tail});
  record(g,null,null,'Raid reinforcement',0,'steel',tail.length+' enemy banners will arrive in 12 seconds.')
 }
 function tickWaves(g,place,announce){
  const w=g.combat17;if(!w?.waves?.length)return;
  while(w.waves.length&&w.waves[0].at<=g.clock){
   const q=w.waves.shift();g.foes.push(...q.units);const route=place(g,q.units);announce(g,'Reinforcements · '+route+' · '+q.units.length+' banners')
  }
 }
 function update(g,dt,hit,announce){
  if(!g.foes?.length&&!g.combat17)return;
  const w=state(g);w.elapsed+=dt;
  const army=[...g.army,...g.foes];
  for(const u of army){
   u.slow17=Math.max(0,(u.slow17||0)-dt);
   u.fatigue17=Math.max(0,(u.fatigue17||0)-dt*(u.to?1:4));
   if(u.status17&&u.n){
    const p=u.status17;p.left-=dt;p.pulse-=dt;
    if(p.pulse<=0){p.pulse+=.8;const a=army.find(v=>v.id===p.source)||{type:p.kind,red:p.red,x:p.x,y:p.y};hit(a,u,p.power,{status17:true,element17:p.kind})}
    if(p.left<=0)delete u.status17
   }
  }
  // Periodic hazards/medic support, not per-frame full-colony scans.
  if(w.elapsed<1)return;w.elapsed-=1;
  for(const u of g.army){
   if(role(u)==='medic'&&u.n&&g.inv.food>=1&&g.clock>(u.medicAt17||0)){
    const target=g.army.find(b=>b!==u&&b.n&&Math.hypot(b.x-u.x,b.y-u.y)<145&&(b.grit<82||b.hp>5));
    if(target){g.inv.food--;target.grit=Math.min(100,target.grit+12);target.hp=Math.max(0,target.hp-4);u.medicAt17=g.clock+5;record(g,u,target,'Treatment',0,'steel','Morale and wounded soldiers supported')}
   }
   if(!g.foes.length)u.grit=Math.min(100,u.grit+1.5)
  }
  if(w.lastHazardDay!==g.day&&g.day>=5){
   w.lastHazardDay=g.day;
   if(g.weather==='Rain'&&g.day%3===0){const y=940+(g.day%5-2)*85;w.hazards.push({kind:'storm',x:1980,y,r:145,until:g.clock+14});announce(g,'Flooded ford: wet ground amplifies shock and injures exposed companies.')}
   else if(g.weather==='Clear'&&g.day%9===0){w.hazards.push({kind:'fire',x:1450+((g.day%2)?-240:240),y:1110,r:110,until:g.clock+13});announce(g,'Dry woodland fire: move companies away. Nearby wells mitigate the danger.')}
   w.hazards=w.hazards.slice(-3)
  }
  w.hazards=w.hazards.filter(h=>h.until>g.clock);
  for(const h of w.hazards){
   if(g.clock>=(h.supplyAt||0)){
    h.supplyAt=g.clock+3;
    const affected=g.sites.some(b=>!b.build&&['home','store','farm','wood','mill'].includes(b.k)&&Math.hypot(b.x-h.x,b.y-h.y)<h.r+40);
    const well=g.sites.some(b=>b.k==='well'&&!b.build&&Math.hypot(b.x-h.x,b.y-h.y)<h.r+100);
    const resource=h.kind==='fire'?'wood':'food';
    if(affected&&!well&&g.inv[resource]>=1){g.inv[resource]--;record(g,{type:'Environment'},null,'Supplies lost',0,h.kind,resource+' spoiled')}
   }
   for(const u of army){
   if(!u.n||Math.hypot(u.x-h.x,u.y-h.y)>h.r)continue;
   const covered=g.sites.some(b=>b.k==='well'&&!b.build&&Math.hypot(b.x-u.x,b.y-u.y)<165);
   hit({type:'Environment',x:h.x,y:h.y,red:!u.red},u,covered?1:3,{status17:true,element17:h.kind})
   }
  }
 }
 function valid(g){
  const w=g.combat17;if(w===undefined)return true;
  const number=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
  const unit=u=>u&&['Pikes','Bows','Axes'].includes(u.type)&&number(u.x,-100000,100000)&&number(u.y,-100000,100000)&&Number.isInteger(u.id)&&number(u.id,1,g.serial||1e8)&&Number.isInteger(u.n)&&number(u.n,0,100);
  if(!w||!number(w.elapsed,0,60)||!number(w.lastHazardDay,0,1e8)||!Array.isArray(w.events)||w.events.length>120||!Array.isArray(w.waves)||w.waves.length>3||!Array.isArray(w.hazards)||w.hazards.length>3)return false;
  if(!w.events.every(e=>e&&['kind','element','a','b','note'].every(k=>typeof e[k]==='string'&&e[k].length<=240)&&number(e.damage,0,1e8)))return false;
  if(!w.hazards.every(h=>h&&['fire','storm'].includes(h.kind)&&number(h.x,-100000,100000)&&number(h.y,-100000,100000)&&number(h.r,0,300)&&number(h.until,0,1e12)))return false;
  const ids=new Set([...(g.army||[]),...(g.foes||[]),...(g.sites||[]),...(g.forts||[])].map(u=>u.id));
  for(const wave of w.waves){if(!wave||!number(wave.at,0,1e12)||!Array.isArray(wave.units)||wave.units.length>120)return false;
   for(const u of wave.units){if(!unit(u)||!u.red||ids.has(u.id))return false;ids.add(u.id)}
  }
  return [...(g.army||[]),...(g.foes||[])].every(u=>(u.role17===undefined||Object.hasOwn(roles,u.role17))&&(u.element17===undefined||Object.hasOwn(elements,u.element17))&&[['xp17',1200],['fatigue17',100],['wear17',100],['ammo17',8],['charges17',10],['slow17',10]].every(([k,max])=>u[k]===undefined||number(u[k],0,max)));
 }
 function pace(u){return (role(u)==='scout'?1.15:role(u)==='medic'?.93:1)*(u.slow17>0?.69:1)*(1-clamp(u.fatigue17||0,0,100)*.0016)}
 return {elements,roles,role,skill,state,record,setRole,equip,repair,ammo,resolve,guard,defend,line,stage,tickWaves,update,pace,valid}
})();
function combatPanel17(g,u){
 const w=g.combat17||{events:[],waves:[],hazards:[]};
 let html='<h3>Combat doctrine</h3>';
 if(u){
  html+='<p>'+tactics17.roles[tactics17.role(u)]+' · proficiency '+tactics17.skill(u)+'/10 · fatigue '+Math.round(u.fatigue17||0)+'% · equipment wear '+Math.round(u.wear17||0)+'%'+(u.type==='Bows'?' · arrows '+(u.ammo17??8)+'/8':'')+'</p>';
  html+='<div class="actions">'+Object.entries(tactics17.roles).map(([k,v])=>btn(v,'role17:'+k,tactics17.role(u)===k)).join('')+'</div><p>Coat weapons (10 strikes); elemental weaknesses vary by company and weather.</p><div class="actions">'+Object.entries(tactics17.elements).map(([k,v])=>btn(v.label+(v.cost?' · '+v.cost[1]+' '+v.cost[0]:''),'element17:'+k,(u.element17||'steel')===k)).join('')+'</div>';
  html+='<p>Remaining charges '+(u.charges17||0)+'</p>'+btn('Repair weapons · 2 gear + 1 iron','repair17')
 }else html+='<p>Select a company for specialist roles, elemental weapons, training and repairs.</p>';
 if(w.waves.length)html+='<p class="bad">Reinforcements in '+Math.max(0,Math.ceil(w.waves[0].at-g.clock))+' seconds.</p>';
 for(const h of w.hazards)html+='<p class="bad">'+(h.kind==='storm'?'Flooded ford':'Woodland fire')+' · '+Math.round(h.x)+', '+Math.round(h.y)+'</p>';
 html+='<h3>Battle report</h3><p>Latest hits, misses, critical strikes, blocks and environmental effects.</p>';
 for(const e of w.events.slice(0,14))html+='<div class="row"><span>'+String(e.kind).replace(/[<>]/g,'')+' · '+String(e.element).replace(/[<>]/g,'')+'</span><small>'+Math.round(e.damage||0)+' damage · '+String(e.a).replace(/[<>]/g,'')+' → '+String(e.b).replace(/[<>]/g,'')+'</small></div>';
 return html
}
function combatIssue17(key){
 const [cmd,arg]=key.split(':');
 if(!['role17','element17','repair17','guard17'].includes(cmd))return false;
 if(cmd==='guard17'){
  if(!exploring||paused||modal||heroAct){note('Explore on foot to guard or parry.');return true}
  const err=tactics17.guard(s,s.hero);note(err||'Guard raised · time the next strike for a parry.');return true
 }
 const u=s.army.find(a=>a.id===unitID);if(!u){note('Select a company in Muster first.');return true}
 const err=cmd==='role17'?tactics17.setRole(s,u,arg):cmd==='element17'?tactics17.equip(s,u,arg):tactics17.repair(s,u);
 note(err||'Company doctrine updated.');refresh(true);return true
}
if(typeof module!=='undefined')module.exports=tactics17;
