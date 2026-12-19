'use strict';
// The host owns these values. Selection is a cosmetic/equipment preference,
// not a client-supplied hit, damage, or range. All lengths are world paces.
const playerWeapons=Object.freeze({
 sword:Object.freeze({id:'sword',label:'Sword',range:56,damage:13,cost:10,duration:.706,contact:.54,clip:'attack',arc:.29,foley:'swish',desc:'Fast, broad-arc melee'}),
 spear:Object.freeze({id:'spear',label:'Spear',range:84,damage:14,cost:12,duration:.89,contact:.55,clip:'spearAttack',arc:.78,foley:'swish',desc:'Long, precise thrust'}),
 bow:Object.freeze({id:'bow',label:'Longbow',range:215,damage:10,cost:17,duration:1.34,contact:.63,clip:'bowAttack',arc:.956,foley:'bow',desc:'Ranged, narrow aim; slow draw'}),
 axe:Object.freeze({id:'axe',label:'Battle axe',range:52,damage:19,cost:16,duration:1.03,contact:.58,clip:'axeAttack',arc:.18,foley:'swish',desc:'Heavy sweeping blow'})
});
const weaponList=Object.keys(playerWeapons);
function weaponSpec(h){return Object.prototype.hasOwnProperty.call(playerWeapons,h?.weapon)?playerWeapons[h.weapon]:playerWeapons.sword}
function heroWeaponLabel(h){return weaponSpec(h).label}
function setHeroWeapon(h,arg){
 if(!h||arg&&(!Object.prototype.hasOwnProperty.call(playerWeapons,arg)))return false;
 h.weapon=arg||weaponList[(weaponList.indexOf(weaponSpec(h).id)+1)%weaponList.length];
 return true
}
function weaponIssue(key){
 const [cmd,arg]=key.split(':');if(cmd!=='weapon')return false;
 if(!s.hero)return true;
 if(heroAct||s.hero.wildAction){note('Finish the action before switching weapons');return true}
 if(!setHeroWeapon(s.hero,arg||'')){note('Unknown weapon');return true}
 const spec=weaponSpec(s.hero);
 const e=typeof document!=='undefined'&&document.getElementById('weapon');
 if(e)e.textContent='T · '+spec.label;
 note(spec.label+' · '+spec.desc+' · '+spec.range+' paces · '+spec.cost+' stamina');
 if(typeof foley==='function')foley(spec.id==='bow'||spec.id==='spear'?'wood':'steel',s.hero.x,s.hero.y);
 return true
}
// Select a living company only when a visible front-rank fighter intersects a
// weapon's directional hit cone. A range check on the company itself keeps
// this useful even when formations are moving between snapshots.
function getWeaponTarget(h,aim){
 const spec=weaponSpec(h),heading=aim&&Number.isFinite(aim.x+aim.y)?Math.atan2(aim.y-h.y,aim.x-h.x):(h.heading||0);
 let chosen=null,best=Infinity;
 const query=typeof physics14!=='undefined'&&spec.id!=='bow'?physics14.statics(s):null;
 for(let u of s.foes){
  if(u.n<=0||Math.hypot(u.x-h.x,u.y-h.y)>spec.range+18)continue;
  const rig=typeof companyRig==='function'?companyRig(u).fighters:[u];
  for(let f of rig){
   const dx=f.x-h.x,dy=f.y-h.y,d=Math.hypot(dx,dy);
   // In point blank range the local fighter overlaps the weapon origin.
   if(d>spec.range||d>=best||d>5&&Math.cos(Math.atan2(dy,dx)-heading)<spec.arc)continue;
   if(query&&physics14.trace(query,[h.x,h.y,physics14.floor(h.x,h.y)+14],[f.x,f.y,physics14.floor(f.x,f.y)+14],.5,q=>!q.low,physics14.floor))continue;
   chosen=u;best=d
  }
 }
 return chosen
}
if(typeof module!=='undefined')module.exports={playerWeapons,weaponSpec,heroWeaponLabel,setHeroWeapon};
