'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['sim','roads12','village'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()', {assert,console,s:null,walkers:[],cam:{x:1400,y:900},note(){},refresh(){},foley(){}});
function verify(){
 s=startShire();s.pop=0;s.army=[];s.forts=[];s.roads12=[];assign(s);liveVillage(0);
 const home={x:500,y:600,k:'home',rot:0,lv:1};
 for(let rot=0;rot<4;rot++){
  home.rot=rot;
  const sockets=plotRoadPorts17(home,18),[w,h]=plotBounds13(home);
  assert.equal(sockets.length,4);
  for(const socket of sockets){
   const away={x:socket.x+Math.sign(socket.x-home.x)*100,y:socket.y+Math.sign(socket.y-home.y)*100};
   const g={sites:[home],roads12:[{id:1,x:socket.x,y:socket.y,x2:away.x,y2:away.y,kind:'track',work:0}]};
   const p=snapRoadPort17(g,{x:socket.x+2,y:socket.y+2},18);
   assert.equal(p.x,socket.x);assert.equal(p.y,socket.y);
   assert(!roadPlotOverlap17(g,home));
   assert.equal(npcRoadPace17(g,socket.x,socket.y),1.21);
   assert.equal(npcRoadPace17(g,home.x,home.y),.73);
   const snapped=snapPlotRoad17(g,'home',{x:home.x+2,y:home.y+3,rot});
   assert(Math.abs(snapped.x-home.x)<1e-6&&Math.abs(snapped.y-home.y)<1e-6);
   g.roads12[0].work=1;assert.equal(npcRoadPace17(g,socket.x,socket.y),.73);
  }
  assert(w>0&&h>0)
 }
 const a={x:450,y:550},b={x:750,y:550};
 const direct=villageLife.route17(a,b);assert(direct&&direct.length>0);
 s.roads12=[{id:12345,x:450,y:580,x2:750,y2:580,kind:'paved',work:0}];roadBump12(s);liveVillage(0);
 const road=villageLife.route17(a,b);assert(road&&road.some(p=>Math.abs(p.y-580)<10),'A* favors a nearby finished road');
 assert(road.some(p=>npcRoadPace17(s,p.x,p.y)>1),'road-loaded route crosses the real surface');
 s.roads12[0].work=4;roadBump12(s);liveVillage(0);
 const unfinished=villageLife.route17(a,b);assert(unfinished&&unfinished.length===direct.length,'unfinished routes must not receive path preference');
 s.roads12=[];roadBump12(s);liveVillage(0);
 assert(villageLife.route17(a,b).every(p=>npcRoadPace17(s,p.x,p.y)===.73));
 console.log('PASS · all four sides at every rotation, exact plot and endpoint snapping, no colliding footprint, live weighted A* detour onto a road, unfinished road ignored and removal restores off-road travel.')
}
