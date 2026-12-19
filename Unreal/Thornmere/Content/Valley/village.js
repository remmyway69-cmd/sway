'use strict';
// Residents perform the actual staffing schedule. Explicit work orders
// reserve named crew slots in the economy and redirect their 3D routes.
const villageLife=(()=>{
 const step=9,nx=Math.ceil(borderland.width/step),ny=Math.ceil(borderland.height/step),n=nx*ny;
 const cell=(x,y)=>Math.floor((y-borderland.top)/step)*nx+Math.floor((x-borderland.left)/step);
 const point=k=>({x:(k%nx+.5)*step+borderland.left,y:(Math.floor(k/nx)+.5)*step+borderland.top});
 const blocked=new Uint8Array(n),closed=new Int32Array(n),seen=new Int32Array(n),
   previous=new Int32Array(n),cost=new Float32Array(n);
 const roadMask17=new Uint8Array(n);let hasRoads17=false;
 let generation=0,version='',layoutVersion='',terrainIndex=null,forestRevision=-1,owner=null,town=null,hours=0,routeBudget15=12;
 const directions=[1,-1,nx,-nx,nx+1,nx-1,1-nx,-nx-1];
 const family=['Weaver','Fletcher','Nash','Reeve','Mason','Ward','Wells','Baker','Marsh','Ford','Pike','Hill'];
 const width=b=>({hall:78,tower:30,shrine:61,mill:34}[b.k]||39)*(b.lv>1?1.14:1);
 function stamp(x,y,w,h){
  const i=Math.max(0,Math.floor((x-w-borderland.left)/step)),j=Math.min(nx,Math.floor((x+w-borderland.left)/step)+1);
  const lo=Math.max(0,Math.floor((y-h-borderland.top)/step)),hi=Math.min(ny-1,Math.floor((y+h-borderland.top)/step));
  for(let r=lo;r<=hi;r++)blocked.fill(1,r*nx+i,r*nx+j)
 }
 function survey(){
  blocked.fill(0);roadMask17.fill(0);hasRoads17=false;
  if(typeof roadArray12==='function')for(const road of roadArray12(s)){
   if(!roadUsable12(road))continue;hasRoads17=true;
   const half=roadPlans12[road.kind].width*.55;
   for(const q of roadSamples14(road).points){
    const base=cell(q.x,q.y);
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
     const k=base+dy*nx+dx;if(k<0||k>=n)continue;const p=point(k);
     if(roadDistance12(p.x,p.y,road)<half)roadMask17[k]=road.kind==='paved'?2:Math.max(1,roadMask17[k])
    }
   }
  }
  for(let r=0;r<ny;r++){
   const y=(r+.5)*step+borderland.top;
   if(!ford.some(v=>Math.abs(y-v)<14))stamp(river(y),y,67,0);
   blocked[r*nx]=blocked[(r+1)*nx-1]=1
  }
  blocked.fill(1,0,nx);blocked.fill(1,n-nx);
  for(let b of s.sites){const w=width(b),[a,c]=typeof plotBounds13==='function'?plotBounds13(b):[w,w*.41];stamp(b.x,b.y,a+5,c+6)}
  for(let b of s.forts||[])if(!b.open&&!b.build){
   const [w,h]=wallSize(b);stamp(b.x,b.y,w+4,h+4)
  }
  for(let p of rocks)stamp(p.x,p.y,47,32);
  for(let p of farPosts)stamp(p.x,p.y,41,23);
  if(terrainIndex)for(let p of terrainIndex(W/2,H/2,borderland.width*.5,borderland.height*.5)){
   if(p.tree&&p.s>49)stamp(p.x,p.y,p.s*.036+3,p.s*.036+3);
   else if(p.pic===12)stamp(p.x,p.y,.34*p.s+4,.16*p.s+4);
   else if(p.pic===14)stamp(p.x,p.y,9,9);
   else if(p.rail)stamp(p.x,p.y,p.w+4,p.d+4)
  }
 }
 function available(k){return k>=0&&k<n&&!blocked[k]}
 function clearCell(p,reserved){
  const start=cell(p.x,p.y);
  if(available(start)&&!reserved?.has(start))return start;
  for(let d=1;d<=16;d++){
   let best=-1,score=Infinity;
   for(let i=-d;i<=d;i++)for(let k of [start+i+nx*d,start+i-nx*d,start+d+nx*i,start-d+nx*i]){
    if(!available(k)||reserved?.has(k))continue;
    let error=dist(p,point(k));if(error<score){score=error;best=k}
   }
   if(best>=0)return best
  }
  return -1
 }
 function sight(a,b){
  const count=Math.ceil(dist(a,b)/3);
  for(let k=1;k<count;k++)if(!available(cell(a.x+(b.x-a.x)*k/count,a.y+(b.y-a.y)*k/count)))return false;
  return true
 }
 // Bounded A* with diagonal corner checks and a reusable grid. Line-of-sight
 // simplification removes unnecessary turns and preserves the bridge lane.
 function route(a,dest){
  const from=clearCell(a),to=clearCell(dest);
  if(from<0||to<0)return null;
  const goal=point(to),exit=blocked[cell(a.x,a.y)]?[point(from)]:[];
  const direct=!exit.length&&sight(a,goal);
  function roadCost(p,q){const steps=Math.max(1,Math.ceil(dist(p,q)/step));let total=0;
   for(let i=1;i<=steps;i++){const t=(i-.5)/steps,k=cell(p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t);total+=roadMask17[k]===2?.56:roadMask17[k]===1?.66:1.36}
   return total/steps*dist(p,q)/step
  }
  if(from===to||direct&&(!hasRoads17||roadCost(a,goal)<=dist(a,goal)/step*.72))return [goal];
  ++generation;
  const q=[],tx=to%nx,ty=Math.floor(to/nx);
  function push(k,g,prev){
   previous[k]=prev;seen[k]=generation;cost[k]=g;
   let ax=Math.abs(k%nx-tx),ay=Math.abs(Math.floor(k/nx)-ty);
   const entry={k,value:g+(hasRoads17?.56:1)*(Math.max(ax,ay)+Math.min(ax,ay)*.414)};
   let j=q.length;
   while(j>0){
    const i=(j-1)>>1;
    if(q[i].value<=entry.value)break;
    q[j]=q[i];j=i
   }
   q[j]=entry
  }
  function pop(){
   const k=q[0].k,last=q.pop();
   if(q.length){
    let j=0;
    while(2*j+1<q.length){
     let i=2*j+1;if(i+1<q.length&&q[i+1].value<q[i].value)i++;
     if(last.value<=q[i].value)break;
     q[j]=q[i];j=i
    }
    q[j]=last
   }
   return k
  }
  push(from,0,from);
  for(let budget=5200;q.length&&budget--;){
   let k=pop();if(closed[k]===generation)continue;
   if(k===to){
    const list=[];while(k!==from){list.push(point(k));k=previous[k]}
    list.reverse();const path=exit;
    for(let i=0;i<list.length;){
     const base=path[path.length-1]||a;let j=i;
     let pathCost=roadCost(base,list[i]);
     while(j+1<list.length&&j<i+16&&sight(base,list[j+1])){
      const nextCost=pathCost+roadCost(list[j],list[j+1]);
      if(hasRoads17&&roadCost(base,list[j+1])>nextCost*1.035)break;
      j++;pathCost=nextCost
     }
     path.push(list[j]);i=j+1
    }
    return path
   }
   closed[k]=generation;
   for(let j=0;j<8;j++){
    let delta=directions[j],next=k+delta;
    if(!available(next)||closed[next]===generation)continue;
    if(j>=4){let dy=delta>0?nx:-nx;if(blocked[k+dy]||blocked[next-dy])continue}
    let g=cost[k]+(j<4?1:1.414)*(hasRoads17?(roadMask17[next]===2?.56:roadMask17[next]===1?.66:1.36):1);
    if(seen[next]!==generation||cost[next]>g+.001)push(next,g,k)
   }
  }
  return direct?[goal]:null
 }
 const roles={
  wood:['Forester','chop','Splitting logs','wood'],farm:['Reaper','harvest','Gathering wheat','rustle'],
  mill:['Miller','loot','Filling flour sacks','rustle'],market:['Trader','wave','Calling for customers'],
  forge:['Smith','hammer','Forging a blade','hammer'],pit:['Mason','hammer','Dressing stone','hammer'],
  store:['Keeper','loot','Sorting provisions','rustle'],tower:['Lookout','wave','Signalling the watch'],
  barracks:['Armourer','hammer','Mending shields','hammer'],shrine:['Almoner','wave','Welcoming travellers'],
  frame:['Carpenter','hammer','Joining the frame','wood'],home:['Tenant','idle','Resting at home'],
  hall:['Courier','wave','Reporting at the high hall'],well:['Water carrier','loot','Filling water buckets','rustle'],
  inn:['Innkeeper','wave','Welcoming guests'],workshop:['Joiner','hammer','Crafting tools and crates','hammer']
 };
 function household(){
  town={jobs:[],homes:[],worksites:[],markets:[],shrines:[],seats:[s.sites[0]],hall:s.sites[0]};
  for(const b of s.sites){
   if(b.breaking)continue;
   if(b.build)town.worksites.push(b);
   else if(b.k==='home')town.homes.push(b);
   else if(b.open&&b.staff){town[b.k]=b;if(b.k==='market')town.markets.push(b);if(b.k==='shrine')town.shrines.push(b);if(b.k==='towncentre')town.seats.push(b)}
   for(let slot=0;slot<b.staff;slot++)town.jobs.push({b,slot})
  }
  if(typeof npcJobList==='function')town.jobs=npcJobList(s)
 }
 function register(o){
  const duty=town.jobs[o.i];
  o.job=duty?.b||null;o.slot=duty?.slot??o.i;
  // Local households and errands around each regional seat, not repeated
  // marches across the entire 15,200-pace map to the original market.
  const anchor=o.job||town.seats[o.i%town.seats.length]||town.hall;
  const nearest=list=>list.reduce((a,b)=>!a||dist(b,anchor)<dist(a,anchor)?b:a,null);
  o.seat=nearest(town.seats)||town.hall;
  o.home=(o.job?nearest(town.homes):town.homes[o.i%town.homes.length])||o.seat;
  o.market=nearest(town.markets)||o.seat;o.shrine=nearest(town.shrines)||o.seat;
  o.wildRole=s.npcWildOrders?.[o.i]||null;
  if(o.wildRole){o.job=null;o.trade=o.wildRole==='hunt'?'Hunter':'Fisher';return}
  o.wildAction=null;
  o.trade=o.job?(roles[o.job.build?'frame':o.job.k]||roles.hall)[0]:['Baker','Tenant','Courier','Herbalist'][o.i%4]
 }
 function mirrorWild(o,w){
  delete o.pendingRoute15;o.x=w.x;o.y=w.y;o.heading=w.heading;o.aim=w.heading;o.path=[];o.speed=0;o.flee=false;
  o.wildRole=w.role;o.trade=w.role==='hunt'?'Hunter':'Fisher';o.job=null;o.wildAction=w.wildAction||null;
  o.where=w.where;o.wait=w.wildAction?Math.max(0,w.wildAction.duration-w.wildAction.time):w.wait||0;o.duration=w.wildAction?.duration||1;
  o.activity={site:{x:w.x,y:w.y},clip:w.clip,where:w.where};
  o.phase=w.wildAction?Math.min(1,w.wildAction.time/w.wildAction.duration):w.phase;
  o.clip=w.wildAction?(w.wildAction.kind==='hunt'?'bowAttack':w.wildAction.kind==='harvest'?'butcher':'fish'):w.clip
 }
 function task(o,stop){
  const duty=o.job,home=o.home,sale=o.market||o.seat||town.hall;
  let site=duty||home,clip='idle',where='',going='',sound='',prop='',loaded=false;
  const base=duty?.build?'frame':duty?.k;
  if(stop===0){
   if(duty){
    [,clip,where,sound]=roles[base]||roles.hall;prop=base==='workshop'?'frame':base==='well'||base==='inn'?'store':base;
    if(base==='wood'&&typeof forestryCandidates22==='function'){const candidates=forestryCandidates22(s,duty);if(candidates.length){site=candidates[o.slot%candidates.length];where='Felling timber';prop='';}else where='Collecting fallen branches'}
    if(base==='farm'&&season(s)===3){clip='loot';where='Storing winter seed';prop='store'}
    going=site.tree?'Walking to the woodland':'Walking to '+plans[duty.k][0].toLowerCase()
   }else{
    clip=['loot','chop','wave','harvest'][o.i%4];prop=['store','wood','','herbs'][o.i%4];
    where=['Preparing bread','Cutting firewood','Greeting neighbours','Gathering herbs'][o.i%4];
    sound=clip==='chop'?'wood':clip==='harvest'?'rustle':'';going='Returning to the cottage'
   }
  }else if(stop===1){
   site=sale;clip='loot';where='Unpacking at the stalls';going='Walking to market';
   if(base==='wood'){
    loaded=true;site=town.worksites[0]||town.forge||town.mill||town.hall;
    where='Stacking firewood';going='Carrying oak to '+(site.build?'the building site':plans[site.k][0].toLowerCase());prop='wood'
   }else if(base==='farm'){site=town.mill||town.store||sale;going='Bringing grain to '+plans[site.k][0].toLowerCase();where='Unloading grain';prop='store'}
   else if(base==='pit'){site=town.forge||town.hall;where='Sorting ore';going='Delivering ore';prop='pit'}
   else if(base==='tower'||base==='barracks'){site=town.hall;going='Walking the watch';where='Changing the guard';clip='wave'}
   else if(base==='mill'){going='Delivering fresh bread';prop='store'}
   else if(!duty){site=o.i%4===2?town.hall:sale;clip='wave';where=site===sale?'Trading at the market':'Taking a message'}
  }else if(stop===2){
   site=home;where='Resting at home';going='Heading home';clip=o.i%3===0?'wave':'idle'
  }else{
   site=o.i%2?o.shrine||town.hall:o.seat||town.hall;where='Sharing news';going='Visiting '+plans[site.k][0].toLowerCase();clip='wave'
  }
  return {site,clip,where,going,sound,prop,loaded}
 }
 function station(o,b){
  if(b.tree){const a=Math.atan2(o.job.y-b.y,o.job.x-b.x)+(o.slot%3-1)*.8,r=14+b.s*.036;return {x:b.x+Math.cos(a)*r,y:b.y+Math.sin(a)*r}}
  if(typeof plotRoadPorts17==='function'){
   const attached=plotRoadPorts17(b).filter(p=>roadSurface12(s,p.x,p.y));
   if(attached.length){attached.sort((a,c)=>dist(a,o)-dist(c,o));return attached[0]}
  }
  // Different households choose different sides and benches of a work yard.
  let row=(o.i*11+o.trip*7)%15,front=o.stop===0&&o.job||row<9,span=width(b);
  let offset=front&&o.job&&o.stop===0?(o.slot-1)*19:(row%7-3)*span*.245;
  return typeof plotOffset13==='function'?plotOffset13(b,offset,(front?1:-1)*(span*.46+17+((row*3+o.i)%3)*10)):{x:b.x+offset,y:b.y+(front?1:-1)*(span*.41+17+((row*3+o.i)%3)*10)}
 }
 function arrival(o){
  const activity=o.activity;
  o.path=[];o.speed=0;o.clip=activity.clip;o.where=activity.where;
  o.phase=0;o.wait=(o.flee?1.6:o.stop===0?6.3:2.2)+((o.i*13+o.trip*17)%21)*.14;
  o.aim=Math.atan2(activity.site.y-o.y,activity.site.x-o.x);
  o.duration=({loot:1.95,wave:2.3,chop:1.14,harvest:1.52,hammer:.94,idle:3.2})[o.clip]+o.i%5*.033
 }
 function journey(o,activity,dest){
  // Expensive searches are budgeted across render frames. Construction
  // batches and large towns no longer trigger hundreds of A* runs at once.
  if(routeBudget15<=0){
   o.pendingRoute15={activity,dest};o.path=[];o.speed=0;o.clip='idle';
   o.where='Preparing a route';o.wait=0;o.duration=2.3;o.activity={site:o.home||town.hall};return
  }
  routeBudget15--;delete o.pendingRoute15;
  // Reserve distinct standing slots even if several households reach the
  // stalls together. The reservation follows the route, not the moving feet.
  const busy=new Set();
  for(const p of walkers)if(p!==o){
   let q=p.path[p.path.length-1]||p;busy.add(cell(q.x,q.y))
  }
  const slot=clearCell(dest||station(o,activity.site),busy);
  const path=slot<0?null:route(o,point(slot));
  if(!path){
   o.clip='idle';o.wait=1.35+o.i%6*.33;o.path=[];o.speed=0;o.aim=o.heading;
   o.activity={site:o.home};o.where='Waiting for a route';o.duration=2.3;o.flee=false;return
  }
  o.activity=activity;o.path=path;o.where=activity.going;o.wait=0;
  o.clip=o.flee?'run':activity.loaded?'carry':'walk';o.phase=o.stride
 }
 function shelter(o,foe){
  const dx=o.x-foe.x,dy=o.y-foe.y,d=Math.max(1,Math.hypot(dx,dy));
  let refuge=town.hall;
  if(dist(foe,refuge)<126||dist(o,refuge)>350){
   const safe={x:clamp(o.x+dx*174/d,borderland.left+40,borderland.right-40),y:clamp(o.y+dy*174/d,borderland.top+40,borderland.bottom-40)};
   refuge=town.homes.reduce((a,b)=>dist(b,safe)<dist(a,safe)?b:a,safe)
  }
  o.flee=true;
  const action={site:refuge,going:refuge===town.hall?'Running to the high hall':'Fleeing the raiders',where:'Taking cover',clip:'idle'};
  journey(o,action,refuge===town.hall?station(o,refuge):refuge)
 }
 function turn(o,aim,dt){
  const delta=Math.atan2(Math.sin(aim-o.heading),Math.cos(aim-o.heading));
  o.heading+=clamp(delta,-dt*8,dt*8);return Math.abs(delta)
 }
 function update(o,dt){
  if(o.pendingRoute15){if(routeBudget15>0){const q=o.pendingRoute15;journey(o,q.activity,q.dest)}else return}
  if(s.foes.length&&hours>=o.alert){
   o.alert=hours+.43;
   const threat=s.foes.find(f=>Math.abs(f.x-o.x)<165&&dist(f,o)<165);
   if(threat&&!o.flee){shelter(o,threat);o.alert=hours+2.3}
  }
  if(o.path.length){
   const next=o.path[0],dx=next.x-o.x,dy=next.y-o.y,d=Math.hypot(dx,dy);
   const angle=turn(o,Math.atan2(dy,dx),dt);
   const scale=s.weather==='Rain'||s.weather==='Snow'?.82:1;
   let target=(o.flee?56:o.activity.loaded?18:23+o.i%8)*scale*(typeof npcRoadPace17==='function'?npcRoadPace17(s,o.x,o.y):1);
   if(o.path.length===1)target=Math.min(target,Math.max(5,Math.sqrt(2*64*d)));
   o.speed+=clamp(target-o.speed,-dt*95,dt*64);
   let advance=angle>1.22?0:Math.min(d,o.speed*dt*(angle>.46?.65:1));
   if(d>0){o.x+=dx*advance/d;o.y+=dy*advance/d}
   const stride=o.stride;o.stride=(stride+advance/(o.size*(o.flee?2.66:1.52)))%1;o.phase=o.stride;
   if(advance>0&&typeof foley==='function'&&typeof cam!=='undefined'&&dist(o,cam)<190&&(o.stride<stride||stride<.5&&o.stride>=.5))foley('step',o.x,o.y);
   if(d<=advance+.001){o.path.shift();if(!o.path.length)arrival(o);else if(!sight(o,o.path[0]))journey(o,o.activity)}
   return
  }
  turn(o,o.aim,dt);
  const before=o.phase;o.phase=(before+dt/o.duration)%1;
  if(o.activity.sound&&before<.55&&o.phase>=.55&&typeof foley==='function'&&typeof cam!=='undefined'&&dist(o,cam)<380)
   foley(o.activity.sound,o.x,o.y);
  if((o.wait-=dt)>0)return;
  o.flee=false;o.trip++;
  // Workers alternate shifts with errands and return to their own cottage.
  o.stop=o.job?[0,1,0,2][o.trip%4]:[0,1,2,3][o.trip%4];
  journey(o,task(o,o.stop))
 }
 function tick(dt){
  routeBudget15=walkers.length>180?8:walkers.length>70?12:30;
  if(owner!==s){owner=s;version='';layoutVersion='';hours=0;walkers.length=0}
  const index=typeof allTerrain==='function'?allTerrain:null;
  const cutRev=typeof forestryState22==='function'?forestryState22(s)?.revision||0:0;
  const layout=(typeof roadStamp12==='function'?roadStamp12(s):'')+'|'+s.sites.map(b=>b.id+'-'+b.lv+':'+b.x+':'+b.y+':'+(b.rot||0)+':'+!!b.build+!!b.breaking).join()+'|'+(s.forts||[]).map(f=>f.id+':'+f.open+':'+!!f.build+':'+(f.yaw14||0)).join();
  const mapChanged=layoutVersion!==layout||terrainIndex!==index,forestChanged=cutRev!==forestRevision;
  const revision=layout+'|'+s.sites.map(b=>b.staff).join()+'|'+(typeof npcOrderStamp==='function'?npcOrderStamp(s):'');
  if(version!==revision||mapChanged||forestChanged){
   version=revision;
   if(mapChanged||forestChanged){layoutVersion=layout;terrainIndex=index;forestRevision=cutRev;survey()}
   household();
   for(let o of walkers){
    const old=o.job,slot=o.slot,oldWild=o.wildRole;register(o);
    const wild=typeof wildWorkerFor==='function'&&wildWorkerFor(s,o.i);
    if(wild){mirrorWild(o,wild);continue}
    const reassigned=old!==o.job||slot!==o.slot||oldWild!==o.wildRole;
    const lostTree=forestChanged&&o.activity?.site?.tree&&typeof forestryAlive22==='function'&&!forestryAlive22(s,o.activity.site);
    const blockedRoute=forestChanged&&(blocked[cell(o.x,o.y)]||o.path.length>0&&!sight(o,o.path[0]));
    if(reassigned||lostTree||blockedRoute||mapChanged&&(o.path.length||blocked[cell(o.x,o.y)])){
     o.flee=false;if(reassigned)o.stop=0;
     journey(o,task(o,o.stop))
    }
   }
  }
  // Bound the visual roster for oversized imported populations.
  const count=Math.min(s.pop,480);
  if(walkers.length>count)walkers.length=count;
  if(walkers.length<count){
   let reserved=new Set(walkers.map(o=>cell(o.x,o.y)));
   for(let i=walkers.length;i<count;i++){
    const o={i,kind:i%2?'porter':'wright',name:typeof npcName==='function'?npcName(i):jobs[i%jobs.length]+' '+family[Math.floor(i/jobs.length)%family.length]+(i>=jobs.length*family.length?' the Younger':''),
     size:12.1+(i*73%17)*.083,stop:0,trip:0,stride:i*.618%1,alert:i*.173%1,heading:0};
    register(o);
    const wild=typeof wildWorkerFor==='function'&&wildWorkerFor(s,o.i);
    if(wild){mirrorWild(o,wild);walkers.push(o);continue}
    if(!o.job)o.stop=o.trip=i%4;
    o.activity=task(o,o.stop);
    let k=clearCell(station(o,o.activity.site),reserved);
    if(k<0)k=clearCell(keep,reserved);
    if(k<0)break;
    reserved.add(k);Object.assign(o,point(k));arrival(o);
    o.heading=o.aim;o.phase=i*.381%1;o.wait*=.13+i*.477%1;walkers.push(o)
   }
  }
  for(let o of walkers){
   const wild=typeof wildWorkerFor==='function'&&wildWorkerFor(s,o.i);
   if(wild)mirrorWild(o,wild)
  }
  while(dt>1e-6){
   let h=Math.min(dt,1/15);hours+=h;
   for(let o of walkers)if(!o.wildRole)update(o,h);
   dt-=h
  }
 }
 // Route inspector uses the same live weighted solver as villagers.
 tick.route17=(a,b)=>route(a,b);
 return tick
})();
function liveVillage(dt){villageLife(dt)}
function workProps(o,z,detail,t){
 if(!detail||o.path.length||o.flee||!o.activity?.prop||Math.cos(o.heading-o.aim)<.94)return;
 const craft=o.activity.prop;
 const reach=(o.clip==='hammer'||o.clip==='chop')?o.size*1.18-10:0;
 M.base(o.x+reach*Math.cos(o.aim),o.y+reach*Math.sin(o.aim),z,o.aim);
 const wood=0x85532d,wheat=0xe2ae41,steel=0x425364;
 if(craft==='wood'){
  M.rod([10,0,-1],[10,0,6],4.1,wood,3.8,8);
  M.rod([10,0,6],[10,0,6.45],3.7,0xcc9657,3.65,8);
  for(let k=0;k<3;k++)M.rod([5,-6-k*1.4,.9],[15,-6-k*1.4,.9],1,k%2?0x9c5b29:0xb38145);
 }else if(craft==='farm'||craft==='herbs'){
  for(let k=0;k<7;k++){
   let y=(k-3)*1.8,x=9+Math.cos(k*5.6)*2,h=3.6+Math.cos(k)*1.7;
   M.rod([x,y,0],[x+Math.sin(t*2+k)*.51,y,h],.44,craft==='farm'?wheat:0x618141,.25,3);
   M.gem(x,y,h,.62,.65,1.4,craft==='farm'?0xffc658:0x9984ba,4)
  }
 }else if(craft==='pit'){
  M.gem(10,0,2.5,6,4,4,0x797c7d);M.gem(7,-5,.6,3,1.6,1.8,0x89888a)
 }else if(craft==='store'||craft==='mill'){
  for(let i=0;i<2;i++){
   M.gem(8,5-i*6,2.3,3.5,3.2,4,0xc39254);M.rod([8,5-i*6,5],[8,5-i*6,7],.75,0x845229,1.4)
  }
 }else if(craft==='forge'||craft==='barracks'||craft==='frame'){
  M.box(10,0,2.8,5,5,6,wood);M.box(10,0,6,6,10,2,craft==='frame'?0xbe8050:steel);
  M.box(10,0,7.3,1.6,9,.55,craft==='forge'?0xff8538:0xa8b2ae);
  if(craft==='forge'&&o.phase>.5&&o.phase<.84){
   let u=(o.phase-.5)*3;
   for(let j=0;j<5;j++)M.gem(10+Math.cos(j*4)*u*7,Math.sin(j*4)*u*7,8+16*u*(1-u),.37,.37,.68,0xffcb60,4)
  }
 }
}
