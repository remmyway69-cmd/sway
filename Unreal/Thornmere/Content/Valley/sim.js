"use strict";
// All coordinates are valley units. No frame-rate-dependent production or combat.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const W=3040,H=1940,keep={x:1450,y:914},ford=[430,963,1490],river=y=>1980+95*Math.sin(y/139)-.19*(y-940),
 wet=(x,y)=>Math.abs(x-river(y))<59, bridge=y=>ford.some(v=>Math.abs(v-y)<29);
const seasons=['Spring','Summer','Autumn','Winter'], difficulties=['Peaceful','Steward','Iron oath'];
const resources={wood:'Timber',stone:'Stone',grain:'Grain',food:'Food',iron:'Iron',gear:'Arms',gold:'Crowns'};
const costs=c=>Object.entries(c).map(([k,n])=>n+' '+resources[k].toLowerCase()).join(' · ')||'Free';
const plans={
 home:['Cottage',1,0,{wood:12},'Beds for 6 people. Upgrade for 6 more.'],
 wood:['Woodcutter',5,2,{wood:8},'6 timber daily, or 9 near woodland.'],
 farm:['Wheat farm',6,3,{wood:14},'Up to 12 grain per day. Dormant in winter.'],
 mill:['Mill & oven',7,2,{wood:16,stone:4},'Turns up to 6 grain into 12 food each day.'],
 pit:['Quarry',18,2,{wood:12},'4 stone and 2 iron daily. More by outcrops.'],
 forge:['Smithy',8,2,{wood:18,stone:10},'2 iron and 2 timber make 3 arms daily.'],
 store:['Granary',9,1,{wood:14,stone:4},'Adds 120 capacity to each store and cuts spoilage.'],
 market:['Market',10,2,{wood:16,stone:5},'Enables trade and earns 5 crowns daily.'],
 shrine:['Abbey',12,2,{wood:24,stone:15,gold:25},'Raises loyalty through alms and worship.'],
 tower:['Watchtower',11,2,{wood:10,stone:12},'Automatically fires on raiders within 285 paces.'],
 barracks:['Garrison',13,3,{wood:26,stone:14},'Unlocks archers and increases company capacity.'],
 hall:['High hall',0,0,{},'The seat of rule. Protect it from raiders.']
};
const rocks=[{x:1590,y:461},{x:725,y:1250},{x:2600,y:790}],woods=[{x:880,y:675},{x:1370,y:1440},{x:695,y:1100},{x:1740,y:630},{x:2470,y:1330},{x:1460,y:385}];
const village=[['hall',1450,914],['home',1317,823],['home',1554,795],['home',1664,860],['home',1316,1019],['home',1592,1026],['home',1433,1124],['home',1507,718],['wood',1070,731],['farm',978,961],['mill',1128,865],['market',1463,1017],['pit',1720,558]];
const jobs=['Alys','Bryn','Robin','Gareth','Edith','Ada','Gil','Anwen','Oswin','Wren','Hugh','Eda','Finn','Isla','Matilda','Otto','Kit','Gwen','Martin','Meg','Rowan','Jess','Noel','Otis','Una','Piers','Mab'];
const tasks=[
 ['A roof before dusk','Build a cottage for new arrivals.',s=>number(s,'home')>=8,{gold:15,wood:10}],
 ['A winter reserve','Finish a granary and hold 65 food.',s=>number(s,'store')&&s.inv.food>=65,{wood:18,stone:8}],
 ['Iron and oak','Build a smithy. Forge a stock of 18 arms.',s=>number(s,'forge')&&s.inv.gear>=18,{gear:18,gold:25}],
 ['Banners at the ford','Raise a second company in Muster.',s=>s.army.length>=2,{stone:15,food:25}],
 ['A borough charter','Reach 48 people, build an abbey and hold 65 loyalty.',s=>s.pop>=48&&number(s,'shrine')&&s.mood>=65,{gold:80,wood:45}],
 ['The long thaw','Survive winter and defend the hall through day 40.',s=>s.day>40&&s.hall>0,{gold:100,food:50}]];
