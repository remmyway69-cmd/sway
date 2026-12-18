"use strict";
// All coordinates are valley units. No frame-rate-dependent production or combat.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const W=3040,H=1940,keep={x:1450,y:914},ford=[430,963,1490,-545,-1350,-1690,2140,2730,3480],river=y=>1980+95*Math.sin(y/139)-.19*(y-940),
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
// Keep old save coordinates. The original 3040 x 1940 valley is the middle ninth.
const borderland={left:-W,top:-H,right:2*W,bottom:2*H,width:3*W,height:3*H};
const farPosts=[
 ['Tollgate Camp',358,1040,9,'The wool merchants offer a purse for reopening the west road.',{gold:55}],
 ['Elkwood Lodge',-1210,420,11,'The foresters lay in seasoned oak for the town.',{wood:64}],
 ['Kingsbarrow',-2520,-1360,10,'A fallen gatehouse yields iron hinges and dressed stone.',{iron:25,stone:35}],
 ['Starlit Well',705,-1210,8,'The spring keepers fill your grain sacks.',{grain:60}],
 ['The Watchfire',3020,-1370,9,'Highland sentries pledge weapons to the levy.',{gear:24}],
 ['Redcap Tor',5270,-750,10,'A buried strongbox still bears the royal seal.',{gold:115}],
 ['Eastmere',3980,960,11,'The drovers open their winter stores.',{food:55}],
 ['Bellcross',5440,2300,15,'Pilgrims leave a contribution for the poor.',{gold:45,food:24}],
 ['Stonebreak',3580,3230,10,'Stonemasons send carts down the old causeway.',{stone:75}],
 ['Willow Rest',520,2850,9,'The last river convoy has a cargo of lumber and arms.',{wood:35,gear:12}],
 ['The Low Chapel',-1610,3470,15,'The sisters offer bread for the journey home.',{food:65}],
 ['Briar Hollow',-2210,1850,8,'Charcoal burners teach the guild to smelt bog iron.',{iron:44}]
].map(([name,x,y,pic,story,reward],id)=>({id,name,x,y,pic,story,reward}));
const greatRoads=[
 [[0,1115],[-486,1010],[-820,656],[-1210,490],[-1690,-78],[-2070,-735],[-2520,-1290]],
 [[-2520,-1290],[-1450,-1070],[-650,-1160],[130,-1050],[705,-1140],[1570,-1350],[2070,-1350],[2800,-1350],[3020,-1300],[4060,-870],[5270,-680]],
 [[-1210,490],[-1720,1260],[-2210,1920],[-1830,2680],[-1610,3540],[-631,3020],[520,2920],[980,2730],[2095,2730],[2870,2990],[3580,3300],[4420,3030],[5440,2370],[5470,1100],[5270,-680]],
 [[910,0],[710,-530],[705,-1140]],[[3040,846],[3530,920],[3980,1030],[4590,769],[5470,1100]],
 [[654,1940],[380,2430],[520,2920],[865,3480],[2160,3480],[3580,3300]],
 [[3020,-1300],[3470,-390],[3980,1030],[3600,2170],[3580,3300]],
 [[710,-530],[1750,-545],[2740,-545],[3470,-390]],
 [[3040,1810],[3600,2170],[4360,2480],[5440,2370]],
 [[380,2430],[-690,2390],[-1460,2050],[-2210,1920]],
 [[1570,-1350],[1840,-1690],[2990,-1690],[3020,-1300]],
 [[654,1940],[1070,2140],[2280,2140],[3040,1810]]
];
const ridges=[[-2680,-480],[-1700,-1480],[-690,-1425],[1300,-865],[3140,-700],[4450,-1380],[5580,275],[3760,1660],[5010,2970],[2430,3260],[214,3410],[-2020,2870],[-1350,1380]];
for(let [x,y] of ridges)rocks.push({x,y});
const originalWoods=woods.length;
for(let [x,y] of [[-2370,660],[-2070,-1240],[-960,230],[-360,1410],[210,-700],[1300,-1330],[2770,-965],[3510,151],[4610,1040],[5310,1830],[4650,3060],[3010,2530],[935,3190],[-1210,3190],[-2490,2210]])woods.push({x,y});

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
const beds=s=>s.sites.reduce((a,b)=>a+(b.k==='home'&&!b.build?6*b.lv:0),0),cap=s=>110+120*active(s,'store')+(s.realm?.ranks[0]||0)*10;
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
 if(x<-W+90||x>2*W-90||y<-H+95||y>2*H-80)return 'Outside the fief';
 if(Math.abs(x-river(y))<116)return 'Keep the riverbank clear';
 if(rocks.some(p=>dist(p,{x,y})<62))return 'Place beside the outcrop';
 if(s.sites.some(p=>Math.hypot(p.x-x,(p.y-y)*1.3)<(p.k==='hall'?140:108)))return 'Another plot is too close';
 if(farPosts.some(p=>dist(p,{x,y})<124))return 'Keep the waystation open';
 if(s.hero&&dist(s.hero,{x,y})<77)return 'Move your lord off this plot';
 if(!s.sites.some(p=>!p.build&&dist(p,{x,y})<445)&&!farPosts.some(p=>s.hero?.visited.includes(p.id)&&dist(p,{x,y})<445))return 'Build near town or a claimed waystation';
 if(!can(s,plans[k][3]))return 'Need '+costs(plans[k][3]);
 if(spare(s)<1)return 'Free a worker in the ledger';return ''
}
function build(s,k,x,y){
 let why=blocked(s,k,x,y);if(why)return why;
 change(s,plans[k][3],-1);let b=site(s,k,x,y,k==='home'?3.2:5.5);s.sites.push(b);assign(s);return ''
}
function upgrade(s,b){
 if(b.lv>1||b.k==='hall'||b.build||b.breaking)return 'Already at its limit';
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
 const biome=s.realm?province(s.realm.i).biome:-1;
 if(q!==3&&biome===1&&weather>.76)s.weather='Mist';
 if(q!==3&&(biome===2||biome===0&&q===1)&&weather<.52)s.weather='Rain';
 const near=(b,a,r)=>a.some(o=>dist(o,b)<r);
 let gain={wood:2,stone:0,grain:0,iron:0,food:3,gold:0};
 for(let b of s.sites)if(!b.build&&b.staff&&b.open){
 let k=b.k,l=b.lv;
 if(k==='wood')gain.wood+=l*(near(b,woods,290)?9:6);
 if(k==='pit'){gain.stone+=l*(near(b,rocks,260)?6:4);gain.iron+=2*l}
 if(k==='farm')gain.grain+=l*([6,9,12,0][q]+(s.weather==='Rain'&&q!==2?1:0));
 if(k==='market')gain.gold+=5*l;
 }
 if(s.realm){
  let [hearth,craft,,coin]=s.realm.ranks;
  gain.food+=hearth+(biome===2?2:0);gain.wood+=2*craft+(biome===1?4:0);
  gain.stone+=craft;gain.gold+=2*coin+(biome===4?6:0);
  if(biome===3)gain.iron+=2*active(s,'pit');
  if(q!==3)gain.grain+=(biome===0?2:biome===3?-1:0)*active(s,'farm')
 }
 change(s,gain);
 let grain=Math.min(active(s,'mill')*6,v.grain,Math.floor((cap(s)-v.food)/2));
 if(grain>0){v.grain-=grain;change(s,{food:grain*2})}
 let batches=Math.min(active(s,'forge'),Math.floor(v.iron/2),Math.floor(v.wood/2),Math.floor((cap(s)-v.gear)/3));
 if(batches>0){v.iron-=batches*2;v.wood-=batches*2;change(s,{gear:batches*3})}
 const need=Math.ceil(s.pop*[.16,.24,.31][s.ration])+s.army.length,fire=Math.ceil(s.pop/(q===3?7:30))+(q===3&&biome===4?3:0),hungry=v.food<need,cold=v.wood<fire;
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
 if(s.realm)realmDay(s);else if(s.level>0&&s.day%([0,12,8][s.level])===0)raid(s);
 if(s.pop<6||!s.mood)s.over='The last households abandoned Thornmere.';
 assign(s);for(let k in v)s.delta[k]=v[k]-before[k];check(s);if(s.realm)assize(s)
}
function check(s){
 if(s.over||s.battle)return;
 while(s.stage<tasks.length&&tasks[s.stage][2](s)){const [title,, ,gift]=tasks[s.stage++];change(s,gift);s.awards.push(title);log(s,title+' — '+costs(gift));if(s.stage===tasks.length&&!s.realm){s.victory=true;s.seen=false}}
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
 if(s.realm){
  const r=s.realm,p=province(r.i),hard=s.level===2,kind=p.enemy;
  let n=1+Math.min(4,Math.floor((s.raid-1)/4))+Number(hard)+Math.floor(p.march/12);
  for(let j=0;j<n;j++){
   let route=[1,0,j%2?2:0,2][kind],bow=kind===1?j%2===0:j%4===3;
   let strength=11+Math.min(7,r.seals)+(hard?4:0)+(kind===3?2:0)+Math.floor(p.march/6);
   let unit=company(s,bow?'Bows':'Axes',2620+j%2*90,ford[route]+((j%3)-1)*54,strength,true);
   if(kind===0)unit.shape='Square';
   s.foes.push(unit)
  }
  log(s,p.rival+' · '+n+' banners reported. '+rivals[kind][1]);return
 }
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
function dismantle(s,b){
 if(!s.sites.includes(b)||b.k==='hall'||b.build||b.breaking)return false;
 b.breaking=2.4;return true
}
function salvage(s,b){
 s.sites.splice(s.sites.indexOf(b),1);assign(s);
 const recovered=Math.floor(plans[b.k][3].wood/2);
 for(const k of Object.keys(resources))change(s,{[k]:k==='wood'?recovered:0});
 log(s,plans[b.k][0]+' dismantled · '+recovered+' timber')
}
function combat(s,dt,fx){
 let prior=s.foes.length;const hit=(a,b,damage)=>{
 b.hp+=damage;b.flash=.21;b.grit=Math.max(0,b.grit-damage*.21);
 let n=Math.min(b.n,Math.floor(b.hp/12));b.n-=n;b.hp-=n*12;
 if(!b.red)s.loss+=n;
 if(!b.n&&b.red&&s.caches&&!s.battle){
  s.caches.push({x:b.x,y:b.y,spoils:true});
  if(s.caches.length>40)s.caches.shift()
 }
 fx(a,b,n);
 };
 if(s.swordTarget){
  let victim=s.foes.find(o=>o.id===s.swordTarget);
  if(victim&&s.hero&&dist(s.hero,victim)<=74)hit(s.hero,victim,13);
  delete s.swordTarget
 }
 function target(a,list,r){let best;for(let o of list){let d=dist(a,o);if(d<r&&o.n>0){best=o;r=d}}return best}
 for(let b of s.sites)if(b.k==='tower'&&!b.build&&b.open&&b.staff){
 b.shot-=dt;let e=target(b,s.foes,285);if(e&&b.shot<=0){hit(b,e,(19+2*(s.realm?.ranks[2]||0))*b.lv);b.shot=1.6}}
 for(let a of [...s.army,...s.foes]){
 if(!a.n)continue;
 a.cool-=dt;a.flash=Math.max(0,a.flash-dt);
 let ranged=a.type==='Bows',range=ranged?(s.weather==='Mist'?164:248):76,op=a.red?s.army:s.foes;
 let foe=target(a,op,a.red?365:a.stance==='Advance'?540:a.stance==='Hold'?range:250);
 if(a.grit<21&&!a.red){a.to=keep;a.grit=Math.min(100,a.grit+dt*8)}
 let move=a.to||(foe&&dist(a,foe)>range&&a.stance!=='Hold'?foe:null)||(!foe&&a.red?(a.sentry||keep):null);
 if(move&&dist(a,move)>6)walk(a,move,dt*(a.shape==='Square'?.75:1)*(ranged?36:41)*(s.weather==='Rain'||s.weather==='Snow'?.77:1));
 else if(a.to)a.to=null;
 if(foe&&dist(a,foe)<=range&&a.cool<=0){
 const flank=Math.cos(foe.angle-Math.atan2(a.y-foe.y,a.x-foe.x))<-.25;
 const f=(flank&&foe.shape!=='Square'?1.42:1)*(a.shape==='Line'&&!flank?1.13:1)*(foe.shape==='Line'&&ranged?1.2:1)*(a.shape==='Square'?.87:1)*(foe.stance==='Hold'&&!ranged?.76:1)*(ranged&&dist(a,foe)<86?.43:1)*(a.red?1:(.82+s.mood/285)*(1+.08*(s.realm?.ranks[2]||0)+.1*(a.veteran||0)));
 hit(a,foe,Math.ceil((.85+rand(s)*.32)*a.n*(ranged?1.25:.94)*f));a.cool=ranged?1.85:1.13
 }else if(a.red&&!a.sentry&&!foe&&dist(a,keep)<86&&a.cool<=0){
 s.hall=Math.max(0,s.hall-6);a.cool=1.3;fx(a,keep,0);if(!s.hall)s.over='The high hall has fallen.'
 }
 }
 // Soft collision keeps companies legible when a bottleneck brings them together.
 for(let teams of [s.army,s.foes])for(let i=0;i<teams.length;i++)for(let j=0;j<i;j++){
  let a=teams[i],b=teams[j],d=dist(a,b);
  if(d>=68)continue;
  let v=Math.min(9*dt,(68-d)*.5),dx=d?(a.x-b.x)/d:1,dy=d?(a.y-b.y)/d:0;
  for(let [u,f] of [[a,1],[b,-1]]){
   let x=clamp(u.x+f*v*dx,-W+15,2*W-15),y=clamp(u.y+f*v*dy,-H+25,2*H-15);
   if(!wet(x,y)||bridge(y)){u.x=x;u.y=y}
  }
 }
 s.army=s.army.filter(u=>u.n);s.foes=s.foes.filter(u=>u.n);
 if(s.battle&&prior&&!s.foes.length&&!s.over){s.victory=true;s.seen=false;s.awards.push('The eastern stand')}
 if(prior&&!s.foes.length){s.won++;change(s,{gold:40,gear:6});s.mood=Math.min(100,s.mood+6);log(s,'Ford secured · 40 crowns and 6 arms');check(s)}
}
function step(s,dt,fx=()=>{}){
 if(s.over||s.realm?.ready||s.battle&&s.victory)return;
 s.clock+=dt;s.time+=dt;
 for(let i=s.sites.length-1;i>=0;i--){
  const b=s.sites[i];
  if(b.breaking&&(b.breaking-=dt)<=1e-6)salvage(s,b)
 }
 for(let b of s.sites)if(b.k==='mill'&&!b.build&&b.open&&b.staff)b.wind=((b.wind||0)+dt*(s.weather==='Rain'?.88:.49))%(2*Math.PI);
 for(let b of s.sites)if(b.build&&b.staff){b.build=Math.max(0,b.build-dt);if(!b.build){log(s,plans[b.k][0]+' completed.');assign(s);check(s)}}
 if(s.realm?.field)fieldStep(s,dt);
 const inBattle=s.foes.length>0;
 combat(s,dt,fx);
 if(s.realm&&inBattle&&!s.foes.length)assize(s);
 if(s.realm?.ready||s.over)return;
 if(s.time>=10-1e-9){s.time-=10;s.day++;daily(s)}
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

'use strict';
// A march has four shires. At each spring assize a new commission is drawn.
// Rules are deterministic. All state that affects a decision lives in the save.
const SHIRES=100, YEARS=9, YEAR_DAYS=40;
const marches=['Alder','Black','Wick','Cinder','Glass','Red','Briar','Grey','Ash','Hart','Cold','White','Bramble','Iron','Cross','Dun','Silver','Oak','Wolf','Snow','Fox','Broad','Bright','Gold','Crown'];
const ends=['wick','haven','ford','mere'];
const lands=[
 ['Green Downs','Wet summers. Farms grow two extra grain daily outside winter.', '+2 grain'],
 ['Pine Reach','Valuable fir trees add four timber a day. Mist gathers between them.', '+4 timber'],
 ['Salt Marsh','Frequent rain. Fishers bring two food a day, but wells need maintenance.', '+2 food'],
 ['Copper Hills','Thin soil costs a grain per farm. Quarries bring two extra iron.', '+2 iron'],
 ['Frost Heath','Winters cost three more timber a day. Fur traders pay six extra crowns.', '+6 crowns']
];
const rivals=[
 ['House Harrow','Axes mass at the central bridge.','Their levy advances in deep squares.'],
 ['The Red Kites','Bowmen use the north road.','Bring the fight close to blunt their arrows.'],
 ['Salt Brothers','Companies split between north and south.','Cover the hall or hold two crossings.'],
 ['The Thorn Guard','Veteran troops strike from the south.','Each banner brings two extra soldiers.']
];
function province(i){
 let march=Math.floor(i/4), biome=(i*7+march*4)%lands.length,enemy=(i+Math.floor(i/5))%4;
 let seed=(Math.imul(i+1,1103515245)+134723)>>>0;
 return {i,march,biome,enemy,seed,name:marches[march]+ends[i%4],land:lands[biome][0],rival:rivals[enemy][0]}
}
const traditions=[
 ['Hearth','Each rank adds 1 daily food and 10 storage per good.'],
 ['Craft','Each rank adds 2 daily timber and 1 stone.'],
 ['Banners','Each rank adds 8% troop damage and 2 tower damage.'],
 ['Coin','Each rank adds 2 crowns daily and discounts expeditions by 3.'],
 ['Mercy','Each rank raises weak estates by 1 daily and repairs 1 hall point at peace.']
];
const expeditions=[
 ['Bread convoy',{food:35,wood:15},7,{gold:100,gear:10},'Guilds'],
 ['Supply the watch',{gear:18,iron:12},5,{food:45,stone:30},'Retainers'],
 ['Rebuild the hamlets',{stone:35,gold:30},6,{grain:65,wood:45},'Tenants']
];
// Financial, building and military goals. Amounts are computed when the year opens.
const writs=[
 ['Welcome the settlers','people',48,3,'people housed'],
 ['Raise the tithe barn','stock',105,9,'food held in staffed storage'],
 ['The blade treaty','forge',33,5,'arms held with a working smithy'],
 ['Two bells at dusk','peace',8,2,'days with all estates at 70% or higher'],
 ['Protect the road','caravan',2,0,'expeditions returned this year'],
 ['The bell tower','works',3,1,'upgraded sites'],
 ['Grant an audience','decree',3,0,'petitions resolved this year'],
 ['Mint a new penny','coin',240,30,'crowns in the treasury'],
 ['Fields of rye','wheat',96,9,'grain with two farm tiers'],
 ['The stone oath','stone',100,8,'stone under a sound hall (80%+)'],
 ['A wall of shields','soldiers',26,2,'soldiers in your companies'],
 ['Distant allies','favor',67,2,'average treaty standing'],
 ['Rebuild the road','donate',90,12,'timber delivered to the road'],
 ['The winter tithe','relief',60,8,'food delivered to the poor'],
 ['An iron curtain','defence',2,1,'staffed watchtower tiers'],
 ['A thriving port','guild',2,0,'staffed market tiers at 80% guild loyalty'],
 ['The high charter','charter',1,0,'borough charter (finish the six local goals)']
];
function commission(s){
 let r=s.realm, y=r.seals;
 let index=y===0&&r.i===0?0:y===8?16:(r.i*7+y*5+r.redraw*3)%16;
 if(r.redraw&&index===16)index=5;
 let [title,key,base,per,label]=writs[index],tier=Math.min(5,Math.floor((r.i%4+y)/2)),target=base+per*tier;
 let current=({people:Math.min(beds(s),s.pop),stock:active(s,'store')?s.inv.food:0,forge:active(s,'forge')?s.inv.gear:0,peace:r.peace,caravan:r.returns,works:s.sites.filter(b=>b.lv>=2).length,decree:s.decree-r.start,coin:s.inv.gold,wheat:active(s,'farm')>=2?s.inv.grain:0,stone:s.hall>=80?s.inv.stone:0,soldiers:s.army.reduce((v,a)=>v+a.n,0),favor:Math.floor(r.ties.reduce((a,b)=>a+b)/3),donate:r.wood,relief:r.food,defence:active(s,'tower'),guild:s.estates[1]>=80?active(s,'market'):0,charter:s.stage===tasks.length?1:0})[key];
 return {key,title,label,current,target,done:current>=target}
}
const dilemmas=[
 ['A fever in the lower lanes','Alys asks to turn the inn into a sick ward. The merchants want it kept open.',['Fund a ward',{gold:45},{food:20},0],['Keep trading',{}, {gold:25},1]],
 ['A disputed orchard','The reeve claims the orchard for the hall. Villagers want common grazing.',['Open the gates',{wood:25},{grain:35},0],['Hold it for the watch',{}, {gear:9},2]],
 ['A ship without colours','A salt trader offers iron for winter bread. The guard suspects smuggling.',['Take the cargo',{food:30},{iron:42},1],['Turn the ship away',{}, {stone:12},2]],
 ['Hunters in the royal wood','The forester caught two families hunting hares. The guild wants a fine.',['Grant a pardon',{gold:20},{food:28},0],['Collect the fine',{}, {gold:32},1]],
 ['The broken aqueduct','The guild proposes stone channels. Farmers can make do with timber trenches.',['Set the stones',{stone:40},{gold:80},1],['Use the old ditch',{}, {grain:16},0]],
 ['The last lighthouse','The beacon keeper needs oil. A border patrol asks for the same supplies.',['Light the beacon',{gold:32},{wood:45},1],['Outfit the patrol',{}, {gear:10},2]],
 ['A wedding under truce','A border family seeks safe passage. Our captains insist on an escort.',['Hire the escort',{gear:12},{gold:50},2],['Trust the guests',{}, {food:16},0]],
 ['The armourers’ strike','The smiths demand a share of the levy. Militia volunteers can take their places.',['Pay the guild',{gold:60},{gear:36},1],['Call volunteers',{}, {iron:20},2]],
 ['An early frost','Families ask for firewood. The watch needs timber for new hoardings.',['Supply the cottages',{wood:35},{food:35},0],['Protect the gate',{}, {stone:20},2]],
 ['The abandoned shrine','Refugees offer to till the glebe. Merchants would turn it into a fairground.',['Settle the glebe',{grain:22},{food:46},0],['Host a fair',{}, {gold:40},1]],
 ['The river claim','A rival lord chains the ford. Our bowmen can escort a boat through.',['Break the chain',{gear:20},{gold:78},2],['Pay in kind',{}, {wood:15},1]],
 ['A school for orphans','The abbess offers to teach weaving. The guard offers apprenticeships.',['Stock the looms',{gold:35},{grain:43},0],['Train squires',{}, {gear:12},2]]
];
function openYear(s){
 let r=s.realm;Object.assign(r,{start:s.decree,peace:0,returns:0,redraw:0,wood:0,food:0,signed:false,ready:false,opened:s.day});
 log(s,'Spring assize · '+commission(s).title)
}
function startShire(i=0,level=1,carry){
 let game=newGame(level),p=province(i);
 game.realm={i,seals:0,days:carry?.days||0,score:carry?.score||0,points:carry?.points||0,
  ranks:carry?.ranks.slice()||[0,0,0,0,0],ties:[50,50,50],trip:null,event:-1,history:carry?.history.slice()||[],events:0,finished:false};
 game.seed=p.seed;game.pet=i%petitions.length;
 if(i){
  const R=()=>rand(game);
  for(let b of game.sites)if(b.k==='home')b.skin=1+Math.floor(4*R());
  let swap=game.sites.filter(b=>['home','mill','market','wood'].includes(b.k));
  for(let j=swap.length-1;j>0;j--){let a=swap[j],b=swap[Math.floor(R()*(j+1))];[a.x,b.x]=[b.x,a.x];[a.y,b.y]=[b.y,a.y]}
  change(game,{gold:Math.min(150,i*4),wood:20,gear:10});
 }
 game.log=[];openYear(game);log(game,p.name+' · '+lands[p.biome][1]);assign(game);return game
}
function treaty(s,n,amt){
 let r=s.realm;r.ties[n]=clamp(r.ties[n]+amt,0,100);
 s.estates[n]=clamp(s.estates[n]+Math.floor(amt*.5),0,100)
}
function tripCost(s,i){let c={...expeditions[i][1]};if(c.gold)c.gold-=3*s.realm.ranks[3];return c}
function realmOrder(s,cmd,i){
 let r=s.realm,a=commission(s);
 if(cmd==='send'){
  if(r.trip)return 'The convoy is already on the road.';
  let cost=tripCost(s,i);if(!can(s,cost))return 'Need '+costs(cost);
  change(s,cost,-1);r.trip={index:i,due:s.day+expeditions[i][2]};log(s,expeditions[i][0]+' departed.')
 }else if(cmd==='aid'){
  if(!r.points||r.ranks.some(n=>n<5))return 'Maximize all traditions and earn another seal.';
  r.points--;change(s,{gold:100,food:50,gear:30});s.hall=Math.min(100,s.hall+35);log(s,'Royal stores dispatched.')
 }else if(cmd==='legacy'){
  if(!r.points||r.ranks[i]>=5)return 'Requires an unspent seal and a free rank.';
  r.points--;r.ranks[i]++;log(s,traditions[i][0]+' tradition · Rank '+r.ranks[i])
 }else if(cmd==='event'){
  if(r.event<0)return 'Council adjourned.';
  let [title,pay,reward,group]=dilemmas[r.event][i+2];
  if(!can(s,pay))return 'Need '+costs(pay);
  change(s,pay,-1);change(s,reward);treaty(s,group,12);treaty(s,dilemmas[r.event][3-i][3],-5);
  r.event=-1;r.events++;r.score+=10;log(s,title+' · '+costs(reward))
 }else if(cmd==='redraw'){
  if(r.signed||r.seals===8||r.redraw>=2)return 'No further writs this year.';
  if(s.inv.gold<40)return 'Requires 40 crowns.';
  r.redraw++;s.inv.gold-=40;log(s,'Revised writ · '+commission(s).title)
 }else if(cmd==='deliver'){
  if(r.signed||!['donate','relief'].includes(a.key))return 'No delivery outstanding.';
  let k=a.key==='donate'?'wood':'food',n=Math.min(30,s.inv[k],a.target-a.current);
  if(n<=0)return 'Nothing to deliver.';s.inv[k]-=n;r[k]+=n
 }else if(cmd==='sign'){
  if(r.signed||!a.done)return 'Complete the writ first.';
  r.signed=true;r.score+=100;change(s,{gold:50,food:20});log(s,a.title+' · Writ fulfilled, 50 crowns and 20 food.')
 }else if(cmd==='truce'){
  if(!s.level||r.truce||s.foes.length)return 'Negotiate between raids.';
  if(s.inv.gold<120||r.ties[2]<60)return 'Need 120 crowns and 60 retainers standing.';
  s.inv.gold-=120;treaty(s,2,-20);r.truce=true;log(s,'Safe passage until the next raid.')
 }else return 'Unknown order.';
 check(s);assize(s);return ''
}
function assize(s){
 let r=s.realm;if(s.over||r.finished||r.ready||s.day-r.opened<YEAR_DAYS||!r.signed||s.foes.length||r.field)return;
 r.ready=true;r.seals++;if(r.seals===1||r.seals===5||r.seals===9)r.points++;
 log(s,'Year sealed · '+r.seals+' of '+YEARS+' in '+province(r.i).name);
 if(r.seals===YEARS){
  r.history.push({i:r.i,wins:s.won,folk:s.pop,days:s.day-1,events:r.events});
  if(r.i===SHIRES-1){r.finished=true;s.victory=true;s.seen=false}
 }
}
function nextYear(s){
 let r=s.realm;if(!r?.ready||r.finished)return s;
 if(r.seals===YEARS)return startShire(r.i+1,s.level,r);
 openYear(s);return s
}
function realmDay(s){
 let r=s.realm,p=province(r.i);r.days++;
 if(r.ties.every(n=>n>=70))change(s,{gold:8});
 if(r.ties[0]>=75)change(s,{food:2});if(r.ties[1]>=75)change(s,{gold:5});if(r.ties[2]>=75)change(s,{gear:1});
 for(let i=0;i<3;i++)if(s.estates[i]<70)s.estates[i]=Math.min(70,s.estates[i]+r.ranks[4]);
 if(!s.foes.length)s.hall=Math.min(100,s.hall+r.ranks[4]);
 if(s.estates.every(n=>n>=70))r.peace++;
 if(r.trip&&s.day>=r.trip.due){
  let [n,,,reward]=expeditions[r.trip.index];change(s,reward);treaty(s,(r.trip.index+1)%3,10);
  r.trip=null;r.returns++;r.score+=8;log(s,n+' returned · '+costs(reward))
 }
 if(s.day%10===5){
  if(r.event!==-1){treaty(s,dilemmas[r.event][2][3],-5);s.mood=Math.max(1,s.mood-4)}
  r.event=(r.i*5+Math.floor(s.day/10)*7)%dilemmas.length;
  log(s,'Border council · '+dilemmas[r.event][0])
 }
 if(p.biome===2&&s.day%10===0)change(s,{stone:6},-1);
 if(s.level&&s.day%raidPeriod(s)===0&&!s.foes.some(a=>!a.sentry)){
  if(r.truce){r.truce=false;log(s,'The treaty held. The enemy passed by.')}else raid(s)
 }
 if(s.day-r.opened===40&&!r.signed)log(s,'The assize awaits your writ. Open Realm to fulfil it.')
}
function raidPeriod(s){return s.realm?(s.level===1?20:12):(s.level===1?12:8)}

if(typeof module!=='undefined')Object.assign(module.exports,{startShire,realmOrder,commission,province,assize,nextYear,SHIRES,YEARS,YEAR_DAYS,raidPeriod});

// Field contracts give the levy an offensive objective outside the town.
// They are optional. A company must physically reach the site and hold it.
const fieldOrders=[
 ['The king’s courier','Escort the royal dispatches',{gold:95,gear:8},1],
 ['The abandoned quarry','Recover the masons’ tools',{stone:52,iron:25},1],
 ['The lost grain train','Bring home the stranded carts',{grain:65,food:40},0],
 ['The eastern signal','Relight the watch beacon',{gear:24,gold:50},2],
 ['Sanctuary','Guard the pilgrims’ retreat',{food:50,gold:55},0],
 ['The high road','Break the baron’s toll',{gear:35,iron:14},2]
];
const fieldSites=[[2360,385],[2530,1005],[2340,1570],[2780,325],[2690,1660],[2830,845]];
function availableField(s){
 let r=s.realm,stamp=Math.floor((s.day-1)/10);
 let index=(r.i+stamp*5)%6, loc=(r.i*3+stamp*7+Math.floor(stamp/4))%6;
 let [x,y]=fieldSites[loc];
 return {stamp,index,x,y,ends:s.day+10,hold:0,ambush:false}
}
function takeField(s){
 let r=s.realm;
 if(!r||r.ready||s.over)return 'No field orders available.';
 if(r.field)return 'A contract is already active.';
 if(!s.army.length)return 'First muster a company.';
 let f=availableField(s);
 if(f.stamp===r.lastField)return 'The next contract arrives next season.';
 r.field=f;r.lastField=f.stamp;log(s,'Field order · '+fieldOrders[f.index][0]);return ''
}
function fieldStep(s,dt){
 let r=s.realm,f=r.field;
 if(s.day>=f.ends){s.foes=s.foes.filter(a=>!a.sentry);log(s,'Field order expired. Your troops can return.');r.field=null;return}
 let patrol=s.army.filter(a=>a.n>0&&dist(a,f)<97);
 if(!patrol.length){f.hold=0;return}
 if(!f.ambush&&s.level>0){
  f.ambush=true;
  let guard=company(s,f.index%2?'Axes':'Bows',f.x+120,f.y+10,6+s.level*3+Math.floor(r.i/22),true);
  guard.sentry={x:f.x,y:f.y};s.foes.push(guard);log(s,'Ambush at the marker! Reinforce your company.')
 }
 if(s.foes.some(a=>dist(a,f)<250)){f.hold=0;return}
 f.hold+=dt;
 if(f.hold<6)return;
 let [title,,pay,ally]=fieldOrders[f.index];change(s,pay);treaty(s,ally,12);r.score+=35;
 for(let a of patrol){a.veteran=Math.min(3,(a.veteran||0)+1);a.grit=100}
 r.field=null;r.patrols=(r.patrols||0)+1;
 if(!s.awards.includes('Road warden'))s.awards.push('Road warden');
 log(s,title+' · '+costs(pay)+' · +35 renown')
}
if(typeof module!=='undefined')Object.assign(module.exports,{takeField,availableField,fieldStep});
