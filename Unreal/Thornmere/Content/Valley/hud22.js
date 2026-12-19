'use strict';
// The underlying issue() path remains the only source of combat and inventory
// mutations. The hotbar merely selects existing equipment and displays state.
const hotbarSlots22=[
 ['1','weapon:sword','Sword','blade22','Equip sword'],['2','weapon:spear','Spear','spear22','Equip spear'],
 ['3','weapon:bow','Bow','bow22','Equip longbow'],['4','weapon:axe','Axe','axe22','Equip battle axe'],
 ['X','strike','Strike','strike22','Attack with equipped weapon'],['O','guard17','Parry','shield22','Guard and parry'],
 ['E','claim','Loot','hand22','Loot or claim nearby object'],['K','wildlife','Hunt','hook22','Hunt, fish or harvest nearby'],
 ['I','inventory19','Pack','pack22','Open cargo and stockpiles']
];
if(typeof icons!=='undefined')Object.assign(icons,{
 blade22:'M6 26L22 10L26 3L29 4L28 10L12 26M7 18L14 25M6 26L4 30L2 28Z',
 spear22:'M3 29L25 7M19 8L29 2L24 13L21 11ZM8 24L10 26',
 bow22:'M5 3Q30 8 19 29M5 3L19 29M4 21L27 11M22 10L29 10L25 16',
 axe22:'M5 29L20 4M17 6L27 3L30 14Q23 19 14 14Z',
 strike22:'M5 29L24 10L29 3L22 5L9 18M4 18L14 28M2 25L7 30',
 shield22:'M16 2L28 6L27 18Q25 26 16 30Q7 25 5 18L4 6ZM16 6V26M8 13H24',
 hand22:'M7 28L4 17L7 15L10 19V7Q12 4 14 7V16V3Q17 1 18 4V15V6Q21 4 22 7V17V10Q25 8 26 11L27 21L22 28Z',
 hook22:'M9 2L9 20Q9 29 17 29Q25 29 25 21V17L21 23M9 2L21 6',
 pack22:'M7 9L6 27Q16 31 26 27L25 9Q16 6 7 9ZM11 8V4Q16 1 21 4V8M7 11L16 16L25 11M15 16V22M13 22H19'
});
function initHUD22(){
 const nav=document.getElementById('hotbar22');if(!nav||nav._ready22)return;
 nav._ready22=true;nav.innerHTML=hotbarSlots22.map(([key,cmd,name,art,tip],i)=>'<button type="button" class="slot22 '+(i<4?'weaponSlot22':'actionSlot22')+'" data-cmd="'+cmd+'" title="'+tip+' · '+key+'" aria-label="'+tip+' ('+key+')"'+(i<4?' aria-pressed="false"':'')+'><kbd>'+key+'</kbd><i data-icon="'+art+'"></i><span>'+name+'</span></button>').join('');
 if(typeof ink==='function')ink(document.getElementById('combatHUD22'));
}
function updateHUD22(){
 const root=document.getElementById('combatHUD22');if(!root||typeof exploring==='undefined')return;
 const show=!!exploring;root.hidden=!show;document.body.classList.toggle('exploreHUD22',show);
 if(!show||!s.hero)return;
 initHUD22();
 const h=s.hero,active=typeof heroAct!=='undefined'?heroAct:null,action=active||h.wildAction,spec=typeof weaponSpec==='function'?weaponSpec(h):null;
 const energy=Math.round(Math.max(0,Math.min(100,h.energy??100)));
 const label=document.getElementById('staminaLabel22'),pack=document.getElementById('carryValue22');
 if(label.textContent!=='Stamina '+energy+'%')label.textContent='Stamina '+energy+'%';
 if(typeof inventory19!=='undefined'&&s.inventory19){
  const amount=Math.round(inventory19.sum(inventory19.cargo(s,typeof invHeroId19==='function'?invHeroId19():inventory19.heroKey('host')))*10)/10;
  const caption=amount+' / 36';if(pack.textContent!==caption)pack.textContent=caption;
  document.getElementById('carry22').classList.toggle('full22',amount>=36);
 }
 for(const button of root.querySelectorAll('.slot22')){
  const cmd=button.dataset.cmd,isWeapon=cmd.startsWith('weapon:'),selected=isWeapon&&cmd==='weapon:'+spec?.id;
  button.classList.toggle('equipped22',selected);
  if(isWeapon)button.setAttribute('aria-pressed',String(selected));
  // Guard, strike and gathering commands continue to be validated by issue().
  button.disabled=!!action&&(isWeapon||['strike','guard17','wildlife','claim'].includes(cmd));
 }
 const bar=document.getElementById('actionHUD22'),name=document.getElementById('actionName22'),progress=document.getElementById('actionProgress22');
 bar.hidden=!action;
 if(action){
  const kind=action.kind,desc=({attack:'Swinging sword',spearAttack:'Thrusting spear',bowAttack:'Drawing bow',axeAttack:'Preparing axe strike',hunt:'Hunting',fish:'Fishing',harvest:'Harvesting',loot:'Collecting'})[kind]||'In action';
  name.textContent=desc;progress.style.width=Math.max(0,Math.min(100,(action.time||0)/(action.duration||1)*100))+'%';
 }
}
if(typeof document!=='undefined'){
 // The existing 1/2/4 strategy speed bindings are untouched outside exploration.
 document.addEventListener('keydown',e=>{
  if(typeof exploring==='undefined'||!exploring||modal||oldCam||e.ctrlKey||e.shiftKey||e.altKey||e.metaKey||e.repeat||!['1','2','3','4'].includes(e.key)||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)||document.querySelector('dialog[open]'))return;
  e.preventDefault();e.stopImmediatePropagation();issue(hotbarSlots22[Number(e.key)-1][1]);updateHUD22();
 },true);
}