const petitions=[
 ['Alys, the miller','The last wagon is empty. Will you open the grain stores for the tenants?',['Share 12 food',{food:12},{mood:9}],['Sell the reserve',{}, {gold:18,mood:-4}]],
 ['Gareth, the watchman','We can repair the ford or call our men home for harvest. Which comes first?',['Reinforce the hall',{stone:8},{hall:35,mood:3}],['Gather grain',{}, {grain:18}]],
 ['Wren, the reeve','A family came down the pass. They have no silver but know the quarry well.',['Offer shelter',{wood:7},{pop:3,mood:4}],['Accept their tools',{}, {iron:9}]],
 ['Brother Oswin','The people ask for a feast to honour those who kept the road open.',['Hold a feast',{gold:10,food:6},{mood:14}],['Keep the fast',{}, {food:10,mood:-3}]]
];
function newGame(level=1){
 let s={schema:3,seed:97519,day:1,time:0,level,clock:0,weather:'Clear',pop:36,hall:100,mood:74,tax:1,ration:1,inv:{wood:86,stone:38,grain:30,food:70,iron:8,gear:14,gold:65},sites:[],army:[],foes:[],log:[],awards:[],stage:0,pet:0,reply:'',decree:0,loss:0,won:0,raid:0,serial:0,quote:'',victory:false,over:'',seen:false,book:{},delta:{},saved:0,estates:[74,74,74],battle:false};
 for(let [k,x,y] of village)s.sites.push(site(s,k,x,y,0));
 s.army.push(company(s,'Pikes',1750,1005,18,false));log(s,'The road to Thornmere is open. Build cottages before the first frost.');return s
}
function rand(s){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296}
function site(s,k,x,y,build){return {id:++s.serial,k,x,y,build,lv:1,open:true,staff:plans[k][2],shot:0,skin:k==='home'?1+s.serial%4:plans[k][1]}}
const season=s=>Math.floor((s.day-1)/10)%4, year=s=>Math.floor((s.day-1)/40)+1;
const number=(s,k)=>s.sites.filter(b=>b.k===k&&!b.build).length,active=(s,k)=>s.sites.filter(b=>b.k===k&&!b.build&&b.open&&b.staff===plans[k][2]).reduce((v,b)=>v+b.lv,0);
const beds=s=>s.sites.reduce((a,b)=>a+(b.k==='home'&&!b.build?6*b.lv:0),0),cap=s=>110+120*active(s,'store');
const workers=s=>Math.max(0,Math.floor(s.pop*.68)-s.army.reduce((v,m)=>v+Math.ceil(m.n/5),0)),
 spare=s=>workers(s)-s.sites.reduce((v,b)=>v+(b.build?1:b.staff),0);
