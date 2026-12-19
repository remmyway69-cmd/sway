'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['sim','archive','npcorders','wildlife12','village'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{
 assert,console,s:null,walkers:[],cam:{x:1450,y:914},note(){},refresh(){},save(){},foley(){}
});
function verify(){
 const g=startShire(),w=wildlife12(g);
 const second=wildlife12(startShire());
 assert.equal(JSON.stringify(w),JSON.stringify(second),'deterministic regional wildlife');
 assert(w.animals.length>=100&&w.fish.length>=15);
 assert(new Set(w.animals.map(x=>x.kind)).size===4);
 assert(validateWildlife12(g));
 assert(w.animals.every(a=>wildDry(g,a.x,a.y)));
 const hare=w.animals.find(a=>a.kind==='hare'),hero={x:hare.x-65,y:hare.y,energy:100,z:0,vz:0};
 g.hero=hero;
 assert.equal(wildHeroAction(g,hero,'hunt'),'');
 assert.equal(hero.wildAction.kind,'hunt');assert.notEqual(wildHeroAction(g,hero,'hunt'),'');
 wildHeroStep(g,hero,.94);assert.equal(hare.hp,0);assert.equal(w.totals.hunts,1);
 wildHeroStep(g,hero,.5);assert(!hero.wildAction);
 wildHeroStep(g,hero,.5);hero.x=hare.x-10;
 assert.equal(wildHeroAction(g,hero,'harvest'),'');
 const food=g.inv.food;wildHeroStep(g,hero,1.34);
 assert(hare.spent&&w.totals.meat===3);assert.equal(g.inv.food,food+3);
 wildHeroStep(g,hero,.6);assert.notEqual(wildHeroAction(g,hero,'harvest'),'');
 const pool=w.fish[0];hero.x=pool.bankX;hero.y=pool.y;
 assert.equal(wildHeroAction(g,hero,'fish'),'');
 const before=pool.stock,fishFood=g.inv.food;
 wildHeroStep(g,hero,3.7);assert.equal(pool.stock,before-1);assert.equal(g.inv.food,fishFood+3);assert.equal(w.totals.catches,1);
 wildlifeStep(g,43);assert.equal(pool.stock,before);
 wildlifeStep(g,103);assert(hare.hp>0&&!hare.spent,'carcass replenishes after recovery time');

 s=startShire();assign(s);liveVillage(0);
 const resident=walkers[0],old=s.sites.map(b=>b.staff).reduce((v,n)=>v+n,0);
 assert.equal(assignNPCWildOrder(s,resident.i,'fish'),'');assert.equal(wildLabor(s),1);
 assert(s.sites.reduce((v,b)=>v+b.staff,0)+wildLabor(s)<=workers(s));
 liveVillage(0);assert.equal(resident.trade,'Fisher');assert(resident.wildRole==='fish');
 const world=wildlife12(s),worker=world.workers[0];
 const snapshot=JSON.stringify(worker);
 for(let i=0;i<1200;i++)wildlifeStep(s,.1);
 assert.notEqual(JSON.stringify(world.workers[0]),snapshot);
 
 assert(world.totals.fish>0,'NPC fisher delivers catches to the actual food inventory');
 liveVillage(0);assert.equal(resident.x,world.workers[0].x);assert.equal(resident.y,world.workers[0].y);
 const otherId=1;
 assert.equal(assignNPCWildOrder(s,otherId,'hunt'),'');
 for(let i=0;i<2000;i++)wildlifeStep(s,.1);
 console.log('PASS · NPCs delivered '+world.totals.meat+' game-food and '+world.totals.fish+' fish-food in the simulated work period');
 assert(world.totals.meat>0,'NPC hunter kills, gathers and delivers game meat');
 assert(validateWildlife12(s));
 {const loaded=unpack(pack(s));assert.equal(JSON.stringify(loaded.wildlife),JSON.stringify(s.wildlife));assert.equal(loaded.npcWildOrders[otherId],'hunt');}
 assert.equal(assignNPCOrder(s,otherId,0),'');assert(!s.npcWildOrders[otherId]);assert(!wildWorkerFor(s,otherId));
 const target=s.sites.find(b=>b.k==='wood');
 assert.equal(assignNPCOrder(s,resident.i,target.id),'');assert.equal(s.npcOrders[resident.i],target.id);assert(!wildWorkerFor(s,resident.i));
 assert(s.sites.reduce((v,b)=>v+b.staff,0)<=workers(s));
 assert(validateWildlife12(s));
 console.log('PASS · deterministic wildlife, species/AI, bow and harvest, finite fish stock and replenishment, specialist labour, NPC hunter/fisher economy, same 3D roster and save validation');
}
