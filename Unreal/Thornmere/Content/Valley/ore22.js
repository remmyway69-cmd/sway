'use strict';
// Mineral veins are generated from the immutable map seed. Only consumed
// reserves are saved, and all mining and smelting runs on the simulation host.
const oreCache22=new Map();
const oreNames22={coal:'Coal seam',goldore:'Gold-bearing vein'};
function oreHash22(seed,n){let h=(seed^Math.imul(n+13,0x9e3779b9))|0;h=Math.imul(h^(h>>>16),0x85ebca6b);return ((h^(h>>>13))>>>0)/4294967296}
function oreSeed22(g){return (typeof mapSeed22==='function'?mapSeed22(g):g.mapSeed22??8821)>>>0}
function oreDefinitions22(g){
 const seed=oreSeed22(g);
 if(oreCache22.has(seed))return oreCache22.get(seed);
 // Geological outcrops are guaranteed traversable and protected by the
 // existing quarry/building placement rules. First two guarantee access.
 const bases=typeof rocks!=='undefined'?rocks:[{x:1590,y:461},{x:725,y:1250},{x:2600,y:790}];
 const list=bases.map((p,i)=>{
  const kind=i===0?'coal':i===1?'goldore':oreHash22(seed,i*4)<.64?'coal':'goldore',a=oreHash22(seed,i*4+1)*Math.PI*2,r=9+oreHash22(seed,i*4+2)*12;
  return {id:i,x:Math.round(p.x+Math.cos(a)*r),y:Math.round(p.y+Math.sin(a)*r),kind,max:kind==='coal'?210+Math.floor(oreHash22(seed,i*4+3)*171):75+Math.floor(oreHash22(seed,i*4+3)*91)}
 });
 if(oreCache22.size>=4)oreCache22.delete(oreCache22.keys().next().value);
 oreCache22.set(seed,list);return list
}
function oreRemaining22(g,o){
 const state=g.ore22;
 return state?.seed===oreSeed22(g)?state.left[o.id]??o.max:o.max
}
function oreValid22(g){
 if(g.ore22===undefined)return true;
 const q=g.ore22,list=oreDefinitions22(g);
 if(!q||typeof q!=='object'||q.seed!==oreSeed22(g)||!q.left||typeof q.left!=='object'||Array.isArray(q.left))return false;
 return Object.entries(q.left).every(([id,n])=>/^\d+$/.test(id)&&String(+id)===id&&list[+id]&&Number.isInteger(n)&&n>=0&&n<=list[+id].max)
}
function oreNear22(g,p,r=260){
 return oreDefinitions22(g).filter(o=>Math.hypot(o.x-p.x,o.y-p.y)<=r).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)||a.id-b.id)
}
function oreExtract22(g,b,gain,limit){
 const source=oreNear22(g,b).find(o=>oreRemaining22(g,o)>0);
 if(!source)return 0;
 const k=source.kind,available=oreRemaining22(g,source),n=Math.max(0,Math.min(available,(k==='coal'?4:2)*b.lv,Math.floor(limit-(g.inv[k]||0)-(gain[k]||0))));
 if(!n)return 0;
 if(g.ore22?.seed!==oreSeed22(g))g.ore22={seed:oreSeed22(g),left:{}};
 g.ore22.left[source.id]=available-n;gain[k]=(gain[k]||0)+n;
 return n
}
// Consume the nearest vein only once per dawn, prevent overdrawing finite
// reserves, and do not waste ore when there is no space in the stockpile.
function oreSmelt22(g,batches,ceiling){
 if(!batches)return 0;
 const v=g.inv,ore=Math.min(batches,Math.floor((v.goldore||0)/3),Math.floor((99999-v.gold)/12),Math.floor((v.coal||0)+v.wood/2));
 if(ore<=0)return 0;
 const coal=Math.min(v.coal||0,ore);
 v.goldore-=ore*3;v.coal-=coal;v.wood-=2*(ore-coal);v.gold+=12*ore;
 return ore
}
function oreScene22(g){
 for(const o of oreDefinitions22(g)){
  if(!onScene(o.x,o.y,78))continue;
  const z=groundZ(o.x,o.y);
  const remaining=oreRemaining22(g,o),rich=remaining>0,zoomed=typeof zoom==='undefined'||zoom>1.05;
  M.base(o.x,o.y,z,oreHash22(oreSeed22(g),o.id+151)*6.28);
  const tint=o.kind==='coal'?0x333633:0x887b59;
  M.gem(0,0,7,16,13,13,tint,zoomed?7:5);
  M.gem(-12,6,4,9,7,8,0x676963,5);
  M.gem(9,-9,4,10,8,7,0x77746b,5);
  if(rich)for(let j=0;j<(zoomed?8:4);j++){
   const a=j*2.4,x=Math.cos(a)*(4+j%3*2.1),y=Math.sin(a)*(3+j%3*2),h=8+(j%3)*3;
   M.gem(x,y,h,o.kind==='coal'?2.8:1.8,1.6,1.4,o.kind==='coal'?0x171b1b:[0x937438,0xc6a85a,0x8b6d35][j%3],4)
  }
 }
}
function oreHUD22(g){
 if(!exploring&&zoom<.55)return;
 const shown=oreDefinitions22(g).filter(o=>onScene(o.x,o.y,35)&&Math.hypot(o.x-cam.x,o.y-cam.y)<(exploring?330:800)).slice(0,8);
 for(const o of shown){
  const [x,y]=project(o.x,o.y,groundZ(o.x,o.y)+26);
  if(!Number.isFinite(x+y)||x<35||x>sx-35||y<15||y>sy-25)continue;
  const n=oreRemaining22(g,o);
  badge3(x,y,oreNames22[o.kind]+' · '+n+(n?' remaining':' · exhausted'),'#262a22e8',o.kind==='coal'?'#d3ded9':'#f3d382',11)
 }
}
function orePanel22(g,b){
 if(b.k==='pit'){
  const deposits=oreNear22(g,b);
  return '<small class="divider">Mineral survey</small>'+(deposits.length?deposits.map(o=>'<div class="reportLine"><span>'+oreNames22[o.kind]+'</span><b>'+oreRemaining22(g,o)+' / '+o.max+'</b></div><p>'+Math.round(Math.hypot(o.x-b.x,o.y-b.y))+' paces · '+(o.kind==='coal'?4:2)*b.lv+' units per staffed day</p>').join(''):'<p>Standard stone and iron only. Build a quarry within 260 paces of a coal seam or gold-bearing vein to work that deposit.</p>')
 }
 if(b.k==='forge')return '<small class="divider">Fuel & smelting</small><p>Forge arms with coal (1) or timber (2) per batch. A staffed smithy can also refine 3 gold ore into 12 crowns using 1 coal or 2 timber per batch.</p>';
 return ''
}
if(typeof module!=='undefined')module.exports={oreHash22,oreSeed22,oreDefinitions22,oreRemaining22,oreValid22,oreNear22,oreExtract22,oreSmelt22};
