'use strict';
// Local-only video settings. No game-state, save, multiplayer or economy changes.
const graphicsPresets20={
 low:{resolution:'720',scale:75,adaptive:true,shadows:512,texture:1,actors:0,foliage:0,weather:0,fps:30},
 balanced:{resolution:'auto',scale:100,adaptive:true,shadows:1024,texture:2,actors:1,foliage:1,weather:1,fps:60},
 high:{resolution:'auto',scale:100,adaptive:true,shadows:2048,texture:3,actors:2,foliage:2,weather:2,fps:60},
 ultra:{resolution:'auto',scale:100,adaptive:false,shadows:4096,texture:3,actors:3,foliage:3,weather:2,fps:120}
};
function cleanGraphics20(value){
 const d={...graphicsPresets20.high,...value},pick=(n,values,fallback)=>values.includes(n)?n:fallback;
 return {resolution:pick(String(d.resolution),['auto','720','1080','1440','2160'],'auto'),
  scale:pick(Number(d.scale),[50,60,75,85,100],100),adaptive:d.adaptive!==false,
  shadows:pick(Number(d.shadows),[512,1024,2048,4096],2048),texture:pick(Number(d.texture),[1,2,3],3),
  actors:pick(Number(d.actors),[0,1,2,3],2),foliage:pick(Number(d.foliage),[0,1,2,3],2),
  weather:pick(Number(d.weather),[0,1,2],2),fps:pick(Number(d.fps),[30,60,120],60)};
}
let graphics20=cleanGraphics20(),graphicsRevision20=0;
try{
 const saved=JSON.parse(localStorage.getItem('thornmere.graphics20')||'null');
 const profile=new URLSearchParams(location.search).get('quality');
 if(profile==='performance')graphics20=cleanGraphics20(graphicsPresets20.low);
 else if(profile==='high')graphics20=cleanGraphics20({...graphicsPresets20.high,adaptive:false});
 else if(saved)graphics20=cleanGraphics20(saved);
 else if(typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches)graphics20=cleanGraphics20(graphicsPresets20.low);
}catch(_){}
function setGraphics20(value){
 graphics20=cleanGraphics20(value);graphicsRevision20++;
 try{localStorage.setItem('thornmere.graphics20',JSON.stringify(graphics20))}catch(_){}
 if(typeof resize==='function')resize();
 if(typeof lastDraw!=='undefined')lastDraw='';
}
function graphicsUI20(){
 const dialog=document.getElementById('graphicsDialog20');if(!dialog)return;
 const same=key=>Object.keys(graphicsPresets20[key]).every(k=>graphics20[k]===graphicsPresets20[key][k]);
 const preset=Object.keys(graphicsPresets20).find(same)||'custom';
 const selects=[
  ['resolution','Display resolution',[['auto','Auto · up to 3440 × 1440 ultrawide'],['720','720p'],['1080','1080p'],['1440','1440p / ultrawide'],['2160','2160p (hardware limit)']]],
  ['scale','3D render scale',[[50,'50%'],[60,'60%'],[75,'75%'],[85,'85%'],[100,'100%']]],
  ['fps','Frame-rate limit',[[30,'30 FPS'],[60,'60 FPS'],[120,'120 FPS']]],
  ['shadows','Shadow resolution',[[512,'Low · 512'],[1024,'Medium · 1024'],[2048,'High · 2048'],[4096,'Ultra · 4096']]],
  ['texture','Texture filtering',[[1,'Low'],[2,'Medium'],[3,'Sharp']]],
  ['actors','Character / animal detail',[[0,'Low'],[1,'Medium'],[2,'High'],[3,'Ultra']]],
  ['foliage','Trees / grass detail',[[0,'Low'],[1,'Medium'],[2,'High'],[3,'Ultra']]],
  ['weather','Rain / snow particles',[[0,'Low'],[1,'Medium'],[2,'High']]]
 ];
 const option=(value,label,selected)=>'<option value="'+value+'"'+(String(value)===String(selected)?' selected':'')+'>'+label+'</option>';
 dialog.innerHTML='<div class="graphicsHead20"><div><small>THORNMERE</small><h2>Graphics settings</h2></div><button type="button" id="graphicsClose20" class="act">Done</button></div><div class="graphicsReadout20" id="graphicsReadout20">Measuring renderer…</div><label class="graphicsRow20"><span>Quality preset</span><select id="graphicsPreset20">'+[['custom','Custom'],['low','Low-end PC'],['balanced','Balanced'],['high','High'],['ultra','Ultra / enthusiast']].map(([k,label])=>option(k,label,preset)).join('')+'</select></label><div class="graphicsGrid20">'+selects.map(([k,label,options])=>'<label class="graphicsRow20"><span>'+label+'</span><select data-graphics20="'+k+'">'+options.map(([v,l])=>option(v,l,graphics20[k])).join('')+'</select></label>').join('')+'</div><label class="graphicsCheck20"><input type="checkbox" data-graphics20="adaptive" '+(graphics20.adaptive?'checked':'')+'> Adaptive quality · balances resolution and geometry under sustained load</label><p>Display resolution preserves the screen aspect ratio. Adaptive scaling can reduce the 3D buffer, but UI stays sharp. Higher shadows and actor detail need more GPU / CPU time.</p>';
 dialog.querySelector('#graphicsClose20').onclick=()=>dialog.close();
 dialog.querySelector('#graphicsPreset20').onchange=e=>{if(graphicsPresets20[e.target.value]){setGraphics20(graphicsPresets20[e.target.value]);graphicsUI20()}};
 for(const input of dialog.querySelectorAll('[data-graphics20]'))input.onchange=e=>{
  const k=e.target.dataset.graphics20,v=k==='adaptive'?e.target.checked:k==='resolution'?e.target.value:Number(e.target.value);setGraphics20({...graphics20,[k]:v});graphicsUI20()
 };
 graphicsReadout20();
}
function graphicsReadout20(){
 const e=document.getElementById('graphicsReadout20');if(!e||typeof view3==='undefined')return;
 const mode=view3.software?'CPU fallback':'WebGL 2';
 const w=view3.renderWidth||0,h=view3.renderHeight||0,fps=Math.round(1000/(view3.frameMs20||16.7));
 e.textContent=mode+' · '+w+' × '+h+' render · '+fps+' FPS · '+Math.round((view3.renderScale15??1)*100)+'% scale · '+Math.round(view3.geometryMs22||0)+' ms geometry · '+Math.round((view3.loadBudget22??1)*100)+'% detail budget';
}
function openGraphics20(){
 const dialog=document.getElementById('graphicsDialog20');if(!dialog)return;
 if(document.pointerLockElement&&document.exitPointerLock)document.exitPointerLock();
 if(typeof keys!=='undefined')keys={};
 graphicsUI20();if(!dialog.open)dialog.showModal()
}
