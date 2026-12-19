'use strict';
// The Crown Exchange. All orders are paid out of the existing estate treasury.
// Contracts deliver at a dawn, not from wall-clock timers: no purchase can be
// repeated by reloading a save and a full granary cannot destroy paid cargo.
const treasuryGoods15=Object.freeze({
 timber:{name:'Timber wagon',gold:50,cargo:{wood:30}},
 mason:{name:'Masons’ freight',gold:85,cargo:{stone:30,iron:12}},
 winter:{name:'Winter provisions',gold:125,cargo:{food:30,grain:35}},
 arms:{name:'Armourers’ caravan',gold:145,cargo:{gear:30,wood:15}}
});
const treasuryWorks15=Object.freeze({
 caravan:{name:'Caravan guild',cost:[{gold:100,wood:20},{gold:260,stone:30}],needs:['market','store'],benefits:['Two simultaneous wagons · 2 dawns travel','Three simultaneous wagons · 1 dawn travel']},
 settlers:{name:'Settlement office',cost:[{gold:90,wood:24},{gold:220,stone:40}],needs:['market','well'],benefits:['Sponsor a household of 6 new villagers','Sponsor a household of 8 new villagers']},
 drill:{name:'Regimental drill yard',cost:[{gold:115,gear:12},{gold:280,gear:30}],needs:['barracks','shrine'],benefits:['All companies recover 4 courage each peaceful dawn','All companies recover 8 courage each peaceful dawn']}
});
const treasuryLabels15={gold:'crowns',wood:'timber',stone:'stone',grain:'grain',food:'food',iron:'iron',gear:'arms'};
const treasuryNames15={market:'market',store:'granary',well:'well',barracks:'garrison',shrine:'abbey'};
const treasuryRelief15={
 relief:{name:'Emergency basket',cost:{gold:20},benefit:'Import 5 food and 3 timber immediately without a market.'},
 repair:{name:'Hire stonemasons',cost:{gold:35,stone:2},benefit:'Restore up to 25 hall integrity between battles.'},
 feast:{name:'Fund public alms',cost:{gold:30,food:8},benefit:'Raise loyalty by 8 and tenants’ standing by 10.'},
 pay:{name:'Grant soldiers’ pay',cost:{},benefit:'Restore up to 20 courage to all companies and 5 retainers’ standing.'}
};
function treasuryAPI15(name){if(typeof module!=='undefined')return require('./sim.js')[name];return name==='cap'?cap:name==='beds'?beds:name==='active'?active:name==='assign'?assign:null}
function treasuryCap15(g){return treasuryAPI15('cap')(g)}
function treasuryBeds15(g){return treasuryAPI15('beds')(g)}
function treasuryActive15(g,k){return treasuryAPI15('active')(g,k)>0}
function treasuryAssign15(g){treasuryAPI15('assign')(g)}
function treasuryBlank15(){return {v:1,rank:[0,0,0],lastDay:0,orders:[],sponsor:null,last:[0,0,0,0],spent:0,deliveries:0,arrivals:0}}
function economyValid15(g,e=g.economy15){
 if(e===undefined)return true;
 const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b,keys=(o,n)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===n;
 const day=Math.max(1,g.day||1);
 if(!keys(e,9)||e.v!==1||!Array.isArray(e.rank)||e.rank.length!==3||e.rank.some(n=>!int(n,0,2))||!Array.isArray(e.last)||e.last.length!==4||e.last.some(n=>!int(n,0,day))||!int(e.lastDay,0,day)||!int(e.spent,0,1e12)||!int(e.deliveries,0,1e9)||!int(e.arrivals,0,1e9))return false;
 if(!Array.isArray(e.orders)||e.orders.length>e.rank[0]+1)return false;
 if(!e.orders.every(o=>{
  if(!keys(o,3)||!Object.prototype.hasOwnProperty.call(treasuryGoods15,o.id)||!int(o.due,1,day+3))return false;
  const cargo=treasuryGoods15[o.id].cargo;
  return keys(o.left,Object.keys(cargo).length)&&Object.keys(cargo).every(k=>int(o.left[k],0,cargo[k]))&&Object.values(o.left).some(Boolean)
 }))return false;
 return e.sponsor===null||keys(e.sponsor,2)&&int(e.sponsor.due,1,day+2)&&[4,6,8].includes(e.sponsor.count)&&e.sponsor.count<=4+2*e.rank[1]
}
function treasuryData15(g){return economyValid15(g)&&g.economy15?g.economy15:treasuryBlank15()}
function treasuryCampaign15(g){return g&&!g.battle&&!g.over&&!g.realm?.ready&&!g.realm?.finished}
function treasuryMoney15(g,c){return Object.entries(c).every(([k,n])=>Number.isFinite(g.inv[k])&&g.inv[k]>=n)}
function treasuryBill15(c){return Object.entries(c).filter(([,n])=>n).map(([k,n])=>n+' '+treasuryLabels15[k]).join(' · ')}
function treasuryPay15(g,e,c){for(const [k,n] of Object.entries(c))g.inv[k]-=n;e.spent+=c.gold||0}
function treasuryLog15(g,t){g.log.unshift({d:g.day,t});if(g.log.length>45)g.log.length=45}
function treasuryPeace15(g){return !g.foes.length}
function treasurySponsorReason15(g,count){
 if(!treasuryPeace15(g))return 'Wait until the raiders are driven off.';
 if(g.mood<65)return 'Raise loyalty to 65%.';
 if(treasuryBeds15(g)-g.pop<count)return 'Prepare '+count+' vacant beds.';
 if(g.inv.food<Math.max(10,Math.ceil((g.pop+count)*.24)*3))return 'Keep three days of food for all households.';
 if(g.inv.wood<Math.max(4,Math.ceil((g.pop+count)/7)))return 'Keep enough firewood for the growing settlement.';
 return ''
}
function economyQuote15(g,id){
 const e=treasuryData15(g),gated=!economyValid15(g)?'Invalid treasury records.':!treasuryCampaign15(g)?'Treasury services require an active campaign.':'';
 let q={id,name:'Unknown treasury order',description:'',cost:{},reason:gated};
 const block=why=>{if(!q.reason&&why)q.reason=why};
 if(Object.prototype.hasOwnProperty.call(treasuryGoods15,id)){
  const c=treasuryGoods15[id],eta=3-e.rank[0];q.name=c.name;q.cost={gold:c.gold};q.description=treasuryBill15(c.cargo)+' delivered in '+eta+' dawn'+(eta===1?'':'s')+'.';
  block(!treasuryActive15(g,'market')?'Staff a market to commission a caravan.':'');
  block(e.orders.length>=e.rank[0]+1?'All available caravan slots are filled.':'');
 }else if(id==='sponsor'){
  const count=4+e.rank[1]*2;
  q.name='Sponsor a household';q.cost={gold:60,food:count*2};q.description=count+' villagers seek entry in two dawns. Housing and food must remain available.';
  block(e.sponsor?'A household is already travelling.':'');
  block(treasurySponsorReason15(g,count));
  if(g.inv.food-q.cost.food<Math.max(10,Math.ceil((g.pop+count)*.24)*3))block('Keep three days of food after funding the household.');
 }else if(Object.prototype.hasOwnProperty.call(treasuryRelief15,id)){
  let c=treasuryRelief15[id],i=Object.keys(treasuryRelief15).indexOf(id),cooldown=id==='feast'?3:1;
  q.name=c.name;q.cost=id==='pay'?{gold:8+4*g.army.length}:{...c.cost};q.description=c.benefit;
  if(e.last[i]&&g.day-e.last[i]<cooldown)block('Available again on day '+(e.last[i]+cooldown)+'.');
  if(id==='relief')block(g.inv.food+5>treasuryCap15(g)||g.inv.wood+3>treasuryCap15(g)?'Make room for the entire basket.':'');
  else if(id==='repair'){block(!treasuryPeace15(g)?'Masons will not work during combat.':'');block(g.hall>=100?'The hall is already sound.':'')}
  else if(id==='feast')block(g.mood>=100&&g.estates[0]>=100?'Loyalty and tenants are already at their best.':'');
  else if(id==='pay'){block(!treasuryPeace15(g)?'Pay officers when the fighting ends.':'');block(!g.army.length?'Muster a company before awarding its pay.':'');block(g.army.every(a=>a.grit>=100)&&g.estates[2]>=100?'All companies and retainers are already at full courage and loyalty.':'')}
 }else if(Object.prototype.hasOwnProperty.call(treasuryWorks15,id)){
  let i=Object.keys(treasuryWorks15).indexOf(id),r=e.rank[i],c=treasuryWorks15[id];
  q.name=c.name+' · Tier '+r+' / 2';q.cost=r<2?c.cost[r]:{};q.description=r<2?c.benefits[r]:c.benefits[r-1];q.complete=r===2;
  if(q.complete)block('Fully endowed.');
  else for(const k of c.needs)block(!treasuryActive15(g,k)?'Staff the '+treasuryNames15[k]+' first.':'');
 }else block('Unknown treasury order.');
 if(!treasuryMoney15(g,q.cost))block('Requires '+treasuryBill15(q.cost)+'.');
 q.ok=!q.reason;return q
}
function economyOrder15(g,id){
 if(typeof id!=='string')return 'Unknown treasury order.';
 const quote=economyQuote15(g,id);if(!quote.ok)return quote.reason;
 const e=g.economy15||(g.economy15=treasuryBlank15());
 treasuryPay15(g,e,quote.cost);
 if(Object.prototype.hasOwnProperty.call(treasuryGoods15,id)){
  let cfg=treasuryGoods15[id],eta=3-e.rank[0];e.orders.push({id,due:g.day+eta,left:{...cfg.cargo}});
  treasuryLog15(g,cfg.name+' commissioned · arrival on day '+(g.day+eta)+'.')
 }else if(id==='sponsor'){
  e.sponsor={count:4+e.rank[1]*2,due:g.day+2};
  treasuryLog15(g,'Travel paid for '+e.sponsor.count+' settlers · expected on day '+e.sponsor.due+'.')
 }else if(Object.prototype.hasOwnProperty.call(treasuryRelief15,id)){
  e.last[Object.keys(treasuryRelief15).indexOf(id)]=g.day;
  if(id==='relief'){g.inv.food+=5;g.inv.wood+=3}
  if(id==='repair')g.hall=Math.min(100,g.hall+25);
  if(id==='feast'){g.mood=Math.min(100,g.mood+8);g.estates[0]=Math.min(100,g.estates[0]+10)}
  if(id==='pay'){for(const a of g.army)a.grit=Math.min(100,a.grit+20);g.estates[2]=Math.min(100,g.estates[2]+5)}
  treasuryLog15(g,quote.name+' · '+treasuryBill15(quote.cost)+' spent.')
 }else{
  let i=Object.keys(treasuryWorks15).indexOf(id);e.rank[i]++;
  treasuryLog15(g,treasuryWorks15[id].name+' endowed · Tier '+e.rank[i]+'.')
 }
 return ''
}
function economyDawn15(g){
 if(!treasuryCampaign15(g)||!g.economy15||!economyValid15(g))return;
 const e=g.economy15;if(e.lastDay>=g.day)return;e.lastDay=g.day;
 // A closed market does not cancel an already paid order. Every available
 // unit arrives, while overflow waits safely in the wagon until later dawns.
 const capacity=treasuryCap15(g);
 for(const o of e.orders){
  if(o.due>g.day)continue;
  const delivered={};
  for(const [k,n] of Object.entries(o.left)){
   const amt=Math.min(n,Math.max(0,Math.floor(capacity-g.inv[k])));
   if(amt>0){g.inv[k]+=amt;o.left[k]-=amt;delivered[k]=amt}
  }
  if(Object.keys(delivered).length)treasuryLog15(g,treasuryGoods15[o.id].name+' arrived · '+treasuryBill15(delivered)+'.');
  if(!Object.values(o.left).some(Boolean))e.deliveries++;
 }
 e.orders=e.orders.filter(o=>Object.values(o.left).some(Boolean));
 if(e.sponsor&&e.sponsor.due<=g.day&&!treasurySponsorReason15(g,e.sponsor.count)){
  g.pop+=e.sponsor.count;e.arrivals+=e.sponsor.count;treasuryLog15(g,e.sponsor.count+' sponsored settlers arrived at the estate.');e.sponsor=null;treasuryAssign15(g)
 }
 if(e.rank[2]&&treasuryPeace15(g)&&treasuryActive15(g,'barracks')&&treasuryActive15(g,'shrine')){
  for(const a of g.army)a.grit=Math.min(100,a.grit+4*e.rank[2])
 }
}
function economyPanel15(g){
 if(!treasuryCampaign15(g))return '<p>Treasury operations are available in active campaigns, not the Bell Siege or a completed realm.</p>';
 const e=treasuryData15(g),r=e.rank;
 const card=id=>{
  const q=economyQuote15(g,id);
  return '<section class="accord12" style="background:#172932;border:1px solid #b79a604d;padding:10px;margin:8px 0"><h3>'+q.name+'</h3><p>'+q.description+'</p>'+
   (!q.complete?'<p class="goal">'+treasuryBill15(q.cost)+'</p>':'')+
   (q.reason?'<p class="'+(q.complete?'goal':'bad')+'">'+q.reason+'</p>':'')+
   (!q.complete?'<button class="act '+(q.ok?'active':'')+'" style="width:100%" data-cmd="economy15:'+id+'" '+(q.ok?'':'disabled')+'>'+(q.ok?'Commission':'Unavailable')+'</button>':'')+'</section>'
 };
 let html='<div class="row"><div class="txt"><strong>'+g.inv.gold.toLocaleString()+' crowns</strong><div class="desc">'+e.spent.toLocaleString()+' spent · '+e.deliveries+' cargoes completed · '+e.arrivals+' sponsored settlers</div></div></div>';
 html+='<small class="divider">Cargo ledger · '+e.orders.length+' / '+(r[0]+1)+'</small>';
 if(!e.orders.length)html+='<p>No caravans travelling. Orders use your treasury and advance during the campaign.</p>';
 for(const o of e.orders)html+='<div class="row"><div class="txt">'+treasuryGoods15[o.id].name+'<div class="desc">'+treasuryBill15(o.left)+' · '+(o.due>g.day?'Arrival day '+o.due:'Awaiting storage')+'</div></div></div>';
 if(e.sponsor)html+='<div class="row"><div class="txt">'+e.sponsor.count+' sponsored settlers<div class="desc">'+(e.sponsor.due>g.day?'Arrival day '+e.sponsor.due:treasurySponsorReason15(g,e.sponsor.count)||'Ready at next dawn')+'</div></div></div>';
 html+='<small class="divider">Supply contracts</small><p>Buy bulk cargo from merchants without repeated small trades. Undelivered goods wait for free storage.</p>'+Object.keys(treasuryGoods15).map(card).join('');
 html+='<small class="divider">Population and services</small>'+['sponsor','relief','repair','feast','pay'].map(card).join('');
 html+='<small class="divider">Permanent endowments</small>'+Object.keys(treasuryWorks15).map(card).join('');
 return html
}
function economyIssue15(key){
 const [cmd,id]=String(key).split(':');if(cmd!=='economy15')return false;
 if(typeof netGuest==='function'&&netGuest()){note('Only the host can spend shared treasury funds.');return true}
 const err=economyOrder15(s,id);note(err||'Treasury order commissioned.');
 if(!err){if(typeof check==='function')check(s);if(typeof save==='function')save('auto')}
 refresh(true);return true
}
if(typeof module!=='undefined')module.exports={treasuryGoods15,treasuryWorks15,treasuryRelief15,treasuryBlank15,treasurySponsorReason15,economyQuote15,economyOrder15,economyDawn15,economyPanel15,economyValid15};
