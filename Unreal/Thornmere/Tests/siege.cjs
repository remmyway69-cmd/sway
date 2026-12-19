'use strict';
// Real 50 ms simulation steps. No engine or rendering dependency.
const assert=require('node:assert/strict'),m=require('../Content/Valley/sim.js');
const {pack,unpack}=require('../Content/Valley/archive.js');
const step=(s,n,fx)=>{for(let i=0;i<n;i++)m.step(s,.05,fx)};
const plan=(kind,x,y,cross=false)=>m.fortLine(kind,{x,y},{x,y},cross);
function place(s,kind,x,y,cross){
 assert.equal(m.erect(s,plan(kind,x,y,cross)),'');
 return s.forts.at(-1)
}
function raider(s,x,y){
 m.raid(s);const a=s.foes[0];
 a.x=x;a.y=y;s.foes=[a];return a
}
const roundTrip=s=>unpack(pack(s));
{
 const s=m.startShire(),start=s.inv.wood;
 const line=m.fortLine('wall',{x:700,y:800},{x:829,y:802},false);
 assert.equal(line.length,3);assert.equal(line[2].x,828);assert(!line[1].cross);
 assert.equal(m.erect(s,line),'');assert.equal(s.inv.wood,start-15);
 assert.equal(m.wallGap({x:732,y:803},line[0]),0);
 assert.equal(m.wallGap({x:732,y:803},line[1]),0);
 const another=m.fortLine('wall',{x:810,y:930},{x:809,y:799},false);
 assert(another[0].cross);assert.equal(another.at(-1).y,802);
 // Reject an entire drag if its final segment lands on an occupied tile.
 const prev=structuredClone(s);
 assert(m.erect(s,another));assert.deepEqual(s,prev);
 const dup=plan('keg',700,700);assert(m.erect(s,[dup[0],dup[0]]));
 assert(m.erect(s,plan('gate',1450,914)));
 assert(m.erect(s,plan('bell',1988,957)));assert(m.erect(s,plan('keg',-200,0)));
 assert(m.erect(s,plan('nonsense',750,750)));assert.deepEqual(s,prev);
 assert(m.build(s,'home',828,800));assert(m.operate(s,s.forts[0],'salvage'));
 const ev=[];step(s,55,(a)=>ev.push(a.event));
 assert(ev.includes('hammer'));assert(s.forts.every(f=>!f.build));
 assert.equal(m.operate(s,s.forts[0],'salvage'),'');assert.equal(s.inv.wood,start-13);
 assert.equal(s.forts.length,2);s.inv.wood=0;
 assert(m.erect(s,plan('gate',750,750)));assert.equal(s.forts.length,2)
}
console.log('PASS · atomic placement, full wall footprint, construction, material cost and reclaim');
{
 const s=m.startShire(),gate=place(s,'gate',800,914,true);
 step(s,70);let a=raider(s,772,914);const before=a.x;
 step(s,1);assert.equal(a.x,before);assert(gate.hp<190);
 const wood=s.inv.wood;
 assert.equal(m.operate(s,gate,'repair'),'');assert.equal(gate.hp,190);assert.equal(s.inv.wood,wood-3);
 assert.equal(m.operate(s,gate,'toggle'),'');assert(gate.open);
 step(s,35);assert(a.x>812);assert.equal(gate.hp,190);
 assert.equal(m.operate(s,gate,'toggle'),'');
 const events=[];step(s,380,f=>events.push(f.event));assert(!s.forts.length);assert(events.includes('break'))
}
console.log('PASS · gates hold, repair, let troops through, and collapse under repeated attacks');
{
 const s=m.startShire(),bell=place(s,'bell',800,600),far=place(s,'bell',1310,620);
 step(s,80);const a=raider(s,760,914);
 assert.equal(m.operate(s,bell,'ring'),'');assert.equal(a.decoy,bell.id);
 assert(m.operate(s,bell,'ring'));const copy=roundTrip(s);
 step(s,42);step(copy,42);assert.deepEqual(s,copy);assert(a.y<825);
 assert.equal(m.operate(s,far,'ring'),'');assert.equal(bell.ring,0);
 assert.equal(a.decoy,far.id);assert(m.operate(s,bell,'ring'));
 step(s,241);assert.equal(far.ring,0);assert(far.cool>0);
 step(s,375);assert.equal(bell.cool,0)
}
console.log('PASS · decoy diverts approaching raiders, second bell takes over, recharge and save replay');
{
 const s=m.startShire(),a=place(s,'keg',800,700),b=place(s,'keg',880,700);
 const wall=place(s,'wall',850,747),far=place(s,'keg',1050,540);
 step(s,53);const guest=s.army[0];guest.x=780;guest.y=700;
 assert.equal(m.operate(s,a,'light'),'');assert(m.operate(s,a,'light'));
 step(s,9);const copy=roundTrip(s);assert.deepEqual(copy,s);
 const events=[];step(s,11,f=>events.push(f.event));step(copy,11);assert.deepEqual(s,copy);
 assert.equal(events.filter(k=>k==='blast').length,1);
 assert(b.fuse>0&&b.fuse<.25);assert(far.fuse===0);assert(s.loss>0);
 assert(guest.x<780&&guest.impulse.x<0);assert(wall.hp<132);
 const kicked=roundTrip(s);step(s,10);step(kicked,10);assert.deepEqual(kicked,s);
 assert.equal(s.scars.length,2);assert(!s.forts.includes(b));
 assert(s.forts.includes(far));
 let enemy=raider(s,1040,530);step(s,1);assert(far.fuse>0);
 step(s,19);assert.equal(s.scars.length,3);assert(enemy.n<enemy.max);
 assert.deepEqual(roundTrip(s),s);
 for(let changes of [{scars:Array(81).fill({x:0,y:0})},{warSeed:-1},{fronts:[0,0]},
  {lastFront:4},{remains:[{x:8,y:9,born:s.clock+1}]},{forts:[{...far,fuse:10}]},
  {forts:[{...far,id:s.sites[0].id}]},{forts:[{...far,kind:'invalid'}]},
  {forts:[{...far,ring:8,cool:10}]},{army:[{...guest,impulse:{x:1000,y:0}}]}]){
   assert.throws(()=>roundTrip({...s,...changes}))
 }
}
console.log('PASS · timed and proximity blasts, chains, building damage, knockback, friendly fire and validated backups');
{
 const s=m.startShire(),copy=roundTrip(s),sides=new Set();
 for(let i=0;i<25;i++){
  const last=s.lastFront;const plan=m.fronts(s);
  assert.deepEqual(plan,m.fronts(copy));assert.equal(new Set(plan).size,4);
  assert.notEqual(plan[0],last);sides.add(plan[0])
 }
 assert.equal(sides.size,4);
 const site=s.sites[2];assert(m.dismantle(s,site));step(s,51);
 assert(s.remains.length===1);assert.deepEqual(roundTrip(s),s);
 assert.equal(m.build(s,'home',site.x,site.y),'');assert(!s.remains.length);
 assert(m.dismantle(s,s.sites[3]));step(s,51);assert(s.remains.length);
 step(s,2402);assert(!s.remains.length)
}
console.log('PASS · all four approach directions, repeatable shuffle and persistent rubble through rebuilding and regrowth');
function battle(seed,strategy){
 let s=m.pitchedBattle(seed);
 assert.equal(new Set(s.fronts).size,3);assert.equal(new Set(s.foes.map(a=>a.front)).size,3);
 if(strategy==='hold')for(let u of s.army){u.stance='Hold';u.x=850;u.y=200}
 if(strategy==='fortify')for(let side of s.fronts){
  // Invest only in threatened approaches. Leave gaps at occupied plots.
  const a=(side-1)*Math.PI/2,r=side===1?330:400;
  for(let [kind,d,span] of [['keg',r,70],['wall',r-66,64]])for(let offset of [-span,0,span]){
   const parts=plan(kind,m.keep.x+d*Math.cos(a)-offset*Math.sin(a),m.keep.y+d*Math.sin(a)+offset*Math.cos(a),side%2===1);
   if(!m.quoteWorks(s,parts))assert.equal(m.erect(s,parts),'')
  }
 }
 step(s,2300);assert(s.over||s.victory);return s
}
let open=battle(82840,''),fortified=battle(82840,'fortify');
assert(open.over);assert(fortified.victory&&fortified.scars.length>0&&fortified.loss<open.loss);
assert(battle(47312,'').victory);assert(battle(47312,'hold').over);
console.log('PASS · three-front attack, holding away from the town loses, active fortification flips a defeat');
