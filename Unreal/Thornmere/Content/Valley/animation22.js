'use strict';
// Authored normalized keyframes, then procedural contact IK and fixed-step
// secondary motion. Render-only: no simulation, network or save state changes.
const animTracks22={
 strike:[[0,0,0],[.14,.55,0],[.35,1,0],[.54,.12,1],[.69,0,.65],[1,0,0]],
 spear:[[0,0,0],[.32,1,0],[.49,.6,.15],[.55,0,1],[.72,0,.68],[1,0,0]],
 heavy:[[0,0,0],[.22,.4,0],[.43,1,0],[.58,0,1],[.78,0,.6],[1,0,0]],
 bow:[[0,0,0],[.24,.48,0],[.5,1,0],[.61,1,0],[.64,0,1],[.76,0,.5],[1,0,0]],
 crouch:[[0,0,0],[.18,.65,0],[.39,1,0],[.62,.92,.35],[.8,.5,1],[1,0,0]],
 butcher:[[0,0,0],[.22,1,0],[.48,.95,.26],[.72,1,.72],[.85,.5,1],[1,0,0]],
 leap:[[0,0],[.18,.52],[.45,1],[.65,.84],[.86,.36],[1,0]],
 fall:[[0,0],[.12,.02],[.34,.42],[.61,.84],[.83,1],[1,1]],
 hit:[[0,0],[.16,1],[.4,.7],[.75,.19],[1,0]],
 walk:[[0,-.04,0,.062,1],[.125,.006,.028,.045,.66],[.25,.048,.038,0,0],[.375,.006,.028,-.045,-.66],[.5,-.04,0,-.062,-1],[.625,.006,-.028,-.045,-.66],[.75,.048,-.038,0,0],[.875,.006,-.028,.045,.66],[1,-.04,0,.062,1]],
 run:[[0,-.07,0,.083,1],[.125,.02,.032,.06,.72],[.25,.08,.04,0,0],[.375,.02,.032,-.06,-.72],[.5,-.07,0,-.083,-1],[.625,.02,-.032,-.06,-.72],[.75,.08,-.04,0,0],[.875,.02,-.032,.06,.72],[1,-.07,0,.083,1]],
 foot:[[0,0],[.15,.22],[.42,1],[.65,.84],[.85,.25],[1,0]]
};
const limit22=(v,a,b)=>Math.max(a,Math.min(b,v));
function sample22(track,t,ch=1){
 t=limit22(t||0,0,1);let i=1;while(i<track.length-1&&t>track[i][0])i++;
 const a=track[i-1],b=track[i],q=(t-a[0])/(b[0]-a[0]),u=q*q*(3-2*q);
 return a[ch]+(b[ch]-a[ch])*u
}
function hybridAction22(clip,t,bow=false,heavy=false,pike=false){
 const A=animTracks22,attack=['attack','spearAttack','axeAttack','bowAttack','hammer','chop'].includes(clip);
 const track=bow?A.bow:heavy||clip==='axeAttack'||clip==='hammer'||clip==='chop'?A.heavy:pike||clip==='spearAttack'?A.spear:A.strike;
 const crouch=clip==='butcher'?A.butcher:A.crouch,loot=['loot','harvest','butcher'].includes(clip);
 return {wind:attack?sample22(track,t):0,strike:attack?sample22(track,t,2):0,focus:bow&&attack?sample22(A.bow,t)*.75+sample22(A.bow,t,2)*.25:0,bend:loot?sample22(crouch,t):0,recovery:loot?sample22(crouch,t,2):0,leap:clip==='jump'||clip==='land'?sample22(A.leap,t):0,recoil:clip==='stun'||clip==='fall'?sample22(A.hit,t):0,crash:clip==='fall'?sample22(A.fall,t):0}
}
function hybridGait22(t,run=0){const a=animTracks22;return [1,2,3,4].map(ch=>sample22(a.walk,t,ch)*(1-run)+sample22(a.run,t,ch)*run)}
function hybridSwing22(q,duty){q=((q%1)+1)%1;return q<=duty?0:sample22(animTracks22.foot,(q-duty)/(1-duty))}
function springStep22(s,target,k,d,dt,limit){
 s.v+=(k*(target-s.x)-d*s.v)*dt;s.x+=s.v*dt;
 if(Math.abs(s.x)>limit){s.x=limit22(s.x,-limit,limit);s.v=0}
}
const animalMemory22=new WeakMap();
function simPose22(o,m,pose,scale,angle,dt){
 if(!Number.isFinite(o.x+o.y+scale+angle)||scale<=0)return null;
 let p=m.spring22;
 if(!p||dt>.25||Math.hypot(o.x-p.x,o.y-p.y)>scale*1.5){
  p=m.spring22={x:o.x,y:o.y,angle,vx:0,vy:0,acc:0,axes:Array.from({length:9},()=>({x:0,v:0}))}
 }
 if(dt>0){
  const dx=(o.x-p.x)/dt/scale,dy=(o.y-p.y)/dt/scale,C=Math.cos(angle),S=Math.sin(angle);
  const vx=limit22(dx*C+dy*S,-8,8),vy=limit22(-dx*S+dy*C,-8,8),turn=limit22(Math.atan2(Math.sin(angle-p.angle),Math.cos(angle-p.angle))/dt,-8,8);
  const ax=limit22((vx-p.vx)/Math.max(.025,dt),-20,20),ay=limit22((vy-p.vy)/Math.max(.025,dt),-20,20);
  const hit=pose.clip==='stun'?sample22(animTracks22.hit,pose.phase):pose.clip==='land'?sample22(animTracks22.leap,pose.phase):0;
  const wind=typeof sky!=='undefined'?limit22(Number(sky.wind)||0,0,1):0;
  p.acc=Math.min(.10,p.acc+dt);
  while(p.acc>=1/120){const h=1/120,a=p.axes;
   springStep22(a[0],limit22(vx*.011+ax*.004-hit*.055,-.13,.13),105,17,h,.14);
   springStep22(a[1],limit22(-vy*.018-ay*.003-turn*.008,-.12,.12),100,17,h,.14);
   springStep22(a[2],-turn*.023,80,14,h,.20);
   springStep22(a[3],-hit*.065,115,16,h,.10);
   for(let i=4;i<7;i++)springStep22(a[i],(i===4?wind*.025-vx*.018:a[i-1].x*.8) + ax*-.002,70-i*3,11,h,.17);
   springStep22(a[7],-vy*.025+turn*.007,65,12,h,.15);
   springStep22(a[8],a[7].x+wind*.018,48,10,h,.18);
   p.acc-=h
  }
  p.x=o.x;p.y=o.y;p.angle=angle;p.vx=vx;p.vy=vy
 }
 const a=p.axes;
 return {leanX:a[0].x,leanY:a[1].x,head:a[2].x,body:a[3].x,capeX:[0,a[4].x,a[5].x,a[6].x],capeY:[0,a[7].x,a[8].x,a[8].x],tail:a[8].x}
}
function simAnimal22(a,dt){
 let p=animalMemory22.get(a);if(!p){p={};animalMemory22.set(a,p)}
 return simPose22(a,p,{clip:a.clip,phase:a.phase},a.size||19,a.heading||0,dt)
}
if(typeof module!=='undefined')module.exports={animTracks22,sample22,hybridAction22,hybridGait22,hybridSwing22,simPose22,springStep22};
