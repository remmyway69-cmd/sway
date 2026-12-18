'use strict';
const roads=tracks.concat(greatRoads),segments=buildRoadSegments(roads);
let features=[],plantations=[],treeQuery=()=>[],propQuery=()=>[],allTerrain=()=>[];
const districts=['Gloaming Ridge','The Pale Fells','Beacon Heights','Hartwood','Thornmere','The Wool Coast','Low Chapel','Willow Vale','Stonebreak'];
const district=(x,y)=>clamp(Math.floor(x/W)+1,0,2)+clamp(Math.floor(y/H)+1,0,2)*3;
function seedWilds(){
 let R=rng(s.realm?province(s.realm.i).seed+401:8821);
 features=[];plantations=[];
 function clear(x,y,d=50){
  return Math.abs(x-river(y))>100&&x>-W+20&&x<2*W-20&&y>-H+20&&y<2*H-20&&!onPath(x,y,segments,d*.53)&&!farPosts.some(o=>Math.hypot(o.x-x,o.y-y)<d+78)
 }
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const core=!i&&!j,n=district(i*W+300,j*H+300);
  if(!core){
   let density=[59,34,37,125,0,40,64,44,35][n];
   for(let k=0;k<density;k++){
    const ox=W*(i+R()),oy=H*(j+R());
    for(let v=0;v<22;v++){
     let x=ox+R()*394-197,y=oy+R()*302-151;
     if(!clear(x,y,60))continue;
     grove.push({x,y,s:77+R()*95,tree:R()<(j<0?.81:.35)?14:15+(R()>.5?1:0)})
    }
   }
   for(let k=0;k<(j<0?36:13);k++){
    let x=W*(i+R()),y=H*(j+R());
    for(let m=0;m<4;m++){
     let X=x+m*67-90,Y=y+R()*50;
     if(clear(X,Y,155))features.push({pic:12,x:X,y:Y,s:74+R()*74})
    }
   }
  }
  for(let k=0;k<(core?38:145);k++){
   let x=W*(i+R()),y=H*(j+R());
   if(clear(x,y)&&(!core||dist({x,y},keep)>600))features.push({x,y,pic:13,s:13+R()*29})
  }
  for(let k=0;k<(core?38:j<0?6:21);k++){
   let x=W*(i+R()),y=H*(j+R());
   if(!clear(x,y,136)||dist({x,y},keep)<590)continue;
   plantations.push({x,y,z:.45+R()*.57,i:k+n*100})
  }
 }
 for(let p of woods.slice(originalWoods))for(let k=0;k<25;k++){
  let x=p.x+R()*180-90,y=p.y+R()*140-70;
  if(clear(x,y))grove.push({x,y,tree:R()<.5?14:16,s:78+68*R()})
 }
 for(let o of farPosts){
  features.push({...o,s:o.pic===8?67:o.pic===10?134:100,post:true});
  features.push({x:o.x+95,y:o.y+37,pic:14,s:40});
  for(let sign of [-1,1]){
   if(clear(o.x+sign*142,o.y-30))grove.push({x:o.x+sign*142,y:o.y-30,s:122,tree:15});
   features.push({x:o.x+sign*90,y:o.y-32,pic:13,s:30})
  }
  if([9,11].includes(o.pic))plantations.push({x:o.x-175,y:o.y-79,z:.83,i:o.id})
 }
 for(let j of [-1,1])for(let k=0;k<280;k++){
  let y=(j+R())*H,x=river(y)+(R()<.5?1:-1)*(68+R()*50);
  if(!bridge(y))grove.push({x,y,tree:R()<.5?15:16,s:27+R()*64})
 }
 for(let z of [[1107,1121],[1560,882],[1811,1005],[1293,904],[782,987],[2260,998],[868,1407],[1598,1256]])features.push({x:z[0],y:z[1],pic:14,s:32});
 for(let point of [[1706,1100],[1696,1100],[1686,1100],[1676,1100],[1666,1100],[1656,1100]])features.push({rail:true,x:point[0],y:point[1],w:5,d:1});
 for(let [x,y,z] of [[880,918,.88],[1019,1114,.94],[1115,1179,.73],[836,807,.67],[1842,778,.7],[2219,1186,1.25],[2380,1098,.8],[1574,1231,.6],[1318,674,.66]])plantations.push({x,y,z,i:x})
}
function indexWilds(){
 const hidden=o=>s.sites.some(b=>Math.hypot(o.x-b.x,(o.y-b.y)*1.45)<(b.k==='hall'?122:o.pic===12?111:64));
 // No tree canopy over the carriageway. Reserve one trunk per 30-unit cell
 // and reject neighbours closer than the diameter of a mounted character.
 const trees=[],trunks=new Set(),plots=spatial(plantations);
 for(let o of grove){
  if(s.battle&&o.x>1610&&o.x<2700&&Math.abs(o.y-960)<225)continue;
  if(bridge(o.y)&&Math.abs(o.x-river(o.y))<146)continue;
  if(hidden(o)||onPath(o.x,o.y,segments,42)||onPath(o.x,o.y-o.s*.28,segments,43)||farPosts.some(p=>dist(o,p)<111))continue;
  if(plots(o.x,o.y,138,114).some(p=>Math.abs(o.x-p.x)/123+Math.abs(o.y-p.y)/94<p.z))continue;
  let id=Math.floor(o.x/36)+512*Math.floor(o.y/36);
  if(trunks.has(id))continue;
  trees.push(o);trunks.add(id)
 }
 // Thin dense stands locally to prevent impossible pockets between trunks.
 const stand=spatial(trees),kept=new Set();
 for(let tree of trees){
  if(!stand(tree.x,tree.y,36,36).some(other=>kept.has(other)&&dist(tree,other)<35))kept.add(tree)
 }
 const visible=[...kept];
 const props=features.filter(o=>o.post||!hidden(o));
 treeQuery=spatial(visible);propQuery=spatial(props);allTerrain=spatial([...visible,...props])
}
// Render just the visible tiles. A common grain layer hides joins between districts.
const tileCache=new Map(),TW=760,TH=485;
function paintPatch(i,j,q){
 let tile=off(TW+4,TH+4),c=tile.getContext('2d'),x=i*TW-2,y=j*TH-2;
 const L=x-124,T=y-116,R=x+TW+128,B=y+TH+120;
 c.translate(-x,-y);c.lineCap='round';c.lineJoin='round';
 c.fillStyle=c.createPattern(ground,'repeat');c.fillRect(x,y,TW+4,TH+4);
 const tints=['#3643525c','#94a1ad65','#75654e33','#193b325c','#ffffff00','#cfb17034','#5631222b','#367b671e','#9a6c4c3a'];
 for(let k=0;k<9;k++){
  if(k===4)continue;
  let cx=(k%3-.5)*W,cy=(Math.floor(k/3)-.5)*H;
  if(Math.hypot(cx-x-TW/2,cy-y-TH/2)>2900)continue;
  let g=c.createRadialGradient(cx,cy,360,cx,cy,2140);g.addColorStop(0,tints[k]);g.addColorStop(1,'#00000000');
  c.fillStyle=g;c.fillRect(x,y,TW+4,TH+4)
 }
 for(let o of plantations)if(o.x>L&&o.x<R&&o.y>T&&o.y<B)crop(c,o.x,o.y,q,o.z,o.i);
 for(let [j,tr] of roads.entries()){
  if(tr.every(p=>p[0]<L)||tr.every(p=>p[0]>R)||tr.every(p=>p[1]<T)||tr.every(p=>p[1]>B))continue;
  let snow=q===3;
  path(c,tr,'#63623537',43);path(c,tr,snow?'#aaa99b':'#9273478c',31);path(c,tr,snow?'#d2cebc':'#ceb48cb9',25);
  for(let k=1;k<tr.length;k++){
   let [a,b]=tr[k-1],[A,D]=tr[k],r=rng(214+j*157+k);
   if(Math.max(a,A)<L||Math.min(a,A)>R||Math.max(b,D)<T||Math.min(b,D)>B)continue;
   let len=Math.hypot(A-a,D-b),nx=(D-b)/len,ny=(a-A)/len;
   for(let v of [-8,8])line(c,a+v*nx,b+v*ny,A+v*nx,D+v*ny,'#67472525',2);
   for(let m=0;m<len;m+=.77){
    let t=r(),p=r()*36-18;oval(c,a+(A-a)*t+p*nx,b+(D-b)*t+p*ny,1+2*r(),.6+r(),r()>.4?'#efd5a14a':'#55442d43')
   }
  }
 }
 if(Math.abs(river(y+TH/2)-x-TW/2)<TW/2+376){
  let bank=[];
  for(let m=T-5;m<B+10;m+=5)bank.push([river(m)+Math.sin(m*11)*1.5,m]);
  for(let [width,col] of [[150,'#34553144'],[137,'#726c49'],[128,'#c4b58b'],[119,'#70a4a2'],[105,'#49797a'],[86,'#34656a'],[53,'#284c58']])path(c,bank,col,width);
  for(let p=T;p<B;p++){
   let r=rng(Math.imul(p,11117373));
   for(let k=0;k<2;k++)oval(c,river(p)+(r()<.5?-1:1)*(56+r()*19),p,1+r()*4,1+r()*2,r()<.5?'#382e2585':'#cbc092a0');
   for(let k=0;k<4;k++){
    let dx=(r()-.5)*116,u=river(p)+dx;
    line(c,u,p,u+1+r()*9,p-1,Math.abs(dx)>49?'#e1eec481':r()<.6?'#a2e4d52b':'#13485836',.6+r()*1.7)
   }
  }
  for(let p of ford){
   let u=river(p);if(p<T||p>B)continue;
   if(fields.length)c.drawImage(fields[0],u-94,p-22,188,78);
   else for(let m=-90;m<=90;m+=6){c.fillStyle=m%12?'#966943':'#bb915e';c.fillRect(u+m,p-24,6,48)}
  }
 }
 return tile
}
function paintGround(c){
 let hw=sx/(2*zoom),hh=sy/(2*zoom);
 for(let y=Math.floor((cam.y-hh)/TH);y<=(cam.y+hh)/TH;y++)for(let x=Math.floor((cam.x-hw)/TW);x<=(cam.x+hw)/TW;x++){
  let key=y*64+x,tile=tileCache.get(key);
  if(!tile)tile=paintPatch(x,y,terrain);
  tileCache.delete(key);tileCache.set(key,tile);
  if(tileCache.size>54)tileCache.delete(tileCache.keys().next().value);
  c.drawImage(tile,x*TW-2,y*TH-2)
 }
}
function drawFeature(c,o){
 if(o.rail){line(c,o.x-5,o.y-6,o.x+5,o.y-6,'#54381e',3);line(c,o.x,o.y,o.x,o.y-9,'#896241',2);return}
 let pic=riders[o.pic];if(pic)cut(c,pic,o.x,o.y,o.s,.87);
 else if(o.post)model(c,3,o.x,o.y,170);
 if(o.post){
  let owned=s.hero?.visited.includes(o.id);
  c.fillStyle='#16261fec';c.fillRect(o.x-72,o.y-o.s-22,144,23);
  c.font='bold 14px Georgia';c.textAlign='center';c.fillStyle=owned?'#d6edb7':'#ffe098';c.fillText((owned?'✓ ':'')+o.name,o.x,o.y-o.s-6)
 }
}
