"use strict";
// All coordinates are valley units. No frame-rate-dependent production or combat.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const W=3040,H=1940,keep={x:1450,y:914},ford=[430,963,1490,-545,-1350,-1690,2140,2730,3480,-3250,-2550,4400,5320],river=y=>1980+95*Math.sin(y/139)-.19*(y-940),
 wet=(x,y)=>Math.abs(x-river(y))<59, bridge=y=>ford.some(v=>Math.abs(v-y)<29);
const seasons=['Spring','Summer','Autumn','Winter'], difficulties=['Peaceful','Steward','Iron oath'];
const resources={wood:'Timber',stone:'Stone',grain:'Grain',food:'Food',iron:'Iron',gear:'Arms',gold:'Crowns',coal:'Coal',goldore:'Gold ore'};
const costs=c=>Object.entries(c).map(([k,n])=>n+' '+resources[k].toLowerCase()).join(' · ')||'Free';
const town12=typeof module!=='undefined'?require('./towncentres12.js'):null;
const plans={
 home:['Cottage',1,0,{wood:12},'Beds for 6 people. Upgrade for 6 more.'],
 wood:['Woodcutter',5,2,{wood:8},'Fells mature trees within 430 paces; up to 9 timber per tree. Trees regrow after 7–9 days.'],
 farm:['Wheat farm',6,3,{wood:14},'Wheat changes with soil moisture, crop health, weather and season. Build wells to irrigate.'],
 mill:['Mill & oven',7,2,{wood:16,stone:4},'Turns up to 6 grain into 12 food each day.'],
 pit:['Quarry',18,2,{wood:12},'4 stone and 2 iron daily. Mine finite coal or gold veins within 260 paces.'],
 forge:['Smithy',8,2,{wood:18,stone:10},'2 iron and 1 coal or 2 timber make 3 arms; refines gold ore.'],
 store:['Granary',9,1,{wood:14,stone:4},'Adds 120 capacity to each store and cuts spoilage.'],
 market:['Market',10,2,{wood:16,stone:5},'Enables trade and earns 5 crowns daily.'],
 shrine:['Abbey',12,2,{wood:24,stone:15,gold:25},'Raises loyalty through alms and worship.'],
 tower:['Watchtower',11,2,{wood:10,stone:12},'Automatically fires on raiders within 285 paces.'],
 barracks:['Garrison',13,3,{wood:26,stone:14},'Unlocks archers and increases company capacity.'],
 well:['Stone well',19,1,{wood:10,stone:12},'Taps a shared aquifer. Waters nearby farmland, preserves food and raises loyalty.'],
 inn:['Wayfarer inn',20,2,{wood:22,stone:8,gold:12},'Serves 2 food for 8 crowns and +2 loyalty daily.'],
 workshop:['Fletcher workshop',21,2,{wood:16,stone:6},'Converts 2 timber into 1 arm and 3 crowns daily.'],
 towncentre:town12?town12.townCentrePlan12:typeof townCentrePlan12!=='undefined'?townCentrePlan12:['Town centre',22,4,{wood:90,stone:72,gold:150},'Additional seat: 9 companies, 216 soldiers, 36 beds, 60 stock capacity.'],
 hall:['High hall',0,0,{},'The seat of rule. Protect it from raiders.']
};
const rocks=[{x:1590,y:461},{x:725,y:1250},{x:2600,y:790}],woods=[{x:880,y:675},{x:1370,y:1440},{x:695,y:1100},{x:1740,y:630},{x:2470,y:1330},{x:1460,y:385}];
// Preserve all original 3x3 region IDs and world coordinates as the frontier expands.
const borderland={left:-2*W,top:-2*H,right:3*W,bottom:3*H,width:5*W,height:5*H};
const districtCells=[[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1],
 [-2,-2],[-1,-2],[0,-2],[1,-2],[2,-2],[2,-1],[2,0],[2,1],[2,2],[1,2],[0,2],[-1,2],[-2,2],[-2,1],[-2,0],[-2,-1]];
const districtBounds=districtCells.map(([x,y],id)=>({id,left:x*W,top:y*H,right:(x+1)*W,bottom:(y+1)*H}));
function regionId(x,y){
 const i=clamp(Math.floor(x/W),-2,2),j=clamp(Math.floor(y/H),-2,2);
 return districtCells.findIndex(([a,b])=>a===i&&b===j)
}
let additionalPosts=globalThis.thornmereAdditionalPosts;
if(typeof module!=='undefined')try{additionalPosts=require('./points.js').additionalPosts}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
const caves12=typeof cavePosts12!=='undefined'?cavePosts12:typeof module!=='undefined'?require('./terrain12.js').cavePosts12:[];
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
].concat(additionalPosts||[],caves12||[]).map(([name,x,y,pic,story,reward,kind],id)=>({id,name,x,y,pic,story,reward,kind:kind||['camp','lodge','ruin','well','watch','ruin','lodge','chapel','quarry','camp','chapel','well'][id]}));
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
 let s={schema:3,seed:97519,day:1,time:0,level,clock:0,weather:'Clear',pop:36,hall:100,mood:74,tax:1,ration:1,inv:{wood:86,stone:38,grain:30,food:70,iron:8,gear:14,gold:65,coal:0,goldore:0},sites:[],army:[],foes:[],log:[],awards:[],stage:0,pet:0,reply:'',decree:0,loss:0,won:0,raid:0,serial:0,quote:'',victory:false,over:'',seen:false,book:{},delta:{},saved:0,estates:[74,74,74],battle:false};
 for(let [k,x,y] of village)s.sites.push(site(s,k,x,y,0));
 s.army.push(company(s,'Pikes',1750,1005,18,false));log(s,'The road to Thornmere is open. Build cottages before the first frost.');return s
}
// Founding mode is explicit and persists through saves. Existing campaigns
// and the siege retain their original starts.
function foundEstate14(g){
 g.sites=g.sites.filter((b,i)=>i===0||b.k==='wood'||b.k==='home'&&[1,4].includes(i));
 g.army=[];g.foes=[];g.pop=8;g.inv={wood:38,stone:10,grain:6,food:24,iron:0,gear:0,gold:18,coal:0,goldore:0};g.mood=78;g.estates=[78,78,78];
 g.founding14={nextDay:4,arrived:0};g.log=[];g.stage=0;g.awards=[];
 if(g.realm)openYear(g);
 log(g,'A new fief · eight settlers, two cottages, a woodcutter and basic supplies. Prepare housing and food for the next family.');assign(g);return g
}
function foundingCondition14(g){
 if(g.pop>=beds(g))return 'Build housing';
 if(g.mood<60)return 'Raise loyalty to 60%';
 if(g.foes.length)return 'Secure the fief';
 if(g.inv.food<Math.max(9,Math.ceil(g.pop*.24*3)))return 'Store three days of food';
 if(g.inv.wood<4)return 'Stock firewood';
 return ''
}
function foundingArrival14(g){
 const f=g.founding14;if(!f||g.day<f.nextDay)return;
 const reason=foundingCondition14(g);
 if(reason){f.nextDay=g.day+1;if(g.day%3===1)log(g,'Settlers waiting: '+reason+'.');return}
 const n=Math.min(town12?.townCentreArrivals15?.(g)??(typeof townCentreArrivals15==='function'?townCentreArrivals15(g):2),beds(g)-g.pop);if(n<=0)return;
 g.pop+=n;f.arrived+=n;f.nextDay=g.day+3;log(g,n+' settlers arrived · '+beds(g)+' beds available in the fief.');assign(g)
}
function validFounding14(g){const f=g.founding14;return f===undefined||f&&Number.isSafeInteger(f.nextDay)&&f.nextDay>=1&&f.nextDay<=g.day+3&&Number.isSafeInteger(f.arrived)&&f.arrived>=0&&f.arrived<=100000}
function foundingRaid14(g){return !g.founding14||g.day>=(g.level===2?16:24)}
function rand(s){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296}
function site(s,k,x,y,build){return {id:++s.serial,k,x,y,build,lv:1,open:true,staff:plans[k][2],shot:0,skin:k==='home'?1+s.serial%4:plans[k][1]}}
const season=s=>Math.floor((s.day-1)/10)%4, year=s=>Math.floor((s.day-1)/40)+1;
const number=(s,k)=>s.sites.filter(b=>b.k===k&&!b.build).length,active=(s,k)=>s.sites.filter(b=>b.k===k&&!b.build&&b.open&&b.staff===plans[k][2]).reduce((v,b)=>v+b.lv,0);
const beds=s=>s.sites.reduce((a,b)=>a+(b.k==='home'&&!b.build?6*b.lv:0),0)+(town12?town12.townCentreBeds12(s):typeof townCentreBeds12==='function'?townCentreBeds12(s):0),cap=s=>110+120*active(s,'store')+(s.realm?.ranks[0]||0)*10+(town12?town12.townCentreStorage12(s):typeof townCentreStorage12==='function'?townCentreStorage12(s):0);
const workers=s=>Math.max(0,Math.floor(s.pop*.68)-s.army.reduce((v,m)=>v+Math.ceil(m.n/5),0)),
 spare=s=>workers(s)-s.sites.reduce((v,b)=>v+(b.build?1:b.staff),0)-(typeof wildLabor==='function'?wildLabor(s):0);
