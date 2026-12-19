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
function natureLayer(frequency,type,quality,buffer=soundState.noise,sweeping=false){
 let a=audio,layer=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain();
 filter.type=type;filter.frequency.value=frequency;filter.Q.value=quality;
 layer.buffer=buffer;layer.loop=true;gain.gain.value=0;
 let pan=null;
 layer.connect(filter);filter.connect(gain);
 if(sweeping&&typeof a.createStereoPanner==='function'){
  pan=a.createStereoPanner();gain.connect(pan);pan.connect(a.destination)
 }else gain.connect(a.destination);
 layer.start(0,Math.random()*Math.min(3,buffer.duration||3));
 return {filter,gain,pan}
}
function audioStart(){
 try{
  if(!audio)audio=new AudioContext();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  if(!soundState.ready){
   let buf=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate),data=buf.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   soundState.noise=buf;
   // Separate leaf-rustle, water, rain hiss and scattered drop impacts.
   // A bounded procedural loop avoids loading extra audio from other hosts.
   const rainBuf=audio.createBuffer(1,audio.sampleRate*7,audio.sampleRate),rainData=rainBuf.getChannelData(0),rate=audio.sampleRate;
   const taps=Math.floor(7*95);
   for(let i=0;i<taps;i++){
    const off=Math.floor(Math.random()*rainData.length),size=Math.floor(rate*(.013+Math.random()*.026)),amp=.035+Math.random()*.045;
    const hz=480+Math.random()*1800;
    for(let j=0;j<size;j++){
     const t=j/Math.max(1,size),shape=Math.sin(Math.PI*t)*Math.exp(-5*t);
     rainData[(off+j)%rainData.length]+=amp*shape*(Math.sin(j*hz*Math.PI*2/rate)*.34+(Math.random()*2-1)*.66)
    }
   }
   soundState.layers=[natureLayer(290,'lowpass',.63,buf,true),natureLayer(1380,'bandpass',.63),natureLayer(2750,'highpass',.71,buf,true),
    natureLayer(1900,'bandpass',.53,rainBuf),natureLayer(590,'bandpass',.71,buf,true)];
   soundState.tracks=['hearthsong','oldroad'].map(name=>{
    let player=new Audio(name+'.ogg?v=7');player.loop=true;player.volume=0;return player
   });
   fieldSound.prepare();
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
 if(force)fieldSound.master(master);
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
 const gust=typeof windAt==='function'?windAt(focus.x,focus.y):.7+.23*Math.sin(t*.49);
 const wet=typeof sky!=='undefined'?sky.rain:Number(rain);
 const nighttime=typeof sky!=='undefined'&&sky.light<.16&&typeof liveSky!=='undefined'&&liveSky;
 const leaves=clamp(gust*.069,.018,.18)*(winter?.53:1);
 let layers=[.036+gust*.048+(winter?.022:0),flow*.084,wet*.061+leaves*.17,wet*.40,leaves];
 const pan=typeof sky!=='undefined'&&typeof view3!=='undefined'?clamp((sky.dx*view3.cos-sky.dy*view3.sin)*gust*.30,-.67,.67):0;
 soundState.layers.forEach(({gain,filter,pan:p},i)=>{
  gain.gain.setTargetAtTime(nature?layers[i]*master:0,t,force?.025:.26);
  if(p)p.pan.setTargetAtTime(i===2?pan*.58:pan,t,.25);
  if(i===0)filter.frequency.setTargetAtTime(240+gust*155,t,.34);
  if(i===4)filter.frequency.setTargetAtTime(550+gust*185,t,.30)
 });
 if(t>soundState.bird&&nature&&master&&!modal&&!winter&&!rain&&!nighttime&&!paused){
  soundState.bird=t+6+Math.random()*10;chirp()
 }
}
// Field sound. These short mono voices are made locally so the same bank
// works on Pages and in the Unreal host's local file view. Frequencies are Hz.
// Table columns are duration, mix gain, retrigger interval and voice priority.
const fieldSound=(()=>{
 const rate=44100, tau=Math.PI*2;
 const cues={
  bow:[.55,.49,.082,2],arrow:[.36,.32,.105,1],impact:[.39,.48,.052,2],
  steel:[.87,.39,.073,2],swish:[.32,.41,.085,2],axe:[.48,.50,.08,2],
  wood:[.33,.4,.075,1],hammer:[.39,.44,.095,1],saw:[.73,.32,.36,1],
  peal:[3.7,.51,.48,4],blast:[2.64,.91,.065,5],coins:[.61,.33,.12,3],
  crash:[1.48,.69,.28,3],break:[.82,.57,.12,3],rustle:[.42,.20,.23,0],
  grass:[.28,.22,.058,1],sand:[.25,.23,.058,1],mud:[.36,.24,.058,1],
  snow:[.32,.26,.058,1],stone:[.23,.24,.058,1],boards:[.29,.27,.058,1],
  hoof:[.24,.28,.055,1],land:[.34,.39,.15,2],fuse:[.78,.22,.24,1]
 };
 function render(kind,variant){
  let seed=7123321+Object.keys(cues).indexOf(kind)*70191+variant*754;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const out=new Float32Array(Math.ceil(cues[kind][0]*rate)),size=out.length;
  // Exponentially decaying modes with a pitch glide and a soft leading edge.
  function mode(start,hz,amp,decay,drop=0,attack=.0011){
   const k=Math.round(start*rate),end=Math.min(size,k+Math.ceil(rate*decay*6));
   let phase=rand()*tau,pitch=hz*tau/rate,glide=drop*tau/rate;
   let gain=amp;
   const f=Math.exp(-1/(rate*decay)),g=Math.exp(-1/(rate*Math.min(.028,decay*.5)));
   for(let i=k;i<end;i++){
    phase+=pitch+glide;glide*=g;
    out[i]+=Math.sin(phase)*gain*Math.min(1,(i-k)/(rate*attack));gain*=f
   }
  }
  // A noise burst passing through a pair of one-pole filters. Tail is the
  // energy-decay time. A longer attack gives air movement or material drag.
  function grit(start,lo,hi,amp,tail,attack=.0009){
   const k=Math.round(start*rate),n=Math.round(rate*attack),end=Math.min(size,k+n+Math.ceil(rate*tail*5));
   const a=1-Math.exp(-tau*lo/rate),b=1-Math.exp(-tau*hi/rate),f=Math.exp(-1/(rate*tail));
   let low=0,high=0,gain=amp*Math.sqrt(1/(b-a));
   for(let i=k;i<end;i++){
    let v=rand()*2-1;
    low+=(v-low)*a;high+=(v-high)*b;
    out[i]+=(high-low)*gain*Math.min(1,(i-k)/n);
    if(i-k>=n)gain*=f
   }
  }
  // Inharmonic resonances give the bell, blade, coin and hammer different bodies.
  function ring(start,freq,amp,decay,modes){
   for(const [m,v,d] of modes)mode(start,m*freq,v*amp,d*decay)
  }
  function knock(t,hz,amp){
   grit(t,880,9800,amp*.66,.007);
   grit(t,100,2100,amp*.62,.032);
   mode(t,hz,amp*.58,.039,50);
   mode(t,hz*1.635,amp*.36,.028);
   mode(t,hz*2.87,amp*.23,.021)
  }
  function flecks(t,d,n,lo,hi,amp){
   for(let j=0;j<n;j++){
    const r=rand();
    grit(t+r*d,lo*(.47+.5*rand()),hi,amp*(.17+.83*rand())*(1-.73*r),.002+.01*rand(),.00036)
   }
  }
  const f=variant?1.063:.973;
  switch(kind){
   case 'bow':{
    // Draw, leather grip under tension, release, then a damped delay-line string.
    grit(0,450,3000,.31,.022,.166);
    for(let j=0;j<9;j++)mode(.018+j*.018,212+j*24,.072,.011,55);
    knock(.19,192,.78);grit(.193,2800,12000,.94,.017);
    const delay=Math.round(rate/(156*f)),start=Math.round(.19*rate);
    const string=new Float32Array(delay);
    for(let i=0;i<delay;i++)string[i]=rand()*1.6-.8;
    for(let i=start;i<size;i++){
     let j=(i-start)%delay,prev=string[j];
     string[j]=.473*(prev+string[(j+1)%delay]);
     out[i]+=.74*(prev-string[(j+Math.floor(delay*.37))%delay])
    }
    mode(.192,202*f,.42,.067,76);mode(.197,388*f,.165,.038,11);
    break
   }
   case 'arrow':
    grit(0,1350,9400,.57,.035,.124);grit(.014,260,1730,.63,.043,.102);
    for(let j=0;j<3;j++)mode(.039,686*f+110*j,.17,.058,950,.07);
    flecks(.093,.065,10,1050,9800,.14);
    break;
   case 'impact':
    knock(0,138*f,1.13);grit(.002,2300,11300,.94,.011);
    mode(.018,88*f,.47,.062,160);mode(.02,434*f,.18,.072,-68);
    flecks(.027,.115,11,1700,7500,.24);
    break;
   case 'steel':
    grit(0,1400,12000,.84,.016);grit(.004,225,1160,.7,.043);
    ring(0,724*f,.65,.19,[[1,.59,.65],[1.731,.65,.91],[2.92,.47,.72],[4.53,.41,.4],[6.62,.25,.23],[9.14,.12,.3]]);
    ring(.006,746*f,.48,.16,[[1,.62,.9],[1.9,.63,.5],[3.3,.81,.39],[5.21,.41,.33]]);
    grit(.021,2550,10200,.34,.056,.021);
    break;
   case 'swish':
    grit(.004,75,530,.82,.036,.09);grit(.028,510,3650,.64,.032,.078);
    grit(.034,2600,11000,.29,.02,.084);
    mode(.027,172*f,.32,.064,440,.082);
    break;
   case 'axe':
    grit(0,215,2700,.68,.019,.072);
    knock(.089,154*f,1.13);mode(.091,81,.81,.059,130);
    ring(.094,896*f,.41,.087,[[1,.66,1],[2.08,.76,.42],[3.95,.58,.36]]);
    flecks(.095,.19,26,640,8700,.49);
    break;
   case 'wood':
    knock(0,172*f,.98);knock(.027,257*f,.28);
    flecks(.024,.1,15,670,6600,.39);
    break;
   case 'hammer':
    knock(0,285*f,.87);knock(.052,303*f,.23);
    ring(0,1060*f,.57,.086,[[1,.55,1],[2.348,.52,.75],[3.746,.4,.4],[6.4,.3,.31]]);
    break;
   case 'saw':
    for(let j=0;j<2;j++){
     let base=j*.322;
     grit(base,355,5520,.38,.061,.086);
     for(let i=0;i<31;i++){
      const q=(i+1)/32;
      let t=base+.27*q;
      mode(t,(494+280*Math.sin(q*Math.PI))*f,.155,.012,85);
      grit(t,1500,8500,.4*Math.sin(q*Math.PI),.007,.0003)
     }
    }
    break;
   case 'peal':{
    const body=[[.5,.37,1.09],[1,.54,.89],[1.194,.38,.74],[1.502,.19,.64],[2.009,.29,.62],[2.68,.19,.47],[3.025,.18,.33],[4.137,.1,.23],[5.91,.09,.14]];
    grit(0,210,6800,.83,.032);knock(0,181,.42);
    ring(0,367,1,.81,body);ring(.003,368.6,.51,.76,body);
    break
   }
   case 'coins':
    for(let i=0;i<5;i++){
     let t=.076*i+.018*rand();
     grit(t,4100,13500,.73,.009);
     ring(t,1320+350*rand(),.6,.08,[[1,.49,1],[1.89,.56,.7],[3.177,.49,.5],[4.56,.21,.46]])
    }
    break;
   case 'blast':
    // Three distance bands. Crack, pressure wave, low rolling reflections.
    grit(0,2100,13100,2.6,.023);grit(.004,230,4800,2.9,.068);
    mode(.003,44*f,2.4,.24,166,.004);mode(.008,69*f,1.4,.182,71);
    grit(.015,29,225,2.35,.37,.019);grit(.016,46,1100,1.27,.24,.047);
    for(let j=0;j<6;j++){
     let t=.075+j*.144+.039*rand();
     grit(t,27,327,1.16/(1+j*.47),.175,.024);
     grit(t,93,1680,.83/(1+j),.093,.008)
    }
    for(let j=0;j<39;j++){
     let r=rand();
     knock(.14+r*1.58,186+rand()*930,.53*(1-r)*(.4+rand()))
    }
    flecks(.144,1.48,133,780,9800,.59);
    break;
   case 'break':
   case 'crash':{
    const d=kind==='crash'?.74:.32;
    grit(.004,45,565,1.05,.16,.011);
    for(let j=0;j<13;j++){
     let r=rand(),t=.01+d*r;
     knock(t,89+rand()*305,.77*(1-r*.53));
     grit(t,195,9900,.9*(1-r*.61),.006)
    }
    flecks(.014,d*1.39,54,1010,8700,.41);
    if(kind==='crash'){grit(.176,30,193,1.13,.254,.067);mode(.225,56,.76,.103,100)}
    break
   }
   case 'hoof':
    knock(.002,244*f,.98);knock(.061,368*f,.58);mode(.005,101*f,.91,.047,86);
    break;
   case 'land':
    mode(0,71*f,.89,.066,86);grit(.003,58,775,.94,.06);
    knock(.018,147*f,.45);knock(.076,173*f,.39);
    break;
   case 'rustle':
    grit(0,1950,11000,.51,.055,.126);flecks(.013,.29,63,2800,13600,.53);
    break;
   case 'fuse':
    grit(0,2650,11200,.48,.08,.53);flecks(.005,.64,71,3600,12500,.53);
    break;
   default:{
    // A heel strike, a material-specific slide and the toe leaving the ground.
    grit(0,58,448,.91,.029,.008);mode(.004,83*f,.72,.029,51);
    grit(.069,108,798,.55,.037,.009);
    if(kind==='boards'){knock(0,165*f,.83);knock(.084,195*f,.42)}
    if(kind==='stone'){
     grit(0,690,9100,.81,.012);grit(.078,1250,8600,.51,.015);
     mode(.001,510*f,.37,.019,28);mode(.073,389*f,.21,.017);
    }
    if(kind==='grass'){
     grit(0,850,5900,.41,.046,.031);grit(.065,1800,9800,.51,.036,.032);
     flecks(.003,.152,65,1390,11900,.47)
    }
    if(kind==='sand'){
     grit(0,570,3380,.82,.038,.038);grit(.064,1640,8770,.54,.039,.061);
     flecks(.003,.158,97,2600,12400,.27)
    }
    if(kind==='snow'){
     grit(.001,258,3600,.78,.043,.044);
     flecks(.002,.152,72,525,4200,.55);
     for(let j=0;j<19;j++)mode(.019+rand()*.159,470+rand()*1650,.19,.009,-124)
    }
    if(kind==='mud'){
     grit(.007,84,1780,.76,.054,.016);grit(.104,587,5100,.34,.032,.013);
     for(let j=0;j<13;j++)mode(.032+rand()*.171,302+rand()*560,.23,.014,-226)
    }
   }
  }
  // Sparse early reflections, DC blocking, soft transient control and a
  // click-free release. Every voice has identical peak headroom before mixing.
  let peak=.00001,dc=0;
  const echo=Math.round(rate*.037),late=Math.round(rate*.079);
  for(let i=0;i<size;i++){
   let v=out[i];
   if(i>=echo)v+=out[i-echo]*.112;
   if(i>=late)v+=out[i-late]*.057;
   dc+=.0037*(v-dc);
   out[i]=Math.tanh((v-dc)*.83)*Math.min(1,i/12,(size-i-1)/(.023*rate));
   peak=Math.max(peak,Math.abs(out[i]))
  }
  for(let i=0;i<size;i++)out[i]*=.83/peak;
  return out
 }
 const cache=new Map(),voices=new Set(),last=new Map(),variation=new Map();
 let bus;
 function buffer(kind,take,samples){
  const key=kind+take;
  let b=cache.get(key);
  if(!b){
   if(!samples)samples=render(kind,take);
   b=audio.createBuffer(1,samples.length,rate);
   b.getChannelData(0).set(samples);cache.set(key,b)
  }
  return b
 }
 function prepare(){
  if(bus)return;
  const limiter=audio.createDynamicsCompressor();
  limiter.threshold.value=-12;limiter.ratio.value=6;limiter.knee.value=8;
  limiter.attack.value=.003;limiter.release.value=.18;
  bus=audio.createGain();bus.gain.value=muted||document.hidden?0:volume;
  limiter.connect(audio.destination);bus.connect(limiter);
  // First-use sounds remain available immediately. Spread the rest across
  // spare frames so a large melee does not require a simultaneous bank bake.
  const pending=Object.keys(cues).flatMap(k=>k==='peal'||k==='blast'?[k+'0']:[k+'0',k+'1']);
  function bake(){
   const key=pending.shift();
   buffer(key.slice(0,-1),Number(key.slice(-1)));
   if(pending.length)schedule()
  }
  function schedule(){
   if(typeof requestIdleCallback==='function')requestIdleCallback(bake,{timeout:350});
   else setTimeout(bake,59)
  }
  // The online build bakes off the render thread. File-based Unreal hosts
  // can restrict workers, so retain the single-cue idle queue there.
  if(typeof Worker!=='undefined'&&location.protocol!=='file:'){
   try{
    const worker=new Worker('sound.js?v=11');
    worker.onmessage=({data})=>{
     if(!data){worker.terminate();return}
     buffer(data.kind,data.take,data.samples)
    };
    worker.onerror=()=>{worker.terminate();schedule()};
    worker.postMessage(pending);return
   }catch(_){}
  }
  schedule()
 }
 if(typeof document==='undefined'&&typeof self!=='undefined'){
  self.onmessage=({data})=>{
   for(const key of data){
    const kind=key.slice(0,-1),take=Number(key.slice(-1)),samples=render(kind,take);
    self.postMessage({kind,take,samples},[samples.buffer])
   }
   self.postMessage(null)
  }
 }
 function master(v){if(bus)bus.gain.setTargetAtTime(v,audio.currentTime,.012)}
 function play(kind,x,y,tx,ty,level=1){
  if(!audio||!bus||!volume||muted||document.hidden||audio.state==='suspended'||!Object.prototype.hasOwnProperty.call(cues,kind))return;
  const [duration,gain,interval,priority]=cues[kind],now=audio.currentTime;
  if(now-(last.get(kind)??-1)<interval)return;
  let yaw=typeof view3!=='undefined'?view3.yaw||0:0;
  let width=Math.max(100,sx/(2*zoom)),height=Math.max(94,sy/(2*zoom));
  let cs=Math.cos(yaw),sn=Math.sin(yaw);
  const panAt=(X,Y)=>clamp(((X-cam.x)*cs-(Y-cam.y)*sn)/width,-.93,.93);
  let dx=x-cam.x,dy=y-cam.y,right=dx*cs-dy*sn,forward=dy*cs+dx*sn;
  let d=Math.hypot(right/width,forward/height*(typeof view3!=='undefined'?view3.up||.73:.73));
  const radius=priority>=4?3.6:priority>=2?1.94:1.56;
  if(!Number.isFinite(d)||d>=radius)return;
  const fade=Math.min(1,(radius-d)*1.67)/(1+d*d*(priority>=4?.37:.98));
  if(voices.size>=24){
   let oldest;
   for(const v of voices)if(!oldest||v.priority<oldest.priority)oldest=v;
   if(oldest.priority>=priority)return;
   oldest.gain.gain.setTargetAtTime(0,now,.003);oldest.source.stop(now+.014);voices.delete(oldest)
  }
  last.set(kind,now);
  const source=audio.createBufferSource(),panner=audio.createStereoPanner(),g=audio.createGain();
  const take=priority>=4?0:1-(variation.get(kind)??1);
  variation.set(kind,take);source.buffer=buffer(kind,take);
  const pitch=kind==='peal'?1:.935+Math.random()*.13;
  source.playbackRate.value=pitch;
  g.gain.value=gain*fade*level*(.9+.12*Math.random());
  panner.pan.setValueAtTime(panAt(x,y),now);
  if(Number.isFinite(tx)&&Number.isFinite(ty))panner.pan.linearRampToValueAtTime(panAt(tx,ty),now+duration/pitch);
  if(d>.65){
   const f=audio.createBiquadFilter();f.type='lowpass';f.frequency.value=10500/(1+d*d);
   source.connect(f);f.connect(panner)
  }else source.connect(panner);
  panner.connect(g);g.connect(bus);
  const voice={priority,gain:g,source};
  voices.add(voice);
  source.onended=()=>{voices.delete(voice);g.disconnect();source.disconnect();panner.disconnect()};
  source.start()
 }
 return {prepare,play,master}
})();
function groundSound(h){
 if(typeof isBridgeLane==='function'&&isBridgeLane(h.x,h.y))return 'boards';
 return ({Road:'stone',Stone:'stone',Sand:'sand',Mud:'mud',Snow:'snow',Frost:'snow',Bridge:'boards'})[h.ground]||'grass'
}
function foley(kind,x,y,tx,ty){
 if(kind==='step'){
  const material=groundSound({x,y,ground:roadNear(x,y)?'Road':s.weather==='Snow'?'Snow':s.weather==='Rain'?'Mud':Math.abs(x-river(y))<87?'Sand':'Grass'});
  fieldSound.play(material,x,y,tx,ty,.42)
 }else fieldSound.play(kind,x,y,tx,ty)
}
function footfall(event,h){
 if(!audio||muted||!soundState.ready||!volume)return;
 const {x,y,mounted}=h,landing=event==='land';
 if(landing)fieldSound.play('land',x,y);
 if(mounted)fieldSound.play('hoof',x,y);
 fieldSound.play(groundSound(h),x,y,null,null,mounted?.73:landing?1.24:h.running?1:.85)
}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{
 if(!soundState.ready)return;
 if(document.hidden){mixSound(0,true);for(let track of soundState.tracks)track.pause()}
 else {audioStart();mixSound(0,true)}
})
