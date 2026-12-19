'use strict';
// PeerJS brokers the direct encrypted WebRTC link; no game state is stored
// on the broker. Loaded only when a player chooses quick multiplayer.
// The original ICE-code exchange remains available for restricted networks.
const quickPrefix17='thornmere-v19-';
let peerLibrary17=null;
function quickRoom17(input){
 const match=String(input||'').trim().replace(/^<|>$/g,'').match(/(?:^|#room=|[?&]room=)([CP])-([a-f0-9]{20})(?:$|[&#])/i);
 if(!match)return null;
 return {code:match[1].toUpperCase()+'-'+match[2].toUpperCase(),mode:match[1].toUpperCase()==='P'?'duel':'coop'}
}
function quickId17(code){return quickPrefix17+code.toLowerCase()}
function quickLink17(code,mode,base=location.href){
 const u=new URL(base);u.searchParams.set('mode','realm');u.searchParams.set('v','19');u.searchParams.set('online',mode==='duel'?'pvp':'coop');
 u.searchParams.delete('menu');u.searchParams.delete('start');u.hash='room='+code;return u.href
}
function loadPeer17(){
 if(typeof Peer==='function')return Promise.resolve(Peer);
 if(peerLibrary17)return peerLibrary17;
 peerLibrary17=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
  script.async=true;script.crossOrigin='anonymous';
  const fail=()=>{clearTimeout(timer);script.remove();peerLibrary17=null;reject(Error('Quick multiplayer library could not load. Use Manual connection.'))};
  const timer=setTimeout(fail,12000);
  script.onerror=fail;script.onload=()=>{clearTimeout(timer);if(typeof Peer==='function')resolve(Peer);else fail()};
  document.head.appendChild(script)
 });return peerLibrary17
}
function quickOptions17(){
 return {debug:0,config:{iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']},...(netRelay14?[netRelay14]:[])]}}
}
// Preserve the existing authoritative multiplayer protocol and backpressure
// controls while PeerJS handles the signalling handshake.
function quickAdapter17(conn){
 let listeners=[],opened=false;
 const adapter={
  get readyState(){return conn.open?'open':'connecting'},
  get bufferedAmount(){return (conn.dataChannel?.bufferedAmount||0)+(conn.bufferSize||0)*8000},
  set bufferedAmountLowThreshold(v){if(conn.dataChannel){conn.dataChannel.bufferedAmountLowThreshold=v;conn.dataChannel.onbufferedamountlow=()=>adapter.onbufferedamountlow?.()}},
  send:data=>conn.send(data),close:()=>conn.close(),
  start(){if(opened)return;opened=true;adapter.onopen?.();for(const data of listeners)adapter.onmessage?.({data});listeners=[]}
 };
 conn.on('data',data=>{if(typeof data!=='string'||data.length>30000)return;if(opened)adapter.onmessage?.({data});else if(listeners.length<24)listeners.push(data)});
 conn.on('close',()=>adapter.onclose?.());conn.on('error',()=>adapter.onerror?.());
 return adapter
}
function quickBind17(room,p,conn){
 // PeerJS retains ownership of its RTCPeerConnection lifecycle.
 const dc=quickAdapter17(conn);
 const bind=()=>{
  if(netState!==room){conn.close();return}
  p.pc={get connectionState(){return conn.peerConnection?.connectionState||'connected'},close:()=>conn.close()};
  netBindPeer(p,dc,room);dc.start()
 };
 if(conn.open)bind();else conn.on('open',bind);
 conn.on('error',err=>{
  if(netState!==room)return;
  if(!p.open){netPeerLost(room,p,'Quick connection failed: '+String(err?.message||'network blocked').slice(0,140)+'. Try Manual connection or a TURN relay.')}
 });
 conn.on('close',()=>{if(netState===room&&!p.open&&!p.closed)netPeerLost(room,p,'Friend left before the connection completed.')});
 setTimeout(()=>{if(netState===room&&!p.open&&!p.closed){conn.close();netPeerLost(room,p,'Connection timed out. Try Manual connection or a TURN relay.')}},30000)
}
async function quickHost17(room){
 room.quick17=true;room.roomCode17='';room.status='Opening private room…';netRefreshLobby();
 try{
  const PeerClass=await loadPeer17();if(netState!==room||!room.quick17)return;
  const code=(room.mode==='duel'?'P':'C')+'-'+netNonce().slice(0,20).toUpperCase(),peer=new PeerClass(quickId17(code),quickOptions17());
  room.broker17=peer;
  peer.on('open',()=>{if(netState!==room){peer.destroy();return}room.roomCode17=code;room.status='Private room ready. Copy the link to Discord. Friends join without sending an answer.';netRefreshLobby()});
  peer.on('connection',conn=>{
   const m=conn.metadata;
   if(netState!==room||!room.quick17||conn.label!=='thornmere19-'+room.mode||
      !m||m.v!==NET_VERSION||m.mode!==room.mode||m.code!==code||!(/^[a-f0-9]{24}$/.test(m.id||''))||
      room.peers.has(m.id)||room.peers.size>=(room.mode==='duel'?1:NET_MAX)){conn.close();return}
   const p=netMakePeer(m.id,{close:()=>conn.close()});room.peers.set(p.id,p);
   room.status='A friend is connecting…';netRefreshLobby();quickBind17(room,p,conn)
  });
  peer.on('error',err=>{if(netState===room){room.status='Quick room unavailable: '+String(err?.message||'network error').slice(0,130)+'. Manual connection is available below.';netRefreshLobby()}});
  setTimeout(()=>{if(netState===room&&!room.roomCode17&&room.quick17){peer.destroy();room.broker17=null;room.status='Room service timed out. Choose Manual connection.';netRefreshLobby()}},15000)
 }catch(err){if(netState===room){room.status=err.message;netRefreshLobby()}}
}
async function quickGuest17(name,code,mode){
 if(netState||typeof duelLocal12!=='undefined'&&duelLocal12)throw Error('Leave the current match first.');
 const parsed=quickRoom17(code);if(!parsed)throw Error('Paste a valid C- or P- room code.');
 if(parsed.mode!==mode)throw Error('Open the matching '+netLabel14(parsed.mode)+' lobby.');
 netShow('Contacting the room service…');const PeerClass=await loadPeer17();if(netState)return;
 const id=netNonce(),room={role:'guest',mode,name,id,quick17:true,roomCode17:parsed.code,status:'Connecting to host…',ready:false,backup:JSON.stringify(s),backupPaused:paused,backupSpeed:speed,backupStored:stored,avatarMap:new Map(),epoch:0,lastInput:0,incoming:null,lastFx:0,inputSeq:0,answerCode:'',worldPaused:true,worldSpeed:1};
 const peer=new PeerClass(undefined,quickOptions17());room.broker17=peer;room.peer=netMakePeer(id,{close:()=>peer.destroy()});
 netState=room;paused=true;keys={};netRefreshLobby();
 peer.on('open',()=>{
  if(netState!==room){peer.destroy();return}
  const conn=peer.connect(quickId17(parsed.code),{label:'thornmere19-'+mode,serialization:'none',reliable:true,metadata:{v:NET_VERSION,mode,code:parsed.code,id}});
  quickBind17(room,room.peer,conn)
 });
 peer.on('error',err=>{
  if(netState!==room||room.ready)return;
  room.status='Could not join room: '+String(err?.message||'network error').slice(0,130)+'. Confirm the host is online and the code is current.';netRefreshLobby()
 });
 setTimeout(()=>{if(netState===room&&!room.ready&&!room.peer.open){room.status='Still waiting for the host. Confirm both players use V19, then retry or use Manual connection.';netRefreshLobby()}},20000)
}
if(typeof module!=='undefined')module.exports={quickRoom17,quickId17,quickLink17,quickAdapter17};
