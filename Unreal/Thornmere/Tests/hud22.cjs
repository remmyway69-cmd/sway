'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const valley=path.join(__dirname,'../Content/Valley');
const nodes=new Map(),calls=[],listeners={};
function node(){const classes=new Set();return {dataset:{},style:{},classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)},contains:k=>classes.has(k)},hidden:false,textContent:'',innerHTML:'',setAttribute(k,v){this[k]=v},querySelectorAll(){return this.slots||[]}}}
const get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
const body=node(),root=get('combatHUD22');root.slots=['weapon:sword','weapon:bow','strike','inventory19'].map(cmd=>Object.assign(node(),{dataset:{cmd}}));
const context={console,icons:{},document:{getElementById:get,body,addEventListener(k,fn){listeners[k]=fn},querySelector:()=>null},
 exploring:true,modal:false,oldCam:false,heroAct:null,s:{hero:{energy:73,weapon:'bow'},inventory19:{}},
 weaponSpec:h=>({id:h.weapon}),inventory19:{sum:b=>b.wood,cargo:()=>({wood:16}),heroKey:()=> 'host',keys:['wood','coal','goldore'],names:{wood:'Timber',coal:'Coal',goldore:'Gold ore'}},
 icon:k=>'<i>'+k+'</i>',ink(){},issue:cmd=>calls.push(cmd)};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(valley,'hud22.js'),'utf8'),context);
vm.runInContext("updateHUD22()",context);
assert.equal(root.hidden,false);assert.equal(root.slots[1]['aria-pressed'],'true');assert.equal(get('carryValue22').textContent,'16 / 36');assert.equal(get('staminaLabel22').textContent,'Stamina 73%');
const event={key:'2',target:{tagName:'BODY'},preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true}};
listeners.keydown(event);assert.equal(calls.pop(),'weapon:spear');assert(event.stopped);
context.exploring=false;vm.runInContext("updateHUD22()",context);assert(root.hidden);listeners.keydown(event);assert.equal(calls.length,0);
context.exploring=true;context.heroAct={kind:'bowAttack',time:.5,duration:1};vm.runInContext("updateHUD22()",context);
assert.equal(get('actionProgress22').style.width,'50%');assert(root.slots[0].disabled);assert(!root.slots[3].disabled);
vm.runInContext(fs.readFileSync(path.join(valley,'inventory-ui19.js'),'utf8'),context);
assert(vm.runInContext("invGoods19({wood:2,coal:0,goldore:4})",context).includes('Gold ore'));
assert(vm.runInContext("invGoods19({wood:2,coal:0,goldore:4},true)",context).includes('Gold ore'));
assert(!vm.runInContext("invGoods19({wood:2,coal:0,goldore:4},true)",context).includes('Coal'));
assert(vm.runInContext("invCapacity22(36,36)",context).includes('aria-valuenow="36"'));
console.log('PASS · hotbar selection, strategy/exploration key separation, live action progress, cargo counter, mineral slots and load meter');
