'use strict';
// Two independent loop cursors let the score follow the player across the valley.
const soundState={tracks:[],layers:[],noise:null,ready:false,bird:0,next:0,duckUntil:0};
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
 let t=audio.currentTime,fade=1-Math.exp(-dt*.94),level=master*(modal?.28:s.foes.length?.36:.54);
 // Warning horns, watches and outcome music briefly make room in the score.
 if(t<soundState.duckUntil){level*=.28;fade=1-Math.exp(-dt*7.6)}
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
 const snowBlend=typeof sky!=='undefined'?(sky.season20?.[3]??Number(winter)):Number(winter);
 const leaves=clamp(gust*.069,.018,.18)*(1-.47*snowBlend);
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
  hoof:[.24,.28,.055,1],land:[.34,.39,.15,2],fuse:[.78,.22,.24,1],
  grunt:[.64,.35,.32,2],hurt:[.89,.47,.24,3],
  alarm:[5.00,.59,4.75,5],warhorn:[3.92,.64,3.2,5],
  victory:[4.7,.65,3.5,5],defeat:[4.7,.60,3.5,5],
  hunt:[.65,.36,.18,2],deer:[.89,.32,.7,2],
  splash:[.78,.35,.19,2],fish:[1.2,.40,.35,3],
  knife:[.43,.24,.18,1],pack:[.74,.30,.22,2],cloth:[.37,.13,.13,0],boar:[.84,.32,.65,2],wolf:[1.23,.32,.75,2],hare:[.42,.17,.55,1],animalFall:[.62,.34,.22,2],
  build:[.88,.38,.20,2],complete:[1.73,.46,.42,4],upgrade:[2.10,.49,.45,4]
 };
 const takesFor=kind=>kind==='grunt'||kind==='hurt'?5:cues[kind][3]>=4?1:2;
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
  const f=variant===0?.973:variant===1?1.063:.85+variant*.09;
  // A breath-driven vowel model: glottal pulses, changing pitch and a
  // resonant vocal tract (three parallel bandpass formants). No sampled
  // dialogue is used. Independent pitch, timing and tract lengths prevent
  // an army of identical voices.
  function vocal(start,duration,f0,pain,amp){
   const k=Math.round(start*rate),n=Math.min(Math.floor(duration*rate),size-k);
   const formants=[{x1:0,x2:0,y1:0,y2:0},{x1:0,x2:0,y1:0,y2:0},{x1:0,x2:0,y1:0,y2:0}];
   const phaseOffset=rand()*tau,tract=.86+.29*rand();
   let phase=0,prev=0,breath=0;
   for(let j=0;j<n;j++){
    let p=j/n,t=j/rate;
    const breathShape=Math.min(1,p*16,(1-p)*4)*Math.exp(-p*.75);
    const inflection=pain?1.21+.36*Math.exp(-p*19)-.46*p:.92+.31*Math.sin(Math.PI*p)-.14*p;
    phase=(phase+f0*inflection*(1+.014*Math.sin(tau*7.1*t+phaseOffset)+.009*(rand()-.5))/rate)%1;
    // A smooth opening, short closing glottal pulse with variable aspiration.
    let pulse=phase<.53?.5-.5*Math.cos(Math.PI*phase/.53):phase<.75?Math.cos(Math.PI*.5*(phase-.53)/.22):0;
    let source=(pulse-prev)*7;prev=pulse;
    const w=rand()*2-1;breath=w*.72+breath*.28;
    source+=breath*(pain?.27:.36)*(.45+.55*(1-p));
    if(j%32===0){
     const frequencies=pain?[780-290*p,1420-210*p,2560]:[455+230*Math.sin(p*Math.PI),1070+330*p,2340];
     formants.forEach((r,i)=>{
      const hz=frequencies[i]*tract,ang=tau*hz/rate;
      const a=Math.sin(ang)/(2*(hz/[150,220,330][i]));r.b=a/(1+a);r.a1=-2*Math.cos(ang)/(1+a);r.a2=(1-a)/(1+a)
     })
    }
    let resonant=0;
    formants.forEach((r,i)=>{
     const y=r.b*(source-r.x2)-r.a1*r.y1-r.a2*r.y2;
     r.x2=r.x1;r.x1=source;r.y2=r.y1;r.y1=y;
     resonant+=y*[1.3,.71,.37][i]
    });
    const strain=.82+.18*Math.sin(tau*(pain?21:17)*t+phaseOffset);
    out[k+j]+=amp*breathShape*strain*(resonant+.14*source)
   }
  }
  // A natural horn or reedless brass tone: lips begin with breath, bloom
  // into harmonics, and relax slowly as the player's air pressure falls.
  function horn(start,duration,hz,amp,bright=1){
   const k=Math.round(start*rate),n=Math.min(size-k,Math.round(duration*rate));
   const offsets=Array.from({length:9},()=>rand()*.77);
   let phase=0,wind=0;
   for(let j=0;j<n;j++){
    const t=j/rate,p=j/n;
    const shape=Math.min(1,t/.075,(duration-t)/.145)*(1-.16*p);
    const pressure=(1-.025*Math.exp(-t*15)+.0032*Math.sin(t*tau*4.6)+.0013*Math.sin(t*tau*8.7));
    phase=(phase+hz*pressure*tau/rate)%tau;
    let resonant=0;
    for(let h=1;h<=9;h++)resonant+=Math.sin(phase*h+offsets[h-1])*(h===1?1:Math.exp(-h*(1.09-.38*bright))*(h%2?1.04:1.29));
    const noise=rand()*2-1;wind=wind*.94+noise*.06;
    out[k+j]+=(resonant+wind*.53+(noise-wind)*.037)*amp*shape
   }
  }
  function bell(start,hz,amp){
   const body=[[.5,.37,1.09],[1,.54,.89],[1.194,.38,.74],[1.502,.19,.64],[2.009,.29,.62],[2.68,.19,.47],[3.025,.18,.33],[4.137,.1,.23],[5.91,.09,.14]];
   grit(start,210,6800,amp*.83,.032);knock(start,181,amp*.42);
   ring(start,hz,amp,.81,body);ring(start+.003,hz*1.00436,amp*.51,.76,body)
  }
  // Small hollow-body plucked strings for earned rewards and outcomes.
  // These add melodic information without resembling a modern UI beep.
  function pluck(start,hz,amp,decay=.44){
   knock(start,hz*1.7,amp*.14);
   for(let h=1;h<=8;h++)mode(start,h*hz*(1+h*h*.00022),amp*(h===1?1:.62/h),decay/(1+h*.17),0,.005+h*.0003);
   mode(start,hz*.993,amp*.37,decay*.74,0,.009);
  }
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
   case 'peal':bell(0,367,1);break;
   case 'alarm':
    bell(0,292,1);bell(.86,292,.96);bell(1.72,292,1.05);break;
   case 'warhorn':
    horn(.025,.91,146.83,.94,.82);horn(1.10,.59,196,.77,.89);horn(1.84,1.4,146.83,1,.92);
    grit(0,380,3400,.25,.06,.056);grit(1.07,350,2900,.2,.055,.035);
    break;
   case 'grunt':
    vocal(.018,.30+rand()*.11,(111+variant*19)*(.92+rand()*.14),false,1.1);
    grit(.016,500,4300,.18,.05,.027);grit(.29,340,4600,.29,.061,.042);
    break;
   case 'hurt':
    grit(.003,330,5100,.28,.033,.012);
    vocal(.018,.43+rand()*.10,(147+variant*20)*(.92+rand()*.14),true,1.05);
    grit(.42,240,3800,.24,.08,.033);mode(.032,86*f,.14,.065,20);
    break;
   case 'victory':
    // A rising open-fifth call followed by the warm resolution of a lute.
    horn(.03,.52,146.83,.55,.75);horn(.61,.45,220,.57,.8);horn(1.13,.53,293.66,.65,.88);horn(1.74,1.38,293.66,.53,.65);
    horn(1.74,1.2,146.83,.28,.4);
    [146.83,220,293.66,369.99,440,293.66].forEach((hz,i)=>pluck(.07+i*.48,hz,.28+i*.022,.61));
    pluck(2.91,369.99,.43,.71);pluck(3.03,440,.31,.59);break;
   case 'defeat':
    // A falling minor lament, muted drum and a last solitary low string.
    horn(.05,.72,196,.54,.48);horn(.97,.83,174.61,.49,.44);horn(1.96,1.38,146.83,.58,.34);
    [196,174.61,164.81,146.83,110].forEach((hz,i)=>pluck(.13+i*.76,hz,.29,.73));
    knock(2.52,75,.24);mode(2.54,57,.24,.19,8);break;
   case 'hunt':
    grit(0,430,6100,.36,.034,.161);grit(.026,1960,11800,.31,.02,.142);
    flecks(.028,.20,16,1450,9200,.28);
    grit(.185,1950,12000,.82,.016,.002);knock(.18,207*f,.43);
    mode(.181,176*f,.31,.061,86);grit(.196,890,8200,.37,.04,.037);break;
   case 'deer':
    // Hooves and a brief higher-pitched alarm snort in the brush.
    for(let j=0;j<3;j++)knock(.027+j*.175,282*f+j*46,.62/(1+j*.21));
    grit(0,580,5700,.38,.069,.046);grit(.081,1380,4100,.31,.057,.07);
    mode(.078,392*f,.24,.091,159,.036);
    flecks(.026,.62,63,1520,12100,.41);break;
   case 'splash':
   case 'fish':{
    const count=kind==='fish'?3:1;
    for(let j=0;j<count;j++){
     const t=j*.237,amp=1-j*.14;
     grit(t,140,2030,.64*amp,.063,.011);grit(t+.008,1450,10300,.67*amp,.037,.013);
     // Isolated falling water droplets and collapses of small air bubbles.
     for(let k=0;k<15;k++){
      const q=rand(),hz=360+rand()*1400;
      mode(t+.034+q*.215,hz,.18*(1-q)*amp,.012+rand()*.02,-hz*.21,.002)
     }
     flecks(t+.013,.29,18,1300,10100,.31*amp)
    }
    if(kind==='fish'){grit(.14,550,5300,.18,.063,.14);knock(.68,137,.49);flecks(.69,.30,17,880,9200,.29)}
    break
   }
   case 'build':
    // Three distinct tool contacts, board settling, then scattered chips.
    for(const [t,hz,a] of [[.016,276,1],[.24,233,.69],[.49,306,.83]]){
     knock(t,hz*f,a*.72);ring(t,957*f,a*.35,.071,[[1,.7,1],[2.11,.45,.77],[4.5,.22,.39]]);
     grit(t+.041,720,5600,a*.18,.037,.023)
    }
    flecks(.45,.26,21,680,6700,.33);break;
   case 'complete':
   case 'upgrade':
    knock(.013,186*f,.57);grit(.043,380,4600,.28,.077,.052);
    knock(.25,287*f,.51);knock(.45,308*f,.68);
    pluck(.61,196,.43,.61);pluck(.79,293.66,.40,.57);pluck(.99,392,.34,.58);
    if(kind==='upgrade'){pluck(1.17,493.88,.34,.6);pluck(1.29,587.33,.27,.50);bell(.84,784,.16)}
    break;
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
   case 'knife':
    grit(.006,660,7900,.52,.032,.017);mode(.014,1980*f,.24,.024);grit(.12,290,2200,.30,.028,.035);break;
   case 'pack':
    grit(.005,360,2500,.38,.10,.06);flecks(.04,.49,35,1100,7500,.46);knock(.39,176*f,.44);break;
   case 'cloth':
    grit(0,400,2900,.38,.060,.05);flecks(.06,.19,15,1400,5500,.24);break;
   case 'boar':
    vocal(.015,.31,108*f,.63,.85);vocal(.32,.29,124*f,.74,.59);grit(.01,120,1000,.23,.14,.04);break;
   case 'wolf':
    vocal(.018,.84,213*f,.38,.78);mode(.035,395*f,.35,.24,-112,.022);grit(.28,300,4000,.32,.19,.02);break;
   case 'hare':
    vocal(.015,.19,585*f,.64,.58);grit(.041,1500,8500,.31,.052,.018);break;
   case 'animalFall':
    knock(.06,118*f,.68);mode(.052,74*f,.75,.078,38);grit(.15,850,6900,.52,.075,.04);break;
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
  const headroom=audio.createGain();headroom.gain.value=.91;
  limiter.connect(headroom);headroom.connect(audio.destination);bus.connect(limiter);
  // First-use sounds remain available immediately. Spread the rest across
  // spare frames so a large melee does not require a simultaneous bank bake.
  const priority=['grunt','hurt','alarm','warhorn','victory','defeat','hunt','deer','boar','wolf','hare','animalFall','knife','pack','splash','fish','build','upgrade','complete'];
  const pending=[...priority,...Object.keys(cues).filter(k=>!priority.includes(k))]
   .flatMap(k=>Array.from({length:takesFor(k)},(_,i)=>k+i));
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
    const worker=new Worker('sound.js?v=22');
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
  if(now-(last.get(kind)??-Infinity)<interval)return;
  let yaw=typeof view3!=='undefined'?view3.yaw||0:0;
  const walking=typeof exploring!=='undefined'&&exploring&&typeof s!=='undefined'&&s.hero;
  const listener=walking?s.hero:cam;
  let width=walking?190:Math.max(100,sx/(2*zoom)),height=walking?190:Math.max(94,sy/(2*zoom));
  let cs=Math.cos(yaw),sn=Math.sin(yaw);
  const panAt=(X,Y)=>clamp(((X-listener.x)*cs-(Y-listener.y)*sn)/width,-.93,.93);
  let dx=x-listener.x,dy=y-listener.y,right=dx*cs-dy*sn,forward=dy*cs+dx*sn;
  let d=Math.hypot(right/width,forward/height*(walking?1:typeof view3!=='undefined'?view3.up||.73:.73));
  const radius=kind==='warhorn'||kind==='alarm'?6:priority>=4?3.6:priority>=2?1.94:1.56;
  if(!Number.isFinite(d)||d>=radius)return;
  let fade=Math.min(1,(radius-d)*1.67)/(1+d*d*(priority>=4?.37:.98));
  const footsteps=['grass','sand','mud','snow','stone','boards','hoof','cloth'].includes(kind),work=['hammer','wood','saw','knife','rustle'].includes(kind);
  if(!walking&&zoom<.8&&(footsteps||work))fade*=.54;
  // Limit individual categories so dozens of walkers cannot swamp an alarm.
  const same=[...voices].filter(v=>v.kind===kind);
  if(same.length>=(footsteps?3:work?2:priority>=4?1:4)){
   const distant=same.reduce((a,b)=>a.distance>b.distance?a:b);
   if(distant.distance<=d)return;
   distant.gain.gain.setTargetAtTime(0,now,.008);distant.source.stop(now+.025);voices.delete(distant)
  }
  let obstructed=false;
  if(walking&&d>.16&&priority<4&&typeof plotBounds13==='function'){
   const length=dx*dx+dy*dy||1;
   for(const b of (s.sites||[])){
    const t=((b.x-listener.x)*dx+(b.y-listener.y)*dy)/length;if(t<.07||t>.91)continue;
    const [w,h]=plotBounds13(b),X=listener.x+dx*t,Y=listener.y+dy*t;
    if(Math.abs(X-b.x)<w&&Math.abs(Y-b.y)<h){obstructed=true;fade*=.45;break}
   }
  }
  if(voices.size>=24){
   let oldest;
   for(const v of voices)if(!oldest||v.priority<oldest.priority)oldest=v;
   if(oldest.priority>=priority)return;
   oldest.gain.gain.setTargetAtTime(0,now,.003);oldest.source.stop(now+.014);voices.delete(oldest)
  }
  last.set(kind,now);
  const source=audio.createBufferSource(),panner=typeof audio.createStereoPanner==='function'?audio.createStereoPanner():null,g=audio.createGain();
  let take=((variation.get(kind)??Math.floor(Math.random()*takesFor(kind)))+1)%takesFor(kind);
  if(takesFor(kind)>2&&Math.random()>.55)take=(take+1)%takesFor(kind);
  variation.set(kind,take);source.buffer=buffer(kind,take);
  const pitch=priority>=4?1:kind==='grunt'||kind==='hurt'?.98+Math.random()*.04:.935+Math.random()*.13;
  source.playbackRate.value=pitch;
  g.gain.value=gain*fade*level*(.9+.12*Math.random());
  if(panner){
   panner.pan.setValueAtTime(panAt(x,y),now);
   if(Number.isFinite(tx)&&Number.isFinite(ty))panner.pan.linearRampToValueAtTime(panAt(tx,ty),now+duration/pitch);
   panner.connect(g)
  }
  let filter;
  if(d>.65||obstructed){
   filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=Math.max(350,(obstructed?1650:10500)/(1+d*d));
   source.connect(filter);filter.connect(panner||g)
  }else source.connect(panner||g);
  g.connect(bus);
  const voice={priority,gain:g,source,kind,distance:d};
  voices.add(voice);
  source.onended=()=>{voices.delete(voice);g.disconnect();source.disconnect();if(panner)panner.disconnect();if(filter)filter.disconnect()};
  source.start();
  if(kind==='alarm'||kind==='warhorn'||kind==='victory'||kind==='defeat')soundState.duckUntil=Math.max(soundState.duckUntil,now+duration);
  return true
 }
 return {prepare,play,master,renderCue:(kind,take=0)=>render(kind,take),takesFor,keys:()=>Object.keys(cues)}
})();
function groundSound(h){
 if(typeof isBridgeLane==='function'&&isBridgeLane(h.x,h.y))return 'boards';
 return ({Road:'stone',Stone:'stone',Sand:'sand',Mud:'mud',Snow:'snow',Frost:'snow',Bridge:'boards',Boards:'boards'})[h.ground]||'grass'
}
function foley(kind,x,y,tx,ty){
 if(kind==='step'){
  const material=groundSound({x,y,ground:roadNear(x,y)?'Road':s.weather==='Snow'?'Snow':s.weather==='Rain'?'Mud':Math.abs(x-river(y))<87?'Sand':'Grass'});
  return fieldSound.play(material,x,y,tx,ty,.32)
 }else return fieldSound.play(kind,x,y,tx,ty)
}
// Listener-relative outcome cue; the result must be audible even when the
// strategy camera is looking at a distant region rather than the battlefield.
function soundEvent(kind){
 return foley(kind,cam.x,cam.y)
}
function footfall(event,h){
 if(!audio||muted||!soundState.ready||!volume)return;
 const {x,y,mounted}=h,landing=event==='land';
 if(landing)fieldSound.play('land',x,y);
 if(mounted)fieldSound.play('hoof',x,y);else if(h.running&&Math.random()<.35)fieldSound.play('cloth',x,y,null,null,.70);
 fieldSound.play(groundSound(h),x,y,null,null,mounted?.73:landing?1.24:h.running?1:.85)
}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{
 if(!soundState.ready)return;
 if(document.hidden){mixSound(0,true);for(let track of soundState.tracks)track.pause()}
 else {audioStart();mixSound(0,true)}
})
