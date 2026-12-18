'use strict';
// Two independent loop cursors let the score follow the player across the valley.
const soundState={tracks:[],layers:[],noise:null,ready:false,bird:0,next:0};
function loadPreferences(){
 try{
  const v=JSON.parse(localStorage.getItem('thornmere.sound')||'{}');
  music=v.music!==false;muted=!!v.muted;nature=v.nature!==false;
  volume=Number.isFinite(v.volume)?clamp(v.volume,0,1):.55
 }catch(_){}
 updateSoundButton()
}
function updateSoundButton(){
 el('song').classList.toggle('off',muted||!music||!volume);
 el('song').title=muted?'Unmute sound':music?'Turn music off':'Turn music on';
 el('song').setAttribute('aria-label',el('song').title)
}
function storePreferences(){
 try{localStorage.setItem('thornmere.sound',JSON.stringify({music,muted,nature,volume}))}catch(_){}
 updateSoundButton();mixSound(.1,true)
}
function natureLayer(frequency,type,quality){
 let a=audio,layer=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain();
 filter.type=type;filter.frequency.value=frequency;filter.Q.value=quality;
 layer.buffer=soundState.noise;layer.loop=true;gain.gain.value=0;
 layer.connect(filter);filter.connect(gain);gain.connect(a.destination);layer.start(0,Math.random()*3);
 return {filter,gain}
}
function audioStart(){
 try{
  if(!audio)audio=new AudioContext();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  if(!soundState.ready){
   let buf=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate),data=buf.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   soundState.noise=buf;
   soundState.layers=[natureLayer(340,'lowpass',.63),natureLayer(1380,'bandpass',.63),natureLayer(3500,'highpass',.71)];
   soundState.tracks=['hearthsong','oldroad'].map(name=>{
    let player=new Audio(name+'.ogg?v=7');player.loop=true;player.volume=0;return player
   });
   soundState.ready=true
  }
  for(let player of soundState.tracks)if(player.paused&&!player.error&&!document.hidden)player.play().catch(()=>{})
 }catch(_){}
}
function chirp(){
 const t=audio.currentTime,hz=1510+Math.random()*670;
 for(let i=0;i<3;i++){
  let o=audio.createOscillator(),g=audio.createGain(),p=t+i*.119;
  o.frequency.setValueAtTime(hz+i*55,p);o.frequency.exponentialRampToValueAtTime(hz*(i===2?.78:1.32),p+.087);
  g.gain.setValueAtTime(.0001,p);g.gain.exponentialRampToValueAtTime(.008*volume+.0001,p+.025);g.gain.exponentialRampToValueAtTime(.0001,p+.093);
  o.connect(g);g.connect(audio.destination);o.start(p);o.stop(p+.103)
 }
}
function mixSound(dt,force=false){
 if(!soundState.ready)return;
 let master=muted||document.hidden?0:volume;
 let focus=exploring?s.hero:cam,travel=clamp((dist(focus,keep)-430)/820,0,1);
 let flow=clamp(1-Math.abs(focus.x-river(focus.y))/490,0,1);
 let t=audio.currentTime,fade=1-Math.exp(-dt*.94),level=master*(modal?.34:s.foes.length?.42:.62);
 soundState.tracks.forEach((track,i)=>{
  let desire=music?level*Math.sqrt(i?travel:1-travel):0;
  track.volume=clamp(master&&music?track.volume+fade*(desire-track.volume):0,0,1)
 });
 if(!force&&t<soundState.next)return;
 if(modal==='menu'&&el('playing')){
  let i=travel>.5?1:0,track=soundState.tracks[i];
  let status=!music||!master?'Music off':track.error?'Music unavailable':track.paused||track.readyState<2?'Loading music…':'Playing · '+(i?'Old Road':'Hearthsong');
  if(el('playing').textContent!==status)el('playing').textContent=status
 }
 soundState.next=t+.12;
 const rain=s.weather==='Rain',winter=season(s)===3;
 let layers=[.063+.029*Math.sin(t*.49)+(winter?.04:0),flow*.084,rain?.037:0];
 soundState.layers.forEach(({gain},i)=>gain.gain.setTargetAtTime(nature?layers[i]*master:0,t,force?.025:.23));
 if(t>soundState.bird&&nature&&master&&!modal&&!winter&&!rain&&!paused){
  soundState.bird=t+6+Math.random()*10;chirp()
 }
}
function footfall(event,h){
 if(!audio||muted||!soundState.ready||!volume)return;
 let b=audio.createBufferSource(),f=audio.createBiquadFilter(),v=audio.createGain(),t=audio.currentTime;
 b.buffer=soundState.noise;f.type='lowpass';f.frequency.value=h.ground==='Road'?1550:810;
 v.gain.value=(event==='land'?.24:h.mounted?.14:.09)*volume;
 v.gain.exponentialRampToValueAtTime(.0001,t+.11);b.connect(f);f.connect(v);v.connect(audio.destination);
 b.start(0,Math.random()*2,.12);
 if(h.mounted)tone(86+Math.random()*18,.09,.05,'triangle')
}
document.addEventListener('visibilitychange',()=>{
 if(!soundState.ready)return;
 if(document.hidden){mixSound(0,true);for(let track of soundState.tracks)track.pause()}
 else audioStart()
})
