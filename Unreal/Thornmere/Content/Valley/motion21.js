'use strict';
// Visual-only IK contacts. Stance is recorded in world coordinates so turning,
// acceleration and minor path corrections cannot drag planted soles across
// the ground. Swing releases the anchor gradually. Memory is per actor.
function footContacts21(o,m,pose,scale,angle,dt){
 if(!Number.isFinite(o.x+o.y+scale+angle)||scale<=0||o.mounted||o.z>0||!['walk','run','carry'].includes(pose.clip)){m.contact21=null;return null}
 const clamp21=(x,a,b)=>Math.max(a,Math.min(b,x)),C=Math.cos(angle),S=Math.sin(angle),duty=.573-.213*pose.run;
 const result={},old=m.contact21,teleport=!old||Math.hypot(o.x-old.x,o.y-old.y)>scale*1.25||dt>.3;
 const mem=teleport?{feet:{},x:o.x,y:o.y}:old;
 // Settle the stance after braking without sliding two rigid soles back to
 // the idle pose. Each foot gets one short, arced recovery step. The other
 // foot remains anchored in real world coordinates until its turn.
 const settle=pose.settle23;
 const local=(x,y)=>[((x-o.x)*C+(y-o.y)*S)/scale,(-(x-o.x)*S+(y-o.y)*C)/scale];
 const global=(x,y)=>[o.x+(x*C-y*S)*scale,o.y+(x*S+y*C)*scale];
 const ground=!o.room21&&typeof groundZ==='function'?groundZ(o.x,o.y):0;
 if(settle){
  if(!mem.stop23){
   const starts={};for(const side of [-1,1]){
    const f=mem.feet[side];starts[side]=f?[f.x,f.y,f.lift23||0]:[...global(.079*side,.12*side),0]
   }
   // Recover the foot which is airborne first. Stable tie breaker.
   const order=starts[1][2]>=starts[-1][2]?[1,-1]:[-1,1];
   mem.stop23={starts,order}
  }
  for(const side of [-1,1]){
   const old=mem.stop23.starts[side],first=mem.stop23.order[0]===side,
    u=clamp21((settle.progress-(first?0:.37))/(first?.63:.63),0,1),
    k=u*u*(3-2*u),target=global(.079*side,.12*side),
    ax=old[0]+(target[0]-old[0])*k,ay=old[1]+(target[1]-old[1])*k,
    [lx,ly]=local(ax,ay),floor=!o.room21&&typeof groundZ==='function'?clamp21((groundZ(ax,ay)-ground)/scale,-.13,.16):0;
   const span=Math.hypot(target[0]-old[0],target[1]-old[1])/scale;
   const lift=(1-k)*old[2]+Math.sin(Math.PI*u)**2*Math.min(.095,span*.31);
   mem.feet[side]={x:ax,y:ay,stance:u===1||u===0,phase:0,correction:[0,0],lift23:lift};
   result[side]=[clamp21(lx,-.69,.69),clamp21(ly,.12*side-.13,.12*side+.13),.092+lift+floor]
  }
  mem.x=o.x;mem.y=o.y;m.contact21=mem;return result
 }
 mem.stop23=null;
 for(const side of [-1,1]){
  const q=(pose.phase+(side<0?.5:0))%1,stance=q<duty;
  const [raw,baseLift]=strideContact18(q,duty,1.52+1.14*pose.run,.174+.186*pose.run),lift=typeof hybridSwing22==='function'?hybridSwing22(q,duty)*(.174+.186*pose.run):baseLift;
  const f=.079*side+(raw-.079*side)*pose.blend,b=.12*side;
  const target=global(f,b);
  let p=mem.feet[side];
  if(!p)p={x:target[0],y:target[1],stance,phase:q,correction:[0,0],was:q};
  if(stance){
   if(!p.stance){p.x=target[0];p.y=target[1]}
   const [lx,ly]=local(p.x,p.y),max=.58+.11*pose.run;
   // Emergency reach correction: cannot hyperextend the leg or cross ankles.
   const nx=clamp21(lx,-max,max),ny=clamp21(ly,b-.13,b+.13);
   if(nx!==lx||ny!==ly){[p.x,p.y]=global(nx,ny)}
  }else{
   if(p.stance||q<p.phase)p.correction=[p.x-target[0],p.y-target[1]];
   const u=clamp21((q-duty)/(1-duty),0,1),w=1-u*u*(3-2*u);
   p.x=target[0]+p.correction[0]*w;p.y=target[1]+p.correction[1]*w
  }
  p.stance=stance;p.phase=q;p.lift23=lift*pose.blend;mem.feet[side]=p;
  const [ax,ay]=local(p.x,p.y),floor=!o.room21&&typeof groundZ==='function'?clamp21((groundZ(p.x,p.y)-ground)/scale,-.13,.16):0;
  result[side]=[clamp21(ax,-.69,.69),clamp21(ay,b-.13,b+.13),.092+lift*pose.blend+floor]
 }
 mem.x=o.x;mem.y=o.y;m.contact21=mem;return result
}
