'use strict';
const assert=require('node:assert/strict');
const m=require('../Content/Valley/sim.js'),e=require('../Content/Valley/economy15.js');
const {economyValid15:valid,economyDawn15:dawn,economyOrder15:order,economyQuote15:quote,treasuryBlank15}=e;
let s=m.startShire();
assert(valid(s));assert.equal(s.economy15,undefined);
const founding=m.foundEstate14(m.newGame(1));let before=JSON.stringify(founding);
assert(order(founding,'timber'));assert.equal(JSON.stringify(founding),before); // no market/coins
assert(order(founding,'constructor'));assert.equal(JSON.stringify(founding),before);
founding.inv.gold=20;assert.equal(order(founding,'relief'),'');assert.equal(founding.inv.food,29);assert.equal(founding.inv.wood,41);assert.equal(founding.inv.gold,0);
before=JSON.stringify(founding);assert(order(founding,'relief'));assert.equal(JSON.stringify(founding),before);assert(valid(founding));
// Real staffed estate, plenty of spare seats and homes.
s=m.startShire();s.battle=false;s.foes=[];s.over='';s.realm.ready=false;s.realm.finished=false;s.pop=40;s.mood=100;
let id=s.serial;
for(const [k,staff,lv] of [['market',2,1],['store',1,1],['well',1,1],['shrine',2,1],['barracks',3,1],['home',0,3],['home',0,3]])s.sites.push({k,x:s.sites[0].x+id*20,y:s.sites[0].y+id*10,id:++id,lv,open:true,build:0,staff});
s.serial=id;
for(const k of Object.keys(s.inv))s.inv[k]= k==='gold'?5000:100;
assert.equal(order(s,'timber'),'');assert.equal(s.inv.gold,4950);assert.equal(s.economy15.orders[0].due,s.day+3);
before=JSON.stringify(s);assert(order(s,'mason'));assert.equal(JSON.stringify(s),before);
s.day+=2;dawn(s);assert.equal(s.inv.wood,100);
s.day++;s.inv.wood=m.cap(s)-8;dawn(s);assert.equal(s.inv.wood,m.cap(s));assert.equal(s.economy15.orders[0].left.wood,22);assert(valid(s));
before=JSON.stringify(s);dawn(s);assert.equal(JSON.stringify(s),before);
s.day++;s.inv.wood-=30;dawn(s);assert.equal(s.economy15.deliveries,1);assert.equal(s.economy15.orders.length,0);
assert.equal(order(s,'caravan'),'');assert.equal(order(s,'caravan'),'');assert.equal(s.economy15.rank[0],2);assert(order(s,'caravan'));
assert.equal(order(s,'mason'),'');assert.equal(order(s,'winter'),'');assert.equal(order(s,'arms'),'');assert(order(s,'timber'));assert.equal(s.economy15.orders.length,3);assert.equal(s.economy15.orders[0].due,s.day+1);
assert.equal(order(s,'settlers'),'');assert.equal(order(s,'settlers'),'');s.inv.food=200;s.inv.wood=150;
let pop=s.pop;assert.equal(order(s,'sponsor'),'');assert.equal(s.economy15.sponsor.count,8);assert(order(s,'sponsor'));
s.day+=2;s.mood=60;dawn(s);assert.equal(s.pop,pop);assert(s.economy15.sponsor);
s.day++;s.mood=100;s.inv.food=200;dawn(s);assert.equal(s.pop,pop+8);assert.equal(s.economy15.sponsor,null);assert.equal(s.economy15.arrivals,8);
s.hall=50;s.inv.stone=100;assert.equal(order(s,'repair'),'');assert.equal(s.hall,75);assert(order(s,'repair'));
s.mood=70;s.estates[0]=50;assert.equal(order(s,'feast'),'');assert.equal(s.mood,78);assert.equal(s.estates[0],60);assert(order(s,'feast'));
s.army[0].grit=50;s.estates[2]=50;assert.equal(order(s,'pay'),'');assert.equal(s.army[0].grit,70);assert.equal(s.estates[2],55);
s.inv.gear=100;s.sites.filter(b=>b.k==='barracks'||b.k==='shrine').forEach(b=>b.staff=m.plans[b.k][2]);assert.equal(order(s,'drill'),'');assert.equal(order(s,'drill'),'');
s.day++;dawn(s);assert.equal(s.army[0].grit,78);assert(valid(s));assert(valid(JSON.parse(JSON.stringify(s))));
const bad=JSON.parse(JSON.stringify(s.economy15));bad.rank[2]=7;assert(!valid(s,bad));
assert(!valid(s,{...s.economy15,orders:[{id:'arms',due:s.day+1,left:{gear:100,wood:3}}]}));
assert(!valid(s,{...s.economy15,sponsor:{count:100,due:s.day+1}}));
assert(e.economyPanel15(s).includes('Permanent endowments'));assert(e.economyPanel15(s).includes('Armourers’ caravan'));
// Max sell price across all seasons is below the bulk cargo purchase price.
const sellMax={wood:7,stone:8,grain:5,food:13,iron:12,gear:17};
for(const c of Object.values(e.treasuryGoods15))assert(c.gold>Object.entries(c.cargo).reduce((n,[k,v])=>n+v/5*sellMax[k],0),c.name);
s.battle=true;before=JSON.stringify(s);assert(order(s,'timber'));assert.equal(JSON.stringify(s),before);
console.log('PASS · Treasury purchases, caps, caravan delivery/overflow, cooldowns, sponsorship, drill ranks, save validation, anti-arbitrage and old-save compatibility')
