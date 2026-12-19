'use strict';
// Roads are simulation state, not decorative sprites. Each drag is one
// bounded straight run; connect several runs to make a network.
const roadPlans12=Object.freeze({
 track:Object.freeze({name:'Dirt track',width:18,wood:1,stone:0,work:1.25,speed:1.21,desc:'A graded earth road with wagon ruts. Speeds travel and improves trade logistics.'}),
 paved:Object.freeze({name:'Paved road',width:22,wood:1,stone:2,work:2.1,speed:1.39,desc:'Set dressed stone into the roadbed. Faster travel and safer footing in rain; stronger trade logistics.'})
});
const ROAD_LIMIT12=240,ROAD_MAX12=480,ROAD_CELL12=120,roadIndexes12=new WeakMap();
function isRoadPlan12(k){return Object.prototype.hasOwnProperty.call(roadPlans12,k)}
function roadArray12(g){return Array.isArray(g?.roads12)?g.roads12:[]}
// A single bounded quadratic spline is one road object, with one cost,
// one construction crew and a complete, removable footprint.
const roadSplineCache14=new WeakMap();
function roadCurve14(r){return Number.isFinite(r.cx)&&Number.isFinite(r.cy)}
function roadXY14(r,t){
 if(!roadCurve14(r))return {x:r.x+(r.x2-r.x)*t,y:r.y+(r.y2-r.y)*t,dx:r.x2-r.x,dy:r.y2-r.y};
 const u=1-t;
 return {x:u*u*r.x+2*u*t*r.cx+t*t*r.x2,y:u*u*r.y+2*u*t*r.cy+t*t*r.y2,dx:2*(u*(r.cx-r.x)+t*(r.x2-r.cx)),dy:2*(u*(r.cy-r.y)+t*(r.y2-r.cy))}
}
function roadSamples14(r){
 const key=[r.x,r.y,r.x2,r.y2,r.cx,r.cy].join(','),old=roadSplineCache14.get(r);if(old?.key===key)return old;
 const n=roadCurve14(r)?Math.min(96,Math.max(16,Math.ceil((Math.hypot(r.cx-r.x,r.cy-r.y)+Math.hypot(r.x2-r.cx,r.y2-r.cy))/6))):Math.max(1,Math.ceil(Math.hypot(r.x2-r.x,r.y2-r.y)/8));
 const points=[];let len=0;
 for(let i=0;i<=n;i++){const q=roadXY14(r,i/n),a=points.at(-1);if(a)len+=Math.hypot(q.x-a.x,q.y-a.y);points.push({...q,t:i/n,len})}
 const out={key,points,len,xlo:Math.min(...points.map(q=>q.x)),xhi:Math.max(...points.map(q=>q.x)),ylo:Math.min(...points.map(q=>q.y)),yhi:Math.max(...points.map(q=>q.y))};roadSplineCache14.set(r,out);return out
}
function roadLength12(r){return roadCurve14(r)?roadSamples14(r).len:Math.hypot(r.x2-r.x,r.y2-r.y)}
function roadAt14(r,f){
 if(!roadCurve14(r))return roadXY14(r,f);
 const {points,len}=roadSamples14(r),d=len*Math.max(0,Math.min(1,f));let lo=0,hi=points.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].len<d)lo=mid;else hi=mid}
 const a=points[lo],b=points[hi],t=a.t+(b.t-a.t)*(d-a.len)/(b.len-a.len||1);return roadXY14(r,t)
}
function roadDistanceSegment14(x,y,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(x-a.x-dx*t,y-a.y-dy*t)
}
function roadUsable12(r){return !r.work||!!r.upgrade}
function roadDistance12(x,y,r){
 if(roadCurve14(r)){const p=roadSamples14(r).points;let d=Infinity;for(let i=1;i<p.length;i++)d=Math.min(d,roadDistanceSegment14(x,y,p[i-1],p[i]));return d}
 const dx=r.x2-r.x,dy=r.y2-r.y,l=dx*dx+dy*dy||1;
 const t=Math.max(0,Math.min(1,((x-r.x)*dx+(y-r.y)*dy)/l));
 return Math.hypot(x-r.x-t*dx,y-r.y-t*dy)
}
function roadStamp12(g){
 // Revisions don't depend on fractional construction progress; rebuilding
 // an HD terrain atlas each frame would be unnecessarily expensive.
 return (g?.roadRevision12||0)+':'+roadArray12(g).map(r=>r.id+','+r.kind+','+(r.upgrade||'')+','+(r.work>0?1:0)+','+r.x+','+r.y+','+r.x2+','+r.y2+','+(r.cx??'')+','+(r.cy??'')).join(';')
}
function roadBump12(g){g.roadRevision12=(g.roadRevision12||0)+1}
function roadIndex12(g){
 const list=roadArray12(g),rev=g?.roadRevision12||0;
 let index=roadIndexes12.get(list);
 if(index?.rev===rev&&index.n===list.length)return index.map;
 const map=new Map();
 for(const r of list){
  const a=roadSamples14(r);let x=Math.floor((a.xlo-45)/ROAD_CELL12),X=Math.floor((a.xhi+45)/ROAD_CELL12),y=Math.floor((a.ylo-45)/ROAD_CELL12),Y=Math.floor((a.yhi+45)/ROAD_CELL12);
  for(let i=x;i<=X;i++)for(let j=y;j<=Y;j++){let k=i+512*j;if(!map.has(k))map.set(k,[]);map.get(k).push(r)}
 }
 roadIndexes12.set(list,{rev,n:list.length,map});return map
}
function nearRoads12(g,x,y,r=0){
 const list=roadArray12(g);if(!list.length)return [];
 const map=roadIndex12(g),i=Math.floor(x/ROAD_CELL12),j=Math.floor(y/ROAD_CELL12);
 if(r<=33)return map.get(i+512*j)||[];
 const near=new Set(),d=Math.ceil((r+1)/ROAD_CELL12);
 for(let a=i-d;a<=i+d;a++)for(let b=j-d;b<=j+d;b++)for(const o of map.get(a+b*512)||[])near.add(o);
 return [...near]
}
function roadSurface12(g,x,y){
 let track=false;
 for(const r of nearRoads12(g,x,y))if(roadUsable12(r)&&roadDistance12(x,y,r)<roadPlans12[r.kind].width*.49){
  if(r.kind==='paved')return 'paved';track=true
 }
 return track?'track':''
}
function roadSpeed12(g,x,y){const k=roadSurface12(g,x,y);return k?roadPlans12[k].speed:1}
function roadClear12(g,x,y,radius=0){
 return nearRoads12(g,x,y,radius).some(o=>roadDistance12(x,y,o)<(roadPlans12[o.upgrade||o.kind]?.width||18)*.5+radius)
}
function roadTerrain12(g){
 // Matches the exact shape produced by buildRoadSegments(), usable by the
 // existing path/traction/distance queries for travelling NPCs.
 return roadArray12(g).filter(roadUsable12).flatMap(r=>{const p=roadCurve14(r)?roadSamples14(r).points:[r,{x:r.x2,y:r.y2}];return p.slice(1).map((b,i)=>{const a=p[i],dx=b.x-a.x,dy=b.y-a.y;return {x:a.x,y:a.y,dx,dy,l:dx*dx+dy*dy||1,road12:r.kind}})})
}
function roadTotals12(g){
 const totals={track:0,paved:0,length:0,completed:0,pavedLength:0,building:0};
 for(const r of roadArray12(g)){
  if(r.work>0)totals.building++;
  if(roadUsable12(r)){
   const l=roadLength12(r);totals[r.kind]++;totals.length+=l;totals.completed++;
   if(r.kind==='paved')totals.pavedLength+=l
  }
 }
 return totals
}
function roadDaily12(g){
 // Count connected operating markets/inns, rather than granting limitless
 // passive gold for remote stretches. Paving improves their freight income.
 if(!roadArray12(g).length)return 0;
 let coins=0;
 for(const b of g.sites||[])if((b.k==='market'||b.k==='inn')&&!b.build&&!b.breaking&&b.open&&b.staff>0){
  const near=nearRoads12(g,b.x,b.y,94).filter(r=>roadUsable12(r)&&roadDistance12(b.x,b.y,r)<94);
  if(near.length){
   const served=(g.sites||[]).filter(p=>p!==b&&!p.build&&!p.breaking&&p.open&&p.staff>0&&Math.hypot(p.x-b.x,p.y-b.y)<585&&nearRoads12(g,p.x,p.y,83).some(r=>roadUsable12(r)&&roadDistance12(p.x,p.y,r)<83)).length;
   if(served)coins+=Math.min(near.some(r=>r.kind==='paved')?4:2,served)*(b.lv||1)
  }
 }
 return Math.min(10,coins)
}
function roadSnap12(n){return Math.round(n/4)*4}
function roadValidPos12(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)}
function roadBounds12(){
 return typeof borderland!=='undefined'?borderland:typeof module!=='undefined'?require('./sim.js').borderland:{left:-6080,top:-3880,right:9120,bottom:5820}
}
function roadEndpoints12(k,a,b,cross=false,control=null){
 if(!isRoadPlan12(k)||!roadValidPos12(a)||!roadValidPos12(b))return null;
 let x=roadSnap12(a.x),y=roadSnap12(a.y),x2=roadSnap12(b.x),y2=roadSnap12(b.y),l=Math.hypot(x2-x,y2-y);
 if(control&&(!roadValidPos12(control)||l<24||l>ROAD_MAX12+6))return null;
 if(l<20){x2=x+(cross?0:72);y2=y+(cross?72:0);l=72}
 if(l>ROAD_MAX12){let f=ROAD_MAX12/l;x2=roadSnap12(x+(x2-x)*f);y2=roadSnap12(y+(y2-y)*f)}
 return {kind:k,x,y,x2,y2,...(control?{cx:roadSnap12(control.x),cy:roadSnap12(control.y)}:{})}
}
function roadNearEnds12(r,p,tolerance=19){
 if(roadCurve14(r)!==roadCurve14(p)||roadCurve14(r)&&Math.hypot(r.cx-p.cx,r.cy-p.cy)>tolerance)return false;
 return (Math.hypot(r.x-p.x,r.y-p.y)<tolerance&&Math.hypot(r.x2-p.x2,r.y2-p.y2)<tolerance)||
 (Math.hypot(r.x-p.x2,r.y-p.y2)<tolerance&&Math.hypot(r.x2-p.x,r.y2-p.y)<tolerance)
}
function roadPrice12(k,len,upgrade=false){
 const n=Math.max(1,Math.ceil(len/48)),d=roadPlans12[k],price={};
 if(!upgrade&&d.wood)price.wood=n*d.wood;if(d.stone)price.stone=n*d.stone;
 return price
}
function roadWork12(k,len){return Math.max(1,Math.ceil(len/48)*roadPlans12[k].work)}
// Each plot has four accessible connection sockets beyond its actual
// rotated footprint. The offset guarantees clearance for the road width.
function plotRoadPorts17(o,width=22){
 const defaultW=(o.k==='hall'||o.k==='towncentre'?78:o.k==='shrine'?61:o.k==='tower'?30:o.k==='mill'?34:39)*(o.lv>1?1.14:1);
 const [w,h]=typeof plotBounds13==='function'?plotBounds13(o):o.rot%2?[defaultW*.46,defaultW]:[defaultW,defaultW*.46];
 const m=width*.5+8;
 return [{x:o.x+w+m,y:o.y,side:'east'},{x:o.x-w-m,y:o.y,side:'west'},
  {x:o.x,y:o.y+h+m,side:'south'},{x:o.x,y:o.y-h-m,side:'north'}]
}
function snapRoadPort17(g,p,width){
 const points=[];
 for(const o of g.sites||[]){
  if(o.breaking||Math.hypot(o.x-p.x,o.y-p.y)>140)continue;
  points.push(...plotRoadPorts17(o,width))
 }
 for(const r of roadArray12(g))points.push({x:r.x,y:r.y},{x:r.x2,y:r.y2});
 let best=p,d=24;
 for(const q of points){const distance=Math.hypot(q.x-p.x,q.y-p.y);if(distance<d){d=distance;best=q}}
 return {x:best.x,y:best.y}
}
function snapPlotRoad17(g,k,p){
 if(!roadArray12(g).length)return p;
 let best=p,score=24;
 for(const r of roadArray12(g)){
  if(Math.min(Math.hypot(p.x-r.x,p.y-r.y),Math.hypot(p.x-r.x2,p.y-r.y2))>160)continue;
  const sockets=plotRoadPorts17({...p,k,lv:1},roadPlans12[r.kind].width);
  for(const q of sockets)for(const end of [[r.x,r.y],[r.x2,r.y2]]){
   const d=Math.hypot(q.x-end[0],q.y-end[1]);if(d>=score)continue;
   const candidate={...p,x:p.x+end[0]-q.x,y:p.y+end[1]-q.y};
   if(roadPlotOverlap17(g,{...candidate,k,lv:1}))continue;
   score=d;best=candidate
  }
 }
 return best
}
function plotPlan17(g,k,a,b,rot,multi){
 const points=plotPlan13(k,a,b,rot,multi);
 return multi?points:points.map(p=>snapPlotRoad17(g,k,p))
}
function roadPlotOverlap17(g,o){
 const def=(o.k==='hall'||o.k==='towncentre'?78:o.k==='shrine'?61:o.k==='tower'?30:o.k==='mill'?34:39)*(o.lv>1?1.14:1);
 const [w,h]=typeof plotBounds13==='function'?plotBounds13(o):o.rot%2?[def*.46,def]:[def,def*.46];
 for(const r of nearRoads12(g,o.x,o.y,Math.max(w,h)+20)){
  const half=roadPlans12[r.upgrade||r.kind].width*.5+3;
  // Sample bounded road splines every <=8 paces; include a small clearance
  // so neither straight runs nor curves can cut through a plot.
  for(const q of roadSamples14(r).points)if(Math.abs(q.x-o.x)<w+half&&Math.abs(q.y-o.y)<h+half)return true
 }
 return false
}
function npcRoadPace17(g,x,y){const k=roadSurface12(g,x,y);return k?roadPlans12[k].speed:.73}
function quoteRoad12(g,k,a,b,cross=false,control=null){
 const rawA=a,rawB=b;
 if(isRoadPlan12(k)&&roadValidPos12(a)&&roadValidPos12(b)&&Math.hypot(a.x-b.x,a.y-b.y)>=20){
  a=snapRoadPort17(g,a,roadPlans12[k].width);b=snapRoadPort17(g,b,roadPlans12[k].width)
 }
 let plan=roadEndpoints12(k,a,b,cross,control),upgrade=null,price={},seconds=0;
 const fail=reason=>({ok:false,reason,plan,upgrade,price,seconds});
 const win=()=>({ok:true,reason:'',plan,upgrade,price,seconds});
 if(!plan)return fail('Choose a road plan and finite coordinates.');
 const list=roadArray12(g),bounds=roadBounds12(),inside=(x,y)=>x>=bounds.left+28&&x<=bounds.right-28&&y>=bounds.top+28&&y<=bounds.bottom-28;
 if(!inside(plan.x,plan.y)||!inside(plan.x2,plan.y2)||roadCurve14(plan)&&!inside(plan.cx,plan.cy))return fail('The road must stay inside the map.');
 if(roadCurve14(plan)){const dx=plan.x2-plan.x,dy=plan.y2-plan.y,t=((plan.cx-plan.x)*dx+(plan.cy-plan.y)*dy)/(dx*dx+dy*dy||1);if(t<0||t>1)return fail('Move the bend handle between the start and end points.');}
 const click=!control&&Math.hypot(rawA.x-rawB.x,rawA.y-rawB.y)<20;
 // Clicking an existing dirt road with the paved plan upgrades that run;
 // dragging its endpoints also works, regardless of drag direction.
 let same=list.find(r=>roadNearEnds12(r,plan)||(click&&k==='paved'&&roadDistance12(a.x,a.y,r)<9));
 if(same){
  plan={kind:k,x:same.x,y:same.y,x2:same.x2,y2:same.y2,...(roadCurve14(same)?{cx:same.cx,cy:same.cy}:{})};
  if(same.work>0)return fail('This run is already under construction.');
  if(same.kind!=='track'||k!=='paved')return fail('This road already exists.');
  upgrade=same;price=roadPrice12(k,roadLength12(same),true);seconds=roadWork12(k,roadLength12(same));
  if(!Object.entries(price).every(([r,n])=>(g.inv?.[r]||0)>=n))return fail('Not enough stone to pave the road.');
  return win()
 }
 const len=roadLength12(plan);price=roadPrice12(k,len);seconds=roadWork12(k,len);
 if(list.length>=ROAD_LIMIT12)return fail('The settlement road limit is reached.');
 if(len<24||len>ROAD_MAX12+6)return fail('Draw a run of 24 to '+ROAD_MAX12+' paces.');
 const owned=[...(g.sites||[]).filter(o=>!o.build&&!o.breaking),...(g.camps||[]).filter(o=>o.state==='captured')];
 const posts=typeof farPosts!=='undefined'?farPosts:typeof module!=='undefined'?require('./sim.js').farPosts:[];
 for(const p of posts)if(g.hero?.visited?.includes(p.id))owned.push(p);
 const connected=(x,y)=>owned.some(o=>Math.hypot(x-o.x,y-o.y)<440)||list.some(r=>roadDistance12(x,y,r)<48);
 if(!connected(plan.x,plan.y)&&!connected(plan.x2,plan.y2))return fail('Connect the road to a settlement, secured landmark or built road.');
 const half=roadPlans12[k].width*.5;
 const {xlo,xhi,ylo,yhi}=roadSamples14(plan);
 const near=(o,r)=>o.x>=xlo-r&&o.x<=xhi+r&&o.y>=ylo-r&&o.y<=yhi+r;
 const buildings=(g.sites||[]).filter(o=>near(o,120)),forts=(g.forts||[]).filter(o=>near(o,120)&&o.kind!=='gate'&&o.kind!=='keg'),camps=(g.camps||[]).filter(o=>near(o,180)),landmarks=posts.filter(o=>near(o,76));
 const stone=typeof rocks!=='undefined'?rocks.filter(o=>near(o,75)):[];
 const getRiver=typeof river==='function'?river:(typeof module!=='undefined'?require('./sim.js').river:()=>Infinity);
 const crossings=typeof ford!=='undefined'?ford:(typeof module!=='undefined'?require('./sim.js').ford:[]);
 const segments=Math.ceil(len/8);
 for(let i=0;i<=segments;i++){
  let f=i/segments,{x,y}=roadAt14(plan,f);
  if(!inside(x,y))return fail('The road must stay inside the map.');
  // Match the river collision, permit a crossing only on the existing bridge.
  if(Math.abs(x-getRiver(y))<66+half&&!crossings.some(v=>Math.abs(y-v)<15&&Math.abs(x-getRiver(v))<90))return fail('Roads cross water only at an existing bridge.');
  for(const o of buildings){
   const size=(o.k==='hall'||o.k==='towncentre'?78:o.k==='shrine'?61:o.k==='tower'?30:o.k==='mill'?34:39)*(o.lv>1?1.14:1);
   const [w,h]=typeof plotBounds13==='function'?plotBounds13(o):[size,size*.41];
   if(Math.abs(x-o.x)<w+half&&Math.abs(y-o.y)<h+half)return fail('The road overlaps a building footprint.')
  }
  for(const o of forts){
   const size=typeof wallSize==='function'?wallSize(o):[35,12];
   if(typeof wallGap==='function'?wallGap({x,y},o)<half:Math.abs(x-o.x)<size[0]+half&&Math.abs(y-o.y)<size[1]+half)return fail('Route around defences or through a gate.')
  }
  if(camps.some(o=>Math.hypot(x-o.x,y-o.y)<(o.state==='captured'?75:165)))return fail('Keep the camp clear.');
  if(landmarks.some(o=>Math.abs(x-o.x)<44+half&&Math.abs(y-o.y)<29+half))return fail('Route around the landmark.');
  if(stone.some(o=>Math.abs(x-o.x)<44+half&&Math.abs(y-o.y)<29+half))return fail('Route around the rock outcrop.')
 }
 // Junctions may intersect. Nearly coincident parallel runs are rejected so
 // painting overlapping segments cannot duplicate logistics revenue.
 for(const r of list){
  const dx=plan.x2-plan.x,dy=plan.y2-plan.y,l=roadLength12(r)||1;
  const parallel=Math.abs(dx*(r.x2-r.x)+dy*(r.y2-r.y))/(len*l);
  if(parallel<.91)continue;
  let overlap=0;for(let i=1;i<9;i++){const q=roadAt14(plan,i/9);if(roadDistance12(q.x,q.y,r)<half+3)overlap++}
  if(overlap>3)return fail('The new run overlaps an existing road. Join its endpoint or pave it instead.')
 }
 if(!Object.entries(price).every(([r,n])=>(g.inv?.[r]||0)>=n))return fail('Not enough resources for this road.');
 return win()
}
function placeRoad12(g,k,a,b,cross=false,control=null){
 const q=quoteRoad12(g,k,a,b,cross,control);
 if(!q.ok)return q.reason;
 for(const [key,n] of Object.entries(q.price))g.inv[key]-=n;
 if(q.upgrade){q.upgrade.upgrade='paved';q.upgrade.work=q.seconds;q.upgrade.maxWork=q.seconds}
 else{
  if(!g.roads12)g.roads12=[];
  const p=q.plan;g.roads12.push({...p,id:++g.serial,work:q.seconds,maxWork:q.seconds})
 }
 roadBump12(g);
 if(typeof log==='function')log(g,q.upgrade?'Paving ordered · '+Math.round(roadLength12(q.plan))+' paces':'Road ordered · '+roadPlans12[k].name+' · '+Math.round(roadLength12(q.plan))+' paces');
 return ''
}
function removeRoad12(g,id){
 const list=roadArray12(g),i=list.findIndex(r=>r.id===id);if(i<0)return 'That road no longer exists.';
 list.splice(i,1);roadBump12(g);if(typeof log==='function')log(g,'Road removed · terrain recovering');return ''
}
function roadCrewIds12(g){
 let n=typeof spare==='function'?spare(g):typeof module!=='undefined'?require('./sim.js').spare(g):0;
 // Roadwork uses spare labour after structure staffing. Four concurrent
 // civil work crews are a practical cap. A queued run waits automatically.
 n=Math.max(0,Math.min(4,Math.floor(n)));
 return new Set(roadArray12(g).filter(r=>r.work>0).slice(0,n).map(r=>r.id))
}
function roadTick12(g,dt){
 if(!roadArray12(g).length||!Number.isFinite(dt)||dt<=0)return false;
 let crew=roadCrewIds12(g),completed=false;
 for(const r of roadArray12(g))if(crew.has(r.id)){
  const prev=r.work;r.work=Math.max(0,r.work-dt);
  if(Math.floor(prev*.84)!==Math.floor(r.work*.84)&&typeof foley==='function'&&typeof cam!=='undefined'){
   let t=Math.max(0,Math.min(1,1-r.work/r.maxWork)),{x,y}=roadAt14(r,t);
   if(Math.hypot(cam.x-x,cam.y-y)<420)foley('hammer',x,y)
  }
  if(r.work<=1e-7){
   r.work=0;if(r.upgrade){r.kind=r.upgrade;delete r.upgrade}
   completed=true;roadBump12(g);if(typeof log==='function')log(g,roadPlans12[r.kind].name+' complete · '+Math.round(roadLength12(r))+' paces')
  }
 }
 return completed
}
function validateRoads12(g,ids=new Set()){
 if(g.roadRevision12!==undefined&&(!Number.isSafeInteger(g.roadRevision12)||g.roadRevision12<0||g.roadRevision12>1e8))return false;
 if(g.roads12===undefined)return true;
 if(!Array.isArray(g.roads12)||g.roads12.length>ROAD_LIMIT12)return false;
 const bounds=roadBounds12(),inside=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=bounds.left+28&&x<=bounds.right-28&&y>=bounds.top+28&&y<=bounds.bottom-28;
 for(const r of g.roads12){
  if(!r||!isRoadPlan12(r.kind)||!Number.isSafeInteger(r.id)||r.id<1||r.id>g.serial||ids.has(r.id)||!inside(r.x,r.y)||!inside(r.x2,r.y2))return false;
  if((r.cx!==undefined||r.cy!==undefined)&&(!roadCurve14(r)||!inside(r.cx,r.cy)))return false;
  const len=roadLength12(r),k=r.upgrade||r.kind;
  if(len<24||len>ROAD_MAX12+6||r.upgrade!==undefined&&(r.kind!=='track'||r.upgrade!=='paved'||!(r.work>0)))return false;
  if(!Number.isFinite(r.work)||!Number.isFinite(r.maxWork)||r.work<0||r.maxWork<=0||r.work>r.maxWork+1e-7||Math.abs(r.maxWork-roadWork12(k,len))>1e-6)return false;
  ids.add(r.id)
 }
 return true
}
// The map atlas carries the road at distant zoom; a conforming mesh of ruts,
// borders and individual paving courses provides close-up 3D detail.
function roadTexture12(c,g){
 function stroke(r,width,col,off=0){
  c.strokeStyle=col;c.lineCap='round';c.lineJoin='round';c.lineWidth=width;c.beginPath();
  const pts=roadSamples14(r).points;for(let i=0;i<pts.length;i++){const q=pts[i],l=Math.hypot(q.dx,q.dy)||1;const x=q.x-q.dy/l*off,y=q.y+q.dx/l*off;if(i)c.lineTo(x,y);else c.moveTo(x,y)}c.stroke()
 }
 for(const r of roadArray12(g)){
  const type=r.kind,d=roadPlans12[r.upgrade||type],winter=typeof terrain!=='undefined'&&terrain===3;
  stroke(r,d.width+13,'#5f54331b');stroke(r,d.width+7,'#85765a42');
  if(type==='paved'&&!r.work){
   stroke(r,d.width,winter?'#b5b6af':'#8d8c7d');
   stroke(r,d.width-4,winter?'#c9cbbe':'#aeb0a2');
   stroke(r,1,'#736f62',-d.width*.4);stroke(r,1,'#736f62',d.width*.4)
  }else{
   stroke(r,d.width,winter?'#b9b9a6a5':r.work&&!r.upgrade?'#776549b5':'#8f8264b5');
   stroke(r,d.width*.78,winter?'#c0bfab80':'#9e917362');
   if(!r.work||r.upgrade)for(const off of [-d.width*.24,d.width*.24])stroke(r,2.1,'#80664c91',off)
  }
 }
}
function roadPoint12(r,t,off,zRaise){
 const q=roadAt14(r,t),len=Math.hypot(q.dx,q.dy)||1,dx=q.dx/len,dy=q.dy/len;
 let x=q.x-dy*off,y=q.y+dx*off;
 return [x,y,groundZ(x,y)+zRaise]
}
function roadQuad12(r,a,b,left,right,color,z=1.2){
 const A=roadPoint12(r,a,left,z),B=roadPoint12(r,b,left,z),C=roadPoint12(r,b,right,z),D=roadPoint12(r,a,right,z);
 M.tri(...A,...B,...C,color);M.tri(...A,...C,...D,color)
}
function roadRibbon12(r,k,start,end,preview=false,color=0){
 if(end<=start)return;
 const d=roadPlans12[k],w=d.width*.5,len=roadLength12(r),hi=typeof zoom!=='undefined'&&zoom>1.55;
 const divisions=Math.max(1,Math.ceil(len*(end-start)/(hi?10:24)));
 for(let j=0;j<divisions;j++){
  const a=start+(end-start)*j/divisions,b=start+(end-start)*(j+1)/divisions;
  if(preview){roadQuad12(r,a,b,-w,w,color,2.1);continue}
  if(k==='paved'){
   const colors=[0x969689,0xa8a99c,0x85887d,0xb0afa0,0x979c96];
   roadQuad12(r,a,b,-w,w,0x777a70,.88);
   if(hi){
    const seam=Math.min((b-a)*.35,.46/len),mid=(j%2?.8:-.8);
    roadQuad12(r,a+seam,b-seam,-w+.65,mid-.26,colors[(j*7+r.id)%colors.length],1.4);
    roadQuad12(r,a+seam,b-seam,mid+.26,w-.65,colors[(j*3+2+r.id)%colors.length],1.4)
   }else roadQuad12(r,a,b,-w+.8,w-.8,colors[(j+r.id)%colors.length],1.14);
   roadQuad12(r,a,b,-w-1.5,-w+.45,0x8e8e80,1.55);roadQuad12(r,a,b,w-.45,w+1.5,0x8e8e80,1.55)
  }else if(r.work>0){
   // Finished earth roads are painted into the actual terrain texture, not floating ribbons.
   roadQuad12(r,a,b,-w*.8,w*.8,0x918467,.27)
  }
 }
}
function roadCrew3D12(r,f,g){
 if(typeof actor3D!=='function')return;
 const q=roadAt14(r,f),len=Math.hypot(q.dx,q.dy)||1,dx=q.dx/len,dy=q.dy/len,a=Math.atan2(dy,dx),workKind=r.upgrade||r.kind;
 const t=typeof animClock!=='undefined'?animClock:g.clock||0,detail=typeof zoom==='undefined'?1:zoom>2?2:zoom>1?1:0;
 const x=q.x,y=q.y,off=roadPlans12[workKind].width*.5+7;
 // One mason tamping the roadbed, one porter delivering supplies. The
 // working location advances as the actually completed surface grows.
 const mx=x-dy*off,my=y+dx*off;
 actor3D('wright',mx,my,groundZ(mx,my),a-Math.PI*.5,14,workKind==='paved'?'hammer':'chop',(t*1.23+r.id*.14)%1,Math.min(1,detail),r.id*13+5,workKind==='paved'?'Mason':'Carpenter');
 if(!detail)return;
 const move=(t*.36+r.id*.217)%1,go=move<.5,u=go?move*2:(1-move)*2;
 const bx=x-dx*(21-13*u)+dy*(off+2),by=y-dy*(21-13*u)-dx*(off+2),heading=go?a:a+Math.PI;
 actor3D('porter',bx,by,groundZ(bx,by),heading,13,'carry',(t*1.5+r.id*.11)%1,Math.min(1,detail),r.id*17+4,'Courier');
 M.base(bx,by,groundZ(bx,by),heading);
 if(workKind==='paved'){
  // A basket of dressed paving blocks visibly rides on the carry rig.
  M.box(5,0,11.8,5.8,8.3,1.2,0x795a3b);
  for(let i=0;i<3;i++)M.box(5,(i-1)*2.6,13.15,4.2,2.3,1.75,i%2?0xb9b7a9:0x949689)
 }
 M.base(x-dx*25+dy*(off+3),y-dy*25-dx*(off+3),groundZ(x-dx*25+dy*(off+3),y-dy*25-dx*(off+3)),a);
 for(let i=0;i<3;i++){
  if(workKind==='paved')M.box((i-1)*4.2,0,1.2,3.8,4,2.4,0xa19d8f);
  else M.rod([-4,(i-1)*2.5,1],[4,(i-1)*2.5,1],.85,0x895c35,.85,4)
 }
}
function roads3D12(g){
 const list=roadArray12(g);if(!list.length)return;
 const active=roadCrewIds12(g);
 for(const r of list){
  const len=roadLength12(r),{x:mx,y:my}=roadAt14(r,.5);
  if(typeof onScene==='function'&&!onScene(mx,my,len*.55+40))continue;
  if(typeof zoom!=='undefined'&&zoom<.48)continue; // atlas is enough here
  if(r.work>0){
   const start=Math.max(0,Math.min(1,1-r.work/r.maxWork)),buildKind=r.upgrade||r.kind;
   if(r.upgrade)roadRibbon12(r,r.kind,0,1);
   else{
    // The cleared earth is visible below the unfinished part.
    let n=Math.max(1,Math.ceil(len/21));
    for(let j=0;j<n;j++)roadQuad12(r,j/n,(j+1)/n,-roadPlans12[buildKind].width*.48,roadPlans12[buildKind].width*.48,0x957b59,.74)
   }
   roadRibbon12(r,buildKind,0,start);
   if(typeof zoom==='undefined'||zoom>.7){
    const {x,y}=roadAt14(r,start);
    M.base(x,y,groundZ(x,y));
    M.rod([-5,-5,0],[-5,-5,8],.65,0x7f5737,.55,4);M.rod([5,5,0],[5,5,8],.65,0x7f5737,.55,4);
    M.rod([-5,-5,4],[5,5,4],.55,0xe1a64d,.55,4)
    if(active.has(r.id))roadCrew3D12(r,start,g)
   }
  }else roadRibbon12(r,r.kind,0,1)
 }
}
function roadPreview12(g,k,a,b,cross=false,control=null){
 const q=quoteRoad12(g,k,a,b,cross,control);
 if(q.plan)roadRibbon12({...q.plan,id:0},k,0,1,true,q.ok?0xb4c58b:0xb65f4e);
 if(roadValidPos12(b)&&typeof M!=='undefined')for(const site of g.sites||[]){
  if(Math.hypot(site.x-b.x,site.y-b.y)>210)continue;
  for(const port of plotRoadPorts17(site,roadPlans12[k].width)){
   M.base(port.x,port.y,groundZ(port.x,port.y));M.gem(0,0,1.3,3.3,3.3,1.4,0xe8cf83,6,2)
  }
 }
 return q
}
function roadOptions12(g,selected=''){
 const total=roadTotals12(g),label=k=>roadPlans12[k].name;
 let html=(typeof layoutTools14==='function'?layoutTools14('road'):'')+'<p>Drag a road or choose Curve to set start, end and bend handle. Click a dirt track with Paved road selected to upgrade it. Remove restores terrain. Roads attach to four access points on buildings or nearby road endpoints. Villagers prefer completed roads and walk more slowly off-road.</p><p><strong>'+Math.round(total.length)+' paces built</strong> · '+total.building+' queued · '+roadDaily12(g)+' crowns/day from road-linked trade.</p>';
 for(const [k,d] of Object.entries(roadPlans12)){
  const price=k==='track'?'1 timber / 48 paces':'1 timber + 2 stone / 48 paces';
  html+='<button class="row '+(selected===k?'chosen':'')+'" data-cmd="place:'+k+'"><span style="align-self:center;min-width:34px;font-size:22px;color:#caaf79">'+(k==='track'?'╱':'▦')+'</span><span><strong>'+d.name+'</strong><small class="goal">'+price+'</small><br>'+d.desc+(k==='paved'?'<br>Paving a dirt track costs stone only.':'')+'</span></button>'
 }
 if(total.building)html+='<p class="caution">Construction uses spare workers. Release workers in Stores if work stalls.</p>';
 const list=roadArray12(g).slice(-7).reverse();
 if(list.length)html+='<div class="divider">Recent roads</div>';
 for(const r of list){
  const name=(r.upgrade?'Paving '+label(r.kind):label(r.kind))+' · '+Math.round(roadLength12(r))+' paces',status=r.work?'Building '+Math.floor(100*(1-r.work/r.maxWork))+'%':'Complete';
  html+='<div class="row"><span>'+name+'<br><small>'+status+'</small></span><button class="act" data-cmd="roadFocus12:'+r.id+'">View</button><button class="act" title="Remove this road" data-cmd="roadRemove12:'+r.id+'">Remove</button></div>'
 }
 return html
}
function roadIssue12(key){
 const [cmd,a]=String(key).split(':');if(cmd!=='roadFocus12'&&cmd!=='roadRemove12')return false;
 const id=Number(a),r=roadArray12(s).find(p=>p.id===id);
 if(!r)return true;
 if(cmd==='roadFocus12'){center(roadAt14(r,.5),1.2);return true}
 const reason=removeRoad12(s,id);
 if(typeof note==='function')note(reason||'Road removed');if(!reason){dirty=true;landStamp='';refresh(true);if(typeof save==='function')save('auto')}
 return true
}
if(typeof module!=='undefined')module.exports={plotRoadPorts17,snapRoadPort17,snapPlotRoad17,roadPlotOverlap17,npcRoadPace17,roadAt14,roadCurve14,roadSamples14,roadPlans12,isRoadPlan12,roadLength12,roadDistance12,roadSurface12,roadSpeed12,roadClear12,quoteRoad12,placeRoad12,removeRoad12,roadTick12,roadCrewIds12,roadDaily12,roadTotals12,roadStamp12,roadTerrain12,validateRoads12};
