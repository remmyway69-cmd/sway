'use strict';
// Soil and groundwater run once per game day on the authority, never in the
// renderer. 384 cells cover the whole map. Groundwater crosses cell boundaries
// according to hydraulic head; wells share a finite water budget in their cell.
const eco22Cols=24,eco22Rows=16,eco22N=eco22Cols*eco22Rows;
const eco22Map={left:-6080,top:-3880,width:15200,height:9700};
const ecoClamp22=(x,min=0,max=100)=>Math.max(min,Math.min(max,x));
function ecologySeed22(g){return typeof mapSeed22==='function'?mapSeed22(g)>>>0:((g.mapSeed22??(g.realm?.i||0)*7919+97519)>>>0)}
function ecoHash22(i,seed){let x=(Math.imul(i+1,0x9e3779b9)^seed)>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296}
function ecoCell22(x,y){
 const i=Math.floor((x-eco22Map.left)/eco22Map.width*eco22Cols),j=Math.floor((y-eco22Map.top)/eco22Map.height*eco22Rows);
 return ecoClamp22(i,0,eco22Cols-1)+ecoClamp22(j,0,eco22Rows-1)*eco22Cols
}
function ecoCenter22(i){return {x:eco22Map.left+(i%eco22Cols+.5)*eco22Map.width/eco22Cols,y:eco22Map.top+(Math.floor(i/eco22Cols)+.5)*eco22Map.height/eco22Rows}}
function ecoGeology22(i,seed){
 const p=ecoCenter22(i),r=typeof river==='function'?river(p.y):1980+95*Math.sin(p.y/139)-.19*(p.y-940);
 const bank=Math.max(0,1-Math.abs(p.x-r)/1350),fertility=.79+.24*ecoHash22(i,seed^271)+.10*bank;
 return {bank,fertility,moisture:Math.round(48+12*bank+ecoHash22(i,seed^543)*14),water:Math.round(50+26*bank+ecoHash22(i,seed^651)*20)}
}
function ecoNew22(g){
 const seed=ecologySeed22(g),moisture=[],water=[];
 for(let i=0;i<eco22N;i++){const p=ecoGeology22(i,seed);moisture.push(p.moisture);water.push(p.water)}
 return {seed,day:Math.max(0,(g.day||1)-1),snow:0,moisture,water,farms:{},wells:{}}
}
function validEcology22(g){
 const h=g.ecology22;if(h===undefined)return true;
 const vec=a=>Array.isArray(a)&&a.length===eco22N&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=100);
 const rec=(o,kind,fields)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length<=3000&&Object.entries(o).every(([id,v])=>/^\d+$/.test(id)&&+id>0&&+id<=(g.serial||1e7)&&v&&fields.every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<=(k==='yield'?60:100)));
 return !!(h&&Number.isInteger(h.seed)&&h.seed>=0&&h.seed<=0xffffffff&&Number.isInteger(h.day)&&h.day>=0&&h.day<=g.day&&Number.isInteger(h.snow)&&h.snow>=0&&h.snow<=100&&vec(h.moisture)&&vec(h.water)&&rec(h.farms,'farm',['health','yield','irrigation'])&&rec(h.wells,'well',['supply','delivered']))
}
function ecoState22(g){const seed=ecologySeed22(g);return g.ecology22?.seed===seed?g.ecology22:null}
function ecologySample22(g,x,y){
 const i=ecoCell22(x,y),geo=ecoGeology22(i,ecologySeed22(g)),h=ecoState22(g);
 return {cell:i,moisture:h?h.moisture[i]:geo.moisture,water:h?h.water[i]:geo.water,fertility:geo.fertility}
}
function ecoPhase22(g){return Math.floor(((g.day||1)-1)/10)%4}
function ecoExpected22(m,f,lv,q,health=100){
 // Waterlogged land and dusty dry roots both hurt crops. Healthy, irrigated
 // plots still obey the traditional 6/9/12 wheat harvest cap per tier.
 const factor=Math.max(.26,1-Math.max(0,46-m)*.012-Math.max(0,m-84)*.027);
 return Math.round([6,9,12,0][q]*lv*ecoClamp22(f*factor*(.55+.45*health/100),0,1))
}
function ecologyFarm22(g,b){
 const d=ecologySample22(g,b.x,b.y),h=ecoState22(g)?.farms[b.id],health=h?.health??94,q=ecoPhase22(g);
 return {...d,health,irrigation:h?.irrigation||0,yield:h?.yield??ecoExpected22(d.moisture,d.fertility,b.lv||1,q,health),estimate:ecoExpected22(d.moisture,d.fertility,b.lv||1,q,health),season:q}
}
function ecologyWell22(g,b){
 const d=ecologySample22(g,b.x,b.y),w=ecoState22(g)?.wells[b.id];
 return {...d,supply:w?.supply??Math.min(d.water,16*(b.lv||1)),delivered:w?.delivered||0}
}
function ecoActive22(b){return !b.build&&!b.breaking&&b.open&&b.staff>0}
function ecologyDawn22(g){
 let h=ecoState22(g);
 if(!h)h=g.ecology22=ecoNew22(g);
 if(h.day>=g.day)return h; // idempotent, including replays
 h.day=g.day;
 const q=ecoPhase22(g),rain=g.weather==='Rain',mist=g.weather==='Mist',snow=g.weather==='Snow',frost=g.weather==='Frost';
 const thaw=q!==3?Math.min(h.snow,q===0?16:8):0;
 h.snow=ecoClamp22(h.snow+(snow?15:0)-thaw);
 // Weather recharge, capillary lift and soil evaporation. Rounded state is
 // tiny and reproducible; no uncontrolled substeps or frame-time effects.
 const nextWater=[],nextMoisture=[];
 for(let i=0;i<eco22N;i++){
  const geo=ecoGeology22(i,h.seed),evap=[7,12,6,1][q]*(rain?.35:mist?.65:1);
  const incoming=(rain?18:mist?5:0)+thaw*.85;
  nextMoisture[i]=ecoClamp22(h.moisture[i]+incoming+Math.max(0,h.water[i]-55)*.095+geo.bank*2-evap-(h.moisture[i]>75?5:0));
  nextWater[i]=ecoClamp22(h.water[i]+(rain?9:mist?2:0)+thaw*.60+geo.bank*4-(q===1?2:1)-(h.water[i]>85?1.5:0));
 }
 // Symmetric flux between neighboring aquifers conserves water in transfer.
 const delta=Array(eco22N).fill(0);
 function transfer(a,b){const amount=(nextWater[a]-nextWater[b])*.072;delta[a]-=amount;delta[b]+=amount}
 for(let i=0;i<eco22N;i++){if(i%eco22Cols<eco22Cols-1)transfer(i,i+1);if(i+eco22Cols<eco22N)transfer(i,i+eco22Cols)}
 for(let i=0;i<eco22N;i++)nextWater[i]+=delta[i];
 const wells=g.sites.filter(b=>b.k==='well'&&ecoActive22(b)).sort((a,b)=>a.id-b.id),farms=g.sites.filter(b=>b.k==='farm'&&!b.build&&!b.breaking).sort((a,b)=>a.id-b.id);
 const farmState={},wellState={},farmIrrigation=new Map;
 // Pumps draw from the same reservoir. First reserve local drinking water,
 // then irrigate needy nearby farms (bounded by distance and pump capacity).
 for(const w of wells){
  const i=ecoCell22(w.x,w.y),max=Math.min(16*(w.lv||1),Math.max(0,Math.floor(nextWater[i]-8))),drink=Math.min(3*(w.lv||1),max);
  let remaining=max-drink,used=drink;nextWater[i]-=drink;
  if(q!==3){const neighbors=farms.filter(b=>ecoActive22(b)&&Math.hypot(b.x-w.x,b.y-w.y)<=380+60*(w.lv||1)).sort((a,b)=>nextMoisture[ecoCell22(a.x,a.y)]-nextMoisture[ecoCell22(b.x,b.y)]||a.id-b.id);
   for(const b of neighbors){if(remaining<=0)break;const j=ecoCell22(b.x,b.y),need=Math.max(0,Math.floor((64-nextMoisture[j])*.8)),delivery=Math.min(remaining,need,10*(b.lv||1));
    if(!delivery)continue;nextMoisture[j]=ecoClamp22(nextMoisture[j]+delivery*.87);nextWater[i]-=delivery;remaining-=delivery;used+=delivery;
    farmIrrigation.set(b.id,(farmIrrigation.get(b.id)||0)+delivery)
   }
  }
  wellState[w.id]={supply:max,delivered:used}
 }
 for(const b of farms){
  const i=ecoCell22(b.x,b.y),m=nextMoisture[i],prev=h.farms[b.id]?.health??94,active=ecoActive22(b),growth=q===3?0:m<32?-6:m>88?-8:5;
  const health=Math.round(ecoClamp22(prev+(active?growth:-2),35,100));
  const produced=active?ecoExpected22(m,ecoGeology22(i,h.seed).fertility,b.lv||1,q,health):0;
  farmState[b.id]={health,yield:produced,irrigation:Math.min(100,farmIrrigation.get(b.id)||0)};
  if(active&&q!==3)nextMoisture[i]=Math.max(0,nextMoisture[i]-Math.min(4,b.lv||1))
 }
 h.moisture=nextMoisture.map(v=>Math.round(ecoClamp22(v)));h.water=nextWater.map(v=>Math.round(ecoClamp22(v)));h.farms=farmState;h.wells=wellState;
 return h
}
function ecologyYield22(g,b){return ecoState22(g)?.farms[b.id]?.yield??ecologyFarm22(g,b).estimate}
// Deterministic shallow seasonal pools at wet aquifer cells. Geometry is
// evaluated separately by the renderer, never changes the navigation mesh.
const ecoPoolsCache22=new Map();
function ecologyPools22(g){
 const key=ecologySeed22(g);
 if(!ecoPoolsCache22.has(key)){
  const pools=[];
  for(let i=0;i<eco22N;i++){
   const p=ecoCenter22(i),geo=ecoGeology22(i,key),r=ecoHash22(i,key^1873);
   if(r>(geo.bank>.3?.17:.06))continue;
   const x=p.x+(ecoHash22(i,key^517)-.5)*280,y=p.y+(ecoHash22(i,key^1231)-.5)*220,radius=18+ecoHash22(i,key^103)*27;
   pools.push({x,y,radius,i})
  }
  if(ecoPoolsCache22.size>8)ecoPoolsCache22.clear();ecoPoolsCache22.set(key,pools)
 }
 return ecoPoolsCache22.get(key)
}
if(typeof module!=='undefined')module.exports={ecoCell22,ecoCenter22,ecoGeology22,ecoNew22,validEcology22,ecologySample22,ecologyFarm22,ecologyWell22,ecologyDawn22,ecologyYield22,ecologyPools22};
