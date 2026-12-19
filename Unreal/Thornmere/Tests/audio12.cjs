'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync(__dirname+'/../Content/Valley/sound.js','utf8');
const starts=[],filters=[],pans=[];
const param=()=>({value:0,setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.target=v}});
const node=()=>({connect(){},disconnect(){},frequency:param(),gain:param(),threshold:param(),ratio:param(),knee:param(),attack:param(),release:param()});
const mock={currentTime:0,state:'running',destination:node(),createDynamicsCompressor:node,createGain:node,
 createBuffer(ch,n,rate){return {data:new Float32Array(n),getChannelData(){return this.data}}},
 createBufferSource(){return {...node(),playbackRate:param(),start(){starts.push(this)},stop(){this.stopped=true}}},
 createStereoPanner(){const p={...node(),pan:param()};pans.push(p);return p},
 createBiquadFilter(){const f=node();filters.push(f);return f}
};
vm.runInNewContext(src+';\n('+verify.toString()+')()',{
 assert,console,Math,Float32Array,Number,Array,Object,document:{hidden:false,addEventListener(){}},audio:mock,muted:false,volume:.7,requestIdleCallback(){},starts,filters,pans,
 view3:{yaw:0,up:.73},cam:{x:0,y:0},sx:1920,sy:1080,zoom:1,clamp:(n,min,max)=>Math.max(min,Math.min(n,max))
});
function verify(){
 const modern=['grunt','hurt','alarm','warhorn','victory','defeat','hunt','deer','splash','fish','build','complete','upgrade'];
 let count=0;
 const energy=[];
 for(const kind of fieldSound.keys()){
  let last=null;
  for(let i=0;i<fieldSound.takesFor(kind);i++){
   const pcm=fieldSound.renderCue(kind,i);
   assert(pcm.length>4000&&pcm.length<=44100*7,kind+' sample count');
   let peak=0,power=0,diff=0,dc=0;
   for(let j=0;j<pcm.length;j++){
    const v=pcm[j];assert(Number.isFinite(v),kind+' finite');
    peak=Math.max(peak,Math.abs(v));power+=v*v;dc+=v;
    if(last)diff+=Math.abs(v-last[j]);
   }
   const rms=Math.sqrt(power/pcm.length);
   assert(peak>.79&&peak<.831,kind+' normalized peak headroom');
   assert(rms>.004&&rms<.52,kind+' usable RMS '+rms);
   assert(Math.abs(dc/pcm.length)<.012,kind+' DC balance');
   assert(Math.abs(pcm[0])+Math.abs(pcm[pcm.length-1])<.00001,kind+' click-free edges');
   if(last)assert(diff/pcm.length>.006,kind+' independent variation');
   last=pcm;count++;
   if(i===0&&modern.includes(kind))energy.push(kind+' '+rms.toFixed(3))
  }
 }
 console.log('Audio RMS:',energy.join(', '));
 fieldSound.prepare();assert.equal(fieldSound.keys().filter(k=>modern.includes(k)).length,modern.length);
 assert(fieldSound.play('grunt',0,0),'new voice audible immediately');
 assert(!fieldSound.play('grunt',0,0),'throttle too-frequent grunts');
 audio.currentTime=.34;assert(fieldSound.play('grunt',200,0));
 assert(pans.at(-1).pan.value>0,'one side of viewport pans right');
 audio.currentTime=1;assert(fieldSound.play('hurt',400,-600));
 assert(filters.length>0,'distance low-pass');
 view3.yaw=Math.PI;audio.currentTime=1.4;assert(fieldSound.play('hurt',400,0));
 assert(pans.at(-1).pan.value<0,'pan follows camera rotation');
 assert(!fieldSound.play('splash',1e6,1e6),'out of range culled');
 assert(fieldSound.play('warhorn',2700,0),'far-off attack still audible');
 assert(soundState.duckUntil>audio.currentTime+1,'horn ducks soundtrack');
 assert(soundEvent('victory'),'listener-centered music cue');
 assert(pans.at(-1).pan.value===0);
 assert(!soundEvent('victory'),'repeated outcome suppressed');
 audio.currentTime=3;assert(fieldSound.play('alarm',0,0),'alarm still prioritized');
 muted=true;assert(!soundEvent('defeat'),'mute affects outcomes');
 muted=false;document.hidden=true;assert(!soundEvent('defeat'),'background tabs silent');
 document.hidden=false;audio.state='suspended';assert(!soundEvent('defeat'),'suspended context silent');
 audio.state='running';audio.currentTime=10;assert(soundEvent('defeat'));
 for(let i=0;i<40;i++){audio.currentTime+=.24;fieldSound.play('grass',0,0);fieldSound.play('wood',0,0);fieldSound.play('steel',0,0)}
 // At most 24 live foley voices even during a sustained large melee.
 assert(starts.filter(s=>!s.stopped).length<=24);
 console.log('PASS · '+count+' original PCM takes, finite/non-clipping samples, distinct variants, fade edges, positional cues, directional pan under rotation, distant horn, outcome priority, ducking, mute and voice limits.');
}
