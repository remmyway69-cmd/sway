'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const t=require('../Content/Valley/towncentres12.js'),m=require('../Content/Valley/sim.js'),u=require('../Content/Valley/upgrade12.js'),{pack,unpack}=require('../Content/Valley/archive.js');
assert.deepEqual(t.townCentreOrder12('Pikes*5'),{type:'Pikes',id:0,count:5});
assert.deepEqual(t.townCentreOrder12('Bows@17*3'),{type:'Bows',id:17,count:3});
for(const value of ['Pikes*0','Pikes*2','Pikes*6','Pikes*01','Bows@17*3*5','Bows@0*3','Axes@1*99999','Pikes@-9*3'])assert.equal(t.townCentreOrder12(value),null);
const s=m.startShire(0,0);
function supply(){Object.assign(s.inv,{wood:m.cap(s),stone:m.cap(s),food:m.cap(s),gear:m.cap(s),gold:90000});m.assign(s)}
function place(k){
 supply();let target;
 outer:for(let y=250;y<=1740;y+=37)for(let x=520;x<=1880;x+=37)if(!m.blocked(s,k,x,y)){target={x,y};break outer}
 assert(target,'a legal '+k+' exists');assert.equal(m.build(s,k,target.x,target.y),'');
 const site=s.sites.at(-1);site.build=0;m.assign(s);return site
}
s.pop=2000;m.assign(s);
const first=place('towncentre'),initial=m.beds(s),initialCap=m.cap(s);
assert.equal(t.townCentreArrivals15(s),4);
const market=s.sites.find(b=>b.k==='market'),garrison=place('barracks');
const rich=()=>{supply();s.inv.gold=90000};
rich();s.pop=59;m.assign(s);assert.match(u.buildingUpgradeQuote(s,first).error,/60 townspeople/);
s.pop=2000;m.assign(s);rich();
const price=t.townCentreInfo12(s,first.id).price,quote=t.townCentreBatchQuote15(s,'Pikes',first.id,3,m.spare(s));
assert.deepEqual(quote.price,Object.fromEntries(Object.entries(price).map(([k,v])=>[k,v*3])));
const before={...s.inv},roster=s.army.length;
assert.equal(m.muster(s,'Pikes',first.id,3),'');
assert.equal(s.army.length,roster+3);assert(s.army.slice(-3).every(a=>a.n===24&&a.centre===first.id));
for(const [k,v]of Object.entries(price))assert.equal(before[k]-s.inv[k],3*v);
rich();const cost=u.buildingUpgradeQuote(s,first).price;
assert.equal(m.upgrade(s,first),'');assert.equal(first.lv,2);
assert(m.beds(s)>=initial+36);assert.equal(m.cap(s),initialCap+60);assert.equal(t.townCentreArrivals15(s),6);
for(const [k,value]of Object.entries(cost))if(k==='gold')assert.equal(s.inv.gold,90000-value);
assert.match(u.buildingUpgradeQuote(s,first).error,/2 staffed market/);
rich();assert.equal(m.upgrade(s,market),'');
assert.match(u.buildingUpgradeQuote(s,first).error,/two staffed garrison/);
rich();assert.equal(m.upgrade(s,garrison),'');
rich();assert.equal(m.upgrade(s,first),'');assert.equal(first.lv,3);
assert.equal(t.townCentreInfo12(s,first.id).soldierCap,540);assert.equal(t.townCentreArrivals15(s),8);
assert(t.townCentresValid12(s),'old 24-person units survive both promotions');
const failState=JSON.stringify(s);
assert(m.muster(s,'Pikes',first.id,2));assert.equal(JSON.stringify(s),failState);
s.inv.gear=0;const noGear=JSON.stringify(s);assert.match(m.muster(s,'Pikes',first.id,5),/arms/);assert.equal(JSON.stringify(s),noGear);
for(let i=0;i<3;i++){
 const b=place('towncentre');rich();assert.equal(m.upgrade(s,b),'');rich();assert.equal(m.upgrade(s,b),'');
}
assert.equal(t.townCentreBeds12(s),432);assert.equal(t.townCentreStorage12(s),720);assert.equal(t.townCentreArrivals15(s),26);
for(const b of t.townCentreSites12(s)){
 let n=t.townCentreInfo12(s,b.id).count;
 while(n<15){
  rich();const q=15-n>=5?5:15-n>=3?3:1;
  assert.equal(m.muster(s,'Bows',b.id,q),'');n+=q;
 }
 assert.equal(t.townCentreInfo12(s,b.id).count,15);const snapshot=JSON.stringify(s);assert(m.muster(s,'Axes',b.id,1));assert.equal(JSON.stringify(s),snapshot);
}
rich();assert.equal(m.upgrade(s,garrison),''); // hall cap 8
rich();assert.equal(m.muster(s,'Axes',0,5),'');rich();assert.equal(m.muster(s,'Pikes',0,1),'');rich();assert.equal(m.muster(s,'Pikes',0,1),'');
assert.equal(s.army.length,68);assert.equal(s.army.reduce((n,a)=>n+a.n,0),2247);
assert(t.townCentresValid12(s));assert.deepEqual(unpack(pack(s)),s);
const forged=JSON.parse(JSON.stringify(s));forged.army.find(a=>a.centre===first.id).max=40;assert.throws(()=>unpack(pack(forged)));
const moved=JSON.parse(JSON.stringify(s));moved.sites.find(b=>b.id===first.id).lv=1;assert.throws(()=>unpack(pack(moved)));
console.log('PASS · three ranks with real trade/population/garrison gates, 432 additional beds, 720 stock, 26 paced arrivals, 68 companies / 2247 troops, full batch cost deduction, mixed-rank archive and tamper checks');
const scripts=['towncentres12','sim','engine3','architecture'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(scripts+`
 for(let detail of [0,1,2]){
  const counts=[];let lastHeight=0;
  for(let lv of [1,2,3]){
   M.begin();building3D({k:'towncentre',x:0,y:0,skin:22,id:22,lv,open:true,staff:4},0,1,detail,3.7);
   let data=M.data(),height=0;
   for(let i=0;i<data.length;i+=4){assert([data[i],data[i+1],data[i+2]].every(Number.isFinite));height=Math.max(height,data[i+2])}
   counts.push(M.count());assert(height>=lastHeight);if(lv===3)assert(height>132);lastHeight=height;
  }
  assert.equal(new Set(counts).size,3,'different tier silhouettes detail '+detail)
 }
`,{assert});
console.log('PASS · tier I–III all have finite, distinct 3D silhouettes at all three LODs, taller Tier III citadel');
