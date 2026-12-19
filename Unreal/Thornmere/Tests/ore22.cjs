'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const base=__dirname+'/../Content/Valley/';
const files=['ore22','inventory19','sim','traveller','archive','multiplayer'];
const src=files.map(f=>fs.readFileSync(base+f+'.js','utf8')).join('\n');
vm.runInNewContext(src+`
const g=startShire(0,0);g.hero=newTraveller();g.forts=[];g.caches=[];g.army=[];g.foes=[];
const start=oreDefinitions22(g);assert(start.some(o=>o.kind==='coal'));assert(start.some(o=>o.kind==='goldore'));
assert.equal(oreDefinitions22(g),start);
const a=start[0],b=start[1];
let wells={coal:0,goldore:0};
assert.equal(oreExtract22(g,{x:a.x,y:a.y,lv:1},wells,110),4);
assert.equal(wells.coal,4);assert.equal(oreRemaining22(g,a),a.max-4);
assert.equal(oreExtract22(g,{x:b.x,y:b.y,lv:1},wells,110),2);
assert.equal(oreRemaining22(g,b),b.max-2);
g.inv.coal=110;assert.equal(oreExtract22(g,{x:a.x,y:a.y,lv:1},wells,110),0);assert.equal(oreRemaining22(g,a),a.max-4);
g.inv.coal=5;g.inv.goldore=6;const gold=g.inv.gold;
assert.equal(oreSmelt22(g,2,110),2);assert.equal(g.inv.gold,gold+24);assert.equal(g.inv.coal,3);assert.equal(g.inv.goldore,0);
inventory19.init(g);assert(inventory19.valid(g,borderland));
g.hero.x=g.sites[0].x;g.hero.y=g.sites[0].y;
assert.equal(inventory19.withdraw(g,'host',g.hero,'hero',g.sites[0].id,'coal'),'');assert.equal(inventory19.cargo(g,'host').coal,3);
assert.equal(inventory19.deposit(g,'host',g.hero,'hero',g.sites[0].id,cap(g)),'');assert.equal(g.inv.coal,3);
assert(oreValid22(g));const saved=unpack(pack(g));assert.equal(oreRemaining22(saved,a),a.max-4);assert(netValidateWorld(saved));
const forged=JSON.parse(JSON.stringify(saved));forged.ore22.left[a.id]=a.max+1;assert(!oreValid22(forged));assert(!netValidateWorld(forged));
const legacy=JSON.parse(JSON.stringify(g));delete legacy.ore22;delete legacy.inv.coal;delete legacy.inv.goldore;
for(const o of Object.values(legacy.inventory19.stores)){delete o.goods.coal;delete o.goods.goldore}
assert(inventory19.valid(legacy,borderland));inventory19.init(legacy);assert.equal(legacy.inv.coal,0);assert(inventory19.valid(legacy,borderland));
console.log('PASS · stable mineral placement, extraction/depletion/cap, ore smelting, coal stock logistics, validation and old-save migration');
`,{assert,console,performance});
