'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'../Content/Valley');
const seed=require(path.join(root,'seed22.js'));
assert.equal(seed.parseMapSeed22('0'),0);
assert.equal(seed.parseMapSeed22('4294967295'),0xffffffff);
for(const v of ['',null,undefined,'1e5','-1','4294967296','hello',1.5])assert.equal(seed.parseMapSeed22(v),null);
assert(seed.validMapSeed22({}));assert(!seed.validMapSeed22({mapSeed22:NaN}));
const g=seed.newMapSeed22({realm:{i:0}},'739403');
assert.equal(g.mapSeed22,739403);assert.equal(seed.mapSeed22(g),seed.mapSeed22(JSON.parse(JSON.stringify(g))));
assert.notEqual(seed.mapSeed22(g),seed.mapSeed22({...g,realm:{i:1}}));
assert.notEqual(seed.mapSeed22(g),seed.mapSeed22({mapSeed22:739404,realm:{i:0}}));
assert.equal(seed.mapSeed22({}),8821);
const src=['seed22','terrain12','terrain3'].map(f=>fs.readFileSync(path.join(root,f+'.js'),'utf8')).join('\n');
vm.runInNewContext(src+`
const samples22=Array.from({length:30},(_,i)=>[(-2+i%5)*W+530,(-2+Math.floor(i/5))*H+460]);
function shape22(seed){s={mapSeed22:seed,realm:{i:0}};return samples22.map(([x,y])=>regionalZ(x,y))}
const a=shape22(19284),b=shape22(19284),c=shape22(90210);
assert.deepEqual(a,b);assert(a.some((v,i)=>Math.abs(v-c[i])>15));
for(const seed of [0,42,4294967295]){
 s={mapSeed22:seed,realm:{i:0}};
 assert.equal(regionalZ(keep.x,keep.y),2);assert.equal(naturalZ(river(500),500),-12);
 assert.equal(naturalZ(river(500)+72,500),2);
 const h=regionalZ(-1200,950);
 assert(Number.isFinite(h)&&h>=0);
 assert(Math.abs(regionalZ(-1199,950)-h)<10,'no terrain discontinuity');
}
`,{assert,console,s:null,W:3040,H:1940,keep:{x:1450,y:934},river:y=>1520+Math.sin(y*.004)*100,ford:[934],clamp:(x,a,b)=>Math.max(a,Math.min(b,x))});
console.log('PASS · unsigned seeds, legacy fallback, persisted shire generation, distinct repeatable terrain, protected river and starting hall');
