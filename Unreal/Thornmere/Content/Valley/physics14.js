'use strict';
// Shared collision geometry and authoritative, bounded-flight projectiles.
// Coordinates are valley paces; the strategy clock advances in 20 Hz steps,
// each of which advances projectiles at 60 Hz. Cosmetic debris is independent.
const physics14=(()=>{
 const STEP=1/60,CELL=96,MAX_SHOTS=80,EPS=0.00001;
 const worlds=new WeakMap(),geometry=new WeakMap(),detours=new WeakMap();
 const stats={sweeps:0,contacts:0,launched:0,impacts:0,blocked:0,overflow:0,active:0};
 const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
 function grid(items,cell=CELL){
  const cells=new Map(),key=(x,y)=>x+':'+y;
  for(const q of items)for(let y=Math.floor((q.y-q.h)/cell);y<=Math.floor((q.y+q.h)/cell);y++)for(let x=Math.floor((q.x-q.w)/cell);x<=Math.floor((q.x+q.w)/cell);x++){
   const k=key(x,y);let a=cells.get(k);if(!a){a=[];cells.set(k,a)}a.push(q)
  }
  return (x,y,X,Y,pad=0)=>{
   const list=[],seen=new Set();
   for(let j=Math.floor((Math.min(y,Y)-pad)/cell);j<=Math.floor((Math.max(y,Y)+pad)/cell);j++)for(let i=Math.floor((Math.min(x,X)-pad)/cell);i<=Math.floor((Math.max(x,X)+pad)/cell);i++){
    const a=cells.get(key(i,j));if(a)for(const p of a)if(!seen.has(p)){seen.add(p);list.push(p)}
   }
   return list
  }
 }
 // Slab intersection returns first entry and its outward normal. Starting
 // within the volume is distinct from entering it, so existing overlap
 // is handled by the motor instead of creating a stuck zero-time sweep.
 function slab(a,b,lo,hi){
  let entry=0,exit=1,axis=-1,sign=0;
  for(let i=0;i<a.length;i++){
   const d=b[i]-a[i];
   if(Math.abs(d)<EPS){if(a[i]<=lo[i]+EPS||a[i]>=hi[i]-EPS)return null;continue}
   let t=(lo[i]-a[i])/d,u=(hi[i]-a[i])/d,n=-1;
   if(t>u){[t,u]=[u,t];n=1}
   if(t>=entry){entry=t;axis=i;sign=n}exit=Math.min(exit,u);
   if(entry>exit||exit<0||entry>1)return null
  }
  if(axis<0||entry<0||exit<=EPS)return null;
  const normal=Array(a.length).fill(0);normal[axis]=sign;
  return {t:entry,normal}
 }
 const box2=(q,r)=>[[q.x-q.w-r,q.y-q.h-r],[q.x+q.w+r,q.y+q.h+r]];
 function rotatePoint(q,a){if(q.yaw===undefined)return a;const c=Math.cos(q.yaw),s=Math.sin(q.yaw),x=a[0]-q.x,y=a[1]-q.y;return [q.x+x*c+y*s,q.y-x*s+y*c,...a.slice(2)]}
 function unrotate(q,a,normal=false){if(q.yaw===undefined)return a;const c=Math.cos(q.yaw),s=Math.sin(q.yaw),x=a[0]-(normal?0:q.x),y=a[1]-(normal?0:q.y);return [(normal?0:q.x)+x*c-y*s,(normal?0:q.y)+x*s+y*c,...a.slice(2)]}
 function localBox(q){return q.yaw===undefined?q:{...q,w:q.hw,h:q.hh}}

 function box3(q,r,ground){
  const z=q.z??(q.z=ground(q.x,q.y));
  return [[q.x-q.w-r,q.y-q.h-r,z-r],[q.x+q.w+r,q.y+q.h+r,z+q.height+r]]
 }
 function trace(query,a,b,r=0,predicate=()=>true,ground=()=>0){
  stats.sweeps++;let best=null;
  for(const q of query(a[0],a[1],b[0],b[1],r)){
   if(!predicate(q))continue;
   if(a.length===3&&q.z===undefined)q.z=ground(q.x,q.y);
   const box=localBox(q),[lo,hi]=a.length===3?box3(box,r,ground):box2(box,r),hit=slab(rotatePoint(q,a),rotatePoint(q,b),lo,hi);
   if(hit&&(!best||hit.t<best.t)){best={...hit,normal:unrotate(q,hit.normal,true),body:q}}
  }
  if(best)stats.contacts++;
  return best
 }
 function motor(p,dx,dy,r,query,predicate=()=>true){
  // Recover bodies whose old save or a closing gate leaves them overlapping.
  let x=p.x,y=p.y;
  for(let pass=0;pass<2;pass++){
   let moved=false;
   for(const q of query(x,y,x,y,r)){
    if(!predicate(q))continue;
    const [lo,hi]=box2(localBox(q),r);let [X,Y]=rotatePoint(q,[x,y]);
    if(X<=lo[0]+EPS||X>=hi[0]-EPS||Y<=lo[1]+EPS||Y>=hi[1]-EPS)continue;
    const d=[X-lo[0],hi[0]-X,Y-lo[1],hi[1]-Y];let k=d.indexOf(Math.min(...d));
    if(k===0)X=lo[0]-.015;else if(k===1)X=hi[0]+.015;else if(k===2)Y=lo[1]-.015;else Y=hi[1]+.015;
    [x,y]=unrotate(q,[X,Y]);
    moved=true
   }
   if(!moved)break
  }
  let vx=dx,vy=dy,blocked=false;
  for(let i=0;i<3&&(Math.abs(vx)+Math.abs(vy)>EPS);i++){
   const hit=trace(query,[x,y],[x+vx,y+vy],r,predicate);
   if(!hit){x+=vx;y+=vy;break}
   blocked=true;
   const t=Math.max(0,hit.t-.002/(Math.hypot(vx,vy)||1));
   x+=vx*t;y+=vy*t;
   vx*=1-t;vy*=1-t;
   const [nx,ny]=hit.normal,d=Math.min(0,vx*nx+vy*ny);vx-=nx*d;vy-=ny*d;
   if(Number.isFinite(p.vx+p.vy)){const v=Math.min(0,p.vx*nx+p.vy*ny);p.vx-=nx*v;p.vy-=ny*v}
   x+=nx*.015;y+=ny*.015
  }
  p.x=x;p.y=y;return blocked
 }
 const floor=(x,y)=>typeof groundZ==='function'?groundZ(x,y):0;
 const height=b=>b.k==='towncentre'?(b.lv===3?135:b.lv===2?94:84):({hall:92,towncentre:84,shrine:86,tower:86,mill:70,barracks:50,home:48,store:46,forge:37,market:25,wood:19,farm:7,pit:9,well:16,inn:60,workshop:40}[b.k]||42)*(b.lv>1?1.11:1);
 function statics(g){
  const sites=g.sites||[],forts=g.forts||[],key=sites.map(b=>[b.id,b.x,b.y,b.k,b.lv,b.rot||0,b.breaking>0&&b.breaking<1,!!b.build]).join(';')+'|'+forts.map(b=>[b.id,b.x,b.y,b.cross,b.yaw14,!!b.open,!!b.build,b.hp>0]).join(';')+'|'+(g.hall===0);
  const old=geometry.get(sites);if(old?.key===key)return old.query;
  const list=[];
  for(const b of sites){
   if(b.k==='hall'&&g.hall===0||b.breaking>0&&b.breaking<1)continue;
   const [w,h]=typeof plotBounds13==='function'?plotBounds13(b):[34,16];
   list.push({id:b.id,x:b.x,y:b.y,w,h,height:b.build?8:height(b),material:['hall','shrine','well','pit','tower'].includes(b.k)?'stone':'wood',type:'site',low:!!b.build||b.k==='farm'||b.k==='pit'})
  }
  for(const b of forts){
   if(b.open||b.build||b.hp<=0||b.kind==='keg')continue;
   const [w,h]=typeof wallSize==='function'?wallSize(b):[32,6];
   const [hw,hh]=typeof wallLocal14==='function'?wallLocal14(b):[w,h],yaw=typeof wallYaw14==='function'?wallYaw14(b):0;
   list.push({id:b.id,x:b.x,y:b.y,w,h,hw,hh,yaw,height:({stonewall:27,wall:25,gate:33,stakes:10,bell:42,ballista:22}[b.kind]||18),material:b.kind==='stonewall'?'stone':'wood',type:'fort'})
  }
  // Fixed rock outcrops and public landmarks also block direct flight.
  if(typeof rocks!=='undefined')for(const b of rocks)list.push({x:b.x,y:b.y,w:37,h:22,height:29,material:'stone',type:'rock'});
  if(typeof farPosts!=='undefined')for(const b of farPosts)list.push({x:b.x,y:b.y,w:27,h:15,height:32,material:'stone',type:'landmark'});
  const query=grid(list);geometry.set(sites,{key,query});return query
 }
 function localProps(g,query,a,b,r){
  const near=g.near;if(typeof near!=='function')return query;
  const items=[];
  for(const o of near((a.x+b.x)*.5,(a.y+b.y)*.5,Math.abs(a.x-b.x)*.5+r+72,Math.abs(a.y-b.y)*.5+r+72)){
   if(o.tree&&o.s>49)items.push({x:o.x,y:o.y,w:o.s*.035,h:o.s*.035,height:o.s*.7,material:'wood',type:'tree'});
   else if(o.pic===12)items.push({x:o.x,y:o.y,w:o.s*.34,h:o.s*.16,height:o.s*.36,material:'stone',type:'rock'});
   else if(o.pic===14)items.push({x:o.x,y:o.y,w:7,h:7,height:6,material:'wood',type:'prop'});
   else if(o.rail)items.push({x:o.x,y:o.y,w:o.w,h:o.d,height:4.5,material:'wood',type:'prop'})
  }
  return (x,y,X,Y,pad)=>query(x,y,X,Y,pad).concat(items)
 }
 function travel(g,h,x,y,rad){
  const query=g.geometry14||(g.geometry14=statics(g));
  const all=localProps(g,query,h,{x,y},rad);
  // Jump over short obstacles, but not walls or buildings.
  return motor(h,x-h.x,y-h.y,rad,all,q=>h.z<q.height)
 }
 // Local waypoint choice has a sticky corner until the unit reaches it.
 // This is a bounded steering detour, not a world-scale pathfinding rewrite.
 function steer(g,a,dest,dx,dy,r=6){
  const query=g, len=Math.hypot(dx,dy);if(len<EPS)return;
  let p=detours.get(a);
  if(p&&(Math.hypot(p.tx-dest.x,p.ty-dest.y)>140||Math.hypot(a.x-p.x,a.y-p.y)<5))p=null;
  if(!p){
   let vx=dest.x-a.x,vy=dest.y-a.y,d=Math.hypot(vx,vy),reach=Math.min(d,105);
   const hit=trace(query,[a.x,a.y],[a.x+vx/(d||1)*reach,a.y+vy/(d||1)*reach],r,q=>!q.low);
   if(hit&&Math.hypot(dest.x-hit.body.x,dest.y-hit.body.y)>Math.max(hit.body.w,hit.body.h)+r+4){
    const q=hit.body,margin=r+9,choices=[];
    for(const X of [-1,1])for(const Y of [-1,1]){
     const c={x:q.x+X*(q.w+margin),y:q.y+Y*(q.h+margin),tx:dest.x,ty:dest.y};
     if(!trace(query,[a.x,a.y],[c.x,c.y],r,o=>!o.low))choices.push(c)
    }
    choices.sort((u,v)=>Math.hypot(u.x-a.x,u.y-a.y)+Math.hypot(u.x-dest.x,u.y-dest.y)-Math.hypot(v.x-a.x,v.y-a.y)-Math.hypot(v.x-dest.x,v.y-dest.y));p=choices[0]||null
   }
  }
  if(p){detours.set(a,p);const d=Math.hypot(p.x-a.x,p.y-a.y)||1;dx=(p.x-a.x)*Math.min(1,len/d);dy=(p.y-a.y)*Math.min(1,len/d)}else detours.delete(a);
  motor(a,dx,dy,r,query,q=>!q.low)
 }
 function clear(g,a,b,z=14){
  return !trace(statics(g),[a.x,a.y,floor(a.x,a.y)+z],[b.x,b.y,floor(b.x,b.y)+z],.6,q=>(q.id===undefined||q.id!==a.id)&&!q.low,floor)
 }
 function pool(g){let w=worlds.get(g);if(!w){w={shots:[],serial:0,residue:0};worlds.set(g,w)}return w}
 function point(q,t){const u=limit(t/q.duration,0,1);return [q.x+(q.tx-q.x)*u,q.y+(q.ty-q.y)*u,q.z+(q.ez-q.z)*u+q.arc*4*u*(1-u)]}
 function launch(g,a,b,damage,fx,options={}){
  const state=pool(g);
  if(state.shots.length>=MAX_SHOTS){stats.overflow++;return false}
  const x=a.x,y=a.y;let tx=b?.x??options.tx,ty=b?.y??options.ty;
  if(typeof borderland!=='undefined'){tx=limit(tx,borderland.left,borderland.right);ty=limit(ty,borderland.top,borderland.bottom)}
  if(![x,y,tx,ty,damage].every(Number.isFinite)||damage<=0||Math.hypot(tx-x,ty-y)>500)return false;
  const distance=Math.hypot(tx-x,ty-y),bolt=a.kind==='ballista',duration=limit(distance/(bolt?565:365),.20,1.18);
  const q={shot:++state.serial,x,y,tx,ty,z:floor(x,y)+(a.k==='hall'?74:a.k==='tower'?70:bolt?19:20+(a.z||0)),ez:floor(tx,ty)+(b?14:1.5),arc:bolt?8+distance*.025:12+distance*.108,duration,age:0,damage,red:!!a.red,source:a,target:b?.id,hero:!!options.hero,bolt};
  state.shots.push(q);stats.launched++;stats.active=state.shots.length;
  fx({event:'launch14',shot:q.shot,x,y,tx,ty,z:q.z,ez:q.ez,arc:q.arc,duration,bolt,aid:a.id||0,hero:q.hero},null,0);
  return true
 }
 function heroBow(g,h,fx){
  const spec=typeof weaponSpec==='function'?weaponSpec(h):{range:215,damage:10};
  const a=h.heading||0,b=typeof getWeaponTarget==='function'?getWeaponTarget(h):null;
  // Aim at the enemy company's centre only after the actual aim-cone test.
  return launch(g,h,b,spec.damage,fx,{hero:true,tx:h.x+Math.cos(a)*spec.range,ty:h.y+Math.sin(a)*spec.range})
 }
 function impactTerrain(a,b){
  const n=Math.min(12,Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/5)));
  for(let j=1;j<=n;j++){const t=j/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;if(z<=floor(x,y)+.3)return t}
  return null
 }
 function tick(g,dt,hit,fx){
  const w=pool(g);if(!w.shots.length){w.residue=0;stats.active=0;return}
  w.residue+=Math.min(.20,dt);const query=statics(g);
  for(let steps=0;w.residue+EPS>=STEP&&steps<12;steps++,w.residue-=STEP){
   let count=0;
   for(const q of w.shots){
    const a=point(q,q.age),next=Math.min(q.duration,q.age+STEP),b=point(q,next);q.age=next;
    let contact=trace(query,a,b,.55,o=>o.id===undefined||o.id!==q.source.id,floor),t=contact?.t??2,body=contact?.body,enemy=null;
    const terrain=impactTerrain(a,b);if(terrain!==null&&terrain<t){t=terrain;body={material:'earth'}}
    const opponents=q.red?g.army:g.foes;
    for(const u of opponents||[]){
     if(!u.n)continue;const radius=8+Math.sqrt(u.n)*4.1;
     if(Math.abs(u.x-b[0])>radius+Math.abs(b[0]-a[0])+1||Math.abs(u.y-b[1])>radius+Math.abs(b[1]-a[1])+1)continue;
     const lo=[u.x-radius,u.y-radius,floor(u.x,u.y)+1],hi=[u.x+radius,u.y+radius,lo[2]+23];
     const v=slab(a,b,lo,hi);
     // On the final segment a target already overlapping the swept sphere
     // must also count, even if the segment began inside its formation.
     const inside=b.every((k,i)=>k>=lo[i]&&k<=hi[i]),time=v?.t??(inside?1:2);
     if(time<t){t=time;enemy=u;body=null}
    }
    if(t<=1||next>=q.duration-EPS){
     const at=t<=1?a.map((n,i)=>n+(b[i]-n)*t):b;
     stats.impacts++;if(body)stats.blocked++;
     fx({event:'impact14',shot:q.shot,x:at[0],y:at[1],z:at[2],material:enemy?'unit':body?.material||'earth',bolt:q.bolt},null,0);
     if(enemy)hit(q.source,enemy,q.damage,{projectile14:true,hero:q.hero,bolt:q.bolt,point:at});else if(typeof tactics17!=='undefined')tactics17.record(g,q.source,null,body?'Cover':'Miss',0,'steel',body?.material||'Projectile missed');
    }else w.shots[count++]=q
   }
   w.shots.length=count;if(!count){w.residue=0;break}
  }
  stats.active=w.shots.length
 }
 return {STEP,MAX_SHOTS,grid,slab,trace,motor,statics,travel,steer,clear,launch,heroBow,tick,point,stats,pool,floor}
})();
if(typeof module!=='undefined')module.exports=physics14;
