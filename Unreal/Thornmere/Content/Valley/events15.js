'use strict';
// The herald's Five-Minute Writs. A single optional commission from each
// rotating board; paid only for work performed AFTER accepting the writ.
// Active real seconds are supplied by the game host (not simulation speed).
// All reward eligibility / timing is serialized with the campaign.
const EVENT_PERIOD15=300;
const EVENTS15=Object.freeze({
 homes:{name:'A hearth in the wild',kind:'Settlement',desc:'Finish a new cottage or complete an upgrade to a cottage.',metric:'homes',target:1,unit:'housing tier',gift:{wood:14,food:12,gold:32},tier:1},
 trail:{name:'The pilgrim’s lost road',kind:'Exploration',desc:'Explore on foot or horseback and claim an unclaimed landmark. Previously claimed landmarks do not count.',metric:'visits',target:1,unit:'landmark',gift:{gold:46,gear:8,stone:8},tier:2},
 craft:{name:'The guild’s commission',kind:'Settlement',desc:'Finish or upgrade a timber yard, wheat farm, mill, quarry, smithy, granary, market or workshop.',metric:'craft',target:1,unit:'industry tier',gift:{gold:32,iron:8,gear:5},tier:1},
 wild:{name:'A feast from the frontier',kind:'Hunting & fishing',desc:'Bring home freshly harvested meat or fish. Assign villagers to the wilds or collect food yourself; ordinary purchases do not count.',metric:'wild',target:10,unit:'wild food',gift:{gold:35,wood:12,food:16},tier:1},
 roads:{name:'Across the old causeway',kind:'Settlements & trade',desc:'Build and finish new road stretches. Curved lengths count by their actual arc length.',metric:'roads',target:120,unit:'completed road paces',gift:{gold:42,stone:14,food:12},tier:1},
 levy:{name:'The banner oath',kind:'Army',desc:'Muster and reinforce friendly soldiers. Raise the total army size by at least fifteen soldiers from your acceptance strength.',metric:'troops',target:15,unit:'additional soldiers',gift:{gold:55,gear:8,food:12},tier:2},
 bounty:{name:'Break the outlaw standard',kind:'Raider bounty',desc:'Capture a hostile raider camp. March a company to its actual outpost and defeat the defenders. Retreats and past victories do not count.',metric:'camps',target:1,unit:'camp secured',gift:{gold:85,gear:14,iron:10},tier:2,requires:12},
 guard:{name:'Keep the bells ringing',kind:'Defence',desc:'Raise and complete two new fortifications. Walls, stakes, gates and towers protect the hall.',metric:'forts',target:2,unit:'completed defences',gift:{gold:50,stone:12,wood:10},tier:1},
 veteran:{name:'The king’s black pennant',kind:'Elite campaign',desc:'Capture two separate raider camps before the bell tolls. Only new captures count. This is a demanding legendary-tier commission, not a guaranteed legendary item.',metric:'camps',target:2,unit:'camps secured',gift:{gold:140,gear:24,iron:20},tier:3,requires:48},
 watch:{name:'The realm under siege',kind:'Defence bounty',desc:'Defeat a raiding army that threatens your fief (not an outpost garrison). Prepare the levy and defend your hall.',metric:'wins',target:1,unit:'raid defeated',gift:{gold:75,gear:12,food:25},tier:2,requires:12},
 kin:{name:'The settlers’ promise',kind:'Population',desc:'Grow the population by four villagers. Make room for incoming families, maintain loyalty and keep food and firewood in reserve.',metric:'people',target:4,unit:'additional villagers',gift:{gold:44,wood:22,food:20},tier:1}
});
// Civilians always have a builder's option; stronger marches add elite options.
// No forced raids or hidden fees. The first commission is deliberately early-game friendly.
const EVENT_ROTATION15=Object.freeze([
 ['homes','trail','levy'],['craft','wild','bounty'],['roads','kin','levy'],
 ['guard','trail','watch'],['homes','wild','veteran'],['craft','roads','bounty'],
 ['kin','trail','levy'],['guard','wild','watch']
]);
const eventsCount15=v=>Math.max(0,Math.min(1e8,Math.floor(Number.isFinite(v)?v:0)));
function eventsBlank15(){return {v:1,cycle:1,seconds:0,state:'open',id:'',base:0,completed:0,missed:0,skipped:0,last:null}}
function eventsOffers15(cycle){return EVENT_ROTATION15[(cycle-1)%EVENT_ROTATION15.length]}
function eventsValid15(g,p=g.events15){
 if(p===undefined)return true; // old saves acquire a fresh board without a payout
 const int=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
 if(!p||p.v!==1||!int(p.cycle,1e7)||p.cycle<1||!Number.isFinite(p.seconds)||p.seconds<0||p.seconds>=EVENT_PERIOD15||
    !['open','active','complete','skipped','missed'].includes(p.state)||
    !['completed','missed','skipped'].every(k=>int(p[k],p.cycle))||
    !int(p.base,1e8)||typeof p.id!=='string')return false;
 const settled=['complete','skipped','missed'].includes(p.state);
 if(p.completed+p.missed+p.skipped>p.cycle-(settled?0:1)||settled&&p[p.state==='complete'?'completed':p.state]<1)return false;
 if(p.id){
  if(!Object.hasOwn(EVENTS15,p.id)||!eventsOffers15(p.cycle).includes(p.id)||['open','skipped'].includes(p.state))return false
 }else if(p.base||!['open','skipped'].includes(p.state))return false;
 if(settled&&(!p.last||p.last.cycle!==p.cycle))return false;
 if(p.last!==null){
  const l=p.last;
  if(!l||!int(l.cycle,p.cycle)||l.cycle<1||!['complete','missed','skipped'].includes(l.state)||typeof l.id!=='string')return false;
  if(l.state==='skipped'?l.id!=='' : !eventsOffers15(l.cycle).includes(l.id))return false;
  if(l.cycle===p.cycle&&(!settled||l.state!==p.state||l.id!==p.id))return false
 }
 return true
}
function eventsData15(g){return eventsValid15(g)&&g.events15?g.events15:eventsBlank15()}
function eventsWritable15(g){return g.events15&&eventsValid15(g)?g.events15:(g.events15=eventsBlank15())}
function eventsActive15(g){return !!g&&!g.battle&&!g.over&&!g.realm?.ready&&!g.realm?.finished}
function eventsMetric15(g,k){
 const built=b=>!b.build&&!b.breaking,sites=g.sites||[],w=g.wildlife?.totals||{};
 switch(k){
 case 'homes':return eventsCount15(sites.filter(b=>b.k==='home'&&built(b)).reduce((n,b)=>n+(b.lv||1),0));
 case 'craft':return eventsCount15(sites.filter(b=>['wood','farm','mill','pit','forge','store','market','workshop'].includes(b.k)&&built(b)).reduce((n,b)=>n+(b.lv||1),0));
 case 'visits':return eventsCount15(g.hero?.visited?.length||0);
 case 'troops':return eventsCount15((g.army||[]).reduce((n,a)=>n+a.n,0));
 case 'wild':return eventsCount15((w.meat||0)+(w.fish||0));
 case 'camps':return eventsCount15(g.campWins||0);
 case 'wins':return eventsCount15(g.won||0);
 case 'people':return eventsCount15(g.pop||0);
 case 'forts':return eventsCount15((g.forts||[]).filter(f=>built(f)&&f.hp>0).length+sites.filter(b=>b.k==='tower'&&built(b)).length);
 case 'roads':{
  const fn=typeof roadTotals12==='function'?roadTotals12:typeof module!=='undefined'?require('./roads12.js').roadTotals12:null;
  return eventsCount15(fn?fn(g).length:0)
 }
 default:return 0
 }
}
function eventsMissing15(g,id){
 const e=EVENTS15[id];if(!e)return 'Unknown commission.';
 if(e.requires&&eventsMetric15(g,'troops')<e.requires)return 'Assemble at least '+e.requires+' soldiers before taking this writ.';
 if(e.metric==='visits'){
  const count=typeof farPosts!=='undefined'?farPosts.length:typeof module!=='undefined'?require('./sim.js').farPosts.length:40;
  if(eventsMetric15(g,'visits')>=count)return 'Every landmark in this shire has been claimed.';
 }
 if(e.metric==='camps'){
  const camps=typeof campDefinitions==='function'?campDefinitions:typeof module!=='undefined'?require('./sim.js').campDefinitions:null;
  if(camps&&camps().length-eventsMetric15(g,'camps')<e.target)return 'Too few hostile camps remain in this shire.';
 }
 return ''
}
function eventsLog15(g,t){(g.log||(g.log=[])).unshift({d:g.day,t});if(g.log.length>45)g.log.length=45}
function eventsFinish15(g,p,state){
 p.state=state;p[state==='complete'?'completed':state]++;
 p.last={cycle:p.cycle,state,id:p.id};
}
function eventsOrder15(g,id){
 if(!eventsActive15(g))return 'Five-minute writs are for an active settlement campaign.';
 const p=eventsData15(g);
 if(id==='skip'){
  if(!['open','active'].includes(p.state))return 'Await the next herald’s bell.';
  const q=eventsWritable15(g);
  if(q.state==='active'){eventsFinish15(g,q,'missed');eventsLog15(g,EVENTS15[q.id].name+' · abandoned. No reward.')}
  else{eventsFinish15(g,q,'skipped');eventsLog15(g,'The herald’s writ was passed over.')}
  return ''
 }
 if(p.state!=='open')return 'Only one writ can be taken each five-minute cycle.';
 if(typeof id!=='string'||!eventsOffers15(p.cycle).includes(id))return 'This writ is not on the current board.';
 const missing=eventsMissing15(g,id);if(missing)return missing;
 const q=eventsWritable15(g),e=EVENTS15[id];
 q.state='active';q.id=id;q.base=eventsMetric15(g,e.metric);
 eventsLog15(g,e.name+' · writ accepted. '+Math.ceil(EVENT_PERIOD15-q.seconds)+' seconds to complete.');
 return ''
}
function eventsAward15(g,p){
 const e=EVENTS15[p.id];
 // Guard before paying. A saved completion can never be awarded again by the tick.
 if(p.state!=='active'||eventsMetric15(g,e.metric)-p.base<e.target)return false;
 eventsFinish15(g,p,'complete');
 const before={};
 for(const k of Object.keys(e.gift))before[k]=g.inv[k]||0;
 // Browser global and test harness use the normal campaign storage limits.
 if(typeof change==='function')change(g,e.gift);
 else{
  const capacity=typeof module!=='undefined'?require('./sim.js').cap(g):110;
  for(const [k,n] of Object.entries(e.gift))g.inv[k]=Math.min(k==='gold'?99999:capacity,(g.inv[k]||0)+n)
 }
 const delivered={};
 for(const k of Object.keys(e.gift)){const n=g.inv[k]-before[k];if(n>0)delivered[k]=n}
 const pay=eventsCost15(delivered);
 if(g.realm)g.realm.score=(g.realm.score||0)+[0,8,16,30][e.tier];
 eventsLog15(g,e.name+' · completed! '+(pay||'Storage full')+'.');
 let grant=typeof relicAward15==='function'?relicAward15:null;
 if(!grant&&typeof module!=='undefined')try{grant=require('./relics15.js').relicAward15}catch(_){/* module loading is optional in legacy tests */}
 if(grant)grant(g,'event',p.cycle,e.tier);
 return true
}
function eventsTick15(g,realSeconds){
 if(!eventsActive15(g)||!Number.isFinite(realSeconds)||realSeconds<=0)return false;
 const p=eventsWritable15(g),prev=p.seconds;
 // Frame stalls/background tabs cannot be converted into unattended rewards.
 const dt=Math.min(1,realSeconds);
 p.seconds+=dt;
 let changed=false;
 if(Math.floor(prev)!==Math.floor(p.seconds)||p.seconds>=EVENT_PERIOD15-1e-8){
  if(p.state==='active'&&eventsAward15(g,p))changed=true
 }
 // Floating-point tolerance keeps a 300-second board accurate with 60Hz frames.
 if(p.seconds>=EVENT_PERIOD15-1e-8){
  if(p.state==='active'){eventsFinish15(g,p,'missed');eventsLog15(g,EVENTS15[p.id].name+' · expired with its work unfinished.')}
  // Ignoring an offer is not a failed contract or a fine.
  p.seconds=Math.max(0,p.seconds-EVENT_PERIOD15);
  p.cycle=Math.min(1e7,p.cycle+1);p.state='open';p.id='';p.base=0;
  eventsLog15(g,'The herald’s bell · fresh five-minute writs are posted.');
  changed=true
 }
 return changed
}
function eventsCarry15(prev,next){
 if(!prev?.events15||!eventsValid15(prev))return next;
 // No resets that let a player buy another reward during the same bell cycle.
 const p=JSON.parse(JSON.stringify(prev.events15));
 if(p.state==='active'){eventsFinish15(next,p,'missed');eventsLog15(next,'The unfinished local writ was left behind in the old shire.')}
 next.events15=p;return next
}
function eventsClock15(seconds){
 const left=Math.max(0,Math.ceil(EVENT_PERIOD15-seconds-1e-8));return Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
}
function eventsCost15(cost){
 const names={wood:'timber',stone:'stone',gear:'arms',gold:'crowns',food:'food',iron:'iron'};
 return Object.entries(cost).map(([k,n])=>n+' '+names[k]).join(' · ')
}
function eventsRarity15(n){return ['','Uncommon / Rare relic','Rare / Epic relic','Epic / Legendary relic'][n]}
function eventsSummary15(g){
 if(!eventsActive15(g))return '';
 const p=eventsData15(g),label=p.state==='open'?'Choose a writ':p.state==='active'?'Writ in progress':p.state==='complete'?'Writ fulfilled':'Await new writs';
 return '<button class="raidShortcut" data-cmd="eventboard15"><span><strong>Herald’s writs · '+eventsClock15(p.seconds)+'</strong><small>'+label+' · '+p.completed+' fulfilled</small></span><span>↗</span></button>'
}
function eventsPanel15(g){
 if(!eventsActive15(g))return '<p>The herald’s five-minute writs are available in an active settlement campaign, not the Bell Siege or a completed shire.</p>';
 const p=eventsData15(g),secs=eventsClock15(p.seconds);
 let html='<div class="row"><span><small>HERALD’S BELL · CYCLE '+p.cycle+'</small><h3>'+secs+' remaining</h3></span><b>'+p.completed+' fulfilled</b></div>'+
  '<div class="meter"><div style="width:'+Math.max(0,100*(1-p.seconds/EVENT_PERIOD15)).toFixed(2)+'%"></div></div>'+
  '<p>Every five minutes of unpaused play, the herald posts new writs. Choose one, accomplish its objective and earn real supplies plus an army relic. No entry fee; battle losses and building costs still apply. The bell pauses with the game, and never advances offline.</p>';
 if(p.state==='active'){
  const e=EVENTS15[p.id],n=Math.min(e.target,Math.max(0,eventsMetric15(g,e.metric)-p.base));
  return html+'<small class="divider">'+e.kind+' · Active commission</small><h3>'+e.name+'</h3><p>'+e.desc+'</p><p class="goal">'+n+' / '+e.target+' '+e.unit+'</p><div class="meter"><div style="width:'+Math.min(100,100*n/e.target)+'%"></div></div>'+
   '<p>Reward · '+eventsCost15(e.gift)+'<br><strong>'+eventsRarity15(e.tier)+'</strong></p><button class="act" data-cmd="event15:skip">Abandon (no reward)</button>'
 }
 if(p.state!=='open'){
  const status=p.state==='complete'?'Writ fulfilled. Supplies and relic delivered automatically.':p.state==='missed'?'Writ abandoned; no reward.':'Writ passed over.';
  return html+'<h3>'+status+'</h3><p>Next board in '+secs+'. Continue building, exploring and campaigning while you wait.</p>'
 }
 if(p.last){let e=EVENTS15[p.last.id];html+='<p class="desc">Last board · '+(e?e.name+' · ':'')+(p.last.state==='complete'?'fulfilled':p.last.state==='missed'?'unfinished':'passed over')+'</p>'}
 for(const id of eventsOffers15(p.cycle)){
  const e=EVENTS15[id],missing=eventsMissing15(g,id);
  html+='<section class="accord12" style="border:1px solid #b79a604d;background:#172932;padding:10px;margin:9px 0"><small>'+e.kind.toUpperCase()+'</small><h3>'+e.name+'</h3><p>'+e.desc+'</p><p class="goal">Reward · '+eventsCost15(e.gift)+'<br><b>'+eventsRarity15(e.tier)+'</b></p>'+
   (missing?'<p class="bad">'+missing+'</p>':'')+'<button class="act '+(!missing?'active':'')+'" style="width:100%" data-cmd="event15:'+id+'" '+(missing?'disabled':'')+'>'+(missing?'Locked':'Accept this writ')+'</button></section>'
 }
 return html+'<p>Supplies fit within your current storage limits. Rarer relics come from more demanding objectives.</p><button class="act" data-cmd="event15:skip">Pass on this board</button>'
}
function eventsIssue15(key){
 const [cmd,id]=String(key).split(':');if(cmd!=='event15')return false;
 const fail=eventsOrder15(s,id);
 note(fail||'Herald’s writ updated.');
 if(!fail&&typeof save==='function')save('auto');refresh(true);return true
}
if(typeof module!=='undefined')module.exports={EVENT_PERIOD15,EVENTS15,eventsBlank15,eventsOffers15,eventsData15,eventsValid15,eventsActive15,eventsMetric15,eventsOrder15,eventsTick15,eventsCarry15,eventsClock15,eventsSummary15,eventsPanel15};
