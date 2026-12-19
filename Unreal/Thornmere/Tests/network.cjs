'use strict';
// Transport-independent tests. Browser WebRTC offer/answer connectivity
// between actual machines still depends on their networks and must be tested.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const n=require('../Content/Valley/multiplayer.js');
(async()=>{
 const id='ab'.repeat(12),sdp='v=0\r\n'+('a=fingerprint:sha-256 AB:CD:EF\r\n'+'a=candidate:1 1 udp 123 127.0.0.1 55677 typ host\r\n').repeat(26);
 for(const type of ['offer','answer']){
  const token=await n.netEncode(type,id,sdp);assert(token.length<2000);
  assert.deepEqual(await n.netDecode('https://example.test/game?v=16#join='+token,type),{v:16,type,id,sdp,mode:'coop'});
  await assert.rejects(()=>n.netDecode(token,type==='offer'?'answer':'offer'));
 }
 const rival=await n.netEncode('offer',id,sdp,'duel');assert.match(rival,/^TM16P-/);assert.equal((await n.netDecode(rival,'offer','duel')).mode,'duel');await assert.rejects(()=>n.netDecode(rival,'offer','coop'));
 await assert.rejects(()=>n.netDecode('bad token','offer'));
 assert.throws(()=>n.netSafeParse('{"__proto__":{"bad":true}}'));
 assert.throws(()=>n.netSafeParse('{"msg":"<img src=x>"}'));
 assert.throws(()=>n.netSafeParse('x'.repeat(1800001)));
 assert.equal(n.netName('<Ada & crew>'),'Ada  crew');
 const first={id:1,n:4,unused:true},arr=n.netReconcile([first],[{id:1,n:3},{id:2,n:7}]);assert(arr[0]===first&&!('unused' in first)&&first.n===3);
 console.log('PASS · compact private invitation/answer round trips, malformed and hostile packets rejected, reference-preserving reconciliation');
 const base=__dirname+'/../Content/Valley/';
 const src=['sim.js','traveller.js','weapons.js','multiplayer.js'].map(f=>fs.readFileSync(base+f,'utf8')).join('\n');
 const mock=()=>{
  const node={textContent:'',open:false,matches:()=>false};
  return {assert,console,performance,JSON,document:{getElementById:()=>node},note(){},refresh(){},center(){},startWalk(){},openModal(){},el:()=>node,
   clearTrees(){},foley(){},burst(){},combatFX(){},drawPanel(){},companyRig(g){return {fighters:[g]}},headingTo:(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),
   s:null,paused:false,speed:1,stored:'local.',modal:'',oldCam:null,exploring:false,heroAct:null,keys:{},unitID:0,plotID:0,panel:'',follow:null,dirty:false,landStamp:'',
   allTerrain:()=>[],segments:[],paths3:[],netPeerMessages:[],keepState:null,enter(world){this.s=world}};
 };
 vm.runInNewContext(src+'\n'+verify.toString()+'; verify()',mock());
 console.log('PASS · host validated build/movement/orders, 120Hz remote avatar simulation, shared world chunks and guest-only saving guard');
})().catch(e=>{console.error(e);process.exitCode=1});
function verify(){
 s=newGame();s.hero=newTraveller();s.forts=[];s.caches=[];raidCamps(s);assign(s);
 assert(netValidateWorld(s));
 const room={role:'host',name:'Ada',peers:new Map(),pending:null,epoch:1,lastState:0,lastPose:0,fx:[],fxSeq:0,world:s};
 netState=room;
 const peer={id:'ab'.repeat(12),name:'Bryn',open:true,named:true,h:netSpawnHero(0),input:{x:1,y:0,fast:false,at:performance.now()},time:0,sequence:0,
  dc:{readyState:'open',bufferedAmount:0,send:v=>netPeerMessages.push(JSON.parse(v))}};
 room.peers.set(peer.id,peer);
 const wood=s.inv.wood;
 let pt;
 for(let y=600;y<1550&&!pt;y+=28)for(let x=800;x<1700;x+=29)if(!blocked(s,'home',x,y)&&dist(peer.h,{x,y})>100){pt={x,y};break}
 assert(pt,'available plot');
 assert(netOrder(peer,{action:'build',arg:'__proto__',point:pt}));
 assert(netOrder(peer,{action:'build',arg:'home',point:{x:Infinity,y:pt.y}}));
 assert.equal(s.inv.wood,wood);
 assert.equal(netOrder(peer,{action:'build',arg:'home',point:pt}),'');
 assert.equal(s.inv.wood,wood-plans.home[3].wood);
 const u=s.army[0];
 assert(netOrder(peer,{action:'move',id:999999,point:{x:1300,y:1300}}));
 assert.equal(netOrder(peer,{action:'move',id:u.id,point:{x:1300,y:1300}}),'');
 assert(u.to.x===1300&&u.to.y===1300);
 // Host simulates their avatar; no client-supplied world position is used.
 peer.h.x=1250;peer.h.y=1280;const ox=peer.h.x;
 for(let i=0;i<120;i++)netTickRemote(peer,PHYSICS_DT);
 assert(peer.h.x>ox+5,'host moved remote avatar');
 assert.equal(netRemoteAction(peer,{action:'mount'}),'');assert(peer.h.mounted);
 assert.equal(netRemoteAction(peer,{action:'jump'}),'');
 assert(peer.h.vz>0);
 assert.equal(netRemoteAction(peer,{action:'strike'}),'Finish the current movement or action.');
 assert(netCanSave());
 // Build a real snapshot and deliver ordered chunks. Host world and local
 // guest world are separate copies; the stable guest entity objects remain.
 peer.h.z=peer.h.vz=0;netPeerMessages.length=0;netBroadcastState(true);
 const parts=netPeerMessages.filter(m=>m.t==='part');
 assert(parts.length>1&&parts.every((p,i)=>p.i===i&&p.data.length<=NET_CHUNK));
 const packet=netSafeParse(parts.map(m=>m.data).join(''));assert.equal(packet.v,NET_VERSION);assert(netValidateWorld(packet.world));assert.equal(packet.avatars.length,2);
 // Large snapshot pauses without discarding its suffix, then resumes.
 const slow={sequence:0,dc:{readyState:'open',bufferedAmount:180001,send(v){netPeerMessages.push(JSON.parse(v))}}};
 netPeerMessages.length=0;assert(netSendParts(slow,'x'.repeat(21000),1));assert(slow.txSnapshot&&netPeerMessages.length===0);
 slow.dc.bufferedAmount=0;netPump14(slow);assert(!slow.txSnapshot);assert.equal(netPeerMessages.map(x=>x.data).join('').length,21000);
 const before=s;
 netState={role:'guest',id:peer.id,name:'Bryn',ready:true,epoch:1,avatarMap:new Map(),lastFx:0,lastPanel:performance.now(),peer};
 s=JSON.parse(JSON.stringify(before));s.hero.visited=[];const existing=s.army[0];
 packet.world.hero.visited=[0,1];packet.world.inv.wood+=3;packet.world.army[0].grit=70;
 netPeerMessages.length=0;netSendParts(peer,JSON.stringify(packet),1);
 const next=netPeerMessages.filter(m=>m.t==='part');
 // Missing first slice must not apply partial or out-of-order packets.
 netReceiveGuest(netState,peer,next[1]);assert.equal(s.hero.visited.length,0);
 for(const m of next)netReceiveGuest(netState,peer,m);
 assert.equal(s.inv.wood,wood-plans.home[3].wood+3);
 assert.equal(s.hero.visited.join(','),'0,1');assert.equal(s.army[0],existing);assert.equal(existing.grit,70);
 assert(!netCanSave());
}
