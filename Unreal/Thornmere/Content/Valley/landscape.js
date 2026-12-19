// Transparent HUD over the 3D world; original art is used in build menus and the ground texture.
const canvas=document.getElementById('world'),ctx=canvas.getContext('2d',{alpha:true}),atlas=new Image();
const off=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c};
const ground=off(8,8),gc=ground.getContext('2d'),grove=[],reed=[],stones=[];
let sx,sy,ratio,cam={x:1450,y:934,z:1},zoom=1,dirty=true,terrain=-1,now=0,drag=null;
const screen=(x,y)=>project(x,y);
const point=(x,y)=>unproject(x,y);
function resize(){
 sx=Math.max(1,innerWidth);sy=Math.max(1,innerHeight);
 // Full HD for ordinary landscape viewports, with the actual viewport aspect
 // ratio preserved. Backing sizes are independent of CSS size and browser DPI.
 // Limit pixels for very wide/very tall displays and 4K desktop scalability.
 const wide=sx/sy>=2.15&&sx>=1000;
 const res=typeof graphics20!=='undefined'?graphics20.resolution:'auto';
 const base=res!=='auto'?Number(res)/(sx>=sy?sy:sx):wide?Math.max(3440/sx,1440/sy):sx>=sy?Math.max(1920/sx,1080/sy):Math.max(1080/sx,1920/sy);
 ratio=Math.min(res==='auto'?Math.max(base,Math.min(2,devicePixelRatio||1)):base,3840/sx,2160/sy,Math.sqrt((res==='2160'?8294400:5800000)/(sx*sy)));
 canvas.width=Math.ceil(sx*ratio);canvas.height=Math.ceil(sy*ratio);confine()
}
function confine(){
 const v=typeof view3==='undefined'?null:view3;
 if(v?.street||v?.vista){
  zoom=Math.max(.5,Math.min(1.6,Math.max(sx/1510,sy/890))*cam.z);
  cam.x=clamp(cam.x,borderland.left+3,borderland.right-3);cam.y=clamp(cam.y,borderland.top+3,borderland.bottom-3);return
 }
 const u=Math.max(.45,v?.pitch===undefined?.74:Math.sin(v.pitch)),a=Math.abs(Math.cos(v?.yaw||0)),b=Math.abs(Math.sin(v?.yaw||0));
 zoom=Math.max(sx/(borderland.width*.5),sy/(borderland.height*.5),Math.min(1.6,Math.max(sx/1510,sy/890))*cam.z);
 const halfX=(a*sx*.5+b*sy*.5/u)/zoom,halfY=(b*sx*.5+a*sy*.5/u)/zoom;
 const bx=Math.min(borderland.width*.5,halfX),by=Math.min(borderland.height*.5,halfY);
 cam.x=clamp(cam.x,borderland.left+bx,borderland.right-bx);
 cam.y=clamp(cam.y,borderland.top+by,borderland.bottom-by)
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
 // The former repeating 2D map was built here. The authoritative terrain
 // material is now baked by refreshLand; this tiny swatch is a loading fallback.
 terrain=q;gc.fillStyle=['#7f9257','#979452','#ad905c','#d4ded7'][q];gc.fillRect(0,0,8,8);
 miniQ=-1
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
 let p=s.realm?province(s.realm.i):null,mp=typeof mapProfile22==='function'?mapProfile22(s):null,R=rng(mp?mp.seed:p?p.seed:986);
 const density=p?[132,209,123,115,156][p.biome]:155;
 for(let j=0;j<density;j++){
 let [x,y]=j<originalWoods?[woods[j].x,woods[j].y]:[W*R(),H*R()];
 if(j>=originalWoods&&Math.hypot(x-1450,(y-933)*1.25)<585)continue;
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
 seedWilds();
 for(let i=0;i<1470;i++)reed.push({y:R()*3*H,dx:R()*95-48,phase:R()*60});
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
function bxSize(b){return (b.k==='hall'||b.k==='towncentre'?313:b.k==='shrine'?240:b.k==='tower'?208:b.k==='mill'?225:b.k==='market'?196:b.k==='home'?174:191)*(b.lv>1?1.14:1)}
function makeLayer(){
 let q=season(s);if(q!==terrain)groundLayer(q);
 if(dirty)indexWilds();
 dirty=false;
}
let walkers=[];

// The 3D world is rendered beneath this transparent HUD layer in world3.js.
