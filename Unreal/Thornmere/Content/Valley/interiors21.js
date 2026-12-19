'use strict';
// Enter at a physical door, stay in the original world and collide with
// furniture. Rooms use the same local plot rotation as their exteriors.
// Early-access interiors are offline; no client-sent position teleports.
function roomAllowed21(){return !(typeof netState!=='undefined'&&netState)&&!(typeof duelActive12==='function'&&duelActive12())}
function roomSpec21(g,obj,isPost=false){
 if(!obj||!isPost&&(obj.build||obj.breaking||obj.k==='hall'&&!g.hall))return null;
 if(isPost&&!['chapel','lodge','ruin','observatory','gatehouse','shrine','circle','beacon'].includes(obj.kind))return null;
 const kind=isPost?obj.kind:obj.k,d=isPost?null:typeof buildingDesign18==='function'?buildingDesign18(obj):null;
 if(!isPost&&!d&&!['hall','towncentre','tower','shrine','mill'].includes(kind))return null;
 const a=isPost?0:plotTurn13(obj)*Math.PI/2,scale=obj.lv>1?1.12:1,
  dim=d?[d.w*scale,d.l*scale,Math.max(34,d.h*scale)]:
   isPost?[60,40,40]:kind==='hall'?[104,51,52]:kind==='towncentre'?[90,44,54]:kind==='shrine'?[70,46,46]:kind==='tower'?[37,32,42]:[49,34,41];
 const [w,l,h]=dim,door=d?d.doorX*scale:0,bd=isPost?(obj.id>=12?29:17):Math.min(...plotBounds13(obj));
 const r={token:(isPost?'post:':'site:')+obj.id,x:obj.x,y:obj.y,a,w,l,h,door,kind,name:obj.name||(kind==='hall'?'High Hall':kind==='towncentre'?'Town centre':kind[0].toUpperCase()+kind.slice(1)),out:Math.max(bd,l/2)+8,wall:d?.fill||0xada48f};
 r.z=typeof groundZ==='function'?Math.max(...[[0,0],[-.42*w,-.42*l],[.42*w,-.42*l],[-.42*w,.42*l],[.42*w,.42*l]].map(([x,y])=>{const p=roomWorld21(r,x,y);return groundZ(p.x,p.y)}))+.65:0;
 return r
}
function roomWorld21(r,x,y){const c=Math.cos(r.a),s=Math.sin(r.a);return{x:r.x+x*c-y*s,y:r.y+x*s+y*c}}
function roomLocal21(r,x,y){const c=Math.cos(r.a),s=Math.sin(r.a);return{x:(x-r.x)*c+(y-r.y)*s,y:-(x-r.x)*s+(y-r.y)*c}}
function roomFor21(g,h=g.hero){
 const token=h?.room21;if(typeof token!=='string')return null;
 const [type,id]=token.split(':');if(!/^\d+$/.test(id||''))return null;
 return type==='site'?roomSpec21(g,(g.sites||[]).find(b=>b.id===Number(id))):type==='post'&&typeof farPosts!=='undefined'?roomSpec21(g,farPosts.find(b=>b.id===Number(id)),true):null
}
function roomNear21(g,h,range=25){
 let best=null,dist=range;
 const consider=(b,post)=>{if(Math.hypot(b.x-h.x,b.y-h.y)>130)return;
  const r=roomSpec21(g,b,post);if(!r)return;const p=roomWorld21(r,r.door,r.out);
  const d=Math.hypot(p.x-h.x,p.y-h.y);if(d<dist){best=r;dist=d}
 };
 for(const b of g.sites||[])consider(b,false);
 if(typeof farPosts!=='undefined')for(const b of farPosts)consider(b,true);
 return best
}
function roomFurniture21(r){
 const F=[],add=(name,x,y,scale,angle=0)=>{
  const m=typeof modelAsset21==='function'&&modelAsset21(name);if(!m)return;
  const w=(m.bounds[1][0]-m.bounds[0][0])*scale/2,d=(m.bounds[1][1]-m.bounds[0][1])*scale/2;
  F.push({name,x,y,scale,angle,w:Math.abs(Math.cos(angle))*w+Math.abs(Math.sin(angle))*d,d:Math.abs(Math.sin(angle))*w+Math.abs(Math.cos(angle))*d})
 };
 const left=-r.w*.34,right=r.w*.34,back=-r.l*.29,kind=r.kind;
 if(['chapel','shrine','ruin','observatory','circle','beacon','gatehouse'].includes(kind)){
  add(kind==='chapel'||kind==='shrine'?'altar':'reliquary',0,back,8);
  add('brazier',left,back,7);add('brazier',right,back,7)
 }else if(['hall','towncentre'].includes(kind)){
  add('throne',0,back-1,9,Math.PI);
  add('table',left,0,9,Math.PI/2);add('table',right,0,9,Math.PI/2);
  add('brazier',left,back,7);add('brazier',right,back,7)
 }else if(['store','workshop','forge','wood','mill','farm'].includes(kind)){
  add('shelf',left,back,8);add('barrel',right,back,9);add('table',left,r.l*.1,7)
 }else{
  add(kind==='inn'?'table':'cot',left,back,8,Math.PI/2);
  add('hearth',right,back,7);add('chest',right,r.l*.21,7)
 }
 return F
}
function roomExit21(g,h){
 const r=roomFor21(g,h);if(!h.room21)return false;
 delete h.room21;
 if(r){const p=roomWorld21(r,r.door,r.out+3);h.x=p.x;h.y=p.y;h.heading=r.a+Math.PI/2}
 h.vx=h.vy=h.vz=h.z=0;h.stepping=false;return true
}
function roomToggle21(g,h){
 if(h.room21){roomExit21(g,h);return 'Left the building.'}
 if(!roomAllowed21())return 'Interiors are currently available in solo play.';
 if(h.z||h.mounted)return 'Dismount and stand on the ground first.';
 const r=roomNear21(g,h);if(!r)return 'Walk to the front door of a completed building or monument.';
 const p=roomWorld21(r,r.door,r.l/2-6);h.room21=r.token;h.x=p.x;h.y=p.y;h.vx=h.vy=h.vz=h.z=0;h.stepping=false;h.heading=r.a-Math.PI/2;
 return 'Entered '+r.name+'. Use Enter to leave.'
}
function roomMove21(g,h,controls,dt){
 const r=roomFor21(g,h);if(!r||!roomAllowed21()){delete h.room21;return null}
 let dx=controls.x,dy=controls.y,n=Math.hypot(dx,dy)||1;
 const k=1-Math.exp(-dt*13);h.vx=(h.vx||0)+(dx/n*30-h.vx)*k;h.vy=(h.vy||0)+(dy/n*30-h.vy)*k;
 const a=roomLocal21(r,h.x,h.y),b=roomLocal21(r,h.x+h.vx*dt,h.y+h.vy*dt),rad=4.5,cl=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const minX=-r.w/2+rad+1,maxX=r.w/2-rad-1,minY=-r.l/2+rad+1,maxY=r.l/2-rad-1;
 b.x=cl(b.x,minX,maxX);b.y=cl(b.y,minY,maxY);
 // Same bounds drive visible furnishings and movement blocking.
 for(const o of roomFurniture21(r)){
  const blocked=(x,y)=>Math.abs(x-o.x)<o.w+rad&&Math.abs(y-o.y)<o.d+rad;
  if(blocked(b.x,b.y)){if(!blocked(a.x,b.y))b.x=a.x;else if(!blocked(b.x,a.y))b.y=a.y;else{b.x=a.x;b.y=a.y}}
 }
 const q=roomWorld21(r,b.x,b.y),ox=h.x,oy=h.y;h.x=q.x;h.y=q.y;h.z=h.vz=0;h.ground='Boards';h.mounted=false;
 const foot=plantFeet(h,h.x-ox,h.y-oy,16.5,false,false,dt);
 if(foot)h.stride=(h.stride||0)+1;return foot?'step':''
}
function roomDraw21(r){
 const w=r.w,l=r.l,H=r.h,c=r.wall,post=r.token.startsWith('post:'),stone=0x969181,sides=view3.street?H:8;
 M.base(r.x,r.y,r.z,r.a);
 M.box(0,0,-1,w,l,2,post?0x78746a:0x8b7254,0,post?13:11);
 // Individually laid flooring. No roof while occupied; cutaway walls
 // expose contents from strategy view or third person.
 const pitch=post?8:4.1;for(let x=-w/2+pitch/2;x<w/2;x+=pitch)M.box(x,0,.05,pitch-.18,l-1,.1,post?0xaaa390:0x947a58,0,post?13:11);
 M.box(0,-l/2,sides/2,w,1.8,sides,c,0,12);
 M.box(-w/2,0,sides/2,1.8,l,sides,c,0,12);
 M.box(w/2,0,sides/2,1.8,l,sides,c,0,12);
 const gap=16,L=r.door-gap/2+w/2,R=w/2-r.door-gap/2;
 if(L>0)M.box(-w/2+L/2,l/2,sides/2,L,2,sides,c,0,12);
 if(R>0)M.box(w/2-R/2,l/2,sides/2,R,2,sides,c,0,12);
 for(const x of [-w/2+1,w/2-1,r.door-gap/2,r.door+gap/2])M.box(x,l/2,sides/2,1.9,2.4,sides,0x5b4434,0,11);
 if(view3.street){M.box(r.door,l/2,H-2,gap,2,4,0x604936,0,11)}
 for(const f of roomFurniture21(r)){
  const p=roomWorld21(r,f.x,f.y);assetWorld21(f.name,p.x,p.y,r.z+.14,r.a+f.angle,f.scale)
 }
}
