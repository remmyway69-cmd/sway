'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../Content/Valley/');
const names=['points','terrain12','sim','traveller','archive','engine3'];
const source=names.map(f=>fs.readFileSync(root+f+'.js','utf8')).join('\n')+'\nconst tracks=[];\n'+fs.readFileSync(root+'wilds.js','utf8')+'\n('+verify.toString()+')()';
vm.runInNewContext(source,{assert,console});
function verify(){
 assert.equal(farPosts.length,38);
 assert.equal(new Set(farPosts.map(p=>regionId(p.x,p.y))).size,25);
 const stable=[[-2029,-1393],[-730,-621],[-1733,-427],[699,-1455],[2466,-319],[1118,-362],[3739,-1455],[5443,-408],[-2341,485],[-730,1319],[-1733,1513],[699,485],[2310,1319],[1307,1513],[3359,282],[5598,1500],[4347,1513],[-2341,2425],[-730,3259],[699,2425],[2000,3229],[917,3667],[3739,2425],[5350,3259],[-3959,-2994],[-1058,-2459],[1842,-3010],[4742,-2475],[7643,-3027],[7503,-551],[7364,837],[7224,3312],[7084,4701],[3905,5236],[725,4685],[-752,5220],[-3932,4669],[-4071,3264],[-4211,773],[-4350,-632]];
 assert.equal(JSON.stringify(campDefinitions().map(c=>[c.x,c.y])),JSON.stringify(stable),'new points cannot move old camps');
 let camps=campDefinitions();
 farPosts.slice(12).forEach(p=>{
  assert(!wet(p.x,p.y));assert(camps.every(c=>dist(p,c)>230));assert(farPosts.every(k=>k===p||dist(p,k)>240))
 });
 buildFrontierRoads(camps);
 assert.equal(roads.length,0,'No pre-built roads');assert(!farPosts.some(p=>roadNear(p.x,p.y,5)),'Landmarks must await player-built roads');
 let g=startShire();g.hero=newTraveller();
 let seen=[];
 for(let p of farPosts){
  g.hero.x=p.x;g.hero.y=p.y+75;
  assert.equal(visitPost(g),'');seen.push(p.id);
  assert.equal(JSON.stringify(g.hero.visited),JSON.stringify(seen));
  const inv=JSON.stringify(g.inv);
  assert(visitPost(g));assert.equal(JSON.stringify(g.inv),inv);
  if(p.id===11){
   assert(g.awards.includes('Keeper of the roads'));
   assert(!g.awards.includes('Trailblazer of the Shires'));
   assert.equal(unpack(pack(g)).hero.visited.length,12);
  }
 }
 assert.equal(unpack(pack(g)).hero.visited.length,38);
 assert(g.awards.includes('Trailblazer of the Shires'));
 const anchor=farPosts[29],why=build(g,'home',anchor.x+180,anchor.y+30);
 assert.equal(why,'');
 for(const p of farPosts.slice(12))for(const d of [0,1,2]){
  M.begin();landmark3D(p,20,d,1.5,true);assert(M.count()>80&&M.count()<15000,p.kind+' triangles '+M.count());
  const vertices=M.data();
  for(let i=0;i<vertices.length;i+=4)assert(Number.isFinite(vertices[i])&&Number.isFinite(vertices[i+1])&&Number.isFinite(vertices[i+2]));
 }
 console.log('PASS · 38 claimable landmarks, 25 districts, previous 40 camp positions unchanged, no generated roads, single rewards and discovery milestones, save import, remote construction, all 78 real 3D models/detail combinations finite.');
}
