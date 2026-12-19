'use strict';
// Independent rally grounds: four secondary seats, each with its own levy accounting.
// The primary Hall's company allotment and old saves are unchanged.
const townCentrePlan12=['Town centre',22,4,{wood:90,stone:72,gold:150},'Found an additional seat with 36 beds and a capacity for 9 companies (216 soldiers); fully staffed, adds 60 to each supply stockpile.'];
const townCentreLimit12=4,townCentreCompanies12=9,townCentreCompanySize12=24,townCentreReserveBeds12=36,townCentreSupply12=60;
const townCentreRecruitPrice12={gear:24,gold:40,food:12};
function townCentreSites12(s){return (s.sites||[]).filter(b=>b.k==='towncentre')}
function townCentreIsOpen12(b){return !!(b&&!b.build&&!b.breaking&&b.open&&b.staff===townCentrePlan12[2])}
function townCentreBeds12(s){return townCentreSites12(s).filter(b=>!b.build&&!b.breaking).length*townCentreReserveBeds12}
function townCentreStorage12(s){return townCentreSites12(s).filter(townCentreIsOpen12).length*townCentreSupply12}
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
  const label='Town centre '+(index+1),ready=townCentreIsOpen12(b);
  const status=!b?'Unknown rally ground.':b.build?'Finish constructing '+label+'.':b.breaking?'This town centre is dismantling.':!ready?'Staff '+label+' with four workers.':companies.length>=townCentreCompanies12?'All nine companies assigned to '+label+'.':'';
  return {id,b,label,ready,status,count:companies.length,soldiers,reserve,cap:townCentreCompanies12,soldierCap:townCentreCompanies12*townCentreCompanySize12,companies,price:{...townCentreRecruitPrice12}}
 }
 const barracks=s.sites.filter(b=>b.k==='barracks'&&!b.build&&b.open&&b.staff===3).reduce((n,b)=>n+b.lv,0),cap=Math.min(8,2+barracks*2);
 return {id,b,label:'High hall',ready:!!b,status:companies.length>=cap?'Staff a garrison for more companies.':'',count:companies.length,soldiers,reserve,cap,soldierCap:cap*15+(companies.some(a=>a.max===18)?3:0),companies,price:{gear:15,gold:25,food:8}}
}
function townCentreOrder12(arg){
 if(typeof arg!=='string')return null;
 const match=/^(Pikes|Bows|Axes)(?:@([1-9]\d{0,6}))?$/.exec(arg);
 if(!match)return null;
 return {type:match[1],id:match[2]?Number(match[2]):0}
}
function townCentreMuster12(s,type,id,api){
 if(!Number.isInteger(id)||!id||!['Pikes','Bows','Axes'].includes(type))return 'Invalid town centre or company type.';
 const info=townCentreInfo12(s,id);if(info.status)return info.status;
 if(!Object.entries(townCentreRecruitPrice12).every(([k,n])=>s.inv[k]>=n))return 'Need 24 arms, 40 crowns and 12 food.';
 if(api.spare(s)<5)return 'Free five workers for a 24-soldier company.';
 // The foreground parade ground alternates sides to keep newly spawned
 // companies apart. It stays on the same bank as the completed seat.
 const bearing=(info.count%3-1)*.32,offset=100+Math.floor(info.count/3)*45,jitter=(api.rand(s)-.5)*14;
 const candidate=(angle,range)=>({x:info.b.x+Math.sin(angle)*range+jitter,y:info.b.y+Math.cos(angle)*range});
 let origin=candidate(bearing,offset);
 if(api.validSpawn){
  origin=api.validSpawn(s,origin,info.b);
  // The forward yard may face a map edge, a river or neighboring plot.
  // If the validator sends us back to the seat, try its other approaches.
  for(let j=1;j<8&&origin.x===info.b.x&&origin.y===info.b.y;j++){
   origin=api.validSpawn(s,candidate(bearing+j*Math.PI/4,offset),info.b)
  }
 }
 api.change(s,townCentreRecruitPrice12,-1);
 const a=api.company(s,type,origin.x,origin.y,townCentreCompanySize12,false);
 a.centre=id;s.army.push(a);api.assign(s);api.log(s,type+' (24) mustered at '+info.label+'.');return ''
}
// The primary cap is 8 companies. Old (no-centre) snapshots remain valid.
// Troops cannot be attached to a missing or demolished centre or bypass its local limit.
function townCentresValid12(s){
 if(!Array.isArray(s.sites)||!Array.isArray(s.army))return false;
 const sites=townCentreSites12(s),ids=new Set(sites.map(b=>b.id));
 if(sites.length>townCentreLimit12||ids.size!==sites.length||sites.some(b=>b.lv!==1||b.skin!==22))return false;
 const counts=new Map();
 for(let a of s.army){
  if(a.centre===undefined){counts.set(0,(counts.get(0)||0)+1);if(counts.get(0)>8)return false;continue}
  if(!Number.isInteger(a.centre)||!ids.has(a.centre)||a.max!==townCentreCompanySize12||a.n>townCentreCompanySize12)return false;
  const seat=sites.find(b=>b.id===a.centre);
  if(seat.breaking||seat.build)return false;
  counts.set(a.centre,(counts.get(a.centre)||0)+1);if(counts.get(a.centre)>townCentreCompanies12)return false
 }
 return true
}
if(typeof module!=='undefined')module.exports={townCentrePlan12,townCentreLimit12,townCentreCompanies12,townCentreCompanySize12,townCentreSites12,townCentreIsOpen12,townCentreBeds12,townCentreStorage12,townCentreBlock12,townCentreMayRemove12,townCentreInfo12,townCentreOrder12,townCentreMuster12,townCentresValid12};
