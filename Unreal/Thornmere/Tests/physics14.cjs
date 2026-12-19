'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),P=require('../Content/Valley/physics14.js');
const boxes=[{x:50,y:0,w:3,h:30,height:20,z:0}];
let query=P.grid(boxes);
let hit=P.trace(query,[0,0],[100,0],2);assert(Math.abs(hit.t-.45)<1e-7);assert.deepEqual(hit.normal,[-1,0]);
assert(!P.trace(query,[0,0,30],[100,0,30],1));assert(P.trace(query,[0,0,10],[100,0,10],.5));
let body={x:0,y:-15,vx:100,vy:25};P.motor(body,100,30,2,query);assert(body.x<45&&body.y>10&&Math.abs(body.vx)<.01);
body={x:50,y:0,vx:1,vy:0};P.motor(body,1,0,2,query);assert(Math.abs(body.x-50)>4.99);
const many=Array.from({length:1000},(_,i)=>({x:i%50*50,y:Math.floor(i/50)*50,w:4,h:4,height:10,z:0}));
query=P.grid(many);assert(query(0,0,40,40,4).length<16);assert.equal(query(0,0,2500,1000,0).length,1000);
console.log('PASS · swept contact and 3D vertical clearance, slide, penetration recovery, spatial broadphase for 1,000 proxies');
const root=__dirname+'/../Content/Valley/';
const src=['sim','physics14','traveller','weapons','motion','archive'].map(k=>fs.readFileSync(root+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+`\n
const start=(wall=false)=>{
 const g=newGame();g.sites=[];g.army=[];g.foes=[];g.forts=[];g.hero={...newTraveller(),x:0,y:0,heading:0,weapon:'bow'};g.hall=100;
 const a=company(g,'Bows',0,0,6,false),b=company(g,'Axes',110,0,6,true);g.army=[a];g.foes=[b];
 if(wall)g.sites.push({id:++g.serial,k:'home',x:55,y:0,lv:2,rot:0,build:0});
 return {g,a,b}
};
let {g,a,b}=start();let events=[],damage=0,meta=null,fx=(a,b,n)=>events.push(a),contact=(a,b,d,m)=>{damage+=d;meta=m};
assert(physics14.launch(g,a,b,31,fx));assert.equal(damage,0);physics14.tick(g,.05,contact,fx);assert.equal(damage,0);
for(let i=0;i<35;i++)physics14.tick(g,.05,contact,fx);
assert.equal(damage,31);assert(meta.projectile14);assert(events.some(e=>e.event==='impact14'&&e.material==='unit'));assert.equal(physics14.pool(g).shots.length,0);
({g,a,b}=start(true));damage=0;events=[];physics14.launch(g,a,b,31,fx);for(let i=0;i<35;i++)physics14.tick(g,.05,contact,fx);
assert.equal(damage,0);assert(events.some(e=>e.event==='impact14'&&e.material==='wood'));
({g,a,b}=start());damage=0;physics14.launch(g,a,b,31,fx);b.y=130;for(let i=0;i<35;i++)physics14.tick(g,.05,contact,fx);assert.equal(damage,0);
({g,a,b}=start());for(let i=0;i<80;i++)assert(physics14.launch(g,a,b,3,fx));assert(!physics14.launch(g,a,b,3,fx));assert.equal(physics14.pool(g).shots.length,80);
({g,a,b}=start());g.forts=[{id:555,x:50,y:0,kind:'gate',cross:true,hp:190,build:0,open:false}];
let q=physics14.statics(g);assert(physics14.trace(q,[0,0],[110,0],5));g.forts[0].open=true;q=physics14.statics(g);assert(!physics14.trace(q,[0,0],[110,0],5));
g.sites=[{id:9,k:'home',lv:1,x:50,y:0,rot:1,build:0}];q=physics14.statics(g);assert(physics14.trace(q,[0,25],[100,25],5));g.sites[0].rot=0;q=physics14.statics(g);assert(!physics14.trace(q,[0,25],[100,25],5));
g.sites[0].breaking=.5;q=physics14.statics(g);assert(!physics14.trace(q,[0,0],[100,0],5));
console.log('PASS · delayed damage, structure interception, moving-target miss, finite projectile pool, gate/rotation/collapse collider invalidation');
// Full battle with active physics, not the legacy fallback.
s=pitchedBattle(47312);s.hero=newTraveller();resetMotion();const fired=physics14.stats.launched;let frames=0;
for(;frames<7200&&!s.victory&&!s.over;frames++){step(s,.05,combatFX);animate(.05);if(frames%200===0){assert(s.army.every(a=>Number.isFinite(a.x+a.y)));assert(s.foes.every(a=>Number.isFinite(a.x+a.y)));}}
assert(physics14.stats.launched>fired);assert(s.hall>=0&&s.hall<=100);assert(s.victory||s.over,'siege must resolve rather than deadlock');
console.log('PASS · full physical siege resolves in '+(frames*.05).toFixed(1)+'s: '+(s.victory?'victory':s.over)+'; '+(physics14.stats.launched-fired)+' volleys');
`,{assert,console,s:null,groundZ:()=>0,paused:false,exploring:false,modal:'',note(){},refresh(){},save(){},chime(){},foley(){}});
