'use strict';
const assert=require('assert/strict'),vm=require('vm'),fs=require('fs');
const dir=__dirname+'/../Content/Valley/';
const ctx={assert,console,performance};
vm.createContext(ctx);
vm.runInContext(['engine3.js','wildart12.js'].map(p=>fs.readFileSync(dir+p,'utf8')).join('\n')+`
let s={},zoom=2.7,cam={x:0,y:0},sx=1920,sy=1080;
function groundZ(){return 3}
function wildlife12(g){return g.wildlife}
function validate(){
 const d=M.data();assert(d.length>12);
 for(let i=0;i<d.length;i+=4)assert(Number.isFinite(d[i]+d[i+1]+d[i+2]));
 return Array.from(d.slice(0,Math.min(4096,d.length)))
}
let count=0,near=[];
for(let kind of ['deer','boar','hare','wolf','rabbit'])for(let detail=0;detail<3;detail++){
 let min=Infinity,max=0;
 for(let clip of ['idle','walk','run','feed','fall'])for(let phase of [0,.10,.32,.54,.75,.99,1])for(let id of [2,3,9]){
  let a={x:40,y:31,heading:.22,id,kind,clip,phase};
  M.begin();animal3D12(a,detail);validate();count++;min=Math.min(min,M.count());max=Math.max(max,M.count())
 }
 if(detail===2)near.push(kind+': '+min+'–'+max+' tri');
 M.begin();animal3D12({x:40,y:31,heading:.22,id:42,kind,clip:'run',phase:.12},detail);
 const first=validate();
 M.begin();animal3D12({x:40,y:31,heading:.22,id:42,kind,clip:'run',phase:.48},detail);
 assert.notDeepEqual(validate(),first,'gait must change the model');
 M.begin();animal3D12({x:40,y:31,heading:.22,id:42,kind,clip:'feed',phase:.48},detail);
 assert.notDeepEqual(validate(),first,'head/neck grazing pose');
}
for(let detail=0;detail<3;detail++)for(let phase of [0,.12,.31,.67,.91,1]){
 M.begin();fish3D12(0,0,-3.5,2,14,phase,detail,17);validate();
 M.begin();fishRod12(phase);validate();
 M.begin();drawWildAction12({x:0,y:0,size:19,heading:0,wildAction:{kind:'fish',time:phase,duration:1,target:{x:49,y:5}}},detail);validate()
}
M.begin();drawWildAction12({x:0,y:0,heading:.5,wildAction:{kind:'hunt',time:.75,duration:1,target:{x:100,y:70}}},2);validate();
assert.equal(wildPose12({wildAction:{kind:'harvest',time:.65,duration:1}}).clip,'butcher');
console.log('PASS · '+count+' wildlife pose meshes; fish/rod/line/projectile; moving paws and grazing poses; '+near.join('; '));
`,ctx)
