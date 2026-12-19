'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../Content/Valley/');
const sources=['points','roads12','sim','archive','traveller','engine3','actors3d'].map(k=>fs.readFileSync(root+k+'.js','utf8')).join('\n');
vm.runInNewContext(sources+'\nconst zoom=2,cam={x:175,y:160,z:1},sx=1300,sy=800;function groundZ(x,y){return (Math.sin(x*.007)+Math.cos(y*.014))*6}\n('+verify.toString()+')()', {assert,console});
function verify(){
 const g={serial:2,sites:[
  {id:1,k:'market',x:100,y:100,lv:1,open:true,staff:2,build:0},
  {id:2,k:'workshop',x:250,y:100,lv:1,open:true,staff:2,build:0}
 ],forts:[],army:[],pop:40,inv:{wood:30,stone:40,gold:0},log:[{d:1,t:'Start'}],day:1};
 const a={x:100,y:160},b={x:248,y:160};
 let q=quoteRoad12(g,'track',a,b);assert(q.ok,q.reason);
 assert.equal(q.price.wood,4);assert.equal(q.seconds,5);
 assert.equal(placeRoad12(g,'track',a,b),'');
 assert.equal(g.inv.wood,26);assert.equal(g.roads12.length,1);
 assert.equal(roadSurface12(g,175,160),'');assert(roadClear12(g,175,160));
 assert.equal(roadDaily12(g),0);
 M.begin();roads3D12(g);const busy=M.count(),crewVertices=M.data();
 for(let i=0;i<crewVertices.length;i+=4)assert(Number.isFinite(crewVertices[i])&&Number.isFinite(crewVertices[i+1])&&Number.isFinite(crewVertices[i+2]));
 let population=g.pop;g.pop=0;M.begin();roads3D12(g);assert(M.count()<busy,'Queued construction cannot show active crews with no spare labour.');assert(!roadTick12(g,1),'No labour, no road progress.');g.pop=population;
 assert.equal(roadTick12(g,4.9),false);
 assert.equal(roadTick12(g,.2),true);
 assert.equal(roadSurface12(g,175,160),'track');assert.equal(roadSpeed12(g,175,160),1.21);
 assert.equal(roadDaily12(g),1);
 assert.equal(roadTotals12(g).length,148);
 assert(!quoteRoad12(g,'track',a,b).ok,'Duplicate roads cannot boost income.');
 let before=g.inv.stone;
 q=quoteRoad12(g,'paved',{x:175,y:160},{x:175,y:160});assert(q.ok&&q.upgrade,q.reason);
 assert.equal(placeRoad12(g,'paved',{x:175,y:160},{x:175,y:160}),'');
 assert.equal(g.inv.wood,26);assert.equal(g.inv.stone,before-8);
 assert.equal(roadSurface12(g,175,160),'track','Existing dirt road usable during upgrade.');
 assert(roadTick12(g,10));assert.equal(g.roads12[0].kind,'paved');
 assert.equal(roadSurface12(g,175,160),'paved');assert.equal(roadSpeed12(g,175,160),1.39);
 assert(roadClear12(g,175,171,1));assert(!roadClear12(g,175,187,1));
 assert.equal(roadTerrain12(g).length,1);assert.equal(roadTerrain12(g)[0].dx,148);
 assert(validateRoads12(g,new Set([1,2])));
 const bad=JSON.parse(JSON.stringify(g));bad.roads12[0].work=999;assert(!validateRoads12(bad));
 assert(!validateRoads12(g,new Set([g.roads12[0].id])));
 assert(!quoteRoad12(g,'track',{x:110,y:110},{x:110,y:210}).ok,'Cannot build through markets.');
 assert(!quoteRoad12(g,'track',{x:4000,y:3000},{x:4300,y:3000}).ok,'Cannot build disconnected in remote frontier.');
 assert(!quoteRoad12(g,'track',{x:Infinity,y:0},b).ok);
 assert(!quoteRoad12(g,'__proto__',a,b).ok);
 const crossing=river(500),riverState={...g,sites:[{id:1,k:'home',x:crossing-240,y:500,lv:1,staff:0,build:0}],roads12:[]};
 assert(!quoteRoad12(riverState,'track',{x:crossing-140,y:500},{x:crossing+140,y:500}).ok);
 const fordY=ford[1],fx=river(fordY);riverState.sites[0].x=fx-245;riverState.sites[0].y=fordY+100;
 assert(quoteRoad12(riverState,'track',{x:fx-145,y:fordY},{x:fx+145,y:fordY}).ok,'Can pave a bridge approach.');
 M.begin();roads3D12(g);assert(M.count()>45);
 let data=M.data();for(let i=0;i<data.length;i+=4)assert(Number.isFinite(data[i])&&Number.isFinite(data[i+1])&&Number.isFinite(data[i+2]));
 let strokes=0;roadTexture12({beginPath(){},moveTo(){},lineTo(){},stroke(){strokes++}},g);assert(strokes>2);
 M.begin();roadPreview12(g,'track',{x:248,y:160},{x:350,y:208});assert(M.count()>1);
 let rev=g.roadRevision12;assert.equal(removeRoad12(g,g.roads12[0].id),'');assert(g.roadRevision12>rev);assert.equal(roadSurface12(g,175,160),'');assert.equal(roadDaily12(g),0);
 // Real dynasty round-trip. Find a valid run near the starter settlement so
 // this checks state growth plus global site/army/road identity uniqueness.
 const real=startShire();assign(real);
 const starts=[{x:1152,y:1192},{x:1000,y:1130},{x:1600,y:1100},{x:1280,y:1068}];
 let chosen=null;
 for(const p of starts){const end={x:p.x+100,y:p.y};let r=quoteRoad12(real,'track',p,end);if(r.ok){chosen=[p,end];break}}
 assert(chosen,'initial roads are affordable');
 assert.equal(placeRoad12(real,'track',...chosen),'');
 assert(validateRoads12(real));
 let imported=unpack(pack(real));
 assert.equal(JSON.stringify(imported.roads12),JSON.stringify(real.roads12));
 console.log('PASS · paid/timed dirt and paved road construction, upgrade, bridge rules, overlap rejection, logistics earnings, path speed, real 3D geometry, archive persistence and removal.');
}
