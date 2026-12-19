'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['sim','archive','npcorders','village'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{
 assert,console,btn:(label,key)=>'<button data-cmd="'+key+'">'+label+'</button>',s:null,walkers:[],cam:{x:1450,y:914},note(){},refresh(){},save(){},foley(){}
});
function verify(){
 let g=newGame(0);g.pop=12;g.army=[];assign(g);
 const market=g.sites.find(b=>b.k==='market'),wood=g.sites.find(b=>b.k==='wood'),pit=g.sites.find(b=>b.k==='pit');
 assert.equal(market.staff,0,'automatic scheduling leaves market unstaffed');
 assert.equal(trade(g,'wood',true),'Staff a market first');
 const baseline=g.sites.map(b=>b.staff).join(',');
 const before=g.inv.gold;
 assert.equal(assignNPCOrder(g,11,market.id),'');
 assert.equal(market.staff,2,'manually assigned crew funded first');
 assert.equal(active(g,'market'),1);
 assert.equal(trade(g,'wood',false),'');assert(g.inv.gold>before,'reserved staffing affects real economy');
 assert.equal(assignNPCOrder(g,10,market.id),'');
 assert.notEqual(assignNPCOrder(g,9,market.id),'','reject excess site reservations');
 assert.equal(npcJobList(g)[11].b,market);assert.equal(npcJobList(g)[10].b,market);
 const staffed=npcJobList(g).filter(Boolean),unique=new Set(staffed.map(x=>x.b.id+':'+x.slot));
 assert.equal(staffed.length,unique.size);assert(staffed.length<=workers(g));
 assert.equal(assignNPCOrder(g,9,pit.id),'');assert.equal(pit.staff,2);
 assert.equal(assignNPCOrder(g,8,wood.id),'');
 const farm=g.sites.find(b=>b.k==='farm');
 assert.notEqual(assignNPCOrder(g,7,farm.id),'','reject reservation when full crew would exceed labour');
 assert.notEqual(assignNPCOrder(g,12,market.id),'');assert.notEqual(assignNPCOrder(g,0,123456),'');
 for(let i of [11,10,9,8])assert.equal(assignNPCOrder(g,i,0),'');
 assert.equal(g.sites.map(b=>b.staff).join(','),baseline,'release restores the automatic ledger');
 const build=site(g,'home',1360,1240,3.2);g.sites.push(build);assign(g);
 assert.equal(assignNPCOrder(g,3,build.id),'');assert.equal(npcJobList(g)[3].b,build);
 build.build=0;assign(g);assert(g.npcOrders[3]===undefined,'construction reservations retire on completion');

 s=startShire();assign(s);liveVillage(0);
 assert(walkers.length>15);
 const resident=walkers[15],target=s.sites.find(b=>b.k==='wood');
 assert(resident);
 const old=resident.job;
 assert.equal(assignNPCOrder(s,resident.i,target.id),'');liveVillage(0);
 assert.equal(resident.job,target,'named 3D resident receives actual new workplace');
 assert.equal(resident.activity.site,target,'work route immediately retargeted');
 assert(target===old||resident.path.length>0||resident.where.includes('Waiting'),'resident has new path');
 liveVillage(.2);
 assert(typeof npcDialogue(s,resident)==='string'&&npcDialogue(s,resident).length>10);
 const menu=npcActions(s,resident);assert(menu.includes('npcTalk:'+resident.i)&&menu.includes('npcAssign:'+resident.i)&&menu.includes('npcWork:'+resident.i+':0'));
 assert(menu.includes('value="'+target.id+'" selected'));
 const id=resident.i;
 s=unpack(pack(s));assign(s);liveVillage(0);
 assert.equal(s.npcOrders[id],target.id,'orders survive portable archive');
 assert.equal(walkers[id].job.id,target.id);
 const bad=JSON.parse(pack(s));const body=JSON.parse(bad.body);body.npcOrders={'490':target.id};bad.body=JSON.stringify(body);bad.check=checksum(bad.body);
 assert.throws(()=>unpack(JSON.stringify(bad)));
 console.log('PASS · persistent NPC orders, real staffing/trade, crew limits, release, construction, immediate routes, contextual dialogue and archive validation');
}
