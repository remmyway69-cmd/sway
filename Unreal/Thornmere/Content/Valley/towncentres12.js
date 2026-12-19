'use strict';
// Four regional seats can become true towns and citadels. Rank I remains
// byte-compatible with older campaigns; promotions retain existing companies.
const townCentrePlan12=['Town centre',22,4,{wood:90,stone:72,gold:150},'Found a regional seat: 36 beds, 216 soldiers, 60 stock capacity. Upgrade to a citadel with 108 beds and 540 soldiers.'];
const townCentreLimit12=4,townCentreCompanies12=9,townCentreCompanySize12=24,townCentreReserveBeds12=36,townCentreSupply12=60;
const townCentreRecruitPrice12={gear:24,gold:40,food:12};
const townCentreTiers15=Object.freeze([
 Object.freeze({name:'Town centre',beds:36,stock:60,companies:9,size:24,workers:5,price:Object.freeze({...townCentreRecruitPrice12})}),
 Object.freeze({name:'Fortified borough',beds:72,stock:120,companies:12,size:30,workers:6,price:Object.freeze({gear:30,gold:52,food:15})}),
 Object.freeze({name:'Regional citadel',beds:108,stock:180,companies:15,size:36,workers:8,price:Object.freeze({gear:36,gold:66,food:18})})
]);
const townArmyLimit15=8+townCentreLimit12*townCentreTiers15[2].companies;
function townCentreTier15(b){return townCentreTiers15[(b?.lv||1)-1]||townCentreTiers15[0]}
function townCentreSites12(s){return (s.sites||[]).filter(b=>b.k==='towncentre')}
function townCentreIsOpen12(b){return !!(b&&!b.build&&!b.breaking&&b.open&&b.staff===townCentrePlan12[2])}
function townCentreBeds12(s){return townCentreSites12(s).filter(b=>!b.build&&!b.breaking).reduce((n,b)=>n+townCentreTier15(b).beds,0)}
function townCentreStorage12(s){return townCentreSites12(s).filter(townCentreIsOpen12).reduce((n,b)=>n+townCentreTier15(b).stock,0)}
// Founding arrivals are still paced and must pass housing, food, fuel and
// loyalty checks. Staffed centres attract their own migrant households.
function townCentreArrivals15(s){return 2+townCentreSites12(s).filter(townCentreIsOpen12).reduce((n,b)=>n+2*(b.lv||1),0)}
function townCentreBlock12(s,x,y){
 if(townCentreSites12(s).length>=townCentreLimit12)return 'Only four additional town centres are permitted.';
 if((s.sites||[]).some(b=>['hall','towncentre'].includes(b.k)&&Math.hypot(x-b.x,y-b.y)<245))return 'Leave at least 245 paces between seats.';
 return ''
}
function townCentreMayRemove12(s,b){return b?.k!=='towncentre'||!(s.army||[]).some(a=>a.centre===b.id)}
function townCentreInfo12(s,id=0){
 const sites=townCentreSites12(s),index=sites.findIndex(b=>b.id===id),b=id?sites[index]:s.sites.find(b=>b.k==='hall');
 const companies=s.army.filter(a=>(a.centre||0)===id),soldiers=companies.reduce((n,a)=>n+a.n,0),reserve=companies.reduce((n,a)=>n+a.max,0);
 if(id){
  const tier=townCentreTier15(b),label='Town '+(index+1)+' · '+['I','II','III'][(b?.lv||1)-1],ready=townCentreIsOpen12(b);
  const status=!b?'Unknown rally ground.':b.build?'Finish constructing '+label+'.':b.breaking?'This town centre is dismantling.':!ready?'Staff '+label+' with four workers.':companies.length>=tier.companies?'All '+tier.companies+' companies assigned to '+label+'.':'';
  return {id,b,label,ready,status,count:companies.length,soldiers,reserve,cap:tier.companies,soldierCap:tier.companies*tier.size,companies,companySize:tier.size,workers:tier.workers,price:{...tier.price}}
 }
 const barracks=s.sites.filter(b=>b.k==='barracks'&&!b.build&&!b.breaking&&b.open&&b.staff===3).reduce((n,b)=>n+b.lv,0),cap=Math.min(8,2+barracks*2);
 return {id,b,label:'High hall',ready:!!b,status:companies.length>=cap?'Staff a garrison for more companies.':'',count:companies.length,soldiers,reserve,cap,soldierCap:cap*15+(companies.some(a=>a.max===18)?3:0),companies,companySize:15,workers:3,price:{gear:15,gold:25,food:8},archers:!!barracks}
}
function townCentreOrder12(arg){
 if(typeof arg!=='string')return null;
 const match=/^(Pikes|Bows|Axes)(?:@([1-9]\d{0,6}))?(?:\*([135]))?$/.exec(arg);
 if(!match)return null;
 const result={type:match[1],id:match[2]?Number(match[2]):0};
 if(match[3]&&Number(match[3])>1)result.count=Number(match[3]);
 return result
}
function townCentreBatchQuote15(s,type,id,count,available){
 const info=townCentreInfo12(s,id),price=Object.fromEntries(Object.entries(info.price).map(([k,n])=>[k,n*count]));
 let error='';
 if(!Number.isInteger(id)||id<0||!['Pikes','Bows','Axes'].includes(type)||![1,3,5].includes(count))error='Invalid muster order.';
 else if(s.over||s.realm?.ready||s.battle&&s.victory)error='This reign has ended.';
 else if(info.status)error=info.status;
 else if(!info.ready)error='Choose a completed rally ground.';
 else if(!id&&type==='Bows'&&!info.archers)error='Archers need a staffed garrison.';
 else if(info.count+count>info.cap)error='Only '+(info.cap-info.count)+' free company slots.';
 else if(!Object.entries(price).every(([k,n])=>Number.isFinite(s.inv[k])&&s.inv[k]>=n))error='Requires '+price.gear+' arms, '+price.gold+' crowns and '+price.food+' food.';
 else if(available<count*info.workers)error='Free '+count*info.workers+' workers to raise '+count+' companies.';
 return {info,price,workers:count*info.workers,soldiers:count*info.companySize,error}
}
function townCentreMuster12(s,type,id,api,count=1){
 if(!Number.isInteger(id)||!id)return 'Invalid town centre or company type.';
 const quote=townCentreBatchQuote15(s,type,id,count,api.spare(s));if(quote.error)return quote.error;
 const {info,price}=quote;
 // Recruitment is transactional: verify the entire contingent, deduct one
 // aggregate cost, then muster each squad on a different parade-ground lane.
 api.change(s,price,-1);
 for(let i=0;i<count;i++){
  const index=info.count+i,bearing=(index%5-2)*.32,offset=100+Math.floor(index/5)*45,jitter=(api.rand(s)-.5)*14;
  const candidate=(angle,range)=>({x:info.b.x+Math.sin(angle)*range+jitter,y:info.b.y+Math.cos(angle)*range});
  let origin=candidate(bearing,offset);
  if(api.validSpawn){
   origin=api.validSpawn(s,origin,info.b);
   for(let j=1;j<8&&origin.x===info.b.x&&origin.y===info.b.y;j++)origin=api.validSpawn(s,candidate(bearing+j*Math.PI/4,offset),info.b);
  }
  const a=api.company(s,type,origin.x,origin.y,info.companySize,false);
  a.centre=id;s.army.push(a)
 }
 api.assign(s);api.log(s,(count>1?count+' companies of ':'')+type+' ('+quote.soldiers+' soldiers) mustered at '+info.label+'.');return ''
}
function armyBatchPanel15(g,id,available=typeof spare==='function'?spare(g):0){
 const info=townCentreInfo12(g,id),soldiers=g.army.reduce((n,a)=>n+a.n,0),size=info.companySize;
 let html='<small class="divider">Raise a levy</small><p><b>'+soldiers+' soldiers / '+g.army.length+' companies</b> in your realm.<br>'+size+' soldiers per new company · '+info.workers+' workers required each.</p>';
 for(const count of [1,3,5]){
  const title=count===1?'Single company':count+' companies · '+count*size+' soldiers',q=townCentreBatchQuote15(g,'Pikes',id,count,available);
  html+='<div style="margin:8px 0"><b style="font-size:12px">'+title+'</b><p style="font-size:11px;margin:3px 0">'+q.price.gear+' arms · '+q.price.gold+' crowns · '+q.price.food+' food · '+q.workers+' workers</p><div class="actions">'+['Pikes','Bows','Axes'].map(type=>{
   const q=townCentreBatchQuote15(g,type,id,count,available);
   return '<button class="act" data-cmd="raise:'+type+(id?'@'+id:'')+(count===1?'':'*'+count)+'"'+(q.error?' disabled':'')+'>'+type+'</button>'
  }).join('')+'</div>'+(q.error?'<p class="bad" style="font-size:11px;margin:3px 0">'+q.error+'</p>':'')+'</div>'
 }
 return html
}
// Existing I-tier companies remain attached when the seat is promoted. Troop
// sizes must match an unlocked rank and the local company cap is authoritative.
function townCentresValid12(s){
 if(!Array.isArray(s.sites)||!Array.isArray(s.army))return false;
 const sites=townCentreSites12(s),byId=new Map(sites.map(b=>[b.id,b]));
 if(s.army.length>townArmyLimit15||sites.length>townCentreLimit12||byId.size!==sites.length||sites.some(b=>!Number.isInteger(b.lv)||b.lv<1||b.lv>3||b.skin!==22))return false;
 const counts=new Map();
 for(let a of s.army){
  if(a.centre===undefined){counts.set(0,(counts.get(0)||0)+1);if(counts.get(0)>8)return false;continue}
  if(!Number.isInteger(a.centre)||!byId.has(a.centre))return false;
  const seat=byId.get(a.centre),tier=townCentreTier15(seat);
  if(seat.breaking||seat.build||!townCentreTiers15.slice(0,seat.lv).some(t=>t.size===a.max)||!Number.isInteger(a.n)||a.n<1||a.n>a.max)return false;
  counts.set(a.centre,(counts.get(a.centre)||0)+1);if(counts.get(a.centre)>tier.companies)return false
 }
 return true
}
if(typeof module!=='undefined')module.exports={townCentrePlan12,townCentreLimit12,townCentreCompanies12,townCentreCompanySize12,townCentreTier15,townCentreTiers15,townArmyLimit15,townCentreSites12,townCentreIsOpen12,townCentreBeds12,townCentreStorage12,townCentreArrivals15,townCentreBlock12,townCentreMayRemove12,townCentreInfo12,townCentreOrder12,townCentreMuster12,townCentreBatchQuote15,armyBatchPanel15,townCentresValid12};
