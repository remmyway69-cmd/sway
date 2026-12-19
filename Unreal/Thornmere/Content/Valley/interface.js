const el=id=>document.getElementById(id),icon=name=>'<i data-icon="'+name+'"></i>';
const icons={
 stonewall:'M2 29V8H10V3H15V8H20V3H25V8H30V29ZM2 15H30M2 22H30M11 8V15M20 15V22M11 22V29',
 stakes:'M3 29L28 5L24 19L9 29ZM29 29L4 5L9 19L24 29ZM2 20H30',
 ballista:'M5 28H27M10 28L14 13M22 28L18 13M3 9Q16 21 29 9L16 13ZM16 4V18M12 9L16 4L20 9',
 well:'M3 28H29V21Q16 15 3 21ZM5 18V10M27 18V10M1 10L16 2L31 10ZM16 10V21M12 18H20V25H12Z',
 inn:'M4 29V11L16 3L28 11V29ZM12 29V19H20V29M7 14H12V17H7ZM20 14H25V17H20ZM28 13L31 19V24H25V19Z',
 workshop:'M3 26H29M4 17V26M28 17V26M3 17L16 4L29 17ZM10 25L23 11M18 11L23 7L28 12L24 17',
 keep:'M4 28V7H9V12H13V7H19V12H23V7H28V28ZM12 28V22A4 4 0 0 1 20 22V28M8 16V19M24 16V19',
 tilt:'M3 21L16 14L29 21L16 28ZM3 14L16 7L29 14M16 3V11',
 left:'M11 4L4 10L11 16M5 10H17C30 10 30 26 17 26H10',
 right:'M21 4L28 10L21 16M27 10H15C2 10 2 26 15 26H22',
 view:'M3 11V5H10M22 5H29V11M3 21V27H10M22 27H29V21M7 16Q16 6 25 16Q16 26 7 16ZM19 16A3 3 0 1 1 13 16A3 3 0 1 1 19 16Z',
 wall:'M3 28V9L7 3L11 9L15.5 3L20 9L24 3L28 9V28ZM11 9V28M20 9V28M3 13H28M3 23H28',
 gate:'M3 28V7L7 3L11 7V27M21 27V7L25 3L29 7V28M3 9H29M11 16Q16 10 21 16M6 28H2M20 28H30M7 12V24M25 12V24',
 bell:'M4 23Q9 19 9 13C9 2 23 2 23 13Q23 19 28 23ZM12 24Q16 32 20 24M13 5Q16 -1 19 5M10 18H22M5 9L3 7M27 9L29 7',
 keg:'M8 9Q16 5 24 9Q29 18 24 27Q16 31 8 27Q3 18 8 9ZM8 10Q16 13 24 10M6 14H26M6 23H26M12 15V22M20 15V22M16 7Q18 1 23 4M27 3L30 2M27 5L29 6',
 flag:'M6 29V4C14 0 18 9 27 4V18C18 23 14 14 6 18M3 29H9',
 wood:'M5 19L19 6L25 11L11 25Z M4 19L3 24L9 29L14 26 M11 23L23 13L29 18L17 29L11 24 M8 17L13 22 M19 17L24 22',
 stone:'M3 23L7 12L16 9L21 15L27 14L30 23L22 28L11 27Z M7 12L13 19L21 15L18 26 M13 19L11 27 M21 15L26 22L18 26',
 grain:'M6 29L24 5 M10 23Q3 22 6 14Q12 16 10 23 M15 17Q8 14 12 8Q17 11 15 17 M20 10Q16 4 25 2L24 8Z M12 22Q18 18 22 23Q16 28 12 22 M18 15Q24 11 28 15Q24 20 18 15',
 food:'M3 17Q4 7 18 6Q28 5 29 15Q31 23 17 26Q4 29 3 17Z M10 9L15 15 M16 7L21 12 M22 7L26 11 M4 21Q18 25 29 15',
 iron:'M3 19L8 12L21 6L28 11L29 20L11 28L3 25Z M8 12L15 16L28 11 M15 16L11 28 M4 19L13 22',
 gear:'M6 26L23 9 M19 6L28 3L25 12L19 13L18 9Z M5 18L14 27 M5 4L12 8L25 26 M7 11L13 5 M18 26L26 18',
 coal:'M3 20L8 7L18 4L29 13L27 25L13 29L3 25ZM8 7L13 17L29 13M13 17L13 29',
 goldore:'M3 21L8 8L21 4L30 16L25 27L12 28ZM8 8L16 17L30 16M16 17L12 28M15 8L19 12L24 9M20 20L24 23L26 18',
 gold:'M4 12Q4 6 15 6Q25 6 25 12Q25 18 15 18Q4 18 4 12 M4 12L4 22Q10 29 24 24L25 12 M4 17Q10 24 25 18 M11 12L15 9L18 12L15 15Z',
 folk:'M6 27Q5 18 15 17Q25 17 24 27Z M15 15A5 5 0 1 0 14.9 15 M3 22Q1 16 7 15 M25 14Q31 16 29 23 M6 12Q1 9 7 6 M24 5Q30 7 25 12',
 mood:'M16 28L5 17Q-2 8 7 5Q12 3 16 9Q20 3 26 5Q34 9 27 17Z M6 11Q7 8 10 9',
 build:'M6 29L15 13 M12 10L17 3L28 9L24 16L13 10 M4 5L11 11L7 16L2 11 M11 14L25 29 M8 23L13 26',
 ledger:'M3 9L16 3L29 9L29 25L16 30L3 24Z M3 9L16 15L29 9 M16 15L16 30 M10 6L23 12L23 19 M7 16L12 18 M7 20L12 22',
 council:'M3 8L10 15L16 4L22 15L29 8L26 23L6 23Z M6 27L26 27 M16 14L19 17L16 20L13 17Z',
 army:'M16 2L27 6V16Q26 25 16 30Q6 25 5 16V6Z M16 6V26 M8 12H24 M8 16L12 20 M24 16L20 20',
 chronicle:'M16 8Q11 4 3 5L3 25Q11 24 16 28Q22 24 29 25V5Q21 4 16 8V28 M7 11L12 12 M7 16L12 17 M20 12L25 11 M20 17L25 16',
 help:'M16 29A13 13 0 1 0 15.9 29 M10 12C11 4 24 6 21 13Q20 15 16 17L16 19 M16 23L16 24',
 menu:'M5 8H27 M5 16H27 M5 24H27',
 sun:'M16 24A8 8 0 1 0 15.9 24 M16 1V5 M16 27V31 M1 16H5 M27 16H31 M5 5L8 8 M24 24L27 27 M5 27L8 24 M24 8L27 5',
 rain:'M6 20Q-1 15 6 10Q10 0 20 5Q25 6 25 12Q34 15 26 20Z M10 23L7 29 M18 23L15 29 M25 23L22 29',
 snow:'M16 1V31 M3 8L29 24 M3 24L29 8 M12 4L16 8L20 4 M12 28L16 24L20 28 M4 13L9 12L9 6 M23 26V20L29 19 M3 19L9 20L9 26 M23 6V12L29 13'
};
function ink(root=document){
 root.querySelectorAll('i[data-icon]:empty').forEach(i=>{
 const k=i.dataset.icon,c=off(96,96),g=c.getContext('2d');g.scale(3,3);g.lineWidth=1.65;g.lineJoin='round';g.lineCap='round';
 let p=new Path2D(icons[k]);if(['wood','stone','food','iron','gold','coal','goldore','mood','army','ledger','snow','rain'].includes(k)){
 g.fillStyle=({wood:'#925832',stone:'#98978c',food:'#b27535',iron:'#75858b',gold:'#bb8325',coal:'#353e40',goldore:'#81704a',mood:'#a74e38',army:'#7c3022',ledger:'#795835',snow:'#d9e0e5',rain:'#44667a'})[k];g.fill(p)}
 g.strokeStyle=({wood:'#efbc83',stone:'#d0cbb8',iron:'#bdc7cc',coal:'#bac5c1',goldore:'#e9c46c',grain:'#dec354',mood:'#ea9073',rain:'#b6cddd',snow:'#dfebf5'})[k]||'#eac57b';g.stroke(p);i.append(c)
 })
}
function crest(){
 if(typeof identityFor13==='function'&&identityFor13()){drawCrest13(el('crest'),identityFor13());return}
 let g=el('crest').getContext('2d');g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,72,86);
 let p=new Path2D('M6 6H66V50Q65 67 36 81Q7 67 6 50Z');let bg=g.createLinearGradient(4,6,68,43);bg.addColorStop(0,'#ac4632');bg.addColorStop(1,'#572322');g.fillStyle=bg;g.fill(p);g.strokeStyle='#d6ad61';g.lineWidth=2;g.stroke(p);g.lineWidth=.8;g.stroke(new Path2D('M10 10H62V48Q60 64 36 75Q12 64 10 48Z'));
 g.strokeStyle=g.fillStyle='#ffdc8e';g.lineWidth=2.1;g.lineCap='round';g.lineJoin='round';
 for(let d of [-1,1]){g.save();g.translate(36,0);g.scale(d,1);g.stroke(new Path2D('M2 40Q4 35 12 32Q20 29 20 17 M11 32Q14 26 11 21 M5 36L5 28 M19 26L24 22'));g.fill(new Path2D('M6 41L18 37L13 44L6 46Z'));g.restore()}
 g.fill(new Path2D('M27 40L36 36L45 40L40 54L39 61L33 61L32 54Z'));g.fillStyle='#6a3625';g.fill(new Path2D('M30 44L34 45L34 48Z M42 44L38 45L38 48Z M34 57H38L36 60Z'));g.fillStyle='#e1b264';g.fill(new Path2D('M36 12L39 17L36 22L33 17Z'))
}
icons.raids='M5 29V8L15 4L15 19L5 16M18 25L28 15M24 11L31 8L29 16L24 13M16 21L22 27M15 28L17 30';
icons.realm='M3 8L11 4L21 8L29 4V24L21 28L11 24L3 28Z M11 4V24 M21 8V28 M15 12L18 19L14 18Z';
const stockLabels={folk:'People',mood:'Loyalty',...resources};
let buildTab='town',musterSeat12=0;
const navs={realm:'Realm',build:'Build',ledger:'Stores',council:'Council',army:'Muster',raids:'Outposts',chronicle:'Chronicle',help:'Guide'};
const controls={realm:'R',build:'B',ledger:'I',army:'M',raids:'G',council:'C',help:'?',chronicle:'J'};
function btn(label,key,active=false,cls=''){return '<button data-cmd="'+key+'" class="act '+(active?'active ':'')+cls+'">'+label+'</button>'}
function thumb(i){if(i>=19)return '<div class="thumb" style="background:none;display:grid;place-items:center">'+icon(['well','inn','workshop','army'][i-19])+'</div>';if(pieces.length)return '<div class="thumb" style="background:none"><canvas width="116" height="106" data-model="'+i+'"></canvas></div>';return '<div class="thumb" style="background-position:'+(-i%5*96-19)+'px '+(-Math.floor(i/5)*96-17)+'px"></div>'}
const txt=(a,b='')=>'<div class="txt">'+a+(b?'<div class="desc">'+b+'</div>':'')+'</div>',section=t=>'<small class="divider">'+t+'</small>';
const changeText=n=>n>0?'+'+n:''+n;
function initUI(){
 crest();
 el('res').innerHTML=['folk','mood',...Object.keys(resources)].map(k=>'<button data-cmd="'+(k==='folk'||k==='mood'?'council':'ledger')+'" data-stock="'+k+'">'+icon(k)+'<span id="v'+k+'"></span><small>'+stockLabels[k]+'</small></button>').join('');
 el('res').querySelectorAll('[data-stock]').forEach(b=>b.setAttribute('aria-label',resources[b.dataset.stock]||(b.dataset.stock==='folk'?'Population':'Loyalty')));
 el('dock').innerHTML=Object.entries(navs).map(([k,title])=>'<button data-cmd="'+k+'" title="'+title+' ('+controls[k]+')">'+icon(k)+'<span>'+title+'</span><kbd>'+controls[k]+'</kbd>'+(k==='council'?'<b id="request"></b>':k==='realm'?'<b id="notice"></b>':'')+'</button>').join('');
 el('time').innerHTML='<small id="tempo"></small><button class="pause" title="Pause / resume (Space)" data-cmd="pause"></button>'+[1,2,4].map(v=>'<button data-cmd="speed:'+v+'">'+v+'×</button>').join('')+'<button title="Save, load and settings (Esc)" class="gear" data-cmd="menu">'+icon('menu')+'</button>';ink()
}
let latest='',timer,ledgerMode='physical',sortBy='name';
function note(msg){el('note').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>el('note').textContent='',3600)}
function showStock(k){
 let text=k==='folk'?'Population '+s.pop+' / '+beds(s)+' beds · '+spare(s)+' workers free':k==='mood'?'Loyalty · '+s.mood+'% · New households arrive at 60%':resources[k]+' · '+s.inv[k]+(k!=='gold'?' / '+cap(s):'')+' · Last day '+changeText(s.delta[k]||0);el('tip').textContent=text
}
function refresh(force=false){
 if(s.inventory19&&typeof inventory19!=='undefined'&&(typeof netGuest!=='function'||!netGuest()))inventory19.sync(s);
 for(let k in resources)el('v'+k).textContent=s.inv[k]??0;el('vfolk').textContent=s.pop;el('vmood').textContent=s.mood+'%';
 el('rank').textContent=s.pop>=60?'Chartered town':s.pop>=45?'Market borough':'Village of the ford';
 el('when').innerHTML=seasons[season(s)]+' · Day '+((s.day-1)%10+1)+'<small>Year '+year(s)+' &nbsp; '+s.weather+'</small>';
 let ic=s.weather==='Clear'?'sun':season(s)===3?'snow':'rain',i=el('calendar').querySelector('i');if(i.dataset.icon!==ic){i.dataset.icon=ic;i.innerHTML='';ink(el('calendar'))}
 let raidsButton=el('dock').querySelector('[data-cmd=raids]');if(raidsButton)raidsButton.hidden=!!s.battle;
 el('notice').hidden=!s.realm||s.realm.event<0&&(s.realm.signed||!commission(s).done);
 if(s.battle)el('rank').textContent='The Bell Siege';
 if(s.realm)el('rank').textContent='Shire '+(s.realm.i+1)+' · '+province(s.realm.i).name;
 el('request').hidden=s.pet<0;
 el('tempo').textContent=paused?'Paused':speed+'× speed';
 el('time').querySelector('.pause').textContent=paused?'▶':'Ⅱ';
 el('time').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.cmd===(paused?'pause':'speed:'+speed)));
 el('dock').querySelectorAll('button').forEach(b=>b.classList.toggle('on',panel===b.dataset.cmd));
 el('danger').hidden=!s.foes.length;el('danger').textContent='⚔   '+s.foes.reduce((n,b)=>n+b.n,0)+' raiders  ·  Show battle';
 el('mission').hidden=!!panel||exploring;
 let a=tasks[s.stage];if(s.realm)el('mission').innerHTML=realmSummary();else if(s.battle)el('mission').innerHTML=siegeSummary();else el('mission').innerHTML='<small>'+(a?'Charter · '+(s.stage+1)+' / 6':'Charter sealed')+'</small><h3>'+(a?a[0]:'Lord of Thornmere')+'</h3><p>'+(a?a[1]:'Your people are free. Continue your reign.')+'</p><button data-cmd="'+(['build','build','build','army','council','chronicle'][s.stage]||'chronicle')+'">'+(['Open building plans','Open building plans','Open building plans','Raise troops','Hear petitions','Open chronicle'][s.stage]||'View honours')+'  →</button>';
 if(!s.battle&&s.foes.length)el('mission').insertAdjacentHTML('beforeend',threatReport()+'<button class="buildNow" data-cmd="fortify">Fortify the town →</button>');
 if(!s.battle&&typeof raidCamps==='function'){
  const places=raidCamps(s),done=places.filter(c=>c.state==='captured').length,active=places.filter(c=>c.state==='march'||c.state==='siege').length;
  el('mission').insertAdjacentHTML('beforeend','<button class="raidShortcut" data-cmd="raids">'+icon('raids')+'<span><strong>Raider outposts</strong><small>'+done+' / '+places.length+' reclaimed'+(active?' · '+active+' expedition'+(active===1?'':'s'):'')+'</small></span><span>↗</span></button>');
 }
 ink(el('mission'));updateSiegeHUD();
 if(force||latest!==s.log[0].t){if(latest!==s.log[0].t&&!force)note(s.log[0].t);latest=s.log[0].t}
 drawPanel()
}
function threatReport(){
 const ids=[...new Set(s.foes.map(u=>u.front).filter(i=>Number.isInteger(i)&&i>=0&&i<4))];
 return '<div class="threat"><div class="reportLine"><span>High hall</span><span id="integrity"></span></div>'+
  '<div class="meter"><div id="hallMeter"></div></div>'+
  (ids.length?'<div class="fronts">'+ids.map(i=>'<div>'+icon('flag')+'<span>'+bearings[i]+'</span><strong id="front'+i+'"></strong></div>').join('')+'</div>':'')+'</div>'
}
function siegeSummary(){
 let orders=!s.clock?'Drag a palisade across a road. Place a bell near powder casks. Ring it to draw raiders into the blast.':'Watch every approach. Click a built bell to lure raiders. Keep your troops away from lit casks.';
 return '<small>Siege orders</small><h3>Hold the high hall</h3>'+threatReport()+'<p>'+orders+'</p>'+
  '<div class="siegeOrders"><button data-cmd="fortify">'+icon('wall')+' Fortify</button><button data-cmd="army">'+icon('army')+' Muster</button></div>'+
  (paused?'<button class="begin" data-cmd="pause">'+(s.clock?'Resume':'Begin siege')+' <kbd>Space</kbd></button>':'')
}
function updateSiegeHUD(){
 const hall=el('integrity');if(!hall)return;
 const condition=s.hall+'%';
 if(hall.textContent!==condition){
  hall.textContent=condition;el('hallMeter').style.width=condition;
  el('hallMeter').classList.toggle('wounded',s.hall<50)
 }
 for(let i=0;i<4;i++){
  const total=el('front'+i);if(!total)continue;
  let n=0;for(const a of s.foes)if(a.front===i)n+=a.n;
  if(total.textContent!==String(n)){
   total.textContent=n;total.parentNode.classList.toggle('quiet',!n)
  }
 }
}
function fortPlans(){
 let html=(typeof layoutTools14==='function'?layoutTools14('fort'):'')+'<p>Drag to connect palisades, ramparts and stakes. Gates span the direction you drag; click to place a single defence. Right-click to cancel.</p>';
 if(['wall','gate','stonewall','stakes','ballista'].includes(buildKey))html+=btn('Rotate plan  <kbd>Z</kbd>','rotate',false,'turnPlan');
 for(const [k,d] of Object.entries(works)){
  html+='<button class="row fort '+(buildKey===k?'chosen':'')+'" data-cmd="place:'+k+'">'+icon(k)+
   txt(d.name+'<em>'+d.time+' s</em>','<span class="'+(can(s,d.price)?'goal':'bad')+'">'+costs(d.price)+'</span><br>'+d.desc)+'</button>'
 }
 return html+'<p class="caution">A blast can ignite nearby casks and damage your own walls and troops.</p>'
}
function drawPanel(){
 const p=el('panel');p.hidden=!panel;if(!panel)return;
 let title=navs[panel],html='',subtitle='Thornmere',y=p.scrollTop;
 p.classList.toggle('raidsPanel',panel==='raids');
 const row=(a,b,c='')=>'<div class="row">'+a+txt(b,c)+'</div>';
 if(panel==='realm'){subtitle=s.realm?'Shire '+(s.realm.i+1)+' / 100 · Year '+Math.min(9,s.realm.seals+1)+' / 9':'Dynasty campaign';title=s.realm?province(s.realm.i).name:'Realm';html=realmPanel()}
 if(panel==='raids'){
  title='Raider outposts';subtitle='Campaign map · '+districts.length+' districts';
  html=raidPanel()
 }
 if(panel==='build'){
 subtitle=spare(s)+' free workers';title='Building plans';
 html='<div class="tabs">'+btn('Town','buildTab:town',buildTab==='town')+btn('Defences','buildTab:forts',buildTab==='forts')+btn('Roads','buildTab:roads',buildTab==='roads')+'</div>';
 if(buildTab==='forts')html+=fortPlans();
 else if(buildTab==='roads'&&typeof roadOptions12==='function')html+=roadOptions12(s,buildKey);
 else{
 html+='<div class="actions plotTools13">'+btn('Rotate '+plotRot13*90+'° · Z','rotate')+btn(multiPlot13?'Multi-build ON · L':'Multi-build OFF · L','multiPlot13',multiPlot13)+'</div><p>'+(multiPlot13?'Choose a plan and drag to queue a rectangular group of up to 16 buildings.':'Choose a plan, then click open land. Rotate with Z. Hold Shift to repeat.')+' Right-click to cancel.</p>';
 for(let [k,[n,i,w,c,d]] of Object.entries(plans))if(k!=='hall')html+='<button class="row '+(buildKey===k?'chosen':'')+'" data-cmd="place:'+k+'">'+thumb(i)+txt(n,'<span class="'+(can(s,c)?'goal':'bad')+'">'+costs(c)+'</span><br>'+d+(w?' · '+w+(w===1?' worker':' workers'):''))+'</button>'
 }}
 if(panel==='plot'){
 let b=s.sites.find(a=>a.id===plotID);if(!b){panel='';p.hidden=true;return}
 let [n,i,w,c,d]=plans[b.k];title=n;subtitle=b.build?'Construction':b.k==='hall'?'Hall · '+s.hall+'% integrity':'Tier '+b.lv;
 html=row(thumb(b.skin),b.build?b.build.toFixed(1)+' s remaining':w?b.staff+' / '+w+' workers':b.k==='home'?b.lv*6+' beds':'Seat of the council',d);
 if(b.k==='towncentre'){const info=townCentreInfo12(s,b.id);html+=section(info.label)+'<p>'+info.soldiers+' / '+info.soldierCap+' soldiers · '+info.count+' / '+info.cap+' companies'+(info.status?'<br>'+info.status:'')+'</p>'+btn('Recruit here','musterSeat12:'+b.id,false,'primary')}
 if(b.k==='hall')html+=btn('Repair 35%  ·  8 stone','repair',false,'primary')+btn('Open council','council',false,'primary');
 else if(b.breaking)html+='<p>Dismantling · '+b.breaking.toFixed(1)+' s remaining</p>';
 else if(!b.build){if(w)html+=btn(b.open?'Release staff':'Resume work','toggle:'+b.id,false,'primary');if(typeof buildingUpgradeQuote==='function'){const q=buildingUpgradeQuote(s,b);html+=section(buildingTierName(b.k,b.lv))+'<p>'+buildingTierBenefit(b)+'</p>';if(q.price)html+=btn('Upgrade to '+q.name+' · '+costs(q.price),'upgrade',false,'primary')+'<p>'+q.benefit+(q.error?'<br><span class="bad">'+q.error+'</span>':'')+'</p>'}else if(b.lv<2)html+=btn('Upgrade · 14 wood, 8 stone, 12 crowns','upgrade',false,'primary');
 if(b.k==='towncentre'&&s.army.some(a=>a.centre===b.id))html+='<p>Companies remain pledged here; this seat cannot be dismantled.</p>';else html+=btn('Dismantle · recover half the timber','remove',false,'primary')}
 if(typeof orePanel22==='function')html+=orePanel22(s,b);
 if(b.k==='wood'&&typeof forestryPanel22==='function')html+=forestryPanel22(s,b);
 if(typeof ecologyFarm22==='function'&&b.k==='farm'&&!b.build){const f=ecologyFarm22(s,b);html+=section('Crop & soil')+row('Soil moisture',f.moisture+'% · '+(f.moisture<32?'dry':f.moisture>84?'waterlogged':'healthy'))+row('Crop health',f.health+'%')+row('Groundwater',f.water+'% · cell '+(f.cell+1))+row('Last harvest',f.yield+' grain')+row('Irrigation',f.irrigation+' water yesterday')+'<p class="desc">'+(f.season===3?'Winter dormancy. Snowmelt recharges the soil.':f.irrigation?'Linked wells supplied this farm.':'Place a staffed well within 440 paces to irrigate during dry weather.')+'</p>'}
 if(typeof ecologyWell22==='function'&&b.k==='well'&&!b.build){const f=ecologyWell22(s,b);html+=section('Underground network')+row('Shared aquifer',f.water+'% · cell '+(f.cell+1))+row('Daily pump',f.supply+' available · '+f.delivered+' delivered')+'<p class="desc">Connected aquifer cells exchange water each day. Nearby farms share finite well capacity; excess pumping lowers the water table. Blue lines mark possible irrigation links.</p>'}
 if(typeof inventoryStorePanel19==='function')html+=inventoryStorePanel19(s,b);
 if(!b.staff&&(b.open&&w||b.build))html+='<p>Needs labour. Release workers in Stores.</p>'
 }
 if(panel==='ledger'){
 subtitle=spare(s)+' free workers · '+cap(s)+' capacity per good';title='Estate ledger';
 html='<div class="actions">'+btn('Stockpiles','view:physical',ledgerMode==='physical')+btn('Trade','view:trade',ledgerMode==='trade')+btn('Workplaces','view:work',ledgerMode==='work')+btn('Treasury','view:treasury',ledgerMode==='treasury')+'</div>';
 if(ledgerMode==='physical'&&typeof inventoryLedger19==='function'){html+=inventoryLedger19(s)}else if(ledgerMode==='treasury'){html+=typeof economyPanel15==='function'?economyPanel15(s):'';}else if(ledgerMode==='work'){
 html+='<p>Close a workplace to free its staff. Earlier sites have priority.</p>';
 for(let b of s.sites)if(plans[b.k][2])html+='<div class="row">'+txt(plans[b.k][0],b.build?'Building':b.staff+' / '+plans[b.k][2]+' assigned')+btn('Find','find:'+b.id)+(b.build?'':btn(b.open?'Close':'Staff','toggle:'+b.id))+'</div>'
 }else{
 html+='<p>Trade five units at a time for crowns. Daily change appears beside each stock.</p>'+btn('Sort by '+(sortBy==='name'?'stock':'name'),'sort');
 for(let k of Object.keys(resources).filter(k=>k!=='gold').sort((a,b)=>sortBy==='name'?resources[a].localeCompare(resources[b]):s.inv[b]-s.inv[a]))html+='<div class="row">'+icon(k)+txt(resources[k]+' '+s.inv[k],changeText(s.delta[k]||0)+' last day')+btn('Buy '+price(s,k),'buy:'+k)+btn('Sell '+Math.floor(price(s,k)*.65),'sell:'+k)+'</div>';
 html+=section('Standing orders')+'<p>At dawn, trade one lot of five if the market has staff and the order can be filled.</p>'+btn('Buy food below 45 '+(s.book.food?'✓':''),'order:food',s.book.food)+' '+btn('Sell wood over 75 '+(s.book.wood?'✓':''),'order:wood',s.book.wood);
 html+='<p>Next meal · '+(Math.ceil(s.pop*[.16,.24,.31][s.ration])+s.army.length)+' food. Fuel · '+Math.ceil(s.pop/(season(s)===3?7:30))+' timber.</p>'
 }}
 if(panel==='council'){
 title='The high council';subtitle='Loyalty '+s.mood+'% · '+s.pop+' of '+beds(s)+' beds';
 html+=section('Estate loyalty') + ['Tenants','Guilds','Retainers'].map((n,i)=>'<div class="row">'+txt(n+' · '+s.estates[i]+'%', ['Beds, food and fuel · low loyalty costs 3 grain','Trade and tax · low loyalty costs 5 crowns','Hall and pay · low loyalty costs 6 courage'][i])+'</div>').join('')+'<p>Penalties apply below 35%.</p>';
 for(let [k,labels] of [['tax',['None','Tithe','Levy']],['ration',['Lean','Fair','Feast']]])html+=section(k==='tax'?'Taxes':'Rations')+'<div class="actions">'+labels.map((n,j)=>btn(n,k+':'+j,s[k]===j)).join('')+'</div>';
 html+='<p>A levy hurts loyalty. A feast costs food. At 60 loyalty, newcomers seek vacant homes as supplies and security permit. Town centre tiers attract larger families.</p>'+section('Petition');
 if(s.pet>=0){let [n,m,...opts]=petitions[s.pet];html+='<h3>'+n+'</h3><p>“'+m+'”</p>'+opts.map(([name,c,g],i)=>btn(name+'<br><span class="desc">'+Object.entries(g).map(([k,v])=>changeText(v)+' '+(resources[k]||k)).join(' · ')+'</span>','reply:'+i,false,'primary')).join('')}
 else if(!s.battle)html+='<p>The next delegation arrives on day '+(7+Math.floor((s.day-1)/6)*6)+'.</p>';
 if(s.reply)html+=section('Previous decision')+'<p>'+s.reply+'</p>'
 }
 if(panel==='contracts15'){title='The frontier council';subtitle='Five-minute commissions';html=typeof eventsPanel15==='function'?eventsPanel15(s):'';}
 if(panel==='reliquary15'){title='War reliquary';subtitle='Army heirlooms';html=typeof relicPanel15==='function'?relicPanel15(s):'';}
 if(panel==='army'){
 subtitle=s.hall+'% hall · '+s.loss+' fallen';title='Muster the levy';
 html='<p>Select a company, then right-click or Shift-click to march. Choose a recruiting seat below.</p>';
 if(typeof townCentreInfo12==='function'){if(musterSeat12&&!s.sites.some(b=>b.id===musterSeat12&&b.k==='towncentre'))musterSeat12=0;const seats=[0,...townCentreSites12(s).map(b=>b.id)];html+=section('Recruiting seats · '+(seats.length-1)+' / 4 expansions')+'<div class="seat-select12">'+seats.map(id=>{const i=townCentreInfo12(s,id);return btn(i.label+'<br>'+i.soldiers+' / '+i.soldierCap+' soldiers','musterSeat12:'+id,musterSeat12===id)}).join('')+'</div>';const info=townCentreInfo12(s,musterSeat12);html+='<p>'+info.label+' · '+info.count+' / '+info.cap+' companies<br>'+costs(info.price)+' per company'+(info.status?'<br><span class="bad">'+info.status+'</span>':'')+'</p>'}
 const seatLabel15=new Map((typeof townCentreSites12==='function'?townCentreSites12(s):[]).map((b,i)=>[b.id,'Town centre '+(i+1)]));
 const banners=s.army.map(b=>'<button data-cmd="select:'+b.id+'" class="row '+(unitID===b.id?'chosen':'')+'">'+icon('army')+txt(b.type+' · '+b.n+' soldiers'+(b.veteran?' · Veteran '+b.veteran:''),b.stance+' · Courage '+Math.ceil(b.grit)+'%'+(b.centre&&typeof townCentreInfo12==='function'?' · '+seatLabel15.get(b.centre):''))+' →</button>').join('');
 if(unitID)html+=section('Formation')+'<div class="actions">'+['Ranks','Line','Square'].map(n=>btn(n,'shape:'+n,(s.army.find(a=>a.id===unitID)?.shape||'Ranks')===n)).join('')+'</div><p>Line hits harder but risks arrows. Square resists flanking at the cost of speed and damage.</p><div class="actions">'+['Hold','Guard','Advance','Follow','Protect'].map(n=>btn(n,'stance:'+n,s.army.find(o=>o.id===unitID)?.stance===n)).join('')+'</div><p>Hold position for defence. Guard pursues nearby foes. Advance pursues up to 540 paces. Follow stays close to your lord. Protect intercepts threats in a moving screen. March orders cancel the escort.</p>'+btn('Reinforce 5 · 5 arms, 8 crowns','refill');
 if(s.realm?.field&&unitID)html+=btn('Send to field marker','dispatch',false,'primary');
 html+=(typeof armyBatchPanel15==='function'?armyBatchPanel15(s,musterSeat12):'<div class="actions">'+['Pikes','Bows','Axes'].map(t=>btn('+ '+t,'raise:'+t+(musterSeat12?'@'+musterSeat12:''))).join('')+'</div>');
 if(!s.battle)html+=btn('War reliquary · equipment','reliquary15',false,'primary');
 if(typeof inventoryArmyPanel19==='function')html+=inventoryArmyPanel19(s,s.army.find(a=>a.id===unitID));
 html+=section('Companies · '+s.army.reduce((n,a)=>n+a.n,0)+' soldiers')+banners;
 if(typeof combatPanel17==='function')html+=combatPanel17(s,s.army.find(a=>a.id===unitID));
 html+=btn('Repair hall · 8 stone','repair')+section('Scouts')+'<p>'+(s.foes.length?'Enemy banners in the valley.':s.level?'Next raid on day '+((Math.floor(s.day/raidPeriod(s))+1)*raidPeriod(s))+'.':'No scheduled raids.')+'</p>';
 if(!s.foes.length&&!s.battle)html+=btn('Call a raid early','call');
 if(s.realm)html+=fieldPanel();
 if(!s.battle)html+=btn('Lead an expedition · G','raids',false,'primary')
 }
 if(panel==='chronicle'){
 subtitle='Year '+year(s)+' · Total days '+s.day;html=section('Honours')+'<p>'+(s.awards.join(' · ')||'Complete a charter task to earn your first honour.')+'</p>'+section('Charter');
 tasks.forEach(([n,d,,g],j)=>html+=row('',(s.stage>j?'✓ ':'')+n,d+' Reward · '+costs(g)));
 if(!s.battle)html+=btn('Five-minute frontier commissions','contracts15',false,'primary')+btn('War reliquary','reliquary15',false,'primary');if(typeof progressPanel12==='function')html+=progressPanel12(s);html+=section('Town record');for(let l of s.log.slice(0,15))html+=row('','Day '+l.d,l.t)
 }
 if(panel==='help'){
 title='Lord’s handbook';html='<p>Click Build, choose a cottage and place it on open ground. Build a granary, a smithy and a garrison. Scout the approaches to your hall.</p>';
 for(let [a,b] of [['3D camera','Hold the middle mouse button and drag to orbit and tilt, or use [ and ] to rotate. Tap V for three camera angles. H hides or restores the interface.'],['Follow · N','Follow a nearby villager, or Alt-click an individual. Esc releases the camera.'],['Heraldry · Y','Choose one of four player armor designs, on foot or mounted.'],['Co-op','Open Co-op, host a realm, and send the invitation through Discord. Paste back each guest’s answer. The host owns the shared save.'],['PvP','Open PvP to host a private two-player Rival Estates match or practice against AI. Rivalry is a separate seasonal strategy game with independent economies and campaign saves.'],['US clock','The real daytime uses your selected continental US time zone (Eastern by default). Click the clock to switch to always-day, or Zone to change time zones.'],['NPC work orders','Follow or click a resident to inspect them, talk, and assign a new workplace.'],['Defences · B','Choose Defences in Build. Drag palisades, stone ramparts or stake barriers, or place a gate or ballista. Use Z to rotate the plan. Select a finished gate to open it.'],['Town centres','Build up to four extra town centres near settlements or secured frontier locations. Each adds 36 beds and, when staffed, storage and 9 companies of 24 soldiers. Choose the seat in Muster.'],['Roads · B','Open Build → Roads. Drag dirt tracks or paved roads between settlements. Pave an existing track by clicking it. Free workers construct the roads, which improve travel and trade.'],['Bell and powder','A bell lures raiders for 12 seconds. Casks catch fire near a raider or another explosion. Keep clear of the blast.'],['Explore · F','Walk with WASD, run with Shift, jump with Space and mount with Q. P pauses. Return with F or right-click.'],['Weapons · T','Choose your weapon with T; X strikes the nearest target and click the ground to aim. E searches a nearby chest. Actions on foot dismount you.'],['Outposts · G','Find camps across the world map. Choose a levy company and march. Defeat its defenders, secure the camp and earn supplies. Captured camps unlock local expansion.'],['Travel · Tab','Discover 38 waystations and cave mouths. Choose a map diamond, then press E at a waystation to claim its supplies and open a building area. Use bridges at the river.'],['Sound','Click or press a key to start sound. Use the music button or change volume in the Esc menu.'],['Pan / zoom','Drag or WASD · wheel to zoom · Home to return'],['Time','Space toggles pause · 1 / 2 / 4 change speed. Pause allows orders.'],['Dynasty','R opens Realm. Sign one writ each year. Use Pacts to send convoys, then Legacy to train lasting skills. The ninth year requires your local charter.'],['Panels','R realm · B build · I stores · C council · M muster · G outposts · J chronicle · Esc back or menu'],['Save','F5 quick save · use Menu to restore or change difficulty'],['Survive','Every 10 days the season changes. Store grain before winter. Staff mills and keep timber for heating.'],['Battle','Click a friendly banner then right-click a destination. In Muster choose Follow or Protect to escort the lord. Use pikes to hold a lane with bows in support.'],['Wildlife · K','Explore near wildlife or a riverbank. Hunt with a bow, harvest fallen game, and fish on the bank. Order residents to hunt or fish in the NPC inspector.'],['Campaign','Complete six charter goals. Your reign ends if the hall falls, loyalty collapses or population drops below six.']])html+=row('',a,b);
 html+=btn('Watch the prologue','story',false,'primary')
 }
 p.innerHTML='<button class="close" data-cmd="back" title="Close">×</button><small>'+subtitle+'</small><h2>'+title+'</h2>'+html;ink(p);p.scrollTop=y;
 if(panel==='raids'){
  const unit=el('raidCompany'),region=el('raidRegion');
  if(unit)unit.onchange=()=>issue('raidSelect:'+unit.value);
  if(region)region.onchange=()=>issue('raidRegion:'+region.value);
  raidChart();updateRaidHUD(true)
 }
 for(let t of p.querySelectorAll('[data-model]')){let j=+t.dataset.model;model(t.getContext('2d'),j,58,88,91/scales[j])}
}