const can=(s,c)=>Object.entries(c).every(([k,v])=>s.inv[k]>=v);
function change(s,c,f=1){for(let k in c)s.inv[k]=Math.max(0,Math.min(k==='gold'?99999:cap(s),s.inv[k]+c[k]*f))}
function log(s,t){s.log.unshift({d:s.day,t});s.log.length=Math.min(s.log.length,45)}
function assign(s){
 let a=workers(s);for(let b of s.sites)if(b.build){b.staff=0;if(a>0){b.staff=1;a--}}
 for(let b of s.sites)if(!b.build){const need=plans[b.k][2];b.staff=(b.open&&need<=a)?need:0;a-=b.staff}
}
function blocked(s,k,x,y){
 if(x<90||x>W-90||y<95||y>H-80)return 'Outside the fief';
 if(Math.abs(x-river(y))<116)return 'Keep the riverbank clear';
 if(rocks.some(p=>dist(p,{x,y})<62))return 'Place beside the outcrop';
 if(s.sites.some(p=>Math.hypot(p.x-x,(p.y-y)*1.3)<(p.k==='hall'?140:108)))return 'Another plot is too close';
 if(!s.sites.some(p=>!p.build&&dist(p,{x,y})<445))return 'Build within 445 paces of the settlement';
 if(!can(s,plans[k][3]))return 'Need '+costs(plans[k][3]);
 if(spare(s)<1)return 'Free a worker in the ledger';return ''
}
function build(s,k,x,y){
 let why=blocked(s,k,x,y);if(why)return why;
 change(s,plans[k][3],-1);let b=site(s,k,x,y,k==='home'?3.2:5.5);s.sites.push(b);assign(s);return ''
}
function upgrade(s,b){
 if(b.lv>1||b.k==='hall'||b.build)return 'Already at its limit';
 if(!can(s,{wood:14,stone:8,gold:12}))return 'Need 14 timber, 8 stone and 12 crowns';
 change(s,{wood:14,stone:8,gold:12},-1);b.lv++;if(b.k==='home')b.skin=3;log(s,plans[b.k][0]+' upgraded.');return ''
}
function price(s,k){return ({wood:7,grain:5,food:10,stone:9,iron:15,gear:23})[k]+((s.day*3+k.length)%5)+(k==='food'&&season(s)===3?6:0)}
function trade(s,k,buy){
 if(!active(s,'market'))return 'Staff a market first';
 let p=price(s,k);
 if(buy){if(s.inv.gold<p||s.inv[k]+5>cap(s))return 'Insufficient crowns or storage';s.inv.gold-=p;s.inv[k]+=5}
 else {if(s.inv[k]<5)return 'Need 5 units';s.inv[k]-=5;s.inv.gold+=Math.floor(p*.65)}return ''
}
function reply(s,choice){
 if(s.pet<0)return 'No petition today';let [name,msg,a,b]=petitions[s.pet], [action,pay,get]=choice?b:a;
 if(!can(s,pay))return 'Need '+costs(pay);if(get.pop&&s.pop+get.pop>beds(s))return 'Need three empty beds';
 change(s,pay,-1);for(let k in get){if(k in s.inv)change(s,{[k]:get[k]});else s[k]=clamp(s[k]+get[k],0,k==='pop'?beds(s):100)}
 const group=[0,2,1,0][s.pet];s.estates[group]=clamp(s.estates[group]+(choice?-5:7),0,100);s.reply=name+' · '+action;log(s,s.reply);s.pet=-1;s.decree++;assign(s);return ''
}
function daily(s){
 const v=s.inv,before={...v},q=season(s);assign(s);
 const weather=rand(s);s.weather=q===3?(weather<.6?'Snow':'Frost'):weather<.25?'Rain':weather<.37?'Mist':'Clear';
 const near=(b,a,r)=>a.some(o=>dist(o,b)<r);
 let gain={wood:2,stone:0,grain:0,iron:0,food:3,gold:0};
 for(let b of s.sites)if(!b.build&&b.staff&&b.open){
 let k=b.k,l=b.lv;
 if(k==='wood')gain.wood+=l*(near(b,woods,290)?9:6);
 if(k==='pit'){gain.stone+=l*(near(b,rocks,260)?6:4);gain.iron+=2*l}
 if(k==='farm')gain.grain+=l*([6,9,12,0][q]+(s.weather==='Rain'&&q!==2?1:0));
 if(k==='market')gain.gold+=5*l;
 }
 change(s,gain);
 let grain=Math.min(active(s,'mill')*6,v.grain,Math.floor((cap(s)-v.food)/2));
 if(grain>0){v.grain-=grain;change(s,{food:grain*2})}
 let batches=Math.min(active(s,'forge'),Math.floor(v.iron/2),Math.floor(v.wood/2),Math.floor((cap(s)-v.gear)/3));
 if(batches>0){v.iron-=batches*2;v.wood-=batches*2;change(s,{gear:batches*3})}
 const need=Math.ceil(s.pop*[.16,.24,.31][s.ration])+s.army.length,fire=Math.ceil(s.pop/(q===3?7:30)),hungry=v.food<need,cold=v.wood<fire;
 v.food=Math.max(0,v.food-need-(active(s,'store')?0:Math.floor(v.food/40)));v.wood=Math.max(0,v.wood-fire);
 if(active(s,'market')&&s.book.food&&v.food<45)trade(s,'food',true);
 if(active(s,'market')&&s.book.wood&&v.wood>75)trade(s,'wood',false);
 v.gold=Math.max(0,v.gold+Math.floor(s.pop*s.tax/8)-s.army.length*2);
 const crowd=s.pop>beds(s),bad=hungry||cold||crowd;
 // Peasant families, guilds and retainers respond to separate conditions.
 const votes=[(s.ration-1)*3+(hungry?-9:1)+(cold?-4:0)+(crowd?-7:0),
 (1-s.tax)*4+(active(s,'market')?1:-4)+(v.wood<12?-3:0),
 (s.hall<60?-7:1)+(v.gold?0:-8)+(s.foes.length?-3:0)];
 for(let i=0;i<3;i++)s.estates[i]=clamp(s.estates[i]+votes[i]+Math.min(2,active(s,'shrine')),0,100);
 if(s.estates[1]<35)v.gold=Math.max(0,v.gold-5);
 if(s.estates[0]<35)v.grain=Math.max(0,v.grain-3);
 if(s.estates[2]<35)for(let a of s.army)a.grit=Math.max(0,a.grit-6);
 const dissent=s.estates.filter(n=>n<35).length;
 
 s.mood=clamp(s.mood-dissent*2+([2,0,-4][s.tax]+[-3,0,2][s.ration]+Math.min(3,active(s,'shrine')*2)+(bad?0:1)-(hungry?13:0)-(cold?8:0)-(crowd?7:0)-(v.gold===0?4:0)),0,100);
 if(bad||s.mood<30){s.pop=Math.max(0,s.pop-2);log(s,(hungry?'Hunger':cold?'Lack of fuel':crowd?'Overcrowding':'Unrest')+' drove two villagers away.')}
 else if(s.mood>=60&&s.pop<beds(s)&&s.day%2===0){s.pop+=Math.min(3,beds(s)-s.pop);log(s,'New tenants moved into the valley.')}
 if(!s.battle&&s.day%6===1&&s.pet<0)s.pet=s.decree%petitions.length;
 if(s.level>0&&s.day%([0,12,8][s.level])===0)raid(s);
 if(s.pop<6||!s.mood)s.over='The last households abandoned Thornmere.';
 assign(s);for(let k in v)s.delta[k]=v[k]-before[k];check(s)
}
function check(s){
 if(s.over||s.battle)return;
 while(s.stage<tasks.length&&tasks[s.stage][2](s)){const [title,, ,gift]=tasks[s.stage++];change(s,gift);s.awards.push(title);log(s,title+' — '+costs(gift));if(s.stage===tasks.length){s.victory=true;s.seen=false}}
 for(const [id,yes] of [['A full purse',s.inv.gold>=300],['Keeper of the ford',s.won>=2],['Many voices',s.decree>=4],['Fifty hearths',s.pop>=50]])if(yes&&!s.awards.includes(id)){s.awards.push(id);change(s,{gold:20});log(s,id+' · earned 20 crowns')}
}
function company(s,type,x,y,n,red){
 return {id:++s.serial,type,n,max:n,red,x,y,to:null,hp:0,grit:100,cool:0,stance:red?'Advance':'Guard',flash:0,angle:red?Math.PI:0,shape:'Ranks'}
}
function muster(s,type){
 if(s.army.length>=Math.min(8,2+active(s,'barracks')*2))return 'Staff a garrison for more companies';
 if(type==='Bows'&&!active(s,'barracks'))return 'Archers need a staffed garrison';
 const c={gear:15,gold:25,food:8};if(!can(s,c))return 'Need '+costs(c);if(spare(s)<3)return 'Free 3 workers';
 change(s,c,-1);s.army.push(company(s,type,1500+rand(s)*230,945+rand(s)*160,15,false));assign(s);log(s,type+' mustered at the hall.');return ''
}
function raid(s){
 s.raid++;
 const count=Math.min(8,1+Math.floor(s.raid*.72)+(s.level===2?1:0));
 for(let j=0;j<count;j++)s.foes.push(company(s,j%3===2?'Bows':'Axes',2580+j%2*110,910+(j%5-2)*76,Math.min(32,12+s.raid*2+(s.level===2?3:0)),true));
 log(s,'Raid '+s.raid+' · '+count+' banners march from the east.')
}
function walk(a,b,step){
 let tgt=b;const east=a.x>river(a.y),other=b.x>river(b.y);
 if(east!==other||wet(a.x,a.y)){
   let y=ford.reduce((p,t)=>Math.abs(a.y-t)<Math.abs(a.y-p)?t:p),x=river(y),dir=other?1:-1;
   if(wet(a.x,a.y)||bridge(a.y))tgt={x:x+dir*95,y};
   else tgt={x:x-dir*95,y}
 }
 const d=dist(tgt,a);if(d<.01)return;
 let k=Math.min(1,step/d),x=a.x+k*(tgt.x-a.x),y=a.y+k*(tgt.y-a.y);
 if(wet(x,y)&&!bridge(y)){x=river(y)+(east?62:-62)}
 a.angle=Math.atan2(y-a.y,x-a.x);a.x=x;a.y=y
}
function combat(s,dt,fx){
 let prior=s.foes.length;const hit=(a,b,damage)=>{
 b.hp+=damage;b.flash=.21;b.grit=Math.max(0,b.grit-damage*.21);
 let n=Math.min(b.n,Math.floor(b.hp/12));b.n-=n;b.hp-=n*12;
 if(!b.red)s.loss+=n;fx(a,b,n);
 };
 function target(a,list,r){let best;for(let o of list){let d=dist(a,o);if(d<r&&o.n>0){best=o;r=d}}return best}
 for(let b of s.sites)if(b.k==='tower'&&!b.build&&b.open&&b.staff){
 b.shot-=dt;let e=target(b,s.foes,285);if(e&&b.shot<=0){hit(b,e,19*b.lv);b.shot=1.6}}
 for(let a of [...s.army,...s.foes]){
 if(!a.n)continue;
 a.cool-=dt;a.flash=Math.max(0,a.flash-dt);
 let ranged=a.type==='Bows',range=ranged?(s.weather==='Mist'?164:248):76,op=a.red?s.army:s.foes;
 let foe=target(a,op,a.red?365:a.stance==='Advance'?540:a.stance==='Hold'?range:250);
 if(a.grit<21&&!a.red){a.to=keep;a.grit=Math.min(100,a.grit+dt*8)}
 let move=a.to||(foe&&dist(a,foe)>range&&a.stance!=='Hold'?foe:null)||(!foe&&a.red?keep:null);
 if(move&&dist(a,move)>6)walk(a,move,dt*(a.shape==='Square'?.75:1)*(ranged?36:41)*(s.weather==='Rain'||s.weather==='Snow'?.77:1));
 else if(a.to)a.to=null;
 if(foe&&dist(a,foe)<=range&&a.cool<=0){
 const flank=Math.cos(foe.angle-Math.atan2(a.y-foe.y,a.x-foe.x))<-.25;
 const f=(flank&&foe.shape!=='Square'?1.42:1)*(a.shape==='Line'&&!flank?1.13:1)*(foe.shape==='Line'&&ranged?1.2:1)*(a.shape==='Square'?.87:1)*(foe.stance==='Hold'&&!ranged?.76:1)*(ranged&&dist(a,foe)<86?.43:1)*(a.red?1:.82+s.mood/285);
 hit(a,foe,Math.ceil((.85+rand(s)*.32)*a.n*(ranged?1.25:.94)*f));a.cool=ranged?1.85:1.13
 }else if(a.red&&!foe&&dist(a,keep)<86&&a.cool<=0){
 s.hall=Math.max(0,s.hall-6);a.cool=1.3;fx(a,keep,0);if(!s.hall)s.over='The high hall has fallen.'
 }
 }
 // Soft collision keeps companies legible when a bottleneck brings them together.
 for(let teams of [s.army,s.foes])for(let i=0;i<teams.length;i++)for(let j=0;j<i;j++){
  let a=teams[i],b=teams[j],d=dist(a,b);
  if(d>=68)continue;
  let v=Math.min(9*dt,(68-d)*.5),dx=d?(a.x-b.x)/d:1,dy=d?(a.y-b.y)/d:0;
  for(let [u,f] of [[a,1],[b,-1]]){
   let x=clamp(u.x+f*v*dx,15,W-15),y=clamp(u.y+f*v*dy,25,H-15);
   if(!wet(x,y)||bridge(y)){u.x=x;u.y=y}
  }
 }
 s.army=s.army.filter(u=>u.n);s.foes=s.foes.filter(u=>u.n);
 if(s.battle&&prior&&!s.foes.length&&!s.over){s.victory=true;s.seen=false;s.awards.push('The eastern stand')}
 if(prior&&!s.foes.length){s.won++;change(s,{gold:40,gear:6});s.mood=Math.min(100,s.mood+6);log(s,'Ford secured · 40 crowns and 6 arms');check(s)}
}
function step(s,dt,fx=()=>{}){
 if(s.over||s.battle&&s.victory)return;
 s.clock+=dt;s.time+=dt;
 for(let b of s.sites)if(b.k==='mill'&&!b.build&&b.open&&b.staff)b.wind=((b.wind||0)+dt*(s.weather==='Rain'?.88:.49))%(2*Math.PI);
 for(let b of s.sites)if(b.build&&b.staff){b.build=Math.max(0,b.build-dt);if(!b.build){log(s,plans[b.k][0]+' completed.');assign(s);check(s)}}
 combat(s,dt,fx);
 if(s.time>=10){s.time-=10;s.day++;daily(s)}
}
if(typeof module!=='undefined')module.exports={newGame,step,build,assign,number,keep,muster,reply,cap,upgrade,trade,raid,check,walk,wet,bridge,spare,season,plans,blocked,workers,active,beds};

// The short standalone scenario uses the same combat, command and supply rules.
function pitchedBattle(){
 let s=newGame(0);s.battle=true;s.pet=-1;s.army=[];s.pop=80;s.mood=84;s.inv.gear=45;
 for(let a of s.sites)if(a.k==='home')a.lv=2;
 for(let [x,y] of [[1220,650],[1460,1290],[1670,1190]])s.sites.push(site(s,'barracks',x,y,0));
 for(let i=0;i<8;i++){
  const y=963+(i%4-1.5)*94;
  let a=company(s,i<4?'Pikes':'Bows',i<4?1850:1690,y,16,false);
  a.stance='Hold';s.army.push(a);
  s.foes.push(company(s,i<5?'Axes':'Bows',i<4?2420:2580,y,18,true))
 }
 s.raid=1;assign(s);log(s,'Eastern banners are coming. Hold the crossing with pikes and bows.');return s
}
if(typeof module!=='undefined')module.exports.pitchedBattle=pitchedBattle;
