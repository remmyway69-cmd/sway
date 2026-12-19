'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.join(__dirname,'../Content/Valley');
const src=['engine3','blenderAssets21','blenderFauna23','assets21','animation22','wildart12'].map(f=>fs.readFileSync(path.join(dir,f+'.js'),'utf8')).join('\n');
vm.runInNewContext(src+`
function groundZ(x,y){return .01*x}
function wet(){return false}
function onScene(){return true}
function roadClear12(g,x,y,r){return false}
function plotOffset13(b,x,y){return{x:b.x+x,y:b.y+y}}
let s={sites:[]},zoom=2.6,animClock=0,landRevision=1;
view3.directLighting15=true;view3.loadBudget22=1;
assert.equal(Object.keys(blenderFauna23).length,32);
let tris=0,poses=0,max=0;
for(const [key,raw] of Object.entries(blenderFauna23)){
 const m=modelAsset21(key);
 assert(m&&m.category==='animal'&&m.faces.length>90&&m.faces.length<=raw.count,key);
 assert(m.faces.every(f=>f.slice(0,3).every(i=>i>=0&&i<m.pts.length)));
 assert(m.pts.every(p=>p.every(Number.isFinite)));tris+=m.faces.length
}
for(const kind of ['deer','boar','hare','wolf','sheep','cow','pig','goat'])for(const detail of [0,1,2,3]){
 for(const clip of ['idle','walk','run','feed','fall'])for(const phase of [0,.24,.58,.96]){
  const a={kind,clip,phase,id:31,x:10,y:40,heading:.4};
  M.begin();animal3D12(a,detail,wildlifeVisual23(a,.016,detail));
  let d=M.data(),count=M.count();
  assert(count>150&&count<6500,kind+' '+detail+' '+count);
  for(let i=0;i<d.length;i+=4)assert(Number.isFinite(d[i]+d[i+1]+d[i+2]));
  max=Math.max(max,count);poses++
 }
}
const a={kind:'deer',id:4,x:5,y:10,heading:0,clip:'idle',phase:.1};
assert.equal(wildlifeVisual23(a,.016,2).graze,0);a.clip='feed';
let blend=wildlifeVisual23(a,.016,2).graze;assert(blend>0&&blend<.25);
for(let i=0;i<90;i++)blend=wildlifeVisual23(a,.016,2).graze;
assert(blend>.95);a.clip='walk';assert(wildlifeVisual23(a,.016,2).graze<blend);
s.sites=[{id:1,k:'farm',x:100,y:100,build:0},{id:6,k:'farm',x:500,y:500,build:5}];
const list=livestockPlan23(s);assert(list.length===2,'only completed farm has stock');
for(const p of list)assert(Math.hypot(p.x-100,p.y-100)<100);
M.begin();drawLivestock23(s,.016);assert(M.count()>600);
const x=list[0].a.x,y=list[0].a.y;animClock+=3;M.begin();drawLivestock23(s,.016);assert(Math.hypot(x-list[0].a.x,y-list[0].a.y)>.05);
// Simulate an upgraded yard obstruction / pond: old stock placements vanish.
s.sites.push({id:44,k:'home',x:list[0].x,y:list[0].y,build:0});landRevision++;
const next=livestockPlan23(s);assert(!next.some(p=>Math.hypot(p.x-s.sites[2].x,p.y-s.sites[2].y)<32));
console.log('PASS · 32 Blender fauna meshes, '+tris+' indexed triangles, '+poses+' integrated poses, max '+max+' posed triangles, eased grazing, decorative farm stock movement and placement');
`,{console,assert,performance});
