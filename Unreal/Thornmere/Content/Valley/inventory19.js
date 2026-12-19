// Physical stock, field loot and cargo. All mutations run on the simulation host.
'use strict';
const inventory19=(()=>{
 const keys=['wood','food','grain','stone','iron','gear','gold','coal','goldore'],names={wood:'Timber',food:'Food',grain:'Grain',stone:'Stone',iron:'Iron',gear:'Arms',gold:'Crowns',coal:'Coal',goldore:'Gold ore'};
 const empty=()=>Object.fromEntries(keys.map(k=>[k,0]));
 const sum=b=>keys.reduce((n,k)=>n+(b?.[k]||0),0);
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const copy=b=>Object.fromEntries(keys.map(k=>[k,b?.[k]||0]));
 const ready=b=>b && ['hall','store','towncentre'].includes(b.k)&&!b.build;
 const available=b=>ready(b)&&!b.breaking;
 const siteLimit=(g,b,k)=>k==='gold'?99999:b.k==='hall'?110+10*(g.realm?.ranks[0]||0):b.k==='store'?120*b.lv:60*b.lv;
 const total=(g,k)=>Object.values(g.inventory19.stores).reduce((v,b)=>v+(b.goods[k]??0),0);
 const extra=['coal','goldore'],upgraded=new WeakSet();
 function upgrade(g){
  for(const k of extra)if(g.inv[k]===undefined)g.inv[k]=0;
  if(!g.inventory19)return;
  for(const o of [...Object.values(g.inventory19.stores),...Object.values(g.inventory19.packs),...g.inventory19.loot])for(const k of extra)if(o.goods[k]===undefined)o.goods[k]=0;
  upgraded.add(g.inventory19)
 }
 const describe=b=>keys.filter(k=>b?.[k]>0).map(k=>Math.round(b[k]*10)/10+' '+names[k]).join(' · ')||'Empty';
 function pile(g,p,goods){
  if(!sum(goods))return null;
  const a=g.inventory19.loot;
  // Dense drops in the same spot can share one crate. Do not lose overflow.
  let o=a.find(q=>distance(p,q)<16);
  if(!o&&a.length>=512)o=a.reduce((best,q)=>distance(p,q)<distance(p,best)?q:best,a[0]);
  if(!o){o={id:++g.inventory19.next,x:p.x,y:p.y,goods:empty()};a.push(o)}
  for(const k of keys)o.goods[k]+=goods[k]||0;return o
 }
 function init(g){
  if(!g.inventory19||!upgraded.has(g.inventory19))upgrade(g);
  if(!g.inventory19){g.inventory19={v:1,next:0,stores:{},packs:{},loot:[]};sync(g)}
  return g.inventory19
 }
 function sync(g){
  const q=g.inventory19;if(!q)return;
  if(!upgraded.has(q))upgrade(g);
  const sites=g.sites.filter(ready),current=new Map(sites.map(b=>[String(b.id),b])),fresh=[];
  // Preserve location history even if a site is removed by another subsystem.
  for(const [id,o] of Object.entries(q.stores))if(!current.has(id)){
   for(const k of keys)g.inv[k]=Math.max(0,g.inv[k]-o.goods[k]);pile(g,o,o.goods);delete q.stores[id]
  }
  for(const b of sites)if(!own(q.stores,b.id)){q.stores[b.id]={x:b.x,y:b.y,goods:empty(),hp:100};fresh.push(b)}
  const targets=sites.filter(available),storeOf=b=>q.stores[b.id].goods;
  for(const k of keys){
   let delta=g.inv[k]-total(g,k);
   if(delta>1e-7){
    // Dedicated storage receives incoming supplies first; keep reserves at the hall.
    const ordered=targets.slice().sort((a,b)=>(a.k==='hall')-(b.k==='hall')||storeOf(a)[k]-storeOf(b)[k]||a.id-b.id);
    for(const b of ordered){const n=Math.min(delta,Math.max(0,siteLimit(g,b,k)-storeOf(b)[k]));storeOf(b)[k]+=n;delta-=n;if(delta<=1e-7)break}
    // Old saves can exceed today's capacity after losing staff; preserve stock.
    if(delta>1e-7&&targets.length)storeOf(targets.find(b=>b.k==='hall')||targets[0])[k]+=delta;
   }else if(delta< -1e-7){
    for(const b of sites.slice().sort((a,b)=>storeOf(b)[k]-storeOf(a)[k]||a.id-b.id)){
     const n=Math.min(-delta,storeOf(b)[k]);storeOf(b)[k]-=n;delta+=n;if(delta>=-1e-7)break
    }
   }
  }
  // A completed warehouse gets its initial delivery from the existing reserves.
  // Only new structures receive this one-time division: theft never triggers refill.
  for(const b of fresh.filter(b=>b.k!=='hall'&&available(b)))for(const k of keys){
   const dest=storeOf(b);if(dest[k])continue;
   const donor=targets.filter(o=>o!==b).sort((a,c)=>storeOf(c)[k]-storeOf(a)[k])[0];
   if(donor){const n=Math.min(Math.floor(storeOf(donor)[k]*.5),siteLimit(g,b,k));storeOf(donor)[k]-=n;dest[k]+=n}
  }
 }
 const store=(g,id)=>g.inventory19?.stores[id];
 const pack=(g,id)=>g.inventory19?.packs[id];
 const cargo=(g,id)=>pack(g,id)?.goods||empty();
 const heroKey=id=>id==='host'||!id?'host':'peer-'+id;
 const armyKey=a=>(a.red?'red-':'army-')+a.id;
 const limit=(kind,a)=>kind==='hero'?36:Math.max(0,Math.min(400,4*a.n));
 function ensurePack(g,id,a,kind){
  let o=pack(g,id);if(!o)o=g.inventory19.packs[id]={kind,x:a.x,y:a.y,goods:empty()};
  o.x=a.x;o.y=a.y;return o
 }
 function prune(g,id){if(pack(g,id)&&!sum(cargo(g,id)))delete g.inventory19.packs[id]}
 function move(from,to,max,filter=keys){
  let n=0;for(const k of filter){const v=Math.min(Math.max(0,max-n),from[k]||0);from[k]-=v;to[k]=(to[k]||0)+v;n+=v}return n
 }
 function nearest(list,a,r){let best=null;for(const o of list){const d=distance(o,a);if(d<=r){r=d;best=o}}return best}
 function nearby(g,a,r){return nearest(g.inventory19?.loot||[],a,r)}
 function findStore(g,a,r){return nearest(g.sites.filter(available),a,r)}
 function collect(g,id,a,kind,pileId){
  init(g);sync(g);
  if(!a||kind!=='hero'&&!a.n)return 'No living carrier selected.';
  const r=kind==='hero'?62:105,p=pileId===undefined?nearby(g,a,r):g.inventory19.loot.find(o=>o.id===pileId);
  if(!p||distance(p,a)>r)return 'Move beside the dropped supplies first.';
  const room=limit(kind,a)-sum(cargo(g,id));if(room<1)return 'Inventory full. Deliver or drop your cargo.';
  const o=ensurePack(g,id,a,kind),n=move(p.goods,o.goods,room);
  if(!sum(p.goods))g.inventory19.loot.splice(g.inventory19.loot.indexOf(p),1);
  return n?'':'Nothing left to collect.'
 }
 function deposit(g,id,a,kind,siteId,cap){
  init(g);sync(g);
  const b=siteId===undefined?findStore(g,a,kind==='hero'?115:145):g.sites.find(b=>b.id===siteId&&available(b));
  if(!b||distance(a,b)>(kind==='hero'?115:145))return 'Move beside the chosen storage building.';
  const from=cargo(g,id),to=store(g,b.id).goods;
  let n=0;for(const k of keys){
   const room=Math.max(0,Math.min(siteLimit(g,b,k)-to[k],(k==='gold'?99999:cap)-g.inv[k]));
   const add=Math.min(from[k],room);from[k]-=add;to[k]+=add;g.inv[k]+=add;n+=add
  }
  prune(g,id);return n?'':'No cargo or the store is full.'
 }
 function withdraw(g,id,a,kind,siteId,k){
  init(g);sync(g);if(!keys.includes(k))return 'Unknown resource.';
  const b=g.sites.find(b=>b.id===siteId&&available(b));
  if(!b||distance(a,b)>(kind==='hero'?115:145))return 'Move beside the storage building.';
  const from=store(g,b.id).goods,room=limit(kind,a)-sum(cargo(g,id));
  const n=Math.min(10,room,from[k]);if(n<=0)return 'Inventory full or resource unavailable.';
  ensurePack(g,id,a,kind).goods[k]+=n;from[k]-=n;g.inv[k]-=n;return ''
 }
 function drop(g,id,a){
  const o=pack(g,id);if(!o||!sum(o.goods))return 'Nothing carried.';
  pile(g,a||o,o.goods);delete g.inventory19.packs[id];return ''
 }
 function transfer(g,fromId,from,toId,to,kind){
  if(!from||!to||distance(from,to)>100)return 'Move the company beside your lord.';
  const src=pack(g,fromId);if(!src||!sum(src.goods))return 'Nothing carried.';
  const room=limit(kind,to)-sum(cargo(g,toId));if(room<=0)return 'Destination inventory is full.';
  move(src.goods,ensurePack(g,toId,to,kind).goods,room);prune(g,fromId);return ''
 }
 function spill(g,b){
  if(!g.inventory19)return;
  sync(g);const o=store(g,b.id);if(!o)return;
  const goods=copy(o.goods);
  for(const k of keys){g.inv[k]-=goods[k];o.goods[k]=0}
  pile(g,b,goods);delete g.inventory19.stores[b.id];return goods
 }
 function raidTarget(g,a){
  if(!g.inventory19||a.sentry||a.campRaid!==undefined)return null;
  if(a.escape19)return a.escape19;
  if(a.id%2===0)return null;
  const stores=g.sites.filter(b=>b.k!=='hall'&&available(b)&&sum(store(g,b.id)?.goods)>0);
  return nearest(stores,a,650)
 }
 function retreat(g,a){
  const h=g.sites[0],ang=Math.atan2(a.y-h.y,a.x-h.x)||.1;
  // Leave the local valley rather than teleporting away with the supplies.
  a.to=null;a.escape19={x:h.x+Math.cos(ang)*1250,y:h.y+Math.sin(ang)*1250};
  if(typeof wet==='function'&&wet(a.escape19.x,a.escape19.y))a.escape19.x+=145;
 }
 function plunder(g,a,b,log){
  if(!g.inventory19||!available(b))return;
  sync(g);const st=store(g,b.id);if(!st)return;
  const key=armyKey(a),room=limit('army',a)-sum(cargo(g,key)),n=Math.min(12,room,sum(st.goods));
  if(n>0){
   const before=copy(st.goods),bag=ensurePack(g,key,a,'raider').goods;
   move(st.goods,bag,n);for(const k of keys)g.inv[k]-=before[k]-st.goods[k];
   log(g,'Raiders stole '+n+' supplies from '+(b.k==='hall'?'the high hall':b.k==='store'?'a granary':'a town centre')+'.')
  }
  // Only granaries are destructible stockpiles; hall/seat integrity is managed by the campaign.
  if(b.k==='store'){
   st.hp=Math.max(0,st.hp-Math.max(12,Math.ceil(a.n*1.4)));
   if(!st.hp){const goods=spill(g,b);log(g,'Granary destroyed · '+describe(goods)+' dropped.');retreat(g,a);return 'destroy'}
  }
  if(sum(cargo(g,key))>=(b.k==='store'?limit('army',a):Math.min(24,limit('army',a)))||!sum(st.goods))retreat(g,a)
 }
 function tick(g,cap,log,dt){
  if(!g.inventory19)return;
  const q=g.inventory19;sync(g);
  // Reconcile carrier positions and casualties; every lost carrier leaves its exact cargo.
  const live=new Map([...g.army,...g.foes].filter(a=>a.n).map(a=>[armyKey(a),a]));
  for(const [id,o] of Object.entries(q.packs)){
   if(o.kind==='hero')continue;
   const a=live.get(id);
   if(!a){drop(g,id,o);continue}
   o.x=a.x;o.y=a.y;
   const excess=sum(o.goods)-limit('army',a);
   if(excess>0){const spilled=empty();move(o.goods,spilled,excess);pile(g,a,spilled)}
   prune(g,id)
  }
  // Decisions at 4 Hz, not on every rendering frame.
  if(Math.floor(g.clock*4)===Math.floor((g.clock-dt)*4))return;
  for(const a of g.army){
   const key=armyKey(a);
   if(a.delivery19){
    const b=g.sites.find(b=>b.id===a.delivery19&&available(b));
    if(!b){delete a.delivery19;a.to=null;continue}
    if(distance(a,b)<=145){const why=deposit(g,key,a,'army',b.id,cap);delete a.delivery19;a.to=null;log(g,why||'Company delivered supplies to storage.')}
   }else if(a.pickup19){
    const p=q.loot.find(o=>o.id===a.pickup19);
    if(!p){delete a.pickup19;a.to=null;continue}
    if(distance(a,p)<=105){const why=collect(g,key,a,'army',p.id);delete a.pickup19;a.to=null;log(g,why||'Company collected dropped supplies.')}
   }else if(a.autoLoot19&&!a.to&&sum(cargo(g,key))<limit('army',a)&&nearby(g,a,105)){collect(g,key,a,'army')}
  }
  for(const a of g.foes){
   if(a.sentry||a.campRaid!==undefined||a.escape19||!a.n)continue;
   if(nearby(g,a,78)&&sum(cargo(g,armyKey(a)))<limit('army',a)){
    collect(g,armyKey(a),a,'raider');if(sum(cargo(g,armyKey(a)))>=Math.min(24,limit('army',a)))retreat(g,a)
   }
  }
 }
 function valid(g,bounds){
  const q=g.inventory19;if(q===undefined)return true;
  const num=n=>Number.isFinite(n)&&n>=0&&n<=1e8;
  const pos=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=bounds.left&&p.x<=bounds.right&&p.y>=bounds.top&&p.y<=bounds.bottom;
  const bag=b=>b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).every(k=>keys.includes(k))&&keys.every(k=>own(b,k)?num(b[k]):extra.includes(k)&&(g.inv[k]===undefined||g.inv[k]===0));
  const obj=o=>o&&typeof o==='object'&&!Array.isArray(o);
  if(!obj(q)||q.v!==1||!Number.isSafeInteger(q.next)||q.next<0||!obj(q.stores)||!obj(q.packs)||!Array.isArray(q.loot)||q.loot.length>512||Object.keys(q.packs).length>220||Object.keys(q.stores).length>3000)return false;
  const sites=new Map(g.sites.filter(ready).map(b=>[String(b.id),b]));
  if(Object.keys(q.stores).length!==sites.size||!Object.entries(q.stores).every(([id,o])=>sites.has(id)&&pos(o)&&o.x===sites.get(id).x&&o.y===sites.get(id).y&&bag(o.goods)&&Number.isFinite(o.hp)&&o.hp>0&&o.hp<=100))return false;
  if(!keys.every(k=>Math.abs(total(g,k)-(g.inv[k]??0))<1e-5))return false;
  const ids=new Set();if(!q.loot.every(o=>pos(o)&&Number.isSafeInteger(o.id)&&o.id>0&&o.id<=q.next&&!ids.has(o.id)&&ids.add(o.id)&&bag(o.goods)&&sum(o.goods)>0))return false;
  if(!Object.entries(q.packs).every(([id,o])=>pos(o)&&bag(o.goods)&&sum(o.goods)>0&&((o.kind==='hero'&&(id==='host'||/^peer-[a-f0-9]{24}$/.test(id))&&sum(o.goods)<=36)||(o.kind==='army'&&/^army-[1-9]\d*$/.test(id)&&g.army.some(a=>armyKey(a)===id&&sum(o.goods)<=limit('army',a)))||(o.kind==='raider'&&/^red-[1-9]\d*$/.test(id)&&g.foes.some(a=>armyKey(a)===id&&sum(o.goods)<=limit('army',a))))))return false;
  return [...g.army,...g.foes].every(a=>(a.delivery19===undefined||Number.isSafeInteger(a.delivery19)&&a.delivery19>0)&&(a.pickup19===undefined||Number.isSafeInteger(a.pickup19)&&a.pickup19>0)&&(a.autoLoot19===undefined||typeof a.autoLoot19==='boolean')&&(a.escape19===undefined||a.red&&pos(a.escape19)))
 }
 return {keys,names,sum,describe,init,sync,store,pack,cargo,heroKey,armyKey,limit,ready,available,nearby,findStore,collect,deposit,withdraw,drop,transfer,spill,pile,raidTarget,plunder,tick,valid,siteLimit,retreat};
})();
if(typeof module!=='undefined')module.exports=inventory19;
