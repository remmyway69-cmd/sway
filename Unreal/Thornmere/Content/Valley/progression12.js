'use strict';
// Estate accords: voluntary production/defence/exploration research funded
// by the actual village treasury. The host saves ranks and dawn tallies.
// Existing charters, buildings, weapon choices and dynasty ranks are untouched.
const ACCORDS12=Object.freeze([
 {id:'hearth',name:'Hearthkeepers',icon:'✦',titles:['Common granary','Guild kitchens','Free borough'],benefits:['+3 food each dawn with a staffed well and store','+6 food each dawn with a staffed well and store','+10 food each dawn with a staffed well and store'],cost:[{gold:45,wood:15,food:15},{gold:90,wood:35,food:40},{gold:200,stone:70,food:100}]},
 {id:'craft',name:'Master craftsmen',icon:'⚒',titles:['Guild workshop','Iron exchange','Master guild'],benefits:['+2 timber and 1 stone each dawn with forge & workshop','+4 timber, 2 stone and 1 iron each dawn with forge & workshop','+6 timber, 3 stone and 2 iron each dawn with forge & workshop'],cost:[{gold:50,wood:20,gear:8},{gold:110,stone:30,gear:18},{gold:220,iron:40,gear:35}]},
 {id:'guard',name:'Wardens of the ford',icon:'⚑',titles:['The watch oath','Veteran levy','Grand wardens'],benefits:['Between raids: +1 hall repair and +2 courage daily','Between raids: +2 hall repair, +5 courage; staffed garrison grants +1 arms','Between raids: +4 hall repair, +8 courage; staffed garrison grants +2 arms'],cost:[{gold:50,stone:20,gear:10},{gold:120,stone:45,gear:20},{gold:240,stone:90,gear:40}]},
 {id:'road',name:'Roadward merchants',icon:'◆',titles:['Market routes','Paved league','Merchant charter'],benefits:['+6 crowns each dawn with ≥120 paces of completed roads and a staffed market','+12 crowns and 2 food each dawn with ≥600 paces of completed roads and a staffed market','+24 crowns and 4 food each dawn with ≥1,500 paces of completed roads and a staffed market'],cost:[{gold:55,wood:20,food:10},{gold:125,stone:40,food:25},{gold:260,stone:75,food:55}]},
 {id:'ranger',name:'Rangers and fishers',icon:'❋',titles:['Smokehouse knowledge','Winter preserves','The wild larder'],benefits:['Preserve up to 3 additional food each dawn from newly hunted/fished food','Preserve up to 6 additional food each dawn from newly hunted/fished food','Preserve up to 9 additional food each dawn from newly hunted/fished food'],cost:[{gold:30,wood:20,food:10},{gold:70,wood:35,food:25},{gold:140,stone:45,food:55}]}
]);
const accResource12={gold:'crowns',wood:'timber',stone:'stone',food:'food',iron:'iron',gear:'arms',grain:'grain'};
function progressBlank12(){return {v:1,ranks:[0,0,0,0,0],lastDay:0,days:0,healthy:0,industry:0,guarded:0,lastWildFood:0}}
function progressValid12(g,p=g.progress12){
 const integer=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 if(p===undefined)return true; // old saves
 return !!p&&typeof p==='object'&&!Array.isArray(p)&&p.v===1&&Array.isArray(p.ranks)&&p.ranks.length===ACCORDS12.length&&p.ranks.every(n=>integer(n,3))&&
  integer(p.lastDay,Math.max(1,g.day||1))&&integer(p.days,Math.max(1,g.day||1))&&['healthy','industry','guarded'].every(k=>integer(p[k],p.days))&&integer(p.lastWildFood,1e8)
}
function progressData12(g){
 return g.progress12&&progressValid12(g,g.progress12)?g.progress12:progressBlank12()
}
function progressWritable12(g){
 if(!g.progress12||!progressValid12(g,g.progress12))g.progress12=progressBlank12();
 return g.progress12
}
function progressActive12(g){
 return !!g&&!g.battle&&!g.over&&!g.realm?.finished&&!g.realm?.ready
}
function progressStaff12(g,k){
 return g.sites.reduce((n,b)=>n+(b.k===k&&!b.build&&!b.breaking&&b.open&&b.staff>0?(b.lv||1):0),0)
}
function progressBeds12(g){if(typeof beds==='function')return beds(g);return g.sites.reduce((n,b)=>n+(b.k==='home'&&!b.build&&!b.breaking?6*(b.lv||1):0),0)}
function progressCap12(g){
 // Prefer original game's cap formula, including dynasty tradition ranks.
 if(typeof cap==='function')return cap(g);
 return 110+120*progressStaff12(g,'store')+10*(g.realm?.ranks?.[0]||0)
}
function progressWild12(g){
 const w=g.wildlife?.totals||{},finite=v=>Number.isSafeInteger(v)&&v>0?Math.min(1e8,v):0;
 return {food:Math.min(1e8,finite(w.meat)+finite(w.fish)),activity:Math.min(1e8,finite(w.hunts)+finite(w.catches)),
  workers:Object.values(g.npcWildOrders||{}).filter(v=>v==='hunt'||v==='fish').length}
}
function progressRoads12(g){
 if(typeof roadTotals12==='function')return roadTotals12(g);
 if(typeof module!=='undefined')try{return require('./roads12.js').roadTotals12(g)}catch(_){}
 const r=Array.isArray(g.roads12)?g.roads12.filter(o=>o&&o.work<=0):[];
 return {track:r.filter(o=>o.kind==='track').length,paved:r.filter(o=>o.kind==='paved').length,length:r.reduce((n,o)=>n+Math.hypot(o.x2-o.x,o.y2-o.y),0),completed:r.length}
}
function progressRenown12(g){return progressData12(g).ranks.reduce((n,r)=>n+([0,25,75,175][r]||0),0)}
function progressProsperity12(g){
 const fit=(x,t)=>Math.max(0,Math.min(1,x/t));
 const mood=fit(g.mood||0,85),hall=fit(g.hall||0,100),pantry=fit(g.inv.food,Math.max(30,g.pop*1.6)),
    fuel=fit(g.inv.wood,Math.max(20,g.pop*.65)),homes=fit(progressBeds12(g),Math.max(1,g.pop)),
    industry=fit(['forge','workshop','well','mill','market','store'].reduce((n,k)=>n+Number(progressStaff12(g,k)>0),0),6);
 return Math.round(100*(.20*mood+.10*hall+.20*pantry+.10*fuel+.15*homes+.15*industry+.10*fit(progressRenown12(g),400)))
}
function progressAccord12(id){return ACCORDS12.find(a=>a.id===id)}
function progressRequirements12(g,id){
 const i=ACCORDS12.findIndex(a=>a.id===id);if(i<0)return [];
 const p=progressData12(g),rank=p.ranks[i];if(rank>=3)return [];
 const j=rank,staff=k=>progressStaff12(g,k),r=progressRoads12(g),w=progressWild12(g),victories=(g.won||0)+(g.campWins||0),troops=g.army.reduce((n,a)=>n+a.n,0),visits=g.hero?.visited?.length||0;
 const named=Object.keys(g.npcOrders||{}).length,forts=(g.forts||[]).filter(f=>!f.build&&f.hp>0).length;
 if(id==='hearth')return [
  ['Well-provisioned dawns',p.healthy,[3,12,36][j]],['Residents',g.pop,[42,60,90][j]],['Staffed well tiers',staff('well'),[1,2,3][j]],['Staffed granary tiers',staff('store'),[1,2,3][j]],['Food reserve',g.inv.food,[40,90,160][j]]
 ];
 if(id==='craft')return [
  ['Productive guild dawns',p.industry,[3,12,30][j]],['Staffed smithy tiers',staff('forge'),[1,2,3][j]],['Staffed workshop tiers',staff('workshop'),[1,2,3][j]],['Named work assignments',named,[1,3,5][j]],['Arms in store',g.inv.gear,[12,25,50][j]]
 ];
 if(id==='guard')return [
  ['Defended dawns',p.guarded,[3,12,30][j]],['Battles & camps won',victories,[1,4,10][j]],['Friendly soldiers',troops,[18,36,60][j]],['Finished defences',forts,[2,4,7][j]],['Staffed tower tiers',staff('tower'),[1,2,3][j]]
 ];
 if(id==='road')return [
  ['Landmarks secured',visits,[1,4,9][j]],['Completed road stretches',r.completed||0,[2,4,8][j]],['Completed road paces',Math.floor(r.length||0),[120,600,1500][j]],['Paved stretches',r.paved||0,[0,1,3][j]],['Staffed market tiers',staff('market'),[1,1,2][j]],['Raider camps secured',g.campWins||0,[0,1,4][j]]
 ];
 return [
  ['Wild food expeditions',w.activity,[3,14,40][j]],['Meat & fish procured',w.food,[10,45,120][j]],['Named hunt/fish orders',w.workers,[1,2,3][j]],['Well-provisioned dawns',p.healthy,[2,8,20][j]]
 ]
}
function progressCost12(cost){return Object.entries(cost).map(([k,n])=>n+' '+accResource12[k]).join(' · ')}
function progressCanPay12(g,c){return Object.keys(c).every(k=>Number.isFinite(g.inv[k])&&g.inv[k]>=c[k])}
function progressLog12(g,msg){g.log.unshift({d:g.day,t:msg});if(g.log.length>45)g.log.length=45}
function progressOrder12(g,id){
 if(!progressActive12(g))return 'Estate accords are available in an active settlement, not a siege or finished shire.';
 const i=ACCORDS12.findIndex(a=>a.id===id);if(i<0)return 'Unknown estate accord.';
 const accord=ACCORDS12[i],p=progressData12(g),rank=p.ranks[i];
 if(rank>=3)return accord.name+' has all three accords.';
 const missing=progressRequirements12(g,id).find(a=>a[1]<a[2]);
 if(missing)return missing[0]+' · '+Math.floor(missing[1])+' / '+missing[2];
 const cost=accord.cost[rank];if(!progressCanPay12(g,cost))return 'Requires '+progressCost12(cost)+'.';
 // All checks above are pure; a rejected or repeated order cannot spend goods.
 const writable=progressWritable12(g);
 for(const [k,n] of Object.entries(cost))g.inv[k]-=n;
 writable.ranks[i]++;
 const points=[25,50,100][rank];
 if(g.realm)g.realm.score=(g.realm.score||0)+points;
 progressLog12(g,accord.titles[rank]+' ratified · +'+points+' estate renown');
 return ''
}
function progressDawn12(g){
 if(!progressActive12(g))return;
 const p=progressWritable12(g);if(p.lastDay>=g.day)return;
 p.lastDay=g.day;p.days++;
 const staff=k=>progressStaff12(g,k),w=progressWild12(g),r=progressRoads12(g),healthy=g.mood>=65&&progressBeds12(g)>=g.pop&&g.inv.food>=Math.ceil(g.pop*.24)+g.army.length&&g.inv.wood>=Math.ceil(g.pop/(Math.floor((g.day-1)/10)%4===3?7:30));
 if(healthy)p.healthy++;
 if(healthy&&staff('forge')&&staff('workshop')&&g.inv.gear>=8)p.industry++;
 if(g.hall>=85&&staff('tower')&&g.army.reduce((n,a)=>n+a.n,0)>=18)p.guarded++;
 const [hearth,craft,guard,road,ranger]=p.ranks,earned=Math.max(0,w.food-p.lastWildFood);p.lastWildFood=w.food;
 const bonus={food:0,wood:0,stone:0,iron:0,gear:0,gold:0};
 if(hearth&&staff('well')&&staff('store'))bonus.food+=[0,3,6,10][hearth];
 if(craft&&staff('forge')&&staff('workshop')){bonus.wood+=2*craft;bonus.stone+=craft;bonus.iron+=Math.max(0,craft-1)}
 if(guard&&!g.foes.length){
  g.hall=Math.min(100,g.hall+[0,1,2,4][guard]);
  for(let a of g.army)a.grit=Math.min(100,a.grit+[0,2,5,8][guard]);
  if(staff('barracks'))bonus.gear+=Math.max(0,guard-1)
 }
 if(road&&staff('market')&&(r.length||0)>=[0,120,600,1500][road]){bonus.gold+=[0,6,12,24][road];bonus.food+=2*Math.max(0,road-1)}
 if(ranger&&earned>0&&w.workers>0)bonus.food+=Math.min(3*ranger,earned);
 const storage=progressCap12(g);
 for(const [k,n] of Object.entries(bonus))if(n>0)g.inv[k]=Math.min(k==='gold'?99999:storage,g.inv[k]+n)
}
function progressPanel12(g){
 if(g.battle)return '<small class="divider">Estate accords</small><p>Research applies to long settlement campaigns. The Bell Siege keeps all fortifications available.</p>';
 const p=progressData12(g),renown=progressRenown12(g),prosperity=progressProsperity12(g);
 let html='<small class="divider">Estate accords</small><h3>'+prosperity+'% prosperity · '+renown+' renown</h3><p>Fund three successive research accords in each guild. These unlock real dawn production, defence and trade bonuses while their services remain active. Accords belong to this settlement; dynasty score carries to later shires.</p>';
 for(const [i,a] of ACCORDS12.entries()){
  const rank=p.ranks[i],rows=progressRequirements12(g,a.id);
  html+='<section class="accord12" style="border:1px solid #b79a604d;background:#172932;padding:10px;margin:9px 0"><small>'+a.icon+' '+a.name.toUpperCase()+' · '+rank+' / 3</small>';
  if(rank)html+='<p style="color:#b9ddaa">'+a.benefits[rank-1]+'</p>';
  if(rank===3){html+='<span class="goal">✓ Grand accord ratified</span></section>';continue}
  const ready=rows.every(a=>a[1]>=a[2])&&progressCanPay12(g,a.cost[rank])&&progressActive12(g);
  html+='<h3>'+a.titles[rank]+'</h3><p>'+a.benefits[rank]+'</p>';
  for(const [label,n,target] of rows){
   if(!target)continue;
   const v=Math.max(0,Math.floor(n)),q=Math.max(0,Math.min(100,Math.round(100*v/target))),yes=v>=target;
   html+='<div style="display:flex;justify-content:space-between;margin-top:5px;font:11px var(--ui);color:'+(yes?'#b9ddaa':'#d0c8b1')+'"><span>'+label+'</span><b>'+v+' / '+target+'</b></div><div class="meter" style="margin:4px 0 6px"><div style="width:'+q+'%;background:'+(yes?'#8dbf83':'#d3a960')+'"></div></div>'
  }
  html+='<p class="'+(progressCanPay12(g,a.cost[rank])?'goal':'bad')+'">'+progressCost12(a.cost[rank])+'</p><button class="act '+(ready?'active':'')+'" style="width:100%" data-cmd="charter12:'+a.id+'" '+(!ready?'disabled':'')+'>'+(ready?'Ratify accord':'Locked · fulfil terms')+'</button></section>'
 }
 return html
}
function progressIssue12(key){
 const [cmd,id]=String(key).split(':');if(cmd!=='charter12')return false;
 const fail=progressOrder12(s,id);
 note(fail||'Estate accord ratified. Permanent local research unlocked.');
 if(!fail&&typeof save==='function')save('auto');refresh(true);return true
}
if(typeof module!=='undefined')module.exports={ACCORDS12,progressBlank12,progressValid12,progressData12,progressActive12,progressRequirements12,progressOrder12,progressDawn12,progressRenown12,progressProsperity12,progressPanel12};
