'use strict';
// Rival Estates is an independent turn/season strategy mode. It reuses the
// private WebRTC room transport, but never reads or modifies campaign stocks,
// campaign buildings, heroes, or saved games.
const DUEL12_ROUNDS=24,DUEL12_AP=3,DUEL12_RES={food:'Food',wood:'Timber',stone:'Stone',iron:'Iron',gear:'Arms',gold:'Crowns'};
const DUEL12_SEASONS=['Spring','Summer','Autumn','Winter'];
const DUEL12_BUILD=Object.freeze({
 home:{name:'Cottages',cost:{wood:9},max:20,workers:0,desc:'4 beds. Makes population growth possible.'},
 farm:{name:'Field',cost:{wood:8},max:12,workers:2,desc:'Seasonal grain and food production.'},
 woods:{name:'Foresters',cost:{wood:6},max:10,workers:1,desc:'5–7 timber with one worker.'},
 quarry:{name:'Quarry',cost:{wood:7,food:3},max:6,workers:1,desc:'4 stone and 2 iron per season.'},
 market:{name:'Market',cost:{wood:10,stone:3},max:6,workers:1,desc:'5 crowns; enables trade.'},
 store:{name:'Storehouse',cost:{wood:8,stone:4},max:5,workers:0,desc:'+35 stock capacity per commodity.'},
 forge:{name:'Smithy',cost:{wood:9,stone:5},max:5,workers:2,desc:'Converts timber & iron into arms.'},
 barracks:{name:'Garrison',cost:{wood:15,stone:6,gold:4},max:4,workers:0,desc:'Unlocks pikes and bows; 14 troops per garrison.'},
 tower:{name:'Watchtower',cost:{wood:10,stone:9},max:6,workers:0,desc:'+12 home defence against every incursion.'},
 wall:{name:'Rampart',cost:{wood:12,stone:7},max:6,workers:0,desc:'+10 home defence; reduces siege damage.'},
 stable:{name:'Stable',cost:{wood:17,stone:10,gold:10},max:3,workers:0,desc:'Unlocks cavalry with Drill I.'}
});
const DUEL12_TECH=Object.freeze({
 farm:{name:'Crop rotation',cost:{food:10,gold:8},desc:'+25% farm yield per rank.'},
 masonry:{name:'Stonework',cost:{stone:8,gold:8},desc:'+15% home defence per rank.'},
 trade:{name:'Merchant roads',cost:{wood:10,gold:8},desc:'+2 crowns per staffed market; stronger frontier income.'},
 drill:{name:'Levy drill',cost:{gear:3,gold:8},desc:'+12% troop power per rank; cavalry at rank I.'}
});
const DUEL12_ARMY=Object.freeze({
 levy:{name:'Militia',n:3,power:3.5,cost:{food:4,gold:2},desc:'Cheap emergency infantry.'},
 pike:{name:'Pikemen',n:4,power:6,cost:{food:7,gear:4,gold:4},desc:'Strong line infantry.'},
 bow:{name:'Bowmen',n:4,power:6.5,cost:{food:6,wood:4,gear:3,gold:4},desc:'Ranged support.'},
 horse:{name:'Cavalry',n:2,power:11,cost:{food:7,gear:4,gold:8},desc:'Powerful mounted veterans.'}
});
const duelOwn12=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
const duelEsc12=x=>String(x??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const duelName12=x=>String(x||'').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,20)||'Lord';
const duelClamp12=(n,a,b)=>Math.max(a,Math.min(b,n));
const duelSum12=o=>Object.values(o).reduce((n,v)=>n+v,0);
const duelCount12=p=>duelSum12(p.army);
const duelHousing12=p=>4*p.build.home;
const duelWorkers12=p=>Math.max(0,p.pop-duelCount12(p));
const duelCap12=p=>80+35*p.build.store;
const duelPrice12=(c,m=1)=>Object.fromEntries(Object.entries(c).map(([k,n])=>[k,Math.ceil(n*m)]));
const duelCost12=c=>Object.entries(c).map(([k,n])=>n+' '+DUEL12_RES[k].toLowerCase()).join(' · ')||'No supplies';
const duelAvailable12=(p,c)=>Object.keys(c).every(k=>p.stock[k]>=c[k]);
const duelPay12=(p,c)=>{for(const k in c)p.stock[k]-=c[k]};
const duelAward12=(p,c)=>{for(const k in c)p.stock[k]=Math.min(k==='gold'?999:duelCap12(p),Math.max(0,p.stock[k]+c[k]))};
function duelPlayer12(name){
 return {name:duelName12(name),pop:6,stock:{food:17,wood:14,stone:4,iron:0,gear:0,gold:8},
   build:{home:2,farm:1,woods:1,quarry:0,market:0,store:0,forge:0,barracks:0,tower:0,wall:0,stable:0},
   tech:{farm:0,masonry:0,trade:0,drill:0},army:{levy:0,pike:0,bow:0,horse:0},
   land:1,mood:78,integrity:100,focus:'balanced',tax:'fair',ap:DUEL12_AP,ready:false,spyUntil:0,attack:null,wins:0,notes:[]}
}
function duelNew12(a,b,seed=446927){
 return {v:12,round:1,seed:seed>>>0,players:[duelPlayer12(a),duelPlayer12(b)],events:['Founding season: six villagers, two cottages and a field. War cannot begin before the fifth season.'],outcome:null,rematch:[false,false],revision:1}
}
function duelRandom12(g){
 g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;return g.seed/4294967296
}
function duelScore12(p){
 return Math.round(p.pop*4+p.land*34+duelSum12(p.build)*7+duelSum12(p.tech)*19+duelCount12(p)*3+p.integrity*.5+p.mood*.3+p.stock.gold*.3+p.wins*12)
}
function duelNote12(p,t){p.notes.push(t);if(p.notes.length>6)p.notes.shift()}
function duelEvent12(g,t){g.events.push(t);if(g.events.length>9)g.events.shift()}
function duelAttackPool12(p,kind){
 const count=duelCount12(p),commit=kind==='raid'?.62:kind==='raidingParty'?.42:1;
 const pool={};for(let k of Object.keys(DUEL12_ARMY))pool[k]=Math.floor(p.army[k]*commit);
 if(duelSum12(pool)<Math.min(6,count))for(let k of Object.keys(pool)){
  const add=Math.min(p.army[k]-pool[k],6-duelSum12(pool));if(add>0)pool[k]+=add
 }
 return pool
}
function duelQuote12(g,side,action,key=''){
 if(!g||g.outcome||!(side===0||side===1))return {ok:false,why:'This rivalry has ended.'};
 const p=g.players[side],fail=why=>({ok:false,why});
 if(p.ready)return fail('Waiting for the rival to end their season.');
 if(action==='end')return {ok:true,cost:{},ap:0};
 if(action==='focus')return ['balanced','food','industry','trade','arms'].includes(key)?{ok:true,cost:{},ap:0}:fail('Unknown labour priority.');
 if(action==='tax')return ['low','fair','high'].includes(key)?{ok:true,cost:{},ap:0}:fail('Unknown tax policy.');
 if(p.ap<1)return fail('No orders left this season.');
 let cost={},quote={};
 if(action==='build'){
  if(!duelOwn12(DUEL12_BUILD,key))return fail('Unknown building plan.');
  const d=DUEL12_BUILD[key],n=p.build[key];if(n>=d.max)return fail('Building limit reached.');
  cost=duelPrice12(d.cost,1+.09*Math.max(0,n-1))
 }else if(action==='research'){
  if(!duelOwn12(DUEL12_TECH,key)||p.tech[key]>=2)return fail('Research complete or unknown.');
  if(g.round<2||p.pop<7)return fail('Reach season 2 with seven residents first.');
  if(p.tech[key]===1&&(g.round<5||p.pop<12))return fail('Rank II needs season 5 and twelve residents.');
  cost=duelPrice12(DUEL12_TECH[key].cost,1+p.tech[key]*.75)
 }else if(action==='recruit'){
  if(!duelOwn12(DUEL12_ARMY,key))return fail('Unknown troop type.');
  if(g.round<3)return fail('The levy may muster from season 3.');
  const d=DUEL12_ARMY[key];
  if(key!=='levy'&&!p.build.barracks)return fail('Build a garrison first.');
  if(key==='horse'&&(!p.build.stable||!p.tech.drill))return fail('Requires stable and Levy drill I.');
  if(duelCount12(p)+d.n>p.pop-3)return fail('Leave at least three civilians to work.');
  if(duelCount12(p)+d.n>Math.max(6,p.build.barracks*14))return fail('Build more garrisons.');
  cost=d.cost
 }else if(action==='release'){
  if(!duelOwn12(DUEL12_ARMY,key)||!p.army[key])return fail('No troops of this type.');
  if(p.attack)return fail('Cannot disband committed soldiers until the operation resolves.');
  quote.n=Math.min(p.army[key],DUEL12_ARMY[key].n)
 }else if(action==='trade'){
  if(!p.build.market)return fail('Build a market first.');
  const [what,k]=String(key).split(':');
  if(!duelOwn12(DUEL12_RES,k)||k==='gold'||!['buy','sell'].includes(what))return fail('Unknown commodity.');
  const rates={food:4,wood:3,stone:6,iron:8,gear:9},price=rates[k];
  if(what==='buy'&&p.stock[k]+5>duelCap12(p))return fail('Not enough storage.');
  cost=what==='buy'?{gold:price}:{[k]:5};quote.reward=what==='buy'?{[k]:5}:{gold:Math.max(1,Math.floor(price*.6))}
 }else if(action==='frontier'){
  if(g.round<4)return fail('Frontier expansion opens in season 4.');
  if(p.land>=8||p.pop<p.land*4+6)return fail('More residents are needed for the frontier.');
  cost={wood:8+3*p.land,food:5+2*p.land,gold:6+3*p.land}
 }else if(action==='spy'){
  if(g.round<3)return fail('Scouts venture out in season 3.');
  if(p.spyUntil>=g.round)return fail('Scouting is already current.');
  cost={food:3,gold:5}
 }else if(action==='attack'){
  if(!['raidingParty','raid','siege'].includes(key))return fail('Unknown operation.');
  if(p.attack)return fail('An operation is already committed.');
  if(g.round<(key==='siege'?9:5))return fail(key==='siege'?'Sieges unlock in season 9.':'Raids unlock in season 5.');
  if(!p.build.barracks||duelCount12(p)<(key==='siege'?10:6))return fail(key==='siege'?'Requires garrison and ten soldiers.':'Requires garrison and six soldiers.');
  if(key==='siege'&&!p.build.forge)return fail('A smithy is required for siege matériel.');
  const pool=duelAttackPool12(p,key),n=duelSum12(pool);
  cost={food:Math.ceil(n*(key==='siege'?.7:.45)),gold:key==='siege'?6:2};
  if(key==='siege')cost.gear=3;
  quote.pool=pool
 }else if(action==='repair'){
  if(p.integrity>=100)return fail('The hall is sound.');cost={stone:5,wood:4}
 }else return fail('Unknown order.');
 if(!duelAvailable12(p,cost))return fail('Requires '+duelCost12(cost));
 return {ok:true,cost,ap:1,...quote}
}
function duelApply12(g,side,action,key=''){
 const q=duelQuote12(g,side,action,key);if(!q.ok)return q.why;
 const p=g.players[side];
 if(action==='end'){p.ready=true;g.revision++;if(g.players.every(a=>a.ready))duelResolve12(g);return ''}
 if(action==='focus'){p.focus=key;g.revision++;return ''}
 if(action==='tax'){p.tax=key;g.revision++;return ''}
 duelPay12(p,q.cost);p.ap-=q.ap;g.revision++;
 if(action==='build'){p.build[key]++;duelNote12(p,DUEL12_BUILD[key].name+' raised · '+p.build[key])}
 else if(action==='research'){p.tech[key]++;duelNote12(p,DUEL12_TECH[key].name+' rank '+p.tech[key]+' discovered.')}
 else if(action==='recruit'){p.army[key]+=DUEL12_ARMY[key].n;duelNote12(p,DUEL12_ARMY[key].n+' '+DUEL12_ARMY[key].name.toLowerCase()+' mustered.')}
 else if(action==='release'){p.army[key]-=q.n;duelNote12(p,q.n+' soldiers returned to civilian service.')}
 else if(action==='trade'){duelAward12(p,q.reward);duelNote12(p,'Trade completed · '+duelCost12(q.reward))}
 else if(action==='frontier'){p.land++;duelNote12(p,'Frontier claimed · '+p.land+' districts')}
 else if(action==='spy'){p.spyUntil=g.round+1;duelNote12(p,'Scouts reveal rival stores and levy through next season.')}
 else if(action==='attack'){p.attack={kind:key,pool:q.pool};duelNote12(p,duelSum12(q.pool)+' soldiers committed to '+(key==='siege'?'a siege':'a border raid'))}
 else if(action==='repair'){p.integrity=Math.min(100,p.integrity+25);duelNote12(p,'Hall repaired · '+p.integrity+'%')}
 return ''
}
// Work is assigned in the chosen priority order. Soldiers are removed from
// the civilian labour pool, so an early army can collapse its own economy.
function duelEconomy12(p,round){
 const season=(round-1)%4,workers=duelWorkers12(p),defaultOrder=['farm','woods','quarry','market','forge'];
 const priority={balanced:defaultOrder,food:['farm','woods','market','quarry','forge'],industry:['woods','quarry','farm','forge','market'],trade:['market','farm','woods','quarry','forge'],arms:['forge','quarry','woods','farm','market']};
 const staffed={},gain={food:2+(p.land-1),wood:1+(p.land-1),stone:0,iron:0,gear:0,gold:1+(p.land-1)*(1+p.tech.trade)};
 let free=workers;
 for(const k of priority[p.focus]||defaultOrder){
  const need=DUEL12_BUILD[k].workers;
  const n=Math.min(p.build[k],Math.floor(free/need));staffed[k]=n;free-=n*need;
  if(k==='farm')gain.food+=n*Math.floor([9,10,13,3][season]*(1+.25*p.tech.farm));
  if(k==='woods')gain.wood+=n*(season===3?5:7);
  if(k==='quarry'){gain.stone+=4*n;gain.iron+=2*n}
  if(k==='market')gain.gold+=n*(5+2*p.tech.trade)
 }
 // Production and industrial inputs coexist in one season, capped by stores.
 let forge=Math.min(staffed.forge||0,p.stock.wood+gain.wood,p.stock.iron+gain.iron);
 gain.wood-=forge;gain.iron-=forge;gain.gear+=2*forge;
 const tax=p.tax==='high'?2:p.tax==='fair'?1:0;
 gain.gold+=Math.floor(p.pop*tax/4);
 const meal=Math.ceil(p.pop*.72)+Math.ceil(duelCount12(p)*.28),fuel=Math.ceil(p.pop/(season===3?3:7));
 gain.food-=meal;gain.wood-=fuel;gain.gold-=Math.floor(duelCount12(p)/5);
 const hungry=p.stock.food+gain.food<0,cold=p.stock.wood+gain.wood<0,unpaid=p.stock.gold+gain.gold<0;
 return {gain,staffed,free,hungry,cold,unpaid,season}
}
function duelProduce12(g,p){
 const e=duelEconomy12(p,g.round);
 duelAward12(p,e.gain);
 p.mood=duelClamp12(p.mood+(p.tax==='high'?-6:p.tax==='low'?3:1)-(e.hungry?14:0)-(e.cold?10:0)-(e.unpaid?8:0),0,100);
 if(!e.hungry&&!e.cold&&p.mood>=60&&p.pop<duelHousing12(p)&&p.stock.food>=4){
  const n=Math.min(p.mood>=80?2:1,duelHousing12(p)-p.pop);
  p.pop+=n;p.stock.food-=2;duelNote12(p,n+' settlers arrived.')
 }else if(e.hungry||e.cold||p.mood<35){
  if(p.pop>duelCount12(p)+2){p.pop--;duelNote12(p,'One household departed under hardship.')}
  else if(duelCount12(p)>0){const k=Object.keys(p.army).find(k=>p.army[k]>0);p.army[k]--;p.pop=Math.max(1,p.pop-1)}
 }
 const strings=Object.entries(e.gain).filter(([,n])=>n).map(([k,n])=>(n>0?'+':'')+n+' '+DUEL12_RES[k].toLowerCase());
 duelNote12(p,DUEL12_SEASONS[e.season]+' harvest · '+strings.join(' · '))
}
function duelPoolLoss12(pool,n){
 const out={levy:0,pike:0,bow:0,horse:0};
 for(let i=0;i<n;i++){
  const available=Object.keys(pool).filter(k=>pool[k]-out[k]>0);
  if(!available.length)break;
  // Infantry absorbs the first losses; expensive cavalry is not immortal.
  const k=available[i%available.length];out[k]++
 }
 return out
}
function duelPower12(p,pool){return Object.keys(DUEL12_ARMY).reduce((n,k)=>n+pool[k]*DUEL12_ARMY[k].power,0)*(1+.12*p.tech.drill)*(.7+.003*p.mood)}
function duelSubtractPool12(all,part){return Object.fromEntries(Object.keys(all).map(k=>[k,Math.max(0,all[k]-(part?.[k]||0))]))}
function duelBattlePlan12(g,side){
 const a=g.players[side],d=g.players[1-side];if(!a.attack)return null;
 const committed=Object.fromEntries(Object.keys(a.army).map(k=>[k,Math.min(a.army[k],a.attack.pool[k]||0)])),n=duelSum12(committed);
 if(!n)return null;
 const dpool=duelSubtractPool12(d.army,d.attack?.pool),dn=duelSum12(dpool);
 const atk=duelPower12(a,committed)*(.96+.08*duelRandom12(g));
 const guards=duelPower12(d,dpool)+(10*d.build.wall+12*d.build.tower+10*d.integrity/100+6)*(1+.15*d.tech.masonry);
 const ratio=atk/Math.max(1,guards),success=ratio>1.06;
 const lossA=Math.min(n,Math.max(1,Math.round(n*(success?duelClamp12(.18/ratio,.08,.18):duelClamp12(.37-.09*ratio,.2,.37)))));
 const lossD=Math.min(dn,Math.max(0,Math.round(dn*(success?duelClamp12(.15*ratio,.14,.53):duelClamp12(.09*ratio,.02,.10)))));
 let damage=0,loot={};
 if(success){
  if(a.attack.kind==='siege')damage=Math.round(duelClamp12(20+(ratio-1)*18-2*d.build.wall-d.tech.masonry*2,10,42));
  else for(const k of ['food','wood','gold'])loot[k]=Math.min(d.stock[k],Math.round((k==='gold'?3:4)+Math.min(13,ratio*4)))
 }
 return {a:side,success,attack:a.attack.kind,lossA:duelPoolLoss12(committed,lossA),lossD:duelPoolLoss12(dpool,lossD),damage,loot}
}
function duelLose12(p,pool){
 let deaths=0;for(const k of Object.keys(pool)){const n=Math.min(p.army[k],pool[k]);p.army[k]-=n;deaths+=n}
 p.pop=Math.max(1,p.pop-deaths);return deaths
}
function duelResolve12(g){
 if(g.outcome||!g.players.every(p=>p.ready))return;
 // Resolve incomes first and calculate both attack outcomes from the very same
 // pre-battle snapshot. The seat that pressed End first grants no advantage.
 for(const p of g.players)duelProduce12(g,p);
 const plans=[duelBattlePlan12(g,0),duelBattlePlan12(g,1)];
 // Set aside all losses from original stores before either side receives spoils.
 const spoils=plans.map(q=>q?.success?q.loot:{});
 for(let side=0;side<2;side++)duelPay12(g.players[1-side],spoils[side]);
 for(const q of plans)if(q){
  const a=g.players[q.a],d=g.players[1-q.a],la=duelLose12(a,q.lossA),ld=duelLose12(d,q.lossD);
  if(q.success){
   a.wins++;d.mood=Math.max(0,d.mood-7);
   d.integrity=Math.max(0,d.integrity-q.damage);
   duelAward12(a,spoils[q.a]);
  }else a.mood=Math.max(0,a.mood-4);
  duelEvent12(g,a.name+' '+(q.success?'won':'lost')+' the '+(q.attack==='siege'?'siege':'raid')+' against '+d.name+' · '+la+' vs '+ld+' casualties'+(q.damage?' · '+q.damage+' hall damage':''))
 }
 const lost=g.players.map(p=>p.integrity<=0||p.pop<=2);
 if(lost[0]||lost[1]){
  g.outcome={winner:lost[0]&&lost[1]?-1:lost[0]?1:0,reason:'Conquest or collapse'}
 }else if(g.round>=DUEL12_ROUNDS){
  const [a,b]=g.players.map(duelScore12);g.outcome={winner:a===b?-1:a>b?0:1,reason:'Six-year estate score · '+a+' to '+b}
 }
 if(g.outcome){duelEvent12(g,g.outcome.winner<0?'The estates drew.':g.players[g.outcome.winner].name+' prevailed.');g.revision++;return}
 g.round++;
 for(const p of g.players){p.ap=DUEL12_AP;p.ready=false;p.attack=null}
 duelEvent12(g,DUEL12_SEASONS[(g.round-1)%4]+' · Year '+(1+Math.floor((g.round-1)/4))+' begins.');g.revision++
}
function duelView12(g,side,practice=false,connected=true){
 const mine=g.players[side],rival=g.players[1-side],spy=mine.spyUntil>=g.round,options={};
 for(const [action,keys] of [['build',Object.keys(DUEL12_BUILD)],['research',Object.keys(DUEL12_TECH)],['recruit',Object.keys(DUEL12_ARMY)],['release',Object.keys(DUEL12_ARMY)],['trade',Object.keys(DUEL12_RES).filter(k=>k!=='gold').flatMap(k=>['buy:'+k,'sell:'+k])],['attack',['raidingParty','raid','siege']],['frontier',['']],['spy',['']],['repair',['']]]){
  for(const key of keys){const q=duelQuote12(g,side,action,key);options[action+'|'+key]=q}
 }
 return JSON.parse(JSON.stringify({v:12,side,revision:g.revision,round:g.round,practice,connected,mine,forecast:duelEconomy12(mine,g.round),
  rival:{name:rival.name,pop:rival.pop,land:rival.land,integrity:rival.integrity,score:duelScore12(rival),ready:rival.ready,spy:spy?{stock:rival.stock,army:rival.army,build:rival.build,tech:rival.tech}:null},
  score:duelScore12(mine),options,events:g.events,outcome:g.outcome,rematch:g.rematch}))
}
function duelAI12(g){
 if(g.outcome||g.players[1].ready)return;
 const p=g.players[1];
 // Choose priorities before committing plans. An arms shortage is a real
 // logistical constraint rather than free supplies granted to the AI.
 if(p.pop-duelCount12(p)>=5&&p.build.forge&&p.stock.gear<9&&p.stock.food>=18)p.focus='arms';
 else p.focus='balanced';
 if(p.mood<67)p.tax='low';else if(p.mood>92&&p.stock.gold<12)p.tax='high';else p.tax='fair';
 function order(a,k=''){return !duelApply12(g,1,a,k)}
 let attempts=0;
 while(p.ap>0&&!g.outcome&&attempts++<8){
  const meal=Math.ceil(p.pop*.72)+duelCount12(p),income=duelEconomy12(p,g.round).gain;
  const choices=[];
  if(duelCount12(p)>0&&(income.food<-8&&p.stock.food<15||p.pop-duelCount12(p)<6))choices.push(['release','levy'],['release','pike'],['release','bow'],['release','horse']);
  if(p.stock.food<12||income.food<-4)choices.push(['build','farm']);
  if(p.stock.wood<12||income.wood<2)choices.push(['build','woods']);
  if(p.pop>=duelHousing12(p)-1)choices.push(['build','home']);
  if(!p.build.quarry||(g.round>=8&&p.build.quarry<2&&p.stock.stone<10))choices.push(['build','quarry']);
  if(!p.build.market)choices.push(['build','market']);
  if(g.round>=3&&!p.tech.farm)choices.push(['research','farm']);
  if(p.integrity<68)choices.push(['repair','']);
  if(g.round>=6&&p.build.tower<2)choices.push(['build','tower']);
  if(g.round>=3&&!p.build.forge)choices.push(['build','forge']);
  if(g.round>=3&&!p.build.barracks||g.round>=10&&p.build.barracks<3&&duelCount12(p)>p.build.barracks*14-4)choices.push(['build','barracks']);
  if(g.round>=5&&p.build.barracks&&p.pop>duelCount12(p)+Math.max(12,Math.floor(p.pop*.55)))choices.push(['recruit','pike'],['recruit','levy']);
  if(g.round>=9&&duelCount12(p)>=10&&!p.attack&&p.stock.food>=meal)choices.unshift(['attack','siege']);
  if(g.round>=5&&duelCount12(p)>=6&&!p.attack&&p.stock.food>meal+8&&(g.round%3===0||p.stock.wood<12))choices.unshift(['attack','raid']);
  if(g.round>=4)choices.push(['frontier','']);
  if(p.stock.gear>9&&p.stock.gold<10)choices.push(['trade','sell:gear']);
  choices.push(['build','farm'],['build','woods'],['build','home'],['research','farm'],['build','wall']);
  if(!choices.some(([a,k])=>duelQuote12(g,1,a,k).ok&&order(a,k)))break
 }
 order('end')
}
// Browser interface and WebRTC hooks.
let duelLocal12=null,duelTab12='build',duelGuestView12=null,duelCue12='';
function duelActive12(){return !!duelLocal12||typeof netState!=='undefined'&&netState?.mode==='duel'}
function duelHostInit12(room){
 room.mode='duel';room.oldPaused=paused;room.oldSpeed=speed;room.match=duelNew12(room.name,'Rival',Math.floor(Math.random()*4294967296));room.duelConnected=false;
 paused=true;keys={};return room
}
function duelHostOpen12(room,p){
 if(room.mode!=='duel')return false;
 room.pending=null;room.offerCode='';room.status='Rival connected. Waiting for their name…';
 p.h=null;netSend(p,{t:'duel-welcome',v:typeof NET_VERSION==='number'?NET_VERSION:17,mode:'duel'});return true
}
function duelReceiveHost12(room,p,m){
 if(room.mode!=='duel')return false;
 if(m.t==='hello'){
  if(p.named||m.v!==(typeof NET_VERSION==='number'?NET_VERSION:17)||m.mode!=='duel'||!p.open)return true;
  p.named=true;p.name=duelName12(m.name);
  room.match.players[1].name=p.name;room.duelConnected=true;room.status='Rival joined the estate match.';
  duelSync12(room,true);return true
 }
 if(!room.duelConnected||!p.open||!p.named)return true;
 if(m.t==='duel-order'){
  if(!Number.isSafeInteger(m.seq)||m.seq<1||m.seq<=(p.duelSeq14||0))return true;p.duelSeq14=m.seq;
  if(!room.match.outcome&&m.round===room.match.round&&typeof m.action==='string'&&typeof m.key==='string'){
   const why=duelApply12(room.match,1,m.action,m.key);
   if(why)netSend(p,{t:'duel-error',text:why});
   duelSync12(room)
  }else{netSend(p,{t:'duel-error',text:'The season has changed or match ended.'});duelSync12(room)}
 }else if(m.t==='duel-rematch'&&room.match.outcome){duelRematch12(room,1);duelSync12(room)}
 return true
}
function duelReceiveGuest12(room,p,m){
 if(room.mode!=='duel')return false;
 if(m.t==='duel-welcome'&&m.v===(typeof NET_VERSION==='number'?NET_VERSION:17)&&m.mode==='duel'){room.ready=false;room.status='Connected to the rival match.';paused=true;return true}
 if(m.t==='duel-error'){duelStatus12(String(m.text||'').slice(0,180));return true}
 if(m.t!=='duel-state')return false;
 const v=m.view;if(!v||v.v!==12||v.side!==1||!v.mine||!v.rival||!Number.isInteger(v.round)||v.round<1||v.round>DUEL12_ROUNDS||!Array.isArray(v.events))return true;
 room.mode='duel';room.ready=true;room.status='Connected to Rival Estates.';paused=true;
 const first=!duelGuestView12||!room.duelStarted;
 duelGuestView12=v;room.duelStarted=true;if(Number.isSafeInteger(m.ack)&&m.ack>=(room.duelPending14||0))room.duelPending14=0;
 if(first)netClose();netSetButton();duelRender12(v,first||!!document.getElementById('duelDialog')?.open);return true
}
function duelSync12(room,open=false){
 if(room.mode!=='duel')return;
 for(const p of room.peers.values())if(p.open)netSend(p,{t:'duel-state',ack:p.duelSeq14||0,view:duelView12(room.match,1,false,room.duelConnected)});
 if(open)netClose();duelRender12(duelView12(room.match,0,false,room.duelConnected),open)
}
function duelPeerLost12(room,p){
 if(room.mode!=='duel')return false;
 room.duelConnected=false;room.status='Rival disconnected. Match suspended; invite the original rival to resume this seat.';
 duelClose12();netLobby('','duel');return true
}
function duelLeave12(room){
 if(room?.mode!=='duel')return;
 duelClose12();duelGuestView12=null;duelCue12='';
 if(room.role==='host'){paused=room.oldPaused;speed=room.oldSpeed;keys={};if(typeof refresh==='function')refresh(true)}
}
function duelPractice12(){
 if(typeof netState!=='undefined'&&netState){netNotify('Close the online room before practicing.');return}
 duelLocal12={match:duelNew12('Your estate','Ashcroft AI',112841),oldPaused:paused,oldSpeed:speed};
 paused=true;keys={};netClose();duelRender12(duelView12(duelLocal12.match,0,true,true),true)
}
function duelRematch12(room,side){
 if(!room.match.outcome)return;room.match.rematch[side]=true;
 if(room.match.rematch.every(Boolean)){const [a,b]=room.match.players.map(p=>p.name);room.match=duelNew12(a,b,(room.match.seed+98173)>>>0)}
}
function duelOpen12(){
 if(duelLocal12){duelRender12(duelView12(duelLocal12.match,0,true,true),true);return}
 if(typeof netState==='undefined'||netState?.mode!=='duel')return;
 netClose();
 if(netState.role==='host')duelRender12(duelView12(netState.match,0,false,netState.duelConnected),true);
 else if(duelGuestView12)duelRender12(duelGuestView12,true)
}
function duelClose12(){const d=document.getElementById('duelDialog');if(d?.open)d.close()}
function duelStatus12(msg){const q=document.getElementById('duelStatus12');if(q)q.textContent=msg}
function duelCommand12(action,key=''){
 if(action==='tab'){duelTab12=key;duelOpen12();return}
 if(action==='lobby'){duelClose12();netLobby('','duel');return}
 if(action==='leave'){
  if(duelLocal12){const q=duelLocal12;duelLocal12=null;duelClose12();paused=q.oldPaused;speed=q.oldSpeed;keys={};if(typeof refresh==='function')refresh(true);return}
  if(typeof netLeave==='function')netLeave();return
 }
 if(duelLocal12){
  const d=duelLocal12;
  if(action==='rematch'){d.match=duelNew12('Your estate','Ashcroft AI',(d.match.seed+98173)>>>0);duelOpen12();return}
  const why=duelApply12(d.match,0,action,key);
  if(!why&&d.match.players[0].ready&&!d.match.outcome)duelAI12(d.match);
  duelRender12(duelView12(d.match,0,true,true),false);if(why)duelStatus12(why);return
 }
 const room=typeof netState!=='undefined'?netState:null;if(!room||room.mode!=='duel')return;
 if(room.role==='guest'){
  if(action==='rematch'){netGuestSend({t:'duel-rematch'});return}
  if(!duelGuestView12?.connected){duelStatus12('Waiting for a rival.');return}
  if(room.duelPending14){duelStatus12('Waiting for the host to confirm the previous order.');return}
  const seq=room.duelSend14=(room.duelSend14||0)+1;if(netGuestSend({t:'duel-order',seq,round:duelGuestView12.round,action,key})){room.duelPending14=seq;duelStatus12('Order sent to host…');setTimeout(()=>{if(room.duelPending14===seq){room.duelPending14=0;duelStatus12('No confirmation received. Check the connection before retrying.')}},5000)}return
 }
 if(action==='rematch'){duelRematch12(room,0);duelSync12(room);return}
 if(!room.duelConnected){duelStatus12('Invite a rival to start.');return}
 const why=duelApply12(room.match,0,action,key);duelSync12(room);if(why)duelStatus12(why)
}
function duelDialog12(){
 let d=document.getElementById('duelDialog');if(d)return d;
 d=document.createElement('dialog');d.id='duelDialog';d.setAttribute('aria-labelledby','duelTitle12');
 d.style.cssText='width:min(1160px,96vw);max-height:94vh;color:#f1e6d1;padding:0;background:#172731;border:1px solid #a78b55;border-radius:8px;box-shadow:0 20px 85px #000b;overflow:auto';
 const style=document.createElement('style');style.textContent=
 '#duelDialog::backdrop{background:#091117cf;backdrop-filter:blur(3px)} #duelDialog .d-shell{padding:18px 24px;font:13px var(--ui)} #duelDialog button{background:#243945;border:1px solid #816d485f;border-radius:4px;padding:8px 12px;color:#efdfb6;font:600 13px var(--ui)} #duelDialog button:not(:disabled):hover{background:#3d514d;border-color:#debc73} #duelDialog button:disabled{opacity:.45} #duelDialog .d-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;border-bottom:1px solid #a78b5550;padding-bottom:12px} #duelDialog h2{font:28px var(--serif);margin:3px 0;color:#ffebc2} #duelDialog h3{font:20px var(--serif);color:#ffebc2;margin:0 0 8px} #duelDialog h4{margin:0 0 5px;color:#f0deba;font:600 13px var(--ui)} #duelDialog small{font:600 10px var(--ui);letter-spacing:1.2px;color:#bbad88;text-transform:uppercase} #duelDialog p{margin:5px 0;line-height:1.4;color:#bac6c6;font:12px/1.45 var(--ui)} #duelDialog .d-flex{display:flex;gap:7px;flex-wrap:wrap} #duelDialog .d-stock{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin:10px 0} #duelDialog .d-stock>div{background:#0f2028;border:1px solid #b8a37135;border-radius:4px;padding:8px;text-align:center} #duelDialog .d-stock b{display:block;color:#f5d9a5;font:21px Georgia} #duelDialog .d-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0} #duelDialog .d-stats>div{border:1px solid #b8a37140;background:#172d35;padding:9px} #duelDialog .d-stats b{display:block;font:18px Georgia;color:#f4dfbd} #duelDialog .d-columns{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:14px} #duelDialog .d-box{border:1px solid #a78b5548;background:#20333a;border-radius:5px;padding:14px;margin-bottom:10px} #duelDialog .d-tabs button.chosen{background:#765f37;color:#ffe9b7;border-color:#d5b67a} #duelDialog .d-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px} #duelDialog .d-card{background:#182830;border:1px solid #a78b553b;padding:10px;border-radius:4px;display:flex;flex-direction:column;align-items:flex-start;gap:4px} #duelDialog .d-card button{width:100%;margin-top:auto;text-align:left} #duelDialog .d-cash{font-size:11px;color:#d6d4b3} #duelDialog .d-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px} #duelDialog .d-primary{background:linear-gradient(#a0763e,#735028);border-color:#d8ad69;color:#fff3d5} #duelDialog .d-active{border-color:#b6d09b;color:#b6d09b} #duelDialog .d-hazard{color:#ef9b8d} #duelStatus12{padding:8px;color:#ace0ba;min-height:27px;font-size:12px} #duelDialog .d-log{list-style:none;margin:0;padding:0} #duelDialog .d-log li{border-bottom:1px solid #bfa16b29;font-size:12px;color:#cbd0c3;padding:7px 0} #duelDialog .d-meter{height:6px;background:#142529;margin-top:5px} #duelDialog .d-meter>div{height:100%;background:#94b684} @media(max-width:740px){#duelDialog .d-columns{grid-template-columns:1fr} #duelDialog .d-stock{grid-template-columns:repeat(3,1fr)} #duelDialog .d-stats{grid-template-columns:repeat(2,1fr)}}';
 document.head.appendChild(style);document.body.appendChild(d);
 d.addEventListener('cancel',e=>{e.preventDefault();duelStatus12('Use Return to lobby or Exit rivalry to leave.')});
 d.addEventListener('click',e=>{const button=e.target.closest('[data-duel]');if(button&&!button.disabled){const [a,...parts]=button.dataset.duel.split('|');duelCommand12(a,parts.join('|'))}});
 return d
}
function duelRender12(v,open=false){
 const d=duelDialog12();if(!d.open&&!open)return;
 if(v.outcome){
  const cue=v.revision+'|'+v.outcome.winner+'|'+v.side;
  if(duelCue12!==cue){
   duelCue12=cue;
   if(v.outcome.winner===v.side&&typeof chime==='function')chime();
   else if(typeof tone==='function'){tone(294,.38,.045,'triangle');tone(220,.75,.035,'triangle',.28);tone(147,1.05,.029,'sine',.58)}
  }
 }else duelCue12='';
 const at=d.scrollTop,m=v.mine,r=v.rival,esc=duelEsc12,integer=n=>Number.isFinite(n)?Math.round(n):0,season=DUEL12_SEASONS[(v.round-1)%4],year=1+Math.floor((v.round-1)/4),stock=m.stock||{};
 const btn=(label,a,k='',disabled=false,cls='')=>'<button data-duel="'+esc(a+'|'+k)+'" '+(disabled?'disabled ':'')+'class="'+esc(cls)+'">'+esc(label)+'</button>';
 const card=(a,k,name,detail,level='')=>{
  const q=v.options?.[a+'|'+k]||{},cost=q.ok?duelCost12(q.cost||{}):q.why||'Locked';
  return '<article class="d-card"><h4>'+esc(name)+(level?' · '+esc(level):'')+'</h4><p>'+esc(detail)+'</p><div class="d-cash">'+esc(cost)+'</div>'+btn(q.ok?'Order · 1 action':'Unavailable',a,k,!q.ok||!v.connected)+'</article>'
 };
 let html='<div class="d-shell"><div class="d-head"><div><small>'+(v.practice?'Private practice · Offline AI':'Private two-player PvP')+'</small><h2 id="duelTitle12">Rival Estates</h2><p>Rise from a poor homestead. Every season grants three orders. Both lords must finish before the next dawn.</p></div><div class="d-actions">'+(!v.practice?btn('Return to lobby','lobby'):'')+btn('Exit rivalry','leave')+'</div></div>';
 html+='<div class="d-actions"><small>'+esc(season)+' · Year '+year+' / 6 · Season '+v.round+' / '+DUEL12_ROUNDS+'</small><span class="d-cash">'+(v.connected?(m.ready?'Waiting for rival':'Planning orders'):'Waiting for invited rival')+'</span></div>';
 html+='<div class="d-stock">'+Object.entries(DUEL12_RES).map(([k,label])=>'<div><small>'+label+'</small><b>'+integer(stock[k])+'</b></div>').join('')+'</div>';
 html+='<div class="d-stats">'+[['People',integer(m.pop)+' / '+duelHousing12(m)],['Civilians',duelWorkers12(m)],['Estate score',integer(v.score)],['Orders left',integer(m.ap)+' / '+DUEL12_AP]].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join('')+'</div>';
 if(v.outcome){
  const result=v.outcome.winner<0?'Stalemate':v.outcome.winner===v.side?'Your estate prevailed':'Your rival prevailed';
  html+='<div class="d-box"><h3>'+result+'</h3><p>'+esc(v.outcome.reason)+'</p><p>Mutual rematch starts both estates again at six people and founding supplies.</p>'+btn(v.rematch?.[v.side]?'Rematch requested':'Start rematch','rematch','',!!v.rematch?.[v.side]&&!v.practice,'d-primary')+'</div>'
 }else{
  html+='<div class="d-columns"><section><div class="d-box"><div class="d-head"><div><h3>'+esc(m.name)+'</h3><small>Command your estate</small></div><div><small>Hall integrity '+integer(m.integrity)+'%</small><div class="d-meter"><div style="width:'+duelClamp12(integer(m.integrity),0,100)+'%"></div></div></div></div><div class="d-tabs d-flex" style="margin-top:10px">'+[['build','Buildings'],['research','Research'],['army','Military'],['orders','Economy & orders']].map(([k,n])=>btn(n,'tab',k,false,duelTab12===k?'chosen':'')).join('')+'</div><div class="d-grid">';
  if(duelTab12==='build')for(const [k,b] of Object.entries(DUEL12_BUILD))html+=card('build',k,b.name,b.desc,(m.build[k]||0)+' built');
  if(duelTab12==='research')for(const [k,b] of Object.entries(DUEL12_TECH))html+=card('research',k,b.name,b.desc,(m.tech[k]||0)+' / 2');
  if(duelTab12==='army'){
   for(const [k,b] of Object.entries(DUEL12_ARMY))html+=card('recruit',k,'Recruit '+b.n+' '+b.name,b.desc,(m.army[k]||0)+' ready');
   for(const [k,b] of Object.entries(DUEL12_ARMY))if(m.army[k]>0)html+=card('release',k,'Stand down '+b.name,'Return up to '+b.n+' troops to the civilian workforce.');
   html+=card('attack','raidingParty','Border raid','Commit about 40% of your army; retaliatory casualties possible.');
   html+=card('attack','raid','Major raid','Commit about 60% of your army. Victory plunders supplies.');
   html+=card('attack','siege','Siege the hall','Season 9 onward. Commit your full army; repeated breaches can win the match.');
   html+=card('repair','','Repair hall','Restore 25 integrity.')
  }
  if(duelTab12==='orders'){
   html+=card('frontier','','Claim frontier','Expand the estate and earn land, food, timber and crowns each dawn.',(m.land||0)+' districts');
   html+=card('spy','','Reconnaissance','Reveal the rival’s inventory, buildings and military through next season.');
   for(const k of Object.keys(DUEL12_RES).filter(k=>k!=='gold')){html+=card('trade','buy:'+k,'Import 5 '+DUEL12_RES[k].toLowerCase(),'Trade with merchants.');html+=card('trade','sell:'+k,'Export 5 '+DUEL12_RES[k].toLowerCase(),'Earn crowns from surplus.')}
  }
  html+='</div><div class="d-actions">'+btn(m.ready?'Orders locked · waiting':'End season','end','',m.ready||!v.connected,'d-primary')+'</div><div id="duelStatus12" role="status">'+(m.attack?'An expedition is committed and resolves with the season.':'')+'</div></div></section>';
  html+='<aside><div class="d-box"><small>Your rival</small><h3>'+esc(r.name)+'</h3><p>Population '+integer(r.pop)+' · Land '+integer(r.land)+' · Score '+integer(r.score)+'</p><small>Hall integrity '+integer(r.integrity)+'%</small><div class="d-meter"><div style="width:'+duelClamp12(integer(r.integrity),0,100)+'%"></div></div><p>'+ (r.ready?'Orders locked.':'Planning or scouting.')+'</p>';
  if(r.spy){html+='<small>Scouts’ current report</small><p>'+Object.entries(r.spy.stock||{}).map(([k,n])=>esc(DUEL12_RES[k]||'Stock')+' '+integer(n)).join(' · ')+'</p><p>'+Object.entries(r.spy.army||{}).map(([k,n])=>esc(DUEL12_ARMY[k]?.name||'Troops')+' '+integer(n)).join(' · ')+'</p>'}else html+='<p>Rival stocks and troop types are hidden. Send reconnaissance to learn their strength.</p>';
  html+='</div><div class="d-box"><h3>Labour & policy</h3><p>Military service reduces civilian labour. Choose which industry gets staffed first.</p><div class="d-flex">'+['balanced','food','industry','trade','arms'].map(k=>btn(k,'focus',k,m.ready||!v.connected,m.focus===k?'d-active':'')).join('')+'</div><p>Taxes:</p><div class="d-flex">'+['low','fair','high'].map(k=>btn(k,'tax',k,m.ready||!v.connected,m.tax===k?'d-active':'')).join('')+'</div><small>Projected harvest after meals, fuel and wages</small><p>'+Object.entries(v.forecast?.gain||{}).map(([k,n])=>'<span class="'+(n<0?'d-hazard':'')+'">'+(n>0?'+':'')+integer(n)+' '+esc(DUEL12_RES[k]||k)+'</span>').join(' · ')+'</p><p>Mood '+integer(m.mood)+'% · '+duelCount12(m)+' enlisted.</p></div>';
  html+='<div class="d-box"><h3>War diary</h3><ul class="d-log">'+(v.events||[]).slice(-5).reverse().map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul><small>Your estate</small><ul class="d-log">'+(m.notes||[]).slice(-3).reverse().map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></div></aside></div>'
 }
 html+='<p>Rival Estates is a season-based strategic match with separate armies, resource pools and victory conditions. It never modifies your Thornmere campaign save.</p></div>';
 d.innerHTML=html;d.scrollTop=at;if(open&&!d.open)d.showModal();keys={}
}
if(typeof module!=='undefined')module.exports={duelNew12,duelQuote12,duelApply12,duelResolve12,duelEconomy12,duelView12,duelAI12,duelScore12,DUEL12_BUILD,DUEL12_ARMY,DUEL12_TECH,DUEL12_ROUNDS};
