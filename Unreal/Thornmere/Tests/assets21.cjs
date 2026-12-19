'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=__dirname+'/../Content/Valley/';
const src=['sim','traveller','engine3','architecture','blenderAssets21','assets21','motion21','interiors21','actors3d','wildart12'].map(f=>fs.readFileSync(dir+f+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+verify.toString()+')()',{assert,console,Image:class{},groundZ:()=>0,s:null,zoom:3});
function verify(){
 view3.directLighting15=true;let triangles=0;
 assert.equal(Object.keys(blenderAssets21).length,42);
 for(const [name,raw] of Object.entries(blenderAssets21)){
  const m=modelAsset21(name);assert(m&&m.faces.length>15&&m.faces.length<=raw.count);triangles+=m.faces.length;
  assert(m.pts.every(p=>p.every(Number.isFinite)));
  assert(m.faces.every(f=>f.slice(0,3).every(i=>i>=0&&i<m.pts.length)));
  for(const p of m.pts)for(let i=0;i<3;i++)assert(p[i]>=m.bounds[0][i]&&p[i]<=m.bounds[1][i]);
  M.begin();assetWorld21(name,10,20,0,Math.PI*.25,10);assert.equal(M.count(),m.faces.length);
  const d=M.data();for(let i=0;i<d.length;i+=4)assert(Number.isFinite(d[i]+d[i+1]+d[i+2]))
 }
 const slots=stockSlots21(Object.fromEntries(['wood','food','grain','stone','iron','gear','gold'].map(k=>[k,999])),true);
 assert.equal(slots.length,7);
 const bounds=q=>{const m=modelAsset21(q.name);return [q.x+m.bounds[0][0]*q.scale,q.y+m.bounds[0][1]*q.scale,q.x+m.bounds[1][0]*q.scale,q.y+m.bounds[1][1]*q.scale]};
 for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){
  const a=bounds(slots[i]),b=bounds(slots[j]);assert(a[2]<b[0]||b[2]<a[0]||a[3]<b[1]||b[3]<a[1],'actual resource meshes occupy distinct slots')
 }
 let max=0,n=0;
 for(const kind of ['sovereign','porter','wright','pikes','bows','redaxes','charger'])
 for(const clip of ['walk','run','idle','fall','attack','loot','carry','jump','land','butcher','harvest','guard','hammer']){
  M.begin();actor3D(kind,0,0,0,.7,16,clip,.46,kind==='sovereign'?3:2,12,'smith',kind==='sovereign'?'sword':'axe');
  assert(M.count()>200&&M.count()<16000,kind+' '+clip+' budget '+M.count());max=Math.max(max,M.count());
  const d=M.data();for(let i=0;i<d.length;i+=4)assert(Number.isFinite(d[i]+d[i+1]+d[i+2]));n++
 }
 for(const kind of ['deer','boar','hare','wolf'])for(const clip of ['idle','walk','run','feed','fall']){
  M.begin();animal3D12({id:12,kind,x:30,y:40,size:19,heading:.25,clip,phase:.58},2);
  assert(M.count()>1000&&M.count()<7000,kind+' '+M.count());
  const d=M.data();for(let i=0;i<d.length;i+=4)assert(Number.isFinite(d[i]+d[i+1]+d[i+2]));n++
 }
 // Stance anchor remains fixed under a turning body.
 const o={x:0,y:0},m={},pose={clip:'walk',phase:.14,blend:1,run:0},scale=16.5;
 const p=footContacts21(o,m,pose,scale,0,.016)[1],world=[p[0]*scale,p[1]*scale];
 o.x=1.6;o.y=.4;pose.phase+=.06;const ang=.21,q=footContacts21(o,m,pose,scale,ang,.016)[1];
 const X=o.x+(q[0]*Math.cos(ang)-q[1]*Math.sin(ang))*scale,Y=o.y+(q[0]*Math.sin(ang)+q[1]*Math.cos(ang))*scale;
 assert(Math.hypot(X-world[0],Y-world[1])<1e-6);
 // Rotated room door checks, furniture collision, no entering incomplete
 // buildings, and travel constrained to the actual room.
 let b={id:20,k:'home',x:300,y:300,rot:1,lv:1,build:0};
 const g={sites:[b],hall:true,hero:newTraveller()};let h=g.hero;
 h.x=b.x+400;h.y=b.y;assert(!roomNear21(g,h));assert(!roomToggle21(g,h).includes('Entered'));
 const r=roomSpec21(g,b),door=roomWorld21(r,r.door,r.out);Object.assign(h,door);
 b.build=1;assert(!roomNear21(g,h));b.build=0;
 assert(roomToggle21(g,h).startsWith('Entered'));assert.equal(h.room21,'site:20');
 const region=roomFor21(g,h);assert(region&&region.kind==='home');
 for(let j=0;j<300;j++)assert.notEqual(roomMove21(g,h,{x:1,y:1},1/120),null);
 const pos=roomLocal21(region,h.x,h.y);assert(Math.abs(pos.x)<r.w/2-4&&Math.abs(pos.y)<r.l/2-4);
 M.begin();roomDraw21(region);assert(M.count()>400);
 roomExit21(g,h);assert(!h.room21&&Math.hypot(h.x-door.x,h.y-door.y)<4);
 const post=farPosts.find(p=>p.kind==='chapel');const monument=roomSpec21(g,post,true);Object.assign(h,roomWorld21(monument,monument.door,monument.out));
 assert(roomToggle21(g,h).startsWith('Entered'));assert.equal(h.room21,'post:'+post.id);
 M.begin();roomDraw21(monument);assert(M.count()>400);roomExit21(g,h);assert(!h.room21);
 console.log('PASS · 42 original Blender asset sets, '+triangles+' decoded triangles, '+n+' integrated character/animal poses (max '+max+' tris), disjoint stock slots, world-space foot contacts, rotated rooms and monument travel');
}
