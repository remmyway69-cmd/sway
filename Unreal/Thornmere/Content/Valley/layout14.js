'use strict';
// Shared drafting tool, not shared game state. Only completed plans become
// host-validated construction orders. Right click cancels an unfinished draft.
let layoutMode14='straight',layoutDraft14=null,fortAngle14=0;
const layoutRoad14=k=>typeof isRoadPlan12==='function'&&isRoadPlan12(k);
const layoutWall14=k=>['wall','stonewall','stakes','gate'].includes(k);
const layoutCan14=k=>layoutRoad14(k)||layoutWall14(k);
const layoutReset14=()=>{layoutDraft14=null};
function layoutTools14(type){
 const road=type==='road',active=layoutRoad14(buildKey)||layoutWall14(buildKey);
 return '<div class="actions plotTools13">'+btn('Straight / drag','layoutMode14:straight',layoutMode14==='straight')+btn('Curve · 3 points','layoutMode14:curve',layoutMode14==='curve')+btn('Remove selected','layoutMode14:erase',layoutMode14==='erase')+'</div><p>'+(layoutMode14==='erase'?'Click an existing '+(road?'constructed road':'defence')+' to remove it.':layoutMode14==='curve'?(layoutDraft14?.b?'Move the bend handle and click to confirm.':layoutDraft14?.a?'Click the end point.':'Select a plan and click its start point.'):(road?'Draw between start and end points.':'Drag to orient a wall or gate. Z rotates the single-piece angle.') )+'</p>'
}
function layoutIssue14(cmd,arg){
 if(cmd==='layoutMode14'){
  if(!['straight','curve','erase'].includes(arg))return true;
  layoutMode14=arg;layoutReset14();
  if(arg==='erase'&&!layoutCan14(buildKey))buildKey=buildTab==='roads'?'track':'wall';
  if(!layoutCan14(buildKey)&&arg==='curve')note('Choose a road or defensive wall first.');
  lastDraw='';refresh(true);return true
 }
 if(cmd==='rotate'&&layoutWall14(buildKey)){fortAngle14=(fortAngle14+Math.PI/12)%(Math.PI*2);if(fortAngle14>Math.PI)fortAngle14-=2*Math.PI;note('Defence angle '+Math.round((fortAngle14*180/Math.PI+360)%360)+'°');lastDraw='';return true}
 return false
}
function layoutArgs14(o){
 if(layoutMode14==='curve'&&layoutCan14(buildKey)&&buildKey!=='gate'){
  if(layoutDraft14?.b)return {a:layoutDraft14.a,b:layoutDraft14.b,control:o};
  if(layoutDraft14?.a)return {a:layoutDraft14.a,b:o,control:null};
 }
 return {a:drag?.lay||o,b:o,control:null}
}
function layoutFortPreview14(o){
 const {a,b,control}=layoutArgs14(o);return fortPlan14(buildKey,a,b,crossWall,control,fortAngle14)
}
function layoutRoadQuote14(o,draw=false){
 const {a,b,control}=layoutArgs14(o);return (draw?roadPreview12:quoteRoad12)(s,buildKey,a,b,crossWall,control)
}
function layoutEraseTarget14(o){
 if(layoutRoad14(buildKey)){
  const list=nearRoads12(s,o.x,o.y,20).filter(r=>roadDistance12(o.x,o.y,r)<roadPlans12[r.kind].width*.5+8);
  return list.sort((a,b)=>roadDistance12(o.x,o.y,a)-roadDistance12(o.x,o.y,b))[0]||null
 }
 return (s.forts||[]).filter(f=>wallGap(o,f)<10).sort((a,b)=>wallGap(o,a)-wallGap(o,b))[0]||null
}
function layoutInput14(o,right,repeat){
 if(exploring||!layoutCan14(buildKey))return false;
 if(right){layoutReset14();openPanel('');return true}
 const guest=typeof netGuest==='function'&&netGuest();
 if(layoutMode14==='erase'){
  const target=layoutEraseTarget14(o);if(!target){note('Click a constructed '+(layoutRoad14(buildKey)?'road':'wall or gate')+'.');return true}
  if(guest){note('Only the host may dismantle shared works.');return true}
  let err;if(layoutRoad14(buildKey))err=removeRoad12(s,target.id);else{
   if(target.build){s.forts.splice(s.forts.indexOf(target),1);err=''}else err=operate(s,target,'salvage')
   if(!err)burst(target.x,target.y,'break')
  }
  if(err)note(err);else{dirty=true;landStamp='';note('Removed · terrain restored');refresh(true)}
  return true
 }
 const curve=layoutMode14==='curve'&&buildKey!=='gate';
 if(curve&&!layoutDraft14?.a){layoutDraft14={a:{x:o.x,y:o.y}};note('Start set. Click the end point.');refresh(true);return true}
 if(curve&&!layoutDraft14?.b){
  if(dist(layoutDraft14.a,o)<24){note('Choose an end at least 24 paces away.');return true}
  layoutDraft14.b={x:o.x,y:o.y};note('End set. Move and click the bend handle.');refresh(true);return true
 }
 const {a,b,control}=layoutArgs14(o),road=layoutRoad14(buildKey);
 const plan=road?null:layoutFortPreview14(o);
 const q=road?quoteRoad12(s,buildKey,a,b,crossWall,control):null;
 const reason=road?q.reason:quoteWorks(s,plan);
 if(reason){note(reason);return true}
 if(guest){netGuestSend({t:'order',action:road?'road':'fort',arg:buildKey,a,b,cross:crossWall,control,angle:fortAngle14,layout14:true});note('Plan sent to host.')}
 else{
  const err=road?placeRoad12(s,buildKey,a,b,crossWall,control):erect(s,plan);
  if(err){note(err);return true}
  if(!road)for(const f of plan)clearTrees(f.x,f.y,34);
  dirty=true;landStamp='';foley('build',o.x,o.y);note(road?'Road queued · '+Math.round(roadLength12(q.plan))+' paces':plan.length+' × '+works[buildKey].name+' queued')
 }
 layoutReset14();if(!repeat){buildKey='';refresh(true)}else refresh(true);
 return true
}