// The campaign panel shares one live view of the writ, diplomacy and route.
let realmView='writ';
function realmSummary(){
 const r=s.realm,p=province(r.i),a=commission(s);
 let help=(!r.signed?a.current+' / '+a.target+' '+a.label+'.':s.foes.length?'Defeat the raiders to seal the year.':'Writ fulfilled. Hold the hall for '+Math.max(0,40+r.opened-s.day)+' more days.');
 if(r.field)help='Field order · '+fieldOrders[r.field.index][0]+' · '+(r.field.ends-s.day)+' days left.';
 else if(r.signed&&s.stage<5&&!s.foes.length)help+=' '+tasks[s.stage][1];
 let goal=!r.signed&&a.done?'Sign your writ →':r.event>=0?'Decide a dispute →':'Open the realm →';
 if(r.i===0&&r.seals===0&&!r.signed&&!a.done)help+=' Build cottages and produce food to welcome new families.';
 if(s.founding14){const wait=Math.max(0,s.founding14.nextDay-s.day),reason=foundingCondition14(s);help+=' · Next settlers: '+(reason||('day '+(s.day+wait)))+'.'}
 return '<small>Shire '+(r.i+1)+' / 100 · Year '+Math.min(9,r.seals+1)+' / 9</small><h3>'+p.name+'</h3><p class="goal">'+a.title+'</p><p>'+help+'</p><div class="meter"><div style="width:'+clamp((s.day-r.opened)*2.5,0,100)+'%"></div></div><button data-cmd="writ">'+goal+'</button>'+(r.field?' <button data-cmd="marker">Marker →</button>':a.key==='people'&&!a.done?' <button data-cmd="build">Build →</button>':'')
}
function realmPanel(){
 let r=s.realm;
 if(!r)return '<h3>The Hundred Shires</h3><p>Rule a chain of one hundred valleys. Raise a dynasty across nine years in each. Defend new roads, send expeditions and carry your traditions forward.</p><p>Campaign progress has its own save slots.</p>'+btn('Enter the Hundred Shires','long',false,'primary');
 let p=province(r.i),a=commission(s),left=Math.max(0,40-s.day+r.opened);
 let html='<div class="tabs">'+['writ','pacts','legacy','map'].map(k=>btn(({writ:'Writ',pacts:'Pacts',legacy:'Legacy',map:'Map'})[k],'tab:'+k,realmView===k)).join('')+'</div>';
 if(realmView==='writ'){
  if(s.founding14)html+='<div class="row">'+txt('Founding settlement · '+s.pop+' / '+beds(s)+' housed',foundingCondition14(s)||('Next family on day '+s.founding14.nextDay))+'</div>';
  html+='<h3>'+a.title+'</h3><p>'+(r.signed?'Signed · Defend your hall.':a.current+' / '+a.target+' '+a.label)+'. '+(left?left+' days left to the assize.':'The year can close when the writ is signed and enemies are gone.')+'</p>';
  if(!r.signed){
   if(a.done)html+=btn('Sign · Earn 50 crowns and 20 food','sign',false,'primary');
   else if(['donate','relief'].includes(a.key))html+=btn('Deliver up to 30 '+(a.key==='donate'?'timber':'food'),'deliver',false,'primary');
   else{
    let action=({decree:'council',favor:'tab:pacts',caravan:'tab:pacts',soldiers:'army',peace:'council',coin:'ledger',charter:'chronicle'})[a.key]||'build';
    html+=btn(({council:'Open council',army:'Raise troops',ledger:'Trade at market',chronicle:'View charter','tab:pacts':'Send a convoy',build:'Open building plans'})[action],action,false,'primary')
   }
   if(r.seals<8&&r.redraw<2)html+='<div class="actions">'+btn('Change writ for 40 crowns · '+(2-r.redraw)+' left','redraw')+'</div>';
   if(a.key==='charter'&&s.stage<6)html+='<p>'+tasks[s.stage][1]+'</p>';
  }
  if(r.event>=0){
   let [title,q,...choices]=dilemmas[r.event];html+=section('Border council · '+(10-(s.day-5)%10)+' days')+'<h3>'+title+'</h3><p>'+q+'</p>';
   for(let [i,[label,pay,get,g]] of choices.entries())html+=btn(label+' · '+costs(pay)+'<br><span class="desc">+'+costs(get)+' · +12 '+['tenants','guilds','retainers'][g]+'</span>','event:'+i,false,'primary');
   html+='<p>The other side loses 5 standing. Ignore both and lose 4 loyalty.</p>'
  }else html+=section('Border council')+'<p>Hear a dispute on the fifth day of each season. Resolve it here to gain standing.</p>';
  if(r.points&&r.ranks.some(n=>n<5))html+=btn('Spend legacy seals · '+r.points,'tab:legacy',false,'primary');
  html+=section('Local charter · '+s.stage+' / 6')+'<p>'+(s.stage<6?tasks[s.stage][1]:'Borough charter secured.')+'</p>'+section(p.land)+'<p>'+lands[p.biome][1]+'</p>';
  if(s.level)html+=section(p.rival)+'<p>'+rivals[p.enemy][1]+' '+rivals[p.enemy][2]+'</p>'
 }
 if(realmView==='writ')html+=fieldPanel();
 if(realmView==='pacts'){
  html+=section('Treaty standing')+'<p>Each returning convoy adds 10 standing with its patrons. At 75 they send daily aid. At 70 with all three, gain 8 extra crowns per day.</p>';
  ['Tenants','Guilds','Retainers'].forEach((k,i)=>html+='<div class="row">'+txt(k+' · '+r.ties[i],['+2 food','+5 crowns','+1 arms'][i])+'</div>');
  html+=section(r.trip?'Convoy returns in '+(r.trip.due-s.day)+' days':'Choose a convoy');
  if(r.trip)html+='<p>'+expeditions[r.trip.index][0]+' · '+costs(expeditions[r.trip.index][3])+'</p>';
  else for(let [i,[name,,days,get,ally]] of expeditions.entries())html+=btn(name+' · '+days+' days<br><span class="desc">'+costs(tripCost(s,i))+' → '+costs(get)+'<br>+10 '+ally+'</span>','send:'+i,false,'primary');
  if(s.level)html+=section('Truce')+'<p>Spend 120 crowns and 20 standing to skip the next raid. Requires 60 with the retainers.</p>'+ (r.truce?'Treaty in force':btn('Buy safe passage','truce'));
 }
 if(realmView==='legacy'){
  html+=section(r.points+' unspent seals')+'<p>Earn seals after years 1, 5 and 9. Your ranks carry into every shire. Spend spare seals on immediate aid once all ranks are full.</p>';
  traditions.forEach(([name,d],i)=>html+='<div class="row">'+txt(name+' · '+r.ranks[i]+' / 5',d)+(r.ranks[i]<5?btn('Train','legacy:'+i):'✓')+'</div>');
  if(r.ranks.every(n=>n===5))html+=btn('Spend a seal · Supply the hall','aid',false,'primary')+'<p>+100 crowns, +50 food, +30 arms and +35 hall integrity.</p>'
 }
 if(realmView==='map'){
  html+=section('The Hundred Shires')+'<h3>'+r.history.length+' charters · '+r.score+' renown</h3><p>'+r.days.toLocaleString()+' days ruled. Nine signed years earn a charter. The next shire starts with your traditions and a fresh town.</p><div class="route">';
  for(let j=0;j<100;j++)html+='<span class="'+(j<r.history.length?'cleared':j===r.i?'current':'')+'" title="'+province(j).name+'">'+(j+1)+'</span>';
  html+='</div>'+section('Your road');
  for(let j=Math.max(0,r.i-2);j<Math.min(100,r.i+5);j++){
   let o=province(j),h=r.history[j];
   html+='<div class="row">'+txt((h?'✓ ':j===r.i?'◆ ':'')+o.name,o.land+' · '+o.rival+(h?'<br>'+h.days+' days · '+h.wins+' victories · '+h.folk+' people':''))+'</div>'
  }
 }
 return html
}
function fieldPanel(){
 let r=s.realm,f=r.field||availableField(s);
 if(!r.field&&f.stamp===r.lastField)return section('Field orders')+'<p>The next commission arrives next season.</p>';
 let [title,goal,pay,group]=fieldOrders[f.index];
 return section('Optional field order')+'<h3>'+title+'</h3><p>'+goal+'. Hold the marker for 6 seconds. '+(s.level?'Expect an ambush. ':'')+'Earn '+costs(pay)+', a veteran rank and standing with '+['tenants','guilds','retainers'][group]+'.</p>'+
 (r.field?btn('Show marker · '+(f.ends-s.day)+' days left','marker',false,'primary')+btn('Send selected company','dispatch',false,'primary')+'<p>Select a banner in Muster first. Recall it when the job is complete.</p>':btn('Accept · 10 days','takefield',false,'primary'))
}


