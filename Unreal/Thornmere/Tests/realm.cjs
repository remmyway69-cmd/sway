'use strict';
// Play a whole dynasty at the production fixed timestep using real orders only.
const assert=require('node:assert/strict'),m=require('../Content/Valley/sim.js');
let ticks=0,events=0,contracts=new Set(),count=0;
function repeat(s,n){for(let j=0;j<n&&!s.over&&!s.realm.ready;j++){m.step(s,.05);ticks++}}
function construct(s,k,x,y){assert.equal(m.build(s,k,x,y),'',k+' day '+s.day)}
function opening(s){
 for(let [k,x,y] of [['home',1160,1040],['store',1200,1200],['forge',1430,1270],['shrine',1230,620]])construct(s,k,x,y);
 repeat(s,820);
 assert.equal(m.muster(s,'Pikes'),'');
 repeat(s,70);
 for(let k of ['farm','mill'])assert.equal(m.upgrade(s,s.sites.find(b=>b.k===k)),'');
 construct(s,'tower',1800,897);
}
function play(s){
 // Later Iron oath armies need a second defence line near the hall before day 12.
 if(s.level===2&&s.realm.i>10&&s.day===6)for(let p of [[1448,745],[1640,1150],[1660,975],[1240,755],[1775,764]])m.build(s,'tower',...p);
 let r=s.realm;
 if(s.pet>=0)m.reply(s,1);
 if(r.event>=0){m.realmOrder(s,'event',1);events++}
 if(!r.trip&&s.inv.gear>=20&&s.inv.iron>=15)m.realmOrder(s,'send',1);
 else if(!r.trip&&s.inv.food>=110&&s.inv.wood>80)m.realmOrder(s,'send',0);
 else if(!r.trip&&s.inv.stone>=80&&s.inv.gold>=85)m.realmOrder(s,'send',2);
 if(s.day===10)construct(s,'tower',1840,1030);
 if(s.day===15)construct(s,'tower',1467,575);
 if(s.day===20)construct(s,'tower',1576,1245);
 if(s.day===26)construct(s,'tower',1285,1320);
 if(s.day===31)construct(s,'tower',1350,660);
 if(s.day>=36&&s.day%3===0&&m.number(s,'tower')<12) {for(let [x,y] of [[1640,1150],[1448,745],[1510,615],[1600,665],[1775,764],[1730,1260],[1480,1350],[1660,975],[1760,1460],[1510,1450],[1650,1390],[1590,515],[1410,465],[1070,1140],[1240,755]])if(!m.build(s,'tower',x,y))break}
 for(let k of ['home','market','tower','tower','tower','tower','tower','tower','tower','home','home','home','home','home','home']){
  let b=s.sites.find(t=>t.k===k&&!t.build&&t.lv===1);
  if(b&&s.inv.wood>=30&&s.inv.stone>=20&&s.inv.gold>=45&&s.day>10){m.upgrade(s,b);break}
 }
 let a=m.commission(s);contracts.add(a.key);
 if(!r.signed){
 if(a.key==='donate'||a.key==='relief')m.realmOrder(s,'deliver');
 if(a.key==='soldiers'&&a.current<a.target){if(!m.number(s,'barracks')&&!s.sites.some(b=>b.k==='barracks'))m.build(s,'barracks',1020,1250);m.muster(s,'Pikes')}
 if(a.key==='favor'&&r.ties[0]<80&&!r.trip)m.realmOrder(s,'send',2);
 if(a.key==='wheat'&&s.inv.grain<150&&s.inv.gold>=50)for(let j=0;j<6;j++)m.trade(s,'grain',true);
 if(a.key==='forge'&&s.inv.gear<90&&s.inv.gold>300)for(let j=0;j<6;j++)m.trade(s,'gear',true);
 if(a.key==='stock'&&s.inv.food<160&&s.inv.gold>120)for(let j=0;j<6;j++)m.trade(s,'food',true);
 if(m.commission(s).done)assert.equal(m.realmOrder(s,'sign'),'')
 }
 for(let i of [0,2,1,3,4])if(r.points&&r.ranks[i]<5)m.realmOrder(s,'legacy',i);
}
let mode=Number(process.argv[2]||0),limit=Number(process.argv[3]||100),s=m.startShire(0,mode);
assert.equal(new Set(Array.from({length:100},(_,i)=>m.province(i).name)).size,100);
assert(m.realmOrder(s,'sign'));assert(m.realmOrder(s,'legacy',0));assert.equal(m.realmOrder(s,'redraw'),'');assert(m.realmOrder(s,'redraw'));
s=m.startShire(0,mode);
for(let i=0;i<limit;i++){
 assert.equal(s.realm.i,i);
 opening(s);
 for(let j=0;j<m.YEARS;j++){
  let r=s.realm;
  while(!s.over&&!r.ready&&s.day-r.opened<130){
   play(s);repeat(s,200);
  }
  if(s.over||!r.ready){console.log({i,j,day:s.day,over:s.over,a:m.commission(s),inv:s.inv,pop:s.pop,stage:s.stage,ties:r.ties,staff:m.spare(s),log:s.log.slice(0,3)});process.exit(1)}
  assert.equal(r.seals,j+1);count++;
  const saved=JSON.stringify(s);repeat(s,50);assert.equal(JSON.stringify(s),saved);
  s=m.nextYear(JSON.parse(saved))
 }
}
assert(s.realm.days>=limit*360);assert.equal(s.realm.history.length,limit);
if(limit===100){assert(s.realm.finished&&s.victory);assert.equal(contracts.size,17)}
console.log({mode,shires:limit,contracts:contracts.size,years:count,events,ticks,days:s.realm.days,hours:ticks*.05/3600,won:s.realm.history.reduce((n,h)=>n+h.wins,0)})
