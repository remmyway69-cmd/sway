'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const t=require('../Content/Valley/towncentres12.js'),m=require('../Content/Valley/sim.js'),{pack,unpack}=require('../Content/Valley/archive.js');
assert.deepEqual(t.townCentreOrder12('Pikes'),{type:'Pikes',id:0});
assert.deepEqual(t.townCentreOrder12('Bows@28'),{type:'Bows',id:28});
for(let arg of ['Bows@0','Pikes@007','Axes@-1','Pikes@NaN','other@2','__proto__','Bows@2junk'])assert.equal(t.townCentreOrder12(arg),null);
const sample={sites:[{id:1,k:'hall',x:0,y:0}],army:[]};
assert.match(t.townCentreBlock12(sample,245-1,0),/245/);assert.equal(t.townCentreBlock12(sample,245,0),'');
for(let j=1;j<=4;j++)sample.sites.push({id:1+j,k:'towncentre',x:300*j,y:0,build:0,staff:4,open:true,lv:1,skin:22});
assert.equal(t.townCentreBeds12(sample),144);assert.equal(t.townCentreStorage12(sample),240);
assert.match(t.townCentreBlock12(sample,1500,0),/four/);
sample.sites[1].open=false;assert.equal(t.townCentreStorage12(sample),180);assert.equal(t.townCentreBeds12(sample),144);sample.sites[1].open=true;
sample.sites[2].build=2;assert.equal(t.townCentreStorage12(sample),180);assert.equal(t.townCentreBeds12(sample),108);sample.sites[2].build=0;
assert(t.townCentresValid12(sample));sample.sites[2].lv=2;assert(t.townCentresValid12(sample));assert.equal(t.townCentreBeds12(sample),180);sample.sites[2].lv=4;assert(!t.townCentresValid12(sample));sample.sites[2].lv=1;
const scripts=['towncentres12','sim','engine3','architecture'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(scripts+`
 for(let detail of [0,1,2]){
  let previous=0;
  for(let p of [.2,.52,.8,1]){
   M.begin();building3D({k:'towncentre',x:0,y:0,skin:22,id:44,lv:1,open:true,staff:4},0,p,detail,3.5);
   const data=M.data();assert(M.count()>0);assert(M.count()!==previous);previous=M.count();
   let y=-Infinity,x=-Infinity,z=-Infinity;
   for(let i=0;i<data.length;i+=4){assert([data[i],data[i+1],data[i+2]].every(Number.isFinite));x=Math.max(x,Math.abs(data[i]));y=Math.max(y,Math.abs(data[i+1]));z=Math.max(z,data[i+2])}
   if(p===1){assert(x>=55&&x<100);assert(y>=35&&y<90);assert(z>70)}
  }
 }
 `,{assert});
console.log('PASS · four-centre placement rules, unlocked housing & stores, safe order parser and finite non-identical regional architecture at 4 build stages × 3 quality modes');
{
 const s=m.startShire(0,0);
 s.pop=360;Object.assign(s.inv,{wood:110,stone:110,gold:900,gear:110,food:110});m.assign(s);
 const supply=()=>Object.assign(s.inv,{wood:Math.min(m.cap(s),350),stone:Math.min(m.cap(s),350),gold:9000,gear:Math.min(m.cap(s),350),food:Math.min(m.cap(s),350)});
 const originalCap=m.cap(s),originalBeds=m.beds(s);
 for(let i=0;i<4;i++){
  supply();let target;
  for(let y=280;y<1620&&!target;y+=50)for(let x=600;x<1880&&!target;x+=50){if(!m.blocked(s,'towncentre',x,y))target={x,y}}
  assert(target,'a valid seat exists near the growing settlement');
  assert.equal(m.build(s,'towncentre',target.x,target.y),'');
  const b=s.sites.at(-1);assert.equal(b.k,'towncentre');assert(b.build>=5);for(let i=0;i<201;i++)m.step(s,.05);assert.equal(b.build,0);assert.equal(b.staff,4);
 }
 const seats=t.townCentreSites12(s);assert.equal(seats.length,4);assert.equal(m.beds(s),originalBeds+144);assert.equal(m.cap(s),originalCap+240);
 assert.match(m.blocked(s,'towncentre',100,1000),/four/);
 for(let b of seats){
  for(let i=0;i<9;i++){
   supply();const before={...s.inv};let kind=['Pikes','Bows','Axes'][i%3];
   assert.equal(m.muster(s,kind,b.id),'');const a=s.army.at(-1);assert.equal(a.n,24);assert.equal(a.max,24);assert.equal(a.centre,b.id);
   assert.equal(a.type,kind);assert(Math.hypot(a.x-b.x,a.y-b.y)<250);
   assert.equal(before.gear-s.inv.gear,24);assert.equal(before.gold-s.inv.gold,40);assert.equal(before.food-s.inv.food,12);
  }
  assert.equal(t.townCentreInfo12(s,b.id).soldiers,216);
  assert(m.muster(s,'Pikes',b.id));assert.equal(m.dismantle(s,b),false);
 }
 assert.equal(s.army.filter(a=>a.centre).length,36);
 assert.equal(s.army.filter(a=>a.centre).reduce((n,a)=>n+a.n,0),864);
 s.pop=500;m.assign(s);supply();
 assert.equal(m.muster(s,'Pikes'),'');assert(m.muster(s,'Pikes')); // Main hall retains 2 separately.
 assert.deepEqual(unpack(pack(s)),s);
 for(let forged of [0,99999]){const g=JSON.parse(JSON.stringify(s));g.army.find(a=>a.centre).centre=forged;assert.throws(()=>unpack(pack(g)))}
 const bad=JSON.parse(JSON.stringify(s));bad.army.find(a=>a.centre).n=25;assert.throws(()=>unpack(pack(bad)));
 console.log('PASS · built four independent centres, 36 regional recruits / 864 soldiers, hall still usable, deducted supply, blocking unsafe dismantle, portable save and tamper rejection');
}
