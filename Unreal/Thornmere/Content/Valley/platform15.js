'use strict';
// Mobile browser input adapter. It deliberately routes orders through the same
// issue/interact/keys APIs as desktop; no touch action bypasses host authority.
let touchRoot15=null,touchMap15=false,touchMarch15=false,touchCamera15=false,touchPanel15='',touchHold15=new Map(),touchPointers15=new Map(),touchGesture15=false,touchPair15=null,touchTarget15=null,touchFrameStamp15='';
function wantsTouch15(){return typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches||new URLSearchParams(location.search).get('touch')==='1'}
function touchClear15(){
 for(const k of touchHold15.values())delete keys[k];
 touchHold15.clear();touchPointers15.clear();touchPair15=null;touchGesture15=false;touchTarget15=null;if(touchRoot15)for(const button of touchRoot15.querySelectorAll('[data-hold].active'))button.classList.remove('active')
}
function touchPairValue15(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(5,Math.hypot(b.x-a.x,b.y-a.y)),angle:Math.atan2(b.y-a.y,b.x-a.x)}}
function touchDelta15(a,b){return {zoom:Math.min(1.4,Math.max(.71,b.d/a.d)),turn:Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle))}}
function touchPoint15(e){return {x:e.clientX,y:e.clientY}}
function touchCanvasBind15(){
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||!touchRoot15||modal||oldCam)return;
  const p=touchPoint15(e);touchPointers15.set(e.pointerId,p);
  if(touchPointers15.size>=2){
   e.preventDefault();e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId);
   touchTarget15=null;touchMarch15=false;drag=null;touchGesture15=true;
   touchPair15=touchPairValue15(...Array.from(touchPointers15.values()).slice(0,2));return
  }
  if(touchMarch15&&!exploring&&unitID&&!buildKey){
   e.preventDefault();e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId);
   touchTarget15={id:e.pointerId,...p};drag=null
  }
 },true);
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerType!=='touch'||!touchPointers15.has(e.pointerId))return;
  touchPointers15.set(e.pointerId,touchPoint15(e));
  if(touchGesture15||touchTarget15?.id===e.pointerId){
   e.preventDefault();e.stopImmediatePropagation();
   if(touchGesture15&&touchPointers15.size>=2){
    const next=touchPairValue15(...Array.from(touchPointers15.values()).slice(0,2));
    if(touchPair15){
     const d=touchDelta15(touchPair15,next);
     if(!modal&&!oldCam){if(Math.abs(d.zoom-1)>.004)updateZoom(d.zoom,next.x,next.y);if(Math.abs(d.turn)>.006)turnTo-=d.turn}
    }
    touchPair15=next
   }
  }
 },true);
 const finish=e=>{
  if(e.pointerType!=='touch'||!touchPointers15.has(e.pointerId))return;
  const target=touchTarget15?.id===e.pointerId&&touchTarget15;
  touchPointers15.delete(e.pointerId);
  if(touchGesture15||target){
   e.preventDefault();e.stopImmediatePropagation();drag=null;
   if(target){
    touchTarget15=null;
    if(e.type==='pointerup'&&!modal&&!oldCam&&!exploring&&unitID&&!buildKey&&Math.hypot(e.clientX-target.x,e.clientY-target.y)<15){touchMarch15=false;interact(point(e.clientX,e.clientY),true,false)}
   }
   if(touchPointers15.size>=2)touchPair15=touchPairValue15(...Array.from(touchPointers15.values()).slice(0,2));else touchPair15=null;
   if(!touchPointers15.size)touchGesture15=false
  }
 };
 canvas.addEventListener('pointerup',finish,true);canvas.addEventListener('pointercancel',finish,true);canvas.addEventListener('lostpointercapture',finish,true)
}
function platformInit15(){
 if(touchRoot15||!wantsTouch15())return;
 document.body.classList.add('touch15');
 const style=document.createElement('style');
 style.textContent=`
 body.touch15{--edge:8px;--top:112px}
 body.touch15 #ui{transform:none!important;width:100%!important;height:100%!important}
 body.touch15 #ui>header{top:max(5px,env(safe-area-inset-top));left:max(6px,env(safe-area-inset-left));right:max(6px,env(safe-area-inset-right));height:50px;gap:4px}
 body.touch15 #title{min-width:46px;width:46px;padding:0}
 body.touch15 #title>div{display:none}
 body.touch15 #crest{width:35px;height:44px;left:5px;top:2px}
 body.touch15 #calendar{min-width:84px;width:92px;padding:3px;gap:2px}
 body.touch15 #calendar i{display:none}
 body.touch15 #when{font-size:13px;letter-spacing:0}
 body.touch15 #when small{font-size:8px;letter-spacing:0}
 body.touch15 #res{min-width:0;display:grid;grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:57px;overflow-x:auto;overflow-y:hidden;touch-action:pan-x;padding:1px;margin:0;scrollbar-width:thin}
 body.touch15 #res button{font-size:14px;grid-template-rows:23px auto;grid-template-columns:auto auto}
 body.touch15 #res small{font-size:8px;letter-spacing:.15px}
 body.touch15 #res i canvas{width:17px;height:17px}
 body.touch15 #journeys{top:60px;left:max(6px,env(safe-area-inset-left));right:max(6px,env(safe-area-inset-right));overflow:auto;white-space:nowrap;touch-action:pan-x;padding:1px;scrollbar-width:thin}
 body.touch15 #journeys button{min-height:44px;min-width:54px;font-size:11px;flex:none;padding:1px 8px}
 body.touch15 #skyStatus{top:111px;right:6px;opacity:.88}
 body.touch15 #skyStatus button{padding:5px;min-height:38px}
 body.touch15 #contractsClock15{top:153px;right:6px;min-width:0;width:min(190px,48vw);padding:5px;opacity:.9}
 body.touch15 #contractsClock15 button{min-height:38px}
 body.touch15 #mission{display:none}
 body.touch15 #travel,body.touch15.street13 #travel{top:112px;left:6px;bottom:auto;max-height:130px;width:min(226px,48vw);padding:7px;overflow:auto}
 body.touch15 #travel p,body.touch15 #travel kbd{display:none}
 body.touch15 #travel .act{min-height:42px}
 body.touch15 #inspect,body.touch15 #panel,body.touch15 #panel.raidsPanel{top:112px;left:max(6px,env(safe-area-inset-left));width:min(385px,calc(100vw - 12px));max-height:calc(100% - 218px);padding:13px;z-index:4;touch-action:pan-y}
 body.touch15 #panel .act,body.touch15 #panel button.row,body.touch15 #inspect .act,body.touch15 #modal .act{min-height:44px}
 body.touch15 #panel button.close,body.touch15 #inspect button.close{height:44px;width:44px}
 body.touch15.touchMap15 #panel,body.touch15.touchMap15 #inspect{display:none!important}
 body.touch15 #bottom{display:block;left:max(6px,env(safe-area-inset-left));right:max(6px,env(safe-area-inset-right));bottom:max(5px,env(safe-area-inset-bottom))}
 body.touch15 #compass{display:none}
 body.touch15 #dock{width:100%;overflow-x:auto;padding:1px;touch-action:pan-x;scrollbar-width:thin}
 body.touch15 #dock button{flex:0 0 57px;min-width:57px;min-height:51px;padding:4px;display:flex;flex-direction:column;justify-content:center;gap:2px;font-size:11px}
 body.touch15 #dock button kbd{display:none}
 body.touch15 #dock i canvas{width:20px;height:20px}
 body.touch15 #time{position:absolute;right:0;bottom:58px;width:min(250px,60vw);padding:2px}
 body.touch15 #time button{height:42px;min-width:36px}
 body.touch15 #tempo{display:none}
 body.touch15 #note{bottom:112px;max-width:96vw;width:max-content;padding:6px;font-size:12px;pointer-events:none;z-index:6}
 body.touch15 #tip{display:none}
 body.touch15 #danger{top:111px;left:50%;max-width:175px;font-size:11px;padding:6px}
 body.touch15 #modal,body.touch15 #modal.mainModal13,body.touch15 #modal.survey,body.touch15 #modal.creatorModal13{max-width:95vw;width:min(95vw,750px);max-height:93vh;padding:15px;touch-action:pan-y}
 body.touch15 #modal.mainModal13{max-width:min(95vw,500px)}
 body.touch15 #veil{z-index:100}body.touch15 #intro{z-index:100}
 #touchRoot15{position:fixed;inset:0;pointer-events:none;z-index:8;font:12px var(--ui)}
 #touchRoot15 button{pointer-events:auto;touch-action:none;min-height:44px;min-width:44px;border-radius:7px;border:1px solid #c2a474bd;background:#15232de8;color:#ffdf94;font-weight:bold;box-shadow:0 2px 6px #0008}
 #touchRoot15 button:active,#touchRoot15 button.active{background:#a0663a;color:white}
 #touch15Dpad{position:absolute;bottom:calc(112px + env(safe-area-inset-bottom));left:max(8px,env(safe-area-inset-left));display:grid;grid-template-columns:repeat(3,44px);grid-template-rows:repeat(2,44px);gap:3px}
 #touch15Dpad button[data-hold="arrowup"]{grid-column:2;grid-row:1}
 #touch15Dpad button[data-hold="arrowleft"]{grid-column:1;grid-row:2}
 #touch15Dpad button[data-hold="arrowdown"]{grid-column:2;grid-row:2}
 #touch15Dpad button[data-hold="arrowright"]{grid-column:3;grid-row:2}
 #touch15Dpad button[data-hold="shift"]{grid-column:1;grid-row:1;font-size:10px}
 #touch15Dpad button[data-touch="hud"]{grid-column:3;grid-row:1;font-size:10px}
 #touch15Right{position:absolute;bottom:calc(112px + env(safe-area-inset-bottom));right:max(8px,env(safe-area-inset-right));display:grid;gap:4px;justify-items:end}
 #touch15Right>div{display:grid;grid-template-columns:repeat(3, minmax(44px,53px));gap:3px}
 #touch15Right .touch15Wide{grid-column:1/-1}
 #touchRoot15.touchPanelOpen15 #touch15Dpad,#touchRoot15.touchPanelOpen15 #touch15Right .touch15Controls{display:none}
 #touchRoot15.touchPanelOpen15 #touch15Right{bottom:calc(112px + env(safe-area-inset-bottom))}
 body.clean #touchRoot15{display:block}
 @media (orientation:landscape) and (max-height:510px){
  body.touch15 #ui>header{height:40px}body.touch15 #crest{height:35px;width:28px;left:8px}
  body.touch15 #journeys{top:49px}body.touch15 #journeys button{min-height:39px}
  body.touch15 #skyStatus{display:none}body.touch15 #contractsClock15{top:92px;width:160px}
  body.touch15 #panel,body.touch15 #panel.raidsPanel,body.touch15 #inspect{top:93px;max-height:calc(100% - 153px);width:min(345px,calc(100vw - 12px))}
  body.touch15 #travel,body.touch15.street13 #travel{top:93px;max-height:74px}
  body.touch15 #time{bottom:0;left:auto;right:0;width:216px}
  body.touch15 #dock{width:calc(100% - 225px)}
  #touch15Dpad,#touch15Right,#touchRoot15.touchPanelOpen15 #touch15Right{bottom:calc(61px + env(safe-area-inset-bottom))}
  body.touch15 #note{bottom:56px}
 }
 `;
 document.head.append(style);
 const root=document.createElement('div');root.id='touchRoot15';root.setAttribute('aria-label','Touch controls');
 const hold=(label,key)=>'<button type="button" data-hold="'+key+'" aria-label="'+({arrowup:'Move up',arrowdown:'Move down',arrowleft:'Move left',arrowright:'Move right',shift:'Hold to sprint'})[key]+'">'+label+'</button>';
 const b=(label,cmd)=>'<button type="button" data-touch="'+cmd+'">'+label+'</button>';
 root.innerHTML='<div id="touch15Dpad">'+hold('↑','arrowup')+hold('←','arrowleft')+hold('↓','arrowdown')+hold('→','arrowright')+hold('Run','shift')+b('HUD','hud')+'</div><div id="touch15Right">'+
   '<button id="touch15Map" type="button" data-touch="map" hidden>Map view</button>'+
   '<div id="touch15Strategy" class="touch15Controls">'+b('Turn L','turnL')+b('View','pitch')+b('Turn R','turnR')+b('−','out')+b('Explore','wander')+b('+','in')+b('March','march')+b('Plans','build')+b('Atlas','survey')+'</div>'+
   '<div id="touch15Explore" class="touch15Controls" hidden>'+b('Claim','claim')+b('Strike','strike')+b('Weapon','weapon')+b('Hunt','wildlife')+b('Jump','jump')+b('Mount','mount')+b('Guard','escortNear')+b('Camera','camera')+b('Strategy','wander')+'</div>'+
   '<div id="touch15Camera" class="touch15Controls" hidden>'+b('Turn L','turnL')+b('View','pitch')+b('Turn R','turnR')+b('−','out')+b('Actions','camera')+b('+','in')+'</div></div>';
 document.body.append(root);touchRoot15=root;
 root.addEventListener('pointerdown',e=>{
  const item=e.target.closest('[data-hold]');if(!item)return;
  e.preventDefault();item.setPointerCapture(e.pointerId);const key=item.dataset.hold;touchHold15.set(e.pointerId,key);keys[key]=true;item.classList.add('active')
 });
 const release=e=>{const key=touchHold15.get(e.pointerId);if(!key)return;touchHold15.delete(e.pointerId);if(!Array.from(touchHold15.values()).includes(key)){delete keys[key];root.querySelector('[data-hold="'+key+'"]').classList.remove('active')}};
 for(const name of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(name,release);
 root.addEventListener('click',e=>{
  const item=e.target.closest('[data-touch]');if(!item)return;
  const cmd=item.dataset.touch;
  if(cmd==='map'){touchMap15=!touchMap15;return}
  if(cmd==='camera'){touchCamera15=!touchCamera15;return}
  if(cmd==='march'){if(!unitID){note('Select a company first.');return}touchMarch15=!touchMarch15;touchMap15=touchMarch15;note(touchMarch15?'Tap a destination to march.':'March targeting cancelled.');return}
  if(['wander','build','survey','hud'].includes(cmd))touchClear15();issue(cmd)
 });
 touchCanvasBind15();
 window.addEventListener('blur',touchClear15);document.addEventListener('visibilitychange',()=>{if(document.hidden)touchClear15()});
}
function platformFrame15(){
 if(!touchRoot15)return;
 const blocked=!!modal||!!oldCam||!!document.getElementById('netDialog')?.open||!!document.getElementById('duelDialog')?.open||(typeof duelActive12==='function'&&duelActive12());
 if(blocked){if(!touchRoot15.hidden){touchClear15();touchRoot15.hidden=true;touchFrameStamp15=''}return}
 touchRoot15.hidden=false;
 if(touchPanel15!==panel){touchPanel15=panel;touchMap15=false;if(panel)touchClear15()}
 if(exploring||!unitID||buildKey)touchMarch15=false;
 if(!exploring)touchCamera15=false;
 const activePanel=!!panel||!el('inspect').hidden;
 if(!activePanel)touchMap15=false;
 const stamp=[activePanel,touchMap15,exploring,touchCamera15,touchMarch15].join('|');if(stamp===touchFrameStamp15)return;touchFrameStamp15=stamp;
 document.body.classList.toggle('touchMap15',touchMap15);
 touchRoot15.classList.toggle('touchPanelOpen15',activePanel&&!touchMap15);
 const mapBtn=el('touch15Map');mapBtn.hidden=!activePanel;mapBtn.textContent=touchMap15?'Show panel':'Map view';
 el('touch15Strategy').hidden=exploring;el('touch15Explore').hidden=!exploring||touchCamera15;el('touch15Camera').hidden=!exploring||!touchCamera15;
 touchRoot15.querySelector('[data-hold="shift"]').hidden=!exploring;
 touchRoot15.querySelector('[data-touch="march"]').classList.toggle('active',touchMarch15)
}
if(typeof module!=='undefined')module.exports={touchPairValue15,touchDelta15};
