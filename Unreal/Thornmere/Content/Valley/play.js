const realmLink=new URLSearchParams(location.search).get('mode');
const battleLink=new URLSearchParams(location.search).get('mode')==='battle';
let s=newGame(),paused=false,speed=1,unitID=0,plotID=0,hover=0,panel='',modal='',buildKey='',cursor=null,follow=null;
let lastPanel15=0,lastClock15=0;
let outcomeCue12='',battleHorn12=false,plotRot13=0,multiPlot13=false;
let audio=null,music=true,nature=true,muted=false,volume=.55,oldCam=null,minute=0,keys={},stored=battleLink?'thornmere.3.skirmish.':'thornmere.3.',lastStamp=0,simTime=0;
function tone(hz,d=.28,gain=.055,type='sine',delay=0){
 if(!audio||muted||!volume)return;gain*=volume;
 let a=audio,o=a.createOscillator(),g=a.createGain(),t=a.currentTime+delay;
 o.type=type;o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.01)
}
function chime(){tone(440,.5);tone(659,.65,.035,'sine',.16);tone(880,.8,.016,'sine',.31)}
function save(key='manual'){
 if(typeof netCanSave==='function'&&!netCanSave())return;
 if(typeof inventory19!=='undefined')inventory19.sync(s);
 try{localStorage.setItem(stored+key,JSON.stringify(s));if(key==='manual')note('Game saved · Day '+s.day)}
 catch(_){note('Local saves unavailable in this window. Try a regular browser.')}
}
function has(key){try{return !!localStorage.getItem(stored+key)}catch(_){return false}}
function restore(key){
 try{const a=JSON.parse(localStorage.getItem(stored+key));if(a?.schema!==3||!Array.isArray(a.sites)||!a.inv)throw Error();enter(a);note('Restored · Day '+s.day)}catch(_){note('No readable save in this slot.')}
}
function center(o,z){cam.x=o.x;cam.y=o.y;if(z)cam.z=z;confine()}
function clearPick(){unitID=plotID=hover=0;buildKey='';cursor=null;if(typeof layoutReset14==='function')layoutReset14()}
function openPanel(k){if(panel===k)k='';panel=k;clearPick();el('panel').scrollTop=0;refresh(true)}
function enter(game){simTime=0;outcomeCue12='';battleHorn12=false;musterSeat12=0;s=game;if(typeof validMapSeed22==='function'&&!validMapSeed22(s))throw Error('Invalid map seed');stored=prefix(game);prepareJourney();if(typeof inventory19!=='undefined'){
 if(s.inventory19&&!inventory19.valid(s,borderland))throw Error('Invalid saved inventory');
 inventory19.init(s);
 if(typeof netGuest!=='function'||!netGuest())for(const [id,o] of Object.entries(s.inventory19.packs))if(id.startsWith('peer-'))inventory19.drop(s,id,o)
 }if(typeof identityLoad13==='function'){identityLoad13(s);identityHeader13()}if(typeof wildlife12==='function')wildlife12(s);begin3();raidCamps(s);scenery();realmView='writ';paused=false;speed=1;keys={};walkers=[];dirty=true;terrain=-1;latest='';assign(s);if(s.battle){center(keep,1.0);paused=true}else center({x:1450,y:934},1);openPanel('');openModal(s.realm?.ready?'assize':'')}
