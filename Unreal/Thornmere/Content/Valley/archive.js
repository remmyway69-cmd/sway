'use strict';
// A portable snapshot for long campaigns. A checksum catches partial downloads.
function checksum(body){
 let h=2166136261;
 for(let i=0;i<body.length;i++)h=Math.imul(h^body.charCodeAt(i),16777619);
 return (h>>>0).toString(16)
}
function pack(state){
 if(state.inventory19&&typeof inventory19!=='undefined')inventory19.sync(state);
 let body=JSON.stringify(state);return JSON.stringify({format:'Thornmere 2',check:checksum(body),body})
}
function unpack(data){
 const reject=()=>{throw Error('Invalid campaign')};
 if(typeof data!=='string'||data.length>2000000)reject();
 let file=JSON.parse(data);
 if(file.format!=='Thornmere 2'||typeof file.body!=='string'||checksum(file.body)!==file.check)reject();
 let g=JSON.parse(file.body,(k,v)=>{
  if(['__proto__','constructor','prototype','toString','valueOf'].includes(k)||/[<>"]/.test(k)||typeof v==='string'&&/[<>"]/.test(v))reject();
  if(typeof v==='number'&&!Number.isFinite(v))reject();
  return v
 });
 if(g.mapSeed22!==undefined&&(!Number.isInteger(g.mapSeed22)||g.mapSeed22<0||g.mapSeed22>0xffffffff))reject();
 let r=g.realm;
 const valid=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
 const list=(items,n)=>Array.isArray(items)&&items.length===n;
 const border=typeof borderland==='undefined'?require('./sim.js').borderland:borderland;
 const postCount=(typeof farPosts==='undefined'?require('./sim.js').farPosts:farPosts).length;
 const pos=u=>u&&Number.isFinite(u.x)&&Number.isFinite(u.y)&&u.x>=border.left&&u.x<=border.right&&u.y>=border.top&&u.y<=border.bottom;
 if(g.hero&&(!pos(g.hero)||!Array.isArray(g.hero.visited)||g.hero.visited.length>postCount||!g.hero.visited.every(i=>valid(i,0,postCount-1))||new Set(g.hero.visited).size!==g.hero.visited.length||!['vx','vy','z','vz','stride','energy'].every(k=>Number.isFinite(g.hero[k]))))reject();
 if(g.caches!==undefined&&(!Array.isArray(g.caches)||g.caches.length>40||!g.caches.every(b=>b&&pos(b)&&typeof b.spoils==='boolean')))reject();
 if(g.hero&&['phase','heading'].some(k=>g.hero[k]!==undefined&&!Number.isFinite(g.hero[k])))reject();
 if(g.hero?.weapon!==undefined&&!['sword','spear','bow','axe'].includes(g.hero.weapon))reject();
 if(g.npcOrders!==undefined&&(!g.npcOrders||Array.isArray(g.npcOrders)||typeof g.npcOrders!=='object'||Object.keys(g.npcOrders).length>480||Object.entries(g.npcOrders).some(([k,v])=>!/^\d+$/.test(k)||+k<0||+k>=480||!Number.isInteger(v)||v<1||v>g.serial)))reject();
 if(!r||g.schema!==3||g.battle||g.over||!valid(g.day,1,1e7)||!valid(g.level,0,2)||!valid(g.stage,0,6)||!valid(g.pet,-1,3)||!valid(g.pop,0,100000)||!valid(g.serial,0,1e7))reject();
 if(typeof relicValid15==='function'&&!relicValid15(g)||typeof module!=='undefined'&&!require('./relics15.js').relicValid15(g))reject();
 if(typeof economyValid15==='function'&&!economyValid15(g)||typeof module!=='undefined'&&!require('./economy15.js').economyValid15(g))reject();
 if(typeof eventsValid15==='function'&&!eventsValid15(g)||typeof module!=='undefined'&&!require('./events15.js').eventsValid15(g))reject();
 if(typeof validEcology22==='function'&&!validEcology22(g)||typeof module!=='undefined'&&!require('./ecology22.js').validEcology22(g))reject();
 if(typeof validFounding14==='function'&&!validFounding14(g)||typeof module!=='undefined'&&!require('./sim.js').validFounding14(g))reject();
 if(!valid(r.i,0,99)||!valid(r.seals,0,9)||!valid(r.event,-1,11)||!list(r.ranks,5)||!r.ranks.every(n=>valid(n,0,5))||!list(r.ties,3)||!Array.isArray(r.history)||r.history.length>100)reject();
 if(r.field&&(!pos(r.field)||!valid(r.field.index,0,5))||r.trip&&!valid(r.trip.index,0,2))reject();
 if(!list(g.estates,3)||!g.inv||!g.delta||!g.book||!['gold','grain','gear','wood','stone','food','iron'].every(k=>valid(g.inv[k],0,1e8))||['coal','goldore'].some(k=>g.inv[k]!==undefined&&!valid(g.inv[k],0,1e8)))reject();
 if(typeof oreValid22==='function'&&!oreValid22(g))reject();
 if(typeof forestryValid22==='function'&&!forestryValid22(g)||typeof module!=='undefined'&&!require('./forestry22.js').forestryValid22(g))reject();
 if(!Array.isArray(g.sites)||!g.sites.length||g.sites.length>3000||!Array.isArray(g.army)||g.army.length>68||!Array.isArray(g.foes)||g.foes.length>100||!g.log?.[0]?.t||!Array.isArray(g.log)||!Array.isArray(g.awards))reject();
 if(g.inventory19&&!(typeof inventory19!=='undefined'?inventory19:require('./inventory19.js')).valid(g,border))reject();
 const ids=new Set();
 function entity(b){
  if(!pos(b)||!valid(b.id,1,g.serial)||ids.has(b.id))reject();
  ids.add(b.id)
 }
 if(g.sites[0]?.k!=='hall'||!Number.isFinite(g.clock)||g.clock<0)reject();
 for(let b of g.sites){
  entity(b);
  if(b.rot!==undefined&&(!Number.isInteger(b.rot)||b.rot<0||b.rot>3))reject();
  if(!valid(b.lv,1,3)||!valid(b.skin,0,22)||!['hall','wood','pit','mill','farm','market','home','shrine','tower','barracks','store','forge','well','inn','workshop','towncentre'].includes(b.k))reject();
  if(b.breaking!==undefined&&(!Number.isFinite(b.breaking)||b.breaking<=0||b.breaking>2.4||b.k==='hall'))reject()
 }
 for(let u of [...g.army,...g.foes]){
  entity(u);
  if(!valid(u.n,1,100)||!['Pikes','Bows','Axes'].includes(u.type))reject();
  if(u.impulse!==undefined&&(!u.impulse||![u.impulse.x,u.impulse.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=225)))reject();
  if(u.front!==undefined&&!valid(u.front,0,3)||u.decoy!==undefined&&!valid(u.decoy,1,g.serial))reject()
 }
 // Pre-siege campaigns omit these fields. A saved fuse, shockwave or bell
 // must resume at exactly the same point as the original simulation.
 const bounded=(n,high)=>Number.isFinite(n)&&n>=0&&n<=high;
 const optional=(v,max,test)=>v===undefined||Array.isArray(v)&&v.length<=max&&v.every(test);
 if(!optional(g.scars,80,pos)||!optional(g.remains,60,b=>pos(b)&&bounded(b.born,g.clock)))reject();
 if(!optional(g.fronts,4,i=>valid(i,0,3))||g.fronts&&new Set(g.fronts).size!==g.fronts.length)reject();
 if(g.lastFront!==undefined&&!valid(g.lastFront,0,3)||g.warSeed!==undefined&&!valid(g.warSeed,0,4294967295))reject();
 // The frontier retains discovery, expedition assignments, casualties and
 // capture status. Check every mutable field before it can drive the UI.
 if(g.camps!==undefined){
  const defs=(typeof campDefinitions==='undefined'?require('./sim.js').campDefinitions:campDefinitions)(),
   regions=typeof districtBounds==='undefined'?require('./sim.js').districtBounds:districtBounds;
  const sameAmounts=(a,b)=>a&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>a[k]===b[k]);
  if(!list(g.camps,defs.length))reject();
  let captures=0;
  for(let i=0;i<defs.length;i++){
   const c=g.camps[i],d=defs[i],region=regions[d.region],total=d.guards+g.level*2;
   if(!pos(c)||c.id!==i||c.region!==d.region||c.name!==d.name||c.tier!==d.tier
    ||c.x<=region.left||c.x>=region.right||c.y<=region.top||c.y>=region.bottom
    ||c.guards!==total||!valid(c.remaining,0,total)||typeof c.scouted!=='boolean'
    ||!['open','march','siege','captured'].includes(c.state)||!bounded(c.hold,3)
    ||!sameAmounts(c.reward,d.reward)||!sameAmounts(c.income,d.income))reject();
   if(c.state==='captured'){
    if(c.remaining||!c.scouted||c.hold||!valid(c.capturedDay,1,g.day))reject();
    captures++
   }else if(c.capturedDay!==undefined||c.state!=='siege'&&c.hold)reject()
  }
  if((g.campWins??0)!==captures)reject();
 }else if(g.campWins!==undefined||g.army.some(a=>a.raidCamp!==undefined)||g.foes.some(a=>a.campRaid!==undefined))reject();
 for(let a of g.army)if(a.raidCamp!==undefined&&(!valid(a.raidCamp,0,g.camps.length-1)||g.camps[a.raidCamp].state==='captured'))reject();
 for(let a of g.foes)if(a.campRaid!==undefined&&(!valid(a.campRaid,0,g.camps.length-1)||g.camps[a.campRaid].state!=='siege'||!pos(a.sentry)))reject();
 if(typeof tactics17!=='undefined'&&!tactics17.valid(g))reject();
 if(typeof validateWildlife12==='function'&&!validateWildlife12(g))reject();
 if(typeof validateRoads12==='function'&&!validateRoads12(g,ids))reject();
 if(g.progress12!==undefined&&typeof progressValid12==='function'&&!progressValid12(g,g.progress12))reject();
 if(typeof townCentresValid12==='function'&&!townCentresValid12(g)||typeof module!=='undefined'&&!require('./towncentres12.js').townCentresValid12(g))reject();
 if(g.hero?.vitality!==undefined&&(!Number.isFinite(g.hero.vitality)||g.hero.vitality<0||g.hero.vitality>100))reject();
 if(g.army.some(a=>a.escortPeer!==undefined&&!(a.escortPeer==='host'||/^[a-f0-9]{24}$/.test(a.escortPeer))))reject();
 if(g.swordTarget!==undefined&&!valid(g.swordTarget,1,g.serial))reject();
 if(g.forts!==undefined){
  if(!Array.isArray(g.forts)||g.forts.length>160)reject();
  const recipes=typeof works==='undefined'?require('./sim.js').works:works;
  for(let f of g.forts){
   entity(f);
   if(typeof f.kind!=='string'||!Object.prototype.hasOwnProperty.call(recipes,f.kind))reject();
   const def=recipes[f.kind];
   if(!valid(f.hp,1,def.hp)||!bounded(f.build,def.time)||typeof f.cross!=='boolean'||typeof f.open!=='boolean')reject();
   if(!bounded(f.ring,12)||!bounded(f.cool,30)||!bounded(f.fuse,1)||f.ring>f.cool)reject();
   if(f.yaw14!==undefined&&(!Number.isFinite(f.yaw14)||Math.abs(f.yaw14)>Math.PI))reject();
   if(f.angle!==undefined&&(!Number.isFinite(f.angle)||Math.abs(f.angle)>Math.PI))reject();
   if(f.open&&f.kind!=='gate'||f.cool&&!['bell','ballista','stakes'].includes(f.kind)||f.fuse&&f.kind!=='keg')reject()
  }
 }
 return g
}
if(typeof module!=='undefined')module.exports={pack,unpack};
