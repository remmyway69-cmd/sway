'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=path.join(__dirname,'../Content/Valley/duel12.js');
const {duelNew12:newMatch,duelQuote12:quote,duelApply12:order,duelView12:view,duelAI12:ai,duelScore12:score,duelEconomy12:economy,DUEL12_ROUNDS}=require(source);
const clone=x=>JSON.parse(JSON.stringify(x)),ok=(g,i,a,k='')=>assert.equal(order(g,i,a,k),'',a+': '+k);
const end=g=>{ok(g,0,'end');ok(g,1,'end')};
let g=newMatch('H','R');
assert.equal(g.players[0].pop,6);assert.deepEqual(g.players[0].stock,g.players[1].stock);assert.notEqual(g.players[0].stock,g.players[1].stock);
assert.equal(quote(g,0,'attack','raid').ok,false);assert.equal(quote(g,0,'recruit','levy').ok,false);assert.equal(quote(g,0,'research','drill').ok,false);
const untouched=clone(g.players[1]);assert(order(g,0,'build','__proto__'));assert(order(g,3,'build','farm'));assert(order(g,0,'stock','99999'));
ok(g,0,'build','woods');ok(g,0,'tax','low');ok(g,0,'build','farm');assert.deepEqual(g.players[1],untouched);
assert.equal(g.players[0].stock.wood,0);assert(order(g,0,'build','woods'));ok(g,0,'end');
assert.equal(g.round,1);assert(order(g,0,'focus','industry'));ok(g,1,'end');assert.equal(g.round,2);assert.equal(g.players[0].ap,3);
assert.equal(view(g,0).rival.spy,null);assert.equal('stock' in view(g,0).rival,false);assert.notEqual(view(g,1).mine.stock,g.players[1].stock);end(g);
assert.equal(g.round,3);ok(g,0,'spy');assert(view(g,0).rival.spy);assert.equal(view(g,1).rival.spy,null);
end(g);end(g);assert.equal(view(g,0).rival.spy,null);
// A well-prepared midgame fixture exercises genuine recruitment, planned
// simultaneous raids, and a defeat by siege rather than simply target HP edits.
g=newMatch('A','B',51);g.round=9;
for(const p of g.players){p.pop=30;p.build.home=10;p.build.farm=4;p.build.woods=3;p.build.barracks=2;p.build.forge=1;p.build.quarry=2;Object.assign(p.stock,{food:70,wood:60,stone:60,iron:60,gear:60,gold:90})}
ok(g,0,'recruit','pike');ok(g,0,'recruit','pike');ok(g,0,'recruit','pike');assert(order(g,0,'recruit','pike'));assert.equal(g.players[0].army.pike,12);
end(g);
const armies=g.players[0].army.pike;
ok(g,0,'attack','siege');assert(order(g,0,'attack','raid'));assert(order(g,0,'release','pike'));
ok(g,1,'build','tower');ok(g,1,'build','wall');ok(g,1,'build','tower');
end(g);assert(g.players[0].army.pike<armies);assert(g.events.some(x=>x.includes('siege')));
const prepared=clone(g); // verify turn submission order invariance
for(const p of prepared.players){p.army.pike=12;p.pop=30;Object.assign(p.stock,{food:70,wood:60,stone:60,iron:60,gear:60,gold:90});p.build.barracks=2}
ok(prepared,0,'attack','raid');ok(prepared,1,'attack','raid');
const reversed=clone(prepared);end(prepared);ok(reversed,1,'end');ok(reversed,0,'end');assert.deepEqual(reversed,prepared);
g=newMatch('A','B');g.round=9;g.players[1].integrity=10;g.players[0].pop=40;g.players[0].build.home=10;g.players[0].build.barracks=3;g.players[0].build.forge=1;g.players[0].army.pike=26;Object.assign(g.players[0].stock,{food:80,gear:10,gold:100});
ok(g,0,'attack','siege');end(g);assert.equal(g.outcome.winner,0);assert.equal(g.players[1].integrity,0);assert(order(g,1,'repair'));
g=newMatch('A','B');for(let i=1;i<=DUEL12_ROUNDS;i++){assert.equal(g.round,i);end(g)}assert.equal(g.outcome.winner,-1);assert.match(g.outcome.reason,/Six-year estate score/);
g=newMatch('A','B');let rounds=0;
while(!g.outcome&&rounds++<DUEL12_ROUNDS){ok(g,0,'end');ai(g);for(const p of g.players){assert(p.pop>=1);for(const n of Object.values(p.stock))assert(n>=0);assert(p.ap>=0&&p.ap<=3);assert(Object.values(p.army).every(n=>n>=0))}}
assert(g.outcome);assert.equal(g.outcome.winner,1);assert(g.players[1].wins>0);assert(g.players[1].pop>6);assert(score(g.players[1])>score(g.players[0]));
assert(economy(g.players[1],3).gain.food!==economy(g.players[1],4).gain.food);
// Run real host protocol in browser VM; mock only the transport/UI functions.
const packets=[];
const ctx=vm.createContext({console,paused:false,speed:3,keys:{a:true},netSend:(p,m)=>{packets.push(clone(m));return true},netClose(){},netSetButton(){},netLobby(){},refresh(){},document:{getElementById(){return null}}});
vm.runInContext(fs.readFileSync(source,'utf8')+'\n;duelRender12=()=>{};',ctx);
const room={role:'host',name:'Founder',peers:new Map(),pending:{}},p={open:true};room.peers.set('guest',p);
ctx.room=room;ctx.p=p;
vm.runInContext('duelHostInit12(room);duelHostOpen12(room,p);',ctx);
assert.equal(room.mode,'duel');assert.equal(ctx.paused,true);assert.equal(packets[0].t,'duel-welcome');
const send=m=>{ctx.message=m;vm.runInContext('duelReceiveHost12(room,p,message)',ctx)};
send({t:'duel-order',seq:1,round:1,action:'build',key:'woods'});assert.equal(room.match.players[1].build.woods,1);
send({t:'hello',v:11,name:'Invalid'});assert.equal(p.named,undefined);
send({t:'hello',v:14,mode:'duel',name:'<Friend>'});assert.equal(p.name,'Friend');assert.equal(room.duelConnected,true);assert.equal(packets.at(-1).view.side,1);assert.equal(packets.at(-1).view.rival.spy,null);
send({t:'hello',v:14,mode:'duel',name:'Impostor'});assert.equal(p.name,'Friend');
send({t:'duel-order',seq:2,round:2,action:'build',key:'woods'});assert.equal(room.match.players[1].build.woods,1);
send({t:'duel-order',seq:3,round:1,action:'build',key:'woods'});assert.equal(room.match.players[1].build.woods,2);assert.equal(room.match.players[0].build.woods,1);send({t:'duel-order',seq:p.duelSeq14,round:1,action:'build',key:'woods'});assert.equal(room.match.players[1].build.woods,2);
send({t:'duel-order',seq:4,round:1,action:'end',key:''});assert.equal(room.match.round,1);assert.equal(room.match.players[1].ready,true);
send({t:'duel-order',seq:5,round:1,action:'build',key:'woods'});assert.equal(room.match.players[1].build.woods,2);assert(packets.some(m=>m.t==='duel-error'));
vm.runInContext("duelApply12(room.match,0,'end');",ctx);assert.equal(room.match.round,2);
ctx.packet=packets.filter(m=>m.t==='duel-state').at(-1);ctx.guest={role:'guest',mode:'duel'};
vm.runInContext("duelReceiveGuest12(guest,p,{t:'duel-welcome',v:14,mode:'duel'});duelReceiveGuest12(guest,p,packet);",ctx);
assert.equal(ctx.guest.mode,'duel');assert.equal(ctx.guest.ready,true);
room.match.outcome={winner:0,reason:'Test'};send({t:'duel-rematch'});assert.equal(room.match.rematch[1],true);vm.runInContext('duelRematch12(room,0)',ctx);assert.equal(room.match.round,1);assert.equal(room.match.players[1].name,'Friend');assert.equal(room.match.outcome,null);
vm.runInContext('duelLeave12(room)',ctx);assert.equal(ctx.paused,false);assert.equal(ctx.speed,3);
console.log('PASS · Rival Estates: separate economies, season locks, supply and labour constraints, scouting privacy, simultaneous combat, siege and score victories, practice AI, authoritative peer orders, rematch & campaign isolation.');
