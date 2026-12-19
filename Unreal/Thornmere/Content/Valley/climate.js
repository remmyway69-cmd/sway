'use strict';
// Eastern is the shared default; DST and other continental US zones are
// handled by Intl. Calendar/production still use the original game clock.
const skyZones=['America/New_York','America/Chicago','America/Denver','America/Los_Angeles'];
const skyNames=['Eastern','Central','Mountain','Pacific'];
let liveSky=true,skyZone=0,sky={hour:12,day:1,light:1,t:0,wind:1,dx:.8,dy:.4,rain:0,snow:0,wetness:0,stamp:0,sun:[-.567,.252,.784],lean:[.724,-.322],driftX:0,driftY:0},skyMinute=-1;
const solarCity=[[40.71,-74.0],[41.88,-87.63],[39.74,-104.99],[34.05,-118.24]];
let clockCache=null,clockCacheMinute=-1,clockCacheZone=-1;
try{const p=JSON.parse(localStorage.getItem('thornmere.sky')||'{}');liveSky=p.live!==false;skyZone=Number.isInteger(p.zone)&&p.zone>=0&&p.zone<4?p.zone:0}catch(_){}
const skyFormat=skyZones.map(timeZone=>new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'}));
const saturateSky=x=>Math.max(0,Math.min(1,x));
const smoothSky=x=>{x=saturateSky(x);return x*x*(3-2*x)};
function solarSky(epoch,zone=0){
 // The display is actual time in the selected US zone (including DST).
 // An approximate seasonal sun is calculated for a representative city
 // in each time zone, using local day of year and longitude.
 zone=Number.isInteger(zone)&&zone>=0&&zone<skyZones.length?zone:0;
 const parts=Object.fromEntries(skyFormat[zone].formatToParts(new Date(epoch)).map(p=>[p.type,p.value]));
 const localEpoch=Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute);
 const offset=Math.round((localEpoch-epoch)/3600000);
 const hour=+parts.hour+(+parts.minute)/60;
 const doy=(Date.UTC(+parts.year,+parts.month-1,+parts.day)-Date.UTC(+parts.year,0,1))/86400000+1;
 const lat=solarCity[zone][0]*Math.PI/180,lon=solarCity[zone][1];
 const b=(doy-81)*Math.PI*2/365,eq=9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b);
 const ha=(hour+(lon-offset*15)/15+eq/60-12)*Math.PI/12;
 const dec=23.44*Math.PI/180*Math.sin(2*Math.PI*(284+doy)/365);
 const ex=-Math.cos(dec)*Math.sin(ha),ny=Math.cos(lat)*Math.sin(dec)-Math.sin(lat)*Math.cos(dec)*Math.cos(ha);
 const up=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(ha);
 const elev=Math.asin(Math.max(-1,Math.min(1,up)));
 const light=smoothSky((elev+.06)/.58),tw=saturateSky(1-Math.abs(elev)/.19);
 const mod=up>0?1:0,hour12=(+parts.hour%12)||12,ampm=+parts.hour<12?'AM':'PM';
 return {hour,light,tw,day:mod,label:hour12+':'+parts.minute+' '+ampm+' '+parts.timeZoneName,elev,declination:dec,solar:[ex,-ny,up]}
}
function skyPrefs(){try{localStorage.setItem('thornmere.sky',JSON.stringify({live:liveSky,zone:skyZone}))}catch(_){};skyMinute=-1;if(typeof lastDraw!=='undefined')lastDraw=''}
function skyToggle(){liveSky=!liveSky;skyPrefs();note(liveSky?'Real-world daylight enabled':'Always-day game lighting');}
function skyCycle(){skyZone=(skyZone+1)%skyZones.length;skyPrefs();note(skyNames[skyZone]+' US time')}
function climateFrame(dt,epoch=Date.now()){
 const minute=Math.floor(epoch/60000);
 if(clockCacheMinute!==minute||clockCacheZone!==skyZone){
  clockCache=solarSky(epoch,skyZone);clockCacheMinute=minute;clockCacheZone=skyZone
 }
 const clock=clockCache,storm=s.weather==='Rain',snow=s.weather==='Snow';
 sky.hour=clock.hour;sky.light=liveSky?clock.light:1;sky.tw=liveSky?clock.tw:0;sky.day=liveSky?clock.day:1;
 if(liveSky){
  // Lift the apparent source near the horizon to bound shadow map extent.
  const direct=clock.day?clock.solar:[-.39,-.53,.75],z=Math.max(.48,direct[2]);
  const length=Math.hypot(direct[0],direct[1],z);
  sky.sun=[direct[0]/length,direct[1]/length,z/length];
  sky.lean=[-direct[0]/z,-direct[1]/z];
 }else{sky.sun=[-.567,.252,.784];sky.lean=[.724,-.322]}
 // The real wind clock does not pause the economy and weather remains a
 // shared simulation value, not a request for live local weather data.
 sky.t=(epoch%86400000)/1000;
 const t=sky.t;
 sky.wind=(storm?1.85:snow?.78:1)*(.79+.28*Math.sin(t*.17)+.22*Math.sin(t*.39+.6));
 const theta=.44+.31*Math.sin(t*.035);sky.dx=Math.cos(theta);sky.dy=Math.sin(theta);
 const smooth=1-Math.exp(-Math.max(0,dt)*1.6);
 sky.rain+=(Number(storm)-sky.rain)*smooth;sky.snow+=(Number(snow)-sky.snow)*smooth;
 // Ground and equipment dry more slowly than the falling rain.
 const damp=1-Math.exp(-Math.max(0,dt)*(storm?.40:.026));
 sky.wetness+=(Number(storm)-sky.wetness)*damp;
 sky.driftX+=sky.dx*sky.wind*Math.min(.25,Math.max(0,dt));
 sky.driftY+=sky.dy*sky.wind*Math.min(.25,Math.max(0,dt));
 sky.stamp=Math.floor(epoch/(typeof view3!=='undefined'&&view3.software?850:170));
 if(skyMinute!==minute||sky.weather!==s.weather){
  skyMinute=minute;sky.weather=s.weather;
  const e=typeof document==='undefined'?null:document.getElementById('usClock');
  if(e){e.textContent=clock.label+' · '+(liveSky?(clock.day?(clock.tw>.2?'Twilight':'Daylight'):clock.tw>.25?'Twilight':'Night'):'Daylight override');e.title='Real US time · '+skyNames[skyZone]+'. Click to toggle daylight; use Zone to change time zone.'}
 }
}
function windAt(x,y){
 const wave=.67+.28*Math.sin(x*.016+y*.009-sky.t*1.6)+.16*Math.sin(x*.005-y*.019-sky.t*2.9);
 return Math.max(.15,sky.wind*wave)
}
function skyTint(){
 const f=sky.light,tw=sky.tw||0;
 const storm=(sky.rain||0)*.10;
 // Moonlight and lifted ambient keep tactical gameplay readable at night.
 return [.59+.47*f+.12*tw-storm,.70+.31*f-.03*tw-storm*.55,.90+.06*f-.10*tw];
}
function rainOverlay(c){
 const rain=sky.rain,snow=sky.snow;
 if(rain<.01&&snow<.01)return;
 const g=rng(334561),windX=(sky.dx*view3.cos-sky.dy*view3.sin)*sky.wind,driftX=sky.driftX*view3.cos-sky.driftY*view3.sin;
 if(rain>.01){
  c.fillStyle='rgba(32,54,69,'+rain*.105+')';c.fillRect(0,0,sx,sy);
  // Three depth layers, each with a different drop length/speed and opacity.
  for(let l=0;l<3;l++){
   c.beginPath();c.lineWidth=l===2?1.25:.65;const velocity=280+l*230;
   const fall=sky.t*velocity,travel=driftX*(34+l*36);
   for(let j=0;j<115+l*55;j++){
    let bx=g()*(sx+100),by=g()*(sy+70),len=10+l*11+g()*7;
    let x=((bx+travel)% (sx+100)+sx+100)%(sx+100)-50,y=(by+fall)%(sy+70)-35;
    c.moveTo(x,y);c.lineTo(x-windX*len*.31,y-len)
   }
   c.strokeStyle='rgba(184,218,236,'+(rain*(.13+l*.045))+')';c.stroke()
  }
  // Tiny elliptical impact rings are projected at the actual ground/water
  // height, with a separate world-space seed and independent life cycles.
  if(zoom>.8){
   const span=Math.hypot(sx,sy/view3.up)/zoom*.45,spacing=Math.max(25,span*.17);
   for(let gy=Math.floor((cam.y-span)/spacing)*spacing;gy<cam.y+span;gy+=spacing)for(let gx=Math.floor((cam.x-span)/spacing)*spacing;gx<cam.x+span;gx+=spacing){
    let r=rng((gx*719+gy)*173),x=gx+r()*spacing,y=gy+r()*spacing,life=(sky.t*(1.2+r()*.7)+r())%1;
    if(!onScene(x,y,12)||life>.72)continue;
    // Don't overlay splash marks on top of dwellings.
    if(s.sites.some(b=>Math.hypot(x-b.x,(y-b.y)*1.65)<45))continue;
    let [X,Y]=project(x,y,groundZ(x,y)+.36),a=(1-life/.72)*rain*.40,rad=(.7+life*3.2)*zoom;
    c.beginPath();c.ellipse(X,Y,rad,Math.max(.5,rad*view3.up),0,0,Math.PI*2);
    c.strokeStyle='rgba(197,227,238,'+a+')';c.lineWidth=.65;c.stroke()
   }
  }
 }
 if(snow>.01){
  c.fillStyle='rgba(230,242,252,'+snow*.06+')';c.fillRect(0,0,sx,sy);
  for(let i=0;i<240;i++){
   let depth=g(),x=((g()*sx+driftX*(4+depth*12)+Math.sin(sky.t*.8+i)*6)%sx+sx)%sx;
   let y=(g()*sy+sky.t*(12+28*depth))%sy;
   oval(c,x,y,.7+depth*1.45,.7+depth*1.45,'rgba(243,248,253,'+snow*(.28+depth*.48)+')')
  }
 }
}
if(typeof module!=='undefined')module.exports={solarSky,skyTint,windAt};
