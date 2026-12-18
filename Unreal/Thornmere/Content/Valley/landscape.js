// The original Blender atlas is a fallback while detailed sprites stream in. The terrain is drawn once per season.
const canvas=document.getElementById('world'),ctx=canvas.getContext('2d',{alpha:false}),atlas=new Image();
const off=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c};
const ground=off(W,H),gc=ground.getContext('2d'),grove=[],reed=[],stones=[];
let sx,sy,ratio,cam={x:1450,y:934,z:1},zoom=1,dirty=true,terrain=-1,now=0,drag=null;
const screen=(x,y)=>[(x-cam.x)*zoom+sx/2,(y-cam.y)*zoom+sy/2];
const point=(x,y)=>({x:(x-sx/2)/zoom+cam.x,y:(y-sy/2)/zoom+cam.y});
function resize(){
 sx=innerWidth;sy=innerHeight;ratio=Math.min(devicePixelRatio||1,1.65);
 canvas.width=Math.floor(sx*ratio);canvas.height=Math.floor(sy*ratio);confine()
}
function confine(){
 zoom=Math.max(sx/W,sy/H,Math.min(1.6,Math.max(sx/1510,sy/890))*cam.z);
 cam.x=clamp(cam.x,sx/(2*zoom),W-sx/(2*zoom));cam.y=clamp(cam.y,sy/(2*zoom),H-sy/(2*zoom))
}
function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
function line(c,x,y,X,Y,color,d=1){c.strokeStyle=color;c.lineWidth=d;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function oval(c,x,y,w,h,color,t=0){c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,t,0,Math.PI*2);c.fill()}
function path(c,p,col,w=0){
 c.beginPath();for(let [x,y] of p)c.lineTo(x,y);
 if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke()}else{c.closePath();c.fillStyle=col;c.fill()}
}
const tracks=[[[0,1115],[420,1150],[747,1035],[1068,1001],[1227,948],[1392,973],[1528,963],[1679,935],[1850,963],[2200,963],[2460,1044],[2740,873],[3040,846]],
 [[910,0],[1220,307],[1346,500],[1405,659],[1393,800],[1392,973],[1363,1081],[1264,1185],[1180,1388],[980,1571],[654,1940]],
 [[1068,1001],[1192,880],[1270,830],[1393,800],[1525,845],[1656,914],[1679,935],[1580,1096],[1363,1081],[1202,1068],[1068,1001]],
 [[1525,845],[1603,717],[1785,582],[1880,430],[2300,430],[2880,311]],
 [[1580,1096],[1718,1228],[1770,1490],[2140,1490],[2609,1631],[3040,1810]],
 [[1192,880],[1095,792],[938,725],[694,694],[284,516]]];
