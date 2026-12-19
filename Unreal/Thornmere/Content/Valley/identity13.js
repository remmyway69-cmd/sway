'use strict';
// Player identity contains only bounded text and enumerated cosmetic choices.
// Colors are exact six-digit hex values; no user HTML ever enters the DOM.
const crestIcons13=['Sun','Chevrons','Cross','Oak'];
const skinTones13=['Warm','Bronze','Copper','Deep','Olive','Fair','Umber','Tan'];
const lordOutfits13=['River marshal','Iron warden','Ember knight','Ashwood rider'];
const identityDefault13={lord:'Lord Rowan',army:'Thornmere Guard',motto:'Stand together',primary:'#476758',accent:'#d4bb82',crest:0,outfit:0,skin:0,hair:0};
function identityClean13(raw){
 const g=raw&&typeof raw==='object'?raw:{},str=(k,n)=>typeof g[k]==='string'?(g[k].replace(/[\u0000-\u001f\u007f<>]/g,'').trim().slice(0,n)||identityDefault13[k]):identityDefault13[k],
  color=k=>typeof g[k]==='string'&&/^#[a-f\d]{6}$/i.test(g[k])?g[k].toLowerCase():identityDefault13[k],
  int=(k,max)=>Number.isInteger(g[k])&&g[k]>=0&&g[k]<max?g[k]:identityDefault13[k];
 return {lord:str('lord',24),army:str('army',30),motto:str('motto',42),primary:color('primary'),accent:color('accent'),crest:int('crest',4),outfit:int('outfit',4),skin:int('skin',8),hair:int('hair',7)}
}
let localIdentity13=null;
try{const p=localStorage.getItem('thornmere.identity13');if(p)localIdentity13=identityClean13(JSON.parse(p))}catch(_){}
function identityLoad13(g){
 if(g.identity13){g.identity13=identityClean13(g.identity13)}
 else if(localIdentity13&&!(typeof netGuest==='function'&&netGuest()))g.identity13={...localIdentity13};
 if(g.identity13&&g.hero)g.hero.style=g.identity13.outfit
}
function identityFor13(){return typeof s!=='undefined'&&s?.identity13?s.identity13:null}
function identityColor13(k,other){const v=identityFor13()?.[k];return typeof v==='string'&&/^#[\da-f]{6}$/i.test(v)?parseInt(v.slice(1),16):other}
function drawCrest13(canvas,g){
 if(!canvas)return;const p=identityClean13(g),c=canvas.getContext('2d');
 c.setTransform(canvas.width/144,0,0,canvas.height/172,0,0);c.clearRect(0,0,144,172);
 const bg=c.createLinearGradient(0,0,144,172);bg.addColorStop(0,p.primary);bg.addColorStop(1,'#202628');
 c.beginPath();c.moveTo(12,12);c.lineTo(132,12);c.lineTo(132,99);c.quadraticCurveTo(128,133,72,160);c.quadraticCurveTo(16,133,12,99);c.closePath();
 c.fillStyle=bg;c.fill();c.strokeStyle=p.accent;c.lineWidth=5;c.stroke();
 c.save();c.translate(72,79);c.strokeStyle=c.fillStyle=p.accent;c.lineWidth=7;c.lineCap='round';c.lineJoin='round';
 if(p.crest===0){c.beginPath();c.arc(0,0,19,0,Math.PI*2);c.fill();for(let j=0;j<8;j++){const a=j*Math.PI/4;c.beginPath();c.moveTo(26*Math.cos(a),26*Math.sin(a));c.lineTo(36*Math.cos(a),36*Math.sin(a));c.stroke()}}
 else if(p.crest===1){for(let y of [-17,7]){c.beginPath();c.moveTo(-31,y+15);c.lineTo(0,y-13);c.lineTo(31,y+15);c.stroke()}}
 else if(p.crest===2){c.fillRect(-7,-36,14,72);c.fillRect(-32,-7,64,14)}
 else{c.beginPath();c.moveTo(0,38);c.lineTo(0,-32);c.stroke();for(let y of [-20,0,20])for(let sign of [-1,1]){c.beginPath();c.moveTo(0,y+6);c.quadraticCurveTo(sign*29,y+5,sign*25,y-15);c.quadraticCurveTo(sign*6,y-16,0,y+6);c.fill()}}
 c.restore();c.setTransform(1,0,0,1,0,0)
}
let identityUIKey13;
function identityHeader13(){
 const p=identityFor13(),key=JSON.stringify(p);if(key===identityUIKey13)return;identityUIKey13=key;
 if(!p){el('armyName13').textContent='Thornmere';el('title').title='Open main menu';crest();return}
 drawCrest13(el('crest'),p);el('title').title=p.army+' · '+p.lord+' · Main menu';
 const n=el('armyName13');if(n)n.textContent=p.army
}
const opts13=list=>list.map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('');
function creatorHTML13(){
 return '<div class="creator13"><div class="creatorPreview13"><canvas id="lordPreview13" width="340" height="440" aria-label="Live 3D outfit preview"></canvas><canvas id="crestPreview13" width="144" height="172" aria-label="Army crest preview"></canvas><h3 id="previewArmy13"></h3><p id="previewMotto13"></p></div><div class="creatorFields13"><small>Found your house</small><h2>Lord &amp; army identity</h2><label for="lord13">Lord name</label><input id="lord13" maxlength="24"><label for="army13">Army name</label><input id="army13" maxlength="30"><label for="motto13">Motto</label><input id="motto13" maxlength="42"><div class="creatorGrid13"><label>Outfit<select id="outfit13">'+opts13(lordOutfits13)+'</select></label><label>Complexion<select id="skin13">'+opts13(skinTones13)+'</select></label><label>Hair<select id="hair13">'+opts13(['Chestnut','Auburn','Brown','Copper','Fair','Black','Ash brown'])+'</select></label><label>Emblem<select id="crest13">'+opts13(crestIcons13)+'</select></label><label>Banner color<input id="primary13" type="color"></label><label>Trim color<input id="accent13" type="color"></label></div><div class="palette13" aria-label="Suggested colors">'+['#484f62','#8c463d','#476758','#725b6f','#786747','#343b42'].map((c,i)=>'<button type="button" aria-label="Palette '+(i+1)+'" data-cmd="palette13:'+i+'" style="--swatch:'+c+'"></button>').join('')+'</div>'+btn('Save identity','identitySave13',true,'primary')+btn('Back to main menu','main13',false,'primary')+'</div></div>'
}
function readCreator13(){
 const raw={};for(const k of ['lord','army','motto','primary','accent'])raw[k]=el(k+'13').value;
 for(const k of ['outfit','skin','hair','crest'])raw[k]=Number(el(k+'13').value);
 return identityClean13(raw)
}
function miniLord13(canvas,g){
 // Render the actual actor mesh via a compact painter preview, rather than a
 // pre-rendered portrait that might not match the outfit selections.
 if(!canvas?.getContext)return;
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const p=c.createLinearGradient(0,0,0,h);p.addColorStop(0,'#32413e');p.addColorStop(1,'#111d21');c.fillStyle=p;c.fillRect(0,0,w,h);
 M.begin();actor3D('sovereign',0,0,0,-.75,19,'idle',.25,2,g.outfit,'','sword',g);
 const data=M.data(),cols=new Uint32Array(data.buffer),faces=[],yaw=.40,co=Math.cos(yaw),si=Math.sin(yaw),scale=8;
 for(let i=0;i<data.length;i+=12){
  let pts=[],depth=0;
  for(let j=0;j<3;j++){const x=data[i+j*4],y=data[i+j*4+1],z=data[i+j*4+2];const fy=x*si+y*co;pts.push([w*.5+(x*co-y*si)*scale,h*.86-z*scale+fy*.19*scale]);depth+=fy+z*.19}
  faces.push({pts,depth,col:cols[i+3]})
 }
 faces.sort((a,b)=>a.depth-b.depth);
 for(const f of faces){const v=f.col;c.fillStyle='rgb('+(v&255)+','+(v>>8&255)+','+(v>>16&255)+')';c.beginPath();c.moveTo(...f.pts[0]);c.lineTo(...f.pts[1]);c.lineTo(...f.pts[2]);c.closePath();c.fill()}
 lastDraw=''
}
function updateCreator13(){
 const g=readCreator13();drawCrest13(el('crestPreview13'),g);
 el('previewArmy13').textContent=g.army;el('previewMotto13').textContent=g.motto;miniLord13(el('lordPreview13'),g)
}
function mountCreator13(){
 const g=identityClean13(identityFor13()||localIdentity13);
 for(const k of Object.keys(g)){const n=el(k+'13');if(n){n.value=g[k];n.oninput=updateCreator13}}
 updateCreator13()
}
function mainMenuHTML13(){
 return '<div class="mainMenu13"><small>Thornmere · V21</small><h2>Forge your dynasty</h2><p>Raise a settlement, command your guard and explore the Hundred Shires.</p>'+btn('Continue current game','resume',true,'primary')+btn('Create lord & army','character13',false,'primary')+btn('New campaign / Bell Siege','new',false,'primary')+btn('Play with friends','multiplayer',false,'primary')+btn('Rival Estates · PvP','duelLobby12',false,'primary')+btn('Settings & saves','menu',false,'primary')+'</div>'
}
function identityIssue13(cmd,arg){
 if(cmd==='heraldry'&&!(typeof netGuest==='function'&&netGuest())){openModal('character13');return true}
 if(cmd==='main13'){
  if(typeof netSession==='function'&&netSession()&&!confirm('Leave the current multiplayer session and return to the main menu?'))return true;
  if(typeof duelActive12==='function'&&duelActive12()&&!confirm('Leave the current rival match?'))return true;
  if(!(typeof duelActive12==='function'&&duelActive12())&&typeof save==='function')save('auto');
  location.href='menu.html?v=21';return true
 }
 if(cmd==='character13'){openModal(cmd);return true}
 if(cmd==='palette13'&&modal==='character13'){
  const c=['#484f62','#8c463d','#476758','#725b6f','#786747','#343b42'][Number(arg)];
  if(c){el('primary13').value=c;updateCreator13()}return true
 }
 if(cmd==='identitySave13'&&modal==='character13'){
  if(typeof netGuest==='function'&&netGuest()){note('The host defines the shared army identity.');return true}
  const p=readCreator13();localIdentity13=p;s.identity13={...p};s.hero.style=p.outfit;
  try{localStorage.setItem('thornmere.identity13',JSON.stringify(p))}catch(_){}
  identityHeader13();note('House identity saved');openModal('menu');return true
 }
 return false
}
