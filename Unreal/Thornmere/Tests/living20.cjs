'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=n=>fs.readFileSync(__dirname+'/../Content/Valley/'+n+'.js','utf8');
const ctx={assert,console,localStorage:{getItem:()=>null,setItem(){}},location:{search:''},URLSearchParams,
 document:{getElementById:()=>null},s:{weather:'Clear',day:1,time:0},view3:{},performance,innerWidth:3440,innerHeight:1440,devicePixelRatio:1};
vm.runInNewContext(read('graphics20')+'\n'+read('climate')+`
assert.equal(graphics20.resolution,'auto');
const low=cleanGraphics20(graphicsPresets20.low),high=cleanGraphics20(graphicsPresets20.high),ultra=cleanGraphics20(graphicsPresets20.ultra);
assert(low.shadows<high.shadows&&low.scale<high.scale&&low.fps<high.fps&&low.actors<high.actors&&low.foliage<high.foliage);
assert(ultra.shadows===4096&&!ultra.adaptive&&ultra.fps===120);
const invalid=cleanGraphics20({resolution:'evil',scale:999,shadows:999,texture:-1,actors:999,foliage:-1,weather:99,fps:999});
assert.equal(invalid.resolution,'auto');assert.equal(invalid.scale,100);assert.equal(invalid.shadows,2048);
setGraphics20(low);assert.equal(graphicsRevision20,1);assert.equal(graphics20.fps,30);
for(let day=1;day<=41;day++)for(let t=0;t<=10;t+=.25){
 const a=seasonMix20({day,time:t});assert(a.every(x=>x>=0&&x<=1));assert(Math.abs(a.reduce((x,y)=>x+y,0)-1)<1e-8);
}
for(let day of [10,20,30,40]){
 const a=seasonMix20({day,time:9.999}),b=seasonMix20({day:day+1,time:0});assert(a.every((x,i)=>Math.abs(x-b[i])<.001));
}
liveSky=false;climateFrame(.1,Date.parse('2026-06-21T16:00:00Z'));s.day=31;climateFrame(.1,Date.parse('2026-06-21T16:00:00Z'));assert(sky.season20[3]>0&&sky.season20[3]<.2);
for(let i=0;i<40;i++)climateFrame(.5);assert(sky.season20[3]>.999);
console.log('PASS · video presets, invalid preference bounds, resolution/quality settings revision, continuous seasonal weights including the new year and eased climate change.');
`,ctx)
