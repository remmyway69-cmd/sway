'use strict';
// Private friend-to-friend cooperative play for the static Pages build.
// One host owns the simulation. Guests send input and checked strategy orders,
// not gold, positions, damage, scripts, or arbitrary modifications.
const NET_VERSION=22,NET_MAX=3,NET_CHUNK=8000,NET_LIMIT=1800000;
let netState=null,netHits=[],netStamp=0,netDialogBound=false,netLobbyMode14='coop',netRelay14=null;
const netMode14=m=>m==='duel'?'duel':'coop';
const netLabel14=m=>m==='duel'?'Rival Estates · PvP':'Co-op campaign';
const netGuest=()=>netState?.role==='guest';
const netSession=()=>!!netState;
const netCanSave=()=>!netGuest();
const netRenderStamp=()=>netState?netStamp:0;
const netNow=()=>typeof performance!=='undefined'?performance.now():Date.now();
const netOwn=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
const netName=v=>String(v||'').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,20)||'Companion';
const netPos=(p,b)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=b.left&&p.x<=b.right&&p.y>=b.top&&p.y<=b.bottom;
const netInt=(n,a=0,b=1e8)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const netNonce=()=>{const a=new Uint8Array(12);crypto.getRandomValues(a);return Array.from(a,n=>n.toString(16).padStart(2,'0')).join('')};
const netEsc=x=>String(x).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
function netBase64(b){
 let out='';for(let i=0;i<b.length;i+=8192)out+=String.fromCharCode(...b.subarray(i,i+8192));
 return btoa(out).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function netUnbase64(s){return Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
async function netEncode(type,id,sdp,mode='coop'){
 mode=netMode14(mode);let data=new TextEncoder().encode(JSON.stringify({v:NET_VERSION,type,id,sdp,mode})),tag='u';
 if(typeof CompressionStream!=='undefined'){
  const gz=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  if(gz.length<data.length){data=gz;tag='z'}
 }
 return 'TM22'+(mode==='duel'?'P':'C')+'-'+tag+netBase64(data)
}
async function netDecode(input,expected,mode='coop'){
 let str=String(input||'').trim();
 const found=str.match(/TM22([CP])-([zu])([A-Za-z0-9_-]+)/);
 const expectedMode=netMode14(mode);
 if(!found||found[0].length>60000)throw Error('Use a fresh V22 invitation from the same multiplayer lobby.');
 if((found[1]==='P'?'duel':'coop')!==expectedMode)throw Error('This invitation is for '+netLabel14(found[1]==='P'?'duel':'coop')+'. Open its matching lobby.');
 let bytes=netUnbase64(found[3]);
 if(found[2]==='z'){
  if(typeof DecompressionStream==='undefined')throw Error('Update your browser to read compressed invitations.');
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let chunks=[],size=0;
  while(true){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>90000){await reader.cancel();throw Error('Connection code too large.')}chunks.push(v.value)}
  bytes=new Uint8Array(size);let i=0;for(const a of chunks){bytes.set(a,i);i+=a.length}
 }
 const r=JSON.parse(new TextDecoder().decode(bytes));
 if(r.v!==NET_VERSION||r.mode!==expectedMode||r.type!==expected||typeof r.id!=='string'||!/^[a-f0-9]{24}$/.test(r.id)||typeof r.sdp!=='string'||r.sdp.length>80000||!r.sdp.startsWith('v=0'))throw Error('Connection code is for the wrong player or game version.');
 return r
}
function netDialog(){return document.getElementById('netDialog')}
function netShow(msg){if(netState)netState.status=msg;const o=document.getElementById('netStatus');if(o)o.textContent=msg}
function netSetButton(){
 const b=document.getElementById('netButton');if(!b)return;
 const duel=document.getElementById('duelButton12');if(duel)duel.textContent=netState?.mode==='duel'?'PvP · '+(netState.duelConnected||netState.ready?'Match':'Lobby'):'PvP';
 if(!netState||netState.mode==='duel'){b.textContent='Co-op';return}
 if(netGuest()){b.textContent=netState.ready?'Co-op · Guest':'Co-op · Joining';return}
 b.textContent='Co-op · '+(1+[...netState.peers.values()].filter(p=>p.open).length)+'/4'
}
// Co-op permissions are assigned by the host, NEVER by a guest packet.
// Adventurers are isolated from shared command state by default.
const netRoles13=['Adventurer','Builder','Commander','Steward'];
const netBuild13=new Set(['build','buildBatch13','road','fort','fixFort','upgrade','repair']);
const netArmy13=new Set(['move','shape','stance','raidGo','raidRecall','escortNear','escortDismiss','inventoryArmy19']);
function netPermission13(p,action){
 const r=netRoles13.includes(p.permission13)?p.permission13:'Adventurer';
 if(netBuild13.has(action)&&(r==='Builder'||r==='Steward'))return '';
 if(netArmy13.has(action)&&(r==='Commander'||r==='Steward'))return '';
 return 'Host-only order. Ask the host for the appropriate command permission.'
}
function netOrderGate13(p,m,now){
 const reason=netPermission13(p,m.action);if(reason)return reason;
 // Separate durable command quotas, so a malicious builder cannot consume
 // every stockpile in a single burst. Actual material checks still occur.
 if(!Number.isFinite(p.orderWindow13)||now-p.orderWindow13>=60000){p.orderWindow13=now;p.buildUsed13=0;p.armyUsed13=0}
 const building=netBuild13.has(m.action);
 const weight=m.action==='buildBatch13'?Math.min(16,Array.isArray(m.points)?m.points.length:16):m.action==='fort'||m.action==='road'?4:1;
 const k=building?'buildUsed13':'armyUsed13',max=building?16:40;
 if((p[k]||0)+weight>max)return 'Companion command limit reached. Ask the host to place further orders.';
 p[k]=(p[k]||0)+weight;
 return ''
}
function netLobby(prefill='',mode=netState?.mode||netLobbyMode14){
 const d=netDialog();if(!d)return;
 const r=netState;netLobbyMode14=netMode14(mode);
 if(r&&netMode14(r.mode)!==netLobbyMode14){netNotify('Leave '+netLabel14(r.mode)+' before opening '+netLabel14(netLobbyMode14)+'.');netLobbyMode14=netMode14(r.mode);return}
 const duel=netLobbyMode14==='duel';
 let body='<header style="position:static;height:auto;display:flex;justify-content:space-between"><small>THORNMERE • V22</small><button class="act" data-net="close">Close ×</button></header><h2 id="netTitle">'+netLabel14(netLobbyMode14)+'</h2>';
 if(!r&&duel&&typeof duelLocal12!=='undefined'&&duelLocal12){body+='<p>Your practice match is still active. Resume it or exit before starting an online match.</p><div class="actions"><button class="act active" data-net="duelOpen">Resume practice</button><button class="act" data-net="practiceExit14">Exit practice</button></div>'}
 else if(!r){
  body+=(duel?'<p>Separate 1v1 seasonal strategy match. Two players start with six villagers and build rival estates, scout, raid and siege. Your co-op and campaign worlds are untouched.</p>':'<p>Share a live 3D campaign with up to three friends. The host owns the settlement, saves and permission settings. Every companion has their own lord.</p>')+'<label for="netName">Your player name</label><input id="netName" maxlength="20" value="Player"><div class="actions">'+(duel?'<button class="act active" data-net="duelHost">Host PvP match · Quick room</button><button class="act" data-net="duelPractice">Practice vs AI</button>':'<button class="act active" data-net="host">Host co-op campaign · Quick room</button>')+'</div><label for="netInput">Join '+(duel?'a rival match':'a co-op world')+'</label><textarea id="netInput" spellcheck="false" placeholder="Paste '+(duel?'TM22P':'TM22C')+' invitation here">'+netEsc(prefill)+'</textarea><div class="actions"><button class="act" data-net="join">Join '+(duel?'rival':'friend')+'</button></div><details><summary>Manual connection / optional TURN relay</summary><p>Quick room uses a public signalling service. Manual invitations work without that service. Both still require a compatible WebRTC network.</p><button class="act" data-net="'+(duel?'manualDuelHost':'manualHost')+'">Host with manual invite</button><p>Direct connections use STUN. Strict NAT or firewalls may require your own TURN service. Both players must use V22.</p><label for="turnURL14">TURN URL</label><input id="turnURL14" placeholder="turn:relay.example.com:3478"><label for="turnUser14">TURN username</label><input id="turnUser14" autocomplete="off"><label for="turnPass14">TURN credential</label><input id="turnPass14" type="password" autocomplete="off"><p>Relay credentials stay in this browser session; they are not copied into invites or saves.</p></details>';
 }else if(r.role==='host'){
  const peers=[...r.peers.values()].filter(p=>p.open),pending=r.pending;
  body+='<div class="netPlayers"><span>'+netEsc(r.name)+' · Host</span>'+peers.map(p=>'<span>'+netEsc(p.name)+' · Connected</span>').join('')+'</div>'+(r.mode==='duel'?'<p>Rival Estates · one rival, private turn-based competition, separate economies and armies. Your campaign is paused.</p>':'<p>Friends share this world and resources. Guests begin as Adventurers. Assign building or army permission below. The host alone may dismantle, trade, release workers, recruit, spend council rewards or use destructive defences. Keep this game tab open.</p>');
  if(r.quick17){
   if(r.roomCode17){
    body+='<label for="quickCode17">Private room code</label><input id="quickCode17" readonly value="'+netEsc(r.roomCode17)+'"><label for="quickLink17">Discord invite link</label><input id="quickLink17" readonly value="'+netEsc(quickLink17(r.roomCode17,r.mode))+'"><div class="actions"><button class="act active" data-net="quickCopyLink">Copy invite link</button><button class="act" data-net="quickCopyCode">Copy room code</button></div><p>Send the link or code to friends. They click Join; no answer code needed. '+(r.mode==='duel'?'2':'4')+' players maximum.</p>'
   }else body+='<p>Registering private room with the connection service…</p>';
   if(!r.peers.size)body+='<button class="act" data-net="quickManual">Use manual connection instead</button>'
  }else if(pending){
   if(r.offerCode){
    const link=netInviteLink(r.offerCode);
    body+='<label for="netOffer">1. Send your friend this invite link in Discord</label><textarea id="netOffer" readonly spellcheck="false">'+netEsc(link)+'</textarea><div class="actions"><button class="act active" data-net="copyOffer">Copy invite link</button><button class="act" data-net="copyCode">Copy raw code</button></div><label for="netInput">2. Paste their answer code here</label><textarea id="netInput" spellcheck="false" placeholder="'+(duel?'TM22P-...':'TM22C-...')+'"></textarea><div class="actions"><button class="act active" data-net="answer">Connect friend</button><button class="act" data-net="cancelInvite">Cancel invitation</button></div>'
   }else body+='<p>Preparing a direct connection. Gathering network candidates may take several seconds.</p><div class="actions"><button class="act" data-net="cancelInvite">Cancel invitation</button></div>'
  }else if(peers.length<(r.mode==='duel'?1:NET_MAX))body+='<div class="actions"><button class="act active" data-net="invite">Invite a friend</button></div>';
  else body+=r.mode==='duel'?'<p>Both rival seats are occupied.</p>':'<p>Your four-player warband is full.</p>';
  for(const p of peers)body+='<div class="actions">'+(r.mode==='duel'?'':'<button class="act" data-net="role:'+p.id+'">'+netEsc(p.name)+' · '+(p.permission13||'Adventurer')+' ↻</button>')+'<button class="act" data-net="kick:'+p.id+'">Disconnect '+netEsc(p.name)+'</button></div>';
  body+='<div class="actions"><button class="act" data-net="'+(r.mode==='duel'?'duelOpen':'close')+'">'+(r.mode==='duel'?'Open rival match':'Return to game')+'</button><button class="act" data-net="leave">Close room</button></div>'
 }else{
  body+='<p>'+ (r.ready?(duel?'Your rival match is connected. Your campaign remains unchanged.':'You are a guest in your friend’s world. Their computer controls the simulation. Your local game and saves are untouched.'):r.quick17?'Connecting automatically. Keep the host and guest tabs open.':'Send the answer code back to the host in Discord, then wait for the host to accept it.')+'</p>';
  if(r.answerCode&&!r.ready)body+='<label for="netAnswer">Your answer code</label><textarea id="netAnswer" readonly spellcheck="false">'+netEsc(r.answerCode)+'</textarea><div class="actions"><button class="act active" data-net="copyAnswer">Copy answer code</button></div>';
  if(r.ready)body+='<div class="actions"><button class="act active" data-net="'+(r.mode==='duel'?'duelOpen':'close')+'">'+(r.mode==='duel'?'Open rival match':'Return to game')+'</button></div>';
  body+='<div class="actions"><button class="act" data-net="leave">Leave '+(duel?'PvP':'co-op')+' & return to my game</button></div>'
 }
 body+='<div id="netStatus" role="status">'+netEsc(r?.status||'Ready to host or join.')+'</div>';
 d.innerHTML=body;
 if(!d.open)d.showModal();
 if(!netDialogBound){netDialogBound=true;d.addEventListener('click',e=>{const b=e.target.closest('[data-net]');if(b){e.preventDefault();netLobbyAction(b.dataset.net)}})}
 keys={};
}
function netRefreshLobby(){if(netDialog()?.open)netLobby();netSetButton()}
function netClose(){const d=netDialog();if(d?.open)d.close()}
function netInviteLink(code){
 if(typeof location==='undefined')return code;
 const u=new URL(location.href);u.searchParams.set('v','22');u.searchParams.set('online',netState?.mode==='duel'?'pvp':'coop');u.searchParams.delete('menu');u.hash='join='+code;return u.href
}
async function netCopy(value,field){
 try{if(navigator.clipboard){await navigator.clipboard.writeText(value);netShow('Copied. Send it privately in Discord.');return}}catch(_){}
 const e=document.getElementById(field);if(e){e.focus();e.select();try{if(document.execCommand('copy')){netShow('Copied. Send it privately in Discord.');return}}catch(_){}}
 netShow('Select and copy the code with Ctrl+C, then paste into Discord.')
}
async function netLobbyAction(action){
 try{
  if(action==='close'){if(netState?.mode==='duel'&&typeof duelOpen12==='function'){duelOpen12();return}netClose();return}
  if(action==='duelPractice'){if(netLobbyMode14!=='duel'||netState)return;duelPractice12();return}
  if(action==='duelOpen'){netClose();duelOpen12();return}
  if(action==='practiceExit14'){duelCommand12('leave');netLobby('','duel');return}
  if(['host','duelHost','manualHost','manualDuelHost'].includes(action)){
   const manual=action.startsWith('manual'),duelHost=action.toLowerCase().includes('duel');
   if(netState||typeof duelLocal12!=='undefined'&&duelLocal12||!duelHost&&netLobbyMode14!=='coop'||duelHost&&netLobbyMode14!=='duel')throw Error('Choose the matching lobby before hosting.');
   netReadRelay14();
   if(typeof RTCPeerConnection==='undefined')throw Error('WebRTC unavailable in this browser. Use desktop Chrome, Edge or Firefox.');
   netState={role:'host',mode:netLobbyMode14,name:netName(document.getElementById('netName')?.value),peers:new Map(),pending:null,offerCode:'',status:'Room ready. Preparing the first invitation…',world:s,epoch:1,lastState:0,lastPose:0,fx:[],fxSeq:0};
   if(duelHost&&typeof duelHostInit12==='function')duelHostInit12(netState);else if(modal)openModal('');
   netRefreshLobby();if(manual)await netOffer();else await quickHost17(netState);return
  }
  if(action==='quickCopyLink'){await netCopy(quickLink17(netState.roomCode17,netState.mode),'quickLink17');return}
  if(action==='quickCopyCode'){await netCopy(netState.roomCode17,'quickCode17');return}
  if(action==='quickManual'){
   const r=netState;if(r?.role==='host'&&r.quick17&&!r.peers.size){r.quick17=false;r.broker17?.destroy();r.broker17=null;r.roomCode17='';await netOffer();netRefreshLobby()}return
  }
  if(action==='invite'){await netOffer();return}
  if(action==='cancelInvite'){
   if(netState?.pending){netDropHost(netState.pending);netState.status='Invitation canceled.';netRefreshLobby()}return
  }
  if(action==='join'){netReadRelay14();const name=netName(document.getElementById('netName')?.value),code=document.getElementById('netInput')?.value;if(quickRoom17(code))await quickGuest17(name,code,netLobbyMode14);else await netJoin(name,code,netLobbyMode14);return}
  if(action==='answer'){await netAccept(document.getElementById('netInput')?.value);return}
  if(action==='leave'){netLeave();return}
  if(action==='copyOffer'){await netCopy(netInviteLink(netState.offerCode),'netOffer');return}
  if(action==='copyCode'){await netCopy(netState.offerCode,'netOffer');return}
  if(action==='copyAnswer'){await netCopy(netState.answerCode,'netAnswer');return}
  if(action.startsWith('role:')){const r=netState,p=r?.role==='host'&&r.mode!=='duel'?r.peers.get(action.slice(5)):null;if(p){p.permission13=netRoles13[(netRoles13.indexOf(p.permission13)+1)%netRoles13.length];p.buildUsed13=p.armyUsed13=0;p.orderWindow13=netNow();netSend(p,{t:'result',text:'Host granted '+p.permission13+' permission.'});r.status=p.name+' · '+p.permission13;netRefreshLobby()}return}
 if(action.startsWith('kick:')){const p=netState?.peers.get(action.slice(5));if(p){netDropHost(p);if(typeof duelPeerLost12==='function'&&duelPeerLost12(netState,p)){}else netState.status='Companion disconnected.';netRefreshLobby()}return}
 }catch(err){netShow(err.message||'Could not create a direct connection.')}
}
function netReadRelay14(){
 const url=document.getElementById('turnURL14')?.value?.trim()||'';
 if(!url){netRelay14=null;return}
 const username=document.getElementById('turnUser14')?.value||'',credential=document.getElementById('turnPass14')?.value||'';
 if(!/^turns?:[^\s<>]{1,240}$/i.test(url)||!username||!credential||username.length>200||credential.length>300)throw Error('Enter a valid TURN URL, username and credential or leave them blank.');
 netRelay14={urls:url,username,credential}
}
function netNewPeerConnection(){
 if(typeof RTCPeerConnection==='undefined')throw Error('WebRTC unavailable in this browser.');
 // STUN discovers public endpoints; it is not a game server or TURN relay.
 return new RTCPeerConnection({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']},...(netRelay14?[netRelay14]:[])],iceCandidatePoolSize:1})
}
async function netGather(pc){
 if(pc.iceGatheringState==='complete')return;
 await new Promise(resolve=>{
  let timer;
  function done(){clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',change);resolve()}
  function change(){if(pc.iceGatheringState==='complete')done()}
  pc.addEventListener('icegatheringstatechange',change);timer=setTimeout(done,15000);change()
 })
}
function netSend(p,m){
 const motion=m.t==='poses'||m.t==='input',dc=motion&&p?.fast?.readyState==='open'?p.fast:p?.dc;if(!dc||dc.readyState!=='open'||motion&&dc.bufferedAmount>120000)return false;
 let data;try{data=JSON.stringify(m);if(data.length>30000||dc.bufferedAmount>1000000)return false;dc.send(data);return true}catch(_){return false}
}
// Reliable snapshots are paced instead of dropping the rest of a large
// packet when the RTC channel's buffer fills. Unreliable motion is separate.
function netPump14(p){
 const q=p?.txSnapshot,dc=p?.dc;if(!q||!dc||dc.readyState!=='open')return;
 while(q.i<q.total&&dc.bufferedAmount<180000){
  if(!netSend(p,{t:'part',seq:q.seq,i:q.i,total:q.total,epoch:q.epoch,data:q.raw.slice(q.i*NET_CHUNK,(q.i+1)*NET_CHUNK)}))break;
  q.i++
 }
 if(q.i===q.total)p.txSnapshot=null
}
function netSendParts(p,raw,epoch){
 if(raw.length>NET_LIMIT||!p.dc||p.txSnapshot)return false;
 p.txSnapshot={raw,epoch,total:Math.ceil(raw.length/NET_CHUNK),seq:++p.sequence,i:0};netPump14(p);return true
}
function netBindFast14(p,dc,room){
 if(room.mode==='duel'||dc.label!=='thornmere-coop-motion-22'){dc.close();return}
 p.fast=dc;dc.onmessage=e=>{
  if(netState!==room||typeof e.data!=='string'||e.data.length>30000)return;
  try{const m=JSON.parse(e.data);if(room.role==='host'&&m.t==='input')netReceiveHost(room,p,m);else if(room.role==='guest'&&m.t==='poses')netReceiveGuest(room,p,m)}catch(_){}
 }
}
function netMakePeer(id,pc){
 return {id,pc,dc:null,name:'Companion',open:false,h:null,act:null,input:{x:0,y:0,fast:false,at:0},time:0,sequence:0,rxAt:0,rxCount:0,permission13:'Adventurer',flood13:0}
}
function netSpawnHero(index){
 const h=newTraveller();h.x=keep.x+90+(index%2)*28;h.y=keep.y+80+Math.floor(index/2)*32;h.style=(index+1)%4;h.netHero=true;h.heading=0;
 h.visited=s.hero.visited;return h
}
function netBindPeer(p,dc,room){
 p.dc=dc;dc.bufferedAmountLowThreshold=64000;dc.onbufferedamountlow=()=>netPump14(p);
 dc.onopen=()=>{
  if(netState!==room){dc.close();return}
  if(p.open)return;p.open=true;
  if(room.role==='host'){
   if(typeof duelHostOpen12==='function'&&duelHostOpen12(room,p)){netRefreshLobby();return}
   room.pending=null;room.offerCode='';p.h=netSpawnHero([...room.peers.values()].indexOf(p));
   room.lastState=0;room.status='Companion connected. You can invite another friend.';netNotify('A companion joined your world.');
   netSend(p,{t:'welcome',v:NET_VERSION,mode:'coop',id:p.id,name:room.name});netBroadcastState(true)
  }else{
   room.status='Direct peer link established. Waiting for '+netLabel14(room.mode)+'…';
   netSend(p,{t:'hello',v:NET_VERSION,mode:netMode14(room.mode),name:room.name})
  }
  netRefreshLobby()
 };
 dc.onmessage=e=>{
  if(netState!==room||typeof e.data!=='string'||e.data.length>30000)return;
  try{const m=JSON.parse(e.data);if(!m||typeof m.t!=='string')return;
   if(room.role==='host')netReceiveHost(room,p,m);else netReceiveGuest(room,p,m)
  }catch(err){console.warn('Ignored co-op message',err?.message)}
 };
 dc.onclose=()=>netPeerLost(room,p,'Connection closed.');
 dc.onerror=()=>netPeerLost(room,p,'Direct connection error.');
 p.pc.onconnectionstatechange=()=>{
  const state=p.pc.connectionState;
  if(state==='failed'||state==='closed')netPeerLost(room,p,'Direct connection failed. A restrictive network may need a TURN relay.');
  else if(state==='disconnected'&&netState===room)netShow('Connection interrupted. WebRTC is attempting to reconnect…')
 }
}
function netNotify(t){if(typeof note==='function')note(t)}
async function netOffer(){
 const room=netState;
 if(room?.role!=='host'||room.pending)return;
 if(room.peers.size>=(room.mode==='duel'?1:NET_MAX))throw Error('The room is full.');
 const id=netNonce(),pc=netNewPeerConnection(),peer=netMakePeer(id,pc);
 room.peers.set(id,peer);room.pending=peer;room.offerCode='';room.status='Gathering connection candidates…';
 netBindPeer(peer,pc.createDataChannel('thornmere-'+netMode14(room.mode)+'-'+NET_VERSION,{ordered:true}),room);if(room.mode!=='duel')netBindFast14(peer,pc.createDataChannel('thornmere-coop-motion-22',{ordered:false,maxRetransmits:0}),room);netRefreshLobby();
 try{
  await pc.setLocalDescription(await pc.createOffer());await netGather(pc);
  if(netState!==room||room.pending!==peer)return;
  if(!/a=candidate:/i.test(pc.localDescription.sdp))throw Error('No network candidates found. Check browser network access or configure TURN.');
  room.offerCode=await netEncode('offer',id,pc.localDescription.sdp,room.mode);
  room.status='Send the invite to one friend, then paste their answer code.';
  netRefreshLobby()
 }catch(err){if(netState===room&&room.pending===peer){netDropHost(peer);room.status='Could not generate invite: '+err.message;netRefreshLobby()}}
}
async function netAccept(code){
 const room=netState,p=room?.pending;if(!p)throw Error('Create an invitation first.');
 const d=await netDecode(code,'answer',room.mode);
 if(netState!==room||room.pending!==p)return;
 if(d.id!==p.id)throw Error('This answer belongs to a different invitation.');
 await p.pc.setRemoteDescription({type:'answer',sdp:d.sdp});
 if(!p.open)netShow('Answer accepted. Connecting directly…');
 if(!p.open)setTimeout(()=>{if(netState===room&&room.pending===p&&!p.open)netShow('Still connecting. Both players must keep the page open. Strict NAT or firewalls may need a TURN relay.')},15000)
}
async function netJoin(name,code,mode=netLobbyMode14){
 if(netState||typeof duelLocal12!=='undefined'&&duelLocal12)throw Error('Leave your current multiplayer session before joining another.');
 mode=netMode14(mode);const d=await netDecode(code,'offer',mode),pc=netNewPeerConnection(),p=netMakePeer(d.id,pc);
 const room={role:'guest',mode,name,peer:p,id:d.id,status:'Gathering your connection candidates…',ready:false,backup:JSON.stringify(s),backupPaused:paused,backupSpeed:speed,backupStored:stored,
  avatarMap:new Map(),epoch:0,lastInput:0,incoming:null,lastFx:0,inputSeq:0,answerCode:'',worldPaused:true,worldSpeed:1};
 netState=room;paused=true;keys={};
 netRefreshLobby();pc.ondatachannel=e=>{const dc=e.channel;if(dc.label==='thornmere-'+mode+'-'+NET_VERSION)netBindPeer(p,dc,room);else if(dc.label==='thornmere-coop-motion-22')netBindFast14(p,dc,room);else dc.close()};
 pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(pc.connectionState))netPeerLost(room,p,'Direct connection failed. A restrictive network may need a TURN relay.')};
 try{
  await pc.setRemoteDescription({type:'offer',sdp:d.sdp});await pc.setLocalDescription(await pc.createAnswer());await netGather(pc);
  if(netState!==room)return;
  if(!/a=candidate:/i.test(pc.localDescription.sdp))throw Error('No network candidates found. Check browser network access or configure TURN.');
  room.answerCode=await netEncode('answer',d.id,pc.localDescription.sdp,mode);
  room.status='Copy your answer and send it to the host. Waiting for them to accept.';
  netRefreshLobby()
 }catch(err){if(netState===room){netLeave(false);netLobby();netShow('Could not join: '+err.message)}}
}
function netDropHost(p){
 const r=netState;if(r?.role!=='host')return;
 if(typeof inventory19!=='undefined'&&s.inventory19&&p.h)inventory19.drop(s,inventory19.heroKey(p.id),p.h);
 r.peers.delete(p.id);if(r.pending===p){r.pending=null;r.offerCode=''}
 p.open=false;
 try{p.fast?.close();p.dc?.close();p.pc.close()}catch(_){}
 netStamp++
}
function netPeerLost(room,p,msg){
 if(netState!==room||p.closed)return;
 p.closed=true;
 if(room.role==='host'){if(!room.peers.has(p.id))return;netDropHost(p);if(!(typeof duelPeerLost12==='function'&&duelPeerLost12(room,p)))room.status=msg;netNotify(msg);netRefreshLobby()}
 else{
  if(room.mode==='duel'&&typeof duelClose12==='function')duelClose12();room.ready=false;room.status=msg+' Leave the session to return to your game.';paused=true;keys={};netNotify(msg);netLobby()
 }
}
function netLeave(show=true){
 const room=netState;if(!room)return;
 if(typeof duelLeave12==='function')duelLeave12(room);
 netState=null;room.broker17?.destroy();netRelay14=null;netHits.length=0;netStamp++;keys={};
 if(room.role==='host'){
  for(const p of room.peers.values())try{if(typeof inventory19!=='undefined'&&s.inventory19&&p.h)inventory19.drop(s,inventory19.heroKey(p.id),p.h);netSend(p,{t:'bye'});p.fast?.close();p.dc?.close();p.pc.close()}catch(_){}
  netNotify(netLabel14(room.mode)+' closed.')
 }else{
  try{room.peer.fast?.close();room.peer.dc?.close();room.peer.pc.close()}catch(_){}
  // Guest never commits a host snapshot into their normal save slots.
  if(room.mode!=='duel')enter(JSON.parse(room.backup));paused=room.backupPaused;speed=room.backupSpeed;stored=room.backupStored;refresh(true);
  netNotify('Your local world has been restored.')
 }
 netSetButton();if(show)netClose()
}
function netReady(){
 netSetButton();
 const quick=quickRoom17(location.hash||'');
 if(quick){netLobby(quick.code,quick.mode);netShow('Private room invitation loaded. Enter your name and click Join. No answer code required.');return}
 const match=(location.hash||'').match(/(?:^#|&)join=(TM22([CP])-[zu][A-Za-z0-9_-]+)/);
 const online=new URLSearchParams(location.search).get('online');
 if(match){
  const link=match[1],mode=match[2]==='P'?'duel':'coop';try{history.replaceState(null,'',location.pathname+location.search)}catch(_){}
  netLobby(link,mode);netShow('Invitation loaded. Enter your name and choose Join '+(mode==='duel'?'rival':'friend')+'.')
 }else if(online==='coop'||online==='pvp')netLobby('',online==='pvp'?'duel':'coop')
 else if((location.hash||'').includes('join=')){netLobby('','coop');netShow('This invitation was created with an older build. Ask your friend for a new V22 invite.')}
}
function netHeroPose(h){
 return {x:h.x,y:h.y,z:h.z||0,vz:h.vz||0,vx:h.vx||0,vy:h.vy||0,heading:h.heading||0,energy:h.energy,vitality:h.vitality??100,hurtTime:h.hurtTime||0,safeTime:h.safeTime||0,wildAction:h.wildAction||null,wildCool:h.wildCool||0,phase:h.phase||0,
  stepping:!!h.stepping,running:!!h.running,mounted:!!h.mounted,style:h.style||0,weapon:h.weapon||'sword',ground:h.ground||'Road',target:h.target??0}
}
function netActPose(a){return a?{kind:a.kind,time:a.time,duration:a.duration}:null}
function netAvatars(room){
 const a=[{id:'host',name:room.name,h:netHeroPose(s.hero),act:netActPose(heroAct)}];
 for(const p of room.peers.values())if(p.open&&p.h)a.push({id:p.id,name:p.name,h:netHeroPose(p.h),act:netActPose(p.act)});
 return a
}
function netBroadcastState(force=false){
 const r=netState;if(r?.role!=='host')return;
 const ps=[...r.peers.values()].filter(p=>p.open&&p.named&&!p.txSnapshot);
 if(!ps.length)return;
 const now=netNow();
 if(!force&&now-r.lastState<250)return;
 r.lastState=now;
 if(typeof inventory19!=='undefined'&&s.inventory19){inventory19.sync(s);for(const p of ps){const bag=inventory19.pack(s,inventory19.heroKey(p.id));if(bag&&p.h){bag.x=p.h.x;bag.y=p.h.y}}}
 const raw=JSON.stringify({v:NET_VERSION,epoch:r.epoch,world:s,paused:!!(paused||modal||oldCam),speed,poseSeq:r.poseSeq14||0,avatars:netAvatars(r),fx:r.fx.slice(-32),fxSeq:r.fxSeq});
 for(const p of ps)netSendParts(p,raw,r.epoch)
}
function netCombatFX(a,b,n,meta){
 const r=netState;if(r?.role!=='host')return;
 const event={seq:++r.fxSeq,aid:a.id||0,bid:b?.id||0,x:a.x,y:a.y,bx:b?.x,by:b?.y,n:Math.max(0,Math.floor(n||0)),event:a.event||'',kind:a.k||a.kind||'',weapon:a.weapon||'',hero:!!(a===s.hero||a.netHero),type:a.type||''};
 if(a.event==='launch14')Object.assign(event,{aid:a.aid,shot:a.shot,tx:a.tx,ty:a.ty,z:a.z,ez:a.ez,arc:a.arc,duration:a.duration,bolt:!!a.bolt});
 if(a.event==='impact14')Object.assign(event,{shot:a.shot,z:a.z,material:a.material,bolt:!!a.bolt});
 if(meta?.projectile14)event.projectile14=true;
 r.fx.push(event);if(r.fx.length>64)r.fx.shift()
}
// State packets arrive only from the host selected via the invitation. Reject
// unsafe markup and unexpected object prototype keys before data reaches UI.
function netSafeParse(raw){
 if(typeof raw!=='string'||raw.length>NET_LIMIT)throw Error('World packet too large.');
 return JSON.parse(raw,(k,v)=>{
  if(k==='__proto__'||k==='constructor'||k==='prototype'||/[<>]/.test(k)||typeof v==='string'&&(/[<>]/.test(v)||v.length>20000)||typeof v==='number'&&!Number.isFinite(v))throw Error('Unsafe world packet');
  return v
 })
}
function netValidateWorld(g){
 if(g?.mapSeed22!==undefined&&(!Number.isInteger(g.mapSeed22)||g.mapSeed22<0||g.mapSeed22>0xffffffff))return false;
 if(!g||g.schema!==3||!g.hero||!g.inv||!netInt(g.day,1,1e8)||!Number.isFinite(g.clock)||!netInt(g.pop,0,100000)||!netPos(g.hero,borderland)||!Array.isArray(g.sites)||g.sites.length===0||g.sites.length>3000||g.sites[0].k!=='hall')return false;
 if(!Array.isArray(g.army)||g.army.length>68||!Array.isArray(g.foes)||g.foes.length>120||!Array.isArray(g.forts)||g.forts.length>160||!Array.isArray(g.hero.visited)||g.hero.visited.length>100)return false;
 if(!Object.keys(resources).every(k=>Number.isFinite(g.inv[k])&&g.inv[k]>=0))return false;
 if(typeof oreValid22==='function'&&!oreValid22(g))return false;
 if(typeof forestryValid22==='function'&&!forestryValid22(g))return false;
 if(!['Clear','Rain','Mist','Frost','Snow'].includes(g.weather))return false;if(typeof validFounding14==='function'&&!validFounding14(g))return false;
 if(g.identity13!==undefined){if(typeof identityClean13!=='function')return false;const q=identityClean13(g.identity13);if(Object.keys(q).some(k=>q[k]!==g.identity13[k]))return false}
 if(!g.sites.every(o=>netPos(o,borderland)&&netInt(o.id,1)&&netOwn(plans,o.k)&&netInt(o.lv,1,3)&&(o.rot===undefined||netInt(o.rot,0,3))))return false;
 if(typeof relicValid15==='function'&&!relicValid15(g)||typeof economyValid15==='function'&&!economyValid15(g)||typeof eventsValid15==='function'&&!eventsValid15(g))return false;
 if(typeof townCentresValid12==='function'&&!townCentresValid12(g))return false;
 if(typeof validateRoads12==='function'&&!validateRoads12(g,new Set([...g.sites,...g.forts,...g.army,...g.foes].map(o=>o.id))))return false;
 if(typeof validEcology22==='function'&&!validEcology22(g))return false;
 if(typeof inventory19!=='undefined'&&!inventory19.valid(g,borderland))return false;
 if(typeof tactics17!=='undefined'&&!tactics17.valid(g))return false;
 if(typeof validateWildlife12==='function'&&!validateWildlife12(g))return false;
 if(g.progress12&&typeof progressValid12==='function'&&!progressValid12(g,g.progress12))return false;
 if(!g.forts.every(o=>netPos(o,borderland)&&netInt(o.id,1)&&netOwn(works,o.kind)&&(o.yaw14===undefined||Number.isFinite(o.yaw14)&&Math.abs(o.yaw14)<=Math.PI)))return false;
 return [...g.army,...g.foes].every(o=>netPos(o,borderland)&&netInt(o.id,1)&&netInt(o.n,0,100)&&['Pikes','Bows','Axes'].includes(o.type))
}
function netReconcile(old,list){
 const map=new Map((old||[]).map(o=>[o.id,o]));
 return list.map(n=>{const o=map.get(n.id);if(!o)return n;for(const k of Object.keys(o))if(!netOwn(n,k))delete o[k];return Object.assign(o,n)})
}
function netLandKey(g){return (g.mapSeed22??'legacy')+'|'+(g.forestry22?.revision??0)+'|'+(typeof roadStamp12==='function'?roadStamp12(g)+'|':'')+ g.sites.map(o=>[o.id,o.lv,o.rot||0,!!o.breaking]).join(';')+'|'+g.forts.map(f=>f.id+':'+!!f.open+':'+(f.yaw14||0)).join(';')+'|'+(g.scars||[]).length+'|'+(g.remains||[]).length+'|'+(g.camps||[]).map(c=>c.state).join(',')}
function netReceiveGuest(room,p,m){
 if(m.t==='bye'){netPeerLost(room,p,'The host closed the room.');return}
 if(room.mode==='duel'){if(typeof duelReceiveGuest12==='function')duelReceiveGuest12(room,p,m);return}
 if(m.t.startsWith('duel-'))return;
 if(m.t==='result'){netNotify(String(m.text||'').slice(0,180));return}
 if(m.t==='welcome'){if(m.v!==NET_VERSION||m.mode!=='coop'||m.id!==room.id)return;room.status='Receiving the host world…';return}
 if(m.t==='poses'&&room.ready&&m.epoch===room.epoch){if(!netInt(m.seq,1)||m.seq<=(room.poseSeq14||0))return;room.poseSeq14=m.seq;netApplyAvatars(room,m.avatars,false);return}
 if(m.t!=='part'||!netInt(m.seq,1)||!netInt(m.i,0,NET_LIMIT/NET_CHUNK)||!netInt(m.total,1,Math.ceil(NET_LIMIT/NET_CHUNK))||m.i>=m.total||typeof m.data!=='string'||m.data.length>NET_CHUNK||!netInt(m.epoch,1))return;
 if(m.i===0)room.incoming={seq:m.seq,total:m.total,parts:[],epoch:m.epoch};
 const q=room.incoming;
 if(!q||q.seq!==m.seq||q.total!==m.total||q.parts.length!==m.i||q.epoch!==m.epoch){room.incoming=null;return}
 q.parts.push(m.data);
 if(q.parts.length===q.total){
  room.incoming=null;
  const packet=netSafeParse(q.parts.join(''));
  if(packet.v===NET_VERSION&&packet.epoch===q.epoch&&netValidateWorld(packet.world))netApplySnapshot(room,packet)
 }
}
function netValidPose(a){
 return a&&typeof a.id==='string'&&(a.id==='host'||/^[a-f0-9]{24}$/.test(a.id))&&netPos(a.h,borderland)&&Number.isFinite(a.h.heading)&&Number.isFinite(a.h.energy)&&Number.isFinite(a.h.z)&&a.h.z>=0&&a.h.z<=300&&Number.isFinite(a.h.phase)&&Number.isFinite(a.h.vx)&&Number.isFinite(a.h.vy)&&Number.isFinite(a.h.vz)&&netInt(a.h.style,0,3)
}
function netApplyAvatars(room,list,snap){
 if(!Array.isArray(list)||list.length<1||list.length>4||!list.every(netValidPose))return;
 const seen=new Set();
 for(const a of list){
  seen.add(a.id);let e=room.avatarMap.get(a.id);
  const h=netHeroPose(a.h),act=a.act&&['attack','spearAttack','bowAttack','axeAttack','loot'].includes(a.act.kind)&&Number.isFinite(a.act.time)&&Number.isFinite(a.act.duration)&&a.act.duration>.1&&a.act.duration<3?{kind:a.act.kind,time:clamp(a.act.time,0,a.act.duration),duration:a.act.duration}:null;
  h.weapon=['sword','spear','bow','axe'].includes(h.weapon)?h.weapon:'sword';
  if(h.wildAction&&(!['hunt','fish','harvest'].includes(h.wildAction.kind)||!Number.isFinite(h.wildAction.time)||!Number.isFinite(h.wildAction.duration)||h.wildAction.duration<.5||h.wildAction.duration>5||!netPos(h.wildAction.target,borderland)))h.wildAction=null;
  h.vitality=Number.isFinite(h.vitality)?clamp(h.vitality,0,100):100;h.ground=['Road','Grass','Sand','Snow','Mud','Heather'].includes(h.ground)?h.ground:'Road';
  if(!e){e={name:netName(a.name),current:{...h},goal:h,act};room.avatarMap.set(a.id,e)}
  e.name=netName(a.name);e.goal=h;e.act=act;
  if(snap||Math.hypot(e.current.x-h.x,e.current.y-h.y)>300)Object.assign(e.current,h)
 }
 for(const id of room.avatarMap.keys())if(!seen.has(id))room.avatarMap.delete(id);
 const mine=room.avatarMap.get(room.id);
 if(mine&&snap){const target=s.hero?.target;Object.assign(s.hero,mine.current);if(target!==undefined)s.hero.target=target}
 netStamp++
}
function netApplySnapshot(room,packet){
 const world=packet.world,claimed=world.hero.visited.slice(),first=!room.ready||room.epoch!==packet.epoch;
 room.worldPaused=!!packet.paused;room.worldSpeed=[1,2,4].includes(packet.speed)?packet.speed:1;
 if(first){
  room.epoch=packet.epoch;room.poseSeq14=packet.poseSeq||0;room.avatarMap.clear();room.lastFx=packet.fxSeq||0;
  enter(world);room.ready=true;oldCam=null;openModal('');paused=room.worldPaused;speed=room.worldSpeed;
  netApplyAvatars(room,packet.avatars,true);
  if(packet.avatars?.some(a=>a.id===room.id)) {
   const p=s.hero;center(p,4.3);
   startWalk();paused=room.worldPaused;speed=room.worldSpeed
  }
  room.status='Connected to your friend. The host owns this world. F explores / returns to strategy.';netSetButton();
  netClose();netNotify('Co-op connected · F to explore or return to strategy')
 }else{
  const oldLand=netLandKey(s),oldHero=s.hero;
  const oldEntities=new Map([...s.army,...s.foes,...s.forts,...s.sites].map(o=>[o.id,o]));
  const oldLog=s.log?.[0]?.t,oldDay=s.day,oldHall=s.hall,oldOver=s.over,oldVictory=s.victory;
  for(const key of ['sites','army','foes','forts','camps'])if(Array.isArray(world[key]))world[key]=netReconcile(s[key],world[key]);
  world.hero=oldHero;
  oldHero.visited=claimed;
  for(const k of Object.keys(s))if(!netOwn(world,k))delete s[k];
  Object.assign(s,world);if(typeof identityHeader13==='function')identityHeader13();
  if(netLandKey(s)!==oldLand){dirty=true;landStamp=''}
  if(unitID&&!s.army.some(b=>b.id===unitID))unitID=0;
  if(plotID&&!s.sites.some(b=>b.id===plotID))plotID=0;
  if((packet.poseSeq||0)>=(room.poseSeq14||0)){room.poseSeq14=packet.poseSeq||0;netApplyAvatars(room,packet.avatars,false)}
  netReplayFX(room,packet.fx,oldEntities);
  if(typeof soundEvent==='function'&&(s.over&&!oldOver||s.victory&&!oldVictory)){soundEvent(s.over?'defeat':'victory');netNotify(s.over||'The valley stands victorious.')}
  if(oldLog!==s.log?.[0]?.t||oldDay!==s.day||oldHall!==s.hall)refresh()
 }
 paused=room.worldPaused;speed=room.worldSpeed;
 // Refresh resource values at snapshot cadence; avoid replacing active menus.
 if(first)refresh(true);else {
  for(const k of Object.keys(resources))el('v'+k).textContent=s.inv[k];
  el('vfolk').textContent=s.pop;el('vmood').textContent=s.mood+'%';
  el('tempo').textContent=paused?'Paused · host':speed+'× · host';
  if(typeof drawPanel==='function'&&panel&&!el('panel').matches(':hover')&&!modal&&netNow()-(room.lastPanel||0)>1000){room.lastPanel=netNow();drawPanel()}
 }
}
function netReplayFX(r,list,oldEntities){
 if(!Array.isArray(list))return;
 for(const e of list){
  if(!e||!netInt(e.seq,1)||e.seq<=r.lastFx)continue;r.lastFx=e.seq;
  if(e.event==='launch14'||e.event==='impact14'){
   if(typeof flightFX14==='function'&&netPos(e,borderland)&&netInt(e.shot,1)&&Number.isFinite(e.z)&&Math.abs(e.z)<1000){
    if(e.event==='launch14'&&netPos({x:e.tx,y:e.ty},borderland)&&Number.isFinite(e.ez)&&Math.abs(e.ez)<1000&&e.duration>=.2&&e.duration<=1.18&&e.arc>=0&&e.arc<=90&&Math.hypot(e.tx-e.x,e.ty-e.y)<=500)flightFX14(e);
    else if(e.event==='impact14'&&['unit','stone','wood','earth'].includes(e.material))flightFX14(e)
   }
   continue
  }
  if(e.event&&netPos(e,borderland)){if(['blast','crash','wood','arrowhit','steel','hammer','break'].includes(e.event))burst(e.x,e.y,e.event);continue}
  const a=e.hero&&netPos(e,borderland)?{netHero:true,weapon:e.weapon,x:e.x,y:e.y}:oldEntities.get(e.aid),b=oldEntities.get(e.bid);
  if(b&&a&&netInt(e.n,0,100)){try{combatFX(a,b,e.n,e.projectile14===true?{projectile14:true}:undefined)}catch(_){}}
  else if(Number.isFinite(e.bx)&&Number.isFinite(e.by)&&netPos({x:e.bx,y:e.by},borderland)){burst(e.bx,e.by,e.type==='Bows'?'arrowhit':'steel')}
 }
}
function netReceiveHost(room,p,m){
 if(!p.open)return;
 const now=netNow();if(now-p.rxAt>=1000){p.flood13=p.rxCount>80?(p.flood13||0)+1:Math.max(0,(p.flood13||0)-1);p.rxAt=now;p.rxCount=0}
if(p.flood13>=3){netPeerLost(room,p,'Companion disconnected for sustained message flooding.');return}
if(++p.rxCount>45)return;
 if(room.mode==='duel'){if(typeof duelReceiveHost12==='function')duelReceiveHost12(room,p,m);return}
 if(m.t.startsWith('duel-'))return;
 if(m.t==='hello'&&m.v===NET_VERSION&&m.mode==='coop'&&!p.named){p.named=true;p.name=netName(m.name);room.status=p.name+' connected.';netBroadcastState(true);netRefreshLobby();return}
 if(!p.named)return;
 if(m.t==='input'){
  if(!Number.isFinite(m.x)||!Number.isFinite(m.y)||Math.abs(m.x)>1.5||Math.abs(m.y)>1.5)return;
  if(!netInt(m.seq,1)||m.seq<=(p.inputSeq14||0))return;p.inputSeq14=m.seq;
  p.input={x:clamp(m.x,-1,1),y:clamp(m.y,-1,1),fast:m.fast===true,at:now};return
 }
 if(m.t==='act'){if(now-(p.lastAction||-1000)<100)return;p.lastAction=now;const err=netRemoteAction(p,m);if(err)netSend(p,{t:'result',text:err});return}
 if(m.t==='order'){
  if(now-(p.lastOrder||-1000)<160)return;p.lastOrder=now;const gate=netOrderGate13(p,m,now),err=gate||netOrder(p,m);netSend(p,{t:'result',text:err||'Order accepted by host.'});if(!err){check(s);refresh();netBroadcastState(true)}
 }
}
function netRemoteAction(p,m){
 const h=p.h;if(!h||s.over||s.realm?.finished||s.battle&&s.victory)return 'The current realm is not active.';
 if(m.action==='heraldry'){h.style=((h.style||0)+1)%4;return ''}
 if(m.action==='weapon'){if(p.act||h.wildAction)return 'Finish the attack first.';if(typeof setHeroWeapon!=='function')return 'Weapon selection unavailable.';return setHeroWeapon(h,typeof m.arg==='string'?m.arg:'')?'':'Unknown weapon.'}
 if(paused||modal||oldCam)return 'The host has paused the world.';
 if(p.act||h.wildAction||h.z||h.vz)return 'Finish the current movement or action.';
 if(m.action==='inventoryHero19'){
  if(typeof inventoryCommand19!=='function'||!Array.isArray(m.parts)||m.parts.length<2||m.parts.length>4||m.parts[0]!=='inv19hero'||!m.parts.every(v=>typeof v==='string'&&v.length<24))return 'Invalid inventory command.';
  return inventoryCommand19(s,h,p.id,m.parts)
 }
 if(['wildlife','wildlifeHunt','wildlifeFish','wildlifeHarvest'].includes(m.action))return typeof wildHeroAction==='function'?wildHeroAction(s,h,m.action==='wildlifeHunt'?'hunt':m.action==='wildlifeFish'?'fish':m.action==='wildlifeHarvest'?'harvest':'auto',m.action==='wildlifeHunt'?m.targetID:undefined):'Wildlife unavailable.';
 if(m.action==='guard17')return typeof tactics17!=='undefined'?tactics17.guard(s,h):'Guard unavailable.';
 if(m.action==='mount'){h.mounted=!h.mounted;return ''}
 if(m.action==='jump'){return vault(h)?'':'Not ready to jump.'}
 if(m.action==='strike'){
  const w=typeof weaponSpec==='function'?weaponSpec(h):{range:50,cost:10,duration:.706,contact:.54,clip:'attack',foley:'swish',damage:13};
  if(h.energy<w.cost)return 'Rest to regain stamina.';
  const aim=netPos(m.aim,borderland)?m.aim:s.foes.filter(b=>dist(b,h)<w.range+75).sort((a,b)=>dist(a,h)-dist(b,h))[0];
  h.energy-=w.cost;h.mounted=false;h.vx=h.vy=0;h.stepping=false;if(aim)h.heading=headingTo(h,aim);
  p.act={kind:w.clip,time:0,duration:w.duration,contact:w.contact,damage:w.damage,range:w.range,resolved:false,weapon:w.id||'sword'};
  if(w.id!=='bow'&&typeof foley==='function')foley(w.foley||'swish',h.x,h.y);return ''
 }
 if(m.action==='claim'){
  h.visited=s.hero.visited;
  const field=typeof inventory19!=='undefined'?inventory19.nearby(s,h,62):null;
  const chest=!field?s.caches?.filter(c=>dist(c,h)<31).sort((a,b)=>dist(a,h)-dist(b,h))[0]:null,post=!field&&!chest?waypostAt(h):null;
  if(!field&&!chest&&(!post||h.visited.includes(post.id)))return 'Move beside an unclaimed chest or landmark.';
  h.mounted=false;h.vx=h.vy=0;h.stepping=false;h.heading=headingTo(h,field||chest||post);
  p.act={kind:'loot',time:0,duration:1.18,contact:.54,resolved:false,chest,post,field19:field?.id};return ''
 }
 return 'Unknown player action.'
}
function netTickRemote(p,dt){
 const h=p.h;if(!h)return;h.visited=s.hero.visited;
 if(typeof wildHeroStep==='function'){const busy=!!h.wildAction;wildHeroStep(s,h,dt);if(busy)return}
 if(!p.act){
  const input=netNow()-p.input.at<750?p.input:{x:0,y:0,fast:false};
  const event=travelTick(h,input,{sites:s.sites,hall:s.hall,weather:s.weather,near:allTerrain,roads:segments,forts:s.forts,paths:paths3,roads12:s.roads12,roadRevision12:s.roadRevision12},dt);
  if(event&&typeof footfall==='function'&&typeof cam!=='undefined'&&dist(h,cam)<250)footfall(event,h);
  return
 }
 const a=p.act;a.time+=dt;
 if(!a.resolved&&a.time>=a.duration*a.contact){
  a.resolved=true;
  if(a.kind==='loot'){
   if(a.field19!==undefined){
    const why=inventory19.collect(s,inventory19.heroKey(p.id),h,'hero',a.field19);if(why)netSend(p,{t:'result',text:why});else netSend(p,{t:'result',text:'Supplies added to your own pack.'})
   }else if(a.chest&&s.caches.includes(a.chest)&&dist(h,a.chest)<31){
    const reward=a.chest.spoils?{gold:8,gear:2}:{gold:6};
    change(s,reward);if(typeof relicLoot15==='function')relicLoot15(s,a.chest);s.caches.splice(s.caches.indexOf(a.chest),1);log(s,p.name+' salvaged · '+costs(reward));burst(a.chest.x,a.chest.y,'coins');netNotify(p.name+' found supplies.')
   }else if(a.post&&dist(h,a.post)<115&&!h.visited.includes(a.post.id)){
    // Visit uses the same shared world, inventory and once-only claim list.
    const main=s.hero;s.hero=h;try{const err=visitPost(s);if(err)netSend(p,{t:'result',text:err})}finally{s.hero=main}
    netNotify(p.name+' discovered '+a.post.name);netSend(p,{t:'result',text:'Discovered '+a.post.name+' · shared supplies earned'})
   }
  }else if(a.weapon==='bow'&&typeof physics14!=='undefined'){physics14.heroBow(s,{...h,netHero:true},combatFX)}
  else{
   let target=typeof getWeaponTarget==='function'?getWeaponTarget(h):s.foes.filter(g=>dist(h,g)<=a.range&&Math.cos(headingTo(h,g)-(h.heading||0))>.29).sort((a,b)=>dist(h,a)-dist(h,b))[0];
   if(target&&target.n>0)netHits.push({hero:{...h,netHero:true},id:target.id,damage:a.damage})
  }
 }
 if(a.time>=a.duration)p.act=null
}
function netOrder(p,m){
 if(s.over||s.realm?.ready||s.realm?.finished||s.battle&&s.victory)return 'The world is not accepting new orders.';
 const action=m.action,arg=m.arg,id=m.id;
 if(action==='inventoryArmy19'){
  if(typeof inventoryCommand19!=='function'||!Array.isArray(m.parts)||m.parts.length<3||m.parts.length>4||m.parts[0]!=='inv19army'||!m.parts.every(v=>typeof v==='string'&&v.length<24))return 'Invalid cargo order.';
  if(['drop','tohero'].includes(m.parts[1]))return 'Only the host may remove shared army cargo.';
  return inventoryCommand19(s,p.h,p.id,m.parts)
 }
 const unit=netInt(id)?s.army.find(a=>a.id===id):null,b=netInt(id)?s.sites.find(a=>a.id===id):null,f=netInt(id)?s.forts.find(a=>a.id===id):null;
 if(action==='buildBatch13'){
  if(typeof arg!=='string'||arg==='hall'||!netOwn(plans,arg)||!Array.isArray(m.points)||m.points.length<1||m.points.length>16||!m.points.every(q=>netPos(q,borderland)&&netInt(q.rot,0,3)))return 'Invalid construction batch.';
  if([...netState.peers.values()].some(p=>p.h&&m.points.some(q=>dist(p.h,q)<77)))return 'Move companions clear of the plots.';
  const fail=buildBatch13(s,arg,m.points);if(!fail){for(const q of m.points)clearTrees(q.x,q.y,90);dirty=true;foley('hammer',m.points[0].x,m.points[0].y)}return fail
 }
 if(action==='build'){
  if(typeof arg!=='string'||arg==='hall'||!netOwn(plans,arg)||!netPos(m.point,borderland))return 'Invalid building location or plan.';
  const q=m.point;if([...netState.peers.values()].some(p=>p.h&&dist(p.h,q)<77))return 'Move companions clear of this plot.';
  const fail=build(s,arg,q.x,q.y);if(!fail){clearTrees(q.x,q.y,90);dirty=true;foley('hammer',q.x,q.y)}return fail
 }
 if(action==='road'){
  if(typeof isRoadPlan12!=='function'||!isRoadPlan12(arg)||!netPos(m.a,borderland)||!netPos(m.b,borderland)||m.control!=null&&!netPos(m.control,borderland))return 'Invalid road plan.';
  const fail=placeRoad12(s,arg,m.a,m.b,m.cross===true,m.control||null);if(!fail){dirty=true;landStamp='';foley('build',m.b.x,m.b.y)}return fail
 }
 if(action==='roadRemove12')return typeof removeRoad12==='function'&&netInt(id,1)?removeRoad12(s,id):'Invalid road.';
 if(action==='charter12')return typeof progressOrder12==='function'&&typeof arg==='string'?progressOrder12(s,arg):'Invalid estate charter.';
 if(action==='npcWildOrder')return typeof assignNPCWildOrder==='function'&&netInt(id,0,479)&&['hunt','fish'].includes(arg)?assignNPCWildOrder(s,id,arg):'Invalid wildlife order.';
 if(action==='escortNear'||action==='escortDismiss')return typeof escortQuick12==='function'?escortQuick12(s,p.h,action==='escortDismiss',p.id):'Escort unavailable.';
 if(action==='fort'){
  if(!netOwn(works,arg)||!netPos(m.a,borderland)||!netPos(m.b,borderland)||m.control!=null&&!netPos(m.control,borderland)||m.angle!=null&&(!Number.isFinite(m.angle)||Math.abs(m.angle)>Math.PI))return 'Invalid defensive plan.';
  const parts=m.layout14===true?fortPlan14(arg,m.a,m.b,m.cross===true,m.control||null,m.angle):fortLine(arg,m.a,m.b,m.cross===true);
  if(parts.some(f=>[...netState.peers.values()].some(p=>p.h&&wallGap(p.h,f)<11)))return 'Move companions clear of the building site.';
  const fail=erect(s,parts);if(!fail){for(const f of parts)clearTrees(f.x,f.y,34);dirty=true;foley('hammer',m.b.x,m.b.y)}return fail
 }
 if(action==='move'){
  if(!unit||!netPos(m.point,borderland))return 'Select a friendly company and a valid destination.';
  const q=m.point,c=campAt(s,q.x,q.y,120);
  if(c&&c.state!=='captured')return orderCampRaid(s,c.id,unit.id);
  if(wet(q.x,q.y)&&!bridge(q.y))return 'Choose dry land beyond the ford.';
  if(unit.raidCamp!==undefined){const fail=recallCampRaid(s,unit.id);if(fail)return fail}
  delete unit.pickup19;delete unit.delivery19;if(typeof escortCancel12==='function')escortCancel12(unit);unit.to={x:q.x,y:q.y};return ''
 }
 if(action==='npcWork')return typeof assignNPCOrder==='function'&&netInt(id,0,479)&&netInt(m.site,0)?assignNPCOrder(s,id,m.site):'Invalid worker order.';
 if(action==='raidGo')return unit&&netInt(arg,0,1000)?orderCampRaid(s,arg,unit.id):'Select a friendly company and camp.';
 if(action==='raidRecall')return unit?recallCampRaid(s,unit.id):'Select a friendly company.';
 if(action==='raise'){const order=typeof townCentreOrder12==='function'?townCentreOrder12(arg):['Pikes','Bows','Axes'].includes(arg)?{type:arg,id:0}:null;return order?muster(s,order.type,order.id,order.count||1):'Invalid company type.';}
 if(action==='stance'){if(typeof orderEscort12==='function')return orderEscort12(s,unit,arg,p.id);if(!unit||!['Guard','Advance','Hold'].includes(arg))return 'Invalid unit or stance.';unit.stance=arg;unit.to=null;return ''}
 if(action==='shape'){if(!unit||!['Line','Square','Ranks'].includes(arg))return 'Invalid unit or formation.';unit.shape=arg;return ''}
 if(action==='refill'){
  if(!unit||!can(s,{gear:5,gold:8})||unit.n>=unit.max||spare(s)<1)return 'Requires casualties, 5 arms, 8 crowns and a free worker.';
  unit.n=Math.min(unit.n+5,unit.max);unit.grit=100;change(s,{gear:5,gold:8},-1);assign(s);return ''
 }
 if(action==='upgrade'){if(!b)return 'Select a building.';const err=upgrade(s,b);if(!err){dirty=true;foley('upgrade',b.x,b.y)}return err}
 if(action==='toggle'){const plot=s.sites.find(o=>o.id===arg);if(!plot)return 'Select a building.';plot.open=!plot.open;assign(s);return ''}
 if(action==='confirmremove'){if(!b||b.k==='hall'||!dismantle(s,b))return 'This building cannot be dismantled.';dirty=true;return ''}
 if(action==='buy'||action==='sell')return ['wood','grain','food','stone','iron','gear','coal','goldore'].includes(arg)?trade(s,arg,action==='buy'):'Invalid commodity.';
 if(action==='fixFort'||action==='useFort'||action==='removeFort'){
  if(!f)return 'Select a defence.';
  const fail=operate(s,f,action==='fixFort'?'repair':action==='removeFort'?'salvage':'use');if(!fail){dirty=true;landStamp='';if(action==='removeFort')burst(f.x,f.y,'break');else foley(action==='fixFort'?'hammer':f.kind==='bell'?'peal':f.kind==='keg'?'fuse':'wood',f.x,f.y)}return fail
 }
 if(action==='repair'){
  if(s.hall===100)return 'The hall is already sound';
  if(s.inv.stone<8)return 'Repairs require 8 stone';
  s.hall=Math.min(100,s.hall+35);s.inv.stone-=8;return ''
 }
 return 'Only the host may issue this order.'
}
function netGuestSend(m){
 if(!netState?.ready||!netSend(netState.peer,m)){netNotify('Not connected to the host.');return false}
 return true
}
function netIssue(key){
 if(key==='duelLobby12'){if(typeof duelActive12==='function'&&duelActive12())duelOpen12();else netLobby('','duel');return true}
 if(key==='multiplayer'){if(typeof duelLocal12!=='undefined'&&duelLocal12){netNotify('Exit your practice match first.');return true}netLobby('','coop');return true}
 if(typeof duelActive12==='function'&&duelActive12())return true;
 const r=netState;if(!r)return false;
 const [cmd,arg,arg2]=key.split(':');
 if(r.role==='guest'&&/^inv19(?:hero|army):/.test(key)){
  netGuestSend({t:cmd==='inv19hero'?'act':'order',action:cmd==='inv19hero'?'inventoryHero19':'inventoryArmy19',parts:key.split(':')});return true
 }
 if(r.role==='host'){
  if(['load','start','long','resetRealm','dynasty','dynastyEstablished14','importNow','importFile'].includes(cmd)){netNotify('Close the co-op room before replacing the current world.');return true}
  return false
 }
 if(cmd==='street13'&&!exploring){if(r.ready){startWalk();paused=r.worldPaused;speed=r.worldSpeed;if(exploring)streetMode13(1)}return true}
 if(cmd==='resume'&&(s.over||s.realm?.ready||s.battle&&s.victory)){openModal('');return true}
 if(['inventory19','inv19locate','layoutMode14','main13','character13','identitySave13','palette13','vista13','street13','multiPlot13','skyToggle','skyZone','multiplayer','turnL','turnR','pitch','hud','home','alert','in','out','unpin','focusNpc','survey','goHall','back','menu','resume','sound','music','musicQuick','nature','realm','build','ledger','council','army','raids','chronicle','help','writ','tab','marker','select','find','sort','view','raidFocus','raidRegion','raidSelect','unitFocus','buildTab','contracts15','eventboard15','reliquary15','fortify','place','rotate','remove','npcTalk','npcAssign','roadFocus12','musterSeat12'].includes(cmd))return false;
 if(!r.ready){netNotify('Wait for the host connection.');return true}
 if(cmd==='guard17'){netGuestSend({t:'act',action:'guard17'});return true}
 if(cmd==='wander'||cmd==='goWalk'){
  if(cmd==='goWalk')openModal('');
  if(exploring&&cmd==='wander')endWalk();else{startWalk();paused=r.worldPaused;speed=r.worldSpeed;walkHint()}return true
 }
 if(['mount','jump','claim','strike','heraldry','weapon','wildlife','wildlifeHunt','wildlifeFish','wildlifeHarvest'].includes(cmd)){
  if(cmd!=='heraldry'&&cmd!=='weapon'&&!exploring){netNotify('Press F to explore first.');return true}
  if(cmd==='wildlifeHunt'){netGuestSend({t:'act',action:cmd,targetID:arg===undefined?undefined:Number(arg)});return true}
  if(cmd==='strike'&&typeof tryBowHunt22==='function'&&tryBowHunt22())return true;
  netGuestSend({t:'act',action:cmd,arg,...(cmd==='strike'&&typeof aimInfo22==='function'&&weaponSpec(s.hero).id==='bow'?{aim:aimInfo22(s,s.hero)?.p}:{})});if(cmd==='heraldry'&&!exploring){startWalk();paused=r.worldPaused;speed=r.worldSpeed}return true
 }
 if(cmd==='roadRemove12'){netGuestSend({t:'order',action:cmd,id:Number(arg)});return true}
 if(cmd==='charter12'||cmd==='escortNear'||cmd==='escortDismiss'){netGuestSend({t:'order',action:cmd,arg});return true}
 if(cmd==='npcWildOrder'){netGuestSend({t:'order',action:cmd,id:Number(arg),arg:arg2});return true}
 if(cmd==='npcWork'){netGuestSend({t:'order',action:cmd,id:Number(arg),site:Number(arg2)});return true}
 if(['raidGo','raidRecall','raise','stance','shape','refill','upgrade','toggle','confirmremove','buy','sell','fixFort','useFort','removeFort','repair'].includes(cmd)){
  const id=cmd==='raidRecall'?Number(arg):['upgrade','confirmremove','toggle'].includes(cmd)?plotID:['fixFort','useFort','removeFort'].includes(cmd)?follow?.id:unitID;
  netGuestSend({t:'order',action:cmd,id,arg:['raidGo','toggle'].includes(cmd)?Number(arg):arg});
  if(cmd==='confirmremove')openModal('');return true
 }
 netNotify('Only the host may issue this order.');return true
}
function netInteract(o,right,repeat,individual){
 if(!netGuest())return false;
 if(!netState.ready)return true;
 if(exploring){
  const box=nearbyChest(s.hero),post=waypostAt(s.hero);
  if(right)endWalk();
  else if(box&&dist(o,box)<24||post&&dist(o,post)<63)netGuestSend({t:'act',action:'claim'});
  else netGuestSend({t:'act',action:'strike',aim:o});return true
 }
 if(right&&!buildKey&&unitID){netGuestSend({t:'order',action:'move',id:unitID,point:o});return true}
 if(!right&&buildKey){
  if(typeof isRoadPlan12==='function'&&isRoadPlan12(buildKey))netGuestSend({t:'order',action:'road',arg:buildKey,a:drag?.lay||o,b:o,cross:crossWall});
  else if(netOwn(works,buildKey))netGuestSend({t:'order',action:'fort',arg:buildKey,a:drag?.lay||o,b:o,cross:crossWall});
  else netGuestSend({t:'order',action:'buildBatch13',arg:buildKey,points:plotPlan17(s,buildKey,drag?.lay||o,o,plotRot13,multiPlot13)});
  if(!repeat){buildKey='';openPanel('')}return true
 }
 return false
}
function netEasePose(current,goal,dt){
 const k=1-Math.exp(-Math.min(.15,Math.max(0,dt))*14);
 for(const t of ['x','y','z','vx','vy','vz'])current[t]+=(goal[t]-current[t])*k;
 current.heading+=Math.atan2(Math.sin(goal.heading-current.heading),Math.cos(goal.heading-current.heading))*k;
 const dp=((goal.phase-current.phase+1.5)%1)-.5;current.phase=(current.phase+dp*k+1)%1;
 for(const t of ['energy','vitality','hurtTime','safeTime','wildAction','wildCool','stepping','running','mounted','style','ground','weapon'])current[t]=goal[t]
}
function netFrame(dt,dx=0,dy=0){
 const r=netState;if(!r||r.mode==='duel')return;
 const now=netNow();
 if(r.role==='host'){
  if(r.world!==s){
   r.world=s;r.epoch++;r.fx=[];r.fxSeq=0;netHits.length=0;
   for(const [i,p] of [...r.peers.values()].entries()){p.h=netSpawnHero(i);p.act=null;p.time=0}
   netBroadcastState(true)
  }
  const running=!paused&&!modal&&!oldCam&&!s.over&&!s.realm?.ready&&!s.realm?.finished&&!(s.battle&&s.victory);
  for(const p of r.peers.values())netPump14(p);
  for(const p of r.peers.values())if(p.open&&p.named&&p.h&&running){
   p.time+=Math.min(.15,dt);
   while(p.time>=PHYSICS_DT){netTickRemote(p,PHYSICS_DT);p.time-=PHYSICS_DT}
  }
  if(now-r.lastPose>85){
   r.lastPose=now;const packet={t:'poses',epoch:r.epoch,seq:r.poseSeq14=(r.poseSeq14||0)+1,avatars:netAvatars(r)};
   for(const p of r.peers.values())if(p.open)netSend(p,packet);netStamp++
  }
  netBroadcastState();return
 }
 if(!r.ready){paused=true;return}
 paused=r.worldPaused;speed=r.worldSpeed;
 const active=exploring&&!modal&&!netDialog()?.open&&!paused;
 if(now-r.lastInput>65){
  r.lastInput=now;netSend(r.peer,{t:'input',seq:++r.inputSeq,x:active?dx:0,y:active?dy:0,fast:active&&keys.shift===true})
 }
 let mine=r.avatarMap.get(r.id);
 for(const e of r.avatarMap.values())netEasePose(e.current,e.goal,dt);
 if(mine){
  const target=s.hero.target;Object.assign(s.hero,mine.current);s.hero.target=target;
  heroAct=mine.act?{kind:mine.act.kind,time:mine.act.time,duration:mine.act.duration}:null;
  if(exploring){
   const h=s.hero,k=1-Math.exp(-dt*9);
   cam.x+=(h.x+.16*h.vx-cam.x)*k;cam.y+=(h.y-12*view3.cos+.16*h.vy-cam.y)*k;confine();walkHint()
  }
 }
 netStamp++
}
function netVisiblePeers(){
 if(!netState||netState.mode==='duel')return [];
 if(netGuest())return [...netState.avatarMap.entries()].filter(([id])=>id!==netState.id).map(([id,e])=>({id,name:e.name,h:e.current,act:e.act}));
 return [...netState.peers.values()].filter(p=>p.open&&p.h)
}
function netDraw(dt=0){
 for(const e of netVisiblePeers()){
  const h=e.h;if(!onScene(h.x,h.y))continue;
  const m=h.mounted,a=e.act;let clip='idle',phase=(animClock*.56)%1;
  if(a){clip=a.kind;phase=clamp(a.time/a.duration,0,1)}
  else if(h.wildAction&&typeof wildPose12==='function'){const pose=wildPose12(h);if(pose){clip=pose.clip;phase=pose.phase}}
  else if(h.hurtTime>.95){clip='stun';phase=clamp((1.25-h.hurtTime)/.29,0,1)}
  else if(h.z>0){clip='jump';phase=clamp(.5-.5*(h.vz||0)/(m?71:58),0,1)}
  else if(h.stepping){clip=h.running?'run':'walk';phase=h.phase||0}
  const pp=typeof poseActor20==='function'?poseActor20(h,clip,phase,dt,16.5,h.heading||0,true):{clip,phase};
  actor3D(m?'charger':'sovereign',h.x,h.y,groundZ(h.x,h.y)+(h.z||0),h.heading||0,16.5,pp.clip,pp.phase,2,h.style||0,'',(typeof wildPose12==='function'&&h.wildAction?wildPose12(h)?.weapon:null)||h.weapon||'sword',null,pp);
  if(typeof drawWildAction12==='function'&&h.wildAction)drawWildAction12(h,2);
 }
}
function netHUD(){
 for(const e of netVisiblePeers()){
  const h=e.h;if(!onScene(h.x,h.y))continue;
  const p=project(h.x,h.y,groundZ(h.x,h.y)+(h.z||0)+(h.mounted?72:52));
  badge3(p[0],p[1],e.name,'#17413def','#d2ffde')
 }
}
if(typeof module!=='undefined')module.exports={netEncode,netDecode,netSafeParse,netReconcile,netEasePose,netPos,netName,netInt,NET_CHUNK,NET_MAX,NET_VERSION};
