// Hand-aligned trim rectangles on the transparent cutout sheets.
// Cache separate cutouts to keep adjacent sprites from bleeding into mipmaps.
const art={},fields=[],pieces=[],people=[],shadows=[],winterTrees=[];
function loadArt(){
 for(let key of ['hearth','folk','meadow','fields','rider']){
  let img=new Image();
  img.onload=()=>{
   art[key]=img;
   if(key==='hearth')sliceSheet(img,pieces,[
    [2,0,303,310],[316,36,301,280],[636,36,305,272],[963,50,282,259],
    [4,319,305,298],[314,337,309,270],[632,322,310,286],[997,315,245,304],
    [3,637,311,286],[324,633,289,294],[624,664,320,244],[1010,624,208,312],
    [4,938,306,315],[314,948,312,305],[670,932,223,321],[942,940,311,312]
   ]);
   if(key==='folk')sliceSheet(img,people,[
    [62,29,250,279],[380,29,180,282],[687,31,201,273],[979,0,275,311],
    [37,335,246,282],[327,332,256,285],[677,337,205,278],[927,311,301,306],
    [56,630,211,308],[367,636,206,302],[669,631,247,312],[974,632,224,303],
    [10,977,302,267],[334,999,290,218],[665,946,209,308],[925,944,329,306]
   ]);
   if(key==='rider')sliceSheet(img,riders,[
    [42,5,239,286],[394,5,140,288],[686,5,220,285],[981,4,248,272],
    [13,305,294,300],[348,306,268,299],[620,312,321,259],[953,312,291,274],
    [41,626,246,314],[328,620,291,323],[638,609,292,329],[939,623,312,315],
    [0,943,314,311],[320,951,322,296],[647,949,257,304],[963,942,287,312]
   ]);
   if(key==='fields')sliceSheet(img,fields,[[0,244,621,225],[628,107,625,473],[4,703,619,498],[626,713,627,476]]);
   if(img===art.meadow||key==='fields'){terrain=-1;miniQ=-1}
   if(panel&&el('vfolk'))drawPanel()
  };img.src=key+'.webp?v=5'
 }
}
function sliceSheet(img,out,boxes){
 for(let [i,[x,y,w,h]] of boxes.entries()){
  let c=off(w,h),g=c.getContext('2d');g.drawImage(img,x,y,w,h,0,0,w,h);out.push(c);
  if(out===pieces){
   let f=off(120,120),k=f.getContext('2d');k.drawImage(c,0,0,120,120);k.globalCompositeOperation='source-in';k.fillStyle='#191509';k.fillRect(0,0,120,120);shadows.push(f);
   if(i>=14){
    let u=off(w,h),v=u.getContext('2d');v.filter='saturate(.2) brightness(1.5)';v.drawImage(c,0,0);winterTrees[i]=u;
    if(i===15){let t=off(w,h),g2=t.getContext('2d');g2.filter='hue-rotate(21deg) brightness(.84)';g2.drawImage(c,0,0);pieces[16]=t}
   }
  }
 }
}
function cut(c,img,x,y,h,anchor=.85,mirror=false){
 let w=h*img.width/img.height;
 if(mirror){c.save();c.translate(x,0);c.scale(-1,1);c.drawImage(img,-w*.5,y-h*anchor,w,h);c.restore()}
 else c.drawImage(img,x-w*.5,y-h*anchor,w,h)
}
const scales=[.635,.494,.46,.465,.56,.466,.50,.59,.515,.455,.405,.635,.59,.52,.69,.64,.615,.635,.42,.56];
function naturalModel(c,i,x,y,z){
 let pic=pieces[i];
 if(i===18)pic=people[12];if(i===19)pic=people[14];
 if(i===17)pic=people[15]||pieces[15];
 if(terrain===3&&i>=14&&i<=16)pic=winterTrees[Math.min(i,15)];
 if(!pic)return false;
 cut(c,pic,x,y,z*scales[i],i>=14&&i<=17?.978:i===19?.888:.825);
 return true
}
function sunShadow(c,i,x,y,h,a){
 let im=shadows[i===18?8:Math.min(i,15)];if(!im)return;
 let z=h*scales[i];c.save();c.translate(x,y+1);c.transform(1,0,-.72,.34,0,0);c.globalAlpha=a;
 c.drawImage(im,-z*.44,-z,z*.88,z);c.restore()
}
function meadow(c,q){
 if(!art.meadow)return;
 c.save();
 let p=s.realm?province(s.realm.i):null;
 c.globalCompositeOperation='multiply';c.globalAlpha=[.49,.42,.36,.16][q];
 c.filter='saturate(.58) brightness(1.23)';c.drawImage(art.meadow,0,0,W,H);
 c.filter='none';c.globalCompositeOperation='soft-light';c.globalAlpha=q===3?.28:.68;
 c.fillStyle=c.createPattern(art.meadow,'repeat');c.fillRect(0,0,W,H);
 if(p){c.globalCompositeOperation='source-over';c.globalAlpha=.14;c.fillStyle=['#d1e48c','#164842','#578981','#bd6729','#dbdfef'][p.biome];c.fillRect(0,0,W,H)}
 c.restore()
}
function light(c,t,q){
 // WebGL computes atmospheric perspective and lighting in world space.
 // A second screen-wide tint or screen-space cloud shadow would wash out
 // the photographic surface detail and slide when the camera turns.
 if(typeof view3!=='undefined'&&view3.directLighting15)return;
 let cold=q===3,clear=s.weather==='Clear';
 const sync=typeof sky!=='undefined',light=sync?sky.light:1,tw=sync?sky.tw:Math.pow(Math.cos(Math.PI*(t%10)/10),6);
 const time=sync?sky.t:t;
 // A soft color cast supplements the directional world lighting. The
 // moonlit night remains legible rather than hiding the people and orders.
 let sun=c.createLinearGradient(0,0,sx,sy);
 if(sync&&light<.38){
  sun.addColorStop(0,'rgba(112,149,217,'+(.065*(1-light))+')');
  sun.addColorStop(.5,'#b8c9df00');sun.addColorStop(1,'#0f253815')
 }else{
  sun.addColorStop(0,cold?'#d8ebff26':clear?'#ffd68126':'#c3ddfc15');
  sun.addColorStop(.5,'#ffe3af02');sun.addColorStop(1,cold?'#30476830':'#0a202722')
 }
 c.fillStyle=sun;c.fillRect(0,0,sx,sy);
 if(tw>.01){c.fillStyle='rgba(138,72,41,'+(.075*tw)+')';c.fillRect(0,0,sx,sy)}
 if(!clear||light<.22)return;
 // Slow moving cloud shadows, independent of the game's accelerated calendar.
 for(let j=0;j<3;j++){
  let x=(time*12+sx*j*.44)%(sx*1.6)-sx*.3,y=sy*(.2+.29*j);
  let g=c.createRadialGradient(x,y,10,x,y,.26*sx);g.addColorStop(0,'#27333818');g.addColorStop(1,'#27333800');c.fillStyle=g;c.fillRect(0,0,sx,sy)
 }
}
function freight(c,t){
 let r=s.realm;if(!r?.trip||!people[13])return;
 let u=1-(r.trip.due-s.day-s.time/10)/expeditions[r.trip.index][2];
 let x=1469+1290*Math.sin(Math.PI*u),y=962+Math.max(0,x-2200)*.08;
 shade(x,y,60,16);cut(c,people[13],x,y,33,.86,u>.5)
}
function fieldMarker(c,f,t){
 c.save();
 let x=f.x,y=f.y;
 c.strokeStyle='#ffe09b';c.lineWidth=2;c.setLineDash([6,5]);c.beginPath();c.arc(x,y,97,0,2*Math.PI);c.stroke();c.setLineDash([]);
 if(people[13])cut(c,people[13],x,y,48);
 c.fillStyle='#112c24ef';c.fillRect(x-90,y-83,180,31);
 c.strokeStyle='#eccc86';c.strokeRect(x-90,y-83,180,31);
 c.fillStyle='#efd699';c.font='bold 14px Georgia';c.textAlign='center';c.fillText(fieldOrders[f.index][0],x,y-64);
 c.fillStyle='#f3c464';c.fillRect(x-88,y-55,176*f.hold/6,3);c.restore()
}