function groundLayer(q){
 let c=gc,R=rng(s.realm?province(s.realm.i).seed:1001),field=q===3,aut=q===2;
 const tex=c.createImageData(W,H),data=tex.data,noise=Array.from({length:65536},R);
 function n(x,y){let i=x|0,j=y|0,a=x-i,b=y-j,k=(i+j*257)&65535;
 return (noise[k]*(1-a)+noise[(k+1)&65535]*a)*(1-b)+(noise[(k+257)&65535]*(1-a)+noise[(k+258)&65535]*a)*b}
 let col=[[161,181,111],[180,179,108],[187,155,102],[220,226,219]][q];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 const p=(x+y*W)*4;
 const m=(n(x/184,y/132)-.5)*64+(n(x/58,y/38)-.5)*32+(n(x/15,y/9)-.5)*19+(R()-.5)*19;
 data[p]=col[0]+m*1.1;data[p+1]=col[1]+m*.83;data[p+2]=col[2]+m*.42;data[p+3]=255
 }c.putImageData(tex,0,0);
 for(let j=0;j<50000;j++){
  let x=W*R(),y=H*R(),w=R()*7+1;oval(c,x,y,w,w*.46,R()<.5?'#48482a13':'#ffe39615',R()-.5);
  if(j%3===0)line(c,x,y,x+1,y-R()*4,j%2?'#f3df8870':'#5a6a3565')
 }
 meadow(c,q);c.lineCap='round';c.lineJoin='round';
 for(let i=0;i<38;i++){
 let x=R()*W,y=R()*H;
 if(wet(x,y)||Math.abs(x-river(y))<205||dist({x,y},keep)<570)continue;
 crop(c,x,y,q,.48+R()*.6,i)
 }
 for(let [x,y,z] of [[880,918,.88],[1019,1114,.94],[1115,1179,.73],[836,807,.67],[1842,778,.7],[2219,1186,1.25],[2380,1098,.8],[1574,1231,.6],[1318,674,.66]])crop(c,x,y,q,z,Math.round(x));
 for(let tr of tracks){
   path(c,tr,'#63623537',43);path(c,tr,field?'#aaa99b':'#9273478c',31);path(c,tr,field?'#d2cebc':'#ceb48cb9',25);
   for(let j=1;j<tr.length;j++){
    let [x,y]=tr[j-1],[X,Y]=tr[j];
    let d=Math.hypot(X-x,Y-y),nx=(Y-y)/d,ny=(x-X)/d;
    for(let v of [-8,8])line(c,x+nx*v,y+ny*v,X+nx*v,Y+ny*v,'#67472525',2);
    for(let a=0;a<d;a+=.54){let t=R(),p=R()*36-18;
     oval(c,x+(X-x)*t+p*nx,y+(Y-y)*t+p*ny,1+2*R(),.6+R(),R()>.4?'#efd5a14a':'#55442d43')
    }
   }
 }
 let border=[];for(let y=-15;y<H+15;y+=5)border.push([river(y)+R()*3,y]);
 for(let [t,color] of [[150,'#34553144'],[137,'#726c49'],[128,'#c4b58b'],[119,'#70a4a2'],[105,'#49797a'],[86,'#34656a'],[53,'#284c58']])path(c,border,color,t);
 for(let j=0;j<3500;j++){
 let y=R()*H,x=river(y)+(R()<.5?-1:1)*(56+R()*19);
 oval(c,x,y,1+R()*4,1+R()*2,R()<.5?'#382e2585':'#cbc092a0')
 }
 for(let j=0;j<8600;j++){
 let y=R()*H,dx=(R()-.5)*116,x=river(y)+dx;
 line(c,x,y,x+2+R()*10,y-.1,Math.abs(dx)>49?'#e1eec481':R()<.6?'#a2e4d52b':'#13485836',.6+R()*2)
 }
 for(let y of ford){
 let x=river(y);
 if(fields.length){c.drawImage(fields[0],x-94,y-22,188,78);continue}
 for(let j=-82;j<=82;j+=5){c.fillStyle=R()<.5?'#97714c':'#b08a5b';c.fillRect(x+j,y-26,4.8,52)}
 for(let d of [-26,26]){
  line(c,x-84,y+d,x+84,y+d,'#482d1c',5);
  line(c,x-84,y+d-9,x+84,y+d-9,'#ba8b53',3);
  for(let i=-83;i<89;i+=23){line(c,x+i,y+d,x+i,y+d-14,'#483822',5);oval(c,x+i,y+d-14,3,2,'#dfa665')}
 }}
 terrain=q;
}
function crop(c,x,y,q,z,i){
 if(fields.length&&q!==3){
  let img=fields[i%5===0?3:(q===0&&i%3!==0||q===1&&i%4===1)?2:1];
  c.drawImage(img,x-108*z,y-70*z,216*z,136*z);return
 }
 c.save();c.translate(x,y);c.scale(z,z);let R=rng(200+i);
 const a=[[-108,-14],[17,-72],[112,-6],[-6,67]],f=q===3?'#b6b9a4':q===2?'#bb7b38':i%3===0?'#b6ae48':i%3===1?'#9e783a':'#ceaa48';
 path(c,a,f);c.save();c.clip();
 for(let k=-142;k<140;k+=5)line(c,k-93,67,k+137,-73,q===3?'#73563a3d':'#72491e70',1.65);
 for(let j=0;j<730;j++){let X=R()*220-110,Y=R()*140-70;line(c,X,Y,X-.4,Y-4,q===3?'#ffffff60':i%3?'#ffde7e64':'#f0ffab80',1.1)}
 c.restore();
 for(let j=0;j<4;j++){
 let [X,Y]=a[j],[U,V]=a[(j+1)%4];
 line(c,X,Y,U,V,'#55472778',4);if(j!==2)line(c,X,Y-6,U,V-6,'#655032',2);
 for(let k=0;k<6;k++){
 let m=X+(U-X)*k/6,l=Y+(V-Y)*k/6;line(c,m,l,m,l-10,'#50321c',2.5);line(c,m,l-9,m+.5,l-9,'#ecce8e',2)
 }}
 c.restore()
}
function scenery(){
 grove.length=reed.length=stones.length=0;miniQ=-1;
 let p=s.realm?province(s.realm.i):null,R=rng(p?p.seed:986);
 const density=p?[132,209,123,115,156][p.biome]:155;
 for(let j=0;j<density;j++){
 let [x,y]=j<woods.length?[woods[j].x,woods[j].y]:[W*R(),H*R()];
 if(j>=woods.length&&Math.hypot(x-1450,(y-933)*1.25)<585)continue;
 for(let i=0;i<32;i++){
 let t=R()*6.28,d=R()*148,X=x+Math.cos(t)*d,Y=y+Math.sin(t)*d*.68;
 if(Math.abs(X-river(Y))<83||village.some(b=>Math.hypot(b[1]-X,b[2]-Y)<104))continue;
 grove.push({x:X,y:Y,s:77+R()*78,tree:R()<(p?.biome===1||p?.biome===4?.76:.38)?14:(R()<.5?15:16)})
 }}
 for(let i=0;i<290;i++){
 let y=R()*H,x=river(y)+(R()<.5?-1:1)*(64+R()*47);if(bridge(y))continue;
 grove.push({x,y,tree:R()<.5?15:16,s:22+R()*57})
 }
 for(let [x,y] of [[1196,921],[1245,914],[1703,773],[1766,803],[1562,1123],[1333,1179],[1125,1062],[1491,788],[1350,741],[1657,1045],[1821,925],[1437,623],[1150,678],[1566,932],[1193,770],[1334,924],[1786,1101]])grove.push({x,y,tree:R()<.5?15:16,s:88+R()*60});
 for(let p of rocks)for(let i=0;i<20;i++)stones.push({x:p.x+R()*90-45,y:p.y+R()*70-35,w:R()*14+6});
 for(let i=0;i<490;i++)reed.push({y:R()*H,dx:R()*95-48,phase:R()*60});
}
function model(c,i,x,y,s){
 if(naturalModel(c,i,x,y,s))return;
 c.drawImage(atlas,i%5*400,Math.floor(i/5)*400,400,400,x-s*.5,y-s*.705,s,s)
}
function banner(c,x,y,red,sz=1){
 let col=red?'#962e23':'#164b50';c.save();c.translate(x,y);c.scale(sz,sz);
 line(c,0,0,0,-49,'#483623',2.4);oval(c,0,-50,2.3,2.3,'#fdd480');
 path(c,[[1,-47],[23,-46],[19,-38],[23,-30],[1,-31]],col);
 line(c,7,-45,7,-32,'#f5d392',1.5);line(c,3,-39,12,-39,'#f5d392',1.5);c.restore()
}
const sprout=off(128,64),spot=sprout.getContext('2d');let glow=spot.createRadialGradient(64,32,1,64,32,32);glow.addColorStop(0,'#151e0cdc');glow.addColorStop(.63,'#19231399');glow.addColorStop(1,'#19231300');spot.translate(-64,0);spot.scale(2,1);spot.fillStyle=glow;spot.fillRect(32,0,64,64);
function shade(x,y,w,h,a=.8){ctx.globalAlpha=a;ctx.drawImage(sprout,x-w/2,y-h/2,w,h);ctx.globalAlpha=1}
function bxSize(b){return (b.k==='hall'?313:b.k==='shrine'?240:b.k==='tower'?208:b.k==='mill'?225:b.k==='market'?196:b.k==='home'?174:191)*(b.lv>1?1.14:1)}
function makeLayer(){
 let q=season(s);if(q!==terrain)groundLayer(q);
 sceneryList=grove.filter(o=>!(s.battle&&o.x>1610&&o.x<2700&&Math.abs(o.y-960)<225)&&!s.sites.some(b=>Math.hypot(o.x-b.x,(o.y-b.y)*1.45)<(b.k==='hall'?122:64)));
 dirty=false;
}
let sceneryList=[],flashes=[],trails=[],walkers=[];
function updateWalkers(dt){
 while(walkers.length<Math.min(s.pop,90)){let n=walkers.length;walkers.push({x:keep.x,y:keep.y,i:n,t:n*.37})}
 walkers.length=Math.min(s.pop,90);
 const places=s.sites.filter(b=>b.build||b.staff),homes=s.sites.filter(b=>b.k==='home'&&!b.build);
 for(let o of walkers){
 o.name=jobs[o.i%jobs.length]+' '+['Ford','Weaver','South','Hill'][Math.floor(o.i/jobs.length)];
 o.job=o.i<workers(s)&&places.length?places[o.i%places.length]:null;
 if(!o.dest||dist(o,o.dest)<5){
 o.t-=dt;if(o.t>0)continue;o.t=1.5+o.i%3;o.trip=((o.trip||0)+1)%3;
 let b=o.trip===1?o.job:o.trip===2?s.sites.find(e=>e.k==='market'):homes[o.i%homes.length];
 if(!b)b=keep;o.where=o.trip===0?'Going home':o.trip===1?(o.job?'At work · '+plans[o.job.k][0]:'At the hall'):'Visiting the market';
 o.dest={x:b.x+(o.i*17%57)-25,y:b.y+33+o.i%12}
 }
 if(s.foes.some(f=>dist(f,o)<160)){o.dest={...keep};o.where='Fleeing to the hall'}walk(o,o.dest,(o.i%4+21)*dt)
 }}
