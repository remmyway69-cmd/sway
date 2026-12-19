'use strict';
// Eastern is the shared default; DST and other continental US zones are
// handled by Intl. Calendar/production still use the original game clock.
const skyZones=['America/New_York','America/Chicago','America/Denver','America/Los_Angeles'];
const skyNames=['Eastern','Central','Mountain','Pacific'];
let liveSky=true,skyZone=0,sky={hour:12,day:1,light:1,t:0,motionT:0,wind:1,dx:.8,dy:.4,rain:0,snow:0,wetness:0,stamp:0,sun:[-.567,.252,.784],actualSun:[-.567,.252,.784],lean:[.724,-.322],driftX:0,driftY:0,cloud:.2,fog:.08,aerosol:.00010,direct:.88,skyFill:.43,horizon:[.73,.79,.82],zenith:[.27,.48,.68]},skyMinute=-1;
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
 // NOAA's fractional-year approximation, including leap years and local
 // equation of time. The time-zone offset comes from Intl, including DST.
 // Source: NOAA GML, General Solar Position Calculations.
 const y=+parts.year,days=y%4===0&&(y%100!==0||y%400===0)?366:365;
 const gamma=2*Math.PI/days*(doy-1+(hour-12)/24);
 const c=Math.cos(gamma),n=Math.sin(gamma),c2=Math.cos(2*gamma),n2=Math.sin(2*gamma);
 const eq=229.18*(.000075+.001868*c-.032077*n-.014615*c2-.040849*n2);
 const dec=.006918-.399912*c+.070257*n-.006758*c2+.000907*n2-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
 const ha=(hour+(lon-offset*15)/15+eq/60-12)*Math.PI/12;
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
function seasonMix20(g){
 // The final three calendar days ease into the next season; no abrupt
 // change at midnight, and a cyclic blend from winter into spring.
 const day=Math.max(0,(Number(g.day)||1)-1+Math.max(0,Math.min(1,(Number(g.time)||0)/10)));
 const phase=(day%40)/10,q=Math.floor(phase),k=smoothSky((phase-q-.70)/.30);
 const weights=[0,0,0,0];weights[q]=1-k;weights[(q+1)%4]=k;
 return weights
}
function climateFrame(dt,epoch=Date.now()){
 const minute=Math.floor(epoch/60000);
 if(clockCacheMinute!==minute||clockCacheZone!==skyZone){
  clockCache=solarSky(epoch,skyZone);clockCacheMinute=minute;clockCacheZone=skyZone
 }
 const clock=clockCache,storm=s.weather==='Rain',snow=s.weather==='Snow';
 const delta=Math.min(.5,Math.max(0,Number.isFinite(dt)?dt:0));
 sky.hour=clock.hour;sky.light=liveSky?clock.light:1;sky.tw=liveSky?clock.tw:0;sky.day=liveSky?clock.day:1;
 sky.actualSun=liveSky?clock.solar.slice():[-.567,.252,.784];
 if(liveSky){
  // The real sun direction is used by the sky shader. Lift only the shadow
  // projection near the horizon to bound the tactically important shadow map.
  const lunar=[-.39,-.53,.75],direct=clock.day?clock.solar:lunar,z=Math.max(.33,direct[2]);
  const length=Math.hypot(direct[0],direct[1],z);
  sky.sun=[direct[0]/length,direct[1]/length,z/length];
  sky.lean=[-direct[0]/z,-direct[1]/z];
 }else{sky.sun=[-.567,.252,.784];sky.lean=[.724,-.322]}
 // Weather remains the shared simulation value, never local weather data.
 // Continuous time avoids a particle discontinuity at UTC midnight.
 sky.t=(epoch%86400000)/1000;sky.motionT=epoch/1000;
 const t=sky.motionT,variation=.08*Math.sin(t*.035)+.04*Math.sin(t*.078+.9);
 const cloudTarget=storm?.91:snow?.77:s.weather==='Mist'?.67:s.weather==='Frost'?.32:.21+variation;
 const mistTarget=s.weather==='Mist'?.88:storm?.24:snow?.18:s.weather==='Frost'?.24:.045+.10*(1-sky.light);
 const smooth=1-Math.exp(-delta*1.20),gradual=1-Math.exp(-delta*.40);
 const seasonal=seasonMix20(s);
 if(!sky.season20)sky.season20=seasonal;
 else for(let i=0;i<4;i++)sky.season20[i]+=(seasonal[i]-sky.season20[i])*(1-Math.exp(-delta*.85));
 sky.cloud+=(cloudTarget-sky.cloud)*gradual;
 sky.fog+=(mistTarget-sky.fog)*gradual;
 sky.rain+=(Number(storm)-sky.rain)*smooth;sky.snow+=(Number(snow)-sky.snow)*smooth;
 // Clouds redistribute sunlight into diffuse skylight. Night lighting is a
 // deliberate readable moonlit exposure (not literal lux), while the relative
 // daylight, weather and twilight directions are based on local solar time.
 const f=sky.light,tw=sky.tw||0,k=sky.cloud;
 sky.direct=(.055+.945*f)*(1-.82*k*k);
 sky.skyFill=.23+.17*f+.10*k*f;
 sky.aerosol=.000070+.00049*sky.fog+.00009*sky.rain;
 const blend=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
 const h=blend([.18,.23,.34],[.73,.79,.82],f),z=blend([.075,.11,.20],[.255,.465,.68],f);
 sky.horizon=blend(blend(h,[.89,.52,.29],tw*.62),[.59,.64,.68],k*(.28+.49*sky.rain)*f);
 sky.zenith=blend(blend(z,[.29,.33,.51],tw*.48),[.46,.53,.60],k*(.43+.46*sky.rain)*(.2+.8*f));
 // Gusts vary across the landscape through windAt(), rather than blowing
 // every tree in precisely the same phase. Damp surfaces outlast rain.
 const windTarget=(storm?1.85:snow?.78:1)*(.82+.24*Math.sin(t*.17)+.16*Math.sin(t*.39+.6));
 sky.wind+=(windTarget-sky.wind)*(1-Math.exp(-delta*2.4));
 const theta=.44+.31*Math.sin(t*.035)+.08*Math.sin(t*.13);
 sky.dx=Math.cos(theta);sky.dy=Math.sin(theta);
 const damp=1-Math.exp(-delta*(storm?.34:.028));
 sky.wetness+=(Number(storm)-sky.wetness)*damp;
 sky.driftX+=sky.dx*sky.wind*Math.min(.25,delta);
 sky.driftY+=sky.dy*sky.wind*Math.min(.25,delta);
 sky.stamp=Math.floor(epoch/(typeof view3!=='undefined'&&view3.software?850:170));
 if(skyMinute!==minute||sky.weather!==s.weather){
  skyMinute=minute;sky.weather=s.weather;
  const e=typeof document==='undefined'?null:document.getElementById('usClock');
  if(e){e.textContent=clock.label+' · '+(liveSky?(clock.day?(clock.tw>.2?'Twilight':'Daylight'):clock.tw>.25?'Twilight':'Night'):'Daylight override');e.title='Real US time · '+skyNames[skyZone]+'. Click to toggle daylight; use Zone to change time zone.'}
 }
}
function windAt(x,y){
 const t=sky.motionT||sky.t,wave=.67+.27*Math.sin(x*.016+y*.009-t*1.6)+.13*Math.sin(x*.005-y*.019-t*2.9);
 return Math.max(.15,sky.wind*wave)
}
function skyTint(){
 const f=sky.light,tw=sky.tw||0;
 const storm=(sky.rain||0)*.07;
 // Moonlight and lifted ambient keep tactical gameplay readable at night.
 return [.59+.47*f+.12*tw-storm,.70+.31*f-.03*tw-storm*.55,.90+.06*f-.10*tw];
}
// GPU precipitation is in the real triangle stream (see particles3.js).
// This lens layer is deliberately restrained: a few nearby large streaks
// make rain at street height visible while tactical views stay readable.
// Software uses more overlay particles to avoid extra raster cost.
function rainOverlay(c){
 const rain=sky.rain,snow=sky.snow;
 if(rain<.01&&snow<.01)return;
 const slow=view3.software,near=view3.street,detail=slow?1:near?.28:.0;
 if(!detail)return;
 const rand=rng(334561),time=sky.motionT||sky.t,windX=(sky.dx*view3.cos-sky.dy*view3.sin)*sky.wind;
 const mod=(x,w)=>x-w*Math.floor(x/w);
 if(rain>.01){
  for(let l=0;l<2;l++){
   c.beginPath();c.lineWidth=l===1?1.02:.65;
   const n=Math.ceil((slow?115:56)*rain*detail*(l?1.2:1));
   for(let j=0;j<n;j++){
    const speed=190+l*160+rand()*95,len=6+6*l+rand()*7;
    let x=mod(rand()*(sx+50)+sky.driftX*(30+l*24),sx+50)-25;
    let y=mod(rand()*(sy+60)+time*speed,sy+60)-30;
    c.moveTo(x,y);c.lineTo(x-windX*len*.29,y-len)
   }
   c.strokeStyle='rgba(179,211,226,'+rain*(.16+l*.045)+')';c.stroke()
  }
 }
 if(snow>.01)for(let i=0,n=Math.ceil((slow?170:48)*snow*detail);i<n;i++){
  const depth=rand(),x=mod(rand()*sx+sky.driftX*(4+depth*12)+Math.sin(time*.75+i)*9,sx);
  const y=mod(rand()*sy+time*(10+24*depth),sy);
  oval(c,x,y,.4+depth*1.05,.4+depth*1.05,'rgba(243,248,253,'+snow*(.25+depth*.44)+')')
 }
}
if(typeof module!=='undefined')module.exports={solarSky,skyTint,windAt};