const can=(s,c)=>Object.entries(c).every(([k,v])=>s.inv[k]>=v);
function change(s,c,f=1){for(let k in c){
 const ceiling=k==='gold'?99999:cap(s),old=s.inv[k]??0,delta=c[k]*f;
 // Physical stocks survive staffing and capacity loss; only new gains are capped.
 s.inv[k]=Math.max(0,Math.min(s.inventory19?Math.max(old,ceiling):ceiling,old+delta))
}}
function log(s,t){s.log.unshift({d:s.day,t});s.log.length=Math.min(s.log.length,45)}
function assign(s){
 if(typeof assignNPCWorkers==='function'&&assignNPCWorkers(s))return;
 let a=workers(s);for(let b of s.sites)if(b.build){b.staff=0;if(a>0){b.staff=1;a--}}
 for(let b of s.sites)if(!b.build){const need=plans[b.k][2];b.staff=(b.open&&need<=a)?need:0;a-=b.staff}
}
function blocked(s,k,x,y,rot=0){
 if(x<borderland.left+90||x>borderland.right-90||y<borderland.top+95||y>borderland.bottom-80)return 'Outside the fief';
 if(Math.abs(x-river(y))<116)return 'Keep the riverbank clear';
 if(rocks.some(p=>dist(p,{x,y})<62))return 'Place beside the outcrop';
 if(k==='towncentre'){const why=town12?town12.townCentreBlock12(s,x,y):typeof townCentreBlock12==='function'?townCentreBlock12(s,x,y):'';if(why)return why}
 if(s.sites.some(p=>Math.hypot(p.x-x,(p.y-y)*1.3)<(p.k==='towncentre'||k==='towncentre'?150:p.k==='hall'?140:108)))return 'Another plot is too close';
 if(farPosts.some(p=>dist(p,{x,y})<124))return 'Keep the waystation open';
 const camps=s.camps||[];
 if(camps.some(p=>dist(p,{x,y})<(p.state==='captured'?105:210)))return 'Keep the encampment clear';
 if(s.forts?.some(f=>wallGap({x,y},f)<46))return 'Keep fortifications clear';
 if(typeof roadPlotOverlap17==='function'?roadPlotOverlap17(s,{k,x,y,rot,lv:1}):typeof roadClear12==='function'&&roadClear12(s,x,y,49))return 'Keep the built road clear';
 if(s.hero&&dist(s.hero,{x,y})<77)return 'Move your lord off this plot';
 if(!s.sites.some(p=>!p.build&&dist(p,{x,y})<445)&&!farPosts.some(p=>s.hero?.visited.includes(p.id)&&dist(p,{x,y})<445)&&!camps.some(p=>p.state==='captured'&&dist(p,{x,y})<520))return 'Build near a settlement, claimed camp or waystation';
 if(!can(s,plans[k][3]))return 'Need '+costs(plans[k][3]);
 if(spare(s)<1)return 'Free a worker in the ledger';return ''
}
// Quarter turns are encoded as 0-3 and retained in saves and co-op state.
function plotTurn13(b){return Number.isInteger(b?.rot)&&b.rot>=0&&b.rot<4?b.rot:0}
function plotBounds13(b){
 const w=(b.k==='hall'||b.k==='towncentre'?78:b.k==='shrine'?61:b.k==='tower'?30:b.k==='mill'?34:39)*(b.lv>1?1.14:1),h=w*.46;
 return plotTurn13(b)%2?[h,w]:[w,h]
}
function plotOffset13(b,x,y){
 const turn=plotTurn13(b),a=[1,0,-1,0][turn],c=[0,1,0,-1][turn];
 return {x:b.x+x*a-y*c,y:b.y+x*c+y*a}
}
function plotPlan13(k,a,b,rot=0,multi=false){
 if(!multi)return [{x:b.x,y:b.y,rot}];
 const spacing=k==='towncentre'?176:128,dx=b.x-a.x,dy=b.y-a.y;
 let cols=Math.min(4,Math.round(Math.abs(dx)/spacing)+1),rows=Math.min(4,Math.round(Math.abs(dy)/spacing)+1);
 const result=[];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)result.push({x:a.x+i*spacing*(dx<0?-1:1),y:a.y+j*spacing*(dy<0?-1:1),rot});
 return result
}
function rotationConflict13(s,k,x,y,rot){
 const [w,h]=plotBounds13({k,rot,lv:1});
 return s.sites.some(b=>{
  if(!rot&&!plotTurn13(b))return false;
  const [a,c]=plotBounds13(b);return Math.abs(x-b.x)<w+a+8&&Math.abs(y-b.y)<h+c+8
 })
}
function quotePlots13(s,k,points){
 if(!Array.isArray(points)||!points.length||points.length>16||k==='hall'||!Object.prototype.hasOwnProperty.call(plans,k))return {error:'Invalid building batch.'};
 const price={};for(const [r,c] of Object.entries(plans[k][3]))price[r]=c*points.length;
 if(!can(s,price))return {error:'Need '+costs(price),price};
 if(spare(s)<points.length)return {error:'Need '+points.length+' free workers',price};
 // Dry-run on copied stocks and plot records. No resources, serials, staff,
 // orders or saved state are changed if even one plot is invalid.
 const copy={...s,sites:s.sites.map(b=>({...b})),inv:{...s.inv},npcOrders:s.npcOrders&&{...s.npcOrders},npcWildOrders:s.npcWildOrders&&{...s.npcWildOrders}};
 for(let i=0;i<points.length;i++){
  const p=points[i];
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isInteger(p.rot)||p.rot<0||p.rot>3)return {error:'Invalid building location or rotation.',price};
  const why=build(copy,k,p.x,p.y,p.rot);
  if(why)return {error:'Plot '+(i+1)+' · '+why,price}
 }
 return {error:'',price}
}
function buildBatch13(s,k,points){
 const q=quotePlots13(s,k,points);if(q.error)return q.error;
 for(const p of points){const why=build(s,k,p.x,p.y,p.rot);if(why)throw Error('Preflight mismatch: '+why)}
 return ''
}
function build(s,k,x,y,rot=0){
 if(!Number.isInteger(rot)||rot<0||rot>3)return 'Invalid building rotation';
 let why=blocked(s,k,x,y,rot);if(why)return why;
 if(rotationConflict13(s,k,x,y,rot))return 'Rotated footprint overlaps another building';
 change(s,plans[k][3],-1);let b=site(s,k,x,y,k==='home'?3.2:k==='towncentre'?10:5.5);if(rot)b.rot=rot;s.sites.push(b);if(s.remains)s.remains=s.remains.filter(o=>dist(o,b)>75);assign(s);return ''
}
function upgrade(s,b){
 const q=typeof buildingUpgradeQuote==='function'?buildingUpgradeQuote(s,b):typeof module!=='undefined'?require('./upgrade12.js').buildingUpgradeQuote(s,b):null;
 if(q){if(q.error)return q.error;change(s,q.price,-1);b.lv=q.next;if(b.k==='home')b.skin=3;log(s,plans[b.k][0]+' upgraded to Tier '+b.lv+'.');return ''}
 if(b.lv>1||b.k==='hall'||b.build||b.breaking)return 'Already at its limit';
 if(!can(s,{wood:14,stone:8,gold:12}))return 'Need 14 timber, 8 stone and 12 crowns';
 change(s,{wood:14,stone:8,gold:12},-1);b.lv++;if(b.k==='home')b.skin=3;log(s,plans[b.k][0]+' upgraded.');return ''
}
function price(s,k){return ({wood:7,grain:5,food:10,stone:9,iron:15,gear:23,coal:12,goldore:18})[k]+((s.day*3+k.length)%5)+(k==='food'&&season(s)===3?6:0)}
function trade(s,k,buy){
 if(k==='gold'||!Object.prototype.hasOwnProperty.call(resources,k))return 'Invalid commodity';
 if(s.inv[k]===undefined)s.inv[k]=0;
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
 const v=s.inv;v.coal??=0;v.goldore??=0;const before={...v},q=season(s);assign(s);
 const weather=rand(s);s.weather=q===3?(weather<.6?'Snow':'Frost'):weather<.25?'Rain':weather<.37?'Mist':'Clear';
 const biome=s.realm?province(s.realm.i).biome:-1;
 if(q!==3&&biome===1&&weather>.76)s.weather='Mist';
 if(q!==3&&(biome===2||biome===0&&q===1)&&weather<.52)s.weather='Rain';
 if(typeof ecologyDawn22==='function')ecologyDawn22(s);
 const near=(b,a,r)=>a.some(o=>dist(o,b)<r);
 if(typeof forestryDawn22==='function')forestryDawn22(s);
 let gain={wood:2,stone:0,grain:0,iron:0,food:3,gold:0};
 for(let b of s.sites)if(!b.build&&b.staff&&b.open){
 let k=b.k,l=b.lv;
 if(k==='wood')gain.wood+=typeof forestryYield22==='function'?forestryYield22(s,b):l*(near(b,woods,290)?9:6);
 if(k==='pit'){gain.stone+=l*(near(b,rocks,260)?6:4);gain.iron+=2*l;if(typeof oreExtract22==='function')oreExtract22(s,b,gain,cap(s))}
 if(k==='farm')gain.grain+=typeof ecologyYield22==='function'?ecologyYield22(s,b):l*([6,9,12,0][q]+(s.weather==='Rain'&&q!==2?1:0));
 if(k==='market')gain.gold+=5*l;
 }
 if(s.realm){
  let [hearth,craft,,coin]=s.realm.ranks;
  gain.food+=hearth+(biome===2?2:0);gain.wood+=2*craft+(biome===1?4:0);
  gain.stone+=craft;gain.gold+=2*coin+(biome===4?6:0);
  if(biome===3)gain.iron+=2*active(s,'pit');
  if(q!==3)gain.grain+=(biome===0?2:biome===3?-1:0)*active(s,'farm')
 }
 if(s.camps)campDaily(s);
 if(typeof roadDaily12==='function')gain.gold+=roadDaily12(s);
 change(s,gain);
 let grain=Math.min(active(s,'mill')*6,v.grain,Math.floor((cap(s)-v.food)/2));
 if(grain>0){v.grain-=grain;change(s,{food:grain*2})}
 let batches=Math.min(active(s,'forge'),Math.floor(v.iron/2),Math.floor(v.wood/2)+v.coal,Math.max(0,Math.floor((cap(s)-v.gear)/3)));
 if(batches>0){const coal=Math.min(v.coal,batches);v.iron-=batches*2;v.coal-=coal;v.wood-=(batches-coal)*2;change(s,{gear:batches*3})}
 if(typeof oreSmelt22==='function')oreSmelt22(s,active(s,'forge'),cap(s));
 const craft=Math.min(active(s,'workshop'),Math.floor(v.wood/2),cap(s)-v.gear);
 if(craft>0){change(s,{wood:-2*craft,gear:craft,gold:3*craft})}
 const inns=Math.min(active(s,'inn'),Math.floor(v.food/2));
 if(inns>0){change(s,{food:-2*inns,gold:8*inns})}
 const cleanWater=typeof ecologyWell22==='function'?s.sites.filter(b=>b.k==='well'&&!b.build&&!b.breaking&&b.open&&b.staff&&ecologyWell22(s,b).delivered>0).reduce((n,b)=>n+b.lv,0):active(s,'well');
 const need=Math.ceil(s.pop*[.16,.24,.31][s.ration])+s.army.length,fire=Math.ceil(s.pop/(q===3?7:30))+(q===3&&biome===4?3:0),hungry=v.food<need,heatCoal=Math.min(v.coal,Math.floor(fire/3)+(v.wood<fire%3?1:0)),fireWood=Math.max(0,fire-3*heatCoal),cold=v.wood<fireWood;
 v.food=Math.max(0,v.food-need-(active(s,'store')?0:Math.max(0,Math.floor(v.food/40)-2*cleanWater)));v.wood=Math.max(0,v.wood-fireWood);v.coal-=heatCoal;
 if(active(s,'market')&&s.book.food&&v.food<45)trade(s,'food',true);
 if(active(s,'market')&&s.book.wood&&v.wood>75)trade(s,'wood',false);
 v.gold=Math.max(0,v.gold+Math.floor(s.pop*s.tax/8)-s.army.length*2);
 const crowd=s.pop>beds(s),bad=hungry||cold||crowd;
 // Peasant families, guilds and retainers respond to separate conditions.
 const votes=[(s.ration-1)*3+(hungry?-9:1)+(cold?-4:0)+(crowd?-7:0),
 (1-s.tax)*4+(active(s,'market')?1:-4)+(v.wood<12?-3:0),
 (s.hall<60?-7:1)+(v.gold?0:-8)+(s.foes.length?-3:0)];
 for(let i=0;i<3;i++)s.estates[i]=clamp(s.estates[i]+votes[i]+Math.min(3,active(s,'shrine')),0,100);
 if(s.estates[1]<35)v.gold=Math.max(0,v.gold-5);
 if(s.estates[0]<35)v.grain=Math.max(0,v.grain-3);
 if(s.estates[2]<35)for(let a of s.army)a.grit=Math.max(0,a.grit-6);
 const dissent=s.estates.filter(n=>n<35).length;
 
 s.mood=clamp(s.mood-dissent*2+([2,0,-4][s.tax]+[-3,0,2][s.ration]+Math.min(6,active(s,'shrine')*2)+Math.min(3,cleanWater)+Math.min(6,inns*2)+(bad?0:1)-(hungry?13:0)-(cold?8:0)-(crowd?7:0)-(v.gold===0?4:0)),0,100);
 if(bad||s.mood<30){s.pop=Math.max(0,s.pop-2);log(s,(hungry?'Hunger':cold?'Lack of fuel':crowd?'Overcrowding':'Unrest')+' drove two villagers away.')}
 else if(s.founding14)foundingArrival14(s);
 else if(s.mood>=60&&s.pop<beds(s)&&s.day%2===0){s.pop+=Math.min(Math.max(3,town12?.townCentreArrivals15?.(s)??(typeof townCentreArrivals15==='function'?townCentreArrivals15(s):3)),beds(s)-s.pop);log(s,'New tenants moved into the valley.')}
 if(!s.battle&&s.day%6===1&&s.pet<0)s.pet=s.decree%petitions.length;
 if(s.realm)realmDay(s);else if(s.level>0&&foundingRaid14(s)&&s.day%([0,12,8][s.level])===0)raid(s);
 if(s.pop<6||!s.mood)s.over='The last households abandoned Thornmere.';
 if(typeof progressDawn12==='function')progressDawn12(s);
 if(typeof economyDawn15==='function')economyDawn15(s);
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
function muster(s,type,id=0,count=1){
 if(![1,3,5].includes(count))return 'Choose 1, 3 or 5 companies.';
 if(id){const fn=town12?.townCentreMuster12||(typeof townCentreMuster12==='function'?townCentreMuster12:null);return fn?fn(s,type,id,{company,rand,assign,change,spare,log,validSpawn:(g,p,b)=>p.y>borderland.bottom-30||p.y<borderland.top+30||p.x<borderland.left+30||p.x>borderland.right-30||wet(p.x,p.y)||g.sites.some(q=>q!==b&&dist(q,p)<55)?{x:b.x,y:b.y}:p},count):'Town centre unavailable.'}
 if(!['Pikes','Bows','Axes'].includes(type))return 'Invalid company type.';
 if(s.army.filter(a=>!a.centre).length+count>Math.min(8,2+active(s,'barracks')*2))return 'Staff a garrison for more companies';
 if(type==='Bows'&&!active(s,'barracks'))return 'Archers need a staffed garrison';
 const c={gear:15*count,gold:25*count,food:8*count};if(!can(s,c))return 'Need '+costs(c);if(spare(s)<3*count)return 'Free '+3*count+' workers';
 change(s,c,-1);for(let i=0;i<count;i++)s.army.push(company(s,type,1500+rand(s)*230,945+rand(s)*160,15,false));assign(s);log(s,count+' '+type+' '+(count===1?'company':'companies')+' mustered at the hall.');return ''
}
// The Bell Siege. All placements, raids, fuses and repairs live in the save.
const works={
 wall:{name:'Oak palisade',hp:132,price:{wood:5},time:2.4,desc:'A 64-pace barricade. Drag to link sections.'},
 gate:{name:'Guard gate',hp:190,price:{wood:8,stone:4},time:3.3,desc:'Click once built to open or bar the road.'},
 bell:{name:'Lure bell',hp:90,price:{wood:9,iron:2},time:3.8,desc:'Ring to draw nearby bands for 12 seconds. Recharges in 30.'},
 keg:{name:'Powder cask',hp:15,price:{wood:3,gold:5},time:1.4,desc:'Click to light. Catches fire near raiders or another blast.'},
 stonewall:{name:'Stone rampart',hp:286,price:{wood:3,stone:9},time:4.5,desc:'A reinforced 64-pace barrier. Drag sections to seal roads.'},
 stakes:{name:'Cheval-de-frise',hp:88,price:{wood:4},time:1.85,desc:'Pointed stake barrier. Damages approaching raiders every 2.3 seconds.'},
 ballista:{name:'Siege ballista',hp:114,price:{wood:16,stone:4,gear:4,gold:12},time:5.1,desc:'Heavy repeating bolts strike enemy companies within 430 paces.'}
};
function defence(s){return s.forts||(s.forts=[])}
function wallLocal14(f){
 const wide=['wall','gate','stonewall','stakes'].includes(f.kind);
 return wide?[32,6]:f.kind==='bell'?[10,10]:f.kind==='ballista'?[14,14]:[6,6]
}
function wallYaw14(f){return Number.isFinite(f.yaw14)?f.yaw14:f.cross?Math.PI*.5:0}
function wallSize(f){
 const [w,h]=wallLocal14(f),a=wallYaw14(f),c=Math.abs(Math.cos(a)),d=Math.abs(Math.sin(a));
 return [w*c+h*d,w*d+h*c]
}
function wallGap(p,f){
 const [w,h]=wallLocal14(f),a=wallYaw14(f),c=Math.cos(a),d=Math.sin(a),dx=p.x-f.x,dy=p.y-f.y;
 return Math.hypot(Math.max(0,Math.abs(dx*c+dy*d)-w),Math.max(0,Math.abs(-dx*d+dy*c)-h))
}
function wallOverlap14(a,b){
 const [w,h]=wallLocal14(a),[W,H]=wallLocal14(b),A=wallYaw14(a),B=wallYaw14(b),dx=b.x-a.x,dy=b.y-a.y;
 // Separating axes for oriented footprints. A shallow joint between the
 // ends of consecutive sections is legal; stacked/interpenetrating walls are not.
 for(const t of [A,A+Math.PI*.5,B,B+Math.PI*.5]){
  const width=w*Math.abs(Math.cos(A-t))+h*Math.abs(Math.sin(A-t))+W*Math.abs(Math.cos(B-t))+H*Math.abs(Math.sin(B-t));
  if(width-Math.abs(dx*Math.cos(t)+dy*Math.sin(t))<=5.5)return false
 }
 return true
}
function fortPlan14(kind,a,b,cross=false,control=null,angle=null){
 const wide=['wall','stonewall','stakes'].includes(kind),gate=kind==='gate',dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
 const yaw=(x,y)=>Math.atan2(y,x),make=(x,y,t)=>({kind,x,y,cross:Math.abs(Math.sin(t))>Math.abs(Math.cos(t)),yaw14:t});
 if(!wide&&!gate)return fortLine(kind,a,b,cross);
 if(d<14)return [make(b.x,b.y,Number.isFinite(angle)?angle:cross?Math.PI*.5:0)];
 if(gate)return [make((a.x+b.x)/2,(a.y+b.y)/2,yaw(dx,dy))];
 const r={x:a.x,y:a.y,x2:b.x,y2:b.y,...(control?{cx:control.x,cy:control.y}:{})};
 const roadApi=typeof module!=='undefined'?require('./roads12.js'):null;
 const at=f=>{if(roadApi)return roadApi.roadAt14(r,f);if(typeof roadAt14==='function')return roadAt14(r,f);const u=1-f;return control?{x:u*u*a.x+2*u*f*control.x+f*f*b.x,y:u*u*a.y+2*u*f*control.y+f*f*b.y,dx:2*(u*(control.x-a.x)+f*(b.x-control.x)),dy:2*(u*(control.y-a.y)+f*(b.y-control.y))}:{x:a.x+f*dx,y:a.y+f*dy,dx,dy}};
 let len=roadApi?roadApi.roadLength12(r):typeof roadLength12==='function'?roadLength12(r):d;
 if(control&&!roadApi&&typeof roadLength12!=='function'){len=0;let last=at(0);for(let i=1;i<=32;i++){const q=at(i/32);len+=Math.hypot(q.x-last.x,q.y-last.y);last=q}}
 if(len>700)return []; // Consistent size/cost/quotas across host and guest.
 const n=Math.min(12,1+Math.floor(len/62));
 const parts=[];for(let i=0;i<n;i++){const u=Math.min(1,i*62/(len||1)),q=at(u);parts.push(make(q.x,q.y,yaw(q.dx,q.dy)))}
 return parts
}
function fortLine(kind,a,b,cross=false){
 if(!['wall','stonewall','stakes'].includes(kind))return [{x:a.x,y:a.y,kind,cross}];
 const dx=b.x-a.x,dy=b.y-a.y;
 if(Math.hypot(dx,dy)>14)cross=Math.abs(dy)>Math.abs(dx);
 const v=cross?dy:dx;
 return Array.from({length:Math.min(12,1+Math.floor(Math.abs(v)/64))},(_,i)=>({
  kind,cross,x:a.x+(cross?0:64*i*Math.sign(v)),y:a.y+(cross?64*i*Math.sign(v):0)
 }))
}
function quoteWorks(s,parts){
 const placed=s.forts||[];
 if(!parts.length)return 'Draw a shorter wall run (maximum 700 paces)';
 if(parts.length>12||placed.length+parts.length>160)return 'Limit of 160 defences';
 let price={};const pending=[];
 for(let f of parts){
  const {x,y,kind}=f;
  if(f.yaw14!==undefined&&(!Number.isFinite(f.yaw14)||Math.abs(f.yaw14)>Math.PI))return 'Invalid wall angle';
  if(!Object.prototype.hasOwnProperty.call(works,kind)||!Number.isFinite(x)||!Number.isFinite(y)||x<borderland.left+40||x>borderland.right-40||y<borderland.top+40||y>borderland.bottom-40)return 'Outside the valley';
  let [w,h]=wallSize(f);
  if(Math.abs(x-river(y))<64+w+h*.45)return 'Keep the river crossing clear';
  if(s.sites.some(b=>wallGap(b,f)<(b.k==='hall'?67:37))||rocks.some(b=>wallGap(b,f)<38)||farPosts.some(b=>wallGap(b,f)<40)||(s.camps||[]).some(b=>wallGap(b,f)<(b.state==='captured'?64:140)))return 'A structure or outcrop blocks this spot';
  if(!s.sites.some(b=>!b.build&&dist(b,f)<520)&&!farPosts.some(b=>s.hero?.visited.includes(b.id)&&dist(f,b)<440)&&!(s.camps||[]).some(b=>b.state==='captured'&&dist(f,b)<520))return 'Stay near a settlement';
  if(s.hero&&wallGap(s.hero,f)<11||s.foes.some(u=>wallGap(u,f)<39))return 'Leave space around people';
  const overlaps=o=>f.yaw14!==undefined||o.yaw14!==undefined?wallOverlap14(f,o):(()=>{const [a,b]=wallSize(o);return Math.abs(x-o.x)<a+w-1&&Math.abs(y-o.y)<b+h-1})()
  if(placed.some(overlaps)||pending.some(overlaps))return 'Defences overlap';
  pending.push(f);
  for(let [k,v] of Object.entries(works[kind].price))price[k]=(price[k]||0)+v
 }
 return can(s,price)?'':'Need '+costs(price)
}
function erect(s,parts){
 let why=quoteWorks(s,parts);if(why)return why;
 defence(s);
 for(let p of parts){
  const def=works[p.kind];change(s,def.price,-1);
  s.forts.push({kind:p.kind,x:p.x,y:p.y,cross:!!p.cross,...(Number.isFinite(p.yaw14)?{yaw14:p.yaw14}:{}),id:++s.serial,hp:def.hp,build:def.time,open:false,ring:0,cool:0,fuse:0})
 }
 return ''
}
function operate(s,f,action){
 if(!s.forts?.includes(f)||f.build)return 'Finish construction first';
 if(f.fuse)return 'Fuse already lit';
 if(action==='repair'){
  if(f.hp===works[f.kind].hp)return 'Already sound';
  if(s.inv.wood<3)return 'Need 3 timber';
  s.inv.wood-=3;f.hp=works[f.kind].hp;return ''
 }
 if(action==='salvage'){
  s.forts.splice(s.forts.indexOf(f),1);change(s,{wood:Math.floor(works[f.kind].price.wood/2)});return ''
 }
 if(f.kind==='gate')f.open=!f.open;
 if(f.kind==='bell'){
  if(f.cool>0)return 'Bell resting · '+Math.ceil(f.cool)+' seconds';
  for(let o of s.forts)o.ring=0;
  f.ring=12;f.cool=30;
  for(let a of s.foes)if(!a.sentry&&dist(a,f)<680)a.decoy=f.id
 }
 if(f.kind==='keg')f.fuse=1;
 return ''
}
function siegeStep(s,dt,hit,fx){
 if(!s.forts?.length)return;
 const event=(f,k)=>fx({...f,event:k},null,0);
 let blasted=false;
 for(let f of s.forts){
  if(f.hp<=0)continue;
  if(f.build){
   const old=f.build;f.build=Math.max(0,f.build-dt);
   if(Math.floor(old*2)!==Math.floor(f.build*2))event(f,'hammer');
   continue
  }
  f.cool=Math.max(0,f.cool-dt);f.ring=Math.max(0,f.ring-dt);
  if(f.ring>0){
   for(let a of s.foes)if(!a.sentry&&dist(a,f)<680)a.decoy=f.id;
   if(Math.floor(f.ring/4)!==Math.floor((f.ring+dt)/4))event(f,'peal')
  }
  if(f.kind==='stakes'&&f.cool<=0){
   const enemy=s.foes.find(a=>a.n&&wallGap(a,f)<35);
   if(enemy){hit(f,enemy,18);f.cool=2.3}
  }
  if(f.kind==='ballista'&&f.cool<=0){
   let enemy=null,d=s.weather==='Mist'?290:430;
   for(let a of s.foes){if(a.n&&dist(a,f)<d){enemy=a;d=dist(a,f)}}
   if(enemy){f.angle=Math.atan2(enemy.y-f.y,enemy.x-f.x);hit(f,enemy,43);f.cool=4.2}
  }
  if(f.kind!=='keg')continue;
  if(!f.fuse&&s.foes.some(a=>a.n&&dist(a,f)<50))f.fuse=.72;
  if(!f.fuse||(f.fuse-=dt)>0)continue;
  blasted=true;f.hp=0;event(f,'blast');
  if(!s.scars)s.scars=[];
  s.scars.push({x:f.x,y:f.y});if(s.scars.length>80)s.scars.shift();
  for(let u of [...s.army,...s.foes]){
   let d=dist(u,f);if(!u.n||d>=128)continue;
   let power=1-d/128;
   hit(f,u,Math.ceil(power*(u.red?168:65)));
   let dir=Math.atan2(u.y-f.y,u.x-f.x);
   u.impulse={x:Math.cos(dir)*power*225,y:Math.sin(dir)*power*225}
  }
  for(let o of s.forts)if(o!==f&&o.hp>0){
   const gap=wallGap(f,o);if(gap>=110)continue;
   if(o.kind==='keg'){o.build=0;o.fuse=Math.min(o.fuse||1,.235)}
   else{o.hp-=Math.ceil(96*(1-gap/110));if(o.hp<=0){event(o,'break');if(typeof physics14!=='undefined')ruinGround(s,o)}}
  }
 }
 if(blasted)s.forts=s.forts.filter(f=>f.hp>0)
}
function siegeOrder(s,a,dt,fx){
 let obstacle=null,d=Infinity,decoy=null;
 for(let f of s.forts){
  if(f.build||f.hp<=0||f.open||f.kind==='keg')continue;
  if(a.decoy===f.id&&f.ring>0)decoy=f;
  let gap=wallGap(a,f);
  if(gap<d&&gap<30){obstacle=f;d=gap}
 }
 if(obstacle&&a.cool<=0){
  obstacle.hp-=6+Math.ceil(a.n*.76);a.cool=1.21;a.angle=Math.atan2(obstacle.y-a.y,obstacle.x-a.x);
  fx(a,obstacle,0);
  if(obstacle.hp<=0){
   fx({...obstacle,event:'break'},null,0);if(typeof physics14!=='undefined')ruinGround(s,obstacle);s.forts.splice(s.forts.indexOf(obstacle),1)
  }
 }
 return {obstacle,decoy}
}
const bearings=['North','East','South','West'];
function fronts(s){
 // Separate stream keeps raid planning independent of weather and damage.
 let x=(s.warSeed??(s.seed^0x51ac))>>>0;
 const next=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};
 let list=[0,1,2,3];
 for(let j=3;j>0;j--){let k=Math.floor(next()*(j+1));[list[j],list[k]]=[list[k],list[j]]}
 if(list[0]===s.lastFront)list.push(list.shift());
 s.warSeed=x;s.lastFront=list[0];return list
}
function placeRaid(s,units){
 let order=fronts(s),count=Math.min(units.length,s.battle?3:1+Number(units.length>=3)+Number(units.length>=6));
 const sizes=order.map((_,i)=>i<count?Math.ceil((units.length-i)/count):0);
 units.forEach((a,i)=>{
  let group=i%count,side=order[group],ang=(side-1)*Math.PI*.5;
  let j=Math.floor(i/count),offset=(j-(sizes[group]-1)/2)*93;
  const radius=(s.battle?[590,965,580,720]:[880,1120,880,1090])[side]+(a.type==='Bows'?87:0)+((s.warSeed>>>(i*3))%61);
  a.x=keep.x+Math.cos(ang)*radius-Math.sin(ang)*offset;
  a.y=keep.y+Math.sin(ang)*radius+Math.cos(ang)*offset;
  a.angle=ang>0?ang-Math.PI:ang+Math.PI;a.front=side
 });
 s.fronts=order.slice(0,count);
 return s.fronts.map(n=>bearings[n]).join(' · ')
}
function raid(s){
 s.raid++;const before=s.foes.length;
 if(s.realm){
  const r=s.realm,p=province(r.i),hard=s.level===2,kind=p.enemy;
  let n=1+Math.min(4,Math.floor((s.raid-1)/4))+Number(hard)+Math.floor(p.march/12);
  for(let j=0;j<n;j++){
   let bow=kind===1?j%2===0:j%4===3;
   let strength=11+Math.min(7,r.seals)+(hard?4:0)+(kind===3?2:0)+Math.floor(p.march/6);
   let unit=company(s,bow?'Bows':'Axes',0,0,strength,true);
   if(kind===0)unit.shape='Square';
   s.foes.push(unit)
  }
  log(s,p.rival+' · '+placeRaid(s,s.foes.slice(before))+' · '+n+' banners');if(typeof tactics17!=='undefined')tactics17.stage(s,s.foes.slice(before));return
 }
 const count=Math.min(8,1+Math.floor(s.raid*.72)+(s.level===2?1:0));
 for(let j=0;j<count;j++)s.foes.push(company(s,j%3===2?'Bows':'Axes',0,0,Math.min(32,12+s.raid*2+(s.level===2?3:0)),true));
 log(s,'Raid '+s.raid+' · '+placeRaid(s,s.foes.slice(before)));if(typeof tactics17!=='undefined')tactics17.stage(s,s.foes.slice(before))
}
function walk(a,b,step,query){
 let tgt=b;const east=a.x>river(a.y),other=b.x>river(b.y);
 if(east!==other||wet(a.x,a.y)){
   let y=ford.reduce((p,t)=>Math.abs(a.y-t)<Math.abs(a.y-p)?t:p),x=river(y),dir=other?1:-1;
   if(wet(a.x,a.y)||bridge(a.y))tgt={x:x+dir*95,y};
   else tgt={x:x-dir*95,y}
 }
 const d=dist(tgt,a);if(d<.01)return;
 let k=Math.min(1,step/d),x=a.x+k*(tgt.x-a.x),y=a.y+k*(tgt.y-a.y);
 if(wet(x,y)&&!bridge(y)){x=river(y)+(east?62:-62)}
 const px=a.x,py=a.y;
 if(query&&typeof physics14!=='undefined'){physics14.steer(query,a,tgt,x-px,y-py,6);if(wet(a.x,a.y)&&!bridge(a.y)){a.x=river(a.y)+(east?62:-62)}}
 else{a.x=x;a.y=y}
 if(Math.hypot(a.x-px,a.y-py)>.001)a.angle=Math.atan2(a.y-py,a.x-px)
}
function dismantle(s,b){
 if(!s.sites.includes(b)||b.k==='hall'||b.build||b.breaking||b.k==='towncentre'&&s.army.some(a=>a.centre===b.id))return false;
 b.breaking=2.4;return true
}
function ruinGround(s,b){
 if(!s.remains)s.remains=[];
 s.remains.push({x:b.x,y:b.y,born:s.clock,...(b.kind?{kind:b.kind,cross:!!b.cross}:{})});if(s.remains.length>60)s.remains.shift()
}
function salvage(s,b){
 if(s.inventory19&&typeof inventory19!=='undefined')inventory19.spill(s,b);
 ruinGround(s,b);
 s.sites.splice(s.sites.indexOf(b),1);assign(s);
 const recovered=Math.floor(plans[b.k][3].wood/2);
 for(const k of Object.keys(resources))change(s,{[k]:k==='wood'?recovered:0});
 log(s,plans[b.k][0]+' dismantled · '+recovered+' timber')
}
function combat(s,dt,fx){
 let prior=s.camps?s.foes.filter(a=>a.campRaid===undefined).length:s.foes.length;const hit=(a,b,damage,meta)=>{
 if(typeof relicDamage15==='function'&&!meta?.status17)damage=relicDamage15(s,a,b,damage,meta);
 if(typeof tactics17!=='undefined')damage=tactics17.resolve(s,a,b,damage,meta||{},()=>rand(s));if(damage<=0)return;
 b.hp+=damage;b.flash=.21;b.grit=Math.max(0,b.grit-damage*.21);
 let n=Math.min(b.n,Math.floor(b.hp/12));b.n-=n;b.hp-=n*12;
 if(!b.red)s.loss+=n;
 if(!b.n&&b.red&&s.caches&&!s.battle&&b.campRaid===undefined){
  s.caches.push({x:b.x,y:b.y,spoils:true});
  if(s.caches.length>40)s.caches.shift()
 }
 fx(a,b,n,meta);
 };
 const phys=typeof physics14!=='undefined'?physics14:null,query=phys?phys.statics(s):null;
 const shoot=(a,b,damage)=>{if(typeof tactics17!=='undefined'&&!tactics17.ammo(s,a))return;return phys?phys.launch(s,a,b,damage,fx):hit(a,b,damage)};
 if(typeof tactics17!=='undefined')tactics17.update(s,dt,hit,log);
 if(phys)phys.tick(s,dt,hit,fx);
 if(s.forts?.length)siegeStep(s,dt,(a,b,damage)=>a.kind==='ballista'?shoot(a,b,damage):hit(a,b,damage),fx);
 if(s.swordTarget){
  let victim=s.foes.find(o=>o.id===s.swordTarget);
  const spec=s.hero&&typeof weaponSpec==='function'?weaponSpec(s.hero):{range:56,damage:13};
  if(victim&&victim.n&&s.hero&&dist(s.hero,victim)<=spec.range+18)hit(s.hero,victim,spec.damage);
  delete s.swordTarget
 }
 if(typeof netHits!=='undefined')while(netHits.length){const q=netHits.shift(),victim=s.foes.find(o=>o.id===q.id);if(victim&&victim.n>0)hit(q.hero,victim,q.damage);}
 function target(a,list,r){let best;for(let o of list){let d=dist(a,o);if(d<r&&o.n>0){best=o;r=d}}return best}
 // The hall provides a last line of defence, strengthened by staffed towers.
 if(s.foes.length){
  let guard=s.sites[0];guard.shot-=dt;
  const attackers=target(keep,s.foes,267);
  if(attackers&&guard.shot<=0){
   const towers=active(s,'tower');
   shoot(guard,attackers,s.battle?33:9+Math.min(112,towers*8));
   guard.shot=1.42
  }
 }
 for(let b of s.sites)if(b.k==='tower'&&!b.build&&b.open&&b.staff){
 b.shot-=dt;let e=target(b,s.foes,typeof towerRange==='function'?towerRange(b):285+35*(b.lv-1));if(e&&b.shot<=0){shoot(b,e,(19+2*(s.realm?.ranks[2]||0))*b.lv);b.shot=typeof towerReload==='function'?towerReload(b):1.6-.15*(b.lv-1)}}
 for(let a of [...s.army,...s.foes]){
 if(!a.n)continue;
 a.cool-=dt;a.flash=Math.max(0,a.flash-dt);
 let ranged=a.type==='Bows',range=ranged?(s.weather==='Mist'?164:248):76,op=a.red?s.army:s.foes;
 if(a.impulse){
  let v=a.impulse,nx=a.x+v.x*dt,ny=a.y+v.y*dt;
  if(!wet(nx,ny)||bridge(ny)){
   nx=clamp(nx,borderland.left+15,borderland.right-15);ny=clamp(ny,borderland.top+15,borderland.bottom-15);
   if(phys)phys.motor(a,nx-a.x,ny-a.y,6,query,o=>!o.low);else{a.x=nx;a.y=ny}
  }
  v.x*=.81;v.y*=.81;
  if(Math.hypot(v.x,v.y)<5)delete a.impulse;
  continue
 }
 const order=a.red&&s.forts?.length?siegeOrder(s,a,dt,fx):null;
 if(order?.obstacle)continue;
 if(order?.decoy){walk(a,order.decoy,dt*51,query);continue}
 const escort=typeof escortPlan12==='function'?escortPlan12(s,a,range):null;
 let foe=escort?escort.foe:target(a,op,a.red?365:a.stance==='Advance'?540:a.stance==='Hold'?range:250);
 // Encampment guards protect their own compound rather than marching to the hall.
 if(a.campRaid!==undefined&&a.sentry&&foe&&dist(a.sentry,foe)>350)foe=null;
 // The watch relays a breach to nearby idle campaign guards. March orders
 // and Hold stances take precedence. Remote patrols keep their assignments.
 if(!foe&&!a.red&&!s.battle&&a.stance==='Guard'&&!a.to&&dist(a,keep)<680)foe=target(keep,op,320);
 if(a.grit<21&&!a.red){
  if(typeof escortCancel12==='function')escortCancel12(a);
  if(a.raidCamp!==undefined)delete a.raidCamp;
  delete a.pickup19;delete a.delivery19;a.to=keep;a.grit=Math.min(100,a.grit+dt*8)
 }
 const plunder19=s.inventory19&&typeof inventory19!=='undefined'&&a.red&&!foe?inventory19.raidTarget(s,a):null;
 if(a.escape19&&dist(a,a.escape19)<38&&!foe){delete s.inventory19.packs[inventory19.armyKey(a)];a.n=0;log(s,'Raiding company escaped with its plunder.');continue}
 let move=a.to||(escort&&a.grit>=21?(foe&&dist(a,foe)<=range?null:escort.move):null)||(foe&&dist(a,foe)>range&&a.stance!=='Hold'?foe:null)||(!foe&&a.red?(plunder19||a.sentry||keep):null);
 if(plunder19&&!a.escape19&&dist(a,plunder19)<=113)move=null;
 if(move&&dist(a,move)>6)walk(a,move,dt*(a.shape==='Square'?.75:1)*(escort&&a.grit>=21?escort.pace:ranged?36:41)*(s.weather==='Rain'||s.weather==='Snow'?.77:1)*(typeof roadSpeed12==='function'?roadSpeed12(s,a.x,a.y):1)*(typeof relicPace15==='function'?relicPace15(s,a):1)*(typeof tactics17!=='undefined'?tactics17.pace(a):1),query);
 else if(a.to)a.to=null;
 if(foe&&dist(a,foe)<=range&&a.cool<=0){
 if(ranged&&typeof tactics17!=='undefined'&&!tactics17.line(s,a,foe,query,phys)){
  tactics17.record(s,a,foe,'Cover',0,'steel','Line of sight obstructed');a.cool=1.4;
  if(a.stance!=='Hold')a.to={x:(a.x+foe.x)*.5,y:(a.y+foe.y)*.5};continue
 }
 const flank=Math.cos(foe.angle-Math.atan2(a.y-foe.y,a.x-foe.x))<-.25;
 const f=(flank&&foe.shape!=='Square'?1.42:1)*(a.shape==='Line'&&!flank?1.13:1)*(foe.shape==='Line'&&ranged?1.2:1)*(a.shape==='Square'?.87:1)*(foe.stance==='Hold'&&!ranged?.76:1)*(ranged&&dist(a,foe)<86?.43:1)*(a.red?1:(.82+s.mood/285)*(1+.08*(s.realm?.ranks[2]||0)+.1*(a.veteran||0)));
 (ranged?shoot:hit)(a,foe,Math.ceil((.85+rand(s)*.32)*a.n*(ranged?1.25:.94)*f));a.cool=ranged?1.85:1.13
 }else if(plunder19&&!a.escape19&&dist(a,plunder19)<=113&&a.cool<=0){
  a.cool=1.65;fx(a,plunder19,0);
  if(inventory19.plunder(s,a,plunder19,log)==='destroy'){
   ruinGround(s,plunder19);s.sites.splice(s.sites.indexOf(plunder19),1);assign(s);fx({...plunder19,event:'break'},null,0)
  }
 }else if(a.red&&!a.sentry&&!a.escape19&&!foe&&dist(a,keep)<86&&a.cool<=0){
  if(s.inventory19&&typeof inventory19!=='undefined'&&a.id%2===1)inventory19.plunder(s,a,s.sites[0],log);
 s.hall=Math.max(0,s.hall-6);a.cool=1.3;fx(a,keep,0);if(!s.hall)s.over='The high hall has fallen.'
 }
 }
 // Soft collision keeps companies legible when a bottleneck brings them together.
 for(let teams of [s.army,s.foes])for(let i=0;i<teams.length;i++)for(let j=0;j<i;j++){
  let a=teams[i],b=teams[j],d=dist(a,b);
  if(d>=68)continue;
  let v=Math.min(9*dt,(68-d)*.5),dx=d?(a.x-b.x)/d:1,dy=d?(a.y-b.y)/d:0;
  for(let [u,f] of [[a,1],[b,-1]]){
   let x=clamp(u.x+f*v*dx,borderland.left+15,borderland.right-15),y=clamp(u.y+f*v*dy,borderland.top+25,borderland.bottom-15);
   if(!wet(x,y)||bridge(y)){u.x=x;u.y=y}
  }
 }
 if(s.inventory19&&typeof inventory19!=='undefined')for(const u of [...s.army,...s.foes])if(!u.n)inventory19.drop(s,inventory19.armyKey(u),u);
 s.army=s.army.filter(u=>u.n);s.foes=s.foes.filter(u=>u.n);
 if(s.battle&&prior&&!s.foes.length&&!s.over){s.victory=true;s.seen=false;s.awards.push('The Bell Siege')}
 if(prior&&!s.foes.some(a=>a.campRaid===undefined)&&!s.combat17?.waves?.length){s.won++;if(typeof relicAward15==='function')relicAward15(s,'raid',s.won,Math.min(3,1+Math.floor(s.won/3)));change(s,{gold:40,gear:6});s.mood=Math.min(100,s.mood+6);log(s,'Ford secured · 40 crowns and 6 arms');check(s)}
}
function step(s,dt,fx=()=>{}){
 if(s.over||s.realm?.ready||s.battle&&s.victory)return;
 if(s.inventory19&&typeof inventory19!=='undefined')inventory19.sync(s);
 s.clock+=dt;s.time+=dt;
 if(s.remains?.length&&s.clock-s.remains[0].born>120)s.remains.shift();
 for(let i=s.sites.length-1;i>=0;i--){
  const b=s.sites[i];
  if(b.breaking&&(b.breaking-=dt)<=1e-6)salvage(s,b)
 }
 for(let b of s.sites)if(b.k==='mill'&&!b.build&&b.open&&b.staff)b.wind=((b.wind||0)+dt*(s.weather==='Rain'?.88:.49))%(2*Math.PI);
 for(let b of s.sites)if(b.build&&b.staff){b.build=Math.max(0,b.build-dt);if(!b.build){log(s,plans[b.k][0]+' completed.');assign(s);check(s)}}
 if(s.realm?.field)fieldStep(s,dt);
 if(s.camps)campStep(s,dt,false,fx);
 if(typeof tactics17!=='undefined')tactics17.tickWaves(s,placeRaid,log);
 const inBattle=s.foes.length>0;
 combat(s,dt,fx);
 if(typeof heroVitals12==='function')heroVitals12(s,dt,(h,n,covered)=>{if(typeof lordHit12==='function')lordHit12(h,n,covered)});
 if(typeof wildlifeStep==='function')wildlifeStep(s,dt,typeof netVisiblePeers==='function'?netVisiblePeers().map(p=>p.h):[]);
 if(typeof roadTick12==='function')roadTick12(s,dt);
 if(s.camps)campStep(s,dt,true,fx);
 if(s.inventory19&&typeof inventory19!=='undefined')inventory19.tick(s,cap(s),log,dt);
 if(s.realm&&inBattle&&!s.foes.length&&!s.combat17?.waves?.length)assize(s);
 if(s.realm?.ready||s.over)return;
 if(s.time>=10-1e-9){s.time-=10;s.day++;daily(s);if(s.inventory19&&typeof inventory19!=='undefined')inventory19.sync(s)}
}
if(typeof module!=='undefined')module.exports={newGame,step,build,assign,number,keep,muster,reply,cap,upgrade,trade,raid,check,walk,wet,bridge,spare,season,plans,blocked,workers,active,beds,plotPlan13,quotePlots13,buildBatch13,plotBounds13,plotOffset13};

