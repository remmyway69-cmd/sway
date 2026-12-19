'use strict';
// Small physical bodies in valley units. They never consume the campaign RNG.
// CPU and GPU paths share the same triangles, lighting and depth tests.
const fragments3=(()=>{
 const pieces=[],rings=[],gravity=9.81*18;
 const wood=[0x86522c,0xc08a53,0x684126,0xe6b776],stones=[0x72675b,0x9f9078,0xaa9e8b,0x615949],
  sparks=[0xffb236,0xffe79b,0xfff4da,0xffc753],soil=[0x91653d,0xaa8257,0xd4b780],
  leaves=[0x759533,0x9db340,0x476828,0xb8b953],sand=[0xf6d397,0xcc9a56,0xe1b777];
 let serial=0,lastClatter=-10,collisionIndex=null;
 function ripple(x,y,z,color,range,life,ground){
  if(rings.length>=8)rings.shift();
  rings.push({x,y,z,color,range,life,ground,age:0})
 }
 function surface(x,y){
  if(typeof s!=='undefined'&&s.hero&&Math.hypot(s.hero.x-x,s.hero.y-y)<16)return s.hero.ground;
  if(typeof isBridgeLane==='function'&&isBridgeLane(x,y))return 'Bridge';
  if(typeof river==='function'&&Math.abs(x-river(y))<77)return 'Sand';
  if(typeof terrain!=='undefined'&&terrain===3)return 'Snow';
  return 'Grass'
 }
 function emit(kind,x,y,z,energy=1){
  if(!Number.isFinite(x+y+z+energy)||energy<=0||!onScene(x,y,210,z))return;
  const slow=typeof view3!=='undefined'&&view3.software;
  let seed=(++serial*3797+x*173+y*47)|0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const power=Math.sqrt(Math.min(energy,3)),floor=groundZ(x,y);
  // Equal-area angles spread splinters around the contact without starbursts.
  function group(type,count,speed,lift,radius,life,palette,spread=0,height=0,delay=0){
   let angle=rand()*6.283;
   const n=Math.ceil(count*(slow?.6:1)*Math.min(1,power));
   for(let i=0;i<n;i++){
    angle+=2.39996+.37*rand();
    const cs=Math.cos(angle),sn=Math.sin(angle),force=speed*(.28+rand()*.84)*power;
    const d=Math.sqrt(rand())*spread,r=radius*(.63+rand()*.65);
    const length=type==='beam'?r*(3.4+rand()*4.6):type==='chip'?r*(2.7+rand()*2):r;
    const direction=rand()*6.283;
    pieces.push({type,x:x+cs*d,y:y+sn*d,z:Math.max(floor+r,z+rand()*height),
     vx:force*cs,vy:force*sn,vz:lift*(.38+rand()*.8)*power,r,length,age:-delay*rand(),
     yaw:direction,spin:(rand()-.5)*17,pitch:(rand()-.5)*1.28,life:life*(.78+rand()*.37),
     color:palette[Math.floor(rand()*palette.length)],rest:false,bounce:0})
   }
  }
  if(kind==='step'){
   const floorKind=surface(x,y);
   if(floorKind==='Bridge')return;
   const grass=floorKind==='Grass'||floorKind==='Heather';
   const color=grass?leaves:floorKind==='Sand'?sand:floorKind==='Snow'?[0xf6f5ed,0xcfd9de]:floorKind==='Mud'?[0x604630,0x7a5535]:soil;
   group(grass?'leaf':'grain',grass?4:6,14,grass?21:16,grass?.86:.66,.32,color,1.6);
   if(floorKind==='Sand'||floorKind==='Snow')group('dust',2,6,6,1.7,.38,color,1.3)
  }else if(kind==='wood'||kind==='hammer'||kind==='arrowhit'){
   group('chip',kind==='arrowhit'?4:7,23,36,.76,.68,wood,1);
   if(kind==='hammer')group('spark',4,39,44,.48,.18,sparks);
   else group('dust',2,9,9,1.7,.29,soil)
  }else if(kind==='steel'){
   group('spark',8,70,54,.65,.235,sparks);
   group('flash',1,0,0,2.6,.086,[0xffffd1])
  }else if(kind==='coins'){
   group('coin',9,19,85,1.86,1.29,[0xffc341,0xffdc69,0xf0a136],2,3,.16);
   group('spark',6,31,56,.44,.46,sparks,2)
  }else if(kind==='peal'){
   ripple(x,y,z,0xffdb7d,67,.88,false);
   ripple(x,y,z,0xd3a955,114,1.3,false)
  }else if(kind==='dust'){
   group('dust',8,21,16,4.1,.79,soil,9,1,.054);
   group('grain',10,24,39,1,.69,soil,8)
  }else if(kind==='break'||kind==='crash'){
   const big=kind==='crash',width=big?36:12;
   group('beam',big?10:6,35,50,big?2.3:1.68,4.24,wood,width,big?45:18,.16);
   group('stone',big?16:7,48,39,big?3.3:1.91,4.58,stones,width,big?35:11,.11);
   group('chip',big?21:11,52,61,1.06,1.23,wood,width,9);
   group('dust',big?15:8,27,22,big?9:5.2,1.35,[0xbca488,0x96806b,0xc3b59b],width,5,.37)
  }else if(kind==='blast'){
   // A second detonation can throw resting beams or redirect stones in flight.
   for(const p of pieces){
    if(p.type!=='beam'&&p.type!=='stone'&&p.type!=='chip')continue;
    const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy,p.z-z);
    if(d>=115)continue;
    const kick=power*120*(1-d/115);
    p.rest=false;p.bounce=0;p.vx+=kick*dx/(d||1);p.vy+=kick*dy/(d||1);p.vz+=kick*.82;
    p.spin=rand()*12-6;p.life=Math.max(p.age+1.5,p.life)
   }
   ripple(x,y,floor+1.4,0xebbf85,117*power,.34,true);
   group('flash',1,0,19,23,.148,[0xfff8cc]);
   group('fire',10,63,75,11,.405,[0xff6a14,0xffb71f,0xffe078],7,10,.068);
   group('spark',24,134,120,.95,.56,sparks,4,9,.082);
   group('beam',6,82,113,1.43,3.13,wood,5,6);
   group('stone',11,92,102,2.56,3.64,stones,7,2);
   group('dust',10,92,12,5.8,.86,soil,10,1,.054);
   group('smoke',13,19,35,8.3,1.9,[0x4b4038,0x62564d,0x73675c],10,7,.26)
  }
  const cap=slow?146:286;
  if(pieces.length>cap)pieces.splice(0,pieces.length-cap)
 }
 function physics(p,dt){
  if(p.rest)return;
  if(p.floating){
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z=-3.9+.22*Math.sin(p.age*5+p.x);p.vx*=Math.exp(-dt*1.5);p.vy+=dt*(5-p.vy);
   if(!wet(p.x,p.y)){p.floating=false;p.z=groundZ(p.x,p.y)+p.r;p.rest=true}
   return
  }
  const air=p.type==='dust'||p.type==='fire'||p.type==='smoke'||p.type==='flash';
  const drag=Math.exp(-dt*(air?1.44:p.type==='leaf'?3:p.type==='spark'?1.6:.26));
  if(air){
   p.vx+=dt*(13+5*Math.sin(p.y*.053+p.age*3));p.vy-=dt*3.3;
   p.vz+=dt*(p.type==='smoke'?20:7)
  }else p.vz-=dt*(p.type==='leaf'?.54:1)*gravity;
  p.vx*=drag;p.vy*=drag;p.vz*=drag;
  const old=[p.x,p.y,p.z],next=[p.x+dt*p.vx,p.y+dt*p.vy,p.z+dt*p.vz];
  const solid=p.type==='beam'||p.type==='stone'||p.type==='chip';
  const hit=solid&&collisionIndex?physics14.trace(collisionIndex,old,next,Math.min(p.r*1.1,4),q=>!q.low,groundZ):null;
  if(hit){
   const t=Math.max(0,hit.t-.005),n=hit.normal,v=p.vx*n[0]+p.vy*n[1]+p.vz*n[2],e=p.type==='stone'?.42:.25;
   p.x=old[0]+(next[0]-old[0])*t+n[0]*.035;p.y=old[1]+(next[1]-old[1])*t+n[1]*.035;p.z=old[2]+(next[2]-old[2])*t+n[2]*.035;
   if(v<0){p.vx=(p.vx-v*n[0]*(1+e))*.78;p.vy=(p.vy-v*n[1]*(1+e))*.78;p.vz=(p.vz-v*n[2]*(1+e))*.83;p.spin*=-.55}
   if(Math.abs(v)>27&&typeof foley==='function'&&typeof animClock!=='undefined'&&animClock-lastClatter>.10){foley(hit.body.material==='stone'?'stone':'wood',p.x,p.y);lastClatter=animClock}
  }else{p.x=next[0];p.y=next[1];p.z=next[2]}
  p.yaw+=p.spin*dt;
  p.pitch+=dt*p.spin*.83;
  if(air)return;
  const z=groundZ(p.x,p.y);
  const beam=p.type==='beam'||p.type==='chip';
  const radius=beam?p.r+p.length*.5*Math.abs(Math.sin(p.pitch)):p.type==='coin'?p.r*.48:p.r;
  if(wet(p.x,p.y)&&z<0&&p.z-radius< -4.45){
   if(p.r>1)ripple(p.x,p.y,-4.22,0x9fcfca,p.r*4+.8,.5,false);
   if(p.type==='beam'||p.type==='chip'){p.floating=true;p.z=-3.9;p.vz=0;p.pitch=0;p.spin*=.25;p.vx*=.24;p.vy*=.24}else p.age=p.life;return
  }
  if(p.z-radius>z)return;
  p.z=z+radius;
  if(p.type==='spark'){p.age=p.life;return}
  if(++p.bounce>3||Math.abs(p.vz)<13||p.type==='leaf'||p.type==='grain'){
   p.vx=p.vy=p.vz=p.spin=p.pitch=0;p.rest=true;
   p.z=z+(p.type==='coin'?p.r*.19:p.r*.88);
   return
  }
  // Resolve on the local terrain tangent. Restitution controls the rebound,
  // friction removes horizontal velocity and timber loses angular momentum.
  const nx=(z-groundZ(p.x+1,p.y)),ny=(z-groundZ(p.x,p.y+1));
  const rest=p.type==='coin'?.54:p.type==='stone'?.38:.26;
  const impulse=Math.min(0,(p.vx*nx+p.vy*ny+p.vz)/(1+nx*nx+ny*ny))*(1+rest);
  p.vx=(p.vx-impulse*nx)*.6;p.vy=(p.vy-impulse*ny)*.6;p.vz-=impulse;
  p.spin*=-.46;p.pitch*=.66
 }
 function draw(p){
  const u=p.age/p.life;
  let r=p.r*Math.min(1,(1-u)*4),col=p.color;
  if(r<.055)return;
  if(p.type==='spark'){
   const k=.055*(1-.65*u),x=p.x,y=p.y,z=p.z;
   const a=x-k*p.vx,b=y-k*p.vy,c=z-k*p.vz;
   M.tri(x-r,y,z,x+r,y,z,a,b,c,col,2);M.tri(x,y-r,z-r,x,y+r,z+r,a,b,c,col,2);return
  }
  M.base(p.x,p.y,p.z,p.yaw);
  if(p.type==='chip'||p.type==='beam'){
   const length=p.length*.5*Math.min(1,(1-u)*4);
   const x=length*Math.cos(p.pitch),z=length*Math.sin(p.pitch);
   M.rod([-x,0,-z],[x,0,z],r,col,p.type==='beam'?r*.89:.15,4)
  }else if(p.type==='coin'){
   let x=r*.18*Math.sin(p.pitch*2),z=r*.18*Math.cos(p.pitch*2);
   M.rod([-x,0,-z],[x,0,z],r,col,r,7)
  }else if(p.type==='leaf'||p.type==='grain'){
   M.face([-r,0,0],[r*.75,-r*.52,r],[r*.49,r*.86,p.type==='leaf'?r*2:0],col)
  }else{
   if(p.type==='smoke'||p.type==='dust')r*=.38+2.1*u;
   if(p.type==='fire'||p.type==='flash')r*=.49+Math.sin(Math.PI*u);
   if(p.type==='fire'&&u>.55)col=u>.82?0x732f1d:0xde4613;
   M.gem(0,0,0,r*1.13,r*.89,r*(p.type==='dust'?.69:1.09),col,4)
  }
 }
 function drawRing(p){
  const u=p.age/p.life,r=p.range*(1-(1-u)**2),w=Math.min(2.46,r*.16)*(1-u);
  if(w<.08)return;
  const n=28;
  let a,b;
  for(let i=0;i<=n;i++){
   const angle=i*2*Math.PI/n,cs=Math.cos(angle),sn=Math.sin(angle);
   const x=p.x+cs*r,y=p.y+sn*r,z=p.ground?groundZ(x,y)+1.4:p.z;
   const A=[x,y,z],B=[x+w*cs,y+w*sn,z+.43*w];
   if(i){
    M.tri(...a,...b,...B,p.color,2);M.tri(...B,...A,...a,p.color,2)
   }
   a=A;b=B
  }
 }
 // Bounded broadphase between large debris chunks. Cosmetic only: chunks
 // can clatter, transfer momentum and wake each other, but cannot damage units.
 function contacts(){
  if(typeof physics14==='undefined')return;
  const bodies=pieces.filter(p=>p.age>=0&&!p.floating&&(p.type==='beam'||p.type==='stone')).slice(-120);
  const proxies=bodies.map((p,i)=>({x:p.x,y:p.y,w:p.r*1.3,h:p.r*1.3,p,i})),query=physics14.grid(proxies,16);
  let budget=600;
  for(const q of proxies)for(const o of query(q.x,q.y,q.x,q.y,10)){
   if(o.i<=q.i||--budget<0)continue;
   const a=q.p,b=o.p;if(a.rest&&b.rest)continue;
   const d=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),r=a.r+b.r;
   if(d>=r||d<.0001)continue;
   const nx=(a.x-b.x)/d,ny=(a.y-b.y)/d,nz=(a.z-b.z)/d,rv=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny+(a.vz-b.vz)*nz;
   if(rv>=0)continue;
   const ma=1/Math.max(1,a.r**3),mb=1/Math.max(1,b.r**3),j=-1.22*rv/(ma+mb);
   a.vx+=nx*j*ma;a.vy+=ny*j*ma;a.vz+=nz*j*ma;b.vx-=nx*j*mb;b.vy-=ny*j*mb;b.vz-=nz*j*mb;
   a.rest=b.rest=false;a.spin+=ny*j*ma*.2;b.spin-=ny*j*mb*.2;
   const sep=Math.min(1.5,(r-d)*.48);a.x+=nx*sep;a.y+=ny*sep;b.x-=nx*sep;b.y-=ny*sep;
  }
 }
 function frame(dt){
  if(dt<0){pieces.length=rings.length=serial=0;collisionIndex=null;lastClatter=-10;return}
  collisionIndex=typeof physics14!=='undefined'&&typeof s!=='undefined'&&s?.sites&&pieces.length?physics14.statics(s):null;
  dt=Math.min(dt,.66);
  let active=0;
  for(let p of pieces){
   const previous=p.age;p.age+=dt;
   if(p.age>=p.life)continue;
   if(p.age>=0){
    let left=p.age-Math.max(previous,0);
    while(left>1e-7&&!p.rest&&p.age<p.life){
     const step=Math.min(left,1/60);physics(p,step);left-=step
    }
    if(p.age>=p.life)continue;
   }
   pieces[active++]=p
  }
  pieces.length=active;if(dt>0)contacts();for(const p of pieces)if(p.age>=0&&onScene(p.x,p.y,39,p.z))draw(p);active=0;
  for(let p of rings){
   p.age+=dt;if(p.age>=p.life)continue;
   if(onScene(p.x,p.y,p.range,p.z))drawRing(p);
   rings[active++]=p
  }
  rings.length=active;M.base()
 }
 return {emit,frame,count:()=>pieces.length}
})();
function emit3D(kind,x,y,z,energy=1){fragments3.emit(kind,x,y,z,energy)}
function debris3D(dt){fragments3.frame(dt);precipitation3D18()}

