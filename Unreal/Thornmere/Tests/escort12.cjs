'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=__dirname+'/../Content/Valley/';
const src=['sim','traveller','escort12','archive'].map(k=>fs.readFileSync(base+k+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+function(){
 const g=newGame(0);g.hero=newTraveller();g.hero.x=1050;g.hero.y=1250;
 let a=g.army[0];a.x=1150;a.y=1200;a.grit=100;
 assert.equal(orderEscort12(g,a,'Follow'),'');
 for(let j=0;j<160;j++){g.hero.x+=.4;combat(g,.05,()=>{})}
 assert(dist(a,g.hero)<125,'escort follows at a useful distance');
 assert.equal(orderEscort12(g,a,'Protect'),'');
 const enemy=company(g,'Axes',g.hero.x+56,g.hero.y,18,true);g.foes=[enemy];
 const plan=escortPlan12(g,a,76);assert(plan.foe===enemy,'protector prioritizes threats near lord');
 // Isolate health interception from company combat to measure true damage.
 a.x=g.hero.x+65;a.y=g.hero.y;g.hero.vitality=100;heroVitals12(g,.05);
 assert(g.hero.vitality>=96&&g.hero.vitality<100,'nearby protector intercepts the blow');
 const mitigated=g.hero.vitality;escortCancel12(a);g.hero.vitality=100;g.hero.hurtTime=0;
 heroVitals12(g,.05);assert(g.hero.vitality<mitigated,'without escort, lord is exposed');
 g.hero.vitality=1;g.hero.hurtTime=0;heroVitals12(g,.05);
 assert(g.hero.safeTime>0&&g.hero.vitality===65&&dist(g.hero,keep)<75,'wounded lord returns to hall');
 assert(!isEscort12(a));
 const q=startShire();q.hero=newTraveller();q.army[0].stance='Protect';q.army[0].escortPeer='host';q.hero.vitality=76;
 assert.equal(unpack(pack(q)).army[0].stance,'Protect');
 assert.equal(unpack(pack(q)).hero.vitality,76);
 console.log('PASS · follow, protect threat selection, real damage mitigation, wounded lord recovery, save compatibility')
}.toString()+')()', {assert,console});