// The short standalone scenario uses the same combat, command and supply rules.
function pitchedBattle(seed=47312){
 let s=newGame(0);s.battle=true;s.pet=-1;s.army=[];s.pop=80;s.mood=84;s.inv.gear=45;
 for(let a of s.sites)if(a.k==='home')a.lv=2;
 for(let [x,y] of [[1220,650],[1460,1290],[1670,1190]])s.sites.push(site(s,'barracks',x,y,0));
 s.inv.wood=110;s.inv.stone=88;s.inv.iron=16;s.inv.gold=145;
 s.warSeed=seed>>>0;s.forts=[];s.scars=[];
 for(let i=0;i<8;i++){
  const flank=i%4,ang=(flank-1)*Math.PI*.5,r=i<4?255:124;
  let a=company(s,i<4?'Pikes':'Bows',keep.x+r*Math.cos(ang),keep.y+r*Math.sin(ang),16,false);
  a.angle=ang;a.stance=i<4?'Guard':'Hold';s.army.push(a);
  s.foes.push(company(s,i<5?'Axes':'Bows',0,0,18,true))
 }
 const sides=placeRaid(s,s.foes);
 s.raid=1;assign(s);log(s,'The Bell Siege · '+sides+'. Fortify before you start.');return s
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
 ['House Harrow','Their troops favor shielded advances.','Their levy advances in deep squares.'],
 ['The Red Kites','Bowmen exploit exposed approaches.','Bring the fight close to blunt their arrows.'],
 ['Salt Brothers','Companies attack from divided fronts.','Cover the hall or hold two crossings.'],
 ['The Thorn Guard','Veteran companies look for openings.','Each banner brings two extra soldiers.']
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
 if(r.seals===YEARS){const g=startShire(r.i+1,s.level,r);if(s.founding14)foundEstate14(g);if(typeof relicCarry15==='function')relicCarry15(s,g);if(typeof eventsCarry15==='function')eventsCarry15(s,g);return g}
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
 if(s.level&&foundingRaid14(s)&&s.day%raidPeriod(s)===0&&!s.foes.some(a=>!a.sentry)){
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
 if(s.day>=f.ends){s.foes=s.foes.filter(a=>!a.sentry||a.campRaid!==undefined);log(s,'Field order expired. Your troops can return.');r.field=null;return}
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

if(typeof module!=='undefined')Object.assign(module.exports,{dismantle,quoteWorks,fortLine,erect,operate,works,wallGap,wallSize,fronts,placeRaid});

// Offensive campaigns across the borderland. Unvisited camps are rumors until
// a scout or company gets close. Only an issued raid order summons a garrison,
// so the expanded world does not silently add forty armies to existing saves.
const campNames=[
 'Gloam Hideout','Broken Yew','Ravine Keep','Pale Toll','Fells Refuge','Grey Watch',
 'Beacon Ravagers','Crow Tower','Wolf Hollow','The Black Cart','Hartwood Hold',
 'Fox Track','Rook’s Ford','Cutpurse Ridge','Salt Reavers','Wreckers’ Den','Gull Bastion',
 'Moor Refuge','Chapel Brigands','Willow Thieves','Drowned Stockade','Fenward Keep',
 'Stonebreak Cutthroats','Iron Crag',
 'Glacier Hold','Blackwing Redoubt','Wintergate','Iron Wolf Camp','Beacon Citadel',
 'Saltwind Watch','Blood Coast','Stormcliff Hold','Watch of Crows','Sable Rampart',
 'Fen King’s Court','Kingfeller Keep','Moonfen Fortress','Ashen Citadel','Westward Den','Raven Tor'
];
const campsPerRegion=[3,3,2,3,3,3,2,3,2],campTiers=[2,3,3,2,1,2,2,2,3];
let campTemplateCache=null;
function campRoadGap(p){
 // Keep foundations away from the existing long-distance roads and fords.
 let best=Infinity;
 for(let tr of greatRoads)for(let j=1;j<tr.length;j++){
  const [x,y]=tr[j-1],[X,Y]=tr[j],dx=X-x,dy=Y-y;
  const t=clamp(((p.x-x)*dx+(p.y-y)*dy)/(dx*dx+dy*dy||1),0,1);
  best=Math.min(best,Math.hypot(p.x-x-t*dx,p.y-y-t*dy))
 }
 return best
}
function campClear(p,chosen=[]){
 return Math.abs(p.x-river(p.y))>250&&dist(p,keep)>585
  &&!village.some(([,x,y])=>dist(p,{x,y})<230)
  &&!farPosts.slice(0,30).some(o=>dist(p,o)<230)&&!rocks.some(o=>dist(p,o)<200)
  &&!fieldSites.some(([x,y])=>dist(p,{x,y})<230)
  &&campRoadGap(p)>125&&!chosen.some(o=>dist(p,o)<520)
}
function campLocation(region,id,slot,chosen){
 const b=districtBounds[region],R=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 let seed=(Math.imul(31337+id,283621)+4)>>>0;
 const t=region>=9?[.22+R()*.56,.22+R()*.56]:[[.23,.25],[.76,.68],[.43,.78]][slot%3];
 // In the settled shire leave an accessible first target on dry land.
 for(let k=0;k<420;k++){
  const dx=k===0?0:k<24?(R()-.5)*.32:R()-.5,dy=k===0?0:k<24?(R()-.5)*.32:R()-.5;
  const p={x:Math.round(b.left+W*clamp((k<24?t[0]:.5)+dx,.09,.91)),y:Math.round(b.top+H*clamp((k<24?t[1]:.5)+dy,.11,.89))};
  if(campClear(p,chosen))return p
 }
 // Even a densely crossed cell has ample space beyond the road clearances.
 for(let y=b.top+250;y<b.bottom-250;y+=110)for(let x=b.left+250;x<b.right-250;x+=110){
  const p={x,y};if(campClear(p,chosen))return p
 }
 throw Error('No safe ground for camp '+id)
}
function campDefinitions(){
 if(campTemplateCache)return campTemplateCache;
 let camps=[];
 for(let region=0,id=0;region<districtBounds.length;region++){
  const count=campsPerRegion[region]||1;
  for(let slot=0;slot<count;slot++,id++){
   let tier=region<9?clamp(campTiers[region]+(slot===2?1:0)-(slot===0&&region!==4?1:0),1,4):3+(region%3!==0?1:0);
   const p=campLocation(region,id,slot,camps);
   camps.push({id,region,name:campNames[id],...p,tier,
    guards:[0,8,16,28,44][tier],
    reward:{gold:[0,70,115,190,300][tier],gear:[0,8,13,20,30][tier],food:[0,22,32,45,60][tier],wood:8*tier},
    income:{food:tier,gold:Math.ceil(tier/2)}})
  }
 }
 return campTemplateCache=camps
}
function raidCamps(s){
 if(s.battle)return [];
 if(!s.camps){
  s.camps=campDefinitions().map(o=>({...o,guards:o.guards+s.level*2,remaining:o.guards+s.level*2,scouted:false,state:'open',hold:0,
   reward:{...o.reward},income:{...o.income}}));
  // A migrated save may already contain a remote homestead. Shift that camp
  // within its original region on first initialization and keep it there.
  for(let c of s.camps)if(s.sites.some(b=>dist(c,b)<190)||(s.forts||[]).some(b=>dist(c,b)<135)){
   const chosen=[...s.camps.filter(o=>o!==c),...s.sites,...(s.forts||[])];
   try{const p=campLocation(c.region,c.id,c.id%3,chosen);c.x=p.x;c.y=p.y}catch(_){ /* Existing settlements retain precedence. */ }
  }
 }
 return s.camps
}
function campAt(s,x,y,r=100){
 let best=null;
 for(let c of raidCamps(s)){const d=Math.hypot(c.x-x,c.y-y);if(d<r){r=d;best=c}}
 return best
}
function campRaidStrength(s,c){
 if(c.state==='captured')return 0;
 return c.state==='siege'?s.foes.filter(u=>u.campRaid===c.id).reduce((a,b)=>a+b.n,0):c.remaining
}
function campRaidCost(s,c,u){
 if(!c||!u)return {food:0};
 return {food:u.raidCamp===c.id?0:clamp(3+Math.ceil(dist(c,u)/390)+Math.ceil(u.n/8),5,38)}
}
function campRaidStatus(s,c){
 const troops=s.army.filter(u=>u.raidCamp===c.id);
 if(c.state==='captured')return 'Claimed · '+costs(c.income)+' daily';
 if(c.state==='siege'){
  let n=campRaidStrength(s,c);
  return n?n+' hostile defenders · '+troops.length+' companies committed':c.hold>0?'Securing the camp · '+Math.floor(c.hold*100/3)+'%':'Move a company into the camp'
 }
 if(c.state==='march'){
  const secs=Math.ceil(Math.min(...troops.map(a=>dist(a,c)))/40);
  return troops.length?troops.length+' marching · '+secs+'s minimum to arrival':'Awaiting an order'
 }
 return c.scouted?c.remaining+' defenders · ready to raid':'Reported hideout · unscouted'
}
function orderCampRaid(s,campId,unitId){
 if(s.battle||s.over||s.realm?.ready||s.realm?.finished)return 'No offensive campaign available here.';
 const c=raidCamps(s).find(b=>b.id===campId),a=s.army.find(u=>u.id===unitId);
 if(!c||c.state==='captured')return 'That camp is already secure.';
 if(!a||a.n<3)return 'Choose a friendly company with at least three soldiers.';
 if(a.grit<25)return 'Company courage is too low. Withdraw and regroup.';
 const pay=campRaidCost(s,c,a);
 if(!can(s,pay))return 'Prepare supplies · '+costs(pay);
 change(s,pay,-1);
 if(typeof escortCancel12==='function')escortCancel12(a);
 delete a.pickup19;delete a.delivery19;a.raidCamp=c.id;a.to={x:c.x,y:c.y};a.stance='Advance';
 if(c.state==='open')c.state='march';
 log(s,a.type+' company dispatched to '+c.name+(pay.food?' · '+costs(pay):''));return ''
}
function recallCampRaid(s,unitId){
 const a=s.army.find(u=>u.id===unitId);
 if(!a||a.raidCamp===undefined)return 'No raid assignment to recall.';
 const c=raidCamps(s)[a.raidCamp];
 delete a.raidCamp;a.to={x:keep.x,y:keep.y};a.stance='Guard';
 log(s,'Company withdrawing from '+c.name);return ''
}
function summonCamp(s,c){
 const count=Math.min(c.remaining,c.tier===1?1:c.tier<4?2:3);
 for(let i=0;i<count;i++){
  const n=Math.floor(c.remaining/count)+Number(i<c.remaining%count);
  const a=(c.id*.73+i*Math.PI*2/count),type=i===1||i===0&&c.id%5===0&&c.tier>1?'Bows':i===2?'Pikes':'Axes';
  const x=c.x+Math.cos(a)*94,y=c.y+Math.sin(a)*79,u=company(s,type,x,y,n,true);
  u.campRaid=c.id;u.sentry={x,y};u.stance='Guard';u.angle=a;
  if(c.tier>=3&&type!=='Bows')u.shape='Square';
  s.foes.push(u)
 }
 c.state='siege';c.scouted=true;c.hold=0;
 log(s,c.name+' · '+c.remaining+' defenders rally to their camp.')
}
function releaseCamp(s,c){
 c.remaining=campRaidStrength(s,c);
 s.foes=s.foes.filter(a=>a.campRaid!==c.id);
 c.state='open';c.hold=0;
 log(s,'Raid on '+c.name+' ended. '+c.remaining+' defenders remain.')
}
function winCamp(s,c,troops,fx){
 c.state='captured';c.scouted=true;c.remaining=0;c.hold=0;c.capturedDay=s.day;
 if(s.inventory19&&typeof inventory19!=='undefined')inventory19.pile(s,c,c.reward);else change(s,c.reward);if(typeof relicAward15==='function')relicAward15(s,'camp',c.id,c.tier);s.campWins=(s.campWins||0)+1;s.mood=Math.min(100,s.mood+2);
 for(let a of troops){
  delete a.raidCamp;a.grit=100;a.veteran=Math.min(3,(a.veteran||0)+1);
  if(dist(a,c)<220){a.to=null;a.stance='Guard'}
 }
 if(s.realm){s.realm.score+=45*c.tier;treaty(s,2,3)}
 for(const [n,title] of [[1,'Breaker of camps'],[8,'Rider of the borderlands'],[20,'Master of the marches'],[40,'Peace across the frontier']])if(s.campWins===n&&!s.awards.includes(title))s.awards.push(title);
 log(s,c.name+' secured · '+costs(c.reward)+(s.inventory19?' dropped at camp':'')+' · field supplies now arriving daily');
 fx({...c,event:'crash'},null,0);assign(s);check(s)
}
// Combat movement runs continuously in the same simulation. The pre-pass
// activates camps as the expedition approaches; the post-pass resolves capture
// only if a living company actually occupies the site.
function campStep(s,dt,post=false,fx=()=>{}){
 if(s.battle||!s.camps)return;
 const groups=new Map();
 for(let a of s.army){
  let c=s.camps[a.raidCamp];
  if(!c)continue;
  if(c.state==='captured'||a.to&&dist(a.to,c)>430){delete a.raidCamp;continue}
  if(!groups.has(c.id))groups.set(c.id,[]);
  groups.get(c.id).push(a)
 }
 const scouting=!post&&Math.floor(s.clock*2)!==Math.floor((s.clock-dt)*2);
 for(let c of s.camps){
  if(c.state==='captured')continue;
  if(scouting&&!c.scouted&&((s.hero&&dist(s.hero,c)<330)||s.army.some(a=>dist(a,c)<330))){
   c.scouted=true;log(s,c.name+' spotted · '+c.remaining+' defenders reported.')
  }
  if(c.state==='open')continue;
  const troops=groups.get(c.id)||[];
  if(!troops.length){
   if(c.state==='siege')releaseCamp(s,c);
   else{c.state='open';c.hold=0}
   continue
  }
  if(!post){
   if(c.state==='march'&&troops.some(a=>dist(a,c)<315))summonCamp(s,c)
   continue
  }
  if(c.state!=='siege')continue;
  c.remaining=campRaidStrength(s,c);
  if(c.remaining||!troops.some(a=>a.n&&dist(a,c)<145)){c.hold=0;continue}
  c.hold+=dt;
  if(c.hold>=3-1e-8)winCamp(s,c,troops,fx)
 }
}
function campDaily(s){
 for(let c of s.camps||[]){
  if(c.state==='captured')change(s,c.income);
  else if(c.state==='open'&&c.remaining<c.guards)c.remaining=Math.min(c.guards,c.remaining+1)
 }
}
if(typeof module!=='undefined')Object.assign(module.exports,{farPosts,W,H,borderland,districtBounds,regionId,ford,river,raidCamps,campAt,campRaidCost,campRaidStatus,campRaidStrength,orderCampRaid,recallCampRaid,campStep,campDefinitions});

if(typeof module!=='undefined')Object.assign(module.exports,{fortPlan14,wallYaw14,wallLocal14,wallOverlap14});

if(typeof module!=='undefined')Object.assign(module.exports,{foundEstate14,foundingArrival14,foundingCondition14,validFounding14,foundingRaid14});