// Frontier chart and expedition orders. The world simulation owns all raid state.
let raidTarget=-1,raidFilter=-1,lastRaidHUD=0;
const raidEsc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k]);
const raidStates={open:'Hostile',march:'Marching',siege:'Under assault',captured:'Secured'};
const raidTiers=['','Scout camp','Raider camp','Fortified camp','Stronghold'];
function campState(c){return raidStates[c.state]||'Hostile'}
function raidMarker(c,large=false){
 const x=clamp(100*mapX(c.x),1,99),y=clamp(100*mapY(c.y),1,99),
 title=c.name+' · '+campState(c),chosen=raidTarget===c.id;
 return '<button class="raidMarker '+raidEsc(c.state)+(chosen?' chosen':'')+'" style="left:'+x.toFixed(2)+'%;top:'+y.toFixed(2)+'%" data-cmd="raidFocus:'+c.id+'" title="'+raidEsc(title)+'" aria-label="'+raidEsc(title)+'"></button>'
}
function raidCompanyStatus(u){
 if(!u)return 'Select a company';
 const target=raidCamps(s).find(c=>c.id===u.raidCamp);
 return u.n+' '+u.type.toLowerCase()+(target?' · '+(target.state==='siege'?'Fighting at ':'Marching to ')+target.name:u.to?' · Marching':' · Ready')
}
function raidPanel(){
 if(s.battle)return '<p>Win the Bell Siege first, or start a campaign to venture beyond the valley.</p>'+btn('The Hundred Shires','long',false,'primary');
 const all=raidCamps(s),done=all.filter(c=>c.state==='captured').length,active=all.filter(c=>c.state==='march'||c.state==='siege').length;
 const unit=s.army.find(a=>a.id===unitID);
 const filter=Number(raidFilter),choices=all.filter(c=>filter<0||c.region===filter||raidTarget===c.id);
 const order={siege:0,march:1,open:2,captured:3};
 choices.sort((a,b)=>Number(b.id===raidTarget)-Number(a.id===raidTarget)||(order[a.state]??2)-(order[b.state]??2)||dist(unit||keep,a)-dist(unit||keep,b));
 let html='<div class="raidAtlas"><div class="raidChartWrap"><canvas id="raidChart" width="640" height="408" aria-label="Map of raider outposts"></canvas><div class="raidMarkers">'+all.map(c=>raidMarker(c)).join('')+'</div></div>'+
 '<div class="raidLegend"><span><i></i> Hostile</span><span><i></i> Expedition</span><span><i></i> Secured</span></div></div>'+
 '<div class="raidStats"><div><strong>'+done+' / '+all.length+'</strong><small>Secured</small></div><div><strong>'+active+'</strong><small>In action</small></div><div><strong>'+all.filter(c=>c.state!=='captured'&&c.state!=='march'&&c.state!=='siege').length+'</strong><small>Hostile</small></div></div>'+
 '<div class="meter raidProgress"><div style="width:'+(all.length?100*done/all.length:0)+'%"></div></div>'+
 '<section class="raidOrders"><label for="raidCompany">Expedition company</label><select id="raidCompany"><option value="0"'+(!unit?' selected':'')+'>Select a company</option>'+s.army.map(u=>'<option value="'+u.id+'"'+(u===unit?' selected':'')+'>'+raidEsc(raidCompanyStatus(u))+'</option>').join('')+'</select>'+
 (!s.army.length?btn('Raise troops in Muster','army',false,'primary'):unit&&Number.isInteger(unit.raidCamp)?btn('Recall expedition','raidRecall:'+unit.id,false,'recallRaid'):unit?'<p class="raidHint">Choose an enemy camp to send the company.</p>':'<p class="raidHint">Choose a company to see march costs and launch attacks.</p>')+'</section>'+
 '<label for="raidRegion" class="raidRegionLabel">Region</label><select id="raidRegion"><option value="-1"'+(filter<0?' selected':'')+'>All '+districts.length+' districts</option>';
 for(let j=0;j<districts.length;j++){
  const subset=all.filter(c=>c.region===j);
  html+='<option value="'+j+'"'+(filter===j?' selected':'')+'>'+raidEsc(districts[j])+' ('+subset.filter(c=>c.state==='captured').length+'/'+subset.length+')</option>'
 }
 html+='</select><div class="raidList">';
 if(!choices.length)html+='<p>No hostile camps are known in this district.</p>';
 for(const c of choices)html+=raidCard(c,unit);
 return html+'</div>'
}
function raidCard(c,u){
 const secured=c.state==='captured',own=u?.raidCamp===c.id,
 ctr=u||keep,d=Math.round(dist(c,ctr)),n=campRaidStrength(s,c),
 strength=secured?'Garrison defeated':c.scouted||c.state==='siege'?n+' defenders':'~'+n+' reported defenders',
 cost=u?campRaidCost(s,c,u).food:0,tier=raidTiers[c.tier]||'Raider camp',
 focused=raidTarget===c.id;
 const badges='<span class="raidTier" title="'+raidEsc(tier)+'">'+Array.from({length:4},(_,i)=>'<b'+(i<c.tier?' class="ranked"':'')+'></b>').join('')+'</span>';
 return '<article class="raidCard '+raidEsc(c.state)+(focused?' chosen':'')+'" data-raid="'+c.id+'"><button class="raidCardTitle" data-cmd="raidFocus:'+c.id+'" title="Center on '+raidEsc(c.name)+'">'+icon(secured?'keep':'flag')+'<span><strong>'+raidEsc(c.name)+'</strong><small>'+raidEsc(districts[c.region]||'Frontier')+' · '+raidEsc(tier)+'</small></span><b>↗</b></button>'+
 '<div class="raidReadout"><span class="raidStatus">'+campState(c)+'</span>'+badges+'</div>'+
 '<div class="raidNumbers"><span data-raid-strength>'+raidEsc(strength)+'</span><span data-raid-distance>'+d.toLocaleString()+' paces</span></div>'+
 '<div class="raidStatusLine" data-raid-status>'+raidEsc(campRaidStatus(s,c))+'</div>'+
 '<div class="raidRewards">'+(secured?'✓ Captured · Local construction unlocked':Object.entries(c.reward||{}).map(([k,v])=>'<span title="'+raidEsc(resources[k]||k)+'">'+icon(k)+' '+v+'</span>').join(''))+'</div>'+
 '<div class="actions raidActions">'+(secured?btn('Visit camp','raidFocus:'+c.id):btn('Scout','raidFocus:'+c.id)+(own?btn('Recall','raidRecall:'+u.id,false,'raidRecall'):u?btn((c.state==='siege'||c.state==='march'?'Reinforce':'March')+(cost?' · '+cost+' food':''),'raidGo:'+c.id,false,'raidGo'):''))+'</div></article>'
}
function raidChart(){
 const chart=el('raidChart');
 if(chart&&typeof cartography==='function')cartography(chart)
}
function updateRaidHUD(force=false){
 if(panel!=='raids'||s.battle)return;
 const stamp=performance.now();
 if(!force&&stamp-lastRaidHUD<640)return;
 lastRaidHUD=stamp;raidChart();
 const unit=s.army.find(a=>a.id===unitID);
 for(const card of el('panel').querySelectorAll('[data-raid]')){
  const c=raidCamps(s).find(o=>o.id===Number(card.dataset.raid));if(!c)continue;
  // Structural changes, including rewards and recall buttons, rebuild the panel.
  if(!card.classList.contains(c.state)){drawPanel();return}
  const strength=c.state==='captured'?'Garrison defeated':(c.scouted||c.state==='siege'?'':'~')+campRaidStrength(s,c)+(c.scouted||c.state==='siege'?' defenders':' reported defenders');
  const d=Math.round(dist(unit||keep,c)).toLocaleString()+' paces';
  const status=String(campRaidStatus(s,c));
  const set=(selector,value)=>{const t=card.querySelector(selector);if(t&&t.textContent!==value)t.textContent=value};
  set('[data-raid-strength]',strength);set('[data-raid-distance]',d);set('[data-raid-status]',status)
 }
}
