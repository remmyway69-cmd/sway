'use strict';
// Yard dressing is decorative, not new inventory or a simulation entity.
// All parking places use the authored bounding footprint, a small spatial
// index, and the real roads/terrain. No cart is placed on a built road.
const yardTypes23=Object.freeze({
 wood:'loggingwagon',farm:'handcart',market:'merchantwagon',store:'freightwagon',
 workshop:'handcart',mill:'freightwagon',inn:'merchantwagon',pit:'handcart'
});
const propBounds23=Object.freeze({
 freightwagon:[-1.49,2.638,-.967,.967],loggingwagon:[-1.575,2.528,-.967,.967],
 handcart:[-.835,1.799,-.682,.682],merchantwagon:[-1.49,2.638,-.967,.967],
 troughrack:[-.96,.96,-.38,.725]
});
const propPlanCache23=new WeakMap();
function propsAABB23(type,x,y,turn,scale){
 const [a,b,c,d]=propBounds23[type],C=[1,0,-1,0][turn],S=[0,1,0,-1][turn];
 const corners=[[a,c],[a,d],[b,c],[b,d]].map(([i,j])=>[x+(i*C-j*S)*scale,y+(i*S+j*C)*scale]);
 return {l:Math.min(...corners.map(p=>p[0])),r:Math.max(...corners.map(p=>p[0])),
  t:Math.min(...corners.map(p=>p[1])),b:Math.max(...corners.map(p=>p[1])),corners}
}
function propsOverlap23(a,b,margin=0){return a.l<b.r+margin&&a.r>b.l-margin&&a.t<b.b+margin&&a.b>b.t-margin}
function propsIndex23(){
 const grid=new Map(),size=128,visit=(r,f)=>{for(let j=Math.floor(r.t/size);j<=Math.floor(r.b/size);j++)for(let i=Math.floor(r.l/size);i<=Math.floor(r.r/size);i++)f(i+','+j)};
 return {add(r){visit(r,k=>{let v=grid.get(k);if(!v)grid.set(k,v=[]);v.push(r)})},
  hit(r,margin=0){let blocked=false;visit({l:r.l-margin,r:r.r+margin,t:r.t-margin,b:r.b+margin},k=>{if(!blocked&&grid.get(k)?.some(p=>propsOverlap23(r,p,margin)))blocked=true});return blocked}};
}
function propsPlan23(g){
 const result=[],index=propsIndex23();
 for(const b of g.sites){
  const [w,h]=plotBounds13(b);index.add({l:b.x-w,r:b.x+w,t:b.y-h,b:b.y+h})
  // Physical resource racks sit behind storage buildings. Do not overlap their
  // visible stock piles (stock may be empty at the time the cart is placed).
  if(['hall','towncentre','store'].includes(b.k)){
   const turn=plotTurn13(b),depth=turn%2?w:h,p=plotOffset13(b,0,depth+28);
   index.add({l:p.x-27,r:p.x+27,t:p.y-27,b:p.y+27})
  }
 }
 function choose(b,type,scale,flip){
  const local=plotBounds13({...b,rot:0}),w=local[0],h=local[1],t=plotTurn13(b);
  // Choose the side-yard first, preserving the axis through the front door;
  // the opposite side and outer corners are fallback parking spaces.
  const sign=(b.id+flip)%2?1:-1;
  const candidates=[
   [sign*(w+23),-h-17,0],[sign*(w+23),h+17,2],
   [-sign*(w+23),-h-17,2],[-sign*(w+23),h+17,0],
   [w+31,0,1],[-w-31,0,3],
   [sign*(w*.73),-h-39,0],[-sign*(w*.73),-h-39,2],
   [sign*(w*.73),h+39,0],[-sign*(w*.73),h+39,2]
  ];
  for(const [u,v,a] of candidates){
   const p=plotOffset13(b,u,v),turn=(a+t)%4,r=propsAABB23(type,p.x,p.y,turn,scale);
   if(index.hit(r,5))continue;
   const mx=(r.l+r.r)/2,my=(r.t+r.b)/2,rad=Math.hypot(r.r-r.l,r.b-r.t)*.5;
   if(r.l<borderland.left+8||r.r>borderland.right-8||r.t<borderland.top+8||r.b>borderland.bottom-8)continue;
   if(typeof wet==='function'&&[...r.corners,[mx,my]].some(q=>wet(q[0],q[1])))continue;
   if(typeof roadClear12==='function'&&roadClear12(g,mx,my,rad+4))continue;
   if(typeof wallGap==='function'&&g.forts?.some(f=>wallGap({x:mx,y:my},f)<rad+5))continue;
   if(typeof treeQuery==='function'&&treeQuery(mx,my,rad+8,rad+8).some(o=>Math.abs(o.x-mx)<(r.r-r.l)*.5+6&&Math.abs(o.y-my)<(r.b-r.t)*.5+6))continue;
   // Preserve field rows and pond scenery. A corner test avoids placing
   // carts on an undercut river bank or a sharp height discontinuity.
   if(typeof poolQuery22==='function'&&poolQuery22(mx,my,rad+90,rad+90).some(o=>Math.hypot(o.x-mx,o.y-my)<rad+o.radius+5))continue;
   if(typeof fieldQuery==='function'&&fieldQuery(mx,my,rad+120,rad+120).some(o=>Math.hypot(o.x-mx,o.y-my)<rad*.65+68*o.z))continue;
   if(typeof groundZ==='function'){
    const heights=[...r.corners,[mx,my]].map(q=>groundZ(q[0],q[1]));
    if(Math.max(...heights)-Math.min(...heights)>scale*.24)continue
   }
   index.add(r);result.push({site:b.id,type,scale,x:p.x,y:p.y,turn,bounds:r});return true
  }
  return false
 }
 for(const b of g.sites){
  if(b.build||b.breaking||!yardTypes23[b.k])continue;
  choose(b,yardTypes23[b.k],15,0);
  if(b.k==='farm'&&(b.lv||1)>=2)choose(b,'troughrack',15,1)
 }
 return result
}
function propsLayout23(g){
 // Geometry changes are rare; never recalculate spatial placement each
 // render frame. Recheck at 2 Hz in case a build finishes or trees regrow.
 const now=typeof performance!=='undefined'?performance.now():Date.now(),rev=typeof landRevision!=='undefined'?landRevision:0;
 let p=propPlanCache23.get(g);if(p&&p.rev===rev&&now-p.check<500)return p.plan;
 const stamp=[rev,g.day,g.sites.map(b=>[b.id,b.k,b.x,b.y,b.rot,b.lv,!!b.build,!!b.breaking].join('.')).join(','),typeof roadStamp12==='function'?roadStamp12(g):''].join('/');
 if(p&&p.stamp===stamp){p.check=now;p.rev=rev;return p.plan}
 p={rev,stamp,check:now,plan:propsPlan23(g)};propPlanCache23.set(g,p);return p.plan
}
function propsGround23(p){
 const t=p.turn,C=[1,0,-1,0][t],S=[0,1,0,-1][t],side=p.type==='handcart'?.545:p.type==='troughrack'?.24:.83;
 const axles=p.type==='handcart'?[-.21,.65]:p.type==='troughrack'?[-.72,.72]:[-.95,.87];
 let floor=Infinity;
 for(const a of axles)for(const b of [-side,side]){
  const x=p.x+(a*C-b*S)*p.scale,y=p.y+(a*S+b*C)*p.scale;floor=Math.min(floor,groundZ(x,y))
 }
 return floor
}
function propsScene23(g){
 if(typeof assetWorld21!=='function'||typeof blenderProps23==='undefined')return;
 const room=typeof roomFor21==='function'&&roomFor21(g);if(room)return;
 const visible=[];
 for(const p of propsLayout23(g)){
  if(!onScene(p.x,p.y,57))continue;
  const z=propsGround23(p),distance=perspective13()?Math.hypot(p.x-view3.eye[0],p.y-view3.eye[1],z-view3.eye[2]):Math.hypot(p.x-cam.x,p.y-cam.y);
  const pixels=(p.type==='merchantwagon'?42:31)*(perspective13()?view3.focal/Math.max(25,distance):zoom);
  if(pixels<6)continue;
  visible.push({p,z,pixels,distance})
 }
 // Reuse instanced meshes, including the low art-authored variant. Prefer
 // the few visually dominant carriages; distant villages keep silhouettes.
 visible.sort((a,b)=>b.pixels-a.pixels||a.distance-b.distance);
 const pressure=Math.max(.40,Math.min(1,view3.loadBudget22??1)),hiBudget=Math.floor((view3.software?0:6)*pressure);
 for(let i=0;i<visible.length;i++){
  const {p,z,pixels}=visible[i],high=i<hiBudget&&pixels>72;
  // Extremely distant props need no model at all; their building remains.
  if(i>100&&pixels<20)continue;
  assetWorld21(p.type+'23_'+(high?'hi':'lo'),p.x,p.y,z,p.turn*Math.PI/2,p.scale)
 }
}
if(typeof module!=='undefined')module.exports={propBounds23,propsAABB23,propsOverlap23,propsPlan23};
