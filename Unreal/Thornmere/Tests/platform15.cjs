'use strict';
// The touch adapter shares desktop game state rather than creating a parallel
// game world. Exercise gesture dispatch and actual command routing in a VM;
// browser capture/layout and real phone graphics remain device QA tasks.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const file=__dirname+'/../Content/Valley/platform15.js',src=fs.readFileSync(file,'utf8');
const p=require(file);
let a=p.touchPairValue15({x:0,y:0},{x:10,y:0}),b=p.touchPairValue15({x:0,y:0},{x:0,y:20});
assert.deepEqual(a,{x:5,y:0,d:10,angle:0});assert.equal(p.touchDelta15(a,b).zoom,1.4);assert.equal(p.touchDelta15(a,b).turn,Math.PI/2);assert.equal(p.touchDelta15(b,a).zoom,.71);
const handlers={},win={},doc={},rootHandlers={},items=new Map();
const element=()=>({hidden:false,textContent:'',innerHTML:'',classList:{add(){},remove(){},toggle(){}},setAttribute(){},append(){},setPointerCapture(){},querySelector:()=>element(),querySelectorAll:()=>[],addEventListener:(n,f)=>rootHandlers[n]=f});
const document={body:element(),head:element(),hidden:false,createElement:()=>element(),getElementById(id){if(!items.has(id))items.set(id,element());return items.get(id)},addEventListener:(n,f)=>doc[n]=f};
document.getElementById('inspect').hidden=true;
const make=(type,id,x=0,y=0)=>({type,pointerType:'touch',pointerId:id,clientX:x,clientY:y,stopped:false,preventDefault(){},stopImmediatePropagation(){this.stopped=true}});
const moves=[],orders=[],notes=[],zooms=[];
const context={URLSearchParams,location:{search:'?touch=1'},window:{addEventListener:(n,f)=>win[n]=f},document,matchMedia:()=>({matches:false}),canvas:{setPointerCapture(){},addEventListener:(n,f)=>handlers[n]=f},keys:{},modal:'',oldCam:null,exploring:false,unitID:9,buildKey:'',panel:'army',drag:{},turnTo:0,issue:k=>orders.push(k),note:t=>notes.push(t),point:(x,y)=>({x,y}),interact:(p,r)=>moves.push({p,r}),updateZoom:q=>zooms.push(q),el:id=>document.getElementById(id),assert,make,handlers,rootHandlers,moves,orders,notes,zooms,win,doc,element};
vm.runInNewContext(src+`
 platformInit15();assert(touchRoot15);
 platformFrame15();assert(!el('touch15Map').hidden);
 const moveBtn=element();moveBtn.dataset={touch:'march'};moveBtn.closest=()=>moveBtn;
 rootHandlers.click({target:moveBtn});assert(touchMarch15);
 let e=make('pointerdown',1,30,40);handlers.pointerdown(e);assert(e.stopped);
 e=make('pointerup',1,31,40);handlers.pointerup(e);assert(e.stopped);
 assert.equal(moves.length,1);assert(moves[0].r);assert(!touchMarch15);
 handlers.pointerdown(make('pointerdown',3,20,20));
 handlers.pointerdown(make('pointerdown',4,120,20));
 e=make('pointermove',4,145,60);handlers.pointermove(e);assert(e.stopped);assert(zooms[0]>1);assert(turnTo<0);
 handlers.pointerup(make('pointerup',4,145,60));e=make('pointerup',3,20,20);handlers.pointerup(e);assert(e.stopped);assert.equal(moves.length,1);
 const runBtn=element();runBtn.dataset={hold:'arrowup'};runBtn.closest=()=>runBtn;
 e=make('pointerdown',5);e.target=runBtn;rootHandlers.pointerdown(e);assert(keys.arrowup);
 e=make('pointerup',5);rootHandlers.pointerup(e);assert(!keys.arrowup);
 e=make('pointerdown',6);e.target=runBtn;rootHandlers.pointerdown(e);assert(keys.arrowup);
 modal='menu';platformFrame15();assert(!keys.arrowup);assert(touchRoot15.hidden);
 modal='';panel='';exploring=true;platformFrame15();assert(!touchRoot15.hidden);assert(!el('touch15Explore').hidden);
 const claim=element();claim.dataset={touch:'claim'};claim.closest=()=>claim;
 rootHandlers.click({target:claim});assert.equal(orders.pop(),'claim');
`,context);
console.log('PASS · touch movement/cancel, pinch/twist, march targets, exploration command and modal safety');