function figure(x,y,color,side,walking,id,pike=false,bow=false){
 let a=walking?Math.sin(s.clock*9+id)*2.4:0;
 if(people.length){
  let red=color==='#ad2921';
  let i=side?(red?4:0)+(id===0?3:bow?2:id%3===2?1:0):8+id%4;
  let base=side?23:18;
  shade(x+3,y,17,7,.72);cut(ctx,people[i],x,y-Math.abs(a)*.46,base+(side&&id===0?8:0)+id%3,.966,!side&&id%3===1);
  return
 }
 oval(ctx,x+2,y,5.3,2,'#291d185e');line(ctx,x-1.6,y-5,x-1.9+a,y,'#3b2919',1.8);line(ctx,x+1,y-5,x+1.9-a,y,'#3b2919',1.8);
 ctx.fillStyle='#392a1f';ctx.fillRect(x-3.5,y-12,7,9);
 ctx.fillStyle=color;ctx.fillRect(x-3,y-12,6,7);ctx.fillStyle='#e6c69b';ctx.fillRect(x-2,y-16,4.5,4.7);
 ctx.fillStyle=side?'#586467':'#53361e';ctx.fillRect(x-2.8,y-17,5.6,2.8);
 if(side){line(ctx,x-2,y-17,x+1.7,y-17,'#e6e1cd',1.5);if(pike){line(ctx,x+4,y-2,x+6,y-24,'#553b21',1.4);line(ctx,x+6,y-24,x+6.5,y-28,'#ddd9ce',1.6)}
 if(bow){path(ctx,[[x+4,y-15],[x+7,y-9],[x+4,y-3]],'#4a321d',1.4)}
 else{oval(ctx,x-3,y-8,3.6,4.8,'#ddbe79');oval(ctx,x-3,y-8,2.9,4,color)}}
}
function showUnit(a){
 const selected=a.id===unitID,color=a.red?'#ad2921':'#237884';
 if(selected){
  let reach=a.type==='Bows'?(s.weather==='Mist'?164:248):76;
  ctx.save();ctx.setLineDash([5,6]);ctx.strokeStyle='#ffe3a6a8';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(a.x,a.y,reach,0,Math.PI*2);ctx.stroke();ctx.restore();
 }
 if(selected||a.flash)oval(ctx,a.x,a.y,65,39,a.flash?'#ff7e395d':'#fff7b54a');
 let cols=Math.ceil(Math.sqrt(a.n*(a.shape==='Line'?4:a.shape==='Square'?1:1.55))),row=Math.ceil(a.n/cols);
 for(let j=0;j<a.n;j++){
 let x=a.x+(j%cols-(cols-1)*.5)*14,y=a.y+(Math.floor(j/cols)-(row-1)*.5)*13;
 figure(x,y,color,true,!!a.to||a.red,j,a.type==='Pikes',a.type==='Bows')}
 banner(ctx,a.x-18,a.y-19,a.red);
 ctx.fillStyle=a.red?'#682a21':'#123738';ctx.fillRect(a.x-28,a.y-87,56,20);ctx.strokeStyle=selected?'#fff2a0':'#be9e62';ctx.lineWidth=selected?2.4:1;ctx.strokeRect(a.x-28,a.y-87,56,20);
 ctx.fillStyle='#fff4d0';ctx.font='bold 12px Georgia';ctx.textAlign='center';ctx.fillText((a.type==='Pikes'?'P':a.type==='Bows'?'B':'A')+'   '+a.n,a.x,a.y-73);
 ctx.fillStyle=color;ctx.fillRect(a.x-27,a.y-67,54*a.n/a.max,3)
}
function drawMill(c,o,w){
 model(c,19,o.x,o.y,w);
 c.save();if(people.length)c.translate(o.x-w*.013,o.y-w*.305);else c.translate(o.x-w*.075,o.y-w*.19);c.transform(.86,.31,0,.8,0,0);
 c.scale(w/400,w/400);c.rotate(o.wind||0);
 for(let k=0;k<4;k++){
  c.rotate(Math.PI/2);c.fillStyle='#e8d9b4';c.fillRect(39,-18,63,19);c.strokeStyle='#94623d';c.lineWidth=2;c.strokeRect(39,-18,63,19);
  for(let d=0;d<=5;d++)line(c,40+d*12,-17,40+d*12,0,'#af9a76',1.4);
  line(c,0,0,107,0,'#533223',5)
 }
 oval(c,0,0,9,9,'#452a18');oval(c,-1,-1,5,5,'#d2aa5d');c.restore()
}
function paint(){
 if(dirty||season(s)!==terrain)makeLayer();
 let q=season(s),c=ctx,t=s.clock;
 c.setTransform(ratio,0,0,ratio,0,0);c.save();c.translate(sx/2,sy/2);c.scale(zoom,zoom);c.translate(-cam.x,-cam.y);
 c.drawImage(ground,0,0);
 const inside=o=>Math.abs(o.x-cam.x)<sx/(2*zoom)+150&&Math.abs(o.y-cam.y)<sy/(2*zoom)+210;
 for(let a of reed){
 let y=(a.y+t*9)%H;if(ford.some(z=>Math.abs(y-z)<52))continue;
 let x=river(y)+a.dx;
 line(c,x,y,x+7,y-1,'rgba(220,250,212,'+(.2+.16*Math.sin(a.phase+t*2))+')',1.3)
 }
 for(let o of stones){let {x,y,w}=o;if(people.length){cut(c,people[12],x,y,w*1.6);continue}shade(x,y,w*2,w);oval(c,x,y,w,w*.6,'#68655c');oval(c,x-2,y-3,w*.87,w*.55,'#acaa94');oval(c,x-4,y-5,w*.56,w*.27,'#d0c9ac')}
 const trees=sceneryList.filter(inside),plots=s.sites.filter(inside);
 for(let b of plots){
 if(!village.some(z=>z[1]===b.x&&z[2]===b.y)){
 let near=s.sites.filter(e=>e.id<b.id).sort((a,d)=>dist(a,b)-dist(d,b))[0];
 if(near&&Math.sign(b.x-river(b.y))===Math.sign(near.x-river(near.y)))line(c,b.x,b.y,near.x,near.y,'#c5ac79ca',13)
 }
 if(b.k==='farm'&&b.id>village.length)crop(c,b.x,b.y,q,.65,b.id);
 let w=bxSize(b);shade(b.x+8,b.y-3,w*.82,w*.44,.79);
 sunShadow(c,b.skin,b.x,b.y,w,s.weather==='Clear'?.34:.19);
 if(b.id===plotID||hover===b.id){
 c.strokeStyle='#ffe4a0';c.lineWidth=2;c.beginPath();c.ellipse(b.x,b.y,w*.34,w*.17,0,0,Math.PI*2);c.stroke()
 }}
 for(let o of trees){shade(o.x+o.s*.08,o.y-1,o.s*.72,o.s*.29,.75);sunShadow(c,o.tree,o.x,o.y,o.s,s.weather==='Clear'?.36:.18)}
 freight(c,t);
 for(let a of s.army)if(a.to){c.setLineDash([7,6]);line(c,a.x,a.y,a.to.x,a.to.y,'#ffe59d',2);c.setLineDash([]);banner(c,a.to.x,a.to.y,false)}
 for(let o of [...trees,...plots,...walkers].sort((a,b)=>a.y-b.y)){
  if(o.tree){
   model(c,q===2&&o.tree>14?17:o.tree,o.x,o.y,o.s);
   if(q===3&&!pieces.length)oval(c,o.x,o.y-o.s*.36,o.s*.14,o.s*.065,'#e8f0e7ad')
  }else if(o.k){
   let w=bxSize(o);
   if(o.build){c.globalAlpha=.53;model(c,o.skin,o.x,o.y,w);c.globalAlpha=1;
    for(let d of [-44,0,44])line(c,o.x+d,o.y+18,o.x+d,o.y-45,'#67442b',4);
    for(let d of [-37,1])line(c,o.x-44,o.y+d,o.x+44,o.y+d,'#a4744a',5);
    c.fillStyle='#352319';c.fillRect(o.x-37,o.y-65,74,6);c.fillStyle='#f6c96d';c.fillRect(o.x-37,o.y-65,74*(1-o.build/(o.k==='home'?3.2:5.5)),6)
   }else{
    if(o.k==='mill')drawMill(c,o,w);else model(c,o.skin,o.x,o.y,w);
    if(o.k==='home'||o.k==='forge'){
    for(let j=0;j<5;j++){let d=(j/5+t*.20+o.id*.16)%1;
     oval(c,o.x+w*([0,-.12,.12,.16,-.13,0,0,0,-.10][o.skin]||.1)+d*24,o.y-w*(scales[o.skin]*.78)-d*37,2+d*6,4+d*5,'rgba(229,220,199,'+(.28*(1-d))+')')}}
    if(!o.open||(plans[o.k][2]&&!o.staff)){
    oval(c,o.x,o.y+12,10,10,'#7f3825');c.fillStyle='#fff2cd';c.textAlign='center';c.font='bold 14px Georgia';c.fillText(o.open?'!':'II',o.x,o.y+17)}
   }
  }
  else figure(o.x,o.y,['#cf7636','#4b6975','#923b2d','#c7aa67','#75733e','#eee0b9'][o.i%6],false,o.dest&&dist(o,o.dest)>6,o.i)
 }
 if(s.realm?.field)fieldMarker(c,s.realm.field,t);
 for(let u of [...s.army,...s.foes].sort((a,b)=>a.y-b.y))showUnit(u);
 if(cursor&&!buildKey&&!drag){
  const guest=walkers.find(w=>w.name&&dist(cursor,w)<12);
  if(guest){
   c.font='14px Georgia';c.textAlign='center';c.fillStyle='#14241eef';c.fillRect(guest.x-90,guest.y-74,180,47);
   c.fillStyle='#ffdc94';c.fillText(guest.name,guest.x,guest.y-55);
   c.fillStyle='#fff0da';c.font='12px Georgia';c.fillText(guest.where||'At the hall',guest.x,guest.y-37)
  }
 }
 for(let e of trails){let m=(t-e.t)/.3;if(m<1)line(c,e.x+(e.tx-e.x)*m,e.y+(e.ty-e.y)*m-14,e.tx,e.ty-9,'#ffe4a4',1.7)}
 for(let e of flashes){let m=t-e.t;if(m<1){c.fillStyle='#fff6de';c.font='bold 16px Georgia';c.textAlign='center';c.shadowColor='#300';c.shadowBlur=4;c.fillText(e.text,e.x,e.y-45-m*38);c.shadowBlur=0}}
 if(buildKey&&cursor){
 let {x,y}=cursor,why=blocked(s,buildKey,x,y);
 c.save();c.setLineDash([6,4]);c.strokeStyle=why?'#fd8760':'#ffecb0';c.lineWidth=2;c.beginPath();c.ellipse(x,y,58,42,0,0,Math.PI*2);c.stroke();c.restore();
 oval(c,x,y,58,42,why?'#c445286b':'#b9fd914f');c.globalAlpha=.82;model(c,plans[buildKey][1],x,y,184);c.globalAlpha=1;
 c.font='bold 14px Georgia';c.textAlign='center';let label=why||'Click to place '+plans[buildKey][0],w=c.measureText(label).width+20;c.fillStyle='#172421e8';c.fillRect(x-w/2,y+39,w,29);c.fillStyle=why?'#ffb28b':'#f8ecc3';c.fillText(label,x,y+58)
 }
 c.restore();c.setTransform(ratio,0,0,ratio,0,0);
 light(c,t,q);
 if(s.weather==='Mist'||s.weather==='Rain'){c.fillStyle=s.weather==='Mist'?'#d3e3e642':'#364c5a38';c.fillRect(0,0,sx,sy)}
 if(s.weather==='Rain'||s.weather==='Snow'){
 let snow=s.weather==='Snow',R=rng(666);
 for(let i=0;i<430;i++){let x=(R()*sx+t*(snow?20:100))%sx,y=(R()*sy+t*(snow?45:410))%sy;
 if(snow)oval(c,x+Math.sin(t+i)*4,y,1.6,1.6,'#fff9');else line(c,x,y,x+2,y+9,'#c2e9ff70')}
 }
 for(let j=0;j<6;j++){
 let x=(t*35+j*28+sx*.3)%(sx+300)-140,y=sy*.32+45*Math.sin(j+t*.27)+j*6;
 let flap=4*Math.sin(t*6+j);path(c,[[x-6,y-flap],[x,y],[x+6,y-flap]],'#332e21bd',1.45)}
 drawMini()
}
let miniBase=off(240,154),miniQ=-1;
function drawMini(){
 let c=document.getElementById('mini').getContext('2d');if(miniQ!==terrain){let g=miniBase.getContext('2d');g.drawImage(ground,0,0,240,154);g.save();g.scale(240/W,154/H);g.fillStyle='#35532e88';for(let o of grove)g.fillRect(o.x,o.y,14,16);g.restore();miniQ=terrain}
 c.drawImage(miniBase,0,0);c.save();c.scale(240/W,154/H);
 for(let b of s.sites){c.fillStyle=b.k==='hall'?'#ffdb78':'#fff0c4';c.fillRect(b.x-24,b.y-24,50,50)}
 for(let u of [...s.foes,...s.army])oval(c,u.x,u.y,39,39,u.red?'#dc3827':'#095875');
 if(s.realm?.field){let f=s.realm.field;oval(c,f.x,f.y,64,64,'#542a13');oval(c,f.x,f.y,44,44,'#ffe052')}
 c.lineWidth=16;c.strokeStyle='#fff1b7';c.strokeRect(cam.x-sx/zoom/2,cam.y-sy/zoom/2,sx/zoom,sy/zoom);c.restore()
}
