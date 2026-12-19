'use strict';
const assert=require('assert/strict'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(__dirname+'/../Content/Valley/climate.js','utf8');
const context={console,assert,document:{getElementById:()=>null},s:{weather:'Rain'},localStorage:{getItem:()=>null},view3:{software:false}};
vm.runInNewContext(src+`
const winter=Date.parse('2026-12-18T17:00:00Z'),summer=Date.parse('2026-07-18T16:00:00Z');
assert.equal(solarSky(winter,0).hour,12);
assert.equal(solarSky(summer,0).hour,12);
assert.equal(solarSky(winter,3).hour,9);
assert.equal(solarSky(winter,1).hour,11);
assert.equal(solarSky(winter,2).hour,10);
assert(solarSky(winter,0).light>.95);
assert.equal(solarSky(Date.parse('2026-12-18T05:00:00Z'),0).light,0);
climateFrame(.5,winter);
let t=windAt(167,207),rain=sky.rain;
assert(rain>0&&rain<=1);
climateFrame(.8,winter+2100);
assert.notEqual(windAt(167,207),t);assert(sky.rain>rain);
s.weather='Clear';climateFrame(.8,winter+2900);assert(sky.rain<.8);
console.log('PASS · Eastern daylight in summer and winter; Pacific/Central/Mountain offsets; animated wind and weather.');
`,context)
