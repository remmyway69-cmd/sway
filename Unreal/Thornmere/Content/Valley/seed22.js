'use strict';
// A separate, immutable map seed: economy RNG (g.seed) changes every day,
// but map identity must survive movement, weather, saves and peer snapshots.
function validMapSeed22(g){return g?.mapSeed22===undefined||Number.isInteger(g.mapSeed22)&&g.mapSeed22>=0&&g.mapSeed22<=0xffffffff}
function parseMapSeed22(value){
 if(value===null||value===undefined||!String(value).trim())return null;
 const v=String(value).trim();if(!/^\d{1,10}$/.test(v))return null;
 const n=Number(v);return Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff?n:null
}
function randomMapSeed22(){
 if(typeof crypto!=='undefined'&&typeof crypto.getRandomValues==='function')return crypto.getRandomValues(new Uint32Array(1))[0];
 return Math.floor(Math.random()*4294967296)
}
function newMapSeed22(g,requested){
 g.mapSeed22=parseMapSeed22(requested)??randomMapSeed22();return g
}
function mixMapSeed22(seed){
 let n=seed>>>0;n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return (n^(n>>>16))>>>0
}
function mapSeed22(g){
 if(Number.isInteger(g?.mapSeed22)&&validMapSeed22(g))return mixMapSeed22((g.mapSeed22^Math.imul((g.realm?.i??0)+1,0x9e3779b9))>>>0);
 // Old campaigns keep their original terrain. Derived seeds remain stable for
 // newly introduced ore/irrigation layers in those campaigns.
 return g?.realm&&typeof province==='function'?province(g.realm.i).seed>>>0:8821
}
function mapSeedLabel22(g){return Number.isInteger(g?.mapSeed22)&&validMapSeed22(g)?String(g.mapSeed22):'Legacy fixed map'}
let mapProfileCache22=null;
function mapProfile22(g){
 if(!Number.isInteger(g?.mapSeed22)||!validMapSeed22(g))return null;
 const world=g.mapSeed22,shire=g.realm?.i??0;
 if(mapProfileCache22?.world===world&&mapProfileCache22?.shire===shire)return mapProfileCache22;
 const seed=mapSeed22(g);
 const unit=i=>mixMapSeed22((seed+Math.imul(i,0x9e3779b9))>>>0)/4294967296;
 // Translation and mild warping change ridgeline, valley and biome layouts
 // while the authored river, bridges, starter plots and landmarks stay fixed.
 return mapProfileCache22={seed,world,shire,dx:(unit(1)-.5)*2600,dy:(unit(2)-.5)*1800,
  a:unit(3)*Math.PI*2,b:unit(4)*Math.PI*2,relief:.80+unit(5)*.40,
  scaleX:.87+unit(6)*.26,scaleY:.87+unit(7)*.26}
}
if(typeof module!=='undefined'&&module.exports)module.exports={validMapSeed22,parseMapSeed22,newMapSeed22,randomMapSeed22,mixMapSeed22,mapSeed22,mapSeedLabel22,mapProfile22};
