'use strict';
let aimScreen22=null,aimState22=null;
function animalLabel22(a){
 const info=wildSpecies[a.kind];return info?{name:info.name,hp:Math.max(0,a.hp),max:info.health,ratio:limit22(a.hp/info.health,0,1)}:null
}
function animalScreen22(a){
 if(!onScene(a.x,a.y,45))return null;
 const z=groundZ(a.x,a.y),size=(a.size||19)*(a.kind==='hare'?.83:1);
 const [x,y]=project(a.x,a.y,z),[X,Y]=project(a.x,a.y,z+size*(a.kind==='deer'?2.2:a.kind==='hare'?1.25:1.45));
 if(![x,y,X,Y].every(Number.isFinite)||Math.abs(Y-y)>sy*1.5)return null;
 const h=Math.max(10,Math.abs(Y-y)),w=Math.max(10,h*(a.kind==='deer'?.75:1.05));
 return {x:X,y:Y,w,h,cx:(X+x)*.5,cy:(Y+y)*.5}
}
function aimPoint22(){return typeof document!=='undefined'&&document.pointerLockElement===canvas?[sx*.5,sy*.5]:aimScreen22||(view3.street?[sx*.5,sy*.5]:null)}
function pickAnimal22(g,h,screen=aimPoint22()){
 if(!screen)return null;
 let best=null,score=Infinity;
 for(const a of wildlife12(g).animals){if(a.hp<=0||wildDist(a,h)>900)continue;const b=animalScreen22(a);if(!b)continue;
  const d=Math.hypot((b.cx-screen[0])/(b.w+7),(b.cy-screen[1])/(b.h*.65+7));
  if(d<1&&d<score){best=a;score=d}
 }
 return best
}
function aimInfo22(g,h,screen=aimPoint22()){
 const a=pickAnimal22(g,h,screen);
 const p=a|| (screen?point(screen[0],screen[1]):{x:h.x+Math.cos(h.heading||0)*weaponSpec(h).range,y:h.y+Math.sin(h.heading||0)*weaponSpec(h).range});
 if(!p||!Number.isFinite(p.x+p.y))return null;
 const distance=wildDist(h,p),range=a?210:weaponSpec(h).range,blocked=!!a&&Math.sign(a.x-river(a.y))!==Math.sign(h.x-river(h.y));
 return {a,p,distance,range,blocked,inRange:distance<=range&&!blocked}
}
function tryBowHunt22(screen=aimPoint22()){
 if(!exploring||paused||modal||heroAct||s.hero.wildAction||weaponSpec(s.hero).id!=='bow')return false;
 const a=pickAnimal22(s,s.hero,screen);if(!a)return false;
 issue('wildlifeHunt:'+a.id);return true
}
function updateBow22(){
 const e=document.getElementById('bowRange22');
 if(!e)return;
 const show=exploring&&weaponSpec(s.hero).id==='bow'&&!s.hero.room21;e.hidden=!show;
 if(!show){aimState22=null;return}
 const q=aimState22=aimInfo22(s,s.hero);
 if(!q){e.textContent='Aim the longbow';return}
 const label=q.a?wildSpecies[q.a.kind].name:'Aim';
 e.textContent=label+' · '+Math.round(q.distance)+' / '+q.range+' paces · '+(q.blocked?'River blocks hunt':q.inRange?'In range':'Out of range');
 e.dataset.range=q.inRange?'yes':'no'
}
function bowHUD22(g){
 if(!exploring||weaponSpec(g.hero).id!=='bow'||g.hero.room21||!aimState22)return;
 const q=aimState22,a=aimPoint22();if(!a)return;
 const c=ctx,[x,y]=a;c.save();c.strokeStyle=q.inRange?'#e6e3c8':'#e6a08a';c.lineWidth=1.4;c.beginPath();
 for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){c.moveTo(x+dx*7,y+dy*7);c.lineTo(x+dx*15,y+dy*15)}c.stroke();c.restore()
}
function wildHUD22(g){
 if(!exploring&&zoom<1.15)return;
 const candidates=[];
 for(const a of wildlife12(g).animals){
  if(a.hp<=0||!wildSpecies[a.kind])continue;
  const d=wildDist(a,g.hero);if(exploring&&d>550||!exploring&&zoom<2&&a.hp>=wildSpecies[a.kind].health)continue;
  const b=animalScreen22(a);if(!b||b.x<15||b.y<32||b.x>sx-15||b.y>sy-10)continue;
  candidates.push({a,b,d})
 }
 candidates.sort((a,b)=>Number(b.a===aimState22?.a)-Number(a.a===aimState22?.a)||a.d-b.d);
 const c=ctx,placed=[];c.save();c.font='600 11px Georgia';c.textAlign='center';
 for(const {a,b} of candidates.slice(0,24)){
  const q=animalLabel22(a),w=68,x=b.x,y=b.y-12;
  if(placed.some(p=>Math.abs(x-p.x)<w+8&&Math.abs(y-p.y)<27))continue;placed.push({x,y});
  c.fillStyle='#151b18e8';c.fillRect(x-w/2,y-14,w,23);
  c.fillStyle='#f5e6c7';c.fillText(q.name+' '+q.hp+'/'+q.max,x,y-3);
  c.fillStyle='#352721';c.fillRect(x-w/2+4,y+1,w-8,4);
  c.fillStyle=q.ratio>.6?'#a5bb7a':q.ratio>.3?'#d5a25c':'#d66b55';c.fillRect(x-w/2+4,y+1,(w-8)*q.ratio,4)
 }
 c.restore()
}
