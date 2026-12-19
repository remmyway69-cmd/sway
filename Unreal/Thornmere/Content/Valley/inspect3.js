'use strict';
// A single observing view. No timers or simulation mutations. Reuse action nodes
// while their target is stable so an animation frame cannot swallow a click.
const updateInspector=(()=>{
 let active=null,lastActions='',next=0,ui=null,observed=null,remaining=0;
 const text=(e,v)=>{if(e.textContent!==v)e.textContent=v};
 const label=b=>plans[b?.k]?.[0]||'Open ground';
 const timeLeft=t=>(Math.ceil(t*10)/10).toFixed(1)+' s';
 const isCamp=f=>!f.unit&&Number.isInteger(f.region)&&Number.isInteger(f.id)&&typeof raidCamps==='function'&&raidCamps(s).includes(f);
 const border='border:1px solid #aa8a56;border-radius:50%;box-shadow:0 2px 6px #0007,inset 0 0 0 3px #141e25';
 function portrait(f){
  if(isCamp(f))
   return '<div style="'+border+';width:60px;height:60px;background:#223039;display:grid;place-items:center">'+icon(f.state==='captured'?'keep':'flag')+'</div>';
  if(!f.unit&&Object.prototype.hasOwnProperty.call(works,f.kind))
   return '<div style="'+border+';width:60px;height:60px;background:#223039;display:grid;place-items:center">'+icon(f.kind)+'</div>';
  const id=f.unit?f.unit.id+f.index:f.i;
  const skin=['#ca8e60','#e0ad78','#a86945','#e9bb84','#bc7449'][id%5]||'#ca8e60';
  const cloth=f.unit?(f.unit.red?'#a94130':'#317892'):['#a95730','#526f48','#82613c','#3f7071'][id%4];
  const hat=f.unit?
   '<path fill="#526876" d="M14 28Q15 10 32 9Q49 10 50 28L49 44L43 48L43 28H21V48L15 43Z"/>'+
   '<path fill="#aababd" d="M16 24Q18 13 30 11L25 23ZM31 8L34 8L35 24H30Z"/>'+
   '<path fill="#efbf6d" d="M13 24Q32 20 51 24V28L34 27V38L30 36V27L13 28Z"/>':
   '<path fill="'+cloth+'" d="M13 22Q14 9 33 11Q47 12 50 23L41 25L34 21L19 25Z"/>'+
   '<path fill="#cb8b4d" d="M9 24L15 20Q35 16 54 23L53 26Q33 23 9 28Z"/>';
  return '<svg viewBox="0 0 64 64" width="60" height="60" style="'+border+';background:#182730;overflow:hidden" aria-hidden="true">'+
   '<path fill="#3d5053" d="M4 35L32 3L60 35L32 63Z"/><circle cx="32" cy="32" r="30" fill="none" stroke="#d9b36b" stroke-width=".8"/>'+
   '<g data-face><path fill="'+cloth+'" d="M3 66Q6 48 23 45H41Q58 48 61 66Z"/>'+
   '<path fill="#f2d08e" d="M15 47L32 54L49 47L32 59Z"/><path fill="#522f21" d="M16 23Q31 12 48 22L46 43L39 46H22L17 38Z"/>'+
   '<path fill="'+skin+'" d="M19 24L32 19L45 25L43 41L35 49H28L20 40Z"/>'+
   '<path fill="#54301e" opacity=".25" d="M32 24L45 25L43 41L35 49H30L36 41L32 37Z"/>'+
   '<path fill="#9b5737" d="M32 30L29 38L34 38Z"/><path fill="none" stroke="#67361f" stroke-width="1.5" d="M22 28L28 29M36 29L42 28M29 42H35"/>'+
   '<g data-eyes stroke="#2b1e16" stroke-width="2.7" stroke-linecap="round"><path d="M25 32h1M38 32h1"/></g>'+
   (id%3===1?'<path fill="#5a3624" d="M20 34L28 43L36 43L44 34L42 46L31 54L22 46Z"/>':'')+
   hat+'<path fill="#f3d180" d="M32 52L36 56L32 60L28 56Z"/></g></svg>'
 }
 function init(f){
  active=f;observed=null;lastActions='';next=0;
  const info=el('inspectInfo');
  info.innerHTML='<div style="display:grid;grid-template-columns:61px 1fr;gap:12px;align-items:center;margin:10px 0 12px">'+
   portrait(f)+'<div><small data-role style="letter-spacing:1px"></small><div data-activity style="margin-top:3px;line-height:1.35;color:#f7edd8"></div></div></div>'+
   '<div class="reportLine"><span data-readout></span><span data-value style="font-variant-numeric:tabular-nums"></span></div>'+
   '<div class="meter"><div data-bar style="transition:none"></div></div><div class="desc" data-detail style="font-size:12px"></div>';
  ink(info);
  const get=k=>info.querySelector('[data-'+k+']');
  ui={role:get('role'),activity:get('activity'),readout:get('readout'),value:get('value'),bar:get('bar'),detail:get('detail'),
   face:get('face'),eyes:get('eyes'),title:el('inspectTitle'),actions:el('inspectActions')};
  ui.actions.innerHTML=''
 }
 function show(title,role,activity,readout,value,percent,detail,actions='',danger=false){
  text(ui.title,title);text(ui.role,role);text(ui.activity,activity);
  text(ui.readout,readout);text(ui.value,value);text(ui.detail,detail);
  const target=clamp(Math.round(percent),0,100)+'%';
  if(ui.bar.style.width!==target)ui.bar.style.width=target;
  ui.bar.style.background=danger?'#e48961':'linear-gradient(90deg,#bd9657,#f5d596)';
  ui.role.style.color=danger?'#ffae85':'';
  if(lastActions!==actions){lastActions=actions;ui.actions.innerHTML=actions}
 }
 function structure(f){
  const info=works[f.kind];
  if(f.build){
   const pc=100*(1-f.build/info.time);
   show(info.name,'Construction',paused?'Waiting for time to resume':'Assembling the frame',
    'Build progress',Math.floor(pc)+'%',pc,timeLeft(f.build)+' remaining');return
  }
  let activity='Holding the line',detail=info.desc,actions='';
  if(f.kind==='bell'){
   const n=s.foes.filter(a=>!a.sentry&&dist(f,a)<680).length;
   activity=f.ring?'Ringing · '+timeLeft(f.ring):f.cool?'Ready in '+timeLeft(f.cool):'Ready to ring';
   detail=n+' enemy '+(n===1?'company':'companies')+' in earshot. '+(f.ring?'The bell draws them closer.':'Each call lasts 12 seconds.');
   if(!f.cool)actions+=btn('Ring bell','useFort',true)
  }else if(f.kind==='gate'){
   activity=f.open?'Gate open':'Gate barred';
   detail=f.open?'The road is open to raiders and townsfolk.':'Raiders must breach the gate or find another road.';
   actions+=btn(f.open?'Bar gate':'Open gate','useFort',true)
  }else if(f.kind==='keg'){
   activity=f.fuse?'Fuse lit · '+timeLeft(f.fuse):'Armed';
   const count=s.forts.filter(o=>o!==f&&o.kind==='keg'&&wallGap(f,o)<110).length;
   detail='Blast radius 128 paces. '+(count?count+' nearby '+(count===1?'cask can':'casks can')+' ignite. ':'')+'Keep your troops clear.';
   if(!f.fuse)actions+=btn('Light fuse','useFort',true)
  }else if(f.kind==='ballista'){
   const range=s.weather==='Mist'?290:430;
   const enemies=s.foes.filter(a=>a.n&&dist(a,f)<range).length;
   activity=f.cool?'Reloading · '+timeLeft(f.cool):enemies?'Target acquired':'Bolt ready';
   detail=range+'-pace range · '+enemies+' enemy '+(enemies===1?'company':'companies')+' within reach. Automatically attacks.'
  }else if(f.kind==='stakes'){
   activity=f.cool?'Trap recovering · '+timeLeft(f.cool):'Stakes ready';
   detail='Damages raiders within 64 paces. Place across an approach, away from the work yards.'
  }else{
   const attackers=s.foes.filter(u=>wallGap(u,f)<30).length;
   activity=attackers?'Under assault':'Holding the line';
   detail=(f.kind==='stonewall'?'Stonework · ':'')+(f.cross?'64 paces · north to south':'64 paces · east to west')
  }
  if(!f.fuse){
   if(f.hp<info.hp)actions+=btn('Repair · 3 timber','fixFort');
   actions+=btn('Remove · +'+Math.floor(info.price.wood/2)+' timber','removeFort')
  }
  show(info.name,'Fortification',activity,'Integrity',Math.max(0,f.hp)+' / '+info.hp,100*f.hp/info.hp,detail,actions,f.fuse||f.hp<info.hp*.35)
 }
 function soldier(f){
  const a=f.unit,archer=a.type==='Bows',pike=a.type==='Pikes',hit=animClock-f.hit,attack=animClock-f.strike;
  const fallen=animClock>=f.fall||!a.n;
  let action=fallen?'Fallen':a.impulse?'Knocked back':hit>=0&&hit<.29?'Reeling from a hit':
   attack>=0&&attack<.63?(archer?(attack<.29?'Drawing the bow':'Releasing an arrow'):pike?'Thrusting a pike':'Swinging an axe'):
   f.stepping?(a.grit<21&&!a.red?'Falling back':'Moving in formation'):archer&&a.cool>0?'Nocking an arrow':'Holding position';
  const identity=(a.red?'Raider':'Levy')+' · '+(archer?'Archer':pike?'Pikeman':'Axeman');
  const facing=Number.isInteger(a.front)&&bearings[a.front]?bearings[a.front]+' front':a.stance;
  show(identity,facing+' · '+a.shape,action,'Company courage',Math.ceil(a.grit)+'%',a.grit,
    a.n+' of '+a.max+' standing · '+(a.cool>0?'Next strike in '+timeLeft(a.cool):'Weapon ready'),
    a.red||!a.n?'':btn('Command company','unitFocus:'+a.id),fallen||a.grit<21)
 }
 function campReport(f){
  const secure=f.state==='captured',unit=s.army.find(u=>u.id===unitID),alive=campRaidStrength(s,f);
  let action=btn('Expedition orders','raidFocus:'+f.id,true);
  if(!secure&&unit&&unit.raidCamp!==f.id)action+=btn('March · '+(campRaidCost(s,f,unit).food||0)+' food','raidGo:'+f.id);
  if(unit?.raidCamp===f.id)action+=btn('Recall','raidRecall:'+unit.id);
  const reward=Object.entries(f.reward||{}).map(([k,v])=>v+' '+(resources[k]||k).toLowerCase()).join(' · ');
  show(f.name,districts[f.region]+' · '+(raidTiers[f.tier]||'Raid camp'),campRaidStatus(s,f),secure?'Control':'Defenders',
    secure?'Your realm':(f.scouted?'':'~')+alive,secure?100:100*alive/Math.max(f.guards,1),
    secure?'Local construction unlocked':'Supplies · '+reward,action,!secure)
 }
 function resident(f){
  const destination=f.activity?.site,walking=f.path?.length;
  const site=destination?.k?label(destination):'Shelter';
  const detail='Home · '+label(f.home)+'   /   '+(f.job?'Post · '+label(f.job):'Household duties');
  const actions=typeof npcActions==='function'?npcActions(s,f):'';
  if(walking){
   let last=f,d=0;
   for(const p of f.path){d+=dist(last,p);last=p}
   if(observed!==f.path){observed=f.path;remaining=Math.max(d,.01)}
   show(f.name,f.trade,f.where,site,Math.round(d)+' paces',100*(1-d/remaining),detail,actions,f.flee)
  }else{
   if(observed!==f.path){observed=f.path;remaining=Math.max(f.wait,.01)}
   show(f.name,f.trade,f.where,site,timeLeft(Math.max(0,f.wait))+' left',100*(1-f.wait/remaining),detail,actions,f.flee)
  }
 }
 return function updateInspector(){
  const box=el('inspect');
  if(!follow){if(!box.hidden)box.hidden=true;active=null;return}
  if(follow!==active)init(follow);
  if(box.hidden)box.hidden=false;
  const stamp=performance.now();
  if(stamp<next)return;
  next=stamp+72;
  const f=follow;
  if(ui.face){
   const phase=(f.phase||0)*Math.PI*2,turn=Math.cos(f.heading||0),lift=Math.sin(phase)*.72;
   ui.face.setAttribute('transform','translate('+(turn*1.8).toFixed(1)+' '+lift.toFixed(1)+')');
   ui.eyes.style.visibility=(animClock+.6+(f.i||f.index||0)*.17)%4.4<.15?'hidden':'visible'
  }
  if(isCamp(f))campReport(f);
  else if(f.unit)soldier(f);
  else if(Object.prototype.hasOwnProperty.call(works,f.kind))structure(f);
  else resident(f)
 }
})();
