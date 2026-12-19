'use strict';
// Host-owned coppicing and felling. The sparse record contains only trees
// that are currently recovering, not the entire generated forest.
const forestryRange22=430,forestryLimit22=12000;
let forestryRaw22=()=>[];
function forestryMap22(g){
 const seed=typeof mapSeed22==='function'?mapSeed22(g):g.mapSeed22??0;
 return String(seed)+':'+(g.realm?.i??-1)
}
function forestryKey22(o){return Math.round(o.x)+','+Math.round(o.y)}
function forestryDelay22(o){
 // Mature trees return after 7–9 days; always the same for this location.
 return 7+((Math.imul(Math.round(o.x),31)^Math.imul(Math.round(o.y),17))>>>0)%3
}
function forestryState22(g){const f=g.forestry22;return f?.map===forestryMap22(g)?f:null}
function forestryAge22(g,o){
 const f=forestryState22(g),day=f?.cuts[forestryKey22(o)];
 return Number.isInteger(day)?Math.max(0,g.day-day):Infinity
}
function forestryAlive22(g,o,f=forestryState22(g)){const day=f?.cuts[forestryKey22(o)];return day===undefined||g.day-day>=forestryDelay22(o)}
function forestryStamp22(g){const f=forestryState22(g);return f?f.revision+':'+(Object.keys(f.cuts).length?g.day:0):'0'}
function forestryValid22(g){
 const f=g.forestry22;if(f===undefined)return true;
 if(!f||Array.isArray(f)||typeof f.map!=='string'||!/^\d+:-?\d+$/.test(f.map)||f.map.length>32||!Number.isSafeInteger(f.revision)||f.revision<0||!f.cuts||typeof f.cuts!=='object'||Array.isArray(f.cuts))return false;
 const all=Object.entries(f.cuts);
 return all.length<=forestryLimit22&&all.every(([id,d])=>/^-?\d{1,7},-?\d{1,7}$/.test(id)&&Number.isSafeInteger(d)&&d>=1&&d<=g.day)
}
function forestryDawn22(g){
 const f=forestryState22(g);
 if(!f){g.forestry22={map:forestryMap22(g),revision:0,cuts:{}};return}
 let changed=false;
 for(const [id,d] of Object.entries(f.cuts)){
  const [x,y]=id.split(',').map(Number);
  if(g.day-d>=forestryDelay22({x,y})){delete f.cuts[id];changed=true}
 }
 if(changed)f.revision++;
}
function forestrySameBank22(g,a,b){
 return typeof river!=='function'||(a.x-river(a.y))*(b.x-river(b.y))>0
}
function forestryCandidates22(g,b,query=forestryRaw22){
 return query(b.x,b.y,forestryRange22,forestryRange22).filter(o=>o.tree&&forestryAlive22(g,o)&&Math.hypot(o.x-b.x,o.y-b.y)<=forestryRange22&&forestrySameBank22(g,b,o))
 // Distance-first with coordinate tie breaks: deterministic across peers.
 .sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y)||a.x-c.x||a.y-c.y)
}
function forestryCut22(g,o){
 if(!forestryAlive22(g,o))return 0;
 if(!forestryState22(g))forestryDawn22(g);
 const f=g.forestry22;if(Object.keys(f.cuts).length>=forestryLimit22)return 0;
 f.cuts[forestryKey22(o)]=g.day;f.revision++;
 if(typeof s!=='undefined'&&g===s&&typeof treeFalls!=='undefined'&&treeFalls.length<16&&typeof onScene==='function'&&onScene(o.x,o.y,Math.max(50,o.s))){
  treeFalls.push({o,z:groundZ(o.x,o.y),t:animClock,dir:(o.x*.011+o.y*.013)%6.28})
 }
 return Math.max(3,Math.min(9,Math.round((o.s||80)/12)))
}
function forestryYield22(g,b,query=forestryRaw22){
 // Each level coppices one actual tree a day. A depleted/out-of-reach
 // woodland produces just a little deadwood, never imaginary full logs.
 let n=0;const trees=forestryCandidates22(g,b,query),level=Math.max(1,b.lv||1);
 for(let k=0;k<level;k++)n+=trees[k]?forestryCut22(g,trees[k]):1;
 return n
}
function forestryPanel22(g,b){
 const trees=forestryCandidates22(g,b),radius=forestryRange22;
 const recovering=forestryRaw22(b.x,b.y,radius,radius).filter(o=>o.tree&&!forestryAlive22(g,o)&&Math.hypot(o.x-b.x,o.y-b.y)<=radius&&forestrySameBank22(g,b,o)).length;
 return '<p class="goal">Working woodland · '+trees.length+' mature · '+recovering+' regrowing</p><p>Staff fell actual trees within '+radius+' paces. Stumps sprout and grow into harvestable trees in 7–9 days. Exhausted grounds yield only 1 deadwood per tier.</p>'
}
function forestryDraw22(){
 const r=view3.street||view3.vista?streetRange13()+160:Math.min(10600,Math.hypot(sx,sy/view3.up)*.55/zoom+250);
 const f=forestryState22(s);if(!f||!Object.keys(f.cuts).length)return;
 for(const o of forestryRaw22(cam.x,cam.y,r,r)){
  const d=f.cuts[forestryKey22(o)];if(d===undefined)continue;
  const age=s.day-d,delay=forestryDelay22(o);if(age>=delay||!onScene(o.x,o.y,65))continue;
  if(zoom<.45&&!view3.street&&!view3.vista)continue;
  const z=groundZ(o.x,o.y),radius=Math.max(2.1,Math.min(5.2,o.s*.032)),high=zoom>1.3||view3.street;
  M.base(o.x,o.y,z);
  M.rod([0,0,0],[0,0,5.2],radius,0x65503b,radius*.9,high?8:5);
  M.rod([0,0,5.2],[0,0,5.4],radius*.84,0xd5b58a,radius*.84,high?8:5);
  if(high)for(const a of [0,2.1,4.2]){
   M.rod([Math.cos(a)*radius*.4,Math.sin(a)*radius*.4,1.6],[Math.cos(a)*radius*1.7,Math.sin(a)*radius*1.7,.25],radius*.43,0x53432e,.2,4)
  }
  if(age>=2){
   const t=(age-1)/(delay-1),h=6+o.s*.28*t,w=1+t*radius;
   M.rod([0,0,5],[0,0,h+5],w*.75,0x766346,.42,high?6:4);
   for(let i=0;i<3;i++){const a=i*2.4+o.x*.01,zz=5+h*(.45+i*.22),l=(3.5+h*.24)*(1-i*.22);
    M.rod([0,0,zz],[Math.cos(a)*l,Math.sin(a)*l,zz+h*.16],.55,0x78684b,.14,4);
    M.gem(Math.cos(a)*l,Math.sin(a)*l,zz+h*.16,l*.95,l*.8,l*.6,i%2?0x6c8246:0x4c713c,high?5:4,8)
   }
  }
 }
}
if(typeof module!=='undefined')module.exports={forestryKey22,forestryDelay22,forestryState22,forestryAlive22,forestryDawn22,forestryCandidates22,forestryCut22,forestryYield22,forestryValid22,forestryStamp22};
