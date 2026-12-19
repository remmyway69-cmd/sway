'use strict';
// Relics of the old roads. Equipment belongs to the current estate, affects
// every company in the levy and is awarded only by authoritative game actions.
// No paid rolls, wall-clock rolls or client-supplied combat stats.
const RELIC_SLOTS15=['standard','ward','march'];
const RELIC_RARITIES15=['','Uncommon','Rare','Epic','Legendary'];
const RELICS15=Object.freeze([
 ['oak-pennant','Oak Pennant','standard',1,'attack',.10,'all','All company attacks'],
 ['ford-buckler','Ford Buckler','ward',1,'shield',.08,'all','All incoming company damage'],
 ['pilgrim-boots','Pilgrim Boots','march',1,'speed',.07,'all','All company movement'],
 ['iron-hart','Iron Hart Standard','standard',2,'attack',.26,'melee','Pike and axe attacks'],
 ['yew-medallion','Yew Medallion','ward',2,'shield',.24,'ranged','Incoming arrow damage'],
 ['pathfinder-spurs','Pathfinder Spurs','march',2,'speed',.23,'ranged','Bow company movement'],
 ['storm-quiver','Storm Quiver','standard',2,'attack',.33,'ranged','Bow company attacks'],
 ['watch-oath','Watch Oath','ward',2,'shield',.25,'melee','Incoming melee damage'],
 ['marcher-buckle','Marcher Buckle','march',2,'speed',.18,'melee','Pike and axe movement'],
 ['sun-lion','Sun Lion Banner','standard',3,'attack',.22,'all','All company attacks'],
 ['bastion-stone','Bastion Stone','ward',3,'shield',.19,'all','All incoming company damage'],
 ['winds-road','Windroad Seal','march',3,'speed',.15,'all','All company movement'],
 ['red-king','Red King Relic','standard',4,'attack',.35,'all','All company attacks'],
 ['dawn-shield','Shield of Dawn','ward',4,'shield',.30,'all','All incoming company damage'],
 ['silver-horse','Silver Horse Sigil','march',4,'speed',.23,'all','All company movement']
].map(([id,name,slot,rarity,effect,rate,scope,label])=>Object.freeze({id,name,slot,rarity,effect,rate,scope,label})));
const RELIC_DEFS15=new Map(RELICS15.map(a=>[a.id,a]));
const RELIC_STATS15=new WeakMap();
const RELIC_POOLS15=RELIC_RARITIES15.map((_,i)=>RELICS15.filter(a=>a.rarity===i));
const relicInteger15=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
function relicBlank15(){return {v:1,owned:{},equipped:{standard:'',ward:'',march:''},fragments:0,chests:0,claimed:{camp:[],post:[],raid:0,event:0,chest:0}}}
function relicValid15(g,r=g?.relics15){
 if(r===undefined)return true; // old campaigns
 const object=o=>o&&typeof o==='object'&&!Array.isArray(o);
 if(!object(r)||r.v!==1||!object(r.owned)||!object(r.equipped)||!object(r.claimed)||!relicInteger15(r.fragments,0,999999)||!relicInteger15(r.chests,0,1e7))return false;
 const {owned,equipped,claimed}=r;
 if(Object.keys(owned).length>RELICS15.length||!Object.entries(owned).every(([id,n])=>RELIC_DEFS15.has(id)&&relicInteger15(n,1,3)))return false;
 if(Object.keys(equipped).length!==3||!RELIC_SLOTS15.every(slot=>equipped[slot]===''||RELIC_DEFS15.get(equipped[slot])?.slot===slot&&Object.prototype.hasOwnProperty.call(owned,equipped[slot])))return false;
 const list=arr=>Array.isArray(arr)&&arr.length<=1000&&arr.every(n=>relicInteger15(n,0,999))&&new Set(arr).size===arr.length;
 return Object.keys(claimed).length===5&&list(claimed.camp)&&list(claimed.post)&&relicInteger15(claimed.raid,0,Math.max(0,g.won||0))&&relicInteger15(claimed.event,0,g.events15?.cycle??1e7)&&relicInteger15(claimed.chest,0,r.chests)&&claimed.chest%5===0;
}
function relicData15(g){return g?.relics15||relicBlank15()}
function relicHash15(str){let v=2166136261;for(let i=0;i<str.length;i++)v=Math.imul(v^str.charCodeAt(i),16777619);v^=v>>>16;v=Math.imul(v,2246822519);v^=v>>>13;v=Math.imul(v,3266489917);return (v^v>>>16)>>>0}
function relicLog15(g,t){if(!Array.isArray(g.log))return;g.log.unshift({d:g.day,t});if(g.log.length>45)g.log.length=45}
function relicActive15(g){return !!g&&!g.battle&&!g.over&&!g.realm?.ready&&!g.realm?.finished}
// Claim identity is independent of mutable combat RNG; repeat claims and
// reloading before the same reward cannot reroll the artifact.
function relicAward15(g,source,index,tier=1){
 if(!relicActive15(g)||!['camp','post','raid','event','chest'].includes(source)||!relicInteger15(tier,1,source==='camp'?4:3)||!relicInteger15(index,['raid','event','chest'].includes(source)?1:0,['raid','event','chest'].includes(source)?1e7:999)||!relicValid15(g))return null;
 if(source==='raid'&&(g.won||0)<index)return null;
 if(source==='camp'){
  const camp=g.camps?.[index];if(camp?.state!=='captured'||(Number.isInteger(camp.tier)&&tier!==camp.tier&&tier!==Math.min(3,camp.tier)))return null;
 }
 if(source==='event'){
  const p=g.events15,defs=typeof EVENTS15!=='undefined'?EVENTS15:typeof module!=='undefined'?require('./events15.js').EVENTS15:null;
  if(p?.state!=='complete'||p.cycle!==index||defs?.[p.id]?.tier!==tier)return null;
 }
 if(source==='post'&&!g.hero?.visited?.includes(index))return null;
 const r=relicData15(g);
 if(source==='chest'&&(index%5!==0||index>r.chests))return null;
 if(Array.isArray(r.claimed[source])){
  if(r.claimed[source].includes(index))return null;
  r.claimed[source].push(index);
 }else{
  if(r.claimed[source]>=index)return null;
  r.claimed[source]=index
 }
 const key=source+'|'+index+'|'+tier+'|'+(g.realm?.i||0),roll=relicHash15(key)%100;
 const rarity=tier===1?(roll<28?2:1):tier===2?(roll<27?3:2):roll<(tier===4?48:32)||index%5===0?4:3;
 const pool=RELIC_POOLS15[rarity],a=pool[relicHash15(key+'|item')%pool.length];
 const duplicate=Object.prototype.hasOwnProperty.call(r.owned,a.id),fragments=duplicate?rarity+1:1;
 r.fragments=Math.min(999999,r.fragments+fragments);
 if(!duplicate){r.owned[a.id]=1;if(!r.equipped[a.slot])r.equipped[a.slot]=a.id}
 g.relics15=r;
 const badge=RELIC_RARITIES15[a.rarity],text=duplicate?' salvaged into '+fragments+' relic fragments':' discovered · '+a.label;
 relicLog15(g,badge+' relic: '+a.name+text);
 return {id:a.id,name:a.name,rarity:badge,duplicate,fragments}
}
// World transitions reset unique sources and local claim counters but preserve
// relics and restoration investment across all 100 shires in the dynasty.
function relicCarry15(previous,next){
 if(!previous?.relics15||!relicValid15(previous))return next;
 const before=previous.relics15,r=relicBlank15();
 r.owned={...before.owned};r.equipped={...before.equipped};r.fragments=before.fragments;r.claimed.event=before.claimed.event;
 next.relics15=r;return next
}
const RELIC_LOOTED15=new WeakSet();
function relicLoot15(g,chest){
 if(!relicActive15(g)||!chest||typeof chest!=='object'||!g.caches?.includes(chest)||RELIC_LOOTED15.has(chest)||!relicValid15(g))return null;
 RELIC_LOOTED15.add(chest);
 const r=relicData15(g);r.fragments=Math.min(999999,r.fragments+1);r.chests=Math.min(1e7,r.chests+1);g.relics15=r;
 relicLog15(g,'Recovered a relic fragment from a supply chest.');
 if(r.chests%5===0)return relicAward15(g,'chest',r.chests,chest.spoils?2:1);
 return {fragments:1}
}
function relicItem15(g,slot){
 const r=g?.relics15,id=r?.equipped?.[slot],a=RELIC_DEFS15.get(id),level=r?.owned?.[id];
 if(!a||a.slot!==slot||!relicInteger15(level,1,3))return null;
 let stats=RELIC_STATS15.get(r);if(!stats){stats={};RELIC_STATS15.set(r,stats)}
 const cached=stats[slot];if(cached?.def===a&&cached.level===level)return cached;
 return stats[slot]={def:a,level,rate:a.rate+(level-1)*(slot==='march'?.02:.025)}
}
function relicScope15(scope,u){return scope==='all'||scope==='ranged'&&u?.type==='Bows'||scope==='melee'&&['Pikes','Axes'].includes(u?.type)}
function relicFriendly15(u){return !!u&&u.red===false&&['Pikes','Bows','Axes'].includes(u.type)}
function relicDamage15(g,a,b,damage,meta){
 if(g?.battle||!g?.relics15)return damage;
 // Projectile impact still uses the source (a Bows company, even if lost in
 // transit); siege pieces and the player do not receive company attack buffs.
 if(relicFriendly15(a)&&b?.red){const item=relicItem15(g,'standard');if(item&&relicScope15(item.def.scope,a))damage*=1+item.rate}
 if(relicFriendly15(b)&&a?.red){
  const item=relicItem15(g,'ward');
  if(item&&(item.def.scope==='all'||item.def.scope==='ranged'&&(a.type==='Bows'||meta?.projectile14)||item.def.scope==='melee'&&a.type!=='Bows'&&!meta?.projectile14))damage*=1-item.rate;
 }
 return damage
}
function relicPace15(g,a){
 if(g?.battle||!g?.relics15||!relicFriendly15(a))return 1;
 const item=relicItem15(g,'march');
 return item&&relicScope15(item.def.scope,a)?1+item.rate:1
}
function relicForgePrice15(a,level){
 if(!a||!relicInteger15(level,1,2))return null;
 return level===1?{gold:25+a.rarity*12,iron:2+a.rarity,fragments:1+a.rarity}:{gold:50+a.rarity*20,iron:4+a.rarity*2,fragments:2+a.rarity}
}
function relicForgeReady15(g){return Array.isArray(g.sites)&&g.sites.some(b=>b.k==='forge'&&!b.build&&!b.breaking&&b.open&&b.staff>0)}
function relicOrder15(g,arg){
 if(!relicActive15(g)||!relicValid15(g))return 'Relic equipment is available in an active estate.';
 if(typeof arg!=='string'||arg.length>60)return 'Invalid relic order.';
 const parts=arg.split('@');if(parts.length!==2)return 'Invalid relic order.';
 const [cmd,id]=parts,a=RELIC_DEFS15.get(id),r=g.relics15,level=r?.owned[id];
 if(!a||!relicInteger15(level,1,3))return 'Discover this relic first.';
 // Prevent swapping weapons or armor while arrows are still in flight.
 if(g.foes?.length)return 'Equip and forge relics between battles.';
 if(cmd==='equip'){
  if(r.equipped[a.slot]===a.id)return 'Already equipped.';
  r.equipped[a.slot]=a.id;relicLog15(g,a.name+' equipped · '+a.label);return ''
 }
 if(cmd!=='forge')return 'Invalid relic order.';
 if(level>=3)return 'This relic has been fully restored.';
 if(!relicForgeReady15(g))return 'Complete and staff a smithy to restore relics.';
 const c=relicForgePrice15(a,level);
 if(!(g.inv?.gold>=c.gold&&g.inv?.iron>=c.iron&&r.fragments>=c.fragments))return 'Need '+c.gold+' crowns, '+c.iron+' iron and '+c.fragments+' relic fragments.';
 g.inv.gold-=c.gold;g.inv.iron-=c.iron;r.fragments-=c.fragments;r.owned[id]++;
 relicLog15(g,a.name+' restored to rank '+(level+1));return ''
}
function relicPanel15(g){
 if(g.battle)return '';
 const r=relicData15(g),n=Object.keys(r.owned).length;
 let html='<small class="divider">WAR RELIQUARY</small><h3>'+n+' / '+RELICS15.length+' found · '+r.fragments+' fragments</h3><p>Earn heirlooms by winning raids, securing camps, discovering landmarks, looting chests and completing contracts. Equip one per slot to strengthen every friendly company. Restore relics at a staffed smithy; duplicates yield fragments. Your restored heirlooms travel to the next shire.</p>';
 const colors=['','#b5d0a0','#86c1ed','#cbb4ff','#f5c875'],titles={standard:'Battle standards · power',ward:'Wards · protection',march:'March seals · movement'};
 for(const slot of RELIC_SLOTS15){
  html+='<small class="divider">'+titles[slot]+'</small>';
  const items=RELICS15.filter(a=>a.slot===slot&&Object.prototype.hasOwnProperty.call(r.owned,a.id)).sort((a,b)=>b.rarity-a.rarity||b.rate-a.rate);
  if(!items.length){html+='<p>Empty · discover an heirloom to unlock this equipment slot.</p>';continue}
  for(const a of items){
   const level=r.owned[a.id],equipped=r.equipped[slot]===a.id,rate=Math.round(100*(a.rate+(level-1)*(slot==='march'?.02:.025))),sign=a.effect==='shield'?'−':'+';
   html+='<div style="border:1px solid '+colors[a.rarity]+'66;background:#172932;margin:7px 0;padding:9px"><small style="color:'+colors[a.rarity]+'">'+RELIC_RARITIES15[a.rarity]+' · '+level+' / 3'+(equipped?' · EQUIPPED':'')+'</small><h3>'+a.name+'</h3><p>'+sign+rate+'% · '+a.label+'</p>';
   html+='<button class="act '+(equipped?'active':'')+'" data-cmd="relic15:equip@'+a.id+'" '+(equipped||g.foes?.length?'disabled':'')+'>'+(equipped?'Fitted':'Equip')+'</button>';
   const c=relicForgePrice15(a,level);
   if(c){
    const ready=relicForgeReady15(g)&&!g.foes?.length&&g.inv.gold>=c.gold&&g.inv.iron>=c.iron&&r.fragments>=c.fragments;
    html+='<button class="act" data-cmd="relic15:forge@'+a.id+'" '+(ready?'':'disabled')+'>Restore · '+c.gold+' crowns · '+c.iron+' iron · '+c.fragments+' fragments</button>'
   }else html+='<span class="goal"> · Fully restored</span>';
   html+='</div>'
  }
 }
 if(g.foes?.length)html+='<p>Equipment locked during battle.</p>';
 return html
}
function relicIssue15(key){
 const [cmd,arg]=String(key).split(':');if(cmd!=='relic15')return false;
 const fail=relicOrder15(s,arg);note(fail||'War reliquary updated.');if(!fail&&typeof save==='function')save('auto');
 refresh(true);return true
}
if(typeof module!=='undefined')module.exports={RELICS15,relicBlank15,relicValid15,relicData15,relicAward15,relicCarry15,relicLoot15,relicItem15,relicDamage15,relicPace15,relicOrder15,relicPanel15,relicForgePrice15};
