'use strict';
// Metres convert to 18 map units. Physics runs independently of strategy time.
const PHYSICS_DT=1/120, GRAVITY=9.81*18;
function newTraveller(){
 return {x:1450,y:973,vx:0,vy:0,z:0,vz:0,energy:100,stride:0,face:1,mounted:false,visited:[],target:0,ground:'Road',tired:false}
}
function waypostAt(p){return farPosts.reduce((best,o)=>dist(p,o)<(best?dist(p,best):115)?o:best,null)}
function visitPost(g){
 const h=g.hero,o=waypostAt(h);
 if(!o)return 'Come within 115 paces of a waystation.';
 if(h.z>0)return 'Land first.';
 if(h.visited.includes(o.id))return o.name+' is open for construction.';
 h.visited.push(o.id);change(g,o.reward);h.energy=100;
 // Claims are idempotent across all co-op explorers, not tied to mutable RNG.
 if(typeof relicAward15==='function')relicAward15(g,'post',o.id,['cave','ruin'].includes(o.kind)?2:1);

 let next=farPosts.filter(m=>!h.visited.includes(m.id)).sort((a,b)=>dist(h,a)-dist(h,b))[0];
 h.target=next?.id??-1;
 log(g,o.name+' · '+costs(o.reward));
 if(farPosts.slice(0,12).every(p=>h.visited.includes(p.id))&&!g.awards.includes('Keeper of the roads')){
  g.awards.push('Keeper of the roads');change(g,{gold:200});log(g,'Keeper of the roads · 200 crowns')
 }
 if(farPosts.length>=30&&farPosts.slice(0,30).every(p=>h.visited.includes(p.id))&&!g.awards.includes('Trailblazer of the Shires')){
  g.awards.push('Trailblazer of the Shires');change(g,{gold:400,gear:20});log(g,'Trailblazer of the Shires · 400 crowns and 20 arms')
 }
 if(farPosts.some(p=>p.kind==='cave')&&farPosts.filter(p=>p.kind==='cave').every(p=>h.visited.includes(p.id))&&!g.awards.includes('Warden of the deep')){g.awards.push('Warden of the deep');change(g,{gold:160,iron:35});log(g,'Warden of the deep · 160 crowns and 35 iron')}
 return ''
}
function vault(h){
 if(h.z>.001||h.vz>0||h.energy<12)return false;
 h.vz=h.mounted?71:58;h.energy-=12;return true
}
function buildRoadSegments(roads){
 return roads.flatMap(path=>path.slice(1).map(([x2,y2],i)=>{
  const [x,y]=path[i],dx=x2-x,dy=y2-y;
  return {x,y,dx,dy,l:dx*dx+dy*dy||1}
 }))
}
function onPath(x,y,segments,r=18){
 for(let o of segments){
  let dx=x-o.x,dy=y-o.y;
  let t=clamp((dx*o.dx+dy*o.dy)/o.l,0,1);
  if((dx-t*o.dx)**2+(dy-t*o.dy)**2<r*r)return true
 }
 return false
}
// Spatial hash shared by terrain rendering and collision. Only neighbouring cells are visited.
function spatial(items){
 let index=new Map();
 for(let item of items){
  let k=Math.floor(item.x/180)+128*Math.floor(item.y/180);
  if(!index.has(k))index.set(k,[]);
  index.get(k).push(item)
 }
 return (x,y,w,h)=>{
  const list=[];
  for(let j=Math.floor((y-h)/180);j<=Math.floor((y+h)/180);j++)
   for(let i=Math.floor((x-w)/180);i<=Math.floor((x+w)/180);i++){
    const bucket=index.get(j*128+i);if(bucket)list.push(...bucket)
   }
  return list
 }
}
// Project back to contact. Cancel only inward velocity so the rider slides along walls.
function repel(h,nx,ny,d){
 h.x+=nx*d;h.y+=ny*d;
 let v=Math.min(0,h.vx*nx+h.vy*ny);h.vx-=nx*v;h.vy-=ny*v
}
function resolveContact(h,x,y,w,b,r){
 let dx=h.x-x,dy=h.y-y,ox=dx-clamp(dx,-w,w),oy=dy-clamp(dy,-b,b);
 let m=ox*ox+oy*oy;if(m>=r*r)return;
 if(m>.000001){m=Math.sqrt(m);repel(h,ox/m,oy/m,r-m)}
 else if(w-Math.abs(dx)<b-Math.abs(dy))repel(h,dx<0?-1:1,0,w+r-Math.abs(dx));
 else repel(h,0,dy<0?-1:1,b+r-Math.abs(dy))
}
function isBridgeLane(x,y){return ford.some(z=>Math.abs(z-y)<18&&Math.abs(river(z)-x)<100)}
// Use true ground distance, independent of camera angle.
// Drive the very same stance lengths used by the skeletal bake, AFTER collisions.
function plantFeet(o,dx,dy,scale,run=false,mount=false,dt=PHYSICS_DT,gaitMix=Number(run)){
 const metres=Math.hypot(dx,dy)/scale;
 if(metres<.000001){o.stepping=false;return false}
 const direction=Math.atan2(dy,dx),old=Number.isFinite(o.heading)?o.heading:direction;
 const delta=Math.atan2(Math.sin(direction-old),Math.cos(direction-old));
 const next=old+clamp(delta,-dt*(mount?8:13),dt*(mount?8:13));
 o.heading=Math.atan2(Math.sin(next),Math.cos(next));o.stepping=true;o.running=run;
 const cycle=mount?(run?4.35:2.52):(1.52+1.14*clamp(gaitMix,0,1));
 const phase=o.phase||0,advance=metres/cycle;
 o.phase=(phase+advance)%1;
 return Math.floor(phase*2)!==Math.floor((phase+advance)*2)
}
function travelTick(h,controls,world,dt=PHYSICS_DT){
 if(h.room21&&typeof roomMove21==='function'){const event=roomMove21(world,h,controls,dt);if(event!==null)return event}
 const {weather,sites,near,roads}=world;
 const mounted=h.mounted,rad=mounted?8:5;
 let oldX=h.x,oldY=h.y,wasUp=h.z>0;
 let dx=controls.x,dy=controls.y,mag=Math.hypot(dx,dy);
 if(mag){dx/=mag;dy/=mag;if(dx)h.face=Math.sign(dx)}
 const road12=typeof roadSurface12==='function'?roadSurface12(world,h.x,h.y):'';
 let paved=!!road12||onPath(h.x,h.y,world.paths||[],9)||isBridgeLane(h.x,h.y)||((typeof segments!=='undefined'&&roads===segments&&typeof roadNear==='function')?roadNear(h.x,h.y):onPath(h.x,h.y,roads));
 let snow=weather==='Snow'||weather==='Frost',rain=weather==='Rain';
 let rough=!paved&&(Math.sin(h.x*.013)+Math.cos(h.y*.014)>.83);
 h.ground=paved?'Road':snow?'Snow':rain?'Mud':Math.abs(h.x-river(h.y))<87?'Sand':rough?'Heather':'Grass';
 if(h.energy>20)h.tired=false;
 const fast=mag&&controls.fast&&!h.tired&&h.energy>0;
 h.energy=clamp(h.energy+dt*(fast?mounted?-8:-12:h.z>0?0:mag?6:13),0,100);
 if(!h.energy)h.tired=true;
 let speed=(mounted?fast?234:133:fast?106:43)*(road12?roadPlans12[road12].speed:paved?1.18:snow?.77:rain?.79:rough?.82:1);
 if(mag&&!paved&&typeof groundZ==='function'){const slope=(groundZ(h.x+dx*16,h.y+dy*16)-groundZ(h.x,h.y))/16;speed*=clamp(1-slope*.48,.59,1.09)}
 // Force limited traction. Braking and turning take longer in mud, frost or mid-jump.
 let grip=(snow?.48:rain?.67:1)*(mounted?440:225)*(!mag?2.85:h.vx*dx+h.vy*dy<0?1.85:1)*(h.z>0?.14:1);
 let vx=dx*speed-h.vx,vy=dy*speed-h.vy,k=Math.min(1,grip*dt/(Math.hypot(vx,vy)||1));
 h.vx+=vx*k;h.vy+=vy*k;
 if(typeof physics14!=='undefined')physics14.travel(world,h,h.x+dt*h.vx,h.y+dt*h.vy,rad);
 else{h.x+=dt*h.vx;h.y+=dt*h.vy}
 h.vz-=GRAVITY*dt;h.z+=dt*h.vz;
 if(h.z<=0){h.z=0;h.vz=0}
 let local=typeof physics14==='undefined'?near(h.x,h.y,130,130):[];
 for(let pass=0;pass<2;pass++){
  if(typeof physics14==='undefined'){
  for(let f of world.forts||[]){
   if(f.open||f.build||f.kind==='keg'||Math.abs(h.x-f.x)>60||Math.abs(h.y-f.y)>60)continue;
   const [w,b]=wallSize(f);resolveContact(h,f.x,f.y,w,b,rad)
  }
  for(let b of sites){
   if(Math.abs(h.x-b.x)>133||Math.abs(h.y-b.y)>133)continue;
   let size=(b.k==='hall'||b.k==='towncentre'?78:b.k==='shrine'?61:b.k==='tower'?30:b.k==='mill'?34:39)*(b.lv>1?1.14:1);
   const [w,depth]=typeof plotBounds13==='function'?plotBounds13(b):[size,size*.41];resolveContact(h,b.x,b.y,w,depth,rad)
  }
  for(let o of local){
   if(o.tree&&o.s>49)resolveContact(h,o.x,o.y,0,0,rad+o.s*.035);
   if(o.pic===12)resolveContact(h,o.x,o.y,o.s*.34,o.s*.16,rad);
   if(o.pic===14&&h.z<6)resolveContact(h,o.x,o.y,0,0,rad+7);
   if(o.rail&&h.z<4.5)resolveContact(h,o.x,o.y,o.w,o.d,rad)
  }
  for(let o of farPosts)resolveContact(h,o.x,o.y,o.id>=12?40:34,o.id>=12?29:17,rad);
  for(let o of rocks)resolveContact(h,o.x,o.y,43,28,rad);
  }
  // Bridges have raised curbs. A jump never bypasses the river.
  let y0=ford.find(y=>Math.abs(h.y-y)<32&&Math.abs(h.x-river(y))<102);
  if(y0!==undefined&&Math.abs(oldY-y0)<=17&&Math.abs(h.x-river(y0))<89){
   if(Math.abs(h.y-y0)>17){h.y=y0+Math.sign(h.y-y0)*17;h.vy=0}
  }
  let x=river(h.y),d=h.x-x,bank=60+rad;
  if(Math.abs(d)<bank&&!isBridgeLane(h.x,h.y)){
   let dir=oldX>=river(oldY)?1:-1,slope=95/139*Math.cos(h.y/139)-.19;
   let scale=Math.hypot(1,slope);
   repel(h,dir/scale,-dir*slope/scale,(bank-dir*d)/scale)
  }
  let nx=clamp(h.x,borderland.left+rad,borderland.right-rad),ny=clamp(h.y,borderland.top+rad,borderland.bottom-rad);
  if(h.x!==nx){h.x=nx;h.vx=0}if(h.y!==ny){h.y=ny;h.vy=0}
 }
 const deltaX=h.x-oldX,deltaY=h.y-oldY;
 if(h.z>0){h.stepping=false;return ''}
 const run=Math.hypot(h.vx,h.vy)>(mounted?166:62);
 const foot=plantFeet(h,deltaX,deltaY,16.5,run,mounted,dt,mounted?Number(run):clamp((Math.hypot(h.vx,h.vy)-43)/32,0,1));
 if(foot)h.stride++;
 return wasUp?'land':foot?'step':''
}
