'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const base=__dirname+'/../Content/Valley/';
const files=['inventory19','sim','traveller','escort12','inventory-ui19','multiplayer','archive'];
const src=files.map(f=>fs.readFileSync(base+f+'.js','utf8')).join('\n');
const ctx={console,assert,performance,paused:false,modal:'',oldCam:null,netStateMock:null,heroAct:null,s:null};
vm.runInNewContext(src+`
 const I=inventory19, g=startShire(0,0);s=g;g.hero=newTraveller();g.forts=[];g.caches=[];g.army=[];g.foes=[];
 const starting={...g.inv};I.init(g);assert(I.valid(g,borderland));
 assert.equal(I.store(g,g.sites[0].id).goods.wood,starting.wood);
 const b=site(g,'store',1450,1390,0);g.sites.push(b);assign(g);I.sync(g);
 assert(I.store(g,b.id).goods.wood>0&&I.store(g,b.id).goods.food>0);
 assert.deepEqual(g.inv,starting,'migration and warehouse completion conserve all stocks');
 // Direct economy mutations are reconciled in deterministic order.
 g.inv.wood-=8;g.inv.food+=5;I.sync(g);assert(I.valid(g,borderland));
 const conservation=()=>Object.fromEntries(I.keys.map(k=>[k,g.inv[k]+g.inventory19.loot.reduce((v,p)=>v+p.goods[k],0)+Object.values(g.inventory19.packs).reduce((v,p)=>v+p.goods[k],0)]));
 const ledger=conservation();
 g.hero.x=b.x;g.hero.y=b.y+60;
 assert.equal(I.withdraw(g,'host',g.hero,'hero',b.id,'wood'),'');
 assert.equal(I.cargo(g,'host').wood,10);assert.equal(g.inv.wood,ledger.wood-10);
 assert.equal(I.deposit(g,'host',g.hero,'hero',b.id,cap(g)),'');
 assert.deepEqual(conservation(),ledger);
 const stock={...I.store(g,b.id).goods};
 I.spill(g,b);g.sites.splice(g.sites.indexOf(b),1);I.sync(g);
 const pile=g.inventory19.loot[0];assert.deepEqual(pile.goods,stock);
 assert.deepEqual(conservation(),ledger);
 // Two competing players cannot duplicate a pile, and distant pickups fail.
 let peer={x:b.x+1000,y:b.y+1000};
 assert(I.collect(g,'peer-'+'a'.repeat(24),peer,'hero',pile.id));
 g.hero.x=b.x;g.hero.y=b.y+25;
 assert.equal(I.collect(g,'host',g.hero,'hero',pile.id),'');
 assert.equal(I.sum(I.cargo(g,'host')),36);
 peer={x:b.x+20,y:b.y};
 const peerId='peer-'+'a'.repeat(24);
 if(g.inventory19.loot.length)assert.equal(I.collect(g,peerId,peer,'hero',pile.id),'');
 assert.deepEqual(conservation(),ledger);assert(I.valid(g,borderland));
 assert(I.collect(g,'host',g.hero,'hero',pile.id));
 const u=company(g,'Pikes',g.hero.x,g.hero.y,18,false);g.army.push(u);
 assert.equal(I.transfer(g,'host',g.hero,I.armyKey(u),u,'army'),'');assert.equal(I.sum(I.cargo(g,'host')),0);
 assert.equal(I.sum(I.cargo(g,I.armyKey(u))),36);
 // Casualties reduce the carrying limit and the missing goods are dropped.
 g.clock=1;u.n=4;I.tick(g,cap(g),log,.05);assert.equal(I.sum(I.cargo(g,I.armyKey(u))),16);
 assert.deepEqual(conservation(),ledger);
 u.n=0;I.tick(g,cap(g),log,.05);g.army=[];assert.deepEqual(conservation(),ledger);
 // Deposit at a chosen storage only on arrival, never by selecting it remotely.
 const hall=g.sites[0];assert(I.deposit(g,peerId,peer,'hero',hall.id,cap(g)));
 peer.x=hall.x;peer.y=hall.y+80;assert.equal(I.deposit(g,peerId,peer,'hero',hall.id,cap(g)),'');
 assert.deepEqual(conservation(),ledger);
 // Simulated raider takes actual stock and burns a granary; no reward is minted.
 const granary=site(g,'store',1450,1390,0);g.sites.push(granary);assign(g);I.sync(g);
 const red=company(g,'Axes',granary.x,granary.y+70,24,true);if(red.id%2===0)red.id=++g.serial;g.foes=[red];
 const beforeRaid=conservation();assert.equal(I.raidTarget(g,red),granary);
 for(let i=0;i<8&&g.sites.includes(granary);i++){
  red.escape19=undefined;const state=I.plunder(g,red,granary,log);
  if(state==='destroy'){g.sites.splice(g.sites.indexOf(granary),1);I.sync(g)}
 }
 assert(!g.sites.includes(granary),'granary destroyed');assert(I.sum(I.cargo(g,I.armyKey(red)))>0);assert.deepEqual(conservation(),beforeRaid);
 I.drop(g,I.armyKey(red),red);g.foes=[];assert.deepEqual(conservation(),beforeRaid);
 I.sync(g);assert(I.valid(g,borderland));
 const reloaded=unpack(pack(g));assert(I.valid(reloaded,borderland));assert.deepEqual(reloaded.inventory19,g.inventory19);
 const forged=JSON.parse(JSON.stringify(g));forged.inv.food+=1000;assert(!I.valid(forged,borderland));assert(!netValidateWorld(forged));
 assert(netValidateWorld(g));
 // Host permission and private identity checks: guests cannot withdraw or access other bags.
 const p={id:'b'.repeat(24),h:{x:hall.x,y:hall.y+80}};
 assert(inventoryCommand19(g,p.h,p.id,['inv19hero','withdraw',String(hall.id),'food']));
 assert(netPermission13(p,'inventoryArmy19'));p.permission13='Commander';assert.equal(netPermission13(p,'inventoryArmy19'),'');
 assert(netOrder(p,{action:'inventoryArmy19',parts:['inv19army','drop','1']}));
 const bad={...g,inventory19:{...g.inventory19,loot:[{id:1,x:0,y:0,goods:{wood:-1}}]}};assert(!I.valid(bad,borderland));
 // Exercise the combat simulation itself (not only the plunder helper).
 const w=newGame(0);w.hero=newTraveller();w.forts=[];w.army=[];w.foes=[];I.init(w);
 const warehouse=site(w,'store',1450,1550,0);w.sites.push(warehouse);assign(w);I.sync(w);
 const raider=company(w,'Axes',warehouse.x,warehouse.y+80,32,true);if(raider.id%2===0)raider.id=++w.serial;w.foes=[raider];
 for(let j=0;j<115;j++)step(w,.05);
 assert(!w.sites.includes(warehouse),'combat AI destroys a granary at its target');assert(w.inventory19.loot.some(o=>I.sum(o.goods)>0));
 assert(raider.escape19,'raider withdraws with loot after the strike');assert(I.valid(w,borderland));
 // Army target order moves the unit into range, then transfers cargo into the selected warehouse.
 w.foes=[];I.tick(w,cap(w),log,.05);const friendly=company(w,'Pikes',800,1420,18,false);w.army=[friendly];const p2=I.pile(w,{x:830,y:1450},{food:9});
 assert.equal(inventoryCommand19(w,w.hero,'host',['inv19army','pickup',String(friendly.id),String(p2.id)]),'');
 assert(I.sum(I.cargo(w,I.armyKey(friendly)))>0);
 const targetHall=w.sites[0];assert.equal(inventoryCommand19(w,w.hero,'host',['inv19army','deliver',String(friendly.id),String(targetHall.id)]),'');
 assert.equal(friendly.delivery19,targetHall.id);
 // Arrive at the selected building and simulate delivery.
 friendly.x=targetHall.x;friendly.y=targetHall.y+100;w.clock=Math.ceil(w.clock)+.25;const n0=w.inv.food;
 I.tick(w,cap(w),log,.05);assert(w.inv.food>n0||I.sum(I.cargo(w,I.armyKey(friendly)))===0);
 console.log('PASS · legacy migration, physical stock balances, withdrawal/deposit, destroyed storage, competing pickup, range checks, company transfer, casualty drops, theft, save round trip, validation and guest permissions');
`,ctx);
