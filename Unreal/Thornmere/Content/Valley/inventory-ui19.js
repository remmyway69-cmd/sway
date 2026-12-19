'use strict';
const invHeroId19=()=>inventory19.heroKey(typeof netGuest==='function'&&netGuest()?netState.id:'host');
const invBtn19=(label,key,disabled=false)=>'<button class="act" data-cmd="'+key+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
const invNum19=n=>Math.round(n*10)/10;
// Compartment labels stay legible even at small resolutions. The pack shows
// empty slots, while overview cards omit them to avoid needless canvas icons.
const invGoods19=(b,compact=false)=>{
 const keys=inventory19.keys.filter(k=>!compact||b?.[k]>0);
 return keys.length?'<div class="stockGrid19">'+keys.map(k=>{
  const n=invNum19(b?.[k]||0),name=inventory19.names[k];
  return '<span class="invTile22 '+(!n?'empty22':'')+'" aria-label="'+name+' '+n+'" title="'+name+' · '+n+'">'+icon(k)+'<b>'+n+'</b><em>'+name+'</em></span>'
 }).join('')+'</div>':'<p>Empty stockpile</p>'
};
const invCapacity22=(amount,max)=>'<div class="invCapacity22 '+(amount>=max?'full22':'')+'" role="meter" aria-label="Cargo load" aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+invNum19(amount)+'"><div style="width:'+Math.min(100,Math.max(0,amount/Math.max(1,max)*100))+'%"></div></div>';
const invStoreLabel19=b=>plans[b.k][0]+(b.k==='hall'?'':' #'+b.id);
function inventoryHeroPanel19(g){
 const id=invHeroId19(),h=g.hero,bag=inventory19.cargo(g,id),near=inventory19.nearby(g,h,62),b=inventory19.findStore(g,h,115),guest=typeof netGuest==='function'&&netGuest();
 const load=inventory19.sum(bag);
 let html='<div class="stockCard19"><div class="reportLine"><b>Lord’s pack</b><span>'+invNum19(load)+' / 36</span></div>'+invCapacity22(load,36)+invGoods19(bag);
 html+='<div class="actions">'+invBtn19('Collect nearby','inv19hero:collect',!near||load>=36)+invBtn19('Store here','inv19hero:deposit',!b||!inventory19.sum(bag))+invBtn19('Drop all cargo','inv19hero:drop',!load)+'</div>';
 html+='<p>'+(near?'Nearby drop · '+Math.round(dist(h,near))+' paces · '+inventory19.describe(near.goods):'Move within 62 paces of loot to collect it.')+(b?' · '+invStoreLabel19(b)+' · '+Math.round(dist(h,b))+' paces':' · No storage in reach.')+'</p>';
 if(b&&!guest){html+='<small>Withdraw 10 units</small><div class="actions">'+inventory19.keys.map(k=>invBtn19(icon(k)+' '+inventory19.names[k],'inv19hero:withdraw:'+b.id+':'+k,!inventory19.store(g,b.id)?.goods[k]||inventory19.sum(bag)>=36)).join('')+'</div>'}
 return html+'</div>'
}
function inventoryStorePanel19(g,b){
 const q=inventory19.store(g,b.id);if(!q)return '';
 const guest=typeof netGuest==='function'&&netGuest(),near=dist(g.hero,b)<=115;
 let html='<div class="stockCard19"><div class="reportLine"><b>Physical stockpile</b><span>'+invNum19(q.hp)+'% intact</span></div>'+invGoods19(q.goods)+'<p>Goods here are available to the settlement. Raiders can steal them. Destroyed granaries drop their remaining stock.</p>';
 html+=invBtn19('Deposit lord’s cargo','inv19hero:deposit:'+b.id,!near||!inventory19.sum(inventory19.cargo(g,invHeroId19())));
 if(!guest)html+='<div class="actions">'+inventory19.keys.map(k=>invBtn19(icon(k)+' Take 10','inv19hero:withdraw:'+b.id+':'+k,!near||!q.goods[k])).join('')+'</div>';
 return html+'</div>'
}
function inventoryArmyPanel19(g,a){
 if(!a)return '';
 const guest=typeof netGuest==='function'&&netGuest();
 const key=inventory19.armyKey(a),bag=inventory19.cargo(g,key),load=inventory19.sum(bag),max=inventory19.limit('army',a),piles=(g.inventory19?.loot||[]).slice().sort((x,y)=>dist(a,x)-dist(a,y)),near=piles[0];
 let html='<div class="stockCard19"><div class="reportLine"><b>Company cargo</b><span>'+invNum19(load)+' / '+max+'</span></div>'+invCapacity22(load,max)+invGoods19(bag);
 html+='<div class="actions">'+invBtn19('Collect nearest','inv19army:collect:'+a.id,!near||dist(a,near)>105||load>=max)+invBtn19('Drop all cargo','inv19army:drop:'+a.id,!load||guest)+btn(a.autoLoot19?'Auto-loot ON':'Auto-loot OFF','inv19army:auto:'+a.id,!!a.autoLoot19)+'</div>';
 if(a.pickup19||a.delivery19)html+='<p class="goal">'+(a.pickup19?'Marching to recover loot':'Delivering cargo to storage')+'</p>'+invBtn19('Cancel cargo order','inv19army:cancel:'+a.id);
 if(near)html+='<p>Nearest loot · '+Math.round(dist(a,near))+' paces · '+inventory19.describe(near.goods)+'</p>'+invBtn19('March to loot','inv19army:pickup:'+a.id+':'+near.id,load>=max);
 if(load){
  html+=invBtn19('Transfer to lord','inv19army:tohero:'+a.id,guest||dist(a,g.hero)>100);
  html+='<small>Choose storage destination</small><div class="actions">'+g.sites.filter(inventory19.available).sort((b,c)=>dist(a,b)-dist(a,c)).slice(0,16).map(b=>invBtn19(invStoreLabel19(b)+' · '+Math.round(dist(a,b))+' paces','inv19army:deliver:'+a.id+':'+b.id)).join('')+'</div>'
 }
 if(inventory19.sum(inventory19.cargo(g,invHeroId19())))html+=invBtn19('Load from lord','inv19army:fromhero:'+a.id,dist(g.hero,a)>100||load>=max);
 return html+'</div>'
}
function inventoryLedger19(g){
 if(!g.inventory19)return '';
 const stores=g.sites.filter(inventory19.ready),piles=g.inventory19.loot.slice().sort((a,b)=>dist(a,g.hero)-dist(b,g.hero));
 let html='<p>Stored goods fund the town. Your pack and army cargo must be delivered to storage before their contents can be spent.</p>'+inventoryHeroPanel19(g);
 html+=section('Storage locations · '+stores.length)+stores.map(b=>'<div class="stockCard19"><div class="reportLine"><b>'+invStoreLabel19(b)+'</b>'+invBtn19('Locate','find:'+b.id)+'</div>'+invGoods19(inventory19.store(g,b.id)?.goods,true)+'</div>').join('');
 html+=section('Dropped supplies · '+piles.length)+(piles.length?piles.slice(0,40).map(o=>'<div class="stockCard19"><div class="reportLine"><b>'+Math.round(dist(g.hero,o))+' paces away</b>'+invBtn19('Locate','inv19locate:'+o.id)+'</div>'+invGoods19(o.goods,true)+invBtn19('Collect into lord’s pack','inv19hero:collect:'+o.id,dist(g.hero,o)>62)+'</div>').join(''):'<p>No supplies on the ground.</p>');
 html+=section('Army logistics')+'<p>Choose a company in Muster to collect, auto-loot, transfer cargo or deliver to a storage building.</p>'+btn('Go to Muster','army',false,'primary');
 return html
}
// Same command validator for local play and host-authoritative multiplayer.
// The caller supplies the real actor, never a client-provided position or bag.
function inventoryCommand19(g,actor,peer,parts){
 const [scope,cmd,raw,extra]=parts,id=Number(raw),target=Number(extra),heroId=inventory19.heroKey(peer);
 if(!g.inventory19||!actor||g.over||g.realm?.ready||g.realm?.finished)return 'The current realm is not active.';
 if(scope==='inv19hero'){
  if(cmd==='collect')return inventory19.collect(g,heroId,actor,'hero',raw===undefined?undefined:id);
  if(cmd==='deposit')return inventory19.deposit(g,heroId,actor,'hero',raw===undefined?undefined:id,cap(g));
  if(cmd==='withdraw')return peer==='host'?inventory19.withdraw(g,heroId,actor,'hero',id,extra):'Only the host may withdraw shared supplies.';
  if(cmd==='drop')return inventory19.drop(g,heroId,actor);
  return 'Unknown inventory action.'
 }
 if(scope!=='inv19army'||!Number.isSafeInteger(id))return 'Invalid cargo order.';
 const a=g.army.find(a=>a.id===id&&a.n);if(!a)return 'Select a living friendly company.';
 const key=inventory19.armyKey(a),load=inventory19.sum(inventory19.cargo(g,key));
 if(cmd==='collect')return inventory19.collect(g,key,a,'army');
 if(cmd==='drop')return inventory19.drop(g,key,a);
 if(cmd==='auto'){a.autoLoot19=!a.autoLoot19;return ''}
 if(cmd==='cancel'){delete a.pickup19;delete a.delivery19;a.to=null;return ''}
 if(cmd==='tohero'||cmd==='fromhero')return cmd==='tohero'?inventory19.transfer(g,key,a,heroId,actor,'hero'):inventory19.transfer(g,heroId,actor,key,a,'army');
 if(cmd==='pickup'||cmd==='deliver'){
  const p=cmd==='pickup'?g.inventory19.loot.find(o=>o.id===target):g.sites.find(b=>b.id===target&&inventory19.available(b));
  if(!p)return 'The destination is no longer available.';
  if(cmd==='pickup'&&load>=inventory19.limit('army',a))return 'Company cargo is full.';
  if(cmd==='deliver'&&!load)return 'No cargo to deliver.';
  if(dist(a,p)<=(cmd==='pickup'?105:145))return cmd==='pickup'?inventory19.collect(g,key,a,'army',p.id):inventory19.deposit(g,key,a,'army',p.id,cap(g));
  if(a.raidCamp!==undefined){const why=recallCampRaid(g,a.id);if(why)return why}
  if(typeof escortCancel12==='function')escortCancel12(a);
  delete a.pickup19;delete a.delivery19;a[cmd==='pickup'?'pickup19':'delivery19']=p.id;a.to={x:p.x,y:p.y};return ''
 }
 return 'Unknown cargo order.'
}
function inventoryIssue19(key){
 if(key==='inventory19'){panel='ledger';ledgerMode='physical';buildKey='';refresh(true);return true}
 if(key.startsWith('inv19locate:')){const p=s.inventory19?.loot.find(p=>p.id===Number(key.split(':')[1]));if(p){if(exploring)endWalk();center(p,1.65);note(inventory19.describe(p.goods))}return true}
 if(!/^inv19(?:hero|army):/.test(key))return false;
 const err=inventoryCommand19(s,s.hero,'host',key.split(':'));if(err)note(err);else{
  inventory19.sync(s);refresh(true);note('Inventory updated');if(typeof foley==='function')foley('wood',s.hero.x,s.hero.y)
 }
 return true
}
function inventoryClick19(p,right){
 if(!s.inventory19)return false;
 const pile=inventory19.nearby(s,p,38);
 if(exploring&&!right&&pile&&dist(s.hero,pile)<=62){issue('claim');return true}
 if(!exploring&&right&&unitID){
  if(pile){issue('inv19army:pickup:'+unitID+':'+pile.id);return true}
  const a=s.army.find(a=>a.id===unitID),b=inventory19.findStore(s,p,60);
  if(a&&b&&inventory19.sum(inventory19.cargo(s,inventory19.armyKey(a)))){issue('inv19army:deliver:'+unitID+':'+b.id);return true}
 }
 if(!exploring&&!right&&pile){issue('inventory19');issue('inv19locate:'+pile.id);return true}
 return false
}
// Stockpiles are actual meshes as well as readable world-space count labels.
function inventoryScene19(g){
 if(!g.inventory19)return;
 const draw=(p,goods,stock)=>{
  if(!inventory19.sum(goods)||!onScene(p.x,p.y,45))return;
  const rich=zoom>1.3||view3.street;
  if(typeof stockSlots21==='function'){
   for(const q of stockSlots21(goods,rich)){
    const X=p.x+q.x,Y=p.y+q.y;
    assetWorld21(q.name,X,Y,groundZ(X,Y),0,q.scale)
   }
   if(!stock){M.base(p.x,p.y,groundZ(p.x,p.y));M.gem(0,0,19+Math.sin(animClock*3)*1.3,2.6,2.6,4.6,0xeaca7b,4)}
   return
  }
  const wood=goods.wood||0,food=(goods.food||0)+(goods.grain||0);
  M.base(p.x,p.y,groundZ(p.x,p.y));
  const rows=Math.min(rich?5:2,Math.ceil(wood/14));
  for(let i=0;i<rows;i++){const x=-9+(i%3)*8,z=3+Math.floor(i/3)*5;M.rod([x,-12,z],[x,12,z],3.4,0x785039,3.2,rich?7:4);if(rich)M.rod([x,11.8,z],[x,12.3,z],2.9,0xc4a47c,2.9,7)}
  const sacks=Math.min(rich?6:2,Math.ceil(food/12));
  for(let i=0;i<sacks;i++)M.gem(13+(i%2)*8,-8+Math.floor(i/2)*9,4.5,4.6,4.8,5.8,i%2?0xb5a078:0xd0b997,rich?8:5,3);
  if(!wood&&!food||goods.stone||goods.iron||goods.gear||goods.gold){
   const X=wood?-21:0;M.box(X,9,5,14,12,10,0x845b35);M.box(X,9,10.3,14.4,12.4,1.3,0x9b764a);
   if(rich)for(let v of [-5,5])M.box(X+v,9,5.3,1.6,12.7,10.7,0x4a4035)
  }
  if(!stock)M.gem(0,0,19+Math.sin(animClock*3)*1.3,2.6,2.6,4.6,0xeaca7b,4)
 };
 for(const b of g.sites){const q=inventory19.store(g,b.id);if(q){
  const d=typeof plotBounds13==='function'?plotBounds13(b):[39,18],turn=typeof plotTurn13==='function'?plotTurn13(b):0,depth=turn%2?d[0]:d[1];
  const p=typeof plotOffset13==='function'?plotOffset13(b,0,depth+28):{x:b.x+36,y:b.y+44};
  draw(p,q.goods,true)
 }}
 for(const o of g.inventory19.loot)draw(o,o.goods,false)
}
function inventoryHUD19(g){
 if(!g.inventory19)return;
 const positions=[];
 function mark(p,z,t,bg,fg,size){
  if(!onScene(p.x,p.y,85))return;
  const [x,y]=project(p.x,p.y,groundZ(p.x,p.y)+z);
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<25||x>sx-25||y<20||y>sy-25)return;
  const w=Math.min(sx-12,t.length*size*.58+17),px=Math.max(w/2+6,Math.min(sx-w/2-6,x));
  if(positions.some(q=>Math.abs(px-q.x)<(w+q.w)/2+5&&Math.abs(y-q.y)<20))return;
  positions.push({x:px,y,w});badge3(px,y,t,bg,fg,size)
 }
 for(const b of g.sites){
  const q=inventory19.store(g,b.id);if(!q)continue;
  mark(b,b.k==='hall'||b.k==='towncentre'?93:67,(inventory19.describe(q.goods)||'Empty storage')+(q.hp<100?' · '+q.hp+'%':''),'#172e26ee','#f2e8cf',11)
 }
 for(const p of g.inventory19.loot)mark(p,28,'LOOT · '+inventory19.describe(p.goods),'#614021ed','#fff0ae',11);
 for(const a of [...g.army,...g.foes]){
  const n=inventory19.sum(inventory19.cargo(g,inventory19.armyKey(a)));if(n)mark(a,69,(a.red?'STOLEN ':'CARGO ')+invNum19(n),'#413327ed','#ffe5aa',10)
 }
}