function openModal(k){
 modal=k;el('modal').classList.toggle('survey',k==='survey');el('modal').classList.toggle('creatorModal13',k==='character13');el('modal').classList.toggle('mainModal13',k==='main13');keys={};drag=null;el('veil').hidden=!k;let html='';
 if(!k)return;
 if(k==='main13')html=mainMenuHTML13();
 else if(k==='character13')html=creatorHTML13();
 else if(k==='survey')html=openSurvey();
 else if(k==='import'){
 let b=backupGame;html='<small>Restore a backup</small><h2>'+province(b.realm.i).name+' · Day '+b.day+'</h2><p>Restoring replaces the dynasty autosave and retry checkpoint. Your manual save stays available.</p>'+btn('Restore this campaign','importNow',false,'primary')+btn('Cancel','menu',false,'primary')
 }else if(k==='badfile'){
 html='<h2>Cannot read this backup</h2><p>Choose a complete dynasty JSON file exported from Thornmere.</p>'+btn('Back','menu',false,'primary')
 }else if(k==='assize'){html=assizeModal()}
 else if(k==='resetRealm'){
 html='<small>Dynasty campaign</small><h2>The Hundred Shires</h2><p>Earn one hundred charters across nine years per shire. Starting over will replace the dynasty autosave and spring checkpoint. Your manual slot is kept.</p>';
 for(let [i,n] of difficulties.entries())html+=btn(n+' · '+['No raids','Founding grace · raids from day 40','Founding grace · raids from day 24'][i],'dynasty:'+i,false,'primary');
 html+=btn('Established village (original start)','dynastyEstablished14:1',false,'primary')+btn('Back','new',false,'primary')
 }
 else if(k==='menu'){
  html='<small>Thornmere · Day '+s.day+'</small><h2>Reign paused</h2><p>'+(s.battle?'The Bell Siege':difficulties[s.level])+' · Year '+year(s)+ ' · '+seasons[season(s)]+'</p>'+(typeof mapSeedLabel22==='function'?'<p>World seed: '+mapSeedLabel22(s)+'</p>':'');
  for(let [a,b] of [['Return to valley','resume'],['Main menu','main13'],['Create lord & army','character13'],...(!s.realm?[['The Hundred Shires · Long campaign','long']]:[]),['Save campaign','save'],...(s.realm&&has('spring')?[['Restart this year','load:spring']]:[]),...(has('manual')?[['Load manual save','load:manual']]:[]),...(has('auto')?[['Restore dawn autosave','load:auto']]:[]),['New campaign or field battle','new'],['Watch prologue','story']])html+=btn(a,b,false,'primary');
  html+='<div class="actions">'+(s.realm?btn('Export backup','export'):'')+btn('Import dynasty','importFile')+'</div>';
  html+='<div class="actions">'+btn(music?'Music on':'Music off','music',music)+btn(nature?'Nature on':'Nature off','nature',nature)+btn(muted?'Muted':'Sound on','sound',!muted)+'</div><small id="playing"></small><label for="loudness">Volume</label><input type="range" id="loudness" min="0" max="100" value="'+Math.round(volume*100)+'"><p>Manual saves stay in this browser or game profile. Dawn saves update each day.</p>'
 }else if(k==='new'){
  html='<small>New campaign</small><h2>Choose your oath</h2><p>Starting a new reign replaces the active campaign and its dawn autosave. Your manual save is kept.</p>';
  html+=btn('Hundred Shires · Choose difficulty','resetRealm',false,'primary');
  for(let [j,n] of difficulties.entries())html+=btn(n+' · '+['No scheduled raids','Early grace · raids from day 24','Hard · raids from day 16'][j],'start:'+j,false,'primary');
  html+=btn('The Bell Siege · 272 soldiers','start:3',false,'primary')+btn('Back','menu',false,'primary')
 }else if(k==='remove'){html='<h2>Dismantle this site?</h2><p>Losing homes or storage can cause overcrowding. Stored goods will drop on the ground and can be recovered or stolen. Recover half the timber cost.</p>'+btn('Dismantle','confirmremove',false,'primary')+btn('Keep building','resume',false,'primary')}
 else if(k==='call'){html='<h2>Sound the challenge?</h2><p>Summon a new raiding party from an unknown direction. This adds to the scheduled raids and raises the strength of future enemies.</p>'+btn('Sound the horn','summon',false,'primary')+btn('Stand down','resume',false,'primary')}
 else if(k==='over'||k==='win'){
  if(outcomeCue12!==k){outcomeCue12=k;if(typeof soundEvent==='function')soundEvent(k==='win'?'victory':'defeat')}
  html='<small>Year '+year(s)+' · '+s.awards.length+' honours</small><h2>'+(k==='win'?(s.battle?'The ford is yours':'A free borough'):'The end of a reign')+'</h2><p>'+(s.over||(s.battle?'The siege is broken. Your banners hold the high hall.':'You kept the ford through winter. The valley now holds its own charter. Your people await your next order.'))+'</p>';
  if(k==='win'&&!s.battle)html+=btn('Continue in free play','resume',false,'primary');
  if(s.realm&&has('spring'))html+=btn('Retry from the last spring','load:spring',false,'primary');
  html+=btn('New reign','new',false,'primary');if(has('manual'))html+=btn('Restore manual save','load:manual',false,'primary')
 }
 el('modal').innerHTML=html;if(k==='character13')mountCreator13();
 if(k==='survey'){cartography(el('chart'),true);el('chart').onclick=surveyClick}
 if(k==='menu')el('loudness').oninput=e=>{volume=Number(e.target.value)/100;storePreferences()}
}
function updateZoom(amount,x=sx/2,y=sy/2){
 if(exploring){cam.z=clamp(cam.z*amount,view3.street?2.6:1.1,view3.street?6.8:8.5);confine();return}
 const a=point(x,y);cam.z=clamp(cam.z*amount,.20,8.5);confine();if(view3.vista)orient();const b=point(x,y);cam.x+=a.x-b.x;cam.y+=a.y-b.y;confine()
}
function selectUnit(u,focus){
 if(!u)return;
 plotID=0;unitID=u.id;panel='army';el('panel').scrollTop=0;buildKey='';if(focus)center(u);refresh(true)
}
function issue(key){
 if(key==='look20'){
  if(view3.firstPerson20&&canvas.requestPointerLock){try{const result=canvas.requestPointerLock();result?.catch?.(()=>note('Mouse look unavailable; middle drag to look.'))}catch(_){note('Mouse look unavailable; middle drag to look.')}}
  return
 }
 if(key==='graphics20' &&typeof openGraphics20==='function'){openGraphics20();return}
 if(['multiplayer','duelLobby12'].includes(key)&&s.hero?.room21&&typeof roomExit21==='function')roomExit21(s,s.hero);
 if(key==='interior21'&&typeof roomAllowed21==='function'&&!roomAllowed21()){note('Interiors are currently available in solo play.');return}
 if(typeof netIssue==='function'&&netIssue(key))return;
 if(typeof inventoryIssue19==='function'&&inventoryIssue19(key))return;
 if(typeof combatIssue17==='function'&&combatIssue17(key))return;
 if(typeof roadIssue12==='function'&&roadIssue12(key))return;
 if(typeof progressIssue12==='function'&&progressIssue12(key))return;
 if(typeof relicIssue15==='function'&&relicIssue15(key))return;
 if(typeof economyIssue15==='function'&&economyIssue15(key))return;
 if(typeof eventsIssue15==='function'&&eventsIssue15(key))return;
 if(typeof wildlifeIssue==='function'&&wildlifeIssue(key))return;
 if(typeof npcIssue==='function'&&npcIssue(key))return;
 if(typeof weaponIssue==='function'&&weaponIssue(key))return;
 if(key==='skyToggle'){skyToggle();return}if(key==='skyZone'){skyCycle();return}
 let [cmd,arg]=key.split(':'),n=Number(arg),b=s.sites.find(o=>o.id===plotID),u=s.army.find(a=>a.id===unitID),fail='';
 if(typeof identityIssue13==='function'&&identityIssue13(cmd,arg))return;
 if(typeof layoutIssue14==='function'&&layoutIssue14(cmd,arg))return;
 if(special3(cmd,arg))return;
 if(travelAction(cmd))return;
 if(exploring&&(cmd in navs||['home','marker','story','alert','find','select'].includes(cmd)))endWalk();
 if(cmd==='eventboard15')cmd='contracts15';
 if(cmd in navs||['contracts15','reliquary15'].includes(cmd)){unpin3();openPanel(cmd);return}
 switch(cmd){
 case 'export':downloadCampaign();return;
 case 'importFile':el('backup').click();return;
 case 'importNow':if(backupGame){enter(backupGame);backupGame=null;paused=true;save('spring');save('auto');refresh(true)}return;
 case 'takefield':
  fail=takeField(s);if(!fail){panel='army';center(s.realm.field,.91);el('panel').scrollTop=0;save('auto')}break;
 case 'marker':if(s.realm?.field)center(s.realm.field,.91);break;
 case 'dispatch':
  if(!u){panel='army';el('panel').scrollTop=0;fail='Select a company first.'}
  else if(s.realm?.field){escortCancel12(u);let f=s.realm.field;u.to={x:f.x,y:f.y};center(f,.91);note(u.type+' marching to the field marker.')}break;
 case 'writ':realmView='writ';openPanel('realm');return;
 case 'tab':realmView=arg;el('panel').scrollTop=0;break;
 case 'long':restoreRealm();return;
 case 'resetRealm':openModal('resetRealm');return;
 case 'dynasty':beginShire(n,true);return;
 case 'dynastyEstablished14':beginShire(n,false);return;
 case 'milestone':save();return;
 case 'review':paused=true;openModal('');realmView='map';panel='realm';refresh(true);return;
 case 'advance':{
   let old=s.realm.i,tempo=speed,seed=s.mapSeed22,g=nextYear(s);if(seed!==undefined)g.mapSeed22=seed;
   if(old!==g.realm.i)enter(g);else{openModal('');openPanel('');realmView='writ';paused=false;speed=tempo}
   save('spring');save('auto');chime();refresh(true);return
 }
 case 'sign':case 'send':case 'event':case 'legacy':case 'redraw':case 'deliver':case 'truce':case 'aid':
  if(!s.realm||s.realm.ready)break;
  fail=realmOrder(s,cmd,n);
  if(!fail){save('auto');if(cmd==='sign'||cmd==='legacy')chime();if(s.realm.ready)openModal('assize')}
  break;
 case 'back':openPanel('');break;
 case 'pause':paused=!paused;break;
 case 'speed':paused=false;speed=n;break;
 case 'menu':case 'new':case 'call':case 'remove':openModal(cmd);break;
 case 'resume':openModal(s.over?'over':s.realm?.ready?'assize':s.battle&&s.victory?'win':'');break;
 case 'sound':muted=!muted;storePreferences();openModal('menu');break;
 case 'nature':nature=!nature;storePreferences();openModal('menu');break;
 case 'musicQuick':if(muted||!volume){muted=false;volume=volume||.55;music=true}else music=!music;storePreferences();note(music?'Music on':'Music off');break;
 case 'music':music=!music;storePreferences();openModal('menu');break;
 case 'story':openModal('');openPanel('');oldCam={...cam};minute=0;el('intro').hidden=false;chime();break;
 case 'skip':if(oldCam)cam=oldCam;oldCam=null;el('intro').hidden=true;confine();break;
 case 'save':save();openModal('');break;
 case 'load':restore(arg);return;
 case 'start':{let game=n===3?pitchedBattle((Math.random()*4294967296)>>>0):foundEstate14(newGame(n));enter(typeof newMapSeed22==='function'?newMapSeed22(game):game);if(s.battle){center(keep,1.0);paused=true;refresh(true);note('Battle paused · Space starts the advance')};save('auto');return}
 case 'home':unpin3();center({x:1450,y:934},1);break;
 case 'in':case 'out':updateZoom(cmd==='in'?1.2:1/1.2);break;
 case 'alert':unpin3();if(s.foes.length)center(s.foes[0],.82);break;
 case 'place':buildKey=buildKey===arg?'':arg;cursor=null;if(typeof layoutReset14==='function'){layoutReset14();if(layoutMode14==='erase')layoutMode14='straight'}break;
 case 'upgrade':if(b){fail=upgrade(s,b);if(!fail){dirty=true;burst(b.x,b.y,'wood',0,'Tier '+b.lv);foley('upgrade',b.x,b.y);note(plans[b.k][0]+' · '+(typeof buildingTierName==='function'?buildingTierName(b.k,b.lv):'Tier '+b.lv))}}break;
 case 'charter12':if(typeof progressOrder12==='function')fail=progressOrder12(s,arg);break;
 case 'escortNear':case 'escortDismiss':fail=escortQuick12(s,s.hero,cmd==='escortDismiss','host');if(!fail)note(cmd==='escortDismiss'?'Escort dismissed':'Nearby company ordered to protect your lord');break;
 case 'wildlifeHunt':case 'wildlifeFish':case 'wildlifeHarvest':case 'wildlife':break;
 case 'confirmremove':if(b&&dismantle(s,b)){dirty=true;openPanel('');if(paused)note('Resume time to dismantle.')}openModal('');break;
 case 'toggle':{let o=s.sites.find(e=>e.id===n);if(o)o.open=!o.open;assign(s);break}
 case 'sort':sortBy=sortBy==='name'?'stock':'name';break;
 case 'view':ledgerMode=arg;break;
 case 'find':{let o=s.sites.find(e=>e.id===n);if(o){center(o);plotID=n;panel='plot'}break}
 case 'sell':case 'buy':fail=trade(s,arg,cmd==='buy');break;
 case 'tax':case 'ration':s[cmd]=n;break;
 case 'reply':fail=reply(s,n);break;
 case 'repair':if(s.hall===100)fail='The hall is already sound';else if(s.inv.stone<8)fail='Repairs require 8 stone';else{s.hall=Math.min(100,s.hall+35);s.inv.stone-=8}break;
 case 'musterSeat12':musterSeat12=n;panel='army';plotID=0;buildKey='';if(musterSeat12){const seat=s.sites.find(b=>b.id===musterSeat12&&b.k==='towncentre');if(seat)center(seat)}refresh(true);return;
 case 'raise':{const order=typeof townCentreOrder12==='function'?townCentreOrder12(arg):{type:arg,id:0};fail=order?muster(s,order.type,order.id,order.count||1):'Invalid recruit order';if(!fail)selectUnit(s.army[s.army.length-1],false);break;}
 case 'select':selectUnit(s.army.find(a=>a.id===n),true);break;
 case 'stance':if(u){fail=orderEscort12(s,u,arg);if(!fail&&isEscort12(u)){foley('warhorn',u.x,u.y);note(u.type+' company · '+arg+' your lord')}}break;
 case 'order':s.book[arg]=!s.book[arg];break;
 case 'shape':if(u)u.shape=arg;break;
 case 'refill':if(u){if(!can(s,{gear:5,gold:8})||u.n>=u.max||spare(s)<1)fail='Requires casualties, 5 arms, 8 crowns and 1 worker';else{u.n=Math.min(u.n+5,u.max);u.grit=100;change(s,{gear:5,gold:8},-1);assign(s)}}break;
 case 'summon':if(!s.foes.length&&!s.battle){raid(s);foley('warhorn',keep.x,keep.y);foley('alarm',keep.x,keep.y)}openModal('');break
 }
 if(fail)note(fail);let stage=s.stage;check(s);if(stage!==s.stage)chime();refresh()
}
function layout(){
 let k=Math.min(1,innerWidth/1180,innerHeight/705),a=el('ui');a.style.width=innerWidth/k+'px';a.style.height=innerHeight/k+'px';a.style.transform='scale('+k+')';resize()
}
const hitPlot=pickPlot3;
const hitUnit=o=>bannerAt(o)||s.army.slice().sort((a,b)=>dist(o,a)-dist(o,b)).find(b=>dist(b,o)<43);
function interact(o,right,repeat,individual=false,screen=null){
 if(exploring&&individual&&!right){const person=pickPerson(o,true);if(person&&!person.unit){pin3(person);return}}
 if(!buildKey&&typeof inventoryClick19==='function'&&inventoryClick19(o,right))return;
 if(exploring&&!right&&typeof tryBowHunt22==='function'&&tryBowHunt22(screen||undefined))return;
 if(typeof layoutInput14==='function'&&layoutInput14(o,right,repeat))return;
 if(typeof netInteract==='function'&&netInteract(o,right,repeat,individual))return;
 if(exploring){
  const box=nearbyChest(s.hero),post=waypostAt(s.hero);
  if(right)endWalk();else if(box&&dist(o,box)<24||post&&dist(o,post)<63)travelAction('claim');
  else startAction('attack',o);return
 }
 if(right){
  if(buildKey){openPanel('');return}
  let u=s.army.find(a=>a.id===unitID);if(u){
   delete u.delivery19;delete u.pickup19;
   let c=campAt(s,o.x,o.y,120);
   if(c&&c.state!=='captured'){issue('raidGo:'+c.id);return}
   if(wet(o.x,o.y)&&!bridge(o.y)){note('Choose dry land beyond the ford.');return}
   if(u.raidCamp!==undefined){let err=recallCampRaid(s,u.id);if(err)note(err)}
   escortCancel12(u);u.to=o;unpin3();foley('wood',u.x,u.y);note(u.type+' marching');return
  }
  unpin3();openPanel('');return
 }
 if(buildKey){
  if(typeof isRoadPlan12==='function'&&isRoadPlan12(buildKey)){const why=placeRoad12(s,buildKey,drag?.lay||o,o,crossWall);if(why){note(why);return}dirty=true;landStamp='';foley('build',o.x,o.y);note('Road queued · spare workers build it');if(!repeat){buildKey='';openPanel('')}else refresh(true);return}
  if(works[buildKey]){layDefences(o,repeat);return}
  const batch=plotPlan17(s,buildKey,drag?.lay||o,o,plotRot13,multiPlot13),why=buildBatch13(s,buildKey,batch);
  if(why){note(why);return}
  for(const p of batch)clearTrees(p.x,p.y,90);
  dirty=true;foley('hammer',o.x,o.y);note(batch.length+' building'+(batch.length===1?'':'s')+' queued'+(paused?' · Space to resume':''));
  if(!repeat){buildKey='';openPanel('')}else refresh(true);
  return
 }
 const f=pickFort3(o);if(f){pin3(f);return}
 const c=campAt(s,o.x,o.y,96);
 if(c){issue('raidFocus:'+c.id);return}
 let [px,py]=project(o.x,o.y),[hx,hy]=project(s.hero.x,s.hero.y,groundZ(s.hero.x,s.hero.y)+16);
 if(!unitID&&Math.hypot(px-hx,py-hy)<Math.max(12,15*zoom)){startWalk();return}
 let person=pickPerson(o,individual);
 if(individual&&person){pin3(person);return}
 let u=hitUnit(o),b=hitPlot(o);
 if(u){unpin3();selectUnit(u,false)}
 else if(person){pin3(person)}
 else if(b){unpin3();unitID=0;panel='plot';plotID=b.id;refresh(true)}
 else{unpin3();openPanel('')}
}
window.addEventListener('resize',layout);
window.addEventListener('blur',()=>{keys={};drag=null;if(!modal&&!oldCam&&atlas.complete&&el('vfolk')&&!(typeof netSession==='function'&&netSession())){paused=true;refresh(true)}});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerdown',e=>{audioStart();if(e.target.closest('button'))tone(328,.13,.025,'triangle')});
document.addEventListener('click',e=>{let t=e.target.closest('[data-cmd]');if(t)issue(t.dataset.cmd)});
el('res').onmouseover=e=>{let i=e.target.closest('[data-stock]');if(i)showStock(i.dataset.stock)};
el('res').onmouseleave=()=>el('tip').textContent='';
el('mini').onclick=e=>{endWalk();unpin3();center(mapPoint(e,el('mini')))};
canvas.onwheel=e=>{e.preventDefault();updateZoom(e.deltaY>0?.87:1/.87,e.clientX,e.clientY)};
canvas.onpointerdown=e=>{
 if(document.pointerLockElement===canvas){if(e.button===0&&!modal)interact(point(sx*.5,sy*.5),false,false,false,[sx*.5,sy*.5]);return}
 if(e.button===1)e.preventDefault();
 canvas.setPointerCapture(e.pointerId);
 drag={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y,move:false,
  turn:e.button===1||view3.street&&e.button===0&&e.altKey,angle:turnTo,tilt:tiltTo,lay:(['wall','stonewall','stakes','gate','track','paved'].includes(buildKey)||multiPlot13&&Object.hasOwn(plans,buildKey))&&e.button===0?point(e.clientX,e.clientY):null}
};
canvas.onpointermove=e=>{
 if(typeof aimScreen22!=='undefined')aimScreen22=[e.clientX,e.clientY];
 if(document.pointerLockElement===canvas&&view3.firstPerson20){turnTo+=(e.movementX||0)*.0026;tiltTo=clamp(tiltTo-(e.movementY||0)*.0026,-.68,.78);return}
 if(drag?.turn&&e.buttons){
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  drag.move=true;turnTo=drag.angle+x*(view3.firstPerson20?.003:.005);tiltTo=clamp(drag.tilt-y*.003,view3.firstPerson20?-.68:view3.street?-.30:view3.vista?.20:.43,view3.firstPerson20?.78:view3.street?.56:1.30);
 }else if(drag&&e.buttons&&!exploring&&!buildKey){
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(Math.hypot(x,y)>5)drag.move=true;
  if(drag.move){
   unpin3();
   cam.x=drag.cx-(x*view3.cos+y*view3.sin/view3.up)/zoom;
   cam.y=drag.cy-(-x*view3.sin+y*view3.cos/view3.up)/zoom;confine()
  }
 }
 cursor=point(e.clientX,e.clientY);hover=buildKey?0:hitPlot(cursor)?.id||0;
 canvas.style.cursor=buildKey?'crosshair':hover||hitUnit(cursor)?'pointer':drag?'grabbing':'grab'
};
canvas.onpointerleave=()=>{cursor=null;hover=0;if(typeof aimScreen22!=='undefined')aimScreen22=null};canvas.onpointercancel=()=>drag=null;
canvas.onpointerup=e=>{
 if(drag&&!drag.turn&&!drag.move&&!modal&&!oldCam)interact(point(e.clientX,e.clientY),e.button===2||(unitID&&e.shiftKey&&!buildKey),e.shiftKey,e.altKey,[e.clientX,e.clientY]);
 drag=null
};
document.addEventListener('keydown',e=>{
 if(document.getElementById('graphicsDialog20')?.open||document.getElementById('netDialog')?.open||document.getElementById('duelDialog')?.open||(typeof duelActive12==='function'&&duelActive12())||e.ctrlKey||e.metaKey||e.altKey||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
 const k=e.key.toLowerCase();if(k===' '||k==='f5'||k==='enter'&&exploring||k==='tab'&&(!modal||modal==='survey'))e.preventDefault();if(e.repeat)return;audioStart();
 if(oldCam){issue('skip');return}
 if(k==='tab'&&(!modal||modal==='survey')){issue('survey');return}
 if(k==='escape'&&document.pointerLockElement===canvas){document.exitPointerLock();return}
 if(k==='escape'&&exploring&&!modal){endWalk();return}
 if(k==='escape'&&follow&&!modal){unpin3();return}
 if(k==='escape'){if(['over','win','assize'].includes(modal))return;if(modal)issue(modal==='new'?'menu':'resume');else if(panel)openPanel('');else openModal('menu');return}
 if(modal)return;keys[k]=true;const cmd={'[':'turnL',']':'turnR',enter:exploring?'interior21':undefined,v:'pitch',u:'vista13',t:'weapon',k:'wildlife',y:'heraldry',h:'hud',z:'rotate',l:'multiPlot13',n:'focusNpc',g:'raids',f:'wander',q:'mount',e:'claim',x:'strike',o:'guard17',p:'pause',r:'realm',b:'build',i:exploring?'inventory19':'ledger',c:'council',m:'army',j:'chronicle','?':'help',' ':exploring?'jump':'pause','1':'speed:1','2':'speed:2','4':'speed:4',f5:'save',home:'home','+':'in','-':'out'}[k];if(cmd)issue(cmd)
});document.addEventListener('keyup',e=>{delete keys[e.key.toLowerCase()]});
function frame(ms){
 const cap20=typeof graphics20!=='undefined'?graphics20.fps:60;
 if(lastStamp&&ms>lastStamp&&ms-lastStamp<(1000/cap20)*.88){requestAnimationFrame(frame);return}
 let dt=Math.max(0,Math.min(.12,(ms-lastStamp)/1000)),activeSeconds15=lastStamp&&!document.hidden?Math.max(0,Math.min(1,(ms-lastStamp)/1000)):0;lastStamp=ms;now=ms/1000;
 let netDX=0,netDY=0;const guest=typeof netGuest==='function'&&netGuest();
 if(oldCam){
 minute+=dt;let x=minute/13;
 cam.x=2150-700*Math.min(x*1.4,1);cam.y=720+226*x;cam.z=.86+.55*x;confine();
 el('story').textContent=x<.35?'For a hundred years the river kept the peace.':x<.70?'Now hostile banners gather across the borderlands.':'Feed your people. Hold the bridge. Win your charter.';
 if(x>=1)issue('skip')
 }else if(!modal){
 let x=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),y=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
 let dx=x*view3.cos+y*view3.sin,dy=-x*view3.sin+y*view3.cos;
 netDX=dx;netDY=dy;
 if(!guest&&(exploring||s.hero.z>0))walkFrame(dt,exploring?dx:0,exploring?dy:0);
 if(!exploring&&(x||y)){unpin3();cam.x+=dx*dt*587/zoom;cam.y+=dy*dt*587/zoom;confine()}
 if(!guest&&!paused&&!s.realm?.finished&&!(typeof duelActive12==='function'&&duelActive12())){
 if(typeof eventsTick15==='function'&&!el('netDialog').open&&eventsTick15(s,activeSeconds15)){refresh();save('auto')}
 let sites=s.sites.length,forts=s.forts.length,day=s.day,stage=s.stage,raids=s.raid,wins=s.won,prior=s.log[0];
 if(s.battle&&!battleHorn12){battleHorn12=true;foley('warhorn',keep.x,keep.y)}
 simTime+=dt*speed;
 let budget15=6;while(simTime>=.05&&budget15-->0){
  if(!s.over&&!(s.battle&&s.victory)&&!s.realm?.ready)workTick(.05);
  step(s,.05,combatFX);simTime-=.05
 }
 // Refuse to accumulate an unbounded catch-up backlog on slow hardware.
 if(simTime>.3)simTime=.3;
 if(sites!==s.sites.length||forts!==s.forts.length)dirty=true;
 if(stage!==s.stage)chime();if(raids!==s.raid){foley('warhorn',keep.x,keep.y);foley('alarm',keep.x,keep.y)}
 if(wins!==s.won&&!s.battle&&typeof soundEvent==='function')soundEvent('victory')
 if(s.over||s.battle&&s.victory){
  if(!finishAt)finishAt=animClock+1.43;
  if(animClock>=finishAt){s.seen=true;openModal(s.over?'over':'win')}
 }else if(s.realm?.ready){save('auto');openModal('assize');chime()}else if(s.victory&&!s.seen){s.seen=true;openModal('win')}
 if(unitID&&!s.army.some(b=>b.id===unitID)){unitID=0;note('Your selected company fell.')}
 if(!s.over&&!(s.battle&&s.victory)&&s.day!==day)save('auto');
 if(s.log[0]!==prior||s.day!==day)refresh();
 if(s.foes.length){const msg='⚔   '+s.foes.reduce((n,b)=>n+b.n,0)+' raiders  ·  Hall '+s.hall+'%  ·  Show battle';if(el('danger').textContent!==msg)el('danger').textContent=msg}
 if((panel==='inventory19'||panel==='plot'||panel==='army'||panel==='contracts15'||panel==='reliquary15'||panel==='ledger'&&['treasury','physical'].includes(ledgerMode))&&ms-(lastPanel15||0)>=1100&&!el('panel').matches(':hover')){lastPanel15=ms;drawPanel()}
 }
 }
 if(typeof netFrame==='function')netFrame(dt,netDX,netDY);
 if(typeof eventsSummary15==='function'&&ms-(lastClock15||0)>350){lastClock15=ms;const slot=el('contractsClock15'),html=eventsSummary15(s);if(slot._html15!==html){slot.innerHTML=html;slot._html15=html;slot.hidden=!html}}
 if(typeof climateFrame==='function')climateFrame(dt);
 if(exploring&&typeof updateExpedition12==='function')updateExpedition12();
 if(exploring&&typeof heroWeaponLabel==='function'){const w=el('weapon'),label='T · '+heroWeaponLabel(s.hero);if(w.textContent!==label)w.textContent=label}
 const running=!modal&&(!paused||oldCam),elapsed=running?dt*(oldCam?1:speed):0;
 if(dirty||season(s)!==terrain)makeLayer();
 refreshLand();
 if(!walkers.length||running)liveVillage(elapsed);
 if(running)animate(elapsed);
 mixSound(dt);
 paint(dt,elapsed);if(typeof platformFrame15==='function')platformFrame15();requestAnimationFrame(frame)
}
// Separate launch screen. Each label corresponds to a completed startup
// stage, not a simulated timer; paint once before revealing the world.
function loadStage16(n,label){
 el('loadProgress16').value=n;el('loadText16').textContent=label;
 return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
}
function loadFail16(err){
 console.error(err);el('loadText16').textContent='Unable to open the world. Check the game files and reload, or return to the main menu.';
}
atlas.onload=async()=>{
 try{
  drawCrest13(el('loadCrest16'),localIdentity13||identityDefault13);
  await loadStage16(24,'Initializing the 3D renderer…');
  layout();initRenderer();initUI();if(typeof platformInit15==='function')platformInit15();loadPreferences();loadArt();
  await loadStage16(45,'Preparing terrain, settlements and villagers…');
  const launch=new URLSearchParams(location.search),start=launch.get('start');
  if(battleLink){const game=pitchedBattle((Math.random()*4294967296)>>>0);enter(typeof newMapSeed22==='function'?newMapSeed22(game,launch.get('seed')):game);note('Battle paused · Space starts the advance')}
  else if(realmLink==='realm'&&['0','1','2'].includes(start)){
   beginShire(Number(start),true,launch.get('seed'));launch.delete('start');launch.delete('seed');history.replaceState(null,'',location.pathname+'?'+launch+location.hash);
  }else if(realmLink==='realm'||(!realmLink&&!has('auto')&&!has('manual')))restoreRealm();
  else {const game=foundEstate14(newGame());enter(typeof newMapSeed22==='function'?newMapSeed22(game,launch.get('seed')):game);if(has('auto')||has('manual')){restore(has('auto')?'auto':'manual');openModal('menu')}}
  // A house edited on the standalone menu can also update the resumed save.
  try{const pending=JSON.parse(localStorage.getItem('thornmere.identityPending16'));
   if(pending){s.identity13=identityClean13(pending);s.hero.style=s.identity13.outfit;identityHeader13();localStorage.removeItem('thornmere.identityPending16')}
  }catch(_){}
  await loadStage16(76,'Building the landscape and lighting…');
  makeLayer();refreshLand();paint(0,0);
  await loadStage16(100,'Ready to enter the realm');
  el('loading16').hidden=true;
  if(typeof netReady==='function')netReady();
  requestAnimationFrame(frame)
 }catch(err){loadFail16(err)}
};
atlas.onerror=()=>loadFail16('Missing valley.webp. Open the fully extracted game folder.');
function prefix(g){return g.realm?'thornmere.5.realm.':g.battle?'thornmere.3.skirmish.':'thornmere.3.'}
function restoreRealm(){
 try{
 const data=JSON.parse(localStorage.getItem('thornmere.5.realm.auto'));
 if(data?.realm&&data.schema===3){enter(data);if(!data.realm.ready)openModal('menu');return}
 }catch(_){}
 beginShire(1)
}
function beginShire(level,founding=true,requestedSeed){
 const g=startShire(0,level);if(typeof newMapSeed22==='function')newMapSeed22(g,requestedSeed);enter(founding?foundEstate14(g):g);save('auto');save('spring');note(founding?'Found a fief · build homes and secure food before the next arrivals.':'Build a cottage, then sign your writ in Realm.')
}
function assizeModal(){
 let r=s.realm,p=province(r.i),final=r.finished,depart=r.seals===9;
 let title=final?'The hundredth crown':depart?'Charter of '+p.name:'A year sealed';
 let html='<small>'+p.name+' · '+r.seals+' / 9 years</small><h2>'+title+'</h2>';
 if(final){
  let wins=r.history.reduce((n,h)=>n+h.wins,0);
  html+='<p>All one hundred shires have sworn the river oath. Your dynasty held the roads for '+r.days.toLocaleString()+' days and won '+wins+' battles. The last toll gate falls. The river is free.</p>';
 }else if(depart){
  let next=province(r.i+1);html+='<p>Your borough has earned its freedom. Ride to '+next.name+' with your traditions, renown and unspent seals. There you will raise a new settlement.</p><small>'+next.land+'</small><p>'+lands[next.biome][1]+'</p>'
 }else html+='<p>Your council accepts this year’s writ. The town, soldiers and stores remain under your command. A new commission awaits.</p>';
 html+='<p>'+r.score+' renown · '+r.points+' spare seals · '+r.history.length+' / 100 charters</p>';
 return html+(final?btn('See the royal record','review',false,'primary')+btn('New campaign','new',false,'primary'):btn(depart?'Ride to '+province(r.i+1).name:'Begin the next year','advance',false,'primary'))+btn('Save this milestone','milestone',false,'primary')
}

atlas.src='valley.webp?v=2';

function downloadCampaign(){
 let a=document.createElement('a'),url=URL.createObjectURL(new Blob([pack(s)],{type:'application/json'}));
 a.download='Thornmere-'+province(s.realm.i).name+'-day-'+s.day+'.json';a.href=url;
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
let backupGame=null;
el('backup').onchange=async e=>{
 let file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>2000000)throw Error();
  backupGame=unpack(await file.text());openModal('import')
 }catch(_){backupGame=null;openModal('badfile')}
};