// Real world-space weather. The same camera basis and depth-tested geometry
// as terrain/buildings make streaks pass in front of or behind real objects
// instead of painting the same 2D streaks over every camera angle. Local cells
// keep their seeds through camera turns; no simulation or game RNG involved.
function precipitation3D18(){
 if(typeof roomFor21==='function'&&typeof s!=='undefined'&&typeof view3!=='undefined'&&view3.street&&roomFor21(s))return 0;
 if(typeof sky==='undefined'||typeof view3==='undefined'||view3.software)return 0;
 const rain=sky.rain||0,snow=sky.snow||0;
 if(rain+snow<.015||typeof cam==='undefined'||typeof M==='undefined')return 0;
 const right=[view3.cos,-view3.sin],near=view3.street,t=sky.motionT||sky.t;
 const span=near?245:Math.max(180,Math.min(940,Math.hypot(sx,sy/Math.max(.3,view3.up))*.42/Math.max(.15,zoom)));
 const spacing=span<310?30:span<590?54:92,cx=cam.x-(near?view3.sin*90:0),cy=cam.y-(near?view3.cos*90:0);
 const minx=Math.floor((cx-span)/spacing),maxx=Math.floor((cx+span)/spacing),miny=Math.floor((cy-span)/spacing),maxy=Math.floor((cy+span)/spacing);
 const bound=typeof borderland==='undefined'?null:borderland;
 // Reuse the collision system's cached settlement spatial grid; avoid a
 // linear scan over all buildings per drop. Shelter volumes are conservative
 // so we never put floor splashes inside occupied houses.
 const shelter=typeof physics14!=='undefined'&&typeof s!=='undefined'&&s?.sites?physics14.statics(s):null;
 const color=(c)=>c.map(v=>Math.round(Math.min(1,Math.max(0,v))*255)).reduce((n,v)=>(n<<8)|v,0);
 const lit=Math.max(.42,sky.light||0),rainCol=color([.56+.13*lit,.65+.10*lit,.72+.08*lit]),snowCol=color([.73+.23*lit,.78+.20*lit,.86+.12*lit]);
 const ringCol=color([.43+.15*lit,.53+.13*lit,.59+.15*lit]);
 const frac=x=>x-Math.floor(x),windX=sky.dx*sky.wind,windY=sky.dy*sky.wind;
 const seed=(x,y,j)=>Math.imul(x+4096,1597334677)^Math.imul(y+4096,3812015801)^Math.imul(j+219,83321);
 let count=0,ripples=0;
 const limit=Math.round((near?750:980)*(typeof graphics20!=='undefined'?[.22,.60,1][graphics20.weather]:1));
 M.base();
 for(let iy=miny;iy<=maxy;iy++)for(let ix=minx;ix<=maxx;ix++)for(let j=0;j<3;j++){
  if(count>=limit)return count;
  let state=seed(ix,iy,j),r=()=>((state=(Math.imul(state,1664525)+1013904223)|0)>>>0)/4294967296;
  const density=r();
  if(density>Math.min(1,rain+snow))continue;
  const powder=r()*(rain+snow)>=rain;
  const cycle=frac(t*(powder?.09+r()*.15:.8+r()*.5)+r()),travel=cycle*(powder?55:21);
  const phase=r()*6.283,flutter=powder?3.8*Math.sin(t*1.15+phase):0;
  let x=(ix+r())*spacing+windX*travel+flutter,y=(iy+r())*spacing+windY*travel+flutter*.34;
  if(bound&&(x<bound.left||x>bound.right||y<bound.top||y>bound.bottom))continue;
  const water=typeof wet==='function'&&wet(x,y)&&!(typeof isBridgeLane==='function'&&isBridgeLane(x,y));
  let ground=groundZ(x,y),roof=false;
  if(water)ground=Math.max(-4.2,ground);
  const fall=powder?92+r()*52:96+r()*68;
  // Rejection handles the frustum before requesting settlement collision
  // candidates; weather work scales with the visible scene, not map area.
  if(!onScene(x,y,12,ground+fall*.5))continue;
  if(shelter)for(const o of shelter(x,y,x,y,0)){
   if((o.type!=='site'&&o.type!=='fort')||o.low||Math.abs(x-o.x)>o.w||Math.abs(y-o.y)>o.h)continue;
   if(Number.isFinite(o.yaw)){
    const cs=Math.cos(o.yaw),sn=Math.sin(o.yaw),dx=x-o.x,dy=y-o.y;
    if(Math.abs(cs*dx+sn*dy)>(o.hw??o.w)||Math.abs(cs*dy-sn*dx)>(o.hh??o.h))continue
   }
   ground=Math.max(ground,(o.z??groundZ(o.x,o.y))+o.height);roof=true
  }
  const z=ground+(1-cycle)*fall;
  if(powder){
   if(count+2>limit)return count;
   // Two crossed, softly-sized flakes, drift in individual turbulence; no
   // enormous white sprites floating over the entire world.
   const radius=.24+r()*.33,tilt=.36*Math.sin(phase+t*.8),wx=right[0]*radius,wy=right[1]*radius;
   const dx=wx*tilt,dy=wy*tilt;
   M.tri(x-wx,y-wy,z,x+dx,y+dy,z-radius,x+wx,y+wy,z,snowCol,2);
   M.tri(x-wx,y-wy,z,x+wx,y+wy,z,x-dx,y-dy,z+radius,snowCol,2);
   count+=2;
  }else{
   // Thin triangular motion-blur streak, aligned with its fall trajectory.
   // At steep tactical angles the same drop naturally foreshortens.
   const length=7+r()*9,wide=.08+r()*.11,wx=right[0]*wide,wy=right[1]*wide;
   const tx=x-windX*length*.13,ty=y-windY*length*.13;
   M.tri(x-wx,y-wy,z,x+wx,y+wy,z,tx,ty,z+length,rainCol,2);count++;
   // Small contact rings over water, or occasional puddles after sustained
   // rain. No overlay through walls, no rings at arbitrary screen positions.
   if(!roof&&cycle>.86&&ripples<42&&count+16<=limit&&(water||sky.wetness>.50&&r()>.88)){
    const p=(cycle-.86)/.14,u=(1-p)*Math.min(.30,.12+.20*rain),rad=.6+2.5*p;
    const h=ground+(water?.11:.23);if(u>.035){
     for(let k=0;k<8;k++){
      let a=k*Math.PI*.25,b=(k+1)*Math.PI*.25,X=Math.cos(a),Y=Math.sin(a),U=Math.cos(b),V=Math.sin(b);
      const A=[x+rad*X,y+rad*Y,h],B=[x+rad*U,y+rad*V,h],C=[x+(rad+u)*U,y+(rad+u)*V,h],D=[x+(rad+u)*X,y+(rad+u)*Y,h];
      M.tri(...A,...B,...C,ringCol,2);M.tri(...A,...C,...D,ringCol,2)
     }
     count+=16;ripples++;
    }
   }
  }
 }
 return count
}
