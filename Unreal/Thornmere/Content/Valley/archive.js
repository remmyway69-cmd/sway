'use strict';
// A portable snapshot for long campaigns. A checksum catches partial downloads.
function checksum(body){
 let h=2166136261;
 for(let i=0;i<body.length;i++)h=Math.imul(h^body.charCodeAt(i),16777619);
 return (h>>>0).toString(16)
}
function pack(state){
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
 let r=g.realm;
 const valid=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
 const list=(items,n)=>Array.isArray(items)&&items.length===n;
 const pos=u=>Number.isFinite(u.x)&&Number.isFinite(u.y)&&u.x>=-3040&&u.x<=6080&&u.y>=-1940&&u.y<=3880;
 if(g.hero&&(!pos(g.hero)||!Array.isArray(g.hero.visited)||g.hero.visited.length>12||!g.hero.visited.every(i=>valid(i,0,11))||!['vx','vy','z','vz','stride','energy'].every(k=>Number.isFinite(g.hero[k]))))reject();
 if(g.caches!==undefined&&(!Array.isArray(g.caches)||g.caches.length>40||!g.caches.every(b=>b&&pos(b)&&typeof b.spoils==='boolean')))reject();
 if(g.hero&&['phase','heading'].some(k=>g.hero[k]!==undefined&&!Number.isFinite(g.hero[k])))reject();
 if(g.sites?.some?.(b=>b.breaking!==undefined&&(!Number.isFinite(b.breaking)||b.breaking<=0||b.breaking>2.4||b.k==='hall')))reject();
 if(!r||g.schema!==3||g.battle||g.over||!valid(g.day,1,1e7)||!valid(g.level,0,2)||!valid(g.stage,0,6)||!valid(g.pet,-1,3)||!valid(g.pop,0,100000)||!valid(g.serial,0,1e7))reject();
 if(!valid(r.i,0,99)||!valid(r.seals,0,9)||!valid(r.event,-1,11)||!list(r.ranks,5)||!r.ranks.every(n=>valid(n,0,5))||!list(r.ties,3)||!Array.isArray(r.history)||r.history.length>100)reject();
 if(r.field&&(!pos(r.field)||!valid(r.field.index,0,5))||r.trip&&!valid(r.trip.index,0,2))reject();
 if(!list(g.estates,3)||!g.inv||!g.delta||!g.book||!['gold','grain','gear','wood','stone','food','iron'].every(k=>valid(g.inv[k],0,1e8)))reject();
 if(!Array.isArray(g.sites)||!g.sites.length||g.sites.length>3000||!Array.isArray(g.army)||g.army.length>8||!Array.isArray(g.foes)||g.foes.length>100||!g.log?.[0]?.t||!Array.isArray(g.log)||!Array.isArray(g.awards))reject();
 for(let b of g.sites)if(!valid(b.id,1,g.serial)||!pos(b)||!valid(b.lv,1,2)||!valid(b.skin,0,18)||!['hall','wood','pit','mill','farm','market','home','shrine','tower','barracks','store','forge'].includes(b.k))reject();
 for(let u of [...g.army,...g.foes])if(!valid(u.id,1,g.serial)||!pos(u)||!valid(u.n,1,100)||!['Pikes','Bows','Axes'].includes(u.type))reject();
 return g
}
if(typeof module!=='undefined')module.exports={pack,unpack};
