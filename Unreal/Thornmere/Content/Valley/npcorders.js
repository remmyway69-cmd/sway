'use strict';
// Persistent, deterministic assignments for the named resident roster. A work
// order reserves a real crew slot; funding its site takes priority over the
// automatic staffing pass. Population and levy costs still bound total labour.
const npcFamilies=['Weaver','Fletcher','Nash','Reeve','Mason','Ward','Wells','Baker','Marsh','Ford','Pike','Hill'];
const npcName=i=>jobs[i%jobs.length]+' '+npcFamilies[Math.floor(i/jobs.length)%npcFamilies.length]+(i>=jobs.length*npcFamilies.length?' the Younger':'');
const npcRoster=g=>Math.min(480,Math.max(0,g.pop|0));
function npcNeed(b){
 if(!b||b.breaking)return 0;
 if(b.build>0)return 1;
 return b.open?plans[b.k]?.[2]||0:0
}
const npcWildClean=g=>typeof wildCleanOrders==='function'?wildCleanOrders(g):{};
function npcCleanOrders(g,raw=g.npcOrders,wild=npcWildClean(g)){
 const out={},cost=new Map(),count=new Map(),sites=new Map(g.sites.map(b=>[b.id,b]));
 let labour=workers(g)-Object.keys(wild).length;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const [key,target] of Object.entries(raw)){
  const id=Number(key);
  if(!Number.isInteger(id)||id<0||id>=npcRoster(g)||String(id)!==key||wild[id]!==undefined||!Number.isInteger(target)||target<=0)continue;
  const site=sites.get(target),need=npcNeed(site),used=count.get(target)||0;
  if(!need||used>=need||(!cost.has(target)&&labour<need))continue;
  if(!cost.has(target)){cost.set(target,need);labour-=need}
  count.set(target,used+1);out[key]=target
 }
 return out
}
function npcOrderStamp(g){return Object.entries(g.npcOrders||{}).map(([i,b])=>i+':'+b).join(',')+'|'+Object.entries(g.npcWildOrders||{}).map(([i,b])=>i+':'+b).join(',')}
// Called by sim.assign when explicit orders exist. Fund selected workshops
// first, including the coworkers needed for full daily production. Remaining
// labour follows the game's original construction-first staffing schedule.
function assignNPCWorkers(g){
 if(!g.npcOrders&&!g.npcWildOrders)return false;
 const wild=npcWildClean(g);if(g.npcWildOrders)g.npcWildOrders=wild;
 const valid=npcCleanOrders(g,g.npcOrders,wild);
 g.npcOrders=valid;
 const reserved=new Set(Object.values(valid));
 const specialists=Object.keys(wild).length;
 if(!reserved.size&&!specialists)return false;
 let remaining=workers(g)-specialists;
 for(const b of g.sites)b.staff=0;
 for(const b of g.sites)if(reserved.has(b.id)){
  const need=npcNeed(b);b.staff=need;remaining-=need
 }
 for(const construction of [true,false])for(const b of g.sites){
  if(reserved.has(b.id)||!!b.build!==construction)continue;
  const need=npcNeed(b);
  if(need&&remaining>=need){b.staff=need;remaining-=need}
 }
 return true
}
// Reserve named slots first. The remaining real staffed vacancies are allocated
// in stable roster order. The list may have holes for residents on household duty.
function npcJobList(g){
 const slots=[],result=[],used=new Set(),bySite=new Map(),wild=npcWildClean(g);
 for(const b of g.sites){
  if(b.breaking)continue;
  const queue=[];
  for(let slot=0;slot<b.staff;slot++){const duty={b,slot};queue.push(duty);slots.push(duty)}
  if(queue.length)bySite.set(b.id,queue)
 }
 for(const [key,target] of Object.entries(g.npcOrders||{})){
  const id=Number(key),queue=bySite.get(target);
  if(!queue?.length||!Number.isInteger(id)||id<0||id>=npcRoster(g)||wild[id]!==undefined)continue;
  const duty=queue.shift();result[id]=duty;used.add(duty)
 }
 let id=0;
 for(const duty of slots){
  if(used.has(duty))continue;
  while(result[id]||wild[id]!==undefined)id++;
  if(id>=npcRoster(g))break;
  result[id++]=duty
 }
 return result
}
function assignNPCOrder(g,id,target){
 if(!Number.isInteger(id)||id<0||id>=npcRoster(g)||!Number.isInteger(target)||target<0)return 'Choose a living resident and a workplace.';
 if(g.over||g.victory&&g.battle)return 'The reign has ended.';
 const wild=npcWildClean(g),wasWild=wild[id]!==undefined;delete wild[id];
 const orders=npcCleanOrders(g,g.npcOrders,wild);
 if(!target){
  if(orders[id]===undefined&&!wasWild)return 'Already on the automatic schedule.';
  delete orders[id];g.npcOrders=orders;if(g.npcWildOrders)g.npcWildOrders=wild;assign(g);
  if(wasWild&&typeof wildSyncWorkers==='function')wildSyncWorkers(g,wildlife12(g));
  log(g,npcName(id)+' returned to automatic duties.');return ''
 }
 const site=g.sites.find(b=>b.id===target),need=npcNeed(site);
 if(!need)return 'Choose an unfinished site or an open staffed building.';
 if(orders[id]===target)return 'Already assigned to this workplace.';
 orders[id]=target;
 const demand=new Map();
 for(const b of Object.values(orders))demand.set(b,(demand.get(b)||0)+1);
 if(demand.get(target)>need)return 'All named slots at '+plans[site.k][0]+' #'+site.id+' are reserved.';
 let required=0;
 for(const b of g.sites){
  if(!demand.has(b.id))continue;
  required+=npcNeed(b)
 }
 if(required+Object.keys(wild).length>workers(g))return 'Not enough workers for all manually assigned crews. Release another assignment or reduce the levy.';
 g.npcOrders=orders;if(g.npcWildOrders)g.npcWildOrders=wild;assign(g);
 if(wasWild&&typeof wildSyncWorkers==='function')wildSyncWorkers(g,wildlife12(g));
 log(g,npcName(id)+' assigned to '+plans[site.k][0]+' #'+site.id+(site.build?' construction.':'.'));
 return ''
}
let npcSpeech=null;
function npcDialogue(g,o){
 const activity=(o.where||'Resting').toLowerCase(),job=o.job&&plans[o.job.k]?.[0];
 const manual=g.npcOrders?.[o.i]!==undefined;
 if(o.flee)return 'Raider banners! Please keep the roads safe until we can return to our work.';
 if(g.inv.food<22)return 'Our food bins are nearly empty. The children need bread before the next work shift.';
 if(g.weather==='Rain')return 'The rain makes the paths slow today. '+(job?'I will reach the '+job.toLowerCase()+' before the next shift.':'I will keep the fire alive at home.');
 if(g.weather==='Snow')return 'There is snow on the road. We will be grateful for dry wood and a hot meal.';
 if(g.npcWildOrders?.[o.i]==='hunt')return 'I am '+activity+'. I will collect game from the nearby woodland and carry the meat back to the stores.';
 if(g.npcWildOrders?.[o.i]==='fish')return 'I am '+activity+'. River pools take time to recover after fishing; I share the catch with the town.';
 if(o.job?.build)return 'I am helping finish the '+job.toLowerCase()+'. Keep timber and stone in the stores, and we will finish our work.';
 if(manual&&job)return 'I have your order for the '+job.toLowerCase()+'. You can send me to another workplace whenever the town needs me.';
 if(o.job)return 'My lord, I am '+activity+'. The '+job.toLowerCase()+' is my usual post; what would you have me do next?';
 if(g.mood<48)return 'The village is troubled. A fair ration and a quiet night would lift our spirits.';
 return 'I have been '+activity+'. I can do a shift at any open workplace if there is room for another worker.'
}
function npcActions(g,o){
 if(!Number.isInteger(o.i))return '';
 const wild=g.npcWildOrders?.[o.i],order=g.npcOrders?.[o.i],reserved=Object.values(g.npcOrders||{}),sites=g.sites.filter(b=>npcNeed(b)>0);
 const options=sites.map(b=>{
  const need=npcNeed(b),n=reserved.filter(id=>id===b.id).length;
  const selected=b.id===(order??o.job?.id);
  const text=(b.build?'Build ': '')+plans[b.k][0]+' #'+b.id+' · '+b.staff+'/'+need+' crew';
  return '<option value="'+b.id+'"'+(selected?' selected':'')+(n>=need&&order!==b.id?' disabled':'')+'>'+text+(n?' · '+n+' pinned':'')+'</option>'
 }).join('');
 const dialogue=npcSpeech?.game===g&&npcSpeech.id===o.i?'<p style="margin:6px 0;color:#e5d3ad;font:italic 13px Georgia;line-height:1.45">“'+npcSpeech.text+'”</p>':'';
 // A select + explicit assignment keeps a changed selection intact while the
 // worker animation updates; the inspector only replaces changed action HTML.
 return btn('Talk','npcTalk:'+o.i,true)+dialogue+
  '<div style="width:100%;margin-top:6px"><small style="margin-bottom:5px">'+(wild?'Assigned · '+(wild==='hunt'?'Hunter':'Fisher'):order===undefined?'Automatic duties':'Assigned · workplace #'+order)+'</small>'+
  (sites.length?'<label for="npcWorkTarget" style="display:block;font:12px var(--ui);color:#cfc6b5;margin:5px 0">Choose workplace</label><select id="npcWorkTarget" aria-label="Workplace for '+npcName(o.i)+'" style="width:100%;max-width:100%;padding:7px;background:#13212b;border:1px solid #baab8877;border-radius:3px;color:#f4e9d1;font:12px var(--ui);margin-bottom:4px">'+options+'</select>'+btn('Assign task','npcAssign:'+o.i):'No open worksites.')+
   (typeof wildlife12==='function'?'<div style="display:flex;gap:5px;margin-top:4px">'+btn('Hunt game','npcWildOrder:'+o.i+':hunt',wild==='hunt')+btn('Fish river','npcWildOrder:'+o.i+':fish',wild==='fish')+'</div>':'')+' '+btn('Auto schedule','npcWork:'+o.i+':0')+'</div>'
}
function npcIssue(key){
 const [cmd,a,b]=key.split(':'),id=Number(a);
 if(cmd==='npcTalk'){
  const o=walkers.find(p=>p.i===id);
  if(o){npcSpeech={game:s,id,text:npcDialogue(s,o)};note(o.name+': '+npcSpeech.text);updateInspector()}
  return true
 }
 if(cmd==='npcAssign'){
  const target=Number(document.getElementById('npcWorkTarget')?.value);
  if(Number.isInteger(target)&&target>0)issue('npcWork:'+id+':'+target);
  else note('Select a workplace first.');
  return true
 }
 if(cmd==='npcWork'){
  const fail=assignNPCOrder(s,id,Number(b));
  if(fail)note(fail);else{
   note(s.npcOrders?.[id]?npcName(id)+' has a new work order.':npcName(id)+' is back on automatic duties.');
   liveVillage(0);refresh(true);updateInspector();
   if(typeof save==='function')save('auto')
  }
  return true
 }
 return false
}
