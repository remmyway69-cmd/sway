'use strict';
// Solar atmosphere, interpolated weather, actual wind-driven world geometry.
// Keeps weather testable without browser, simulation state or GPU.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=['climate','particles3'].map(k=>fs.readFileSync(__dirname+'/../Content/Valley/'+k+'.js','utf8')).join('\n');
let context={
 assert,console,
 s:{weather:'Clear',sites:[]},
 view3:{software:false,street:false,cos:1,sin:0,up:.72},
 cam:{x:0,y:0},sx:1280,sy:720,zoom:2,
 document:{getElementById:()=>null},
 localStorage:{getItem:()=>null},
 onScene:()=>true,groundZ:()=>0,
 M:{base(){},tri(...v){context.tris.push(v)}},tris:[],physics14:undefined
};
vm.runInNewContext(src+`
const day=Date.parse('2026-06-21T16:00:00Z'),night=Date.parse('2026-06-21T05:00:00Z');
const winter=Date.parse('2026-12-21T17:00:00Z');
assert.equal(solarSky(day,0).hour,12);
assert(solarSky(day,0).elev>solarSky(winter,0).elev+.5,'seasonal sun elevation');
assert(solarSky(day,0).solar[2]>.85,'summer noon above horizon');
assert(solarSky(night,0).solar[2]<-.3,'night below horizon');
assert(Math.abs(Math.hypot(...solarSky(day,0).solar)-1)<1e-8);
climateFrame(.1,day);const sunlight=sky.direct;
assert(sunlight>.7&&sky.skyFill>.3&&sky.aerosol<.0002);
climateFrame(.1,night);assert(sky.direct<.08&&sky.zenith[2]>sky.zenith[0]&&sky.horizon[2]>.2);
liveSky=false;climateFrame(.1,night);assert.equal(sky.light,1);assert(sky.actualSun[2]>.7);
liveSky=true;s.weather='Rain';
for(let i=0;i<32;i++)climateFrame(.5,day+i*500);
assert(sky.rain>.999&&sky.cloud>.86&&sky.wetness>.99&&sky.direct<sunlight*.5,'rain softens directional light');
assert(sky.skyFill>.43,'clouds provide diffuse sky illumination');
let n=precipitation3D18();assert(n>80&&n<=980&&n===tris.length);
for(const q of tris){assert(q.slice(0,9).every(Number.isFinite),'finite world rain');assert.equal(q[10],2)}
let first=JSON.stringify(tris);tris.length=0;let n2=precipitation3D18();assert.equal(n,n2);assert.equal(JSON.stringify(tris),first,'same time and camera stable seeded precipitation');
tris.length=0;climateFrame(.1,day+16400);precipitation3D18();assert.notEqual(JSON.stringify(tris),first,'particles move with time');
const priorWet=sky.wetness;s.weather='Clear';for(let i=0;i<12;i++)climateFrame(.5,day+16500+i*500);
assert(sky.rain<.001&&sky.wetness>priorWet*.78,'damp material outlasts falling rain');
s.weather='Mist';for(let i=0;i<36;i++)climateFrame(.5,day+23000+i*500);
assert(sky.fog>.85&&sky.aerosol>.00047,'dense mist drives aerial perspective');
s.weather='Snow';for(let i=0;i<32;i++)climateFrame(.5,winter+i*500);
assert(sky.snow>.999&&sky.rain<.001);
view3.street=true;tris.length=0;n=precipitation3D18();assert(n>50&&n<=750&&n===tris.length,'street flakes bounded');
// A synthetic roof spanning the view verifies that drops don't contact
// its interior floor. Shelter is the same spatial query used in gameplay.
physics14={statics:()=>()=>[{type:'site',x:0,y:0,w:2000,h:2000,height:70}]};
tris.length=0;precipitation3D18();assert(tris.every(q=>Math.min(q[2],q[5],q[8])>=69.4),'rain/snow respects roof height');
view3.software=true;tris.length=0;assert.equal(precipitation3D18(),0);assert.equal(tris.length,0);
console.log('PASS · NOAA seasonal/eastern solar altitude, readable night, independent override, cloud/precipitation transitions, lingering wetness, mist density, deterministic moving rain and snow geometry, bounded low-end fallback.');
`,context);
