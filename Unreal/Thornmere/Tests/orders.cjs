'use strict';
const assert=require('node:assert/strict'),m=require('../Content/Valley/sim.js');
function tick(s,n){for(let i=0;i<n;i++)m.step(s,.05)}
let types=new Set(),routes=new Set();
for(let i=0;i<12;i++){
 let s=m.startShire(0,1);
 s.day=i*10+1;
 assert.equal(m.takeField(s),'');assert(m.takeField(s));
 let f=s.realm.field;types.add(f.index);routes.add(f.x+','+f.y);
 s.army[0].to={x:f.x,y:f.y};
 for(let j=0;j<1700&&!f.ambush;j++)tick(s,1);
 assert(f.ambush);let saved=JSON.parse(JSON.stringify(s));
 tick(s,550);tick(saved,550);
 assert.deepEqual(saved,s);
 assert.equal(s.realm.field,null);assert.equal(s.army[0].veteran,1);assert.equal(s.realm.patrols,1);
 assert(s.awards.includes('Road warden'));assert(m.takeField(s))
}
assert.equal(types.size,6);assert.equal(routes.size,6);
let s=m.startShire();m.takeField(s);tick(s,2020);assert.equal(s.realm.field,null);assert(!s.realm.patrols);
s=m.startShire(0,0);assert.equal(m.takeField(s),'');
s.army[0].to={x:s.realm.field.x,y:s.realm.field.y};
tick(s,1450);assert.equal(s.won,0);assert.equal(s.realm.patrols,1);
console.log('PASS · all six assignments and marker sites, ambush saves, veteran grants, expiration and peaceful patrol');
s=m.startShire();tick(s,8020);assert(!s.realm.ready);
assert.equal(m.build(s,'home',1160,1040),'');tick(s,800);
assert.equal(m.realmOrder(s,'sign'),'');assert(s.realm.ready);assert.equal(s.realm.points,1);
m.nextYear(s);assert.equal(m.realmOrder(s,'legacy',2),'');assert.equal(s.realm.ranks[2],1);
assert(m.realmOrder(s,'legacy',3));assert(!s.realm.signed);assert.equal(s.realm.seals,1);
console.log('PASS · late signatures, year advance and traditions');
const archive=require('../Content/Valley/archive.js');
m.takeField(s);tick(s,333);
const copy=archive.pack(s);assert.deepEqual(archive.unpack(copy),s);
assert.throws(()=>archive.unpack(copy.substring(0,copy.length-2)));
assert.throws(()=>archive.unpack(copy.replace('Alderwick','Rook')));
assert.throws(()=>archive.unpack(archive.pack({...s,realm:{...s.realm,i:123}})));
console.log('PASS · portable dynasty backup round trip, truncated, altered and invalid files');
